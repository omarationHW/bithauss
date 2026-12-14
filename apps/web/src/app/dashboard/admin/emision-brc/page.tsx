"use client";

/**
 * Emitir BRC — paso B de la certificación.
 *
 * La notaría emite el Certificado Notarial; BitHauss lo revisa y emite el
 * BRC, que asigna folio y pone el sello en la publicación. Esta pantalla
 * muestra la cola de expedientes, da acceso al Certificado Notarial de cada
 * uno y emite. Antes vivía en el panel aparte /admin/brc.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Clock, Eye, FileText, Loader2, Scale, Stamp } from "lucide-react";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { getSignedDocumentUrl } from "@/lib/private-storage";
import {
  BRC_STATUS,
  BRC_STATUS_BADGE_STYLES,
  BRC_STATUS_SHORT_LABELS,
} from "@/lib/brc-notarial";
import { ShieldBrc } from "@/components/ui/shield-brc";
import { SpotlightCard } from "@/components/ui/spotlight-card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useUser } from "../../_context/user-context";
import {
  AdminPageHeader,
  FIELD,
  KpiGrid,
  ListState,
  NoAccess,
  Notice,
  PRIMARY_BTN,
  SECONDARY_BTN,
  callApi,
  formatDate,
} from "@/components/dashboard/admin-ui";

/* ------------------------------------------------------------------ */
/*  Tipos                                                              */
/* ------------------------------------------------------------------ */

interface ProfileLite {
  id: string;
  first_name: string | null;
  last_name: string | null;
}

interface NotarialCertificateLite {
  id: string;
  expediente_id: string;
  file_url: string;
  file_name: string;
  observations: string | null;
  issued_at: string;
}

interface AdminExpediente {
  id: string;
  status: string;
  created_at: string;
  propertyTitle: string;
  propertyLocation: string;
  applicant: string;
  notary: string | null;
  notarialCertificate: NotarialCertificateLite | null;
}

/** Cada pestaña agrupa estados del expediente, en orden del proceso. */
const TABS: { key: string; label: string; statuses: string[] | null }[] = [
  { key: "emision", label: "Por emitir", statuses: [BRC_STATUS.PENDIENTE_EMISION_BRC] },
  {
    key: "revision",
    label: "En revisión",
    statuses: [BRC_STATUS.EN_REVISION, BRC_STATUS.DOCUMENTACION_PENDIENTE],
  },
  { key: "notarial", label: "Con notaría", statuses: [BRC_STATUS.VALIDACION_NOTARIAL] },
  { key: "certificados", label: "Certificados", statuses: [BRC_STATUS.CERTIFICADO] },
  { key: "rechazados", label: "Rechazados", statuses: [BRC_STATUS.RECHAZADO] },
  { key: "todos", label: "Todos", statuses: null },
];

function fullName(profile: ProfileLite | undefined): string | null {
  if (!profile) return null;
  const name = [profile.first_name, profile.last_name].filter(Boolean).join(" ").trim();
  return name.length > 0 ? name : null;
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-lg border px-2 py-0.5 text-[11px] font-semibold",
        BRC_STATUS_BADGE_STYLES[status] ?? "border-gray-200 bg-gray-100 text-gray-600",
      )}
    >
      {BRC_STATUS_SHORT_LABELS[status] ?? status}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Página                                                             */
/* ------------------------------------------------------------------ */

