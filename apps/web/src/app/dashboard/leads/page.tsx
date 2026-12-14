"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  Users,
  UserPlus,
  Handshake,
  CheckCircle2,
  Search,
  Eye,
  Phone,
  Download,
  XCircle,
  MessageSquare,
  Loader2,
  ChevronDown,
  ExternalLink,
  RefreshCw,
  History,
  Compass,
} from "lucide-react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { logError } from "@/lib/log";
import { useUser } from "../_context/user-context";
import { useCompany } from "../_context/company-context";
import { HistorialTimeline } from "@/components/dashboard/historial-timeline";
import { SpotlightCard } from "@/components/ui/spotlight-card";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

type DbStatus =
  | "NUEVO"
  | "CONTACTADO"
  | "EN_NEGOCIACION"
  | "CONVERTIDO"
  | "DESCARTADO";

type LeadEstado =
  | "Nuevo"
  | "Contactado"
  | "En negociación"
  | "Convertido"
  | "Descartado";

interface Lead {
  id: string;
  nombre: string;
  email: string;
  telefono: string;
  mensaje: string | null;
  propiedad: string;
  propertyId: string | null;
  fecha: string;
  dbStatus: DbStatus;
  estado: LeadEstado;
  source: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  contactedAt: string | null;
  createdAt: string;
}

/* ------------------------------------------------------------------ */
/*  Status helpers                                                     */
/* ------------------------------------------------------------------ */

const STATUS_MAP: Record<DbStatus, LeadEstado> = {
  NUEVO: "Nuevo",
  CONTACTADO: "Contactado",
  EN_NEGOCIACION: "En negociación",
  CONVERTIDO: "Convertido",
  DESCARTADO: "Descartado",
};

/* All lead statuses — a lead can be moved freely between any of them,
   including recovering a lead that was marked as "Descartado". */
const ALL_STATUSES: DbStatus[] = [
  "NUEVO",
  "CONTACTADO",
  "EN_NEGOCIACION",
  "CONVERTIDO",
  "DESCARTADO",
];

