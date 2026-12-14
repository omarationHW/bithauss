import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Términos y Condiciones",
  description: "Términos y condiciones de uso de la plataforma BitHauss.",
  alternates: { canonical: "/terminos" },
};

export default function Page() {
  return <LegalPage doc="terminos" />;
}
