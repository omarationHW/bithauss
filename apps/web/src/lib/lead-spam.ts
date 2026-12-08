import {
  validateEmail,
  validateMessage,
  validateName,
  validatePhone,
} from "@/lib/form-validation";

/**
 * Filtro antispam del formulario de contacto de una propiedad. Sin captcha:
 * capas baratas que tumban a casi todos los bots sin molestar a las personas.
 *
 * - Campo trampa (honeypot): oculto para personas; los bots lo llenan.
 * - Tiempo mínimo: nadie escribe nombre, correo y mensaje en menos de 3 s.
 * - Enlaces: el spam de formularios casi siempre trae varias URLs.
 *
 * Un bot detectado recibe la misma respuesta de "enviado" que una persona,
 * para que no aprenda a esquivar el filtro; simplemente no se guarda nada.
 */

export const MIN_FILL_MS = 3000;
/** Un formulario abierto más de un día tampoco es creíble (token reciclado). */
export const MAX_FILL_MS = 24 * 60 * 60 * 1000;
const MAX_LINKS = 2;

export interface LeadInput {
  propertyId: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  /** Campo trampa; una persona lo deja vacío. */
  website: string;
  /** Date.now() del navegador cuando se mostró el formulario. */
  startedAt: number;
}

export type LeadVerdict =
  | { kind: "ok"; lead: Omit<LeadInput, "website" | "startedAt"> }
  | { kind: "bot"; reason: string }
  | { kind: "invalid"; error: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function str(v: unknown): string {
  return typeof v === "string" ? v : "";
}

export function parseLeadInput(body: unknown): LeadInput | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  return {
    propertyId: str(b.propertyId).trim(),
    name: str(b.name),
    email: str(b.email),
    phone: str(b.phone),
    message: str(b.message),
    website: str(b.website),
    startedAt: typeof b.startedAt === "number" ? b.startedAt : NaN,
  };
}

export function assessLead(input: LeadInput, now: number = Date.now()): LeadVerdict {
  if (input.website.trim()) return { kind: "bot", reason: "honeypot" };

  const elapsed = now - input.startedAt;
  if (!Number.isFinite(elapsed) || elapsed < MIN_FILL_MS || elapsed > MAX_FILL_MS) {
    return { kind: "bot", reason: "timing" };
  }

  const links = (input.message.match(/https?:\/\/|www\./gi) ?? []).length;
  if (links > MAX_LINKS) return { kind: "bot", reason: "links" };

  if (!UUID_RE.test(input.propertyId)) {
    return { kind: "invalid", error: "La propiedad no es válida." };
  }
  const error =
    validateName(input.name) ??
    validateEmail(input.email) ??
    validatePhone(input.phone) ??
    validateMessage(input.message);
  if (error) return { kind: "invalid", error };

  return {
    kind: "ok",
    lead: {
      propertyId: input.propertyId,
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      phone: input.phone.trim(),
      message: input.message.trim(),
    },
  };
}
