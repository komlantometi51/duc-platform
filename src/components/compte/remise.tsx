"use client";
import { useState, useTransition } from "react";
import { annulerTransfert, effacerDonneesTest, preparerTransfert } from "@/actions/comptes";
import { useAvis } from "@/components/ui/avis";
import { Bouton, styleBouton } from "@/components/ui/base";
import { Dialogue } from "@/components/ui/dialogue";
import { Formulaire } from "@/components/ui/formulaire";

export function EffacerTest() {
  const [ouvert, setOuvert] = useState(false);
  return <><Bouton variante="danger" onClick={() => setOuvert(true)}>Effacer les données de test</Bouton>
    {ouvert && <Dialogue titre="Effacer les données de test" fermer={() => setOuvert(false)}><p className="mb-5">Tout ce qui est compté dans la liste sera effacé, ainsi que les fichiers et les comptes. Personne ne pourra les récupérer.</p>
      <Formulaire danger bouton="Effacer définitivement" champs={[{ nom: "garder_vitrine", label: "Garder les réalisations publiées et leurs photos", type: "oui", defaut: true }, { nom: "phrase", label: "Pour confirmer, écrivez : EFFACER LES DONNÉES DE TEST", type: "texte", requis: true, max: 60, large: true }]} envoyer={effacerDonneesTest} apres={() => setOuvert(false)} /></Dialogue>}</>;
}
export function PreparerTransfert({ pret, enCours }: { pret: boolean; enCours: string | null }) {
  const [ouvert, setOuvert] = useState(false), [resultat, setResultat] = useState<{ lien: string; email: string; nouveau: boolean } | null>(null), [occupe, demarrer] = useTransition(), avis = useAvis();
  const texte = resultat && (resultat.nouveau ? `Bonjour,\n\nVous allez devenir administrateur de la plateforme DUC Ingénierie.\n\n1. Ouvrez ce lien dans l'heure : ${resultat.lien}\n2. Choisissez votre mot de passe.\n3. Reliez votre téléphone avec une application comme Google Authenticator.\n4. Cliquez sur « Devenir administrateur ».\n\nCe lien est personnel : ne le transmettez à personne.`
    : `Bonjour,\n\nVous allez devenir administrateur de la plateforme DUC Ingénierie.\n\n1. Ouvrez ${resultat.lien} et connectez-vous avec votre compte habituel.\n2. Reliez votre téléphone avec une application comme Google Authenticator.\n3. Cliquez sur « Devenir administrateur ».`);
  return <><div className="flex flex-wrap gap-3"><Bouton disabled={!pret} onClick={() => { setResultat(null); setOuvert(true); }}>{enCours ? "Préparer un nouveau lien" : "Préparer le transfert"}</Bouton>
    {enCours && <Bouton variante="secondaire" disabled={occupe} onClick={() => demarrer(async () => { const r = await annulerTransfert().catch(() => ({ ok: false, message: "La connexion a été coupée. Réessayez." })); avis(r.message, !r.ok); })}>Annuler le transfert</Bouton>}</div>
    {ouvert && <Dialogue titre={resultat ? "Envoyez ce message au propriétaire" : "Préparer le transfert"} fermer={() => setOuvert(false)}>
      {resultat && texte ? <div className="space-y-4"><p>Envoyez-le par e-mail à <strong className="break-all">{resultat.email}</strong>, et à cette adresse seulement : c&apos;est ainsi que le propriétaire prouve que l&apos;adresse est la sienne.{resultat.nouveau && " Le lien expire au bout d'une heure environ. S'il expire, préparez-en un nouveau."}</p>
        <label className="block">Message<textarea readOnly rows={11} value={texte} className="champ mt-1" onFocus={(e) => e.target.select()} /></label>
        <div className="flex flex-wrap gap-2"><a className={styleBouton("principal")} href={`mailto:${encodeURIComponent(resultat.email)}?subject=${encodeURIComponent("Administration de la plateforme DUC Ingénierie")}&body=${encodeURIComponent(texte)}`}>Ouvrir ma messagerie</a><Bouton variante="secondaire" onClick={() => void navigator.clipboard.writeText(texte).then(() => avis("Message copié."), () => avis("Copie impossible : sélectionnez le texte et copiez-le.", true))}>Copier le message</Bouton></div></div>
        : <Formulaire champs={[{ nom: "email", label: "E-mail du propriétaire", type: "email", requis: true, large: true }, { nom: "prenom", label: "Prénom", type: "texte", max: 80 }, { nom: "nom", label: "Nom", type: "texte", max: 80 }]} valeurs={enCours ? { email: enCours } : undefined} bouton="Créer le lien"
          envoyer={async (d) => { const r = await preparerTransfert(d); if (r.ok) setResultat({ email: String(d.get("email")).trim().toLowerCase(), nouveau: !!r.jeton, lien: r.jeton ? `${location.origin}/activer#${r.jeton}` : `${location.origin}/transfert` }); return r; }} />}
    </Dialogue>}</>;
}
