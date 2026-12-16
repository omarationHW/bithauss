"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FileText,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ArrowUpRight,
  Plus,
  User,
  ChevronDown,
  ChevronUp,
  Loader2,
  Inbox,
  X,
  MapPin,
  Building2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useUser } from "@/app/dashboard/_context/user-context";
import { useCompany } from "@/app/dashboard/_context/company-context";
import { mergeExpedientes } from "./merge-expedientes";
import { EXPEDIENTES_NUEVA_SOLICITUD_EVENT } from "@/lib/onboarding/tours";
import {
  BRC_STATUS_BADGE_STYLES,
  BRC_STATUS_SHORT_LABELS,
} from "@/lib/brc-notarial";
import { ShieldBrc } from '@/components/ui/shield-brc'
import { SpotlightCard } from "@/components/ui/spotlight-card";

/** Degradado de marca: reservado a CTAs primarios. */
const BRAND_GRADIENT =
  "linear-gradient(135deg, var(--brand-from), var(--brand-to))";
const PRIMARY_BTN =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-[transform,box-shadow] duration-300 motion-safe:hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 focus-visible:ring-offset-2";
const SECONDARY_BTN =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-700 transition-colors duration-200 hover:border-gray-300 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 focus-visible:ring-offset-2";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface EligibleProperty {
  id: string;
  title: string;
  address_line: string | null;
  city: string | null;
  state: string | null;
  price: number;
  currency: string;
}

interface BrcDocument {
  id: string;
  document_type_id: string;
  file_name: string;
  status: string;
  rejection_reason: string | null;
  /** What the notary asks the owner to do about a rejected document. */
  owner_instruction: string | null;
  reviewed_at: string | null;
  ocr_valid: boolean | null;
  ocr_confidence: string | null;
  brc_document_types: {
    name: string;
  } | null;
}

interface Expediente {
  id: string;
  property_id: string;
  status: string;
  notes: string | null;
  created_at: string;
  assigned_notary_id: string | null;
  requested_by: string | null;
  properties: {
    title: string;
  } | null;
  notary_profile: {
    first_name: string;
    last_name: string;
  } | null;
  requester_profile: {
    first_name: string;
    last_name: string;
  } | null;
  brc_documents: BrcDocument[];
  /** Resumen de alguien más del equipo: sin documentos ni detalle. */
  teamOnly?: boolean;
}

interface TeamExpediente {
  id: string;
  property_id: string;
  property_title: string;
  status: string;
  created_at: string;
}

function fromTeam(t: TeamExpediente): Expediente {
  return {
    id: t.id,
    property_id: t.property_id,
    status: t.status,
    created_at: t.created_at,
    notes: null,
    assigned_notary_id: null,
    requested_by: null,
    properties: { title: t.property_title },
    notary_profile: null,
    requester_profile: null,
    brc_documents: [],
    teamOnly: true,
  };
}

/* ------------------------------------------------------------------ */
/*  Status mapping                                                     */
/* ------------------------------------------------------------------ */

/* Shared with the detail screen and the admin console so the new
   PENDIENTE_EMISION_BRC state reads the same everywhere. */
const STATUS_LABELS = BRC_STATUS_SHORT_LABELS;
const STATUS_BADGE_STYLES = BRC_STATUS_BADGE_STYLES;

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function getEstadoBadge(status: string) {
  const label = STATUS_LABELS[status] ?? status;
  const style =
    STATUS_BADGE_STYLES[status] ??
    "bg-gray-100 text-gray-600 border border-gray-200";
  return (
    <span
      className={`inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-semibold ${style}`}
    >
      {label}
    </span>
  );
}

function getProgressFromDocs(docs: BrcDocument[]) {
  if (docs.length === 0) return 0;
  const completed = docs.filter(
    (d) => d.status === "APROBADO" || d.status === "VALIDADO"
  ).length;
  return Math.round((completed / docs.length) * 100);
}

function getStatusProgress(status: string, docProgress: number) {
  if (status === "CERTIFICADO") return 100;
  if (status === "RECHAZADO") return docProgress;
  // The notary signed off; only BitHauss's issuance is left.
  if (status === "PENDIENTE_EMISION_BRC") return Math.max(docProgress, 90);
  if (status === "VALIDACION_NOTARIAL") return Math.max(docProgress, 80);
  if (status === "EN_REVISION") return Math.max(docProgress, 30);
  return docProgress;
}

