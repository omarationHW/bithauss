"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Upload,
  FileText,
  ArrowLeft,
  Loader2,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  X,
  Save,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { describeOcrFailure } from "@/lib/ocr-validate";
import { safeStorageFileName } from "@/lib/private-storage";
import { logError } from "@/lib/log";
import { isDocumentRequired } from "@/lib/brc-documents";
import {
  checkAddressAgainstCatalog,
  lookupPostalForBrc,
  missingBrcAddressFields,
} from "@/lib/brc-address";
import { describeBrcDuplicates, fetchBrcDuplicates } from "@/lib/brc-duplicates";
import {
  bestMembershipTier,
  calculateBrcPrice,
  membershipDiscountFor,
  type BrcPriceBreakdown,
} from "@/lib/brc-pricing";
import { BrcPriceSummary } from "./brc-price-summary";
import { useUser } from "@/app/dashboard/_context/user-context";
import { ShieldBrc } from '@/components/ui/shield-brc'
import { BrcExclusionNotice } from '@/components/ui/brc-exclusion-notice'
import { isPresale } from '@/lib/presale'
import { SpotlightCard } from "@/components/ui/spotlight-card";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface Property {
  id: string;
  title: string;
  address_line: string;
  street: string | null;
  exterior_number: string | null;
  interior_number: string | null;
  neighborhood: string | null;
  zip_code: string | null;
  city: string;
  state: string;
  price: number;
  /** Sale price added in the v2 property model; wins over `price` for pricing. */
  price_sale: number | null;
  currency: string;
  brc_status: string;
  type: string | null;
  operation: string | null;
  description: string | null;
}

interface BrcTariff {
  id: string;
  name: string;
  price_min: number;
  price_max: number | null;
  tariff_amount: number;
  currency: string;
}

/** A document already stored in the draft expediente. */
interface SavedDoc {
  id: string;
  file_name: string;
  file_url: string;
}

