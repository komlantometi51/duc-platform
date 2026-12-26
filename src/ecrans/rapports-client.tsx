import type { Metadata } from "next";
import { RapportsRecus } from "@/components/chantier/rapports-recus";
import { Bloc, EnTetePage } from "@/components/ui/base";
import { avoir } from "@/lib/session";
export const metadata: Metadata = { title: "Rapports de chantier" };
export default async function RapportsClient() {
  await avoir("client");
  return <><EnTetePage titre="Rapports de chantier" texte="Les rapports que DUC Ingénierie vous a envoyés, avec les photos." /><Bloc><RapportsRecus /></Bloc></>;
}
