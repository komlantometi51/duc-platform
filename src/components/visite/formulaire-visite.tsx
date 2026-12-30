"use client";
import { useState } from "react";
import { LienBouton } from "@/components/ui/base";
import { Formulaire } from "@/components/ui/formulaire";
import { traduire } from "@/lib/erreurs";
import { RESSOURCES, erreursParChamp } from "@/lib/ressources";
import { supabaseNavigateur } from "@/lib/supabase/navigateur";

export type But = "construction" | "location";
type Demande = "devis" | "visite" | "message";
const DEMANDES: Record<Demande, { onglet: string; bouton: string; sujet: string; message: string; aide: string }> = {
  devis: { onglet: "Demander un devis", bouton: "Demander un devis", sujet: "Demande de devis pour une maison", message: "Bonjour, je souhaite construire une maison proche de ce modèle. Terrain situé à : ", aide: "Vos finitions et la place des meubles sont jointes à la demande." },
  visite: { onglet: "Demander une visite réelle", bouton: "Demander une visite réelle", sujet: "Demande de visite réelle", message: "Bonjour, je cherche un logement proche de ce modèle et je souhaite en visiter un. Quartier souhaité : ", aide: "Cette maison est un modèle. L'agence vous proposera un bien réel qui s'en rapproche." },
  message: { onglet: "Envoyer un message", bouton: "Envoyer le message", sujet: "Question sur la visite virtuelle", message: "", aide: "Posez votre question, nous vous répondons." },
};
export function FormulaireVisite({ but, choix }: { but: But; choix: string | null }) {
  const liste: Demande[] = but === "location" ? ["visite", "message"] : ["devis", "message"], [c, setC] = useState<Demande>(liste[0]), [envoye, setEnvoye] = useState<Demande | null>(null), d = DEMANDES[c];
  return (
    <section id="demande" className="scroll-mt-24 self-start border-t-4 border-or bg-white p-5 sm:p-7">
      <h2 className="text-2xl">{but === "location" ? "Ce logement vous plaît ?" : choix ? "Construire cette maison" : "Parlez-nous de votre projet"}</h2>
      <div role="group" aria-label="Type de demande" className="mt-4 flex flex-wrap gap-2">{liste.map((k) => <button key={k} type="button" aria-pressed={k === c} onClick={() => { setC(k); setEnvoye(null); }} className={`min-h-11 rounded-champ border px-4 font-semibold ${k === c ? "border-nuit bg-nuit text-white" : "border-ardoise hover:bg-ivoire/50"}`}>{DEMANDES[k].onglet}</button>)}</div>
      <p className="mt-4 mb-5 text-ardoise-fonce">{choix || c !== "devis" ? (choix ? d.aide : d.aide.replace("Cette maison", "Cet appartement")) : "Décrivez votre projet en quelques mots : maison, immeuble ou rénovation."}</p>
      {envoye ? <p role="status" className="border-l-4 border-succes pl-4 text-lg">Votre demande est arrivée{envoye === "devis" && choix ? " avec vos choix" : ""}. Nous vous répondrons à l&apos;adresse indiquée.</p> : <Formulaire key={c} bouton={d.bouton} apres={() => setEnvoye(c)}
        champs={[{ nom: "nom", label: "Nom et prénom", type: "texte", requis: true, max: 120, auto: "name" }, { nom: "telephone", label: "Téléphone", type: "tel", auto: "tel" }, { nom: "email", label: "E-mail", type: "email", requis: true, auto: "email", large: true }, { nom: "message", label: "Message", type: "zone", requis: true, max: 4000, lignes: 5, defaut: !choix && c === "devis" ? "Bonjour, je souhaite faire construire. Terrain situé à : " : d.message }]}
        envoyer={async (f) => {
          const v = RESSOURCES.contact.safeParse({ ...Object.fromEntries(f), sujet: !choix && c === "devis" ? "Demande de devis" : d.sujet }); if (!v.success) return { ok: false, message: "Corrigez les champs signalés.", erreurs: erreursParChamp(v.error) };
          const { error } = await supabaseNavigateur().from("contacts").insert({ ...v.data, choix_maison: c === "message" ? null : choix }); return error ? { ok: false, message: traduire(error) } : { ok: true, message: "Demande envoyée." };
        }} />}
      {but === "location" && <p className="mt-6 border-t border-trait pt-4">Vous pouvez aussi <LienBouton href="/immobilier" variante="discret" petit className="px-1!">voir les biens disponibles</LienBouton></p>}
    </section>
  );
}