export default function EmisionBrcPage() {
  const { user } = useUser();
  const supabase = useMemo(() => createClient(), []);
  const isAdmin = user?.role === "ADMIN";

  const [activeTab, setActiveTab] = useState("emision");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [expedientes, setExpedientes] = useState<AdminExpediente[]>([]);
  const [openingCertId, setOpeningCertId] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  /* Emisión */
  const [issuing, setIssuing] = useState<AdminExpediente | null>(null);
  const [issueObservations, setIssueObservations] = useState("");
  const [issuePdf, setIssuePdf] = useState<File | null>(null);
  const [issueSubmitting, setIssueSubmitting] = useState(false);
  const [issueError, setIssueError] = useState<string | null>(null);
  const [issuedNumber, setIssuedNumber] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const { data: rows, error } = await supabase
        .from("brc_expedientes")
        .select(
          "id, status, created_at, property_id, requested_by, assigned_notary_id, properties ( title, city, state )",
        )
        .neq("status", "BORRADOR")
        .order("created_at", { ascending: false });
      if (error) throw error;

      const list = (rows ?? []) as unknown as {
        id: string;
        status: string;
        created_at: string;
        requested_by: string | null;
        assigned_notary_id: string | null;
        properties: { title: string; city: string | null; state: string | null } | null;
      }[];

      // Dos llaves de la misma tabla apuntan a `profiles`: los nombres se
      // resuelven en otra consulta en vez de un embed ambiguo.
      const profileIds = [
        ...new Set(
          list
            .flatMap((e) => [e.requested_by, e.assigned_notary_id])
            .filter((id): id is string => !!id),
        ),
      ];

      const [{ data: profiles }, { data: certs, error: certError }] = await Promise.all([
        profileIds.length
          ? supabase.from("profiles").select("id, first_name, last_name").in("id", profileIds)
          : Promise.resolve({ data: [] as ProfileLite[] }),
        supabase
          .from("brc_notarial_certificates")
          .select("id, expediente_id, file_url, file_name, observations, issued_at")
          .is("superseded_at", null),
      ]);
      if (certError) throw certError;

      const profileById = new Map(((profiles ?? []) as ProfileLite[]).map((p) => [p.id, p]));
      const certByExpediente = new Map(
        ((certs ?? []) as NotarialCertificateLite[]).map((c) => [c.expediente_id, c]),
      );

      setExpedientes(
        list.map((e) => ({
          id: e.id,
          status: e.status,
          created_at: e.created_at,
          propertyTitle: e.properties?.title ?? "Propiedad sin título",
          propertyLocation: [e.properties?.city, e.properties?.state].filter(Boolean).join(", "),
          applicant: fullName(profileById.get(e.requested_by ?? "")) ?? "—",
          notary: fullName(profileById.get(e.assigned_notary_id ?? "")),
          notarialCertificate: certByExpediente.get(e.id) ?? null,
        })),
      );
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    if (isAdmin) fetchData();
  }, [isAdmin, fetchData]);

  const counts = useMemo(() => {
    const byTab: Record<string, number> = {};
    for (const tab of TABS) {
      byTab[tab.key] = tab.statuses
        ? expedientes.filter((e) => tab.statuses!.includes(e.status)).length
        : expedientes.length;
    }
    return byTab;
  }, [expedientes]);

  const activeStatuses = TABS.find((t) => t.key === activeTab)?.statuses ?? null;
  const visible = activeStatuses
    ? expedientes.filter((e) => activeStatuses.includes(e.status))
    : expedientes;

  /** `brc-documents` es privado: se genera una liga firmada de corta duración. */
  async function openNotarialCertificate(exp: AdminExpediente) {
    if (!exp.notarialCertificate) return;
    setOpeningCertId(exp.id);
    setPageError(null);
    try {
      const signed = await getSignedDocumentUrl(supabase, exp.notarialCertificate.file_url);
      if (!signed) {
        setPageError("No se pudo abrir el Certificado Notarial. Intenta de nuevo.");
        return;
      }
      window.open(signed, "_blank", "noopener,noreferrer");
    } finally {
      setOpeningCertId(null);
    }
  }

  function startIssuing(exp: AdminExpediente) {
    setIssuing(exp);
    setIssueObservations("");
    setIssuePdf(null);
    setIssueError(null);
    setIssuedNumber(null);
  }

  /**
   * El folio NO se manda: el API lo asigna en orden y revisa que no choque.
   * Cualquier folio propuesto por el navegador sería adivinar el
   * identificador de un documento legal.
   */
  async function handleIssueBrc() {
    if (!issuing) return;
    setIssueSubmitting(true);
    setIssueError(null);
    try {
      let pdfUrl: string | undefined;
      if (issuePdf) {
        const path = `certificates/${issuing.id}/brc-${Date.now()}-${issuePdf.name}`;
        const { error: uploadError } = await supabase.storage
          .from("brc-documents")
          .upload(path, issuePdf, { upsert: true });
        if (uploadError) throw new Error("No se pudo subir el PDF. Intenta de nuevo.");
        pdfUrl = supabase.storage.from("brc-documents").getPublicUrl(path).data?.publicUrl;
      }

      const body = await callApi<{ certificate_number?: string }>(
        async () => (await supabase.auth.getSession()).data.session?.access_token,
        `/brc/expedientes/${issuing.id}/issue-brc`,
        { observations: issueObservations.trim() || undefined, pdf_url: pdfUrl },
        "No se pudo emitir el certificado BRC.",
      );
      setIssuedNumber(body.certificate_number ?? "—");
      await fetchData();
    } catch (err) {
      setIssueError(err instanceof Error ? err.message : "No se pudo emitir el certificado BRC.");
    } finally {
      setIssueSubmitting(false);
    }
  }

  if (!user) return null;
  if (!isAdmin) return <NoAccess />;

  return (
    <div className="space-y-8">
      <AdminPageHeader
        title="Emitir BRC"
        description="Cuando la notaría entrega el Certificado Notarial, BitHauss lo revisa y emite el BRC: asigna folio y pone el sello en la publicación."
      />

      <KpiGrid
        loading={loading}
        items={[
          { label: "Por emitir", value: counts.emision ?? 0, hint: "con Certificado Notarial", icon: Stamp, tone: "blue" },
          { label: "En proceso", value: (counts.revision ?? 0) + (counts.notarial ?? 0), hint: "revisión y notaría", icon: Clock, tone: "amber" },
          { label: "Certificados", value: counts.certificados ?? 0, hint: "BRC emitidos", icon: ShieldBrc, tone: "emerald" },
          { label: "Rechazados", value: counts.rechazados ?? 0, hint: "no procedieron", icon: FileText, tone: "red" },
        ]}
      />

      {pageError && <Notice tone="error">{pageError}</Notice>}

      {/* Pestañas */}
      <div
        role="tablist"
        aria-label="Filtrar expedientes"
        className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
      >
        {TABS.map((tab) => {
          const active = tab.key === activeTab;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                "inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl px-3.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300",
                active ? "bg-primary text-primary-foreground" : "text-gray-600 hover:bg-gray-100",
              )}
            >
              {tab.label}
              <span
                className={cn(
                  "rounded-md px-1.5 text-xs",
                  active ? "bg-white/20" : "bg-gray-100 text-gray-500",
                )}
              >
                {loading ? "…" : counts[tab.key] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      <SpotlightCard padding="none">
        <div className="relative">
          {loading ? (
            <ListState state="loading" message="Cargando expedientes…" />
          ) : loadError ? (
            <ListState
              state="error"
              message="No se pudieron cargar los expedientes."
              onRetry={fetchData}
            />
          ) : visible.length === 0 ? (
            <ListState
              state="empty"
              icon={FileText}
              message={
                activeTab === "emision"
                  ? "No hay expedientes esperando emisión. Aparecerán aquí cuando la notaría entregue su Certificado Notarial."
                  : "No hay expedientes en esta vista."
              }
            />
          ) : (
            <ul className="divide-y divide-gray-100">
              {visible.map((exp) => (
                <li
                  key={exp.id}
                  className="flex flex-col gap-3 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:gap-6"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-gray-900">{exp.propertyTitle}</p>
                      <StatusBadge status={exp.status} />
                    </div>
                    <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                      {exp.propertyLocation && <span>{exp.propertyLocation}</span>}
                      <span>Solicita: {exp.applicant}</span>
                      <span className="inline-flex items-center gap-1">
                        <Scale className="h-3 w-3" aria-hidden="true" />
                        {exp.notary ?? "Sin notaría asignada"}
                      </span>
                      <span>{formatDate(exp.created_at)}</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Link href={`/dashboard/expedientes/${exp.id}`} className={SECONDARY_BTN}>
                      <Eye className="h-4 w-4" aria-hidden="true" />
                      Ver expediente
                    </Link>
                    {exp.notarialCertificate && (
                      <button
                        type="button"
                        className={SECONDARY_BTN}
                        disabled={openingCertId === exp.id}
                        onClick={() => openNotarialCertificate(exp)}
                      >
                        {openingCertId === exp.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <FileText className="h-4 w-4" aria-hidden="true" />
                        )}
                        Certificado Notarial
                      </button>
                    )}
                    {exp.status === BRC_STATUS.PENDIENTE_EMISION_BRC && (
                      <button type="button" className={PRIMARY_BTN} onClick={() => startIssuing(exp)}>
                        <Stamp className="h-4 w-4" aria-hidden="true" />
                        Emitir BRC
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </SpotlightCard>

      {/* Emisión */}
      <Dialog
        open={!!issuing}
        onOpenChange={(open) => {
          if (!open && !issueSubmitting) setIssuing(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl">
          <DialogHeader>
            <DialogTitle>Emitir Certificado BRC</DialogTitle>
            <DialogDescription>{issuing?.propertyTitle}</DialogDescription>
          </DialogHeader>

          {issuing && issuedNumber ? (
            <div className="space-y-4">
              <Notice tone="success">
                <p className="font-semibold">Certificado BRC emitido</p>
                <p className="mt-1">
                  Folio <span className="font-mono font-bold">{issuedNumber}</span>. La propiedad ya
                  muestra el sello BRC y el solicitante fue notificado.
                </p>
              </Notice>
              <button type="button" className={cn(PRIMARY_BTN, "w-full")} onClick={() => setIssuing(null)}>
                Listo
              </button>
            </div>
          ) : issuing ? (
            <div className="space-y-5">
              <p className="text-sm text-gray-600">
                El Certificado Notarial es el sustento legal. Al emitir, BitHauss asigna el folio
                (en orden, desde el servidor) y pone el sello en la publicación.
              </p>

              {issuing.notarialCertificate ? (
                <button
                  type="button"
                  onClick={() => openNotarialCertificate(issuing)}
                  className="flex min-h-11 w-full items-center gap-2 rounded-xl border border-gray-200 px-4 py-3 text-left text-sm transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
                >
                  <FileText className="h-4 w-4 text-gray-400" aria-hidden="true" />
                  <span className="flex-1 truncate">{issuing.notarialCertificate.file_name}</span>
                  <span className="text-xs text-gray-500">
                    {formatDate(issuing.notarialCertificate.issued_at)}
                  </span>
                </button>
              ) : (
                <Notice tone="warning">
                  Este expediente no tiene un Certificado Notarial vigente; no se puede emitir.
                </Notice>
              )}

              <div>
                <label htmlFor="brc-observations" className="mb-1.5 block text-sm font-semibold text-gray-700">
                  Observaciones <span className="font-normal text-gray-400">(opcional)</span>
                </label>
                <textarea
                  id="brc-observations"
                  rows={3}
                  value={issueObservations}
                  onChange={(e) => setIssueObservations(e.target.value)}
                  className={cn(FIELD, "resize-none")}
                />
              </div>

              <div>
                <label htmlFor="brc-pdf" className="mb-1.5 block text-sm font-semibold text-gray-700">
                  Certificado BRC en PDF <span className="font-normal text-gray-400">(opcional)</span>
                </label>
                <input
                  id="brc-pdf"
                  type="file"
                  accept="application/pdf,.pdf"
                  className={FIELD}
                  onChange={(e) => setIssuePdf(e.target.files?.[0] ?? null)}
                />
              </div>

              {issueError && <Notice tone="error">{issueError}</Notice>}

              <div className="flex flex-col-reverse gap-3 sm:flex-row">
                <button
                  type="button"
                  className={cn(SECONDARY_BTN, "flex-1")}
                  disabled={issueSubmitting}
                  onClick={() => setIssuing(null)}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className={cn(PRIMARY_BTN, "flex-1")}
                  disabled={issueSubmitting || !issuing.notarialCertificate}
                  onClick={handleIssueBrc}
                >
                  {issueSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Stamp className="h-4 w-4" aria-hidden="true" />
                  )}
                  {issueSubmitting ? "Emitiendo…" : "Emitir BRC"}
                </button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
