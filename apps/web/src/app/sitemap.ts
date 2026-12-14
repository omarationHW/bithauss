import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { SITE_URL } from "@/lib/site-url";
import { logError } from "@/lib/log";

/** Se regenera cada hora: así entran solas las propiedades nuevas. */
export const revalidate = 3600;

const STATIC_ROUTES: { path: string; priority: number; changeFrequency: "daily" | "weekly" | "monthly" }[] = [
  { path: "", priority: 1, changeFrequency: "daily" },
  { path: "/propiedades", priority: 0.9, changeFrequency: "daily" },
  { path: "/como-funciona", priority: 0.7, changeFrequency: "monthly" },
  { path: "/nosotros", priority: 0.5, changeFrequency: "monthly" },
  { path: "/terminos", priority: 0.2, changeFrequency: "monthly" },
  { path: "/seguridad", priority: 0.2, changeFrequency: "monthly" },
  { path: "/privacidad", priority: 0.2, changeFrequency: "monthly" },
];

type Row = { id: string; slug: string | null; updated_at: string | null };

async function publishedProperties(): Promise<Row[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return [];
  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const rows: Row[] = [];
  // PostgREST corta en 1000 filas por petición: se pagina.
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("properties")
      .select("id, slug, updated_at")
      .eq("status", "PUBLICADO")
      .order("id")
      .range(from, from + 999);
    if (error) {
      logError("sitemap: properties", error);
      break;
    }
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return rows;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const properties = await publishedProperties();
  return [
    ...STATIC_ROUTES.map((r) => ({
      url: `${SITE_URL}${r.path}`,
      lastModified: now,
      changeFrequency: r.changeFrequency,
      priority: r.priority,
    })),
    ...properties.map((p) => ({
      // Igual que el canonical de la página: el slug cuando existe.
      url: `${SITE_URL}/propiedades/${encodeURIComponent(p.slug || p.id)}`,
      lastModified: p.updated_at ? new Date(p.updated_at) : now,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];
}
