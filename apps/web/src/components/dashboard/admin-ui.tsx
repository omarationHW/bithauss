import type { ComponentType, ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { SpotlightCard } from "@/components/ui/spotlight-card";

/**
 * Piezas compartidas de las pantallas de administración del dashboard, para
 * que todas se vean igual: encabezado, tarjetas de cifras, avisos y estados
 * de carga/vacío/error.
 */

export const HEADING_FONT = { fontFamily: "Barlow, Inter, sans-serif" } as const;

export const PRIMARY_BTN =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50";

export const SECONDARY_BTN =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 disabled:pointer-events-none disabled:opacity-50";

export const DANGER_BTN =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 transition-colors hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300 disabled:pointer-events-none disabled:opacity-50";

export const FIELD =
  "w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-900 outline-none transition-colors placeholder:text-gray-400 focus:border-blue-300 focus:ring-2 focus:ring-blue-100";

export function AdminPageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h2
          className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl"
          style={HEADING_FONT}
        >
          {title}
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-gray-500">{description}</p>
      </div>
      {children}
    </div>
  );
}

export interface Kpi {
  label: string;
  value: number;
  hint: string;
  icon: ComponentType<{ className?: string }>;
  tone: "blue" | "amber" | "emerald" | "violet" | "red";
}

const TONE: Record<Kpi["tone"], string> = {
  blue: "bg-blue-50 text-blue-600",
  amber: "bg-amber-50 text-amber-600",
  emerald: "bg-emerald-50 text-emerald-600",
  violet: "bg-violet-50 text-violet-600",
  red: "bg-red-50 text-red-600",
};

export function KpiGrid({ items, loading }: { items: Kpi[]; loading: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4">
      {items.map((kpi) => (
        <SpotlightCard key={kpi.label} padding="md">
          <div className="relative flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-gray-500 sm:text-sm">{kpi.label}</p>
              <p
                className="mt-2 text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl"
                style={HEADING_FONT}
              >
                {loading ? "…" : kpi.value}
              </p>
              <p className="mt-1 text-xs text-gray-400">{kpi.hint}</p>
            </div>
            <div
              className={cn(
                "hidden h-11 w-11 shrink-0 items-center justify-center rounded-xl sm:flex",
                TONE[kpi.tone],
              )}
            >
              <kpi.icon className="h-5 w-5" />
            </div>
          </div>
        </SpotlightCard>
      ))}
    </div>
  );
}

export function Notice({
  tone,
  children,
}: {
  tone: "success" | "error" | "warning";
  children: ReactNode;
}) {
  const styles = {
    success: "border-emerald-200 bg-emerald-50 text-emerald-800",
    error: "border-red-200 bg-red-50 text-red-700",
    warning: "border-amber-200 bg-amber-50 text-amber-800",
  }[tone];
  const Icon = tone === "success" ? CheckCircle2 : AlertTriangle;
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm", styles)}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function ListState({
  state,
  icon: Icon,
  message,
  onRetry,
}: {
  state: "loading" | "empty" | "error";
  icon?: ComponentType<{ className?: string }>;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="px-6 py-16 text-center">
      {state === "loading" ? (
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-gray-300" />
      ) : state === "error" ? (
        <AlertTriangle className="mx-auto h-8 w-8 text-red-300" />
      ) : Icon ? (
        <Icon className="mx-auto h-8 w-8 text-gray-300" />
      ) : null}
      <p className={cn("mt-2 text-sm", state === "error" ? "text-red-600" : "text-gray-400")}>
        {message}
      </p>
      {state === "error" && onRetry && (
        <button type="button" onClick={onRetry} className={cn(SECONDARY_BTN, "mt-4")}>
          Reintentar
        </button>
      )}
    </div>
  );
}

export function NoAccess() {
  return (
    <div className="flex items-center justify-center py-20">
      <p className="text-gray-500">No tienes permisos para acceder a esta página.</p>
    </div>
  );
}

/** Fecha corta, siempre en hora de México para que servidor y navegador coincidan. */
const dateFmt = new Intl.DateTimeFormat("es-MX", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "America/Mexico_City",
});

export function formatDate(iso: string | null | undefined): string {
  return iso ? dateFmt.format(new Date(iso)) : "—";
}

/**
 * Llama al API con la sesión actual. Regresa el cuerpo o lanza un Error con
 * el mensaje que mandó el servidor (ya viene en español).
 */
export async function callApi<T>(
  getToken: () => Promise<string | undefined>,
  path: string,
  body: unknown,
  fallback: string,
): Promise<T> {
  const token = await getToken();
  const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "";
  const res = await fetch(`${apiBase}/api/v1${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => null)) as
    | (T & { message?: string | string[] })
    | null;
  if (!res.ok) {
    const msg = data?.message;
    throw new Error((Array.isArray(msg) ? msg[0] : msg) || fallback);
  }
  return data as T;
}
