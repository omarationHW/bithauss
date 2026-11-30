import { describe, it, expect } from "vitest";
import { summarizeRegions, HOME_REGIONS, type RegionProperty } from "./home-regions";

const p = (state: string, city: string, neighborhood = "", img: string | null = null): RegionProperty => ({
  state,
  city,
  neighborhood,
  featured_image_url: img,
});

describe("summarizeRegions", () => {
  it("omite zonas sin inmuebles y las que no están en la lista", () => {
    const r = summarizeRegions([p("Jalisco", "Guadalajara"), p("Quintana Roo", "Tulum", "Tulum")]);
    expect(r.map((x) => x.def.key)).toEqual(["tulum"]);
  });

  it("desglosa un estado por municipio, con conteos y enlaces filtrados", () => {
    const r = summarizeRegions([
      p("Estado de México", "Huixquilucan"),
      p("Estado de México", "Huixquilucan"),
      p("Estado de Mexico", "Naucalpan de Juárez"),
    ]);
    expect(r).toHaveLength(1);
    expect(r[0]?.count).toBe(3);
    expect(r[0]?.links.map((l) => [l.label, l.count])).toEqual([
      ["Huixquilucan", 2],
      ["Naucalpan de Juárez", 1],
    ]);
    expect(r[0]?.links[0]?.href).toBe("/propiedades?estado=Estado+de+M%C3%A9xico&ciudad=Huixquilucan");
  });

  it("un municipio se desglosa por colonia y no repite su propio nombre", () => {
    const r = summarizeRegions([
      p("Quintana Roo", "Solidaridad", "Playa del Carmen"),
      p("Quintana Roo", "Solidaridad", "Playacar"),
    ]);
    expect(r[0]?.def.name).toBe("Playa del Carmen");
    expect(r[0]?.links.map((l) => l.label)).toEqual(["Playacar"]);
    expect(r[0]?.links[0]?.href).toContain("colonia=Playacar");
    expect(r[0]?.href).toBe("/propiedades?estado=Quintana+Roo&ciudad=Solidaridad");
  });

  it("usa la foto fija o, si no hay, la de un inmueble de la zona", () => {
    const r = summarizeRegions([
      p("Ciudad de México", "Miguel Hidalgo", "", "x.jpg"),
      p("Quintana Roo", "Tulum", "", null),
      p("Quintana Roo", "Tulum", "", "t.jpg"),
    ]);
    expect(r[0]?.image).toBe(HOME_REGIONS[0]?.image);
    expect(r[1]?.image).toBe("t.jpg");
  });
});
