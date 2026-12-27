"use client";
import { useState, useSyncExternalStore } from "react";
import { enregistrer } from "@/app/espace/actions";
import { LienBouton } from "@/components/ui/base";
import { Formulaire } from "@/components/ui/formulaire";

const jamais = () => () => {};
/** La page est la même pour tout le monde : c'est le navigateur qui sait si une session est ouverte. Le serveur la vérifie à l'envoi. */
const sessionOuverte = () => /(?:^|; )sb-[^=]*-auth-token/.test(document.cookie);
export function DemandeBien({ id, titre }: { id: string; titre: string }) {
  const connecte = useSyncExternalStore(jamais, sessionOuverte, () => false);
  const [envoye, setEnvoye] = useState(false), [visite, setVisite] = useState(true);
  if (!connecte) return <><h2 className="text-xl">Ce bien vous intéresse ?</h2><p className="mt-2 mb-4 text-ardoise-fonce">Connectez-vous pour envoyer une demande à l&apos;agence et suivre la réponse.</p><div className="flex flex-wrap gap-2"><LienBouton href={`/connexion?suite=/immobilier/${id}`}>Se connecter</LienBouton><LienBouton variante="secondaire" href={`/contact?sujet=${encodeURIComponent(titre)}`}>Envoyer un message</LienBouton></div></>;
  if (envoye) return <p role="status" className="border-l-4 border-succes pl-4">Votre demande est envoyée. L&apos;agence vous répondra dans votre espace ou par téléphone.</p>;
  return <><h2 className="mb-3 text-xl">{visite ? "Demander une visite réelle" : "Envoyer un message"}</h2>
    <div role="group" aria-label="Type de demande" className="mb-4 flex flex-wrap gap-2">{([[true, "Visite réelle"], [false, "Message"]] as const).map(([v, l]) => <button key={l} type="button" aria-pressed={visite === v} onClick={() => setVisite(v)} className={`min-h-11 rounded-champ border px-4 font-semibold ${visite === v ? "border-nuit bg-nuit text-white" : "border-ardoise hover:bg-ivoire/50"}`}>{l}</button>)}</div>
    <Formulaire key={String(visite)} bouton={visite ? "Demander la visite" : "Envoyer le message"} champs={[{ nom: "message", label: "Votre message", type: "zone", requis: true, max: 2000, defaut: visite ? `Bonjour, je souhaite visiter le bien « ${titre} ».` : "" }]}
    envoyer={(d) => { d.set("bien_id", id); return enregistrer("demandes_immo", null, d); }} apres={() => setEnvoye(true)} /></>;
}