interface BrcDocumentType {
  id: string;
  name: string;
  description: string | null;
  is_required: boolean;
  allows_multiple: boolean;
  sort_order: number;
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function formatCurrency(amount: number, currency: string = "MXN") {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

/** One `subscriptions` row as the tier lookup selects it. */
interface SubscriptionTierRow {
  tier?: string | null;
  membership_plans?: { tier?: string | null } | { tier?: string | null }[] | null;
}

/**
 * Tier of one subscription: the denormalised column (migración 029) first,
 * the embedded plan as the fallback. PostgREST returns a many-to-one embed as
 * an object but as an array when it cannot prove the cardinality, so both
 * shapes are accepted.
 */
function subscriptionTier(row: SubscriptionTierRow): string | null {
  if (row.tier) return row.tier;
  const plan = row.membership_plans;
  const embedded = Array.isArray(plan) ? plan[0]?.tier : plan?.tier;
  return embedded ?? null;
}

export default function SolicitarBrcPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useUser();
  const id = params.id as string;

  const [property, setProperty] = useState<Property | null>(null);
  const [tariff, setTariff] = useState<BrcTariff | null>(null);
  const [documentTypes, setDocumentTypes] = useState<BrcDocumentType[]>([]);
  /** Files picked but not yet uploaded, per document type. Requirements
   *  flagged `allows_multiple` can hold several (one ID per co-owner). */
  const [files, setFiles] = useState<Record<string, File[]>>({});
  const [validatingDocId, setValidatingDocId] = useState<string | null>(null);
  /** Tarjeta de documento sobre la que se está arrastrando un archivo. */
  const [dragOverDocId, setDragOverDocId] = useState<string | null>(null);
  type OcrResult = { valid: boolean; confidence: string; message: string; detectedType: string; extractedData: Record<string, unknown>; standaloneChecks?: Array<{ rule: string; label: string; status: string; message: string }> };
  /** Último resultado por tipo de documento (alimenta el panel de la tarjeta). */
  const [ocrResults, setOcrResults] = useState<Record<string, OcrResult>>({});
  /**
   * Resultado por ARCHIVO. En requisitos múltiples (una identificación por
   * copropietario) cada archivo conserva su propio OCR: es lo que se guarda en
   * su fila de brc_documents y lo que se muestra junto a cada nombre.
   */
  const [ocrByFile, setOcrByFile] = useState<Record<string, OcrResult>>({});
  const fileKey = (docTypeId: string, f: File) => `${docTypeId}::${f.name}::${f.size}::${f.lastModified}`;
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Draft expediente for this property, created on first save. */
  const [draftId, setDraftId] = useState<string | null>(null);
  /** Documents already persisted in the draft, keyed by document_type_id. */
  const [savedDocs, setSavedDocs] = useState<Record<string, SavedDoc[]>>({});
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  /** Active membership tier of the requester; drives the BRC discount.
   *  Read straight from the subscription so this screen stays decoupled from
   *  the membership module's own catalogue/UI. */
  const [membershipTier, setMembershipTier] = useState<string | null>(null);

  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  /** Candado de dirección (migración 040): completa y coherente con SEPOMEX. */
  const [addressCheck, setAddressCheck] = useState<{
    missing: string[];
    errors: string[];
    warnings: string[];
    checking: boolean;
  }>({ missing: [], errors: [], warnings: [], checking: true });
  /** El dueño acepta que, emitido el BRC, el inmueble queda congelado (041). */
  const [lockAck, setLockAck] = useState(false);
  /** Documentos ya usados en otro inmueble en proceso o certificado (042). */
  const [duplicateMessage, setDuplicateMessage] = useState<string | null>(null);

  async function checkDuplicates(
    supabase: ReturnType<typeof createClient>,
    expedienteId: string,
  ) {
    setDuplicateMessage(
      describeBrcDuplicates(await fetchBrcDuplicates(supabase, expedienteId)),
    );
  }

  useEffect(() => {
    if (!property) return;
    let cancelled = false;
    const missing = missingBrcAddressFields(property);
    if (missing.length > 0) {
      setAddressCheck({ missing, errors: [], warnings: [], checking: false });
      return;
    }
    setAddressCheck({ missing: [], errors: [], warnings: [], checking: true });
    lookupPostalForBrc(property.zip_code ?? "").then(({ record, unavailable }) => {
      if (cancelled) return;
      // Catalog unreachable: don't block — the DB trigger still guarantees
      // completeness and the notaría compares against the escritura.
      const { errors, warnings } = unavailable
        ? { errors: [], warnings: [] }
        : checkAddressAgainstCatalog(property, record);
      setAddressCheck({ missing: [], errors, warnings, checking: false });
    });
    return () => {
      cancelled = true;
    };
  }, [property]);

  const addressBlocked =
    addressCheck.checking ||
    addressCheck.missing.length > 0 ||
    addressCheck.errors.length > 0;

  /* ---- Fetch property, tariff and document types ---- */
  useEffect(() => {
    async function fetchData() {
      try {
        const supabase = createClient();

        // Fetch property
        const { data: prop, error: propError } = await supabase
          .from("properties")
          .select(
            "id, title, address_line, street, exterior_number, interior_number, neighborhood, zip_code, city, state, price, price_sale, currency, brc_status, type, operation, description",
          )
          .eq("id", id)
          .single();

        if (propError || !prop) {
          setError("No se encontro la propiedad.");
          setLoading(false);
          return;
        }

        setProperty(prop);

        // Fetch matching tariff
        // The tariff row is still needed for `brc_expedientes.tariff_id`, but
        // the price the user sees is computed by `calculateBrcPrice` from the
        // official 2026 table, not read from the database.
        const priceForTariff = prop.price_sale ?? prop.price ?? 0;
        const { data: tariffs } = await supabase
          .from("brc_tariffs")
          .select("*")
          .eq("is_active", true)
          .lte("price_min", priceForTariff)
          .order("price_min", { ascending: false });

        if (tariffs && tariffs.length > 0) {
          // Find the tariff where price_max >= property price OR price_max is null
          const matched = tariffs.find(
            (t: BrcTariff) =>
              t.price_max === null || t.price_max >= priceForTariff,
          );
          if (matched) setTariff(matched);
        }

        // Fetch document types
        const { data: docTypes } = await supabase
          .from("brc_document_types")
          .select("*")
          .order("sort_order", { ascending: true });

        if (docTypes) setDocumentTypes(docTypes);

        // Resume an unsent request, if any. Documents already uploaded show
        // as saved so the owner only has to add what is still missing.
        const { data: draft } = await supabase
          .from("brc_expedientes")
          .select("id, notes")
          .eq("property_id", id)
          .eq("status", "BORRADOR")
          .maybeSingle();

        if (draft) {
          setDraftId(draft.id as string);
          void checkDuplicates(supabase, draft.id as string);
          if (draft.notes) setNotes(draft.notes as string);

          const { data: docs } = await supabase
            .from("brc_documents")
            .select("id, document_type_id, file_name, file_url")
            .eq("expediente_id", draft.id);

          if (docs) {
            const grouped: Record<string, SavedDoc[]> = {};
            for (const d of docs) {
              const key = d.document_type_id as string;
              (grouped[key] ??= []).push({
                id: d.id as string,
                file_name: d.file_name as string,
                file_url: d.file_url as string,
              });
            }
            setSavedDocs(grouped);
          }
        }
      } catch {
        setError("Error al cargar los datos. Intenta de nuevo.");
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [id]);

  /* ---- Active membership tier (drives the BRC discount) ---- */
  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;

    async function fetchMembership(profileId: string) {
      try {
        const supabase = createClient();
        // The plan tier is read through the `plan_id` embed (one plan per
        // subscription, even though migración 028 turned the catalogue into
        // 6 niveles x 4 planes), with the denormalised `subscriptions.tier`
        // of migración 029 taking precedence when present.
        //
        // EVERY active subscription is read, not just the first: A6 lets a
        // PLATINO client stack extra memberships, and `.limit(1)` would have
        // shown them the discount of an arbitrary one — often the cheap
        // stacked add-on. A missing/failed subscription must never block the
        // request flow: no tier simply means no discount.
        const { data } = await supabase
          .from("subscriptions")
          .select("status, tier, membership_plans(tier)")
          .eq("profile_id", profileId)
          .eq("status", "ACTIVA")
          .limit(20);

        if (cancelled || !data) return;
        setMembershipTier(bestMembershipTier(data.map(subscriptionTier)));
      } catch {
        // Silent: pricing falls back to the undiscounted tariff.
      }
    }

    fetchMembership(user.id);
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  /* ---- Price breakdown ---- */
  /** Recomputed only when the inputs change; the server recomputes it again
   *  before charging, so this is display-only. */
  const breakdown: BrcPriceBreakdown | null = useMemo(() => {
    if (!property) return null;
    return calculateBrcPrice({
      price: property.price,
      price_sale: property.price_sale,
      currency: property.currency,
      membershipDiscountPct: membershipDiscountFor(membershipTier),
    });
  }, [property, membershipTier]);

  /**
   * Stripe is considered configured when the publishable key is present at
   * build time. Without it the pay button degrades instead of sending the
   * user into a checkout that cannot exist.
   */
  const stripeConfigured = Boolean(
    process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
  );

  /* ---- File handlers with OCR validation ---- */

  /** Appends for multi-file requirements, replaces for single-file ones. */
  /** Registra el OCR de un archivo concreto y, además, como "último" del tipo. */
  function recordOcr(docTypeId: string, file: File, result: OcrResult) {
    setOcrByFile((prev) => ({ ...prev, [fileKey(docTypeId, file)]: result }));
    setOcrResults((prev) => ({ ...prev, [docTypeId]: result }));
  }

  function addFile(docTypeId: string, file: File, multiple: boolean) {
    setFiles((prev) => ({
      ...prev,
      [docTypeId]: multiple ? [...(prev[docTypeId] ?? []), file] : [file],
    }));
  }

  const ACCEPTED_DROP_TYPES = ["application/pdf", "image/jpeg", "image/png"];

  /**
   * Si el archivo se suelta fuera de una tarjeta, el navegador abriría el PDF
   * en la pestaña (y parece que "no pasó nada"). Bloqueamos ese comportamiento
   * en toda la ventana mientras esta pantalla esté montada.
   */
  const [dropHint, setDropHint] = useState<string | null>(null);
  useEffect(() => {
    const prevent = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes("Files")) e.preventDefault();
    };
    const onWindowDrop = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes("Files")) return;
      e.preventDefault();
      if (!e.defaultPrevented || !(e.target as HTMLElement | null)?.closest?.("[data-doc-dropzone]")) {
        setDropHint("Suelta el archivo sobre la tarjeta del documento al que pertenece.");
        window.setTimeout(() => setDropHint(null), 4000);
      }
    };
    window.addEventListener("dragover", prevent);
    window.addEventListener("drop", onWindowDrop);
    return () => {
      window.removeEventListener("dragover", prevent);
      window.removeEventListener("drop", onWindowDrop);
    };
  }, []);