function getProgressColor(progreso: number) {
  if (progreso >= 100) return "var(--brand-to)";
  if (progreso >= 60) return "var(--brand-from)";
  if (progreso >= 30) return "hsl(45 93% 47%)";
  return "hsl(0 72% 51%)";
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("es-MX", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function ExpedientesPage() {
  const { user } = useUser();
  const { companies, active, ready } = useCompany();
  const router = useRouter();
  const [expedientes, setExpedientes] = useState<Expediente[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [selectedExp, setSelectedExp] = useState<Expediente | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [eligibleProps, setEligibleProps] = useState<EligibleProperty[]>([]);
  const [loadingEligible, setLoadingEligible] = useState(false);
  /**
   * Si el usuario tiene al menos una propiedad (no archivada). Sin ella no
   * hay nada que certificar, así que el estado vacío y el modal lo mandan a
   * publicar en vez de a elegir propiedad. `null` mientras se consulta.
   */
  const [hasProperties, setHasProperties] = useState<boolean | null>(null);

  useEffect(() => {
    document.body.style.overflow = selectedExp || showNewModal ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [selectedExp, showNewModal]);

  const userId = user?.id;
  const handleOpenNewModal = useCallback(async () => {
    if (!userId) return;
    setShowNewModal(true);
    setLoadingEligible(true);
    try {
      const supabase = createClient();
      // Solo el dueño solicita el BRC; la inmobiliaria elegida acota la lista.
      let query = supabase
        .from("properties")
        .select("id, title, address_line, city, state, price, currency")
        .eq("owner_id", userId)
        .eq("brc_status", "NO_SOLICITADO");
      if (active) query = query.eq("company_id", active.id);
      const { data } = await query.order("created_at", { ascending: false });
      setEligibleProps((data as EligibleProperty[]) ?? []);
    } catch {
      setEligibleProps([]);
    } finally {
      setLoadingEligible(false);
    }
  }, [userId, active]);

  const isNotario = user?.role === "NOTARIO";
  const isAdmin = user?.role === "ADMIN";

  /* ---- Admin: expedientes esperando que BitHauss emita el BRC ---- */
  const [pendingIssuance, setPendingIssuance] = useState(0);
  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    (async () => {
      const { count } = await createClient()
        .from("brc_expedientes")
        .select("id", { count: "exact", head: true })
        .eq("status", "PENDIENTE_EMISION_BRC");
      if (!cancelled) setPendingIssuance(count ?? 0);
    })();
    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  /* ---- ¿Tiene propiedades? (solo dueños) ---- */
  useEffect(() => {
    if (!user || user.role === "NOTARIO") return;
    let cancelled = false;
    (async () => {
      const { data, error } = await createClient()
        .from("properties")
        .select("id")
        .eq("owner_id", user.id)
        .neq("status", "ARCHIVADO")
        .limit(1);
      if (cancelled) return;
      // Ante un error asumimos que sí tiene, para no esconder el flujo normal.
      setHasProperties(error ? true : (data?.length ?? 0) > 0);
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  /* ---- El recorrido guiado abre el modal "Nueva Solicitud" con un evento ---- */
  useEffect(() => {
    if (isNotario) return;
    const handler = () => {
      void handleOpenNewModal();
    };
    window.addEventListener(EXPEDIENTES_NUEVA_SOLICITUD_EVENT, handler);
    return () => window.removeEventListener(EXPEDIENTES_NUEVA_SOLICITUD_EVENT, handler);
  }, [isNotario, handleOpenNewModal]);

  /* ---- Fetch expedientes ---- */
  useEffect(() => {
    if (!user) return;
    const isNotary = user.role === "NOTARIO";
    if (!isNotary && !ready) return;
    const me = user;
    let cancelled = false;

    async function fetchExpedientes() {
      const supabase = createClient();

      // !inner solo cuando se filtra por inmobiliaria: un notario no puede leer
      // un inmueble pausado o vendido y, con !inner, perdería su expediente.
      const base = (byCompany = false) => supabase
        .from("brc_expedientes")
        .select(
          `
          id,
          property_id,
          status,
          notes,
          created_at,
          assigned_notary_id,
          requested_by,
          ${byCompany ? "properties!inner" : "properties"} ( title, company_id ),
          notary_profile:profiles!brc_expedientes_assigned_notary_id_fkey ( first_name, last_name ),
          requester_profile:profiles!brc_expedientes_requested_by_fkey ( first_name, last_name ),
          brc_documents (
            id,
            document_type_id,
            file_name,
            status,
            rejection_reason,
            owner_instruction,
            reviewed_at,
            ocr_valid,
            ocr_confidence,
            brc_document_types ( name )
          )
        `
        )
        // Drafts are not requests yet — they live in the property's own
        // "Solicitar certificación" screen until the owner submits them.
        .neq("status", "BORRADOR")
        .order("created_at", { ascending: false });

      // Mismo alcance que Mis Propiedades: la inmobiliaria elegida o, con
      // "Todas", lo propio más lo de las inmobiliarias que la sesión opera.
      const ownQuery = isNotary
        ? base().eq("assigned_notary_id", me.id)
        : active
          ? me.role === "ADMIN"
            ? base(true).eq("properties.company_id", active.id)
            : base(true).eq("properties.company_id", active.id).eq("requested_by", me.id)
          : me.role === "ADMIN"
            ? base()
            : base().eq("requested_by", me.id);
      // Del resto del equipo solo llegan inmueble, estatus y fecha (045).
      const wantsTeam = !isNotary && me.role !== "ADMIN" && companies.length > 0;
      const [own, team] = await Promise.all([
        ownQuery,
        wantsTeam
          ? supabase.rpc("team_expedientes", { p_company_id: active?.id ?? null })
          : Promise.resolve({ data: [], error: null }),
      ]);
      if (cancelled) return;

      if (!own.error) {
        const teamRows = team.error ? [] : ((team.data ?? []) as TeamExpediente[]);
        setExpedientes(
          // Lo propio va al final: gana sobre la versión resumida.
          mergeExpedientes([
            teamRows.map(fromTeam),
            (own.data ?? []) as unknown as Expediente[],
          ])
        );
      }
      setLoading(false);
    }

    fetchExpedientes();
    return () => {
      cancelled = true;
    };
  }, [user, companies, active, ready]);

  /** Dueño sin ninguna propiedad (no archivada): hay que publicar antes. */
  const needsProperty = !isNotario && hasProperties === false && companies.length === 0;

  /** Opera la inmobiliaria pero no es su dueño: ve, no solicita. */
  const isTeamOnly =
    !isNotario && hasProperties === false && companies.some((c) => c.access === "ADMINISTRADOR");

  /* ---- Stats ---- */
  const stats = [
    {
      label: isNotario ? "Expedientes Asignados" : "Total Solicitudes",
      value: String(expedientes.length),
      icon: FileText,
      color: "var(--brand-from)",
      bgColor: "color-mix(in srgb, var(--brand-from) 10%, transparent)",
      glow: "color-mix(in srgb, var(--brand-from) 12%, transparent)",
    },
    {
      label: "En revisión",
      value: String(
        expedientes.filter(
          (e) =>
            e.status === "EN_REVISION" ||
            e.status === "DOCUMENTACION_PENDIENTE" ||
            e.status === "VALIDACION_NOTARIAL" ||
            e.status === "PENDIENTE_EMISION_BRC"
        ).length
      ),
      icon: Clock,
      color: "hsl(45 93% 47%)",
      bgColor: "hsl(45 93% 47% / 0.1)",
      glow: "hsl(45 93% 47% / 0.12)",
    },
    {
      label: "Certificados",
      value: String(
        expedientes.filter((e) => e.status === "CERTIFICADO").length
      ),
      icon: CheckCircle2,
      color: "var(--brand-to)",
      bgColor: "color-mix(in srgb, var(--brand-to) 10%, transparent)",
      glow: "color-mix(in srgb, var(--brand-to) 12%, transparent)",
    },
    {
      label: "Rechazados",
      value: String(
        expedientes.filter((e) => e.status === "RECHAZADO").length
      ),
      icon: XCircle,
      color: "hsl(0 72% 51%)",
      bgColor: "hsl(0 72% 51% / 0.1)",
      glow: "hsl(0 72% 51% / 0.12)",
    },
  ];

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* ============================================================ */}
      {/*  Header                                                      */}
      {/* ============================================================ */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2
            className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl"
            style={{ fontFamily: "Barlow, Inter, sans-serif" }}
          >
            {isNotario ? "Expedientes Asignados" : "Certificados BRC"}
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            {isNotario
              ? "Revisa y valida los expedientes de certificación asignados."
              : "Gestiona tus solicitudes de certificados de bienes raíces."}
          </p>
        </div>
        {!isNotario && (
          <button
            type="button"
            data-tour="exp:nueva"
            onClick={handleOpenNewModal}
            className={PRIMARY_BTN}
            style={{ background: BRAND_GRADIENT }}
          >
            <Plus className="h-4 w-4" />
            Nueva Solicitud
          </button>
        )}
      </div>

      {isAdmin && pendingIssuance > 0 && (
        <Link
          href="/dashboard/admin/emision-brc"
          className="flex items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900 transition-colors hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
        >
          <span>
            <strong>
              {pendingIssuance === 1
                ? "1 expediente espera"
                : `${pendingIssuance} expedientes esperan`}
            </strong>{" "}
            que BitHauss emita su BRC.
          </span>
          <span className="shrink-0 font-semibold">Emitir BRC →</span>
        </Link>
      )}

      {/* ============================================================ */}
      {/*  Stats Cards                                                 */}
      {/* ============================================================ */}
      <div data-tour="exp:resumen" className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <SpotlightCard
            key={stat.label}
            padding="md"
            spotlightColor={stat.glow}
          >
            <div className="relative flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-gray-500">{stat.label}</p>
                <p
                  className="mt-2 text-3xl font-bold tracking-tight text-gray-900"
                  style={{ fontFamily: "Barlow, Inter, sans-serif" }}
                >
                  {stat.value}
                </p>
              </div>
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                style={{ background: stat.bgColor }}
              >
                <stat.icon className="h-5 w-5" style={{ color: stat.color }} />
              </div>
            </div>
          </SpotlightCard>
        ))}
      </div>

      {/* ============================================================ */}
      {/*  Empty State                                                 */}
      {/* ============================================================ */}
      {expedientes.length === 0 && (
        <SpotlightCard
          data-tour="exp:lista"
          padding="none"
          className="flex flex-col items-center justify-center px-6 py-16 text-center"
        >
          <div className="relative mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50">
            <Inbox className="h-7 w-7 text-blue-500" />
          </div>
          <h3
            className="relative mb-1 text-lg font-bold text-gray-900"
            style={{ fontFamily: "Barlow, Inter, sans-serif" }}
          >
            {isNotario
              ? "Sin expedientes asignados"
              : needsProperty
                ? "Primero publica una propiedad"
                : "Sin expedientes"}
          </h3>
          <p className="relative mb-6 max-w-sm text-sm text-gray-500">
            {isNotario
              ? "Aún no tienes expedientes asignados para revisión."
              : needsProperty
                ? "El certificado BRC se emite sobre una propiedad publicada. Publica la tuya y después solicita aquí su certificación."
                : "Aún no tienes solicitudes de certificación BRC. Comienza seleccionando una propiedad para certificar."}
          </p>
          {!isNotario &&
            (needsProperty ? (
              <Link
                href="/dashboard/propiedades/nueva"
                data-tour="exp:vacio-cta"
                className={`${PRIMARY_BTN} relative px-6`}
                style={{ background: BRAND_GRADIENT }}
              >
                <Plus className="h-4 w-4" />
                Publicar mi primera propiedad
              </Link>
            ) : (
              <button
                type="button"
                data-tour="exp:vacio-cta"
                onClick={handleOpenNewModal}
                className={`${PRIMARY_BTN} relative px-6`}
                style={{ background: BRAND_GRADIENT }}
              >
                <Plus className="h-4 w-4" />
                Crear mi primera solicitud
              </button>
            ))}
        </SpotlightCard>
      )}

      {/* ============================================================ */}
      {/*  Expedientes List                                            */}
      {/* ============================================================ */}
      {isNotario ? (
        /* ── Notary Table View ── */
        <SpotlightCard padding="none">
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[900px] text-left">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50/70 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                  <th className="px-5 py-3">Propiedad</th>
                  <th className="px-4 py-3">Solicitante</th>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">Docs Recibidos</th>
                  <th className="px-4 py-3">Docs Validados</th>
                  <th className="px-4 py-3 text-center">OCR</th>
                  <th className="px-4 py-3">Docs Rechazados</th>
                  <th className="px-4 py-3 text-center">Progreso</th>
                  <th className="px-4 py-3 text-center">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {expedientes.map((exp) => {
                  const docProgress = getProgressFromDocs(exp.brc_documents);
                  const progreso = getStatusProgress(exp.status, docProgress);
                  const requesterName = exp.requester_profile
                    ? `${exp.requester_profile.first_name} ${exp.requester_profile.last_name}`
                    : "Sin nombre";
                  const propertyTitle = exp.properties?.title ?? "Propiedad";

                  const totalDocs = exp.brc_documents.length;
                  const validados = exp.brc_documents.filter(
                    (d) => d.status === "VALIDADO" || d.status === "APROBADO"
                  ).length;
                  const rechazados = exp.brc_documents.filter(
                    (d) => d.status === "RECHAZADO"
                  ).length;
                  const ocrValidos = exp.brc_documents.filter((d) => d.ocr_valid === true).length;
                  const ocrAltaConfianza = exp.brc_documents.filter(
                    (d) => d.ocr_valid === true && d.ocr_confidence === "high"
                  ).length;

                  return (
                    <tr key={exp.id} className="text-sm hover:bg-gray-50/50 transition-colors">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50">
                            <ShieldBrc className="h-4 w-4 text-blue-600" />
                          </div>
                          <p className="font-bold text-gray-900 truncate max-w-[200px]" style={{ fontFamily: "Barlow, Inter, sans-serif" }}>
                            {propertyTitle}
                          </p>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-1.5 text-gray-600">
                          <User className="h-3.5 w-3.5 text-gray-400" />
                          <span className="text-xs">{requesterName}</span>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-xs text-gray-500">
                        {formatDate(exp.created_at)}
                      </td>
                      <td className="px-4 py-4">
                        {getEstadoBadge(exp.status)}
                      </td>
                      <td className="px-4 py-4 text-center">
                        <span className="inline-flex items-center rounded-md bg-blue-50 px-2 py-0.5 text-xs font-bold text-blue-700 border border-blue-200">
                          {totalDocs}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-center">
                        <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-bold border ${
                          validados > 0 ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-gray-50 text-gray-400 border-gray-200"
                        }`}>
                          {validados}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-center">
                        {totalDocs > 0 ? (
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-bold border ${
                              ocrAltaConfianza === totalDocs
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : ocrValidos > 0
                                ? "bg-amber-50 text-amber-700 border-amber-200"
                                : "bg-gray-50 text-gray-400 border-gray-200"
                            }`}
                            title={`${ocrAltaConfianza} alta · ${ocrValidos - ocrAltaConfianza} media/baja · ${totalDocs - ocrValidos} sin validar`}
                          >
                            {ocrValidos}/{totalDocs}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-center">
                        <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-bold border ${
                          rechazados > 0 ? "bg-red-50 text-red-600 border-red-200" : "bg-gray-50 text-gray-400 border-gray-200"
                        }`}>
                          {rechazados}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-2 min-w-[100px]">
                          <div className="h-1.5 flex-1 rounded-full bg-gray-100">
                            <div
                              className="h-1.5 rounded-full transition-all duration-500"
                              style={{ width: `${progreso}%`, background: getProgressColor(progreso) }}
                            />
                          </div>
                          <span className="text-[11px] font-bold text-gray-500 w-8 text-right">{progreso}%</span>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-center">
                        {!exp.teamOnly && (
                        <Link
                          href={`/dashboard/expedientes/${exp.id}`}
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-sm transition-[opacity,box-shadow] hover:opacity-90 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 focus-visible:ring-offset-2"
                          style={{ background: BRAND_GRADIENT }}
                        >
                          Revisar
                          <ArrowUpRight className="h-3 w-3" />
                        </Link>
)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </SpotlightCard>
      ) : (
        /* ── Owner Card View ── */
        <div
          data-tour={expedientes.length > 0 ? "exp:lista" : undefined}
          className="space-y-4"
        >
          {expedientes.map((exp) => {
            const docProgress = getProgressFromDocs(exp.brc_documents);
            const progreso = getStatusProgress(exp.status, docProgress);
            const notaryName = exp.notary_profile
              ? `Lic. ${exp.notary_profile.first_name} ${exp.notary_profile.last_name}`
              : "Sin asignar";
            const propertyTitle = exp.properties?.title ?? "Propiedad";

            return (
              <SpotlightCard key={exp.id} padding="none" interactive>
                {/* Main row */}
                <div className="relative p-6">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    {/* Left: Property + Date */}
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50">
                        <ShieldBrc className="h-5 w-5 text-blue-600" />
                      </div>
                      <div className="min-w-0">
                        <h4
                          className="font-bold text-gray-900 truncate"
                          style={{ fontFamily: "Barlow, Inter, sans-serif" }}
                        >
                          {propertyTitle}
                        </h4>
                        <p className="mt-0.5 text-sm text-gray-500">
                          Solicitud: {formatDate(exp.created_at)}
                        </p>
                      </div>
                    </div>

                    {/* Center: Status + Person */}
                    <div className="flex flex-wrap items-center gap-3">
                      {getEstadoBadge(exp.status)}
                      <div className="flex items-center gap-1.5 text-sm text-gray-500">
                        <User className="h-3.5 w-3.5" />
                        {notaryName}
                      </div>
                    </div>

                    {/* Right: Progress + Actions */}
                    <div className="flex items-center gap-4">
                      {/* Progress bar */}
                      <div className="flex items-center gap-3 min-w-[160px]">
                        <div className="h-2 flex-1 rounded-full bg-gray-100">
                          <div
                            className="h-2 rounded-full transition-all duration-500"
                            style={{
                              width: `${progreso}%`,
                              background: getProgressColor(progreso),
                            }}
                          />
                        </div>
                        <span className="text-sm font-semibold text-gray-600 w-10 text-right">
                          {progreso}%
                        </span>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedExp(exp)}
                          className={`${SECONDARY_BTN} text-xs`}
                        >
                          Ver Expediente
                          <ArrowUpRight className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          aria-expanded={expandedId === exp.id}
                          aria-label={
                            expandedId === exp.id
                              ? "Ocultar checklist de documentos"
                              : "Mostrar checklist de documentos"
                          }
                          onClick={() =>
                            setExpandedId(expandedId === exp.id ? null : exp.id)
                          }
                          className="flex h-11 w-11 items-center justify-center rounded-xl border border-gray-200 text-gray-500 transition-colors duration-200 hover:bg-gray-50 hover:text-gray-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 focus-visible:ring-offset-2"
                        >
                          {expandedId === exp.id ? (
                            <ChevronUp className="h-4 w-4" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Expanded: Document Checklist */}
                {expandedId === exp.id && (
                  <div className="relative border-t border-gray-100 bg-gray-50/60 px-6 py-4">
                    <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-400">
                      Checklist de Documentos
                    </p>
                    <div className="flex flex-wrap gap-3">
                      {exp.brc_documents.length > 0 ? (
                        exp.brc_documents.map((doc) => {
                          const completado =
                            doc.status === "APROBADO" || doc.status === "VALIDADO";
                          const rechazado = doc.status === "RECHAZADO";
                          const docName =
                            doc.brc_document_types?.name ?? doc.file_name;
                          return (
                            <div
                              key={doc.id}
                              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium transition-all duration-200 ${
                                completado
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                  : rechazado
                                  ? "border-red-200 bg-red-50 text-red-700"
                                  : "border-amber-200 bg-amber-50 text-amber-700"
                              }`}
                            >
                              {completado ? (
                                <CheckCircle2 className="h-4 w-4" />
                              ) : rechazado ? (
                                <XCircle className="h-4 w-4" />
                              ) : (
                                <AlertCircle className="h-4 w-4" />
                              )}
                              {docName}
                            </div>
                          );
                        })
                      ) : (
                        <p className="text-sm text-gray-400">
                          {exp.teamOnly ? "Los documentos solo los ve quien hizo la solicitud." : "No se han subido documentos aun."}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </SpotlightCard>
            );
          })}
        </div>
      )}

      {/* ============================================================ */}
      {/*  Nueva Solicitud Modal                                       */}
      {/* ============================================================ */}
      {showNewModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
          onClick={() => setShowNewModal(false)}
        >
          <div
            className="w-full max-w-lg mx-4 max-h-[80vh] overflow-hidden rounded-2xl bg-white shadow-2xl animate-fade-in-up"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div
              className="p-6 text-white"
              style={{ background: BRAND_GRADIENT }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-white/20 flex items-center justify-center">
                    <ShieldBrc className="h-5 w-5 text-white" />
                  </div>
                  <div>
                    <h3
                      className="text-lg font-bold"
                      style={{ fontFamily: "Barlow, Inter, sans-serif" }}
                    >
                      Nueva Solicitud BRC
                    </h3>
                    <p className="text-sm text-white/70">
                      Selecciona una propiedad para certificar
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Cerrar"
                  onClick={() => setShowNewModal(false)}
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-white/20 transition-colors hover:bg-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                >
                  <X className="h-4 w-4 text-white" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="overflow-y-auto max-h-[calc(80vh-100px)] p-6">
              {loadingEligible ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
                </div>
              ) : eligibleProps.length === 0 && needsProperty ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <Building2 className="h-12 w-12 text-blue-200 mb-3" />
                  <p className="text-sm font-semibold text-gray-700 mb-1">
                    Primero publica una propiedad
                  </p>
                  <p className="text-sm text-gray-500 max-w-xs">
                    El certificado BRC se emite sobre una propiedad publicada.
                    Publica la tuya y vuelve aquí para solicitar su certificación.
                  </p>
                  <Link
                    href="/dashboard/propiedades/nueva"
                    onClick={() => setShowNewModal(false)}
                    className={`${PRIMARY_BTN} mt-5 px-6`}
                    style={{ background: BRAND_GRADIENT }}
                  >
                    <Plus className="h-4 w-4" />
                    Publicar mi primera propiedad
                  </Link>
                </div>
              ) : eligibleProps.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <CheckCircle2 className="h-12 w-12 text-emerald-300 mb-3" />
                  <p className="text-sm font-semibold text-gray-700 mb-1">
                    Sin propiedades elegibles
                  </p>
                  <p className="text-sm text-gray-500 max-w-xs">
                    {isTeamOnly
                      ? "Solo la cuenta dueña de la inmobiliaria puede solicitar el BRC."
                      : "Todas tus propiedades ya tienen certificación o están en proceso."}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {eligibleProps.map((prop) => (
                    <button
                      key={prop.id}
                      onClick={() => {
                        setShowNewModal(false);
                        router.push(
                          `/dashboard/propiedades/${prop.id}/solicitar-brc`
                        );
                      }}
                      type="button"
                      className="group w-full rounded-xl border border-gray-200/70 bg-white p-4 text-left transition-[border-color,box-shadow,transform] duration-200 hover:border-blue-200/80 hover:shadow-[0_8px_20px_-12px_rgba(37,99,235,0.35)] motion-safe:hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 focus-visible:ring-offset-2"
                    >
                      <div className="flex items-center gap-4">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 transition-colors group-hover:bg-blue-100/80">
                          <Building2 className="h-5 w-5 text-blue-600" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-gray-900 truncate text-sm">
                            {prop.title}
                          </p>
                          {(prop.address_line || prop.city) && (
                            <p className="mt-0.5 text-xs text-gray-500 flex items-center gap-1 truncate">
                              <MapPin className="h-3 w-3 shrink-0" />
                              {[prop.address_line, prop.city, prop.state]
                                .filter(Boolean)
                                .join(", ")}
                            </p>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-bold text-gray-900">
                            {new Intl.NumberFormat("es-MX", {
                              style: "currency",
                              currency: prop.currency || "MXN",
                              minimumFractionDigits: 0,
                              maximumFractionDigits: 0,
                            }).format(prop.price)}
                          </p>
                        </div>
                        <ArrowUpRight className="h-4 w-4 shrink-0 text-gray-300 transition-colors group-hover:text-gray-500" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/*  Expediente Detail Modal                                     */}
      {/* ============================================================ */}
      {selectedExp && (() => {
        const docProgress = getProgressFromDocs(selectedExp.brc_documents);
        const progreso = getStatusProgress(selectedExp.status, docProgress);
        const notaryName = selectedExp.notary_profile
          ? `Lic. ${selectedExp.notary_profile.first_name} ${selectedExp.notary_profile.last_name}`
          : "Sin asignar";
        const propertyTitle = selectedExp.properties?.title ?? "Propiedad";

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
            onClick={() => setSelectedExp(null)}
          >
            <div
              className="w-full max-w-2xl mx-4 max-h-[90vh] overflow-y-auto rounded-2xl bg-white shadow-2xl animate-fade-in-up"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div
                className="p-6 text-white sticky top-0 z-10"
                style={{ background: BRAND_GRADIENT }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-white/20 flex items-center justify-center">
                      <ShieldBrc className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <h3
                        className="text-lg font-bold"
                        style={{ fontFamily: "Barlow, Inter, sans-serif" }}
                      >
                        {propertyTitle}
                      </h3>
                      <p className="text-sm text-white/70">
                        Expediente BRC #{selectedExp.id.slice(0, 8)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Cerrar"
                    onClick={() => setSelectedExp(null)}
                    className="flex h-11 w-11 items-center justify-center rounded-full bg-white/20 transition-colors hover:bg-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                  >
                    <X className="h-4 w-4 text-white" />
                  </button>
                </div>
              </div>

              <div className="p-6 space-y-6">
                {/* Status & Progress */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-xl bg-gray-50 p-4">
                    <p className="text-xs text-gray-400 mb-1">Estado</p>
                    {getEstadoBadge(selectedExp.status)}
                  </div>
                  <div className="rounded-xl bg-gray-50 p-4">
                    <p className="text-xs text-gray-400 mb-1">Progreso</p>
                    <div className="flex items-center gap-3">
                      <div className="h-2 flex-1 rounded-full bg-gray-200">
                        <div
                          className="h-2 rounded-full transition-all"
                          style={{
                            width: `${progreso}%`,
                            background: getProgressColor(progreso),
                          }}
                        />
                      </div>
                      <span className="text-sm font-bold text-gray-700">
                        {progreso}%
                      </span>
                    </div>
                  </div>
                </div>

                {/* Info */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-xl border border-gray-100 p-4">
                    <div className="flex items-center gap-2 mb-1">
                      <Clock className="h-3.5 w-3.5 text-gray-400" />
                      <p className="text-xs text-gray-400">
                        Fecha de solicitud
                      </p>
                    </div>
                    <p className="text-sm font-semibold text-gray-900">
                      {formatDate(selectedExp.created_at)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-gray-100 p-4">
                    <div className="flex items-center gap-2 mb-1">
                      <User className="h-3.5 w-3.5 text-gray-400" />
                      <p className="text-xs text-gray-400">Notario asignado</p>
                    </div>
                    <p className="text-sm font-semibold text-gray-900">
                      {notaryName}
                    </p>
                  </div>
                </div>

                {/* Notes */}
                {selectedExp.notes && (
                  <div className="rounded-xl border border-gray-100 p-4">
                    <p className="text-xs text-gray-400 mb-1">Notas</p>
                    <p className="text-sm text-gray-700">{selectedExp.notes}</p>
                  </div>
                )}

                {/* Documents Checklist */}
                <div>
                  <h4
                    className="text-sm font-bold text-gray-900 mb-3 uppercase tracking-wider"
                    style={{ fontFamily: "Barlow, Inter, sans-serif" }}
                  >
                    Documentos del expediente
                  </h4>
                  <div className="space-y-2">
                    {selectedExp.brc_documents.length > 0 ? (
                      selectedExp.brc_documents.map((doc) => {
                        // Three states, not two: a rejected document used to
                        // fall into the amber "pendiente" bucket, so the owner
                        // never saw that the notary had turned it down — nor
                        // what to do about it.
                        const completado =
                          doc.status === "APROBADO" || doc.status === "VALIDADO";
                        const rechazado = doc.status === "RECHAZADO";
                        const docName =
                          doc.brc_document_types?.name ?? doc.file_name;
                        const tone = completado
                          ? {
                              box: "bg-emerald-50",
                              icon: "bg-emerald-100",
                              badge: "bg-emerald-100 text-emerald-700",
                              label: "Completado",
                              caption: "Documento recibido y validado",
                            }
                          : rechazado
                            ? {
                                box: "bg-red-50",
                                icon: "bg-red-100",
                                badge: "bg-red-100 text-red-700",
                                label: "Rechazado",
                                caption: "Debes subir este documento de nuevo",
                              }
                            : {
                                box: "bg-amber-50",
                                icon: "bg-amber-100",
                                badge: "bg-amber-100 text-amber-700",
                                label: "Pendiente",
                                caption: "Pendiente de validacion",
                              };
                        return (
                          <div
                            key={doc.id}
                            className={`rounded-xl p-3 transition-colors ${tone.box}`}
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3">
                                <div
                                  className={`h-8 w-8 rounded-lg flex items-center justify-center ${tone.icon}`}
                                >
                                  {completado ? (
                                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                                  ) : rechazado ? (
                                    <XCircle className="h-4 w-4 text-red-600" />
                                  ) : (
                                    <AlertCircle className="h-4 w-4 text-amber-600" />
                                  )}
                                </div>
                                <div>
                                  <p className="text-sm font-medium text-gray-900">
                                    {docName}
                                  </p>
                                  <p className="text-xs text-gray-500">
                                    {tone.caption}
                                  </p>
                                </div>
                              </div>
                              <span
                                className={`shrink-0 text-xs font-semibold px-2.5 py-1 rounded-lg ${tone.badge}`}
                              >
                                {tone.label}
                              </span>
                            </div>

                            {rechazado && (doc.rejection_reason || doc.owner_instruction) && (
                              <div className="mt-2 space-y-1 rounded-lg border border-red-200 bg-white/70 px-3 py-2">
                                {doc.rejection_reason && (
                                  <p className="text-xs text-red-700">
                                    <span className="font-semibold">Motivo: </span>
                                    {doc.rejection_reason}
                                  </p>
                                )}
                                {doc.owner_instruction && (
                                  <p className="text-xs text-gray-700">
                                    <span className="font-semibold">Qué hacer: </span>
                                    {doc.owner_instruction}
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })
                    ) : (
                      <div className="rounded-xl bg-gray-50 p-4 text-center">
                        <p className="text-sm text-gray-400">
                          {selectedExp.teamOnly ? "Los documentos solo los ve quien hizo la solicitud." : "No se han subido documentos aun."}
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setSelectedExp(null)}
                    className={`${SECONDARY_BTN} flex-1`}
                  >
                    Cerrar
                  </button>
                  {/* Was a dead button with no onClick. The detail screen is
                      where documents are reviewed and corrected. */}
                  {!selectedExp.teamOnly && (
                        <Link
                    href={`/dashboard/expedientes/${selectedExp.id}`}
                    className={`${PRIMARY_BTN} flex-1`}
                    style={{ background: BRAND_GRADIENT }}
                  >
                    {selectedExp.brc_documents.some(
                      (d) => d.status === "RECHAZADO",
                    )
                      ? "Corregir documentos"
                      : "Ver expediente"}
                  </Link>
)}
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
