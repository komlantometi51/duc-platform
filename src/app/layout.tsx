import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { connection } from "next/server";
import { FournisseurAvis } from "@/components/ui/avis";
import { ServiceHorsLigne } from "@/components/service-hors-ligne";
import { SITE_URL } from "@/lib/config";
import "./globals.css";

const archivo = localFont({ src: "../assets/polices/Archivo-variable.woff2", variable: "--police-archivo", weight: "100 900", display: "swap", declarations: [{ prop: "font-stretch", value: "62% 125%" }] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "DUC Ingénierie : génie civil, bureau d'études et immobilier à Lomé", template: "%s | DUC Ingénierie" },
  description: "Construction, études techniques, vente, location et gestion de biens à Lomé. Suivez votre chantier, vos documents et vos paiements en ligne.",
  applicationName: "DUC Ingénierie",
  openGraph: { type: "website", locale: "fr_TG", siteName: "DUC Ingénierie" },
  twitter: { card: "summary_large_image" },
  appleWebApp: { capable: true, title: "DUC", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};
export const viewport: Viewport = { themeColor: "#0F172A", width: "device-width", initialScale: 1 };

export default async function Racine({ children }: { children: React.ReactNode }) {
  // Rendu à chaque visite : la clé de sécurité des scripts (nonce) change à chaque page.
  await connection();
  return (
    <html lang="fr" data-scroll-behavior="smooth" className={archivo.variable}>
      <body>
        <a href="#contenu" className="sr-only z-[2000] bg-or px-4 py-3 font-semibold text-nuit focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Aller au contenu</a>
        <FournisseurAvis>{children}</FournisseurAvis>
        <ServiceHorsLigne />
      </body>
    </html>
  );
}
