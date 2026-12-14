import { describe, expect, it } from "vitest";
import { publicOrigin } from "./request-origin";

const h = (host: string, fwd?: string) =>
  new Headers({ host, ...(fwd ? { "x-forwarded-host": fwd } : {}) });

describe("publicOrigin", () => {
  it("usa el host público, no el nombre interno del contenedor", () => {
    expect(publicOrigin(h("bithauss.com"))).toBe("https://bithauss.com");
    expect(publicOrigin(h("95b197713ca8:8080", "www.bithauss.com"))).toBe("https://www.bithauss.com");
    expect(publicOrigin(h("bithauss-web.azurewebsites.net"))).toBe("https://bithauss-web.azurewebsites.net");
  });

  it("localhost se queda en http con su puerto", () => {
    expect(publicOrigin(h("localhost:3100"))).toBe("http://localhost:3100");
  });

  it("un host desconocido o interno cae al dominio principal", () => {
    expect(publicOrigin(h("evil.example"))).toBe("https://bithauss.com");
    expect(publicOrigin(h("95b197713ca8:8080"))).toBe("https://bithauss.com");
    expect(publicOrigin(new Headers())).toBe("https://bithauss.com");
  });
});
