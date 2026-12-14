import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(
          cookiesToSet: {
            name: string;
            value: string;
            options: CookieOptions;
          }[],
        ) {
          // "Recordarme" apagado (bh_remember=false): las cookies de sesión
          // se escriben sin Max-Age/Expires y se borran al cerrar el
          // navegador. Aquí pasan el login con Google y los links de correo
          // (auth/callback), que no usan el cliente del navegador.
          const persist = cookieStore.get("bh_remember")?.value !== "false";
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(
                name,
                value,
                persist ? options : { ...options, maxAge: undefined, expires: undefined },
              ),
            );
          } catch {
            // The `setAll` method was called from a Server Component.
            // This can be ignored if you have middleware refreshing
            // user sessions.
          }
        },
      },
    },
  );
}
