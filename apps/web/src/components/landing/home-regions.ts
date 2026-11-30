/**
 * Zonas que la página de inicio ofrece. Solo se muestran las que tienen
 * inmuebles publicados, y debajo de cada una solo las zonas reales donde los
 * hay: ofrecer "Casas en Guadalajara" sin inventario promete lo que no hay.
 * Para abrir otra zona basta con agregarla aquí; aparece sola en cuanto
 * tenga inmuebles publicados.
 */

export interface RegionDef {
  key: string;
  name: string;
  state: string;
  /** Municipio. Sin él, la zona es el estado completo. */
  city?: string;
  /** Foto fija; si falta, se usa la de un inmueble de la zona. */
  image?: string;
}

export const HOME_REGIONS: RegionDef[] = [
  {
    key: "cdmx",
    name: "Ciudad de México",
    state: "Ciudad de México",
    image: "https://bithauss-images-fpdpe5auefacdweh.z03.azurefd.net/images/CDMX.jpg",
  },
  { key: "edomex", name: "Estado de México", state: "Estado de México" },
  { key: "tulum", name: "Tulum", state: "Quintana Roo", city: "Tulum" },
  { key: "playa", name: "Playa del Carmen", state: "Quintana Roo", city: "Solidaridad" },
  { key: "cabos", name: "Los Cabos", state: "Baja California Sur", city: "Los Cabos" },
];

export interface RegionProperty {
  state: string | null;
  city: string | null;
  neighborhood: string | null;
  featured_image_url: string | null;
}

export interface RegionLink {
  label: string;
  count: number;
  href: string;
}

export interface RegionSummary {
  def: RegionDef;
  count: number;
  href: string;
  image: string | null;
  links: RegionLink[];
}

const MAX_LINKS = 5;

function norm(s: string | null | undefined): string {
  return (s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase();
}

function propiedadesHref(params: Record<string, string | undefined>): string {
  const qs = new URLSearchParams();
  for (const [k, val] of Object.entries(params)) if (val) qs.set(k, val);
  return `/propiedades?${qs.toString()}`;
}

/** Agrupa los inmuebles publicados en las zonas de inicio. */
export function summarizeRegions(
  properties: RegionProperty[],
  regions: RegionDef[] = HOME_REGIONS,
): RegionSummary[] {
  const out: RegionSummary[] = [];
  for (const def of regions) {
    const inRegion = properties.filter(
      (p) =>
        norm(p.state) === norm(def.state) &&
        (!def.city || norm(p.city) === norm(def.city)),
    );
    if (inRegion.length === 0) continue;

    // Un estado se desglosa por municipio; un municipio, por colonia.
    const field: "city" | "neighborhood" = def.city ? "neighborhood" : "city";
    const groups = new Map<string, { label: string; count: number }>();
    for (const p of inRegion) {
      const label = (p[field] ?? "").trim();
      // "Tulum" dentro de Tulum no dice nada nuevo.
      if (!label || norm(label) === norm(def.name) || norm(label) === norm(def.city)) continue;
      const g = groups.get(norm(label));
      if (g) g.count += 1;
      else groups.set(norm(label), { label, count: 1 });
    }
    const links = [...groups.values()]
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "es"))
      .slice(0, MAX_LINKS)
      .map((g) => ({
        label: g.label,
        count: g.count,
        href: propiedadesHref({
          estado: def.state,
          ciudad: field === "city" ? g.label : def.city,
          colonia: field === "neighborhood" ? g.label : undefined,
        }),
      }));

    out.push({
      def,
      count: inRegion.length,
      href: propiedadesHref({ estado: def.state, ciudad: def.city }),
      image: def.image ?? inRegion.find((p) => p.featured_image_url)?.featured_image_url ?? null,
      links,
    });
  }
  return out;
}
