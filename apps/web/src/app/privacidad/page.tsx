import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Aviso de Privacidad",
  description: "Aviso de privacidad integral de BitHauss conforme a la LFPDPPP.",
  alternates: { canonical: "/privacidad" },
};

export default function Page() {
  return <LegalPage doc="privacidad" />;
}
