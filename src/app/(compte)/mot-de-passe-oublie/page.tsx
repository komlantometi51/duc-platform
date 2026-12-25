import type { Metadata } from "next";
import { MotDePasseOublie } from "@/components/public/formulaires-compte";
export const metadata: Metadata = { title: "Mot de passe oublié" };
export default function Page() { return <MotDePasseOublie />; }
