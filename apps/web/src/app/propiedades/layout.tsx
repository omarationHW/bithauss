import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "Propiedades en venta y renta", template: "%s | BitHauss" },
  description:
    "Casas, departamentos, oficinas y terrenos en venta y renta en CDMX, Estado de México, Tulum, Playa del Carmen y Los Cabos. Filtra por zona, precio y certificación BRC.",
  alternates: { canonical: "/propiedades" },
};

export default function PropiedadesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
