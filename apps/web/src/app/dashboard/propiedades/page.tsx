"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Plus,
  Search,
  Pencil,
  Pause,
  Archive,
  ArchiveRestore,
  Eye,
  Users,
  Building2,
  Play,
  MapPin,
  Loader2,
  History,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useUser } from "../_context/user-context";
import { useCompany, propertyScope } from "../_context/company-context";
import { ShieldBrc } from '@/components/ui/shield-brc'
import { SpotlightCard } from "@/components/ui/spotlight-card";
import { HistorialTimeline } from "@/components/dashboard/historial-timeline";
import { PublishedNudge } from "@/components/onboarding/published-nudge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  BRC_STATUS_BADGE_STYLES,
  BRC_STATUS_SHORT_LABELS,
  isBrcInProgress,
} from "@/lib/brc-notarial";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

type DbStatus =
  | "PUBLICADO"
  | "BORRADOR"
  | "PAUSADO"
  | "ARCHIVADO"
  /** Legacy soft delete. Nothing sets it any more — see migration 015. */
  | "ELIMINADO";
/**
 * `properties.brc_status` as the row may CARRY it. The certification flow has
 * four intermediate states (migración 024 added PENDIENTE_EMISION_BRC), so the
 * read type must cover the whole Postgres enum: a narrower type is how the
 * badge and the filter below quietly stopped covering half the flow.
 */
type BrcStatus =
  | "NO_SOLICITADO"
  | "BORRADOR"
  | "EN_REVISION"
  | "DOCUMENTACION_PENDIENTE"
  | "VALIDACION_NOTARIAL"
  | "PENDIENTE_EMISION_BRC"
  | "CERTIFICADO"
  | "RECHAZADO"
  | null;
type TabValue = "todas" | "PUBLICADO" | "BORRADOR" | "PAUSADO" | "ARCHIVADO";

/**
 * Operations a row may CARRY. TRASPASO is retired — it can no longer be
 * chosen when publishing — but historical rows still hold it and must keep
 * rendering, so the read type stays wide.
 */
type OperationType = "VENTA" | "RENTA" | "VENTA_RENTA" | "TRASPASO";
type BrcFilter = "todas" | "CERTIFICADO" | "EN_REVISION" | "NO_SOLICITADO";
type OpFilter = "todas" | OperationType;

interface Property {
  id: string;
  title: string;
  address_line: string | null;
  city: string | null;
  state: string | null;
  price: number | null;
  currency: string | null;
  status: DbStatus;
  brc_status: BrcStatus;
  operation: OperationType;
  lead_count: number;
  view_count: number;
  featured_image_url: string | null;
  brc_certificate_id: string | null;
  created_at: string;
}

const tabs: { label: string; value: TabValue }[] = [
  { label: "Todas", value: "todas" },
  { label: "Publicadas", value: "PUBLICADO" },
  { label: "Borradores", value: "BORRADOR" },
  { label: "Pausadas", value: "PAUSADO" },
  { label: "Archivadas", value: "ARCHIVADO" },
];

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function formatPrice(price: number | null, currency: string | null): string {
  if (price == null) return "Sin precio";
  const cur = currency ?? "MXN";
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: cur,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(price) + ` ${cur}`;
}

function formatLocation(
  address: string | null,
  city: string | null,
  state: string | null,
): string {
  return [address, city, state].filter(Boolean).join(", ") || "Sin ubicación";
}

