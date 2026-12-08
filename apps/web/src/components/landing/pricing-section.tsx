"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BadgePercent,
  Building2,
  CalendarCheck,
  Check,
  Clock3,
  CreditCard,
  Minus,
  Sparkles,
  Users,
} from "lucide-react";

import {
  MEMBERSHIP_BENEFIT_ROWS,
  MEMBERSHIP_PERIODS,
  MEMBERSHIP_PERIOD_LABEL,
  MEMBERSHIP_TRIAL_DAYS,
  formatMembershipPrice,
  getPrepaidAnnualSavings,
  getPrepaidAnnualSavingsPct,
  listMembershipPlans,
  type MembershipPeriodKey,
  type MembershipPeriodPricing,
  type MembershipTierDefinition,
} from "@bithauss/config";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ElectricBorder } from "@/components/ui/electric-border";

/**
 * Membership pricing — the six real BitHauss tiers.
 *
 * Every figure comes from @bithauss/config (transcribed from the Módulo
 * Membresías PDF), never from literals typed here: the landing page and the
 * checkout must quote the same number or the client is being lied to.
 *
 * Prices are published WITHOUT IVA, exactly as the PDF does, and the page
 * says so next to every amount.
 */

const TIERS = listMembershipPlans();

/** Short labels for the period selector; the full ones are long for a pill. */
const PERIOD_TAB_LABEL: Record<MembershipPeriodKey, string> = {
  TRIMESTRAL: "Trimestral",
  SEMESTRAL: "Semestral",
  ANUAL: "Anual",
  ANUAL_ANTICIPADO: "Anual · pago anticipado",
};

const BRAND_COLORS: [string, string] = ["hsl(221 83% 53%)", "hsl(160 84% 39%)"];
const BRAND_GRADIENT = `linear-gradient(135deg, ${BRAND_COLORS[0]}, ${BRAND_COLORS[1]})`;

/** "o un solo pago trimestral de…" */
const PERIOD_ADJECTIVE: Record<MembershipPeriodKey, string> = {
  TRIMESTRAL: "trimestral",
  SEMESTRAL: "semestral",
  ANUAL: "anual",
  ANUAL_ANTICIPADO: "anual",
};

/**
 * Lo que se ahorra pagando el periodo completo de una vez en lugar de las
 * mensualidades domiciliadas (el catálogo cobra más por el esquema mensual).
 */
function getInstalmentSavings(pricing: MembershipPeriodPricing): {
  amount: number;
  pct: number;
} {
  if (pricing.instalmentAmount === null || pricing.instalments === null) {
    return { amount: 0, pct: 0 };
  }
  const monthlyTotal = pricing.instalmentAmount * pricing.instalments;
  const amount = monthlyTotal - pricing.total;
  return { amount, pct: Math.round((amount / monthlyTotal) * 100) };
}

function benefitValue(
  tier: MembershipTierDefinition,
  key: (typeof MEMBERSHIP_BENEFIT_ROWS)[number]["key"],
): number | boolean {
  return tier[key];
}

/**
 * Nivel recomendado: el primero con descuento en certificación BRC, que es lo
 * que distingue a BitHauss. Se destaca uno solo para no repartir la atención.
 */
const RECOMMENDED: MembershipTierDefinition["tier"] = "GOLD";

/** Para quién es cada nivel, en una línea que se lee de un vistazo. */
const AUDIENCE: Record<MembershipTierDefinition["tier"], string> = {
  START: "Broker que empieza",
  GROW: "Broker independiente",
  BLUE: "Equipo pequeño",
  GOLD: "Inmobiliaria con equipo",
  BLACK: "Inmobiliaria consolidada",
  PLATINO: "Red completa",
};

/** Color del número de nivel, como los metales del nombre comercial. */
const LEVEL_BADGE: Record<MembershipTierDefinition["tier"], string> = {
  START: "bg-slate-100 text-slate-700",
  GROW: "bg-emerald-100 text-emerald-800",
  BLUE: "bg-blue-100 text-blue-800",
  GOLD: "bg-amber-100 text-amber-800",
  BLACK: "bg-slate-900 text-white",
  PLATINO: "bg-white/15 text-white ring-1 ring-white/30",
};

