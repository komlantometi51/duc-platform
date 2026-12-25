"use client";
import { useState } from "react";
import { enregistrer } from "@/app/espace/actions";
import { LienBouton } from "@/components/ui/base";
import { Formulaire } from "@/components/ui/formulaire";

export function DemandeBien({ id, titre, connecte }: { id: string; titre: string; connecte: boolean }) {
  const [envoye, setEnvoye] = useState(false);
  if (!connecte) return <><h2 className="text-xl">Ce bien vous intéresse ?</h2><p className="mt-2 mb-4 text-ardoise-fonce">Connectez-vous pour envoyer une demande à l&apos;agence et suivre la réponse.</p><LienBouton href={`/connexion?suite=/immobilier/${id}`}>Se connecter</LienBouton></>;
  if (envoye) return <p role="status" className="border-l-4 border-succes pl-4">Votre demande est envoyée. L&apos;agence vous répondra dans votre espace ou par téléphone.</p>;
  return <><h2 className="mb-3 text-xl">Demander une visite</h2><Formulaire bouton="Envoyer ma demande" champs={[{ nom: "message", label: "Votre message", type: "zone", requis: true, max: 2000, defaut: `Bonjour, je souhaite visiter le bien « ${titre} ».` }]}
    envoyer={(d) => { d.set("bien_id", id); return enregistrer("demandes_immo", null, d); }} apres={() => setEnvoye(true)} /></>;
}
