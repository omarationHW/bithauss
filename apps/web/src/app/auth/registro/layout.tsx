import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Crear cuenta",
  description: "Regístrate en BitHauss y publica tus propiedades con CRM inmobiliario y certificación BRC.",
};

export default function RegistroLayout({ children }: { children: React.ReactNode }) {
  return children;
}