/** Mayor ahorro del pago anual anticipado, para el selector de vigencia. */
const MAX_PREPAID_SAVINGS_PCT = Math.max(
  ...TIERS.map((t) => getPrepaidAnnualSavingsPct(t.tier)),
);

/** Nombre sin el número ("1 START" → "START"); el número va en su insignia. */
function tierLabel(tier: MembershipTierDefinition): string {
  return tier.name.replace(/^\d+\s*/, "");
}

export function PricingSection() {
  const [period, setPeriod] = useState<MembershipPeriodKey>("ANUAL");
  const isPrepaid = period === "ANUAL_ANTICIPADO";

  return (
    <section
      id="membresias"
      aria-labelledby="membresias-heading"
      // overflow-x-clip: the GOLD electric-border canvas bleeds ~40px past the
      // card; on a phone that would widen the page. clip (not hidden) keeps
      // the section from becoming a scroll container.
      className="overflow-x-clip bg-muted/30 px-4 py-20 sm:px-6 sm:py-24 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        {/* ── Encabezado ────────────────────────────────────── */}
        <div className="mb-10 text-center sm:mb-12">
          <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-primary">
            Portal + CRM + certificación BRC
          </p>
          <h2
            id="membresias-heading"
            className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl"
            style={{ fontFamily: "Barlow, Inter, sans-serif" }}
          >
            Membresías{" "}
            <span className="relative inline-block">
              <span className="text-primary">BitHauss</span>
              <svg
                className="absolute -bottom-2 left-0 w-full"
                viewBox="0 0 300 12"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M1 8.5C50 2.5 100 1 150 3.5C200 6 250 2.5 299 8.5"
                  stroke="hsl(160 84% 39%)"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-muted-foreground">
            Publica tu cartera, administra a tu equipo en el CRM y certifica
            tus propiedades con descuento. Elige el nivel según el tamaño de tu
            operación.
          </p>
        </div>

        {/* ── Lo que incluye toda membresía ─────────────────── */}
        <ul className="mx-auto mb-10 grid max-w-4xl grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            {
              icon: CalendarCheck,
              title: `${MEMBERSHIP_TRIAL_DAYS} días de prueba`,
              text: "Pruébala antes de decidir",
            },
            {
              icon: CreditCard,
              title: "Contado o domiciliado",
              text: "Un solo pago o mensualidades a tarjeta",
            },
            {
              icon: BadgePercent,
              title: "BRC con descuento",
              text: "Desde el nivel GOLD, hasta 15%",
            },
          ].map(({ icon: Icon, title, text }) => (
            <li
              key={title}
              className="flex items-center gap-3 rounded-xl border border-border/60 bg-white px-4 py-3 shadow-sm"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-left">
                <span className="block text-sm font-semibold text-foreground">
                  {title}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {text}
                </span>
              </span>
            </li>
          ))}
        </ul>

        {/* ── Selector de vigencia ──────────────────────────── */}
        <div
          role="radiogroup"
          aria-label="Vigencia del plan"
          className="mx-auto mb-4 grid w-full max-w-3xl grid-cols-2 gap-1.5 rounded-2xl border border-border/60 bg-white p-1.5 shadow-sm sm:grid-cols-4"
        >
          {MEMBERSHIP_PERIODS.map((option) => {
            const selected = option === period;
            return (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setPeriod(option)}
                className={cn(
                  "relative min-h-11 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
                  selected
                    ? "text-white shadow-sm"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
                style={selected ? { background: BRAND_GRADIENT } : undefined}
              >
                {PERIOD_TAB_LABEL[option]}
                {option === "ANUAL_ANTICIPADO" && (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute -top-2.5 right-2 rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none",
                      selected ? "bg-white text-emerald-700" : "bg-emerald-600 text-white",
                    )}
                  >
                    −{MAX_PREPAID_SAVINGS_PCT}%
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <p className="mb-12 text-center text-sm text-muted-foreground">
          {isPrepaid ? (
            <span className="font-semibold text-accent">
              Precio especial por pagar el Plan Anual en una sola exhibición al
              contratar.
            </span>
          ) : (
            <>
              Un solo pago de contado o cargo domiciliado mensual a tarjeta de
              crédito/débito.
            </>
          )}{" "}
          Todos los precios son en pesos mexicanos <strong>más IVA</strong>.
        </p>

        {/* ── Tarjetas ──────────────────────────────────────── */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {TIERS.map((tier) => (
            <TierCard key={tier.tier} tier={tier} period={period} />
          ))}
        </div>

        {/* ── Tabla comparativa ─────────────────────────────── */}
        <ComparisonTable period={period} />

        <p className="mt-6 text-center text-xs text-muted-foreground">
          Precios a julio 2024, expresados en MXN más IVA. Los rubros marcados
          como <em>próximamente</em> se encuentran en desarrollo y se liberarán
          sin costo adicional para las membresías que los incluyen.
        </p>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  Tarjeta de nivel                                                   */
/* ------------------------------------------------------------------ */

function TierCard({
  tier,
  period,
}: {
  tier: MembershipTierDefinition;
  period: MembershipPeriodKey;
}) {
  const pricing = tier.plans[period];
  const recommended = tier.tier === RECOMMENDED;
  // PLATINO es el tope de la escalera: tarjeta oscura, sin competir con el
  // recomendado por el color de acción.
  const dark = tier.tier === "PLATINO";
  const savings = getPrepaidAnnualSavings(tier.tier);
  const instalmentSavings = getInstalmentSavings(pricing);

  const muted = dark ? "text-slate-300" : "text-muted-foreground";
  const strong = dark ? "text-white" : "text-foreground";

  const included = [
    tier.brcDiscountPct > 0 &&
      `${tier.brcDiscountPct}% de descuento en la emisión de certificados BRC`,
  ].filter(Boolean) as string[];
  const soon = [
    tier.videoDiscountPct > 0 &&
      `${tier.videoDiscountPct}% de descuento en videos de propiedades`,
    tier.legalTickets > 0 &&
      `${tier.legalTickets} tickets de consultas jurídicas (sólo con Plan Anual pagado por anticipado)`,
    tier.certifiedProfessionalsNetwork &&
      "Red de profesionales inmobiliarios certificados",
    tier.notaryNetwork && "Red de notarios con convenio",
    tier.legalFormsLibrary && "Biblioteca jurídica: formatos inmobiliarios",
  ].filter(Boolean) as string[];

  const card = (
    <article
      aria-labelledby={`tier-${tier.tier}`}
      className={cn(
        "relative flex h-full flex-col rounded-2xl border p-6 transition-all duration-300 sm:p-7",
        dark
          ? "border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-blue-950 text-white shadow-xl"
          : recommended
            ? "border-transparent bg-white"
            : "border-border/50 bg-white hover:-translate-y-1 hover:shadow-lg motion-reduce:hover:translate-y-0",
      )}
    >
      {recommended && (
        <span
          className="absolute -top-3 left-1/2 z-20 inline-flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold text-white shadow-md"
          style={{ background: BRAND_GRADIENT }}
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Recomendado
        </span>
      )}

      {/* Nivel, nombre y para quién es */}
      <div className="mb-5 flex items-start gap-3">
        <span
          aria-hidden="true"
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-base font-bold",
            LEVEL_BADGE[tier.tier],
          )}
          style={{ fontFamily: "Barlow, Inter, sans-serif" }}
        >
          {tier.level}
        </span>
        <div className="min-w-0">
          <p className={cn("text-xs font-semibold uppercase tracking-wider", dark ? "text-emerald-300" : "text-primary")}>
            {AUDIENCE[tier.tier]}
          </p>
          <h3
            id={`tier-${tier.tier}`}
            className={cn("text-xl font-bold leading-tight", strong)}
            style={{ fontFamily: "Barlow, Inter, sans-serif" }}
          >
            <span className="sr-only">{tier.level} </span>
            {tierLabel(tier)}
          </h3>
        </div>
      </div>
      <p className={cn("mb-5 text-sm sm:min-h-10", muted)}>{tier.description}</p>

      {/* Precio: la mensualidad manda; el pago por periodo es la opción que conviene */}
      {pricing.instalmentAmount !== null ? (
        <>
          <div className="mb-1 flex items-baseline gap-1.5">
            <span
              data-testid={`price-monthly-${tier.tier}`}
              className={cn("text-4xl font-bold tabular-nums tracking-tight", strong)}
            >
              {formatMembershipPrice(pricing.instalmentAmount)}
            </span>
            <span className={cn("text-base font-semibold", dark ? "text-slate-200" : "text-foreground/80")}>
              al mes
            </span>
          </div>
          <p className={cn("mb-4 text-sm", muted)}>
            {pricing.instalments} mensualidades domiciliadas · MXN + IVA
          </p>

          <div
            className={cn(
              "mb-6 rounded-xl border px-3 py-2.5 text-sm",
              dark
                ? "border-emerald-400/30 bg-emerald-400/10 text-white"
                : "border-emerald-200 bg-emerald-50 text-foreground",
            )}
          >
            <p>
              o un solo pago {PERIOD_ADJECTIVE[period]} de{" "}
              <strong
                data-testid={`price-${tier.tier}`}
                className="text-base tabular-nums"
              >
                {formatMembershipPrice(pricing.total)}
              </strong>
            </p>
            <p className="mt-1 inline-flex items-center gap-1 rounded-md bg-emerald-600 px-1.5 py-0.5 text-xs font-bold text-white">
              Ahorras {formatMembershipPrice(instalmentSavings.amount)} (
              {instalmentSavings.pct}%) vs. pagar mes a mes
            </p>
          </div>
        </>
      ) : (
        <>
          <div className="mb-1 flex items-baseline gap-1.5">
            <span
              data-testid={`price-${tier.tier}`}
              className={cn("text-4xl font-bold tabular-nums tracking-tight", strong)}
            >
              {formatMembershipPrice(pricing.total)}
            </span>
            <span className={cn("text-sm", muted)}>MXN + IVA</span>
          </div>
          <p className={cn("mb-4 text-sm", muted)}>
            Pago único al contratar · equivale a{" "}
            <strong className={cn("tabular-nums", strong)}>
              {formatMembershipPrice(Math.round(pricing.total / pricing.months))}
            </strong>{" "}
            al mes
          </p>

          <div
            className={cn(
              "mb-6 rounded-xl border px-3 py-2.5 text-sm",
              dark
                ? "border-emerald-400/30 bg-emerald-400/10 text-white"
                : "border-emerald-200 bg-emerald-50 text-foreground",
            )}
          >
            Ahorras{" "}
            <strong className="tabular-nums">
              {formatMembershipPrice(savings)}
            </strong>{" "}
            ({getPrepaidAnnualSavingsPct(tier.tier)}%) contra el Plan Anual
          </div>
        </>
      )}

      {/* Lo esencial en tres cifras */}
      <dl className="mb-6 grid grid-cols-3 gap-2 text-center">
        {[
          { icon: Building2, label: "Propiedades", value: String(tier.propertyLimit) },
          { icon: Users, label: tier.crmSeats === 1 ? "Usuario CRM" : "Usuarios CRM", value: String(tier.crmSeats) },
          { icon: BadgePercent, label: "Desc. BRC", value: tier.brcDiscountPct > 0 ? `${tier.brcDiscountPct}%` : "—" },
        ].map(({ icon: Icon, label, value }) => (
          <div
            key={label}
            className={cn(
              "rounded-xl px-2 py-2.5",
              dark ? "bg-white/5 ring-1 ring-white/10" : "bg-muted/60",
            )}
          >
            <dt className={cn("flex items-center justify-center gap-1 text-[11px] font-medium", muted)}>
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {label}
            </dt>
            <dd className={cn("mt-0.5 text-lg font-bold tabular-nums", strong)}>{value}</dd>
          </div>
        ))}
      </dl>

      {/* Beneficios */}
      {/* Las cifras ya están arriba; aquí solo lo que suma a partir de ellas */}
      <ul className="mb-8 space-y-3">
        <Benefit dark={dark}>
          Portal inmobiliario y CRM con{" "}
          {tier.crmSeats === 1 ? "1 usuario" : `${tier.crmSeats} usuarios`}
        </Benefit>
        {tier.brcDiscountPct === 0 && (
          <li className={cn("pl-8 text-xs", muted)}>
            El descuento en certificación BRC empieza en GOLD.
          </li>
        )}
        {included.map((text) => (
          <Benefit key={text} dark={dark}>
            {text}
          </Benefit>
        ))}
        {soon.map((text) => (
          <Benefit key={text} soon dark={dark}>
            {text}
          </Benefit>
        ))}
      </ul>

      <div className="mt-auto">
        <Button
          asChild
          size="lg"
          variant={recommended || dark ? "default" : "outline"}
          className={cn(
            "group min-h-11 w-full font-semibold",
            recommended && "border-0 text-white shadow-md hover:opacity-95",
            dark && "bg-white text-slate-900 hover:bg-slate-100",
          )}
          style={recommended ? { background: BRAND_GRADIENT } : undefined}
        >
          <Link
            href={`/auth/registro?plan=${tier.tier.toLowerCase()}`}
            aria-label={`Contratar ${tier.tier}`}
          >
            Contratar {tier.tier}
            <ArrowRight
              className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
              aria-hidden="true"
            />
          </Link>
        </Button>
      </div>
    </article>
  );

  // Recomendado: borde "eléctrico" animado con el degradado de marca.
  if (recommended) {
    return (
      <ElectricBorder colors={BRAND_COLORS} chaos={0.1} speed={0.9} borderRadius={16} className="h-full [&>.eb-content]:h-full">
        {card}
      </ElectricBorder>
    );
  }
  return card;
}

function Benefit({
  children,
  soon = false,
  dark = false,
}: {
  children: React.ReactNode;
  soon?: boolean;
  dark?: boolean;
}) {
  return (
    <li className="flex items-start gap-3">
      <div
        className={cn(
          "mt-0.5 shrink-0 rounded-full p-1",
          soon
            ? dark
              ? "bg-white/10 text-slate-300"
              : "bg-muted text-muted-foreground"
            : dark
              ? "bg-emerald-400/20 text-emerald-300"
              : "bg-accent/15 text-accent",
        )}
      >
        {soon ? (
          <Clock3 className="h-3 w-3" aria-hidden="true" />
        ) : (
          <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
        )}
      </div>
      <span
        className={cn(
          "text-sm",
          soon
            ? dark
              ? "text-slate-300"
              : "text-muted-foreground"
            : dark
              ? "text-white"
              : "text-foreground",
        )}
      >
        {children}
        {soon && (
          <span className="ml-1 whitespace-nowrap text-xs font-semibold uppercase tracking-wide opacity-80">
            · próximamente
          </span>
        )}
      </span>
    </li>
  );
}

/* ------------------------------------------------------------------ */
/*  Tabla comparativa                                                  */
/* ------------------------------------------------------------------ */

function ComparisonTable({ period }: { period: MembershipPeriodKey }) {
  const isPrepaid = period === "ANUAL_ANTICIPADO";
  return (
    <div className="mt-16">
      <h3
        className="mb-1 text-center text-2xl font-bold text-foreground"
        style={{ fontFamily: "Barlow, Inter, sans-serif" }}
      >
        Compara las membresías
      </h3>
      <p className="mb-6 text-center text-sm text-muted-foreground">
        {MEMBERSHIP_PERIOD_LABEL[period]} · precios en MXN más IVA
      </p>

      {/*
        The table scrolls inside its own container: on a phone the page itself
        must never scroll sideways. `relative` is required: without it the
        sr-only (position: absolute) texts in the cells escape the scroller and
        widen the whole page to ~770px on mobile, which zooms everything out.
        tabindex + role make the scroll region
        reachable and announced for keyboard and screen-reader users.
      */}
      <div
        role="region"
        aria-label="Tabla comparativa de membresías"
        tabIndex={0}
        className="relative overflow-x-auto rounded-2xl border border-border/60 bg-white shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <table className="w-full min-w-[760px] border-collapse text-sm">
          <caption className="sr-only">
            Comparativa de precios y beneficios de las seis membresías BitHauss
            para el {MEMBERSHIP_PERIOD_LABEL[period]}.
          </caption>
          <thead>
            <tr className="bg-muted/50">
              <th
                scope="col"
                className="sticky left-0 z-10 bg-muted/50 px-4 py-3 text-left font-semibold text-foreground"
              >
                Membresía
              </th>
              {TIERS.map((tier) => (
                <th
                  key={tier.tier}
                  scope="col"
                  className={cn(
                    "px-4 py-3 text-center font-semibold text-foreground",
                    tier.tier === RECOMMENDED && "bg-primary/10 text-primary",
                  )}
                >
                  {tier.name}
                  {tier.tier === RECOMMENDED && (
                    <span className="block text-[10px] font-bold uppercase tracking-wide">
                      Recomendado
                    </span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="border-t border-border/60">
              <th
                scope="row"
                className="sticky left-0 z-10 bg-white px-4 py-3 text-left font-semibold text-foreground"
              >
                {isPrepaid ? "Pago único al contratar" : "Mensualidad domiciliada"}
              </th>
              {TIERS.map((tier) => {
                const pricing = tier.plans[period];
                return (
                  <td
                    key={tier.tier}
                    data-testid={isPrepaid ? `table-price-${tier.tier}` : undefined}
                    className="px-4 py-3 text-center font-bold tabular-nums text-foreground"
                  >
                    {pricing.instalmentAmount !== null ? (
                      <>
                        {formatMembershipPrice(pricing.instalmentAmount)}
                        <span className="font-normal text-muted-foreground"> /mes</span>
                      </>
                    ) : (
                      formatMembershipPrice(pricing.total)
                    )}
                  </td>
                );
              })}
            </tr>

            {!isPrepaid && (
              <tr className="border-t border-border/60 bg-emerald-50/60">
                <th
                  scope="row"
                  className="sticky left-0 z-10 bg-emerald-50/60 px-4 py-3 text-left font-medium text-foreground"
                >
                  Un solo pago {PERIOD_ADJECTIVE[period]}
                  <span className="block text-xs font-normal text-emerald-700">
                    Conviene: ahorras vs. mes a mes
                  </span>
                </th>
                {TIERS.map((tier) => {
                  const pricing = tier.plans[period];
                  const saving = getInstalmentSavings(pricing);
                  return (
                    <td
                      key={tier.tier}
                      data-testid={`table-price-${tier.tier}`}
                      className="px-4 py-3 text-center tabular-nums text-foreground"
                    >
                      <span className="font-bold">{formatMembershipPrice(pricing.total)}</span>
                      <span className="block text-xs font-semibold text-emerald-700">
                        −{formatMembershipPrice(saving.amount)} ({saving.pct}%)
                      </span>
                    </td>
                  );
                })}
              </tr>
            )}

            {MEMBERSHIP_BENEFIT_ROWS.map((row) => (
              <tr key={row.key} className="border-t border-border/60">
                <th
                  scope="row"
                  className="sticky left-0 z-10 bg-white px-4 py-3 text-left font-medium text-foreground"
                >
                  {row.label}
                  {row.inDevelopment && (
                    <span className="ml-2 whitespace-nowrap rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      Próximamente
                    </span>
                  )}
                </th>
                {TIERS.map((tier) => (
                  <td key={tier.tier} className="px-4 py-3 text-center">
                    <BenefitCell
                      kind={row.kind}
                      value={benefitValue(tier, row.key)}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function BenefitCell({
  kind,
  value,
}: {
  kind: "number" | "percent" | "boolean";
  value: number | boolean;
}) {
  if (kind === "boolean") {
    return value ? (
      <>
        <Check
          className="mx-auto h-4 w-4 text-accent"
          strokeWidth={3}
          aria-hidden="true"
        />
        <span className="sr-only">Incluido</span>
      </>
    ) : (
      <>
        <Minus
          className="mx-auto h-4 w-4 text-muted-foreground/40"
          aria-hidden="true"
        />
        <span className="sr-only">No incluido</span>
      </>
    );
  }

  if (value === 0) {
    return (
      <>
        <Minus
          className="mx-auto h-4 w-4 text-muted-foreground/40"
          aria-hidden="true"
        />
        <span className="sr-only">No incluido</span>
      </>
    );
  }

  return (
    <span className="font-semibold tabular-nums text-foreground">
      {kind === "percent"
        ? `${value}%`
        : new Intl.NumberFormat("es-MX").format(value as number)}
    </span>
  );
}
