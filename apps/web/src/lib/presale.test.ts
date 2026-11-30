import { describe, it, expect } from "vitest";
import { isPresale } from "./presale";

describe("isPresale", () => {
  it.each([
    "PREVENTA DE DEPARTAMENTOS EN BOSQUE REAL",
    "VENTA DE DEPARTAMENTO EN PREVENTA-LOMAS DEL CHAMIZAL (DG)",
    "Departamento en pre-venta",
    "Pre venta exclusiva",
    "Últimas preventas",
    "Pre–venta con descuento",
    "Pre_venta",
    "No es casa, es preventa",
  ])("detecta %s", (title) => {
    expect(isPresale({ title })).toBe(true);
  });

  it("revisa también la descripción", () => {
    expect(isPresale({ title: "Depto en Interlomas", description: "Precio de preventa hasta diciembre" })).toBe(true);
  });

  it.each(["Departamento en venta", "Casa en renta", "Venta de oficina"])("no marca %s", (title) => {
    expect(isPresale({ title, description: "Escriturado, listo para habitar" })).toBe(false);
  });

  it.each([
    "Entrega inmediata, no es preventa",
    "Ya no es preventa: escriturado",
    "Departamento sin preventa",
    "No es una preventa",
  ])("no marca la negación %s", (description) => {
    expect(isPresale({ title: "Departamento en venta", description })).toBe(false);
  });

  it("tolera datos vacíos", () => {
    expect(isPresale(null)).toBe(false);
    expect(isPresale({ title: null, description: null })).toBe(false);
  });
});
