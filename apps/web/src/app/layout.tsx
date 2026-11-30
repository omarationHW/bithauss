import type { Metadata } from "next";
import { Inter, Barlow } from "next/font/google";
import { Providers } from "./providers";
import { LayoutWrapper } from "@/components/layout/layout-wrapper";
import { SITE_URL } from "@/lib/site-url";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const barlow = Barlow({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
  variable: "--font-barlow",
});

const DESCRIPTION =
  "Compra, vende y renta propiedades en México con certificación BRC: documentación verificada, brokers profesionales y operaciones seguras.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "BitHauss - Bienes Raíces Certificados",
    template: "%s | BitHauss",
  },
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    locale: "es_MX",
    siteName: "BitHauss",
    title: "BitHauss - Bienes Raíces Certificados",
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: "BitHauss - Bienes Raíces Certificados",
    description: DESCRIPTION,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" data-scroll-behavior="smooth">
      <body className={`${inter.variable} ${barlow.variable} font-sans antialiased`}>
        <Providers>
          <LayoutWrapper>{children}</LayoutWrapper>
        </Providers>
      </body>
    </html>
  );
}
