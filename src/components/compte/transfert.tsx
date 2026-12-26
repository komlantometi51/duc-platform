"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { accepterTransfert } from "@/actions/comptes";
import { Alerte } from "@/components/public/formulaires-compte";
import { Bouton, LienBouton } from "@/components/ui/base";
export function AccepterTransfert() {
  const [erreur, setErreur] = useState<string | null>(null), [enCours, demarrer] = useTransition(), routeur = useRouter();
  const accepter = () => demarrer(async () => {
    const r = await accepterTransfert().catch(() => ({ ok: false, message: "La connexion a été coupée. Réessayez." }));
    if (r.ok) { routeur.replace("/admin"); routeur.refresh(); } else setErreur(r.message);
  });
  return <div className="mt-6 space-y-4">{erreur && <Alerte>{erreur}</Alerte>}<div className="flex flex-wrap gap-3"><Bouton disabled={enCours} onClick={accepter}>{enCours ? "Transfert en cours" : "Devenir administrateur"}</Bouton><LienBouton variante="secondaire" href="/client">Plus tard</LienBouton></div></div>;
}
