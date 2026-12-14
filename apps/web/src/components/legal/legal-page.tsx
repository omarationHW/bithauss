import Link from "next/link";
import { LEGAL_PATH, legalContent, type LegalDoc } from "@/lib/legal-content";

const OTHERS: { doc: LegalDoc; label: string }[] = [
  { doc: "terminos", label: "Términos y Condiciones" },
  { doc: "politica", label: "Política de Seguridad" },
  { doc: "privacidad", label: "Aviso de Privacidad" },
];

/** Página de un texto legal: lectura cómoda, sin adornos. */
export function LegalPage({ doc }: { doc: LegalDoc }) {
  const content = legalContent[doc];
  return (
    <main className="bg-white px-4 pb-20 pt-[calc(var(--header-offset)+2.5rem)] sm:px-6 lg:px-8">
      <article className="mx-auto max-w-3xl">
        <p className="text-sm font-semibold text-primary">BitHauss · Legal</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          {content.title}
        </h1>

        <div className="mt-10 space-y-8">
          {content.sections.map((section) => (
            <section key={section.heading}>
              <h2 className="text-lg font-semibold text-foreground">{section.heading}</h2>
              <p className="mt-2 leading-relaxed text-foreground/80">{section.body}</p>
            </section>
          ))}
        </div>

        <nav aria-label="Otros documentos legales" className="mt-14 border-t border-border pt-6">
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {OTHERS.filter((o) => o.doc !== doc).map((o) => (
              <li key={o.doc}>
                <Link href={LEGAL_PATH[o.doc]} className="font-medium text-primary hover:underline">
                  {o.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </article>
    </main>
  );
}
