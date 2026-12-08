import { describe, it, expect } from "vitest";
import { assessLead, parseLeadInput, MIN_FILL_MS, type LeadInput } from "./lead-spam";

const NOW = 1_800_000_000_000;
const base: LeadInput = {
  propertyId: "9b218809-62ab-452c-aacd-c28320859854",
  name: "Ana López",
  email: "Ana@Correo.com ",
  phone: "55 1234 5678",
  message: "Me interesa, ¿sigue disponible?",
  website: "",
  startedAt: NOW - 20_000,
};

describe("assessLead", () => {
  it("acepta a una persona y normaliza el correo", () => {
    const v = assessLead(base, NOW);
    expect(v.kind).toBe("ok");
    if (v.kind === "ok") expect(v.lead.email).toBe("ana@correo.com");
  });

  it("campo trampa lleno = bot", () => {
    expect(assessLead({ ...base, website: "http://spam.example" }, NOW)).toEqual({ kind: "bot", reason: "honeypot" });
  });

  it("demasiado rápido, sin hora o con hora de hace días = bot", () => {
    expect(assessLead({ ...base, startedAt: NOW - (MIN_FILL_MS - 1) }, NOW).kind).toBe("bot");
    expect(assessLead({ ...base, startedAt: NaN }, NOW).kind).toBe("bot");
    expect(assessLead({ ...base, startedAt: NOW - 3 * 86_400_000 }, NOW).kind).toBe("bot");
  });

  it("mensaje con muchos enlaces = bot; uno o dos se permiten", () => {
    expect(assessLead({ ...base, message: "a https://x.com b www.y.com c http://z.com" }, NOW).kind).toBe("bot");
    expect(assessLead({ ...base, message: "vi el anuncio en https://x.com" }, NOW).kind).toBe("ok");
  });

  it("datos inválidos regresan un error claro", () => {
    expect(assessLead({ ...base, email: "ana@" }, NOW)).toMatchObject({ kind: "invalid" });
    expect(assessLead({ ...base, phone: "123" }, NOW)).toMatchObject({ kind: "invalid" });
    expect(assessLead({ ...base, propertyId: "1; drop table" }, NOW)).toMatchObject({ kind: "invalid" });
  });
});

describe("parseLeadInput", () => {
  it("ignora tipos raros sin tronar", () => {
    expect(parseLeadInput(null)).toBeNull();
    const p = parseLeadInput({ name: 5, startedAt: "ayer" });
    expect(p?.name).toBe("");
    expect(Number.isNaN(p?.startedAt)).toBe(true);
  });
});