  /** Soltar un archivo sobre la tarjeta equivale a elegirlo con "Subir archivo". */
  function handleDrop(docTypeId: string, e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragOverDocId(null);
    if (validatingDocId) return;
    void handleFilesSelected(docTypeId, Array.from(e.dataTransfer.files));
  }

  /**
   * Varios archivos a la vez (selector con `multiple` o drop de varios): en
   * requisitos múltiples —p.ej. la identificación de cada copropietario— se
   * validan uno por uno en orden; en los de un solo archivo se toma el primero.
   */
  async function handleFilesSelected(docTypeId: string, incoming: File[]) {
    const accepted = incoming.filter(
      (f) => ACCEPTED_DROP_TYPES.includes(f.type) || /\.(pdf|jpe?g|png)$/i.test(f.name),
    );
    if (accepted.length === 0) {
      window.alert("Solo se aceptan archivos PDF, JPG o PNG.");
      return;
    }
    const multiple = !!documentTypes.find((dt) => dt.id === docTypeId)?.allows_multiple;
    const queue = multiple ? accepted : accepted.slice(0, 1);
    for (const file of queue) {
      // eslint-disable-next-line no-await-in-loop -- la validación OCR es secuencial a propósito
      await handleFileChange(docTypeId, file);
    }
  }

