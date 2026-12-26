"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "@/components/ui/lien";
import { useAvis } from "@/components/ui/avis";
import { enAttente, envoyer, type Brouillon } from "@/lib/hors-ligne";
/** Présent sur toutes les pages de l'équipe : envoie les rapports restés sur le téléphone dès que le réseau revient. */
export function EnvoiEnAttente({ moi }: { moi: string }) {
  const [reste, setReste] = useState<Brouillon[]>([]), avis = useAvis(), routeur = useRouter();
  useEffect(() => {
    let actif = true, travail = false;
    const essayer = async () => {
      if (travail) return;
      travail = true;
      for (const b of await enAttente(moi)) {
        const r = await envoyer(b.cle);
        if (r.etat === "envoye") { avis(`Rapport du soir envoyé : ${b.nom}.`); routeur.refresh(); }
        if (r.etat === "refuse") avis(`${b.nom} : ${r.message}`, true);
      }
      travail = false;
      if (actif) setReste(await enAttente(moi));
    };
    void essayer();
    const minuterie = setInterval(() => void essayer(), 30_000), signal = () => void essayer();
    addEventListener("online", signal); addEventListener("duc-rapport", signal);
    return () => { actif = false; clearInterval(minuterie); removeEventListener("online", signal); removeEventListener("duc-rapport", signal); };
  }, [moi, avis, routeur]);
  if (!reste.length) return null;
  return <p role="status" className="fixed inset-x-0 bottom-0 z-[900] border-t-4 border-or bg-nuit px-4 py-3 text-white">{reste.map((b) => <span key={b.cle} className="block">Rapport en attente de réseau : <Link className="underline underline-offset-4" href={`/espace/rapport-du-soir/${b.chantier}?jour=${b.jour}`}>{b.nom}</Link>. Il partira tout seul.</span>)}</p>;
}
