import type { Metadata } from "next";
import { Accueil } from "@/components/public/accueil";

export const metadata: Metadata = { alternates: { canonical: "/" } };
export default function Page() { return <Accueil />; }
