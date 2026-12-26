"use client";
import { useState, useTransition } from "react";
import { demanderCorrection, envoyerAuClient, publierVisiteChantier, retirerAuClient, validerRapport } from "@/actions/chantier";
import type { Resultat } from "@/app/espace/actions";
import { useAvis } from "@/components/ui/avis";
import { Bouton } from "@/components/ui/base";
import { Dialogue } from "@/components/ui/dialogue";
import { Formulaire } from "@/components/ui/formulaire";

const coupure = (): Resultat => ({ ok: false, message: "La connexion a été coupée. Réessayez." });
function useAction() {
  const [enCours, demarrer] = useTransition(), avis = useAvis();
  return { enCours, faire: (a: () => Promise<Resultat>, apres?: () => void) => demarrer(async () => { const r = await a().catch(coupure); avis(r.message, !r.ok); if (r.ok) apres?.(); }) };
}
export function BoutonPublierVisite({ id, envoye }: { id: string; envoye: boolean }) {
  const { enCours, faire } = useAction();
  return <Bouton petit variante={envoye ? "discret" : "principal"} disabled={enCours} onClick={() => faire(() => publierVisiteChantier(id, !envoye))}>{envoye ? "Retirer au client" : "Envoyer au client"}</Bouton>;
}
type Envoye = { travaux: string; points: string | null; effectif: number | null; materiaux: unknown[]; photos: string[] } | null;
export function Relecture({ id, statut, client, travaux, points, photos, envoye }: { id: string; statut: "A_RELIRE" | "A_CORRIGER" | "VALIDE" | "ENVOYE"; client: string | null; travaux: string; points: string; photos: { chemin: string; url: string }[]; envoye: Envoye }) {
  const { enCours, faire } = useAction(), [ouvert, setOuvert] = useState<"correction" | "envoi" | null>(null), [erreur, setErreur] = useState<string | null>(null), fermer = () => setOuvert(null);
  return <>
    {(statut === "A_RELIRE" || statut === "A_CORRIGER") && <Bouton disabled={enCours} onClick={() => faire(() => validerRapport(id))}>Valider le rapport</Bouton>}
    {(statut === "VALIDE" || statut === "ENVOYE") && client && <Bouton disabled={enCours} onClick={() => { setErreur(null); setOuvert("envoi"); }}>{envoye ? "Modifier l'envoi" : "Envoyer au client"}</Bouton>}
    {statut !== "ENVOYE" && <Bouton variante="secondaire" onClick={() => setOuvert("correction")}>Demander une correction</Bouton>}
    {envoye && <Bouton variante="discret" disabled={enCours} onClick={() => faire(() => retirerAuClient(id))}>Retirer au client</Bouton>}
    {ouvert === "correction" && <Dialogue titre="Demander une correction" fermer={fermer} etroit><Formulaire champs={[{ nom: "motif", label: "Qu'est-ce qu'il faut corriger ?", type: "zone", requis: true, max: 1000 }]} bouton="Envoyer la demande" envoyer={(d) => demanderCorrection(id, d)} apres={fermer} /></Dialogue>}
    {ouvert === "envoi" && <Dialogue titre="Envoyer au client" fermer={fermer}>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); const d = new FormData(e.currentTarget); faire(async () => { const r = await envoyerAuClient(id, d); if (!r.ok) setErreur(r.message); return r; }, fermer); }}>
        <p>{client} recevra seulement ce qui est ci-dessous. La note interne, les pannes et les salaires ne partent jamais.</p>
        <label className="block font-medium">Travaux réalisés<textarea name="travaux" required rows={5} maxLength={5000} defaultValue={envoye?.travaux ?? travaux} className="champ mt-1 font-normal" /></label>
        <label className="block font-medium">Points à signaler <span className="font-normal text-ardoise-fonce">(facultatif)</span><textarea name="points" rows={2} maxLength={2000} defaultValue={envoye ? (envoye.points ?? "") : ""} className="champ mt-1 font-normal" /></label>
        {points && !envoye && <p className="text-ardoise-fonce">Problème noté par le responsable, à reprendre seulement si le client doit le savoir : « {points} »</p>}
        <div className="flex flex-wrap gap-x-6"><label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="effectif" defaultChecked={!envoye || envoye.effectif !== null} className="size-5 accent-nuit" />Nombre de personnes présentes</label><label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="materiaux" defaultChecked={!!envoye?.materiaux.length} className="size-5 accent-nuit" />Matériaux</label></div>
        {photos.length > 0 && <fieldset><legend className="mb-2 font-medium">Photos à joindre</legend><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{photos.map((p, i) => <label key={p.chemin} className="cursor-pointer">
          {/* eslint-disable-next-line @next/next/no-img-element -- lien signé temporaire */}
          <img src={p.url} alt={`Photo ${i + 1}`} className="aspect-[4/3] w-full object-cover" /><span className="mt-1 flex min-h-9 items-center gap-2"><input type="checkbox" name="photos" value={p.chemin} defaultChecked={!envoye || envoye.photos.includes(p.chemin)} className="size-5 accent-nuit" />Photo {i + 1}</span></label>)}</div></fieldset>}
        {erreur && <p role="alert" className="border-l-4 border-danger bg-[#f7dfdb] px-4 py-3">{erreur}</p>}
        <Bouton type="submit" disabled={enCours}>{enCours ? "Envoi en cours" : "Envoyer au client"}</Bouton>
      </form></Dialogue>}
  </>;
}
