import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { assessLead, parseLeadInput } from "@/lib/lead-spam";
import { enforceRateLimit } from "@/lib/rate-limit";
import { logError } from "@/lib/log";

export const runtime = "nodejs";

/**
 * Formulario de contacto de una propiedad. Antes el navegador insertaba el
 * lead directo en Supabase con la llave pública, así que un script podía
 * llenarle la bandeja a una inmobiliaria. Ahora todo lead entra por aquí:
 * límite por IP, filtro antispam (lib/lead-spam.ts), validación y el dueño se
 * toma de la propiedad, no del cliente. La migración 047 quita el permiso de
 * insertar desde el navegador y pone un tope por correo en la base.
 */

/** 5 envíos cada 10 min y 20 al día por IP: de sobra para una persona. */
const BURST = { limit: 5, windowMs: 10 * 60 * 1000 };
const DAILY = { limit: 20, windowMs: 24 * 60 * 60 * 1000 };
/** Mismo correo y misma propiedad: un solo lead por ventana. */
const DUPLICATE_WINDOW_MS = 10 * 60 * 1000;
const MAX_BODY_BYTES = 16 * 1024;

/** Respuesta a bots y a reenvíos: parece éxito, pero no se guardó nada. */
const SENT = { ok: true } as const;
const SAVED = { ok: true, saved: true } as const;

export async function POST(req: Request) {
  const limited =
    enforceRateLimit(req, "leads", BURST) ?? enforceRateLimit(req, "leads-day", DAILY);
  if (limited) return limited;

  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "El mensaje es demasiado largo." }, { status: 413 });
  }
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Solicitud inválida." }, { status: 400 });
  }
  const input = parseLeadInput(body);
  if (!input) return NextResponse.json({ error: "Solicitud inválida." }, { status: 400 });

  const verdict = assessLead(input);
  // Al bot se le contesta igual que a una persona y no se guarda nada.
  if (verdict.kind === "bot") return NextResponse.json(SENT);
  if (verdict.kind === "invalid") {
    return NextResponse.json({ error: verdict.error }, { status: 422 });
  }
  const { lead } = verdict;

  let supabase;
  try {
    supabase = createAdminClient();
  } catch (err) {
    logError("leads: admin client", err);
    return NextResponse.json(
      { error: "No pudimos enviar tu mensaje. Inténtalo más tarde." },
      { status: 503 },
    );
  }

  const { data: property, error: propError } = await supabase
    .from("properties")
    .select("id, owner_id, status")
    .eq("id", lead.propertyId)
    .maybeSingle();
  if (propError) {
    logError("leads: property lookup", propError);
    return NextResponse.json(
      { error: "No pudimos enviar tu mensaje. Inténtalo más tarde." },
      { status: 500 },
    );
  }
  if (!property || property.status !== "PUBLICADO") {
    return NextResponse.json(
      { error: "Esta propiedad ya no está disponible." },
      { status: 404 },
    );
  }

  // Doble clic o reenvío: ya hay un lead igual reciente, no se duplica.
  const since = new Date(Date.now() - DUPLICATE_WINDOW_MS).toISOString();
  const { count: recent } = await supabase
    .from("leads")
    .select("id", { count: "exact", head: true })
    .eq("property_id", property.id)
    .eq("email", lead.email) // ya viene en minúsculas, igual que lo guardamos
    .gte("created_at", since);
  if ((recent ?? 0) > 0) return NextResponse.json(SENT);

  const { error: insertError } = await supabase.from("leads").insert({
    property_id: property.id,
    owner_id: property.owner_id,
    name: lead.name,
    email: lead.email,
    phone: lead.phone || null,
    message: lead.message || null,
    status: "NUEVO",
    source: "ORGANICO",
  });
  if (insertError) {
    // Topes de la migración 047. El duplicado (doble clic simultáneo) se
    // trata como enviado; el tope por hora sí se le dice a la persona.
    if (insertError.code === "P0001" && /esta propiedad/i.test(insertError.message)) {
      return NextResponse.json(SENT);
    }
    if (insertError.code === "P0001" && /demasiados/i.test(insertError.message)) {
      return NextResponse.json(
        { error: "Ya enviaste varios mensajes. Espera un rato e inténtalo de nuevo." },
        { status: 429 },
      );
    }
    logError("leads: insert", insertError);
    return NextResponse.json(
      { error: "No pudimos enviar tu mensaje. Inténtalo más tarde." },
      { status: 500 },
    );
  }

  return NextResponse.json(SAVED);
}
