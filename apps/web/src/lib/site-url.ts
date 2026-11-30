/** Origen público del sitio (sin "/" final), para sitemap, robots y metadatos. */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://bithauss-web.azurewebsites.net"
).replace(/\/+$/, "");
