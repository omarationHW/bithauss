"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { logError } from "@/lib/log";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Pide el enlace para crear una contraseña nueva. La respuesta es la misma
 * exista o no la cuenta: de lo contrario la pantalla revelaría qué correos
 * están registrados.
 */
export default function RecuperarPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const clean = email.trim().toLowerCase();
    if (!EMAIL_RE.test(clean)) {
      setError("Escribe un correo electrónico válido, por ejemplo nombre@dominio.com.");
      return;
    }
    setError(null);
    setLoading(true);
    const { error: resetError } = await createClient().auth.resetPasswordForEmail(clean, {
      redirectTo: `${window.location.origin}/auth/callback?next=/auth/nueva-contrasena`,
    });
    setLoading(false);
    if (resetError) {
      // Demasiados intentos es lo único que vale la pena distinguir.
      if (/rate|too many|seconds/i.test(resetError.message)) {
        setError("Ya pediste un enlace hace poco. Espera un minuto e inténtalo de nuevo.");
        return;
      }
      logError("password recovery request failed", resetError);
    }
    setSent(true);
  }

  return (
    <main className="flex w-full max-w-md flex-col px-8 py-10">
      <div className="mb-8 flex justify-center">
        <Image
          src="https://bithauss-images-fpdpe5auefacdweh.z03.azurefd.net/images/Logo-BitHauss.png"
          alt="BitHauss"
          width={180}
          height={50}
        />
      </div>

      {sent ? (
        <div className="space-y-4 text-center" role="status">
          <MailCheck className="mx-auto h-12 w-12 text-accent" aria-hidden="true" />
          <h1 className="text-xl font-bold text-foreground">Revisa tu correo</h1>
          <p className="text-sm text-muted-foreground">
            Si <strong className="text-foreground">{email.trim()}</strong> tiene una
            cuenta en BitHauss, te enviamos un enlace para crear una contraseña nueva.
            Puede tardar unos minutos; revisa también la carpeta de spam.
          </p>
          <Button asChild variant="outline" className="w-full">
            <Link href="/auth/login">Volver a iniciar sesión</Link>
          </Button>
        </div>
      ) : (
        <>
          <h1 className="text-center text-xl font-bold text-foreground">
            ¿Olvidaste tu contraseña?
          </h1>
          <p className="mt-2 text-center text-sm text-muted-foreground">
            Escribe el correo de tu cuenta y te enviaremos un enlace para crear una
            nueva.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            <div className="space-y-2">
              <Label htmlFor="email">Correo electrónico</Label>
              <Input
                id="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="nombre@dominio.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "email-error" : undefined}
                required
              />
              {error && (
                <p id="email-error" className="text-sm text-destructive">
                  {error}
                </p>
              )}
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
              {loading ? "Enviando…" : "Enviar enlace"}
            </Button>
          </form>

          <Link
            href="/auth/login"
            className="mt-6 inline-flex items-center justify-center gap-1.5 text-sm text-primary hover:underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Volver a iniciar sesión
          </Link>
        </>
      )}
    </main>
  );
}
