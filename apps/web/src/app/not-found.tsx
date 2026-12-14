import type { Metadata } from "next";
import { MASCOT_RATIO, MASCOT_WAVE_URL } from "@/lib/brand";
import Image from "next/image";
import Link from "next/link";
import { Home, Search } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Página no encontrada",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <main className="flex min-h-[70vh] items-center justify-center bg-background px-4 pt-[var(--header-offset)] pb-16">
      <div className="mx-auto max-w-lg text-center">
        <Image
          src={MASCOT_WAVE_URL}
          alt=""
          width={140}
          height={Math.round(140 / MASCOT_RATIO)}
          className="mx-auto mb-2"
          priority
        />
        <p
          className="bg-gradient-to-r from-primary to-accent bg-clip-text text-7xl font-bold tracking-tight text-transparent sm:text-8xl"
          style={{ fontFamily: "Barlow, Inter, sans-serif" }}
          aria-hidden="true"
        >
          404
        </p>
        <h1
          className="mt-4 text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
          style={{ fontFamily: "Barlow, Inter, sans-serif" }}
        >
          No encontramos esta página
        </h1>
        <p className="mt-3 text-base text-muted-foreground">
          Es posible que la propiedad ya no esté publicada o que el enlace esté
          mal escrito. Puedes buscar entre las propiedades disponibles.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button asChild size="lg" className="w-full sm:w-auto">
            <Link href="/propiedades">
              <Search className="mr-2 h-4 w-4" aria-hidden="true" />
              Ver propiedades
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="w-full sm:w-auto">
            <Link href="/">
              <Home className="mr-2 h-4 w-4" aria-hidden="true" />
              Ir al inicio
            </Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
