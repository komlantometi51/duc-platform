"use client";
import { useState, useTransition } from "react";
import { creerIdentifiant, reinitialiserAcces, type Acces } from "@/actions/comptes";
import { champsEquipe } from "@/components/espace/champs";
import { useAvis } from "@/components/ui/avis";
import { Bouton } from "@/components/ui/base";
import { Dialogue } from "@/components/ui/dialogue";
import { Formulaire } from "@/components/ui/formulaire";
import type { Valeurs } from "@/components/ui/types";

/** Montré une seule fois : le mot de passe n'est enregistré nulle part en clair. */
function Remettre({ acces }: { acces: Acces }) {
  const avis = useAvis(), texte = `DUC Ingénierie\nSite : ${location.origin}/connexion\nIdentifiant : ${acces.identifiant}\nMot de passe temporaire : ${acces.motDePasse}`;
  return <div className="space-y-4"><p>Donnez ces informations à la personne, de préférence en main propre. Elles ne seront plus jamais affichées.</p>
    <dl className="space-y-3 border-l-4 border-or bg-fond p-4"><div><dt>Identifiant</dt><dd data-identifiant className="font-mono text-xl font-semibold break-all">{acces.identifiant}</dd></div><div><dt>Mot de passe temporaire</dt><dd data-temporaire className="font-mono text-xl font-semibold break-all">{acces.motDePasse}</dd></div></dl>
    <p>À la première connexion, le site lui demande d&apos;en choisir un nouveau.</p>
    <Bouton onClick={() => void navigator.clipboard.writeText(texte).then(() => avis("Informations copiées."), () => avis("Copie impossible : recopiez-les à la main.", true))}>Copier</Bouton></div>;
}
export function BoutonIdentifiant({ employe = null, valeurs, children }: { employe?: string | null; valeurs?: Valeurs; children: React.ReactNode }) {
  const [ouvert, setOuvert] = useState(false), [acces, setAcces] = useState<Acces | null>(null);
  return <><Bouton variante="secondaire" onClick={() => { setAcces(null); setOuvert(true); }}>{children}</Bouton>
    {ouvert && <Dialogue titre={acces ? "Accès créé" : "Compte sans e-mail"} fermer={() => setOuvert(false)}>{acces ? <Remettre acces={acces} /> : <><p className="mb-5">Pour un employé ou un ouvrier qui n&apos;a pas d&apos;adresse e-mail. Le site crée un identifiant et un mot de passe temporaire.</p><Formulaire champs={champsEquipe} valeurs={valeurs} bouton="Créer l'accès" envoyer={async (d) => { const r = await creerIdentifiant(employe, d); if (r.ok && r.acces) setAcces(r.acces); return r; }} /></>}</Dialogue>}</>;
}
export function BoutonReinitialiser({ id, nom }: { id: string; nom: string }) {
  const [ouvert, setOuvert] = useState(false), [acces, setAcces] = useState<Acces | null>(null), [enCours, demarrer] = useTransition(), avis = useAvis();
  const agir = () => demarrer(async () => { const r = await reinitialiserAcces(id).catch(() => ({ ok: false as const, message: "La connexion a été coupée. Réessayez." })); if (r.ok && r.acces) setAcces(r.acces); else avis(r.message, true); });
  return <><Bouton petit variante="secondaire" onClick={() => { setAcces(null); setOuvert(true); }}>Nouveau mot de passe<span className="sr-only"> pour {nom}</span></Bouton>
    {ouvert && <Dialogue titre={acces ? "Nouvel accès" : `Nouveau mot de passe : ${nom}`} fermer={() => setOuvert(false)} etroit>{acces ? <Remettre acces={acces} /> : <><p className="mb-5">L&apos;ancien mot de passe ne marchera plus et ses appareils seront déconnectés. Vous recevrez un mot de passe temporaire à lui remettre.</p><Bouton disabled={enCours} onClick={agir}>{enCours ? "Création en cours" : "Créer un mot de passe temporaire"}</Bouton></>}</Dialogue>}</>;
}
