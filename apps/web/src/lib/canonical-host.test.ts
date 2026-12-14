import { describe, expect, it } from "vitest";
import { canonicalRedirectUrl as r } from "./canonical-host";

describe("canonicalRedirectUrl", () => {
  it("sin CANONICAL_HOST no redirige nada", () => {
    expect(r(undefined, "www.bithauss.com", "/", "")).toBeNull();
    expect(r("", "bithauss-web.azurewebsites.net", "/", "")).toBeNull();
  });

  it("www y la dirección de Azure van al dominio principal, con ruta y query", () => {
    expect(r("bithauss.com", "www.bithauss.com", "/propiedades", "?op=renta")).toBe(
      "https://bithauss.com/propiedades?op=renta",
    );
    expect(r("bithauss.com", "bithauss-web.azurewebsites.net", "/p/78777347", "")).toBe(
      "https://bithauss.com/p/78777347",
    );
    expect(r("bithauss.com", "WWW.BITHAUSS.COM:443", "/", "")).toBe("https://bithauss.com/");
  });

  it("el dominio principal, localhost y /api no se tocan", () => {
    expect(r("bithauss.com", "bithauss.com", "/", "")).toBeNull();
    expect(r("bithauss.com", "localhost:3100", "/", "")).toBeNull();
    expect(r("bithauss.com", "www.bithauss.com", "/api/verify/abc", "")).toBeNull();
    expect(r("bithauss.com", "bithauss-web.azurewebsites.net", "/api", "")).toBeNull();
  });

  it("los enlaces de correo viejos terminan su login en el host original", () => {
    expect(r("bithauss.com", "bithauss-web.azurewebsites.net", "/auth/callback", "?code=x")).toBeNull();
  });

  it("solo la dirección vieja exacta, no cualquier app de Azure", () => {
    expect(r("bithauss.com", "bithauss-web-staging.azurewebsites.net", "/", "")).toBeNull();
  });
});
