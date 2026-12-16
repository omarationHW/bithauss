"use client";

/**
 * Membresías (administración).
 *
 * Los pagos y las cancelaciones pasan por dos personas (A5):
 *   · Pago: un administrador lo registra y OTRO lo confirma; sólo entonces la
 *     membresía queda ACTIVA.
 *   · Cancelación: uno la solicita (la membresía se suspende) y OTRO la
 *     autoriza (queda CANCELADA).
 * El API rechaza que la misma persona haga los dos pasos; aquí además se
 * explica antes de que lo intente.
 *
 * Lectura: Supabase con las políticas de admin (029). Escritura: el API
 * (/api/v1/memberships/...), nunca directo a la base.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Ban,
  CheckCircle2,
  Clock3,
  CreditCard,
  Loader2,
  Search,
  UserX,
  Users,
  Wallet,
  X,
} from "lucide-react";
import {
  MEMBERSHIP_IVA_RATE,
  formatMembershipPrice,
  type MembershipPeriodKey,
  type MembershipTierKey,
} from "@bithauss/config";
import { planLabel, suggestedAmount } from "@/lib/membership-admin";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import type { MembershipStatus } from "@/lib/membership";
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
  DANGER_BTN,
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
/*  Modelo                                                             */
/* ------------------------------------------------------------------ */

interface SubscriptionRow {
  id: string;
  profile_id: string;
  tier: MembershipTierKey;
  period: MembershipPeriodKey;
  status: MembershipStatus;
  payment_mode: "UNICO" | "DOMICILIADO" | null;
  current_period_end: string | null;
  trial_ends_at: string | null;
  parent_subscription_id: string | null;
  payment_confirmed_by: string | null;
  payment_confirmed_at: string | null;
  cancellation_requested_by: string | null;
  cancellation_requested_at: string | null;
  cancellation_reason: string | null;
  created_at: string;
}

interface PaymentRow {
  id: string;
  subscription_id: string;
  amount: number;
  payment_method: string | null;
  recorded_by: string | null;
  confirmed_at: string | null;
  paid_at: string | null;
  created_at: string;
}

interface ProfileLite {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
}

interface AdminSubscription extends SubscriptionRow {
  clientName: string;
  clientEmail: string;
  /** Último pago registrado que todavía nadie confirmó. */
  pendingPayment: (PaymentRow & { recordedByName: string }) | null;
  confirmedByName: string | null;
  cancellationRequestedByName: string | null;
}

const STATUS_LABEL: Record<MembershipStatus, string> = {
  PRUEBA: "En prueba",
  PENDIENTE_PAGO: "Pago por confirmar",
  ACTIVA: "Activa",
  SUSPENDIDA: "Suspendida",
  CANCELADA: "Cancelada",
  VENCIDA: "Vencida",
};

const STATUS_STYLE: Record<MembershipStatus, string> = {
  PRUEBA: "border-blue-200 bg-blue-50 text-blue-700",
  PENDIENTE_PAGO: "border-amber-200 bg-amber-50 text-amber-700",
  ACTIVA: "border-emerald-200 bg-emerald-50 text-emerald-700",
  SUSPENDIDA: "border-orange-200 bg-orange-50 text-orange-700",
  CANCELADA: "border-red-200 bg-red-50 text-red-700",
  VENCIDA: "border-gray-200 bg-gray-100 text-gray-600",
};

const PAYMENT_METHODS = [
  { value: "transferencia", label: "Transferencia" },
  { value: "deposito", label: "Depósito en efectivo" },
  { value: "tarjeta", label: "Tarjeta (terminal)" },
  { value: "stripe", label: "Stripe" },
];

