/**
 * Dominio único. El sitio responde en bithauss.com, www.bithauss.com y la
 * dirección vieja de Azure (bithauss-web.azurewebsites.net); para buscadores,
 * links compartidos y sesiones conviene que todo termine en un solo dominio.
 *
 * Se activa con la variable de entorno CANONICAL_HOST (p. ej. "bithauss.com")
 * en el App Service. Sin ella no redirige nada: así el código puede subirse
 * antes de que el dominio y su certificado SSL estén listos.
 *
 * /api/* nunca se redirige: llamadas entre servidores y verificaciones de
 * certificados no deben recibir un 308.
 */
export function canonicalRedirectUrl(
  canonicalHost: string | undefined,
  hostHeader: string | null,
  pathname: string,
  search: string,
): string | null {
  const canonical = canonicalHost?.trim().toLowerCase();
  if (!canonical || !hostHeader) return null;
  if (pathname === "/api" || pathname.startsWith("/api/")) return null;

  const host = hostHeader.trim().toLowerCase().replace(/:\d+$/, "");
  if (host === canonical) return null;

  const isAlias = host === `www.${canonical}` || host.endsWith(".azurewebsites.net");
  if (!isAlias) return null;

  return `https://${canonical}${pathname}${search}`;
}
