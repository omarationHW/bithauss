import { describe, expect, it } from "vitest";
import { legalContent } from "./legal-content";

const all = JSON.stringify(legalContent);

describe("textos legales", () => {
  // Esta prueba falla a propósito mientras falte un dato: así el deploy
  // (que corre las pruebas en CI) no publica textos con huecos.
  it("no tienen datos pendientes por llenar", () => {
    expect(all).not.toMatch(/PENDIENTE/);
  });

  it("no afirman tecnología que la plataforma no usa", () => {
    expect(all).not.toMatch(/blockchain/i);
  });

  it("enlazan a las páginas que sí existen", () => {
    for (const url of all.match(/www\.bithauss\.com\/[a-z-]+/g) ?? []) {
      expect(["www.bithauss.com/privacidad", "www.bithauss.com/terminos", "www.bithauss.com/seguridad"]).toContain(url);
    }
  });
});
