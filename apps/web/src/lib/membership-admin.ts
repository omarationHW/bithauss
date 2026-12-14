import {
  MEMBERSHIP_PERIOD_LABEL,
  getPlan,
  getPlanPricing,
  type MembershipPeriodKey,
  type MembershipTierKey,
} from "@bithauss/config";

interface PlanRef {
  tier: MembershipTierKey;
  period: MembershipPeriodKey;
  payment_mode?: "UNICO" | "DOMICILIADO" | null;
}

/**
 * Monto sugerido (antes de IVA) al registrar un pago: la mensualidad si el
 * cliente paga domiciliado, si no el total del contrato. 0 si el plan no
 * existe en el catálogo (el administrador escribe el monto a mano).
 */
export function suggestedAmount(sub: PlanRef): number {
  try {
    const pricing = getPlanPricing(sub.tier, sub.period);
    return sub.payment_mode === "DOMICILIADO" && pricing.instalmentAmount
      ? pricing.instalmentAmount
      : pricing.total;
  } catch {
    return 0;
  }
}

/** "GOLD · Plan Anual" — sin el número de nivel que trae el catálogo. */
export function planLabel(sub: PlanRef): string {
  let tierName: string = sub.tier;
  try {
    tierName = getPlan(sub.tier).name.replace(/^\d+\s*/, "");
  } catch {
    /* nivel desconocido: se muestra la clave */
  }
  return `${tierName} · ${MEMBERSHIP_PERIOD_LABEL[sub.period] ?? sub.period}`;
}
