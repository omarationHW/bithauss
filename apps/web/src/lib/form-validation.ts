/**
 * Validaciones de formularios públicos. Devuelven el mensaje de error, en
 * español y específico, o null si el dato es válido.
 */

export const LIMITS = {
  name: 100,
  email: 254,
  phone: 20,
  message: 2000,
} as const;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** RFC de persona moral (12) o física (13): letras, fecha AAMMDD y homoclave. */
const RFC_RE = /^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/;

export function validateEmail(raw: string): string | null {
  const v = raw.trim();
  if (!v) return "El correo es obligatorio.";
  if (v.length > LIMITS.email || !EMAIL_RE.test(v)) {
    return "Escribe un correo válido, por ejemplo nombre@dominio.com.";
  }
  return null;
}

export function validateName(raw: string): string | null {
  const v = raw.trim();
  if (!v) return "El nombre es obligatorio.";
  if (v.length < 2) return "El nombre es demasiado corto.";
  if (v.length > LIMITS.name) return `El nombre admite máximo ${LIMITS.name} caracteres.`;
  return null;
}

/** Solo los dígitos de un teléfono, sin lada internacional de México. */
export function phoneDigits(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  return digits.length === 12 && digits.startsWith("52") ? digits.slice(2) : digits;
}

/** Teléfono mexicano a 10 dígitos; se aceptan espacios, guiones y +52. */
export function validatePhone(raw: string, { required = false } = {}): string | null {
  const v = raw.trim();
  if (!v) return required ? "El teléfono es obligatorio." : null;
  if (/[^\d\s()+-]/.test(v) || phoneDigits(v).length !== 10) {
    return "El teléfono debe tener 10 dígitos, por ejemplo 55 1234 5678.";
  }
  return null;
}

export function validateRfc(raw: string, { required = false } = {}): string | null {
  const v = raw.trim().toUpperCase();
  if (!v) return required ? "El RFC es obligatorio." : null;
  if (!RFC_RE.test(v)) {
    return "El RFC no es válido: 12 caracteres para persona moral o 13 para persona física.";
  }
  return null;
}

export function validateMessage(raw: string): string | null {
  if (raw.trim().length > LIMITS.message) {
    return `El mensaje admite máximo ${LIMITS.message} caracteres.`;
  }
  return null;
}