  async function handleFileChange(docTypeId: string, file: File | null) {
    const docType = documentTypes.find((dt) => dt.id === docTypeId);
    const multiple = !!docType?.allows_multiple;

    if (!file) {
      setFiles((prev) => ({ ...prev, [docTypeId]: [] }));
      setOcrResults((prev) => {
        const next = { ...prev };
        delete next[docTypeId];
        return next;
      });
      return;
    }

    if (!docType) {
      addFile(docTypeId, file, multiple);
      return;
    }

    // Start OCR validation
    setValidatingDocId(docTypeId);
    setError(null);

    try {
      const supabase = createClient();
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;

      const formData = new FormData();
      formData.append("file", file);
      formData.append("documentName", docType.name);

      const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "";
      const res = await fetch(`${apiBase}/api/v1/ocr/validate`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });

      if (!res.ok) {
        // El archivo se acepta igual (revisión manual), pero explicamos el
        // motivo real: tamaño, formato, sesión, límite de peticiones…
        const body: unknown = await res.json().catch(() => null);
        addFile(docTypeId, file, multiple);
        recordOcr(docTypeId, file, {
          valid: true,
          confidence: "low",
          message: describeOcrFailure(res.status, body, file),
          detectedType: "No verificado",
          extractedData: {},
        });
        return;
      }

      const result = await res.json();

      if (result.valid) {
        addFile(docTypeId, file, multiple);
        recordOcr(docTypeId, file, result);
      } else {
        // Document rejected — clear file
        const input = fileInputRefs.current[docTypeId];
        if (input) input.value = "";
        setOcrResults((prev) => ({ ...prev, [docTypeId]: result }));
        // Don't set the file — it's rejected
      }
    } catch {
      // On network error, accept file
      addFile(docTypeId, file, multiple);
      recordOcr(docTypeId, file, {
        valid: true,
        confidence: "low",
        message: "Validación no disponible. Se aceptó para revisión manual.",
        detectedType: "No verificado",
        extractedData: {},
      });
    } finally {
      setValidatingDocId(null);
    }
  }

  function removeFile(docTypeId: string, index: number) {
    const removed = (files[docTypeId] ?? [])[index];
    const remaining = (files[docTypeId] ?? []).filter((_, i) => i !== index);
    setFiles((prev) => ({ ...prev, [docTypeId]: remaining }));
    if (removed) {
      setOcrByFile((prev) => {
        const next = { ...prev };
        delete next[fileKey(docTypeId, removed)];
        return next;
      });
    }
    const last = remaining[remaining.length - 1];
    const lastResult = last ? ocrByFile[fileKey(docTypeId, last)] : undefined;
    setOcrResults((prev) => {
      const next = { ...prev };
      if (lastResult) next[docTypeId] = lastResult;
      else delete next[docTypeId];
      return next;
    });
    const input = fileInputRefs.current[docTypeId];
    if (input) input.value = "";
  }

  /* ---- Draft persistence ---- */

  /** Creates the draft expediente on first use and returns its id. */
  async function ensureDraft(supabase: ReturnType<typeof createClient>) {
    if (draftId) return draftId;
    if (!property || !user) throw new Error("Faltan datos de la propiedad.");

    const { data, error: expError } = await supabase
      .from("brc_expedientes")
      .insert({
        property_id: property.id,
        requested_by: user.id,
        tariff_id: tariff?.id ?? null,
        notes: notes.trim() || null,
        status: "BORRADOR",
      })
      .select("id")
      .single();

    if (expError || !data) {
      throw new Error(expError?.message ?? "No se pudo crear el borrador.");
    }
    setDraftId(data.id as string);
    return data.id as string;
  }

  /**
   * Uploads every file picked but not yet stored, and persists the notes.
   * Returns the draft id so `handleSubmit` can reuse the same work.
   */
  async function persistProgress(
    supabase: ReturnType<typeof createClient>,
  ): Promise<string> {
    const expedienteId = await ensureDraft(supabase);

    await supabase
      .from("brc_expedientes")
      .update({ notes: notes.trim() || null })
      .eq("id", expedienteId);

    const pending = Object.entries(files).flatMap(([docTypeId, list]) =>
      (list ?? []).map((file) => [docTypeId, file] as const),
    );

    for (const [docTypeId, file] of pending) {
      const docType = documentTypes.find((dt) => dt.id === docTypeId);
      const filePath = `${expedienteId}/${docTypeId}/${safeStorageFileName(file.name)}`;

      const { error: uploadError } = await supabase.storage
        .from("brc-documents")
        .upload(filePath, file, { upsert: true });

      if (uploadError) {
        logError("Upload error:", uploadError);
        throw new Error(`No se pudo subir "${file.name}": ${uploadError.message}`);
      }

      const {
        data: { publicUrl },
      } = supabase.storage.from("brc-documents").getPublicUrl(filePath);

      // Single-file requirements replace what was there; multi-file ones
      // (e.g. one ID per co-owner) accumulate.
      if (!docType?.allows_multiple) {
        for (const previous of savedDocs[docTypeId] ?? []) {
          await supabase.from("brc_documents").delete().eq("id", previous.id);
        }
      }

      // Cada archivo lleva SU OCR (no el del último subido del mismo tipo).
      const ocr = ocrByFile[fileKey(docTypeId, file)] ?? ocrResults[docTypeId];
      const standaloneChecks =
        Array.isArray(ocr?.standaloneChecks) && ocr.standaloneChecks.length > 0
          ? ocr.standaloneChecks.map((c) => ({
              label: c.label,
              passed: c.status === "pass",
              detail: c.message,
            }))
          : null;

      const { data: inserted, error: docError } = await supabase
        .from("brc_documents")
        .insert({
          expediente_id: expedienteId,
          document_type_id: docTypeId,
          file_url: publicUrl,
          file_name: file.name,
          file_size: file.size,
          mime_type: file.type,
          status: "PENDIENTE",
          uploaded_by: user!.id,
          ocr_detected_type: ocr?.detectedType ?? null,
          ocr_confidence: ocr?.confidence ?? null,
          ocr_valid: ocr?.valid ?? null,
          ocr_extracted_data: ocr?.extractedData ?? null,
          ocr_validated_at: ocr ? new Date().toISOString() : null,
          ocr_standalone_checks: standaloneChecks,
        })
        .select("id, file_name, file_url")
        .single();

      if (docError || !inserted) {
        throw new Error(docError?.message ?? "No se pudo guardar el documento.");
      }

      const savedDoc: SavedDoc = {
        id: inserted.id as string,
        file_name: inserted.file_name as string,
        file_url: inserted.file_url as string,
      };
      setSavedDocs((prev) => ({
        ...prev,
        [docTypeId]: docType?.allows_multiple
          ? [...(prev[docTypeId] ?? []), savedDoc]
          : [savedDoc],
      }));
      // Already persisted — drop it from the pending picks.
      setFiles((prev) => ({ ...prev, [docTypeId]: [] }));
    }

    return expedienteId;
  }

  async function handleSaveDraft() {
    if (!property || !user) return;
    setSavingDraft(true);
    setError(null);
    try {
      const supabase = createClient();
      const expedienteId = await persistProgress(supabase);
      setSavedAt(new Date());
      await checkDuplicates(supabase, expedienteId);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo guardar el progreso.",
      );
    } finally {
      setSavingDraft(false);
    }
  }

  /**
   * Asks the API for a Stripe Checkout session for this expediente and
   * returns its URL. Returns null when checkout is unavailable so the caller
   * can still land the user on a saved expediente instead of losing the work.
   */
  async function startCheckout(
    supabase: ReturnType<typeof createClient>,
    expedienteId: string,
  ): Promise<string | null> {
    if (!stripeConfigured) return null;
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "";
      const res = await fetch(`${apiBase}/api/v1/payments/brc/checkout`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(session?.access_token
            ? { Authorization: `Bearer ${session.access_token}` }
            : {}),
        },
        // Only identifiers travel — the price is server-side only.
        body: JSON.stringify({ expediente_id: expedienteId }),
      });
      if (!res.ok) return null;
      const json = (await res.json()) as { url?: string };
      return json.url ?? null;
    } catch {
      return null;
    }
  }

  /* ---- Submit ---- */
  async function handleSubmit() {
    if (!property || !user) return;

    // Validate required documents. Some are only required for certain
    // property types/operations — see lib/brc-documents. A document already
    // saved in the draft counts as provided.
    const missingRequired = documentTypes
      .filter(
        (dt) =>
          isDocumentRequired(dt, property) &&
          (files[dt.id]?.length ?? 0) === 0 &&
          (savedDocs[dt.id]?.length ?? 0) === 0,
      )
      .map((dt) => dt.name);

    if (missingRequired.length > 0) {
      setError(`Faltan documentos obligatorios: ${missingRequired.join(", ")}`);
      return;
    }

    if (addressBlocked) {
      setError("Completa y corrige la dirección del inmueble antes de enviar la solicitud.");
      return;
    }
    if (duplicateMessage) {
      setError(duplicateMessage);
      return;
    }
    if (!lockAck) {
      setError("Debes aceptar las condiciones del BRC antes de enviar la solicitud.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const supabase = createClient();

      // Persist anything still pending, then hand the expediente over for
      // review. Doing it in this order means a failure mid-upload leaves a
      // usable draft instead of a half-submitted request.
      const expedienteId = await persistProgress(supabase);

      const { error: submitError } = await supabase
        .from("brc_expedientes")
        .update({
          status: "EN_REVISION",
          lock_acknowledged_at: new Date().toISOString(),
          tariff_id: tariff?.id ?? null,
          notes: notes.trim() || null,
        })
        .eq("id", expedienteId);

      if (submitError) {
        throw new Error(submitError.message);
      }

      await supabase
        .from("properties")
        .update({ brc_status: "EN_REVISION" })
        .eq("id", property.id);

      // Hand the payment over to the API. The amount is NEVER sent from the
      // browser: the server recomputes it from the property value, so a
      // tampered client cannot lower the price.
      const checkoutUrl = await startCheckout(supabase, expedienteId);
      if (checkoutUrl) {
        window.location.href = checkoutUrl;
        return;
      }

      router.push("/dashboard/expedientes");
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Error al procesar la solicitud.";
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }

  /* ---- Loading state ---- */
  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
      </div>
    );
  }

  /* ---- Error / not found ---- */
  if (!property) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4">
        <AlertCircle className="h-12 w-12 text-red-400" />
        <p className="text-lg font-medium text-gray-700">
          {error ?? "Propiedad no encontrada."}
        </p>
        <Link
          href="/dashboard/propiedades"
          className="text-sm font-semibold text-blue-600 hover:underline"
        >
          Volver a propiedades
        </Link>
      </div>
    );
  }

  /* ---- Already requested ---- */
  if (property.brc_status !== "NO_SOLICITADO") {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4">
        <ShieldBrc className="h-12 w-12 text-blue-500" />
        <p className="text-lg font-medium text-gray-700">
          Esta propiedad ya tiene una solicitud BRC en estado:{" "}
          <span className="font-bold">{property.brc_status}</span>
        </p>
        <Link
          href="/dashboard/expedientes"
          className="text-sm font-semibold text-blue-600 hover:underline"
        >
          Ver mis expedientes
        </Link>
      </div>
    );
  }

  /* ---- Preventa: no se certifica ---- */
  if (isPresale(property)) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center gap-4 text-center">
        <AlertCircle className="h-12 w-12 text-amber-500" />
        <p className="text-lg font-semibold text-gray-900">
          Esta propiedad está en preventa
        </p>
        <p className="text-sm text-gray-600">
          La certificación BRC aplica únicamente a propiedades edificadas y
          escrituradas, por lo que no es posible continuar con el trámite. Si
          la propiedad ya no es preventa, actualiza su título y descripción.
        </p>
        <BrcExclusionNotice className="text-left" />
        <Link
          href="/dashboard/propiedades"
          className="text-sm font-semibold text-blue-600 hover:underline"
        >
          Volver a propiedades
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8 pb-12">
      {/* ============================================================ */}
      {/*  Back link                                                    */}
      {/* ============================================================ */}
      <Link
        href="/dashboard/propiedades"
        className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Volver a mis propiedades
      </Link>

      {/* ============================================================ */}
      {/*  Page Title                                                   */}
      {/* ============================================================ */}
      <div>
        <h1
          className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl"
          style={{ fontFamily: "Barlow, Inter, sans-serif" }}
        >
          Solicitar Certificacion BRC
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Completa el formulario para iniciar el proceso de certificacion de tu propiedad.
        </p>
      </div>

      <BrcExclusionNotice />

      {/* ============================================================ */}
      {/*  Property Info Card                                           */}
      {/* ============================================================ */}
      <SpotlightCard padding="md">
        <div className="relative flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50">
            <ShieldBrc className="h-5 w-5 text-blue-600" />
          </div>
          <div className="min-w-0">
            <h3
              className="font-bold text-gray-900 truncate"
              style={{ fontFamily: "Barlow, Inter, sans-serif" }}
            >
              {property.title}
            </h3>
            <p className="text-sm text-gray-500">
              {property.address_line}, {property.city}, {property.state}
            </p>
          </div>
          <div className="ml-auto text-right shrink-0">
            <p className="text-lg font-bold text-gray-900">
              {formatCurrency(property.price, property.currency)}
            </p>
            <p className="text-xs text-gray-500">{property.currency}</p>
          </div>
        </div>
      </SpotlightCard>

      {/* ============================================================ */}
      {/*  Dirección del inmueble (candado)                             */}
      {/* ============================================================ */}
      {!addressCheck.checking &&
        (addressCheck.missing.length > 0 || addressCheck.errors.length > 0) && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-500" />
              <div className="min-w-0 space-y-2">
                <p className="text-sm font-semibold text-red-800">
                  La dirección del inmueble no está lista para certificar
                </p>
                {addressCheck.missing.length > 0 && (
                  <p className="text-sm text-red-700">
                    Falta: {addressCheck.missing.join(", ")}.
                  </p>
                )}
                {addressCheck.errors.map((e) => (
                  <p key={e} className="text-sm text-red-700">
                    {e}
                  </p>
                ))}
                <p className="text-xs text-red-700">
                  Escríbela tal como aparece en la escritura. Puedes seguir
                  subiendo documentos, pero no enviar la solicitud hasta
                  corregirla.
                </p>
                <Link
                  href={`/dashboard/propiedades/${id}/editar#ubicacion`}
                  className="inline-flex text-sm font-semibold text-red-800 underline underline-offset-2 hover:text-red-900"
                >
                  Completar dirección
                </Link>
              </div>
            </div>
          </div>
        )}
      {addressCheck.warnings.map((w) => (
        <div
          key={w}
          className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
          <p className="text-sm text-amber-800">{w}</p>
        </div>
      ))}

      {/* ============================================================ */}
      {/*  Documents Upload                                             */}
      {/* ============================================================ */}
      <SpotlightCard data-tour="brc:documentos" padding="md">
        <div className="relative">
        <h3
          className="text-lg font-bold text-gray-900 mb-1"
          style={{ fontFamily: "Barlow, Inter, sans-serif" }}
        >
          Documentos
        </h3>
        <p className="text-sm text-gray-500 mb-6">
          Sube los documentos necesarios para la certificación. Los formatos aceptados son PDF, JPG y PNG. También puedes arrastrar y soltar cada archivo sobre su documento.
        </p>
        {dropHint && (
          <p
            role="status"
            className="mb-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800"
          >
            <Upload className="h-3.5 w-3.5 shrink-0" />
            {dropHint}
          </p>
        )}

        <div className="space-y-4">
          {documentTypes.map((dt, dtIndex) => {
            const picked = files[dt.id] ?? [];
            const saved = savedDocs[dt.id] ?? [];
            const total = picked.length + saved.length;
            const required = property ? isDocumentRequired(dt, property) : dt.is_required;
            const isConditional = !required;
            const isValidating = validatingDocId === dt.id;
            const ocrResult = ocrResults[dt.id];
            const ocrRejected = ocrResult && !ocrResult.valid;

            return (
              <div
                key={dt.id}
                onDragEnter={(e) => {
                  e.preventDefault();
                  setDragOverDocId(dt.id);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "copy";
                  if (dragOverDocId !== dt.id) setDragOverDocId(dt.id);
                }}
                onDragLeave={(e) => {
                  // Solo al salir de la tarjeta, no al pasar sobre sus hijos.
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                    setDragOverDocId((cur) => (cur === dt.id ? null : cur));
                  }
                }}
                onDrop={(e) => {
                  e.stopPropagation();
                  handleDrop(dt.id, e);
                }}
                data-doc-dropzone={dt.id}
                className={`relative rounded-xl border p-4 transition-all duration-200 ${
                  dragOverDocId === dt.id
                    ? "border-blue-400 border-dashed bg-blue-50/60 ring-2 ring-blue-200"
                    : ocrRejected
                    ? "border-red-200 bg-red-50/30"
                    : ocrResult?.valid && ocrResult.confidence === "high"
                    ? "border-emerald-200 bg-emerald-50/20"
                    : "border-gray-100 hover:border-gray-200"
                }`}
              >
                {dragOverDocId === dt.id && (
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-xl bg-blue-50/80 text-sm font-semibold text-blue-700"
                  >
                    <span className="flex items-center gap-2">
                      <Upload className="h-4 w-4" />
                      Suelta aquí para subir {dt.name}
                    </span>
                  </div>
                )}
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-gray-900 text-sm">
                        {dt.name}
                      </p>
                      {required ? (
                        <span className="inline-flex items-center rounded-md bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-600 border border-red-100">
                          Obligatorio
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-600 border border-amber-100">
                          Opcional
                        </span>
                      )}
                      {saved.length > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-emerald-100 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-600">
                          <CheckCircle2 className="h-3 w-3" />
                          Guardado
                        </span>
                      )}
                    </div>
                    {dt.description && (
                      <p className={`mt-1 text-xs ${isConditional ? "text-amber-500 font-medium" : "text-gray-400"}`}>{dt.description}</p>
                    )}
                  </div>

                  {isValidating ? (
                    <div className="flex items-center gap-2 shrink-0 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Validando documento...
                    </div>
                  ) : (
                    <label
                      data-tour={dtIndex === 0 ? "brc:validacion" : undefined}
                      className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2 text-xs font-semibold text-gray-700 transition-all duration-200 hover:bg-gray-50 hover:shadow-sm`}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {total === 0
                        ? "Subir archivo"
                        : dt.allows_multiple
                          ? "Agregar otro"
                          : "Reemplazar"}
                      <input
                        ref={(el) => {
                          fileInputRefs.current[dt.id] = el;
                        }}
                        type="file"
                        className="hidden"
                        accept=".pdf,.jpg,.jpeg,.png"
                        multiple={dt.allows_multiple}
                        onChange={(e) => {
                          const list = Array.from(e.target.files ?? []);
                          if (list.length > 0) void handleFilesSelected(dt.id, list);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  )}
                </div>

                {/* Files attached to this requirement */}
                {total > 0 && (
                  <ul className="mt-3 space-y-1.5">
                    {saved.map((doc) => (
                      <li
                        key={doc.id}
                        className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{doc.file_name}</span>
                        <span className="ml-auto shrink-0 text-[10px] font-semibold uppercase tracking-wide text-emerald-500">
                          Guardado
                        </span>
                      </li>
                    ))}
                    {picked.map((f, idx) => (
                      <li
                        key={`${f.name}-${idx}`}
                        className="flex items-center gap-2 rounded-lg bg-gray-50 px-3 py-1.5 text-xs font-medium text-gray-700"
                      >
                        <FileText className="h-3.5 w-3.5 shrink-0 text-gray-400" />
                        <span className="truncate">{f.name}</span>
                        {(() => {
                          const r = ocrByFile[fileKey(dt.id, f)];
                          if (!r) return null;
                          const verified = r.valid && r.confidence === "high";
                          return (
                            <span
                              title={r.message}
                              className={`ml-2 hidden shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold sm:inline-flex ${
                                verified
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-amber-50 text-amber-700"
                              }`}
                            >
                              {verified ? (
                                <CheckCircle2 className="h-3 w-3" />
                              ) : (
                                <AlertTriangle className="h-3 w-3" />
                              )}
                              {verified ? `Verificado · ${r.detectedType}` : "Revisión manual"}
                            </span>
                          );
                        })()}
                        <span className="ml-auto shrink-0 text-[10px] font-semibold uppercase tracking-wide text-gray-400">
                          Sin guardar
                        </span>
                        <button
                          type="button"
                          onClick={() => removeFile(dt.id, idx)}
                          aria-label={`Quitar ${f.name}`}
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-gray-200 text-gray-400 transition-colors hover:bg-white hover:text-gray-600"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                {/* OCR Validation Result */}
                {ocrResult && (
                  <div className={`mt-3 rounded-lg px-3 py-2 text-xs border ${
                    ocrRejected
                      ? "bg-red-50 text-red-700 border-red-200"
                      : ocrResult.confidence === "high"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-amber-50 text-amber-700 border-amber-200"
                  }`}>
                    <div className="flex items-start gap-2">
                      {ocrRejected ? (
                        <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      ) : ocrResult.confidence === "high" ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      ) : (
                        <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <p className="font-semibold">{ocrResult.message}</p>
                        {ocrResult.valid && ocrResult.extractedData && Object.keys(ocrResult.extractedData).length > 1 && (
                          <details className="mt-1">
                            <summary className="cursor-pointer text-[10px] opacity-70 hover:opacity-100">
                              Ver datos extraídos
                            </summary>
                            <div className="mt-1 grid grid-cols-2 gap-x-4 gap-y-0.5 text-[10px]">
                              {Object.entries(ocrResult.extractedData)
                                .filter(([k]) => k !== "tipo_documento" && k !== "raw_text")
                                .map(([key, val]) => (
                                  <div key={key} className="flex gap-1">
                                    <span className="opacity-60">{key.replace(/_/g, " ")}:</span>
                                    <span className="font-medium truncate">{String(val ?? "—")}</span>
                                  </div>
                                ))}
                            </div>
                          </details>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {documentTypes.length === 0 && (
            <div className="text-center py-8">
              <FileText className="h-10 w-10 mx-auto text-gray-300 mb-2" />
              <p className="text-sm text-gray-400">
                No se encontraron tipos de documentos configurados.
              </p>
            </div>
          )}
        </div>
        </div>
      </SpotlightCard>

      {/* ============================================================ */}
      {/*  Notes                                                        */}
      {/* ============================================================ */}
      <SpotlightCard data-tour="brc:notas" padding="md">
        <div className="relative">
        <h3
          className="text-lg font-bold text-gray-900 mb-1"
          style={{ fontFamily: "Barlow, Inter, sans-serif" }}
        >
          Notas Adicionales
        </h3>
        <p className="text-sm text-gray-500 mb-4">
          Agrega cualquier comentario o informacion relevante para el proceso de certificacion.
        </p>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={4}
          placeholder="Escribe tus notas aqui..."
          className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 transition-all"
        />
        </div>
      </SpotlightCard>

      {/* ============================================================ */}
      {/*  Privacy Notice                                                */}
      {/* ============================================================ */}
      <div className="rounded-2xl border border-blue-100 bg-blue-50/70 p-5">
        <div className="flex items-start gap-3">
          <ShieldBrc className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-semibold text-blue-800 mb-1">
              Aviso de privacidad
            </p>
            <p className="text-xs leading-relaxed text-blue-700">
              Los documentos proporcionados seran utilizados exclusivamente para la verificacion legal del inmueble y la emision del Certificado BRC. La informacion sera tratada de manera confidencial conforme a la Ley Federal de Proteccion de Datos Personales en Posesion de los Particulares. No se compartiran con terceros no autorizados.
            </p>
          </div>
        </div>
      </div>

      {/* ============================================================ */}
      {/*  Error message                                                */}
      {/* ============================================================ */}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-red-500 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-red-800">{error}</p>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/*  Price breakdown + payment                                    */}
      {/* ============================================================ */}
      {duplicateMessage && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 sm:p-5">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-500" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-red-800">
              Documentos ya usados en otro inmueble
            </p>
            <p className="text-sm text-red-700">{duplicateMessage}</p>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/*  Aceptación: el inmueble queda congelado con el BRC vigente   */}
      {/* ============================================================ */}
      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 sm:p-5">
        <input
          type="checkbox"
          checked={lockAck}
          onChange={(e) => setLockAck(e.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 rounded border-amber-300 accent-blue-600"
        />
        <span className="space-y-1 text-sm text-amber-900">
          <span className="block font-semibold">
            ¿Estás seguro? Una vez emitido el BRC, la información del inmueble
            no podrá modificarse.
          </span>
          <span className="block text-amber-800">
            Durante la vigencia del certificado no podrás editar los datos,
            la dirección, las fotos ni los videos del inmueble. Si necesitas
            cambiar algo, el BRC quedará anulado y tendrás que hacer el proceso
            de certificación desde cero, incluido el pago. Revisa que todo
            esté correcto antes de enviar.
          </span>
        </span>
      </label>

      {breakdown && (
        <BrcPriceSummary
          breakdown={breakdown}
          propertyValue={property.price_sale ?? property.price ?? 0}
          propertyCurrency={property.currency}
          membershipTier={membershipTier}
          stripeConfigured={stripeConfigured}
          submitting={submitting}
          disabled={savingDraft || addressBlocked || !lockAck || Boolean(duplicateMessage)}
          onPay={handleSubmit}
        />
      )}

      {/* ============================================================ */}
      {/*  Secondary actions                                            */}
      {/* ============================================================ */}
      <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-end">
        {savedAt && (
          <p className="mr-auto text-xs font-medium text-emerald-600">
            Progreso guardado a las{" "}
            {savedAt.toLocaleTimeString("es-MX", {
              hour: "2-digit",
              minute: "2-digit",
            })}
            . Puedes cerrar y continuar después.
          </p>
        )}
        <Link
          href={`/dashboard/propiedades/${id}`}
          className="inline-flex min-h-11 items-center justify-center rounded-xl border border-gray-200 bg-white px-6 py-3 text-sm font-semibold text-gray-700 transition-colors duration-200 hover:border-gray-300 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 focus-visible:ring-offset-2"
        >
          Cancelar
        </Link>
        <button
          onClick={handleSaveDraft}
          disabled={savingDraft || submitting}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-6 py-3 text-sm font-semibold text-gray-700 shadow-sm transition-colors duration-200 hover:border-gray-300 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {savingDraft ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Guardando...
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              Guardar progreso
            </>
          )}
        </button>
      </div>
    </div>
  );
}
