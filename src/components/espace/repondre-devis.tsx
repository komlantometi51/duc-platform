"use client";
import { useState } from "react";
import { repondreDevis } from "@/app/espace/actions";
import { Bouton } from "@/components/ui/base";
import { Dialogue } from "@/components/ui/dialogue";
import { Formulaire } from "@/components/ui/formulaire";
export function RepondreDevis({ id, nom, montant }: { id: string; nom: string; montant: string }) {
  const [reponse, setReponse] = useState<"ACCEPTE" | "REFUSE" | null>(null), oui = reponse === "ACCEPTE";
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-l-4 border-or bg-white p-5"><p className="text-lg">Ce devis attend votre réponse : <strong>{montant}</strong>.</p><div className="flex flex-wrap gap-2"><Bouton onClick={() => setReponse("ACCEPTE")}>Accepter le devis</Bouton><Bouton variante="secondaire" onClick={() => setReponse("REFUSE")}>Refuser</Bouton></div>
      {reponse && <Dialogue etroit titre={oui ? `Accepter ${nom}` : `Refuser ${nom}`} fermer={() => setReponse(null)}><p className="mb-4">{oui ? `Vous donnez votre accord pour ${montant}.` : "Dites-nous ce qui ne convient pas : l'équipe pourra vous faire une autre proposition."} Cette réponse est définitive.</p>
        <Formulaire danger={!oui} bouton={oui ? "Accepter le devis" : "Refuser le devis"} champs={[{ nom: "commentaire", label: "Commentaire", type: "zone", max: 1000, lignes: 3 }]} envoyer={(d) => { d.set("reponse", reponse); return repondreDevis(id, d); }} apres={() => setReponse(null)} /></Dialogue>}</div>
  );
}
