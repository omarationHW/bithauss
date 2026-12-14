import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Política de Seguridad",
  description: "Política de seguridad de la información de BitHauss.",
  alternates: { canonical: "/seguridad" },
};

export default function Page() {
  return <LegalPage doc="politica" />;
}
