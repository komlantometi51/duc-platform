import type { Metadata } from "next";
import { Inscription } from "@/components/public/formulaires-compte";
export const metadata: Metadata = { title: "Créer mon espace" };
export default function Page() { return <Inscription />; }
