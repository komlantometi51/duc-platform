import Link from "@/components/ui/lien";
import type { ReactNode } from "react";
import { BoutonSupprimer, ChoixStatut } from "@/components/ui/formulaire";
import { MapPin } from "lucide-react";
import { Bouton, Statut, Vide, styleBouton } from "@/components/ui/base";
import { formaterDate, formaterHeure } from "@/lib/format";
import { AUDIENCES, PRIORITES, RUBRIQUES, STATUTS_TACHE } from "@/lib/libelles";
import type { Fil } from "@/lib/donnees";

export const Lien = ({ href, children }: { href: string; children: ReactNode }) => <Link href={href} className="underline decoration-trait decoration-2 underline-offset-4 hover:decoration-nuit">{children}</Link>;

/** Ouvre l'itinéraire vers un chantier dans Google Maps. La position de la personne reste sur son téléphone. */
export function Itineraire({ latitude, longitude, lieu, nom, petit = true }: { latitude: number | null; longitude: number | null; lieu?: string; nom: string; petit?: boolean }) {
  const but = latitude !== null && longitude !== null ? `${latitude},${longitude}` : lieu;
  if (!but) return null;
  return <a href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(but)}`} target="_blank" rel="noopener noreferrer" className={styleBouton("secondaire", petit)}><MapPin aria-hidden className="size-4" />Itinéraire<span className="sr-only"> vers {nom}</span></a>;
}

type Annonce = { id: string; titre: string; contenu: string; type: string; created_at: string; audience?: string };
export function FilAnnonces({ annonces, supprimable, suivi }: { annonces: Annonce[]; suivi?: (a: Annonce) => ReactNode; supprimable?: (a: Annonce) => boolean }) {
  if (!annonces.length) return <Vide>Aucune annonce pour le moment.</Vide>;
  return (
    <ul className="divide-y divide-trait">{annonces.map((a) => (
      <li key={a.id} className={`border-l-4 px-4 py-4 sm:px-5 ${a.type === "AFFECTATION" ? "border-l-ardoise" : "border-l-or"}`}>
        <div className="flex items-start justify-between gap-3"><h3 className="font-semibold">{a.titre}</h3>{supprimable?.(a) && <BoutonSupprimer table="annonces" id={a.id} nom={a.titre} />}</div>
        <p className="mt-1 max-w-prose whitespace-pre-line">{a.contenu}</p><p className="mt-1 text-sm text-ardoise-fonce">{formaterHeure(a.created_at)}{suivi && a.audience && `, pour : ${AUDIENCES[a.audience as keyof typeof AUDIENCES].toLowerCase()}`}</p>{suivi && <div className="mt-2">{suivi(a)}</div>}
      </li>))}</ul>
  );
}
type Tache = { id: string; titre: string; statut: string; priorite: string; echeance: string | null; projet_nom: string; description?: string | null; employes?: { prenom: string; nom: string } | null };
export function ListeTaches({ taches, vide, actions, ouvrier }: { taches: Tache[]; vide: string; actions?: (id: string) => ReactNode; ouvrier?: boolean }) {
  const jour = new Date().toISOString().slice(0, 10);
  const ouvrables = { A_FAIRE: STATUTS_TACHE.A_FAIRE, EN_COURS: STATUTS_TACHE.EN_COURS, TERMINEE: STATUTS_TACHE.TERMINEE };
  if (!taches.length) return <Vide>{vide}</Vide>;
  return (
    <ul className="divide-y divide-trait">{taches.map((t) => {
      const retard = t.echeance && t.echeance < jour && !["TERMINEE", "ANNULEE"].includes(t.statut);
      return (
        <li key={t.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3.5 sm:px-5">
          <div className="min-w-0 flex-1 basis-60">
            <p className="font-semibold break-words">{t.titre} {t.priorite === "HAUTE" && <Statut code="HAUTE" libelles={{ ...PRIORITES, HAUTE: "Priorité haute" }} />}</p>
            <p className="text-ardoise-fonce">{[t.projet_nom, t.employes && `${t.employes.prenom} ${t.employes.nom}`].filter(Boolean).join(", ")}</p>
            {t.description && <p className="mt-1 max-w-prose whitespace-pre-line">{t.description}</p>}
            {t.echeance && <p className={retard ? "font-semibold text-danger" : "text-ardoise-fonce"}>{retard ? "En retard, prévue le " : "À finir avant le "}{formaterDate(t.echeance)}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2"><ChoixStatut table="taches" id={t.id} valeur={t.statut} options={ouvrier ? ouvrables : STATUTS_TACHE} label={`État de la tâche ${t.titre}`} />{actions?.(t.id)}</div>
        </li>);
    })}</ul>
  );
}
export function ListeFils({ fils, actif }: { fils: Fil[]; actif?: string }) {
  if (!fils.length) return <Vide>Aucune conversation pour le moment.</Vide>;
  return (
    <ul className="divide-y divide-trait">{fils.map((f) => (
      <li key={f.id}><Link href={`/espace/messages?fil=${f.id}`} aria-current={f.id === actif ? "true" : undefined} className={`block border-l-4 px-4 py-3 ${f.id === actif ? "border-or bg-fond" : "border-transparent hover:bg-fond"}`}>
        <span className="flex items-baseline justify-between gap-3"><span className="min-w-0 truncate font-semibold">{f.titre}</span>{f.nonLus > 0 && <span className="bg-or px-1.5 text-sm font-semibold tabular-nums">{f.nonLus}<span className="sr-only"> non lus</span></span>}</span>
        <span className="block truncate text-ardoise-fonce">{f.dernier ?? f.detail}</span>{f.genre !== "PRIVEE" && f.dernier && <span className="block text-sm text-ardoise-fonce">{f.detail}</span>}
      </Link></li>))}</ul>
  );
}
/** Conversations rangées par rubrique. */
export function FilsParRubrique({ fils, actif, client }: { fils: Fil[]; actif?: string; client?: boolean }) {
  const noms = client ? { ...RUBRIQUES, CLIENTS: "Suivi de mes chantiers", RESPONSABLES: "L'équipe DUC" } : RUBRIQUES;
  const groupes = (Object.keys(RUBRIQUES) as (keyof typeof RUBRIQUES)[]).map((c) => ({ c, l: fils.filter((f) => f.categorie === c) })).filter((g) => g.l.length);
  if (!groupes.length) return <Vide>Aucune conversation pour le moment. Choisissez une personne pour commencer.</Vide>;
  return groupes.map(({ c, l }) => { const n = l.reduce((t, f) => t + f.nonLus, 0); return (
    <details key={c} open className="border-b border-trait"><summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 bg-[#e4e8eb] px-4 font-semibold"><span>{noms[c]}</span>{n > 0 && <span className="bg-or px-1.5 text-sm tabular-nums">{n}<span className="sr-only"> non lus</span></span>}</summary><ListeFils fils={l} actif={actif} /></details>); });
}
export function FormRecherche({ valeur, label, caches = {} }: { valeur: string; label: string; caches?: Record<string, string> }) {
  return <form role="search" className="mb-5 flex max-w-xl gap-2">{Object.entries(caches).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}<input name="q" defaultValue={valeur} aria-label={label} placeholder={label} className="champ" /><Bouton type="submit" variante="secondaire">Rechercher</Bouton></form>;
}