function estadoBadge(status: DbStatus) {
  const map: Record<DbStatus, { classes: string; label: string }> = {
    PUBLICADO: {
      classes: "bg-emerald-50 text-emerald-600 border-emerald-200",
      label: "Publicado",
    },
    BORRADOR: {
      classes: "bg-gray-100 text-gray-600 border-gray-200",
      label: "Borrador",
    },
    PAUSADO: {
      classes: "bg-amber-50 text-amber-600 border-amber-200",
      label: "Pausado",
    },
    ARCHIVADO: {
      classes: "bg-slate-100 text-slate-600 border-slate-300",
      label: "Archivada",
    },
    ELIMINADO: {
      classes: "bg-red-50 text-red-600 border-red-200",
      label: "Eliminado",
    },
  };
  const info = map[status];
  return (
    <span
      className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-semibold ${info.classes}`}
    >
      {info.label}
    </span>
  );
}

/**
 * Badge for the certification state of a listing.
 *
 * Reads the shared maps in `lib/brc-notarial` instead of a local two-entry
 * table: the local one only knew CERTIFICADO and EN_REVISION, so a property
 * sitting in DOCUMENTACION_PENDIENTE, VALIDACION_NOTARIAL or (since migración
 * 024) PENDIENTE_EMISION_BRC rendered NO badge at all — the owner saw the
 * mark disappear mid-flow and reappear at the end.
 */
function brcBadge(brcStatus: BrcStatus) {
  if (!brcStatus || brcStatus === "NO_SOLICITADO" || brcStatus === "BORRADOR") {
    return null;
  }

  const label = BRC_STATUS_SHORT_LABELS[brcStatus];
  if (!label) return null;
  const classes =
    BRC_STATUS_BADGE_STYLES[brcStatus] ??
    "bg-gray-50 text-gray-600 border-gray-200";

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${classes}`}
    >
      <ShieldBrc className="h-3 w-3" />
      {label}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function PropiedadesPage() {
  const { user } = useUser();
  const { companies, active, ready } = useCompany();
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabValue>("todas");
  const [brcFilter, setBrcFilter] = useState<BrcFilter>("todas");
  const [opFilter, setOpFilter] = useState<OpFilter>("todas");
  const [search, setSearch] = useState("");
  /* Property whose change history is open in the dialog. */
  const [historyProp, setHistoryProp] = useState<Property | null>(null);

  /* ---- Fetch properties ------------------------------------------ */
  // Una respuesta lenta de la inmobiliaria anterior no debe pisar la nueva.
  const fetchSeq = useRef(0);
  const fetchProperties = useCallback(async () => {
    if (!user || !ready) return;
    const seq = ++fetchSeq.current;
    const supabase = createClient();
    const { data, error } = await supabase
      .from("properties")
      .select(
        "id, title, address_line, city, state, price, currency, status, brc_status, operation, lead_count, view_count, featured_image_url, brc_certificate_id, created_at",
      )
      .or(propertyScope(user.id, user.role === "ADMIN", companies, active))
      // Archived listings are still the owner's, so they stay in the list
      // (under their own tab). Only the legacy ELIMINADO rows are hidden.
      .neq("status", "ELIMINADO")
      .order("created_at", { ascending: false });
    if (seq !== fetchSeq.current) return;

    if (!error && data) {
      setProperties(data as Property[]);
    }
    setLoading(false);
  }, [user, companies, active, ready]);

  useEffect(() => {
    fetchProperties();
  }, [fetchProperties]);

  /* ---- Toggle pause / publish ------------------------------------ */
  async function handleTogglePause(prop: Property) {
    const newStatus: DbStatus =
      prop.status === "PAUSADO" ? "PUBLICADO" : "PAUSADO";
    const supabase = createClient();
    const { error } = await supabase
      .from("properties")
      .update({ status: newStatus })
      .eq("id", prop.id);

    if (!error) {
      setProperties((prev) =>
        prev.map((p) => (p.id === prop.id ? { ...p, status: newStatus } : p)),
      );
    }
  }

  /* ---- Archive / restore ------------------------------------------ */
  /**
   * Listings are never destroyed. Archiving takes one off the market and out
   * of the way; it stays in "Archivadas" and can be restored at any time.
   */
  async function handleArchive(prop: Property) {
    const confirmed = window.confirm(
      `¿Archivar "${prop.title}"? Dejará de mostrarse públicamente y podrás restaurarla cuando quieras desde la pestaña "Archivadas".`,
    );
    if (!confirmed) return;
    await setStatus(prop, "ARCHIVADO");
  }

  /** Restores to BORRADOR: coming back should never republish by surprise. */
  async function handleRestore(prop: Property) {
    await setStatus(prop, "BORRADOR");
  }

  async function setStatus(prop: Property, status: DbStatus) {
    const supabase = createClient();
    const { error } = await supabase
      .from("properties")
      .update({ status })
      .eq("id", prop.id);

    if (error) {
      window.alert(`No se pudo actualizar la propiedad: ${error.message}`);
      return;
    }
    setProperties((prev) =>
      prev.map((p) => (p.id === prop.id ? { ...p, status } : p)),
    );
  }

  /* ---- Filter ---------------------------------------------------- */
  const filtered = properties.filter((p) => {
    if (activeTab !== "todas" && p.status !== activeTab) return false;
    // "En revisión" means "certification under way", which is FOUR states, not
    // one: filtering on equality hid every expediente past the first step.
    if (brcFilter === "EN_REVISION" && !isBrcInProgress(p.brc_status)) return false;
    if (
      brcFilter !== "todas" &&
      brcFilter !== "EN_REVISION" &&
      p.brc_status !== brcFilter
    ) {
      return false;
    }
    if (opFilter !== "todas" && p.operation !== opFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      const location = formatLocation(p.address_line, p.city, p.state);
      return (
        (p.title ?? "").toLowerCase().includes(q) ||
        location.toLowerCase().includes(q)
      );
    }
    return true;
  });

  /* ---- Loading state --------------------------------------------- */
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
        <p className="mt-3 text-sm text-gray-500">Cargando propiedades...</p>
      </div>
    );
  }

  /* ---- Empty state (no properties at all) ------------------------ */
  if (properties.length === 0) {
    return (
      <div className="space-y-8">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2
              className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl"
              style={{ fontFamily: "Barlow, Inter, sans-serif" }}
            >
              Mis Propiedades
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Administra y gestiona todas tus propiedades publicadas.
            </p>
          </div>
        </div>

        <SpotlightCard
          padding="none"
          className="flex flex-col items-center justify-center px-6 py-20 text-center"
        >
          <div className="relative mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50">
            <Building2 className="h-7 w-7 text-blue-500" />
          </div>
          <p className="relative mb-6 text-base font-medium text-gray-500">
            Aún no has publicado propiedades
          </p>
          <Link
            href="/dashboard/propiedades/nueva"
            className="relative inline-flex min-h-11 items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold text-white shadow-sm transition-[transform,box-shadow] duration-300 hover:shadow-lg motion-safe:hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 focus-visible:ring-offset-2"
            style={{
              background:
                "linear-gradient(135deg, var(--brand-from), var(--brand-to))",
            }}
          >
            <Plus className="h-4 w-4" />
            Publicar mi primera propiedad
          </Link>
        </SpotlightCard>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <PublishedNudge />

      {/* ============================================================ */}
      {/*  Header                                                       */}
      {/* ============================================================ */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2
            className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl"
            style={{ fontFamily: "Barlow, Inter, sans-serif" }}
          >
            Mis Propiedades
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Administra y gestiona todas tus propiedades publicadas.
          </p>
        </div>
        <Link
          href="/dashboard/propiedades/nueva"
          className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg"
          style={{
            background:
              "linear-gradient(135deg, var(--brand-from), var(--brand-to))",
          }}
        >
          <Plus className="h-4 w-4" />
          Publicar Propiedad
        </Link>
      </div>

      {/* ============================================================ */}
      {/*  Filter Tabs + Search                                         */}
      {/* ============================================================ */}
      <div className="space-y-3">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2 overflow-x-auto">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.value;
            return (
              <button
                key={tab.value}
                onClick={() => setActiveTab(tab.value)}
                className={`whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-300 ${
                  isActive
                    ? "text-white shadow-sm"
                    : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                }`}
                style={
                  isActive
                    ? {
                        background:
                          "linear-gradient(135deg, var(--brand-from), var(--brand-to))",
                      }
                    : undefined
                }
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative max-w-xs w-full">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Buscar propiedades..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-gray-200 bg-white py-2 pl-10 pr-4 text-sm text-gray-700 placeholder-gray-400 shadow-sm outline-none transition-all duration-300 focus:border-blue-300 focus:ring-2 focus:ring-blue-100"
          />
        </div>
      </div>

      {/* Extra filters */}
      <div className="flex flex-wrap gap-2">
        <span className="text-xs font-medium text-gray-400 self-center mr-1">Operación:</span>
        {/* Traspaso is gone as an operation (it is now the "¿Aplica traspaso?"
            attribute of a Local Comercial); Venta y Renta was missing, which
            made VENTA_RENTA listings unfilterable. */}
        {([["todas", "Todas"], ["VENTA", "Venta"], ["RENTA", "Renta"], ["VENTA_RENTA", "Venta y Renta"]] as const).map(([val, label]) => (
          <button
            key={val}
            onClick={() => setOpFilter(val as OpFilter)}
            className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all ${
              opFilter === val
                ? "bg-gray-900 text-white"
                : "bg-gray-100 text-gray-500 hover:bg-gray-200"
            }`}
          >
            {label}
          </button>
        ))}
        <span className="text-xs font-medium text-gray-400 self-center ml-3 mr-1">BRC:</span>
        {([["todas", "Todas"], ["CERTIFICADO", "Certificado"], ["EN_REVISION", "En revisión"], ["NO_SOLICITADO", "Sin BRC"]] as const).map(([val, label]) => (
          <button
            key={val}
            onClick={() => setBrcFilter(val as BrcFilter)}
            className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all ${
              brcFilter === val
                ? "bg-gray-900 text-white"
                : "bg-gray-100 text-gray-500 hover:bg-gray-200"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      </div>

      {/* ============================================================ */}
      {/*  Property Cards Grid                                          */}
      {/* ============================================================ */}
      {filtered.length === 0 ? (
        <SpotlightCard
          padding="none"
          className="flex flex-col items-center justify-center px-6 py-16 text-center"
        >
          <div className="relative mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50">
            <Building2 className="h-6 w-6 text-blue-500" />
          </div>
          <p className="relative text-sm text-gray-500">
            No se encontraron propiedades
          </p>
        </SpotlightCard>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((prop) => (
            <SpotlightCard key={prop.id} padding="none" interactive>
              {/* Image */}
              <div className="relative h-48 w-full overflow-hidden bg-gray-100">
                {prop.featured_image_url ? (
                  <Image
                    src={prop.featured_image_url}
                    alt={prop.title}
                    fill
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div
                    className="flex h-full w-full items-center justify-center transition-transform duration-500 group-hover:scale-105"
                    style={{
                      background:
                        "linear-gradient(135deg, color-mix(in srgb, var(--brand-from) 15%, transparent), color-mix(in srgb, var(--brand-to) 15%, transparent))",
                    }}
                  >
                    <Building2 className="h-10 w-10 text-gray-300" />
                  </div>
                )}
                {/* Badges overlay */}
                <div className="absolute left-3 top-3 flex flex-wrap gap-2">
                  {estadoBadge(prop.status)}
                  {brcBadge(prop.brc_status)}
                </div>
              </div>

              {/* Content */}
              <div className="relative p-5">
                <Link href={`/propiedades/${prop.id}`} target="_blank">
                  <h3
                    className="text-base font-bold text-gray-900 line-clamp-1 hover:text-blue-600 transition-colors cursor-pointer"
                    style={{ fontFamily: "Barlow, Inter, sans-serif" }}
                  >
                    {prop.title || "Sin título"}
                  </h3>
                </Link>
                <div className="mt-1.5 flex items-center gap-1 text-sm text-gray-500">
                  <MapPin className="h-3.5 w-3.5 flex-shrink-0" />
                  <span className="line-clamp-1">
                    {formatLocation(prop.address_line, prop.city, prop.state)}
                  </span>
                </div>

                <p
                  className="mt-3 text-lg font-bold"
                  style={{ color: "var(--brand-from)" }}
                >
                  {formatPrice(prop.price, prop.currency)}
                </p>

                {/* Stats */}
                <div className="mt-3 flex items-center gap-4 border-t border-gray-100 pt-3 text-sm text-gray-500">
                  <span className="flex items-center gap-1.5">
                    <Eye className="h-3.5 w-3.5" />
                    {prop.view_count ?? 0} visitas
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5" />
                    {prop.lead_count ?? 0} leads
                  </span>
                </div>

                {/* Actions */}
                <div className="mt-4 flex items-center gap-2">
                  <Link
                    href={`/propiedades/${prop.id}`}
                    target="_blank"
                    className="flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md"
                    style={{ background: "linear-gradient(135deg, var(--brand-from), var(--brand-to))" }}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Ver
                  </Link>
                  <Link
                    href={`/dashboard/propiedades/${prop.id}/editar`}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 transition-all duration-300 hover:bg-gray-50 hover:shadow-sm"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Editar
                  </Link>
                  {prop.status !== "ARCHIVADO" && (
                    <button
                      onClick={() => handleTogglePause(prop)}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 transition-all duration-300 hover:bg-gray-50 hover:shadow-sm"
                    >
                      {prop.status === "PAUSADO" ? (
                        <>
                          <Play className="h-3.5 w-3.5" />
                          Publicar
                        </>
                      ) : (
                        <>
                          <Pause className="h-3.5 w-3.5" />
                          Pausar
                        </>
                      )}
                    </button>
                  )}
                  <button
                    onClick={() => setHistoryProp(prop)}
                    title="Ver historial de cambios"
                    aria-label={`Ver historial de cambios de ${prop.title || "la propiedad"}`}
                    className="flex items-center justify-center rounded-xl border border-gray-200 bg-white p-2 text-gray-500 transition-all duration-300 hover:bg-gray-50 hover:text-gray-800 hover:shadow-sm"
                  >
                    <History className="h-3.5 w-3.5" />
                  </button>
                  {prop.status === "ARCHIVADO" ? (
                    <button
                      onClick={() => handleRestore(prop)}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs font-semibold text-emerald-700 transition-all duration-300 hover:bg-emerald-50 hover:shadow-sm"
                    >
                      <ArchiveRestore className="h-3.5 w-3.5" />
                      Restaurar
                    </button>
                  ) : (
                    <button
                      onClick={() => handleArchive(prop)}
                      title="Archivar propiedad"
                      aria-label={`Archivar ${prop.title || "la propiedad"}`}
                      className="flex items-center justify-center rounded-xl border border-gray-200 bg-white p-2 text-gray-500 transition-all duration-300 hover:bg-gray-50 hover:text-gray-800 hover:shadow-sm"
                    >
                      <Archive className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* Certificate-oficio link, only for certified properties */}
                {prop.brc_status === "CERTIFICADO" && prop.brc_certificate_id && (
                  <Link
                    href={`/certificado/${prop.brc_certificate_id}/oficio`}
                    target="_blank"
                    className="mt-3 flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/50 px-3 py-2 text-xs font-bold text-emerald-700 transition-all duration-300 hover:bg-emerald-50 hover:shadow-sm"
                  >
                    <ShieldBrc className="h-3.5 w-3.5" />
                    Ver certificado oficial
                  </Link>
                )}
              </div>
            </SpotlightCard>
          ))}
        </div>
      )}

      {/* ============================================================ */}
      {/*  Change-history dialog                                        */}
      {/* ============================================================ */}
      <Dialog
        open={historyProp !== null}
        onOpenChange={(open) => {
          if (!open) setHistoryProp(null);
        }}
      >
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto bg-white">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-gray-900">
              <History className="h-4 w-4 text-gray-400" />
              Historial de cambios
            </DialogTitle>
            <DialogDescription className="text-gray-500">
              {historyProp?.title || "Propiedad"} — quién hizo cada cambio, cuándo y
              qué campos se modificaron.
            </DialogDescription>
          </DialogHeader>

          {historyProp && (
            <HistorialTimeline
              entityType="properties"
              entityId={historyProp.id}
              fallbackCreatedAt={historyProp.created_at}
              className="mt-2"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
