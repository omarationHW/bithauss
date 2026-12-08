import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { SHORT_CODE_RE, shortCodeRange } from "@/lib/short-link";
import { resolveBaseUrl } from "@/lib/property-share-metadata";
import { logError } from "@/lib/log";

/**
 * Link corto de una propiedad (/p/9b218809) → su página completa. WhatsApp e
 * iMessage siguen la redirección y toman la vista previa (foto, título,
 * precio) de la página de destino.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const base = resolveBaseUrl(req.headers);
  const code = (await params).code.toLowerCase();
  const fallback = NextResponse.redirect(`${base}/propiedades`, 307);
  if (!SHORT_CODE_RE.test(code)) return fallback;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return fallback;
  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const [lo, hi] = shortCodeRange(code);
  const { data, error } = await supabase
    .from("properties")
    .select("id, slug")
    .eq("status", "PUBLICADO")
    .gte("id", lo)
    .lte("id", hi)
    .order("id")
    .limit(1)
    .maybeSingle();
  if (error) logError("short link lookup", error);
  if (!data) return fallback;

  const target = new URL(`${base}/propiedades/${encodeURIComponent(data.slug || data.id)}`);
  // Conserva utm_* y demás parámetros con los que se haya compartido.
  req.nextUrl.searchParams.forEach((v, k) => target.searchParams.set(k, v));
  // 307: si la propiedad cambia de slug o se despublica, el link no queda
  // "memorizado" en navegadores ni en cachés.
  return NextResponse.redirect(target, 307);
}
