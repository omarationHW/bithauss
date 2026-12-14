import { SITE_URL } from "@/lib/site-url";
import { LEGACY_HOST } from "@/lib/canonical-host";

/**
 * Origen público de una petición, para redirigir dentro del mismo sitio.
 *
 * En Azure, el servidor standalone de Next ve `request.url` con su nombre
 * interno (p. ej. https://95b197713ca8:8080): redirigir con ese origen manda
 * al usuario a una dirección que no existe. El host real llega en la cabecera
 * Host (o x-forwarded-host). Solo se aceptan hosts conocidos — si no, alguien
 * podría mandar un Host falso y convertir la redirección en una abierta.
 */
const PUBLIC_HOSTS = new Set([
  new URL(SITE_URL).host,
  `www.${new URL(SITE_URL).host}`,
  LEGACY_HOST,
]);

export function publicOrigin(headers: Headers): string {
  const raw = headers.get("x-forwarded-host") ?? headers.get("host") ?? "";
  const host = raw.split(",")[0]!.trim().toLowerCase();
  if (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) return `http://${host}`;
  if (PUBLIC_HOSTS.has(host)) return `https://${host}`;
  return SITE_URL;
}
