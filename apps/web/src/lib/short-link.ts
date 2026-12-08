/**
 * Link corto para compartir una propiedad: /p/<8 hex> en lugar de
 * /propiedades/<slug-largo>. El código son los primeros 8 caracteres del UUID
 * de la propiedad, así que no hace falta guardar nada nuevo: /p/[code] busca
 * el UUID que empieza así y redirige a la página completa.
 *
 * 8 hex = 4,294,967,296 combinaciones; con miles de propiedades la
 * probabilidad de que dos compartan prefijo es despreciable, y si pasa se
 * elige una publicada de forma estable (orden por id).
 */

export const SHORT_CODE_RE = /^[0-9a-f]{8}$/;

export function shortCode(propertyId: string): string {
  return propertyId.replace(/-/g, "").slice(0, 8).toLowerCase();
}

export function shortPath(propertyId: string): string {
  return `/p/${shortCode(propertyId)}`;
}

/** Rango de UUIDs que empiezan con el código (para buscar con gte/lte). */
export function shortCodeRange(code: string): [string, string] {
  return [
    `${code}-0000-0000-0000-000000000000`,
    `${code}-ffff-ffff-ffff-ffffffffffff`,
  ];
}
