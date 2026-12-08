import { describe, it, expect } from "vitest";
import { SHORT_CODE_RE, shortCode, shortCodeRange, shortPath } from "./short-link";

describe("short-link", () => {
  const id = "9B218809-62ab-452c-aacd-c28320859854";
  it("usa los primeros 8 caracteres del UUID", () => {
    expect(shortCode(id)).toBe("9b218809");
    expect(shortPath(id)).toBe("/p/9b218809");
    expect(SHORT_CODE_RE.test(shortCode(id))).toBe(true);
  });
  it("el rango contiene al UUID original", () => {
    const [lo, hi] = shortCodeRange("9b218809");
    const v = id.toLowerCase();
    expect(v >= lo && v <= hi).toBe(true);
  });
  it("rechaza códigos raros", () => {
    expect(SHORT_CODE_RE.test("9b21880")).toBe(false);
    expect(SHORT_CODE_RE.test("zzzzzzzz")).toBe(false);
    expect(SHORT_CODE_RE.test("9b218809/../x")).toBe(false);
  });
});
