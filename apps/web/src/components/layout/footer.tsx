import Link from "next/link";
import Image from "next/image";
import { Mail, Phone, MapPin } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { FooterLegal } from "./footer-legal";

const plataformaLinks = [
  { label: "Propiedades", href: "/propiedades" },
  { label: "Certificado BRC", href: "/como-funciona" },
  { label: "Planes y Precios", href: "/#membresias" },
  { label: "Como Funciona", href: "/como-funciona" },
  { label: "Nosotros", href: "/nosotros" },
];


export function Footer() {
  return (
    <footer className="bg-foreground text-background">
      <div className="mx-auto max-w-7xl px-4 pt-36 pb-12 sm:px-6 lg:px-8 lg:pt-40 lg:pb-16">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {/* Company info */}
          <div className="space-y-4">
            <Link href="/" className="inline-flex items-center">
              {/* Versión de 2634x768: la de "Texto-Blanco" mide 311x66 y a
                  48 px de alto en pantallas retina se veía pixelada. */}
              <Image
                src="https://bithauss-images-fpdpe5auefacdweh.z03.azurefd.net/images/Logo-BitHauss-blanco.png"
                alt="BitHauss"
                width={2634}
                height={768}
                className="h-12 w-auto"
              />
            </Link>
            <p className="text-sm leading-relaxed text-background">
              La primera plataforma en digitalizar todo el procedimiento de
              compraventa de inmuebles. Creadores del concepto BRC (Bienes
              Raíces Certificados) para eliminar fraudes inmobiliarios.
            </p>
          </div>

          {/* Plataforma */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider">
              Plataforma
            </h3>
            <ul className="space-y-2.5">
              {plataformaLinks.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="text-sm text-background transition-colors hover:text-background"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Legal */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider">
              Legal
            </h3>
            <FooterLegal />
          </div>

          {/* Contacto */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider">
              Contacto
            </h3>
            <ul className="space-y-3">
              <li className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-background" />
                <span className="text-sm text-background">
                  contacto@bithauss.com
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-background" />
                <a
                  href="tel:+525544420222"
                  className="text-sm text-background transition-colors hover:text-white"
                >
                  +52 55 4442 0222
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-background" />
                <span className="text-sm text-background">
                  Ciudad de México, México
                </span>
              </li>
            </ul>
          </div>
        </div>

        <Separator className="my-8 bg-background/10" />

        {/* Bottom bar */}
        <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
          <p className="text-xs text-background">
            &copy; 2026 BitHauss by Protocolo Digital Real State. Todos los derechos reservados.
          </p>
        </div>
      </div>
    </footer>
  );
}
