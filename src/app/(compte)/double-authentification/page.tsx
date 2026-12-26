import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DoubleAuthentification } from "@/components/compte/double-authentification";
import { cheminInterne } from "@/lib/format";
import { sessionActuelle } from "@/lib/session";
export const metadata: Metadata = { title: "Double authentification", robots: { index: false, follow: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ suite?: string; ajouter?: string }> }) {
  const session = await sessionActuelle(), { suite, ajouter } = await searchParams;
  if (!session?.profil) redirect("/connexion");
  return <DoubleAuthentification suite={cheminInterne(suite)} ajouter={ajouter === "1" && session.double} obligatoire={session.profil.role === "ADMIN"} />;
}
