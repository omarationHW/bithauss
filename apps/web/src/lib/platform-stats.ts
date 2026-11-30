import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { logError } from "@/lib/log";

export interface PlatformStats {
  properties: number;
  states: number;
  cities: number;
}

/** Cifras reales del inventario publicado (se recalculan cada hora). */
export const getPlatformStats = unstable_cache(
  async (): Promise<PlatformStats | null> => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return null;
    const supabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const rows: { state: string | null; city: string | null }[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase
        .from("properties")
        .select("state, city")
        .eq("status", "PUBLICADO")
        .order("id")
        .range(from, from + 999);
      if (error) {
        logError("platform stats", error);
        return null;
      }
      rows.push(...(data ?? []));
      if (!data || data.length < 1000) break;
    }
    const norm = (s: string | null) => (s ?? "").trim().toLowerCase();
    const states = new Set(rows.map((r) => norm(r.state)).filter(Boolean));
    const cities = new Set(
      rows.filter((r) => norm(r.city)).map((r) => `${norm(r.state)}|${norm(r.city)}`),
    );
    return { properties: rows.length, states: states.size, cities: cities.size };
  },
  ["platform-stats"],
  { revalidate: 3600 },
);

export function formatCount(n: number): string {
  return n.toLocaleString("es-MX");
}