const TABS = [
  { key: "pendientes", label: "Pagos por confirmar" },
  { key: "cancelacion", label: "Cancelaciones" },
  { key: "prueba", label: "En prueba" },
  { key: "activas", label: "Activas" },
  { key: "todas", label: "Todas" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

function isOpenCancellation(s: SubscriptionRow) {
  return !!s.cancellation_requested_by && s.status !== "CANCELADA";
}

function inTab(s: SubscriptionRow, tab: TabKey) {
  switch (tab) {
    case "pendientes":
      return s.status === "PENDIENTE_PAGO";
    case "cancelacion":
      return isOpenCancellation(s);
    case "prueba":
      return s.status === "PRUEBA";
    case "activas":
      return s.status === "ACTIVA";
    default:
      return true;
  }
}

function personName(p: ProfileLite | undefined, fallback = "—") {
  if (!p) return fallback;
  return [p.first_name, p.last_name].filter(Boolean).join(" ").trim() || p.email || fallback;
}

type Action =
  | { kind: "record"; sub: AdminSubscription }
  | { kind: "confirm"; sub: AdminSubscription }
  | { kind: "request-cancel"; sub: AdminSubscription }
  | { kind: "confirm-cancel"; sub: AdminSubscription };

/* ------------------------------------------------------------------ */
/*  Página                                                             */
/* ------------------------------------------------------------------ */

export default function AdminMembresiasPage() {
  const { user } = useUser();
  const supabase = useMemo(() => createClient(), []);
  const isAdmin = user?.role === "ADMIN";

  const [rows, setRows] = useState<AdminSubscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [tab, setTab] = useState<TabKey>("pendientes");
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const [action, setAction] = useState<Action | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("transferencia");
  const [instalment, setInstalment] = useState("");
  const [text, setText] = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const { data: subs, error } = await supabase
        .from("subscriptions")
        .select(
          "id, profile_id, tier, period, status, payment_mode, current_period_end, trial_ends_at, parent_subscription_id, payment_confirmed_by, payment_confirmed_at, cancellation_requested_by, cancellation_requested_at, cancellation_reason, created_at",
        )
        .order("created_at", { ascending: false });
      if (error) throw error;
      const subList = (subs ?? []) as SubscriptionRow[];

      const ids = subList.map((s) => s.id);
      const { data: pays, error: payError } = ids.length
        ? await supabase
            .from("payments")
            .select("id, subscription_id, amount, payment_method, recorded_by, confirmed_at, paid_at, created_at")
            .in("subscription_id", ids)
            .eq("status", "COMPLETED")
            .is("confirmed_at", null)
            .order("created_at", { ascending: false })
        : { data: [] as PaymentRow[], error: null };
      if (payError) throw payError;
      const latestPending = new Map<string, PaymentRow>();
      for (const p of (pays ?? []) as PaymentRow[]) {
        if (!latestPending.has(p.subscription_id)) latestPending.set(p.subscription_id, p);
      }

      // Varias llaves apuntan a `profiles`: los nombres van en otra consulta.
      const profileIds = [
        ...new Set(
          [
            ...subList.flatMap((s) => [s.profile_id, s.payment_confirmed_by, s.cancellation_requested_by]),
            ...[...latestPending.values()].map((p) => p.recorded_by),
          ].filter((id): id is string => !!id),
        ),
      ];
      const { data: profiles, error: profError } = profileIds.length
        ? await supabase.from("profiles").select("id, first_name, last_name, email").in("id", profileIds)
        : { data: [] as ProfileLite[], error: null };
      if (profError) throw profError;
      const byId = new Map(((profiles ?? []) as ProfileLite[]).map((p) => [p.id, p]));

      setRows(
        subList.map((s) => {
          const pending = s.payment_confirmed_at ? undefined : latestPending.get(s.id);
          const client = byId.get(s.profile_id);
          return {
            ...s,
            clientName: personName(client, "Sin nombre"),
            clientEmail: client?.email ?? "",
            pendingPayment: pending
              ? { ...pending, recordedByName: personName(byId.get(pending.recorded_by ?? ""), "Sistema") }
              : null,
            confirmedByName: s.payment_confirmed_by ? personName(byId.get(s.payment_confirmed_by)) : null,
            cancellationRequestedByName: s.cancellation_requested_by
              ? personName(byId.get(s.cancellation_requested_by))
              : null,
          };
        }),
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
    const c = {} as Record<TabKey, number>;
    for (const t of TABS) c[t.key] = rows.filter((r) => inTab(r, t.key)).length;
    return c;
  }, [rows]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(
      (r) =>
        inTab(r, tab) &&
        (!q || r.clientName.toLowerCase().includes(q) || r.clientEmail.toLowerCase().includes(q)),
    );
  }, [rows, tab, query]);

  function open(next: Action) {
    setAction(next);
    setActionError(null);
    setText("");
    if (next.kind === "record") {
      setAmount(String(suggestedAmount(next.sub) || ""));
      setMethod("transferencia");
      setInstalment("");
    }
  }

  const getToken = async () => (await supabase.auth.getSession()).data.session?.access_token;

  async function submit() {
    if (!action) return;
    const { sub } = action;
    setSubmitting(true);
    setActionError(null);
    try {
      if (action.kind === "record") {
        const value = Number(amount);
        if (!Number.isFinite(value) || value < 1) throw new Error("Escribe un monto mayor a cero.");
        const n = instalment ? Number(instalment) : undefined;
        if (n !== undefined && (!Number.isInteger(n) || n < 1)) {
          throw new Error("El número de mensualidad debe ser un entero (1, 2, 3…).");
        }
        await callApi(getToken, "/memberships/payments", {
          subscription_id: sub.id,
          amount: Math.round(value * 100) / 100,
          payment_method: method,
          ...(n ? { instalment_number: n } : {}),
        }, "No se pudo registrar el pago.");
        setNotice(
          `Pago de ${sub.clientName} registrado. Falta que otro administrador lo confirme para activar la membresía.`,
        );
      } else if (action.kind === "confirm") {
        await callApi(getToken, "/memberships/payments/confirm", {
          subscription_id: sub.id,
          payment_id: sub.pendingPayment?.id,
          confirm: true,
          ...(text.trim() ? { notes: text.trim() } : {}),
        }, "No se pudo confirmar el pago.");
        setNotice(`Pago confirmado. La membresía de ${sub.clientName} ya está activa.`);
      } else if (action.kind === "request-cancel") {
        if (text.trim().length < 5) throw new Error("Escribe el motivo (al menos 5 caracteres).");
        await callApi(getToken, "/memberships/cancellations/request", {
          subscription_id: sub.id,
          reason: text.trim(),
        }, "No se pudo solicitar la cancelación.");
        setNotice(
          `Cancelación solicitada. La membresía de ${sub.clientName} quedó suspendida hasta que otro administrador la autorice.`,
        );
      } else {
        await callApi(getToken, "/memberships/cancellations/confirm", {
          subscription_id: sub.id,
          confirm: true,
        }, "No se pudo cancelar la membresía.");
        setNotice(`Membresía de ${sub.clientName} cancelada.`);
      }
      setAction(null);
      await fetchData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Algo falló. Intenta de nuevo.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!user) return null;
  if (!isAdmin) return <NoAccess />;

  const amountNum = Number(amount);

  return (
    <div className="space-y-8">
      <AdminPageHeader
        title="Membresías"
        description="Registra y confirma pagos, y gestiona cancelaciones. Cada movimiento pasa por dos administradores: quien lo registra no puede confirmarlo."
      />

      <KpiGrid
        loading={loading}
        items={[
          { label: "Pagos por confirmar", value: counts.pendientes ?? 0, hint: "esperan segundo admin", icon: Clock3, tone: "amber" },
          { label: "Activas", value: counts.activas ?? 0, hint: "con pago confirmado", icon: CheckCircle2, tone: "emerald" },
          { label: "En prueba", value: counts.prueba ?? 0, hint: "7 días gratis", icon: Users, tone: "blue" },
          { label: "Cancelaciones", value: counts.cancelacion ?? 0, hint: "por autorizar", icon: Ban, tone: "red" },
        ]}
      />

      {notice && (
        <div className="relative">
          <Notice tone="success">{notice}</Notice>
          <button
            type="button"
            aria-label="Cerrar aviso"
            onClick={() => setNotice(null)}
            className="absolute right-1.5 top-1.5 flex h-8 w-8 items-center justify-center rounded-lg text-emerald-700 hover:bg-emerald-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label="Filtrar membresías"
          className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
        >
          {TABS.map((t) => {
            const active = t.key === tab;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.key)}
                className={cn(
                  "inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl px-3.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300",
                  active ? "bg-primary text-primary-foreground" : "text-gray-600 hover:bg-gray-100",
                )}
              >
                {t.label}
                <span className={cn("rounded-md px-1.5 text-xs", active ? "bg-white/20" : "bg-gray-100 text-gray-500")}>
                  {loading ? "…" : counts[t.key]}
                </span>
              </button>
            );
          })}
        </div>
        <div className="relative w-full lg:max-w-xs">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
          <input
            type="search"
            aria-label="Buscar cliente"
            placeholder="Buscar por nombre o correo"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className={cn(FIELD, "pl-9")}
          />
        </div>
      </div>

      <SpotlightCard padding="none">
        <div className="relative">
          {loading ? (
            <ListState state="loading" message="Cargando membresías…" />
          ) : loadError ? (
            <ListState state="error" message="No se pudieron cargar las membresías." onRetry={fetchData} />
          ) : visible.length === 0 ? (
            <ListState
              state="empty"
              icon={CreditCard}
              message={
                query
                  ? "Ningún cliente coincide con la búsqueda."
                  : tab === "pendientes"
                    ? "No hay pagos por confirmar."
                    : tab === "cancelacion"
                      ? "No hay cancelaciones por autorizar."
                      : "No hay membresías en esta vista."
              }
            />
          ) : (
            <ul className="divide-y divide-gray-100">
              {visible.map((sub) => (
                <SubscriptionItem key={sub.id} sub={sub} me={user.id} onAction={open} />
              ))}
            </ul>
          )}
        </div>
      </SpotlightCard>

      {/* Acciones */}
      <Dialog open={!!action} onOpenChange={(o) => !o && !submitting && setAction(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl">
          {action && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {action.kind === "record" && "Registrar pago"}
                  {action.kind === "confirm" && "Confirmar pago"}
                  {action.kind === "request-cancel" && "Solicitar cancelación"}
                  {action.kind === "confirm-cancel" && "Autorizar cancelación"}
                </DialogTitle>
                <DialogDescription>
                  {action.sub.clientName} · {planLabel(action.sub)}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-5">
                {action.kind === "record" && (
                  <>
                    <div>
                      <label htmlFor="pay-amount" className="mb-1.5 block text-sm font-semibold text-gray-700">
                        Monto antes de IVA (MXN)
                      </label>
                      <input
                        id="pay-amount"
                        type="number"
                        inputMode="decimal"
                        min={1}
                        step="0.01"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        aria-describedby="pay-amount-hint"
                        className={FIELD}
                      />
                      <p id="pay-amount-hint" className="mt-1.5 text-xs text-gray-500">
                        Sugerido según el plan ({action.sub.payment_mode === "DOMICILIADO" ? "mensualidad" : "pago único"}).
                        {Number.isFinite(amountNum) && amountNum > 0 &&
                          ` Con IVA: ${formatMembershipPrice(amountNum * (1 + MEMBERSHIP_IVA_RATE))}.`}
                      </p>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="pay-method" className="mb-1.5 block text-sm font-semibold text-gray-700">
                          Forma de pago
                        </label>
                        <select id="pay-method" value={method} onChange={(e) => setMethod(e.target.value)} className={FIELD}>
                          {PAYMENT_METHODS.map((m) => (
                            <option key={m.value} value={m.value}>{m.label}</option>
                          ))}
                        </select>
                      </div>
                      {action.sub.payment_mode === "DOMICILIADO" && (
                        <div>
                          <label htmlFor="pay-instalment" className="mb-1.5 block text-sm font-semibold text-gray-700">
                            Mensualidad n.º <span className="font-normal text-gray-400">(opcional)</span>
                          </label>
                          <input
                            id="pay-instalment"
                            type="number"
                            inputMode="numeric"
                            min={1}
                            step={1}
                            value={instalment}
                            onChange={(e) => setInstalment(e.target.value)}
                            className={FIELD}
                          />
                        </div>
                      )}
                    </div>
                    <p className="text-sm text-gray-600">
                      Registrar el pago no activa la membresía: otro administrador tiene que confirmarlo.
                    </p>
                  </>
                )}

                {action.kind === "confirm" && action.sub.pendingPayment && (
                  <>
                    <dl className="grid grid-cols-2 gap-3 rounded-xl border border-gray-200 p-4 text-sm">
                      <div>
                        <dt className="text-xs text-gray-500">Monto (sin IVA)</dt>
                        <dd className="font-semibold text-gray-900">{formatMembershipPrice(Number(action.sub.pendingPayment.amount))}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-gray-500">Forma de pago</dt>
                        <dd className="font-semibold text-gray-900">
                          {PAYMENT_METHODS.find((m) => m.value === action.sub.pendingPayment?.payment_method)?.label ??
                            action.sub.pendingPayment.payment_method ?? "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-gray-500">Registró</dt>
                        <dd className="font-semibold text-gray-900">{action.sub.pendingPayment.recordedByName}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-gray-500">Fecha</dt>
                        <dd className="font-semibold text-gray-900">{formatDate(action.sub.pendingPayment.created_at)}</dd>
                      </div>
                    </dl>
                    <p className="text-sm text-gray-600">
                      Confírmalo solo si ya viste el dinero en la cuenta. Al confirmar, la membresía se activa y su
                      vigencia empieza hoy.
                    </p>
                    <div>
                      <label htmlFor="pay-notes" className="mb-1.5 block text-sm font-semibold text-gray-700">
                        Notas <span className="font-normal text-gray-400">(opcional)</span>
                      </label>
                      <textarea id="pay-notes" rows={2} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} className={cn(FIELD, "resize-none")} />
                    </div>
                  </>
                )}

                {action.kind === "request-cancel" && (
                  <>
                    <Notice tone="warning">
                      La membresía se <strong>suspende de inmediato</strong> y queda así hasta que otro administrador
                      autorice la cancelación.
                    </Notice>
                    <div>
                      <label htmlFor="cancel-reason" className="mb-1.5 block text-sm font-semibold text-gray-700">
                        Motivo
                      </label>
                      <textarea
                        id="cancel-reason"
                        rows={3}
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        maxLength={500}
                        placeholder="Ej. Falta de pago de la mensualidad de noviembre."
                        className={cn(FIELD, "resize-none")}
                      />
                    </div>
                  </>
                )}

                {action.kind === "confirm-cancel" && (
                  <>
                    <dl className="space-y-2 rounded-xl border border-gray-200 p-4 text-sm">
                      <div>
                        <dt className="text-xs text-gray-500">Solicitó</dt>
                        <dd className="font-semibold text-gray-900">
                          {action.sub.cancellationRequestedByName} · {formatDate(action.sub.cancellation_requested_at)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-gray-500">Motivo</dt>
                        <dd className="text-gray-900">{action.sub.cancellation_reason ?? "—"}</dd>
                      </div>
                    </dl>
                    <p className="text-sm text-gray-600">
                      Al autorizar, la membresía queda <strong>cancelada</strong>. Para volver, el cliente tendría que
                      contratar de nuevo.
                    </p>
                  </>
                )}

                {actionError && <Notice tone="error">{actionError}</Notice>}

                <div className="flex flex-col-reverse gap-3 sm:flex-row">
                  <button type="button" className={cn(SECONDARY_BTN, "flex-1")} disabled={submitting} onClick={() => setAction(null)}>
                    Volver
                  </button>
                  <button
                    type="button"
                    className={cn(
                      action.kind === "request-cancel" || action.kind === "confirm-cancel" ? DANGER_BTN : PRIMARY_BTN,
                      "flex-1",
                    )}
                    disabled={submitting}
                    onClick={submit}
                  >
                    {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                    {action.kind === "record" && "Registrar pago"}
                    {action.kind === "confirm" && "Confirmar y activar"}
                    {action.kind === "request-cancel" && "Suspender y solicitar"}
                    {action.kind === "confirm-cancel" && "Cancelar membresía"}
                  </button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Renglón                                                            */
/* ------------------------------------------------------------------ */

function SubscriptionItem({
  sub,
  me,
  onAction,
}: {
  sub: AdminSubscription;
  me: string;
  onAction: (a: Action) => void;
}) {
  const pending = sub.pendingPayment;
  const recordedByMe = !!pending && pending.recorded_by === me;
  const cancelOpen = isOpenCancellation(sub);
  const requestedByMe = cancelOpen && sub.cancellation_requested_by === me;
  // Pagos que activan la membresía: por confirmar, o una prueba que el
  // cliente ya pagó. Las mensualidades de una membresía activa no van aquí:
  // el API todavía no tiene cómo confirmarlas (quedarían sin verificar).
  const awaitsPayment = sub.status === "PENDIENTE_PAGO" || sub.status === "PRUEBA";
  const canRecord = !cancelOpen && awaitsPayment && !pending;
  const canRequestCancel = !cancelOpen && sub.status !== "CANCELADA" && sub.status !== "VENCIDA";
  const end = sub.status === "PRUEBA" ? sub.trial_ends_at : sub.current_period_end;

  return (
    <li className="flex flex-col gap-3 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:gap-6">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold text-gray-900">{sub.clientName}</p>
          <span className={cn("inline-flex items-center rounded-lg border px-2 py-0.5 text-[11px] font-semibold", STATUS_STYLE[sub.status])}>
            {STATUS_LABEL[sub.status] ?? sub.status}
          </span>
          {sub.parent_subscription_id && (
            <span className="rounded-lg border border-violet-200 bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-700">
              Acumulada
            </span>
          )}
        </div>
        <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
          {sub.clientEmail && <span className="break-all">{sub.clientEmail}</span>}
          <span>{planLabel(sub)}</span>
          <span>{sub.payment_mode === "DOMICILIADO" ? "Domiciliado" : "Pago único"}</span>
          {end && sub.status !== "PENDIENTE_PAGO" && (
            <span>{sub.status === "PRUEBA" ? "Prueba termina" : "Vence"}: {formatDate(end)}</span>
          )}
        </p>
        {pending && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-amber-700">
            <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
            {formatMembershipPrice(Number(pending.amount))} registrado por {recordedByMe ? "ti" : pending.recordedByName}
            {recordedByMe && " · lo confirma otro administrador"}
          </p>
        )}
        {cancelOpen && (
          <p className="mt-2 inline-flex items-start gap-1.5 text-xs text-red-700">
            <UserX className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              Cancelación solicitada por {requestedByMe ? "ti" : sub.cancellationRequestedByName}: “{sub.cancellation_reason}”
              {requestedByMe && " · la autoriza otro administrador"}
            </span>
          </p>
        )}
        {sub.confirmedByName && sub.status === "ACTIVA" && (
          <p className="mt-1 text-xs text-gray-400">
            Pago confirmado por {sub.payment_confirmed_by === me ? "ti" : sub.confirmedByName} el {formatDate(sub.payment_confirmed_at)}
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {pending && awaitsPayment && !recordedByMe && (
          <button type="button" className={PRIMARY_BTN} onClick={() => onAction({ kind: "confirm", sub })}>
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Confirmar pago
          </button>
        )}
        {canRecord && (
          <button
            type="button"
            className={sub.status === "PENDIENTE_PAGO" ? PRIMARY_BTN : SECONDARY_BTN}
            onClick={() => onAction({ kind: "record", sub })}
          >
            <Wallet className="h-4 w-4" aria-hidden="true" />
            Registrar pago
          </button>
        )}
        {cancelOpen && !requestedByMe && (
          <button type="button" className={DANGER_BTN} onClick={() => onAction({ kind: "confirm-cancel", sub })}>
            <Ban className="h-4 w-4" aria-hidden="true" />
            Autorizar cancelación
          </button>
        )}
        {canRequestCancel && (
          <button type="button" className={SECONDARY_BTN} onClick={() => onAction({ kind: "request-cancel", sub })}>
            <Ban className="h-4 w-4" aria-hidden="true" />
            Solicitar cancelación
          </button>
        )}
      </div>
    </li>
  );
}