function getEstadoBadge(estado: LeadEstado) {
  const styles: Record<LeadEstado, string> = {
    Nuevo: "bg-blue-50 text-blue-600 border-blue-200",
    Contactado: "bg-amber-50 text-amber-600 border-amber-200",
    "En negociación": "bg-purple-50 text-purple-600 border-purple-200",
    Convertido: "bg-emerald-50 text-emerald-600 border-emerald-200",
    Descartado: "bg-red-50 text-red-400 border-red-200",
  };
  return (
    <span
      className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-semibold ${styles[estado]}`}
    >
      {estado}
    </span>
  );
}

function formatDateEs(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("es-MX", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatDateTimeEs(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("es-MX", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function LeadsPage() {
  const { user } = useUser();
  const { companies, active, ready } = useCompany();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<"todos" | LeadEstado>(
    "todos"
  );

  /* ---- Fetch leads ---- */
  // Al cambiar de inmobiliaria, una respuesta lenta de la anterior no debe
  // pisar la lista nueva.
  const fetchSeq = useRef(0);
  const fetchLeads = useCallback(async () => {
    if (!user || !ready) return;
    const seq = ++fetchSeq.current;
    const supabase = createClient();

    // Admins see every lead (policy "Admins can view all leads", migration
    // 004). Filtering by owner_id here would silently cancel that policy out
    // and leave the admin dashboard empty.
    let query = supabase
      .from("leads")
      .select(active ? "*, properties!inner(title, company_id)" : "*, properties(title)");
    if (active) {
      query = query.eq("properties.company_id", active.id);
    } else if (user.role !== "ADMIN" && companies.length === 0) {
      // Con equipo, la RLS ya limita a los leads propios y de sus inmobiliarias.
      query = query.eq("owner_id", user.id);
    }

    const { data, error } = await query.order("created_at", {
      ascending: false,
    });
    if (seq !== fetchSeq.current) return;

    if (error) {
      logError("Error fetching leads:", error);
      setLoading(false);
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mapped: Lead[] = (data ?? []).map((row: any) => ({
      id: row.id as string,
      nombre: row.name as string,
      email: row.email as string,
      telefono: (row.phone as string) ?? "",
      mensaje: (row.message as string) ?? null,
      propiedad: row.properties?.title ?? "Sin propiedad",
      propertyId: row.property_id as string,
      fecha: formatDateEs(row.created_at as string),
      dbStatus: row.status as DbStatus,
      estado: STATUS_MAP[row.status as DbStatus] ?? "Nuevo",
      source: row.source as string,
      utmSource: (row.utm_source as string) ?? null,
      utmMedium: (row.utm_medium as string) ?? null,
      utmCampaign: (row.utm_campaign as string) ?? null,
      contactedAt: (row.contacted_at as string) ?? null,
      createdAt: row.created_at as string,
    }));

    setLeads(mapped);
    setLoading(false);
  }, [user, companies, active, ready]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  /* ---- Auto-refresh: re-fetch when the tab regains focus/visibility, and
     subscribe to realtime inserts/updates so new leads appear without a manual
     reload (fixes "el lead no aparecía hasta que regresé al dashboard"). ---- */
  useEffect(() => {
    if (!user) return;

    const refresh = () => {
      if (document.visibilityState === "visible") fetchLeads();
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);

    const supabase = createClient();
    const isAdmin = user.role === "ADMIN";
    const channel = supabase
      .channel(isAdmin ? "leads-all" : `leads-owner-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "leads",
          // Admins watch every lead; RLS still decides what they can read.
          ...(isAdmin || companies.length > 0 ? {} : { filter: `owner_id=eq.${user.id}` }),
        },
        () => fetchLeads()
      )
      .subscribe();

    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
      supabase.removeChannel(channel);
    };
  }, [user, companies, fetchLeads]);

  /* ---- Body scroll lock ---- */
  useEffect(() => {
    document.body.style.overflow = selectedLead ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [selectedLead]);

  /* ---- Update status ---- */
  const handleStatusChange = async (lead: Lead, newDbStatus: DbStatus) => {
    setUpdatingStatus(lead.id);
    const supabase = createClient();
    const now = new Date().toISOString();

    /* Stamp the first contact so the history shows when the lead was
       actually reached, not only that the status label moved. */
    const stampContact = newDbStatus === "CONTACTADO" && !lead.contactedAt;

    const { error } = await supabase
      .from("leads")
      .update({
        status: newDbStatus,
        updated_at: now,
        ...(stampContact ? { contacted_at: now } : {}),
      })
      .eq("id", lead.id);

    if (error) {
      logError("Error updating lead status:", error);
      setUpdatingStatus(null);
      return;
    }

    const updated: Lead = {
      ...lead,
      dbStatus: newDbStatus,
      estado: STATUS_MAP[newDbStatus],
      contactedAt: stampContact ? now : lead.contactedAt,
    };

    setLeads((prev) => prev.map((l) => (l.id === lead.id ? updated : l)));

    if (selectedLead?.id === lead.id) {
      setSelectedLead(updated);
    }

    setUpdatingStatus(null);
  };

  /* ---- KPIs from real data ---- */
  /* Cada KPI aplica el filtro de estado del listado al hacer clic. */
  const kpis: {
    label: string;
    value: string;
    change: string;
    icon: typeof Users;
    filtro: "todos" | LeadEstado;
    iconBg: string;
    iconColor: string;
    glow: string;
  }[] = [
    {
      label: "Total Leads",
      value: leads.length.toString(),
      change: "todos los estados",
      icon: Users,
      filtro: "todos",
      iconBg: "bg-blue-50",
      iconColor: "text-blue-600",
      glow: "color-mix(in srgb, var(--brand-from) 12%, transparent)",
    },
    {
      label: "Nuevos",
      value: leads.filter((l) => l.dbStatus === "NUEVO").length.toString(),
      change: "pendientes de contacto",
      icon: UserPlus,
      filtro: "Nuevo",
      iconBg: "bg-blue-50",
      iconColor: "text-blue-600",
      glow: "color-mix(in srgb, var(--brand-from) 12%, transparent)",
    },
    {
      label: "Contactados",
      value: leads
        .filter((l) => l.dbStatus === "CONTACTADO")
        .length.toString(),
      change: "en seguimiento",
      icon: Handshake,
      filtro: "Contactado",
      iconBg: "bg-amber-50",
      iconColor: "text-amber-600",
      glow: "hsl(45 93% 47% / 0.12)",
    },
    {
      label: "Convertidos",
      value: leads
        .filter((l) => l.dbStatus === "CONVERTIDO")
        .length.toString(),
      change: "cerrados",
      icon: CheckCircle2,
      filtro: "Convertido",
      iconBg: "bg-emerald-50",
      iconColor: "text-emerald-600",
      glow: "color-mix(in srgb, var(--brand-to) 12%, transparent)",
    },
  ];

  /* ---- Filter & search ---- */
  const filtered = leads.filter((lead) => {
    if (filtroEstado !== "todos" && lead.estado !== filtroEstado) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        lead.nombre.toLowerCase().includes(q) ||
        lead.email.toLowerCase().includes(q) ||
        lead.propiedad.toLowerCase().includes(q)
      );
    }
    return true;
  });

  /* ---- Chart data ---- */
  const [chartPeriod, setChartPeriod] = useState<"dia" | "semana" | "mes">("semana");

  const chartData = (() => {
    const now = new Date();

    if (chartPeriod === "dia") {
      // Last 24 hours, grouped by hour
      const hours: { label: string; value: number }[] = [];
      for (let i = 23; i >= 0; i--) {
        const hourStart = new Date(now.getTime() - i * 60 * 60 * 1000);
        const hourEnd = new Date(hourStart.getTime() + 60 * 60 * 1000);
        const count = leads.filter((l) => {
          const d = new Date(l.createdAt);
          return d >= hourStart && d < hourEnd;
        }).length;
        hours.push({ label: `${hourStart.getHours()}h`, value: count });
      }
      // Show every 3rd hour
      return hours.filter((_, i) => i % 3 === 0);
    }

    if (chartPeriod === "semana") {
      // Last 7 days
      const days: { label: string; value: number }[] = [];
      const dayNames = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
      for (let i = 6; i >= 0; i--) {
        const dayStart = new Date(now);
        dayStart.setDate(dayStart.getDate() - i);
        dayStart.setHours(0, 0, 0, 0);
        const dayEnd = new Date(dayStart);
        dayEnd.setDate(dayEnd.getDate() + 1);
        const count = leads.filter((l) => {
          const d = new Date(l.createdAt);
          return d >= dayStart && d < dayEnd;
        }).length;
        days.push({ label: dayNames[dayStart.getDay()] ?? "", value: count });
      }
      return days;
    }

    // Last 6 months
    const months: { label: string; value: number }[] = [];
    const monthNames = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
    for (let i = 5; i >= 0; i--) {
      const monthStart = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      const count = leads.filter((l) => {
        const d = new Date(l.createdAt);
        return d >= monthStart && d < monthEnd;
      }).length;
      months.push({ label: monthNames[monthStart.getMonth()] ?? "", value: count });
    }
    return months;
  })();

  const maxChartVal = Math.max(...chartData.map((d) => d.value), 1);
  const totalInPeriod = chartData.reduce((s, d) => s + d.value, 0);
  const prevPeriodTotal = (() => {
    const now = new Date();
    if (chartPeriod === "dia") {
      const start = new Date(now.getTime() - 48 * 60 * 60 * 1000);
      const end = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      return leads.filter((l) => { const d = new Date(l.createdAt); return d >= start && d < end; }).length;
    }
    if (chartPeriod === "semana") {
      const start = new Date(now); start.setDate(start.getDate() - 14); start.setHours(0,0,0,0);
      const end = new Date(now); end.setDate(end.getDate() - 7); end.setHours(0,0,0,0);
      return leads.filter((l) => { const d = new Date(l.createdAt); return d >= start && d < end; }).length;
    }
    return 0;
  })();
  const changePercent = prevPeriodTotal > 0 ? Math.round(((totalInPeriod - prevPeriodTotal) / prevPeriodTotal) * 100) : 0;

  const estadoOptions: ("todos" | LeadEstado)[] = [
    "todos",
    "Nuevo",
    "Contactado",
    "En negociación",
    "Convertido",
    "Descartado",
  ];

  /* ---- Statuses a lead can be switched to (any except the current one) ---- */
  function getNextStatuses(current: DbStatus): DbStatus[] {
    return ALL_STATUSES.filter((s) => s !== current);
  }

  /* ---- Loading state ---- */
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
        <p className="mt-3 text-sm text-gray-500">Cargando leads...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* ============================================================ */}
      {/*  Header                                                       */}
      {/* ============================================================ */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2
            className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl"
            style={{ fontFamily: "Barlow, Inter, sans-serif" }}
          >
            Gestión de Leads
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Da seguimiento a todos tus prospectos de clientes.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => fetchLeads()}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-gray-200 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 shadow-sm transition-colors duration-200 hover:border-gray-300 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 focus-visible:ring-offset-2"
          >
            <RefreshCw className="h-4 w-4" />
            Actualizar
          </button>
          <button className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-gray-200 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 shadow-sm transition-colors duration-200 hover:border-gray-300 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 focus-visible:ring-offset-2">
            <Download className="h-4 w-4" />
            Exportar CSV
          </button>
        </div>
      </div>

      {/* ============================================================ */}
      {/*  KPI Cards                                                    */}
      {/* ============================================================ */}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => {
          const active = filtroEstado === kpi.filtro;
          return (
            <SpotlightCard
              key={kpi.label}
              padding="none"
              interactive
              spotlightColor={kpi.glow}
              className={active ? "border-blue-300 ring-1 ring-blue-200" : undefined}
            >
              <button
                type="button"
                aria-pressed={active}
                onClick={() => setFiltroEstado(kpi.filtro)}
                className="relative flex w-full items-start justify-between gap-4 rounded-2xl p-6 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-300"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-500">{kpi.label}</p>
                  <p
                    className="mt-2 text-3xl font-bold tracking-tight text-gray-900"
                    style={{ fontFamily: "Barlow, Inter, sans-serif" }}
                  >
                    {kpi.value}
                  </p>
                  <p className="mt-1 text-xs text-gray-400">{kpi.change}</p>
                </div>
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${kpi.iconBg}`}
                >
                  <kpi.icon className={`h-5 w-5 ${kpi.iconColor}`} />
                </div>
              </button>
            </SpotlightCard>
          );
        })}
      </div>

      {/* ============================================================ */}
      {/*  Chart                                                        */}
      {/* ============================================================ */}
      <SpotlightCard padding="md">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
          <div>
            <h3 className="text-lg font-bold text-gray-900" style={{ fontFamily: "Barlow, Inter, sans-serif" }}>
              Tendencia de Leads
            </h3>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-2xl font-bold text-gray-900">{totalInPeriod}</span>
              <span className="text-sm text-gray-500">leads en este período</span>
              {changePercent !== 0 && (
                <span className={`flex items-center gap-0.5 rounded-lg px-2 py-0.5 text-xs font-semibold ${changePercent > 0 ? "bg-emerald-50 text-emerald-600" : "bg-red-50 text-red-600"}`}>
                  {changePercent > 0 ? "↑" : "↓"} {Math.abs(changePercent)}%
                </span>
              )}
            </div>
          </div>
          <div className="flex rounded-xl border border-gray-200 p-0.5">
            {([["dia", "Día"], ["semana", "Semana"], ["mes", "Mes"]] as const).map(([val, label]) => (
              <button
                key={val}
                onClick={() => setChartPeriod(val)}
                className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-all ${
                  chartPeriod === val
                    ? "bg-gray-900 text-white shadow-sm"
                    : "text-gray-500 hover:text-gray-700"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-end gap-2 h-40">
          {chartData.map((bar, i) => {
            const height = maxChartVal > 0 ? (bar.value / maxChartVal) * 130 : 0;
            return (
              <div key={i} className="group flex flex-1 flex-col items-center gap-1.5">
                <span className="text-[10px] font-bold text-gray-500 opacity-0 transition-opacity group-hover:opacity-100">
                  {bar.value}
                </span>
                <div
                  className="w-full rounded-lg transition-all duration-300 group-hover:opacity-90 group-hover:scale-105"
                  style={{
                    height: `${Math.max(height, 4)}px`,
                    background: bar.value > 0 ? "#006DCD" : "#e5e7eb",
                  }}
                />
                <span className="text-[10px] font-medium text-gray-400">{bar.label}</span>
              </div>
            );
          })}
        </div>
      </SpotlightCard>

      {/* ============================================================ */}
      {/*  Filters                                                      */}
      {/* ============================================================ */}
      <div className="flex flex-col gap-3 rounded-2xl border border-gray-200/70 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_-16px_rgba(15,23,42,0.18)] sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Buscar por nombre, email o propiedad..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2 pl-10 pr-4 text-sm text-gray-700 placeholder-gray-400 outline-none transition-all duration-300 focus:border-blue-300 focus:bg-white focus:ring-2 focus:ring-blue-100"
          />
        </div>
        <select
          value={filtroEstado}
          onChange={(e) =>
            setFiltroEstado(e.target.value as "todos" | LeadEstado)
          }
          className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-2 text-sm font-medium text-gray-700 outline-none transition-all duration-300 focus:border-blue-300 focus:ring-2 focus:ring-blue-100"
        >
          {estadoOptions.map((opt) => (
            <option key={opt} value={opt}>
              {opt === "todos" ? "Todos los estados" : opt}
            </option>
          ))}
        </select>
      </div>

      {/* ============================================================ */}
      {/*  Empty state (no leads at all)                                */}
      {/* ============================================================ */}
      {leads.length === 0 ? (
        <SpotlightCard
          padding="none"
          className="flex flex-col items-center justify-center px-6 py-20 text-center"
        >
          <div className="relative mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50">
            <Users className="h-7 w-7 text-blue-500" />
          </div>
          <h3
            className="relative text-lg font-bold text-gray-900"
            style={{ fontFamily: "Barlow, Inter, sans-serif" }}
          >
            Aún no tienes leads
          </h3>
          <p className="relative mt-1 max-w-sm text-sm text-gray-500">
            Cuando alguien se interese en tus propiedades, sus datos aparecerán
            aquí.
          </p>
        </SpotlightCard>
      ) : (
        /* ============================================================ */
        /*  Leads Table                                                  */
        /* ============================================================ */
        <SpotlightCard padding="none">
          <div className="relative overflow-x-auto">
            {filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16">
                <Users className="mb-3 h-10 w-10 text-gray-300" />
                <p className="text-sm text-gray-500">
                  No se encontraron leads con los filtros seleccionados
                </p>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50/50 text-left">
                    <th className="px-6 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Nombre
                    </th>
                    <th className="hidden px-6 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 md:table-cell">
                      Email
                    </th>
                    <th className="hidden px-6 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 lg:table-cell">
                      Teléfono
                    </th>
                    <th className="hidden px-6 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 sm:table-cell">
                      Propiedad
                    </th>
                    <th className="hidden px-6 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 xl:table-cell">
                      Fecha
                    </th>
                    <th className="px-6 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Estado
                    </th>
                    <th className="px-6 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Acciones
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((lead) => (
                    <tr
                      key={lead.id}
                      className="border-t border-gray-100 transition-colors duration-200 hover:bg-gray-50/80"
                    >
                      <td className="px-6 py-4">
                        <p className="font-semibold text-gray-900">
                          {lead.nombre}
                        </p>
                        <p className="text-xs text-gray-400 md:hidden">
                          {lead.email}
                        </p>
                      </td>
                      <td className="hidden px-6 py-4 text-gray-500 md:table-cell">
                        {lead.email}
                      </td>
                      <td className="hidden px-6 py-4 text-gray-500 lg:table-cell">
                        {lead.telefono}
                      </td>
                      <td className="hidden px-6 py-4 text-gray-500 sm:table-cell">
                        {lead.propiedad}
                      </td>
                      <td className="hidden px-6 py-4 text-gray-500 xl:table-cell">
                        {lead.fecha}
                      </td>
                      <td className="px-6 py-4">
                        {getEstadoBadge(lead.estado)}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            aria-label={`Ver detalle de ${lead.nombre}`}
                            onClick={() => setSelectedLead(lead)}
                            className="flex h-11 w-11 items-center justify-center rounded-xl text-blue-600 transition-colors duration-200 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          {lead.telefono && (
                            <a
                              href={`tel:${lead.telefono.replace(/\s/g, "")}`}
                              aria-label={`Llamar a ${lead.nombre}`}
                              className="flex h-11 w-11 items-center justify-center rounded-xl text-emerald-600 transition-colors duration-200 hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
                            >
                              <Phone className="h-4 w-4" />
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Footer count */}
          <div className="relative border-t border-gray-100 px-6 py-3 text-sm text-gray-500">
            Mostrando {filtered.length} de {leads.length} leads
          </div>
        </SpotlightCard>
      )}

      {/* ============================================================ */}
      {/*  Lead Detail Modal                                            */}
      {/* ============================================================ */}
      {selectedLead && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
          onClick={() => setSelectedLead(null)}
        >
          <div
            className="w-full max-w-xl mx-4 max-h-[90vh] overflow-y-auto rounded-2xl bg-white shadow-2xl animate-fade-in-up"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div
              className="sticky top-0 z-10 rounded-t-2xl p-6 text-white"
              style={{
                background:
                  "linear-gradient(135deg, var(--brand-from), var(--brand-to))",
              }}
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold">{selectedLead.nombre}</h3>
                  <p className="text-sm text-white/80 mt-0.5">
                    {selectedLead.source
                      ? `Fuente: ${selectedLead.source}`
                      : "Lead"}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedLead(null)}
                  className="h-8 w-8 rounded-full bg-white/20 flex items-center justify-center hover:bg-white/30 transition-colors"
                >
                  <XCircle className="h-4 w-4 text-white" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="p-6 space-y-5">
              {/* Status with change options */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-500">
                    Estado actual
                  </span>
                  {getEstadoBadge(selectedLead.estado)}
                </div>

                {/* Status change buttons */}
                {getNextStatuses(selectedLead.dbStatus).length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    <span className="text-xs text-gray-400 self-center mr-1">
                      Cambiar a:
                    </span>
                    {getNextStatuses(selectedLead.dbStatus).map((nextStatus) => (
                      <button
                        key={nextStatus}
                        disabled={updatingStatus === selectedLead.id}
                        onClick={() =>
                          handleStatusChange(selectedLead, nextStatus)
                        }
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all duration-200 hover:shadow-sm disabled:opacity-50 ${
                          nextStatus === "DESCARTADO"
                            ? "border-red-200 bg-red-50 text-red-600 hover:bg-red-100"
                            : "border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100"
                        }`}
                      >
                        {updatingStatus === selectedLead.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <ChevronDown className="h-3 w-3" />
                        )}
                        {STATUS_MAP[nextStatus]}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Contact info */}
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
                  Información de contacto
                </h4>
                <div className="grid grid-cols-1 gap-3">
                  <div className="flex items-center gap-3 rounded-xl bg-gray-50 p-3">
                    <div className="h-9 w-9 rounded-lg bg-blue-50 flex items-center justify-center">
                      <MessageSquare className="h-4 w-4 text-blue-500" />
                    </div>
                    <div>
                      <p className="text-xs text-gray-400">Email</p>
                      <p className="text-sm font-medium text-gray-900">
                        {selectedLead.email}
                      </p>
                    </div>
                  </div>
                  {selectedLead.telefono && (
                    <div className="flex items-center gap-3 rounded-xl bg-gray-50 p-3">
                      <div className="h-9 w-9 rounded-lg bg-emerald-50 flex items-center justify-center">
                        <Phone className="h-4 w-4 text-emerald-500" />
                      </div>
                      <div>
                        <p className="text-xs text-gray-400">Teléfono</p>
                        <p className="text-sm font-medium text-gray-900">
                          {selectedLead.telefono}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Message */}
              {selectedLead.mensaje && (
                <div className="space-y-2">
                  <h4 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
                    Mensaje
                  </h4>
                  <p className="rounded-xl bg-gray-50 p-3 text-sm text-gray-600 leading-relaxed">
                    {selectedLead.mensaje}
                  </p>
                </div>
              )}

              {/* Property */}
              <div className="space-y-2">
                <h4 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
                  Propiedad de interés
                </h4>
                {selectedLead.propertyId ? (
                  <Link
                    href={`/propiedades/${selectedLead.propertyId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-center gap-3 rounded-xl border border-gray-100 p-3 transition-all hover:border-blue-200 hover:bg-blue-50/50"
                  >
                    <div
                      className="h-9 w-9 rounded-lg flex items-center justify-center"
                      style={{
                        background:
                          "linear-gradient(135deg, color-mix(in srgb, var(--brand-from) 10%, transparent), color-mix(in srgb, var(--brand-to) 10%, transparent))",
                      }}
                    >
                      <Eye
                        className="h-4 w-4"
                        style={{ color: "var(--brand-from)" }}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-gray-900 group-hover:text-blue-700">
                        {selectedLead.propiedad}
                      </p>
                      <p className="text-xs text-gray-400">
                        Recibido el {selectedLead.fecha}
                      </p>
                    </div>
                    <ExternalLink className="h-4 w-4 shrink-0 text-gray-300 transition-colors group-hover:text-blue-500" />
                  </Link>
                ) : (
                  <div className="flex items-center gap-3 rounded-xl border border-gray-100 p-3">
                    <div
                      className="h-9 w-9 rounded-lg flex items-center justify-center"
                      style={{
                        background:
                          "linear-gradient(135deg, color-mix(in srgb, var(--brand-from) 10%, transparent), color-mix(in srgb, var(--brand-to) 10%, transparent))",
                      }}
                    >
                      <Eye
                        className="h-4 w-4"
                        style={{ color: "var(--brand-from)" }}
                      />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">
                        {selectedLead.propiedad}
                      </p>
                      <p className="text-xs text-gray-400">
                        Recibido el {selectedLead.fecha}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Origen y seguimiento */}
              <div className="space-y-2">
                <h4 className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-wider text-gray-900">
                  <Compass className="h-3.5 w-3.5 text-gray-400" />
                  Origen y seguimiento
                </h4>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-xl bg-gray-50 p-3 text-xs">
                  <div>
                    <dt className="text-gray-400">Fuente</dt>
                    <dd className="font-medium text-gray-900">
                      {selectedLead.source ?? "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-gray-400">Recibido</dt>
                    <dd className="font-medium text-gray-900">
                      {formatDateTimeEs(selectedLead.createdAt)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-gray-400">Contactado</dt>
                    <dd className="font-medium text-gray-900">
                      {selectedLead.contactedAt
                        ? formatDateTimeEs(selectedLead.contactedAt)
                        : "Sin contactar"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-gray-400">Campaña (UTM)</dt>
                    <dd className="font-medium text-gray-900">
                      {[
                        selectedLead.utmSource,
                        selectedLead.utmMedium,
                        selectedLead.utmCampaign,
                      ]
                        .filter(Boolean)
                        .join(" / ") || "—"}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Historial completo del lead */}
              <div className="space-y-2">
                <h4 className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-wider text-gray-900">
                  <History className="h-3.5 w-3.5 text-gray-400" />
                  Historial
                </h4>
                <HistorialTimeline
                  entityType="leads"
                  entityId={selectedLead.id}
                  fallbackCreatedAt={selectedLead.createdAt}
                />
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-2">
                <a
                  href={`mailto:${selectedLead.email}`}
                  className="flex-1 flex items-center justify-center gap-2 rounded-xl border border-gray-200 py-2.5 text-sm font-semibold text-gray-700 transition-all hover:bg-gray-50"
                >
                  <MessageSquare className="h-4 w-4" />
                  Enviar email
                </a>
                {selectedLead.telefono && (
                  <a
                    href={`tel:${selectedLead.telefono.replace(/\s/g, "")}`}
                    className="flex-1 flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-white transition-all hover:opacity-90"
                    style={{
                      background:
                        "linear-gradient(135deg, var(--brand-from), var(--brand-to))",
                    }}
                  >
                    <Phone className="h-4 w-4" />
                    Llamar
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
