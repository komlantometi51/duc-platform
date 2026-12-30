import type { Metadata } from "next";
import { Accueil } from "@/components/public/accueil";

// Essai d'accueil en 3D : hors du menu, du plan du site et des moteurs de recherche.
export const metadata: Metadata = { title: "Essai d'accueil en 3D", robots: { index: false, follow: false } };
export default function Page() { return <Accueil essai />; }
