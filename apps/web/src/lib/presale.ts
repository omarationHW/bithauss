/**
 * Preventas: BitHauss no certifica inmuebles que aún no existen o no están
 * escriturados. Se detectan por cómo se anuncian ("PREVENTA", "pre-venta",
 * "pre venta"). La misma regla vive en la base (migración 046), que es la
 * que impide de verdad enviar la solicitud; ésta solo avisa a tiempo.
 */
const PRESALE_RE = /\bpre[\s-]?ventas?\b|\bpresale\b/i;

export function isPresale(
  property: { title?: string | null; description?: string | null } | null | undefined,
): boolean {
  if (!property) return false;
  return PRESALE_RE.test(`${property.title ?? ""}\n${property.description ?? ""}`);
}
