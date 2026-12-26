"use client";
import { useState, useTransition } from "react";
import { activerCompte, creerCompte, transferer } from "@/app/espace/actions";
import { champsInvitation, champsTransfert } from "@/components/espace/champs";
import { useAvis } from "@/components/ui/avis";
import { Bouton, styleBouton } from "@/components/ui/base";
import { Dialogue } from "@/components/ui/dialogue";
import { Formulaire } from "@/components/ui/formulaire";
import type { Option, Valeurs } from "@/components/ui/types";

/** Création d'un compte, puis lien d'activation à transmettre. `valeurs` : nouveau lien pour un compte pas encore activé. */
export function BoutonCompte({ valeurs, children, petit }: { valeurs?: Valeurs; children: React.ReactNode; petit?: boolean }) {
  const [ouvert, setOuvert] = useState(false), [lien, setLien] = useState<string | null>(null), avis = useAvis();
  const texte = `Bonjour, votre compte DUC Ingénierie est prêt. Ouvrez ce lien pour choisir votre mot de passe : ${lien}`;
  return (
    <>
      <Bouton petit={petit} variante={petit ? "secondaire" : "principal"} onClick={() => { setLien(null); setOuvert(true); }}>{children}</Bouton>
      {ouvert && <Dialogue titre={lien ? "Compte créé" : valeurs ? "Nouveau lien d'activation" : "Créer un compte"} fermer={() => setOuvert(false)}>
        {lien ? <div className="space-y-4">
          <p>Envoyez ce lien à la personne, et à elle seule. Il sert une seule fois et expire au bout d&apos;une heure environ. Elle choisit elle-même son mot de passe.</p>
          <label className="block">Lien d&apos;activation<input readOnly value={lien} className="champ mt-1" onFocus={(e) => e.target.select()} /></label>
          <div className="flex flex-wrap gap-2"><Bouton onClick={() => void navigator.clipboard.writeText(texte).then(() => avis("Message copié."), () => avis("Copie impossible : sélectionnez le lien et copiez-le.", true))}>Copier le message</Bouton>
            <a href={`https://wa.me/?text=${encodeURIComponent(texte)}`} target="_blank" rel="noopener noreferrer" className={styleBouton("secondaire")}>Envoyer par WhatsApp</a></div>
        </div> : <Formulaire champs={champsInvitation} valeurs={valeurs} bouton={valeurs ? "Créer le lien" : "Créer le compte"} envoyer={async (d) => { const r = await creerCompte(d); if (r.jeton) setLien(`${location.origin}/activer#${r.jeton}`); return r; }} />}
      </Dialogue>}
    </>
  );
}
export function BoutonActiver({ id, nom, actif }: { id: string; nom: string; actif: boolean }) {
  const [ouvert, setOuvert] = useState(false), [enCours, demarrer] = useTransition(), avis = useAvis();
  const agir = () => demarrer(async () => { const r = await activerCompte(id, !actif).catch(() => ({ ok: false, message: "La connexion a été coupée. Réessayez." })); avis(r.message, !r.ok); setOuvert(false); });
  if (!actif) return <Bouton petit variante="secondaire" disabled={enCours} onClick={agir}>Réactiver<span className="sr-only"> {nom}</span></Bouton>;
  return (
    <>
      <Bouton petit variante="discret" onClick={() => setOuvert(true)}>Désactiver<span className="sr-only"> {nom}</span></Bouton>
      {ouvert && <Dialogue titre={`Désactiver : ${nom}`} fermer={() => setOuvert(false)} etroit><p className="mb-5">Cette personne ne pourra plus rien voir ni écrire. Rien n&apos;est effacé, et vous pourrez réactiver le compte quand vous voulez.</p><Bouton variante="danger" disabled={enCours} onClick={agir}>Désactiver le compte</Bouton></Dialogue>}
    </>
  );
}
export function BoutonTransferer({ affectation, nom, fonction, projets }: { affectation: string; nom: string; fonction: string; projets: Option[] }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <>
      <Bouton petit variante="secondaire" onClick={() => setOuvert(true)}>Transférer<span className="sr-only"> {nom}</span></Bouton>
      {ouvert && <Dialogue titre={`Transférer ${nom}`} fermer={() => setOuvert(false)}><p className="mb-4">La mission actuelle s&apos;arrête la veille du transfert. {nom} reçoit un message privé, et le personnel voit une annonce.</p>
        <Formulaire champs={champsTransfert(projets)} valeurs={{ fonction }} bouton="Transférer et prévenir" envoyer={(d) => transferer(affectation, d)} apres={() => setOuvert(false)} /></Dialogue>}
    </>
  );
}
