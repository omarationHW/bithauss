/**
 * Preventas: BitHauss no certifica inmuebles que aún no existen o no están
 * escriturados. Se detectan por cómo se anuncian ("PREVENTA", "pre-venta",
 * "pre venta"). La misma regla vive en la base (migración 046), que es la
 * que impide de verdad enviar la solicitud; ésta solo avisa a tiempo.
 */
const WORD = "pre[\\s_\u2013-]?ventas?";
const PRESALE_RE = new RegExp(`\\b${WORD}\\b|\\bpresale\\b`, "i");
/** "no es preventa", "sin preventa", "ni preventa" dicen lo contrario. */
const NEGATED_RE = new RegExp(
  `\\b(?:no\\s+(?:es|son|está|esta|hay)\\s+(?:(?:una?|de|en)\\s+)?|sin\\s+|ni\\s+)${WORD}\\b`,
  "gi",
);

export function isPresale(
  property: { title?: string | null; description?: string | null } | null | undefined,
): boolean {
  if (!property) return false;
  const text = `${property.title ?? ""}\n${property.description ?? ""}`;
  return PRESALE_RE.test(text.replace(NEGATED_RE, " "));
}
