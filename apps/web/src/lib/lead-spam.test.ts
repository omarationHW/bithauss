import { describe, it, expect } from "vitest";
import { assessLead, parseLeadInput, MIN_FILL_MS, type LeadInput } from "./lead-spam";

const base: LeadInput = {
  propertyId: "9b218809-62ab-452c-aacd-c28320859854",
  name: "Ana López",
  email: "Ana@Correo.com ",
  phone: "55 1234 5678",
  message: "Me interesa, ¿sigue disponible?",
  website: "",
  elapsedMs: 20_000,
};

describe("assessLead", () => {
  it("acepta a una persona y normaliza el correo", () => {
    const v = assessLead(base);
    expect(v.kind).toBe("ok");
    if (v.kind === "ok") expect(v.lead.email).toBe("ana@correo.com");
  });

  it("campo trampa lleno = bot", () => {
    expect(assessLead({ ...base, website: "http://spam.example" })).toEqual({ kind: "bot", reason: "honeypot" });
  });

  it("demasiado rápido o sin tiempo = bot; pestaña abierta días = persona", () => {
    expect(assessLead({ ...base, elapsedMs: MIN_FILL_MS - 1 }).kind).toBe("bot");
    expect(assessLead({ ...base, elapsedMs: -60_000 }).kind).toBe("bot");
    expect(assessLead({ ...base, elapsedMs: NaN }).kind).toBe("bot");
    expect(assessLead({ ...base, elapsedMs: 3 * 86_400_000 }).kind).toBe("ok");
  });

  it("mensaje con muchos enlaces = bot; uno o dos se permiten", () => {
    expect(assessLead({ ...base, message: "a https://x.com b www.y.com c http://z.com" }).kind).toBe("bot");
    expect(assessLead({ ...base, message: "vi el anuncio en https://x.com" }).kind).toBe("ok");
  });

  it("datos inválidos regresan un error claro", () => {
    expect(assessLead({ ...base, email: "ana@" })).toMatchObject({ kind: "invalid" });
    expect(assessLead({ ...base, phone: "123" })).toMatchObject({ kind: "invalid" });
    expect(assessLead({ ...base, propertyId: "1; drop table" })).toMatchObject({ kind: "invalid" });
  });
});

describe("parseLeadInput", () => {
  it("ignora tipos raros sin tronar", () => {
    expect(parseLeadInput(null)).toBeNull();
    const p = parseLeadInput({ name: 5, elapsedMs: "ayer" });
    expect(p?.name).toBe("");
    expect(Number.isNaN(p?.elapsedMs)).toBe(true);
  });
});
