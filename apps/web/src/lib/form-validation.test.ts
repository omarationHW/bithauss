import { describe, it, expect } from "vitest";
import {
  phoneDigits,
  validateEmail,
  validateMessage,
  validateName,
  validatePhone,
  validateRfc,
} from "./form-validation";

describe("form-validation", () => {
  it("correo", () => {
    expect(validateEmail("ana@tanner.com")).toBeNull();
    expect(validateEmail("  ")).toMatch(/obligatorio/);
    expect(validateEmail("ana@tanner")).toMatch(/válido/);
    expect(validateEmail("ana tanner@x.com")).toMatch(/válido/);
  });

  it("nombre", () => {
    expect(validateName("Ana")).toBeNull();
    expect(validateName("A")).toMatch(/corto/);
    expect(validateName("x".repeat(101))).toMatch(/máximo/);
  });

  it("teléfono mexicano de 10 dígitos, con o sin +52", () => {
    expect(validatePhone("")).toBeNull();
    expect(validatePhone("", { required: true })).toMatch(/obligatorio/);
    expect(validatePhone("55 1234 5678")).toBeNull();
    expect(validatePhone("+52 (55) 1234-5678")).toBeNull();
    expect(validatePhone("12345")).toMatch(/10 dígitos/);
    expect(validatePhone("55 1234 abcd")).toMatch(/10 dígitos/);
    expect(phoneDigits("+52 55 1234 5678")).toBe("5512345678");
    expect(validatePhone("+52 1 55 1234 5678")).toBeNull();
    expect(validatePhone("55.1234.5678")).toBeNull();
    expect(validatePhone("+1 (310) 555-1234")).toBeNull();
    expect(validatePhone("1 310 555 1234")).toMatch(/10 dígitos/);
  });

  it("RFC de persona moral y física", () => {
    expect(validateRfc("TAA131010HN6")).toBeNull();
    expect(validateRfc("hegg800101ab1")).toBeNull();
    expect(validateRfc("")).toBeNull();
    expect(validateRfc("", { required: true })).toMatch(/obligatorio/);
    expect(validateRfc("TAA13101")).toMatch(/no es válido/);
    expect(validateRfc("TAA-131010-HN6")).toBeNull();
    expect(validateRfc("ÑAÑ&800101AB1")).toBeNull();
  });

  it("mensaje", () => {
    expect(validateMessage("hola")).toBeNull();
    expect(validateMessage("x".repeat(2001))).toMatch(/máximo/);
  });
});
