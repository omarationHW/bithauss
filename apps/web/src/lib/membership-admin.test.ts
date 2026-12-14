import { describe, expect, it } from "vitest";
import { getPlanPricing } from "@bithauss/config";
import { planLabel, suggestedAmount } from "./membership-admin";

describe("suggestedAmount", () => {
  it("pago único = total del contrato", () => {
    expect(suggestedAmount({ tier: "GOLD", period: "ANUAL", payment_mode: "UNICO" })).toBe(
      getPlanPricing("GOLD", "ANUAL").total,
    );
  });

  it("domiciliado = mensualidad", () => {
    const p = getPlanPricing("GOLD", "SEMESTRAL");
    expect(suggestedAmount({ tier: "GOLD", period: "SEMESTRAL", payment_mode: "DOMICILIADO" })).toBe(
      p.instalmentAmount ?? p.total,
    );
  });

  it("anual anticipado domiciliado no tiene mensualidad: total", () => {
    expect(suggestedAmount({ tier: "BLACK", period: "ANUAL_ANTICIPADO", payment_mode: "DOMICILIADO" })).toBe(
      getPlanPricing("BLACK", "ANUAL_ANTICIPADO").total,
    );
  });

  it("plan desconocido no truena", () => {
    expect(suggestedAmount({ tier: "NOPE" as never, period: "ANUAL" })).toBe(0);
  });
});

describe("planLabel", () => {
  it("quita el número del nivel", () => {
    expect(planLabel({ tier: "GOLD", period: "ANUAL" })).toBe("GOLD · Plan Anual");
  });
});
