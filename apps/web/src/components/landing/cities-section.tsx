"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { logError } from "@/lib/log";
import { cleanPhotoSrc } from "@/lib/clean-photo";
import { summarizeRegions, type RegionProperty, type RegionSummary } from "./home-regions";

const BLUR =
  "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTAwIiBoZWlnaHQ9IjEwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzNnLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjEwMCIgaGVpZ2h0PSIxMDAiIGZpbGw9IiMyMDIwMjAiLz48L3N2Zz4=";

export function CitiesSection() {
  const [regions, setRegions] = useState<RegionSummary[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    createClient()
      .from("properties")
      .select("state, city, neighborhood, featured_image_url")
      .eq("status", "PUBLICADO")
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) logError("Error fetching home regions:", error);
        setRegions(summarizeRegions((data ?? []) as RegionProperty[]));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Sin inventario en ninguna zona, la sección no promete nada.
  if (regions && regions.length === 0) return null;

  return (
    <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 bg-secondary/30">
      <div className="mx-auto max-w-6xl">
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground mb-10">
          Compra tu casa hoy mismo
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {regions === null
            ? Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="aspect-[16/9] rounded-xl bg-muted animate-pulse" />
              ))
            : regions.map((r) => (
                <div key={r.def.key}>
                  <Link href={r.href} className="relative block aspect-[16/9] rounded-xl overflow-hidden group bg-muted">
                    {r.image && (
                      <Image
                        src={cleanPhotoSrc(r.image, 960) ?? r.image}
                        alt={r.def.name}
                        fill
                        placeholder="blur"
                        blurDataURL={BLUR}
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                    <div className="absolute bottom-0 inset-x-0 p-4 flex items-end justify-between gap-3">
                      <h3 className="text-white font-bold text-lg">{r.def.name}</h3>
                      <span className="text-white/90 text-sm font-medium whitespace-nowrap">
                        {r.count} {r.count === 1 ? "propiedad" : "propiedades"}
                      </span>
                    </div>
                  </Link>

                  {r.links.length > 0 && (
                    <div className="mt-3 space-y-1.5">
                      {r.links.map((l) => (
                        <Link
                          key={l.label}
                          href={l.href}
                          className="flex justify-between gap-3 text-sm text-muted-foreground hover:text-foreground transition-colors"
                        >
                          <span>{l.label}</span>
                          <span className="tabular-nums">{l.count}</span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ))}
        </div>

        <div className="text-center mt-12">
          <Button
            asChild
            variant="outline"
            size="lg"
            className="group border-border/60 px-8 gap-2 hover:border-transparent hover:bg-gradient-to-r hover:from-primary hover:to-accent hover:text-white transition-all duration-300"
          >
            <Link href="/propiedades">
              Ver todas las propiedades
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
