"use client";
import { enregistrer } from "@/app/espace/actions";
import { Formulaire } from "@/components/ui/formulaire";
import type { Champ, Valeurs } from "@/components/ui/types";
import type { NomRessource } from "@/lib/ressources";
/** Formulaire affiché directement dans la page (profil, paramètres). */
export function FormulaireProfil({ ressource, id, champs, valeurs }: { ressource: NomRessource; id: string | null; champs: Champ[]; valeurs: Valeurs }) {
  return <Formulaire champs={champs} valeurs={valeurs} envoyer={(d) => enregistrer(ressource, id, d)} />;
}
