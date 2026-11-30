"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { logError } from "@/lib/log";
import { MIN_PASSWORD_LENGTH, PASSWORD_TOO_SHORT } from "@/lib/auth-messages";

/**
 * Destino del enlace de recuperación: /auth/callback canjea el código por una
 * sesión y trae aquí. Sin sesión, el enlace expiró o ya se usó.
 */
export default function NuevaContrasenaPage() {
  const router = useRouter();
  const [status, setStatus] = useState<"checking" | "ready" | "expired" | "done">("checking");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    createClient()
      .auth.getUser()
      .then(({ data }) => setStatus(data.user ? "ready" : "expired"));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(PASSWORD_TOO_SHORT);
      return;
    }
    if (password !== confirm) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    setError(null);
    setSaving(true);
    const { error: updateError } = await createClient().auth.updateUser({ password });
    setSaving(false);
    if (updateError) {
      if (/different from the old|same/i.test(updateError.message)) {
        setError("La contraseña nueva debe ser distinta de la anterior.");
      } else if (/weak|short|characters/i.test(updateError.message)) {
        setError(PASSWORD_TOO_SHORT);
      } else {
        logError("password update failed", updateError);
        setError("No pudimos guardar la contraseña. Pide un enlace nuevo e inténtalo otra vez.");
      }
      return;
    }
    setStatus("done");
    setTimeout(() => router.replace("/dashboard"), 1500);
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

      {status === "checking" && (
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" aria-label="Cargando" />
      )}

      {status === "expired" && (
        <div className="space-y-4 text-center">
          <h1 className="text-xl font-bold text-foreground">El enlace expiró</h1>
          <p className="text-sm text-muted-foreground">
            Este enlace ya se usó o caducó. Pide uno nuevo para crear tu contraseña.
          </p>
          <Button asChild className="w-full">
            <Link href="/auth/recuperar">Pedir un enlace nuevo</Link>
          </Button>
        </div>
      )}

      {status === "done" && (
        <div className="space-y-3 text-center" role="status">
          <CheckCircle2 className="mx-auto h-12 w-12 text-accent" aria-hidden="true" />
          <h1 className="text-xl font-bold text-foreground">Contraseña actualizada</h1>
          <p className="text-sm text-muted-foreground">Te llevamos a tu panel…</p>
        </div>
      )}

      {status === "ready" && (
        <>
          <h1 className="text-center text-xl font-bold text-foreground">
            Crea tu contraseña nueva
          </h1>
          <p className="mt-2 text-center text-sm text-muted-foreground">
            Mínimo {MIN_PASSWORD_LENGTH} caracteres.
          </p>
          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            <div className="space-y-2">
              <Label htmlFor="password">Contraseña nueva</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={show ? "text" : "password"}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={saving}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? "password-error" : undefined}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShow((v) => !v)}
                  aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm">Confirma la contraseña</Label>
              <Input
                id="confirm"
                type={show ? "text" : "password"}
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                disabled={saving}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "password-error" : undefined}
                required
              />
            </div>
            {error && (
              <p id="password-error" className="text-sm text-destructive" role="alert">
                {error}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
              {saving ? "Guardando…" : "Guardar contraseña"}
            </Button>
          </form>
        </>
      )}
    </main>
  );
}
