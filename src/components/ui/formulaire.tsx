"use client";
import { useEffect, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { annulerTransaction, changerStatut, enregistrer, supprimer, type Resultat } from "@/app/espace/actions";
import { useAvis } from "@/components/ui/avis";
import { Bouton } from "@/components/ui/base";
import { Champs } from "@/components/ui/champs";
import { useAller } from "@/components/ui/lien";
import { Dialogue } from "@/components/ui/dialogue";
import type { Champ, Valeurs } from "@/components/ui/types";
import type { NomRessource } from "@/lib/ressources";

type Envoi = (d: FormData) => Promise<Resultat>;
/** Formulaire relié à une action du serveur, avec les erreurs affichées sous chaque champ. */
export function Formulaire({ champs, valeurs, envoyer, bouton = "Enregistrer", apres, danger }: {
  champs: Champ[]; valeurs?: Valeurs; envoyer: Envoi; bouton?: string; apres?: (r: Resultat & { ok: true }) => void; danger?: boolean;
}) {
  const [resultat, setResultat] = useState<Resultat | null>(null);
  const [enCours, demarrer] = useTransition();
  const avis = useAvis(), cadre = useRef<HTMLFormElement>(null);
  // Dès que les erreurs s'affichent, et pas après : sinon le curseur quittait le champ que la personne commençait à remplir.
  useEffect(() => { if (resultat && !resultat.ok) cadre.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(); }, [resultat]);
  const soumettre = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const donnees = new FormData(e.currentTarget);
    demarrer(async () => {
      const r = await envoyer(donnees).catch((): Resultat => ({ ok: false, message: "La connexion a été coupée. Réessayez." }));
      setResultat(r);
      if (r.ok) { avis(r.message); apres?.(r); }
    });
  };
  return (
    <form ref={cadre} onSubmit={soumettre} noValidate className="space-y-5">
      <Champs champs={champs} valeurs={valeurs} erreurs={resultat && !resultat.ok ? resultat.erreurs : undefined} />
      {resultat && !resultat.ok && <p role="alert" className="border-l-4 border-danger bg-[#f7dfdb] px-4 py-3">{resultat.message}</p>}
      <Bouton type="submit" variante={danger ? "danger" : "principal"} disabled={enCours}>{enCours ? "Envoi en cours" : bouton}</Bouton>
    </form>
  );
}

type Commun = { titre: string; children: ReactNode; variante?: "principal" | "secondaire" | "discret" | "or"; petit?: boolean };
/** Bouton qui ouvre le formulaire d'une ressource (création si `id` est absent). */
export function BoutonFormulaire({ ressource, id = null, champs, valeurs, titre, children, variante = "principal", petit, vers, fixes, bouton }: Commun & {
  ressource: NomRessource; id?: string | null; champs: Champ[]; valeurs?: Valeurs; fixes?: Record<string, string>; bouton?: string;
  /** Adresse ouverte après la création, suivie de l'identifiant. */
  vers?: string;
}) {
  const [ouvert, setOuvert] = useState(false);
  const aller = useAller();
  return (
    <>
      <Bouton variante={variante} petit={petit} onClick={() => setOuvert(true)}>{children}</Bouton>
      {ouvert && (
        <Dialogue titre={titre} fermer={() => setOuvert(false)}>
          <Formulaire champs={champs} valeurs={valeurs} bouton={bouton}
            envoyer={(d) => { for (const [k, v] of Object.entries(fixes ?? {})) d.set(k, v); return enregistrer(ressource, id, d); }}
            apres={(r) => { setOuvert(false); if (vers && r.id) aller(`${vers}${r.id}`); }} />
        </Dialogue>
      )}
    </>
  );
}
export function BoutonAnnulerTransaction({ table, id, nom }: { table: "paiements" | "paies" | "depenses"; id: string; nom: string }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <>
      <Bouton variante="secondaire" petit onClick={() => setOuvert(true)}>Annuler<span className="sr-only"> {nom}</span></Bouton>
      {ouvert && (
        <Dialogue titre={`Annuler : ${nom}`} fermer={() => setOuvert(false)} etroit>
          <p className="mb-4">La transaction ne comptera plus dans les totaux. Elle restera dans l&apos;historique avec votre motif.</p>
          <Formulaire danger bouton="Annuler la transaction" champs={[{ nom: "motif", label: "Motif de l'annulation", type: "zone", requis: true, max: 500, lignes: 3 }]}
            envoyer={(d) => annulerTransaction(table, id, d)} apres={() => setOuvert(false)} />
        </Dialogue>
      )}
    </>
  );
}
export function BoutonSupprimer({ table, id, nom, vers, consequence, children = "Supprimer" }: { table: string; id: string; nom: string; vers?: string; consequence?: string; children?: ReactNode }) {
  const [ouvert, setOuvert] = useState(false);
  const [enCours, demarrer] = useTransition();
  const avis = useAvis(), aller = useAller();
  const confirmer = () => demarrer(async () => {
    const r = await supprimer(table, id).catch((): Resultat => ({ ok: false, message: "La connexion a été coupée. Réessayez." }));
    avis(r.message, !r.ok);
    setOuvert(false);
    if (r.ok && vers) aller(vers);
  });
  return (
    <>
      <Bouton variante="discret" petit onClick={() => setOuvert(true)}>{children}<span className="sr-only"> {nom}</span></Bouton>
      {ouvert && (
        <Dialogue titre={`Supprimer : ${nom}`} fermer={() => setOuvert(false)} etroit>
          <p className="mb-5">{consequence ?? "Cette suppression est définitive."}</p>
          <Bouton variante="danger" disabled={enCours} onClick={confirmer}>Supprimer définitivement</Bouton>
        </Dialogue>
      )}
    </>
  );
}
/** Liste déroulante qui enregistre dès qu'on change la valeur. */
export function ChoixStatut({ table, id, valeur, options, label }: { table: Parameters<typeof changerStatut>[0]; id: string; valeur: string; options: Record<string, string>; label: string }) {
  const [enCours, demarrer] = useTransition();
  const avis = useAvis();
  return (
    <select aria-label={label} disabled={enCours} value={valeur} className="champ w-auto! min-h-9! py-1! pr-8 text-sm"
      onChange={(e) => { const v = e.target.value; demarrer(async () => { const r = await changerStatut(table, id, v); avis(r.message, !r.ok); }); }}>
      {Object.entries(options).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );
}
export function BoutonStatut({ table, id, statut, children, variante = "secondaire" }: { table: Parameters<typeof changerStatut>[0]; id: string; statut: string; children: ReactNode; variante?: "principal" | "secondaire" | "discret" }) {
  const [enCours, demarrer] = useTransition();
  const avis = useAvis();
  return <Bouton petit variante={variante} disabled={enCours} onClick={() => demarrer(async () => { const r = await changerStatut(table, id, statut); avis(r.message, !r.ok); })}>{children}</Bouton>;
}
