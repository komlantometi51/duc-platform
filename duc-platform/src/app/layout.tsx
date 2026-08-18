import type { Metadata } from "next";
import {
  Big_Shoulders_Display,
  IBM_Plex_Sans,
  IBM_Plex_Mono,
} from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { NextAuthProvider } from "@/components/Providers";

// Trio typographique DUC :
// - Big Shoulders Display : structurel, condensé — évoque l'acier de charpente. Titres uniquement.
// - IBM Plex Sans : lisible, neutre, technique — corps de texte.
// - IBM Plex Mono : chiffres de chantier (budgets, %, dates) — registre "carnet d'ingénieur".
const display = Big_Shoulders_Display({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-display",
});
const body = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-body",
});
const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "DUC — Génie Civil & Promotion Immobilière",
  description:
    "DUC accompagne vos projets de construction et vous ouvre son catalogue immobilier : suivi de chantier en temps réel, messagerie directe avec vos ingénieurs, biens à louer ou à vendre.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="fr"
      className={`${display.variable} ${body.variable} ${mono.variable}`}
    >
      <body>
        <NextAuthProvider>
          <Navbar />
          <main>{children}</main>
          <Footer />
        </NextAuthProvider>
      </body>
    </html>
  );
}
