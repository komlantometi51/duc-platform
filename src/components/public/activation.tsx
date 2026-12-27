"use client";
import { useSyncExternalStore } from "react";
import { LienBouton, styleBouton } from "@/components/ui/base";
const rien = () => () => {};
const LIENS = {
  invite: { titre: "Activer mon compte", texte: "Bienvenue chez DUC Ingénierie. Cliquez sur le bouton, puis choisissez votre mot de passe.", bouton: "Choisir mon mot de passe", suite: "/nouveau-mot-de-passe" },
  signup: { titre: "Confirmer mon adresse", texte: "Cliquez sur le bouton pour confirmer votre adresse e-mail et ouvrir votre espace.", bouton: "Confirmer mon adresse", suite: "/espace" },
  recovery: { titre: "Nouveau mot de passe", texte: "Cliquez sur le bouton, puis choisissez votre nouveau mot de passe.", bouton: "Choisir mon mot de passe", suite: "/nouveau-mot-de-passe" },
} as const;
/**
 * Le jeton est après le « # » : il n'est jamais envoyé au serveur avant que la personne clique. Un aperçu de lien ne peut donc pas l'user.
 * `#jeton` : invitation de l'administrateur. `#signup.jeton` et `#recovery.jeton` : e-mails d'inscription et de mot de passe oublié
 * (supabase/templates). Ces liens marchent sur n'importe quel appareil, pas seulement dans le navigateur de départ.
 */
export function Activation() {
  const ancre = useSyncExternalStore(rien, () => location.hash.slice(1), () => null);
  const [, type, reste] = /^(signup|recovery)\.(.*)$/.exec(ancre ?? "") ?? [], jeton = type ? reste : ancre;
  const genre = (type ?? "invite") as keyof typeof LIENS, l = LIENS[genre];
  return (
    <>
      <h1 className="text-3xl">{l.titre}</h1>
      {jeton === "" ? <><p className="mt-4">{genre === "invite" ? "Ce lien est incomplet. Demandez à l'administrateur de vous en envoyer un nouveau." : "Ce lien est incomplet. Ouvrez-le directement depuis l'e-mail reçu, ou demandez-en un nouveau."}</p>{genre === "recovery" && <LienBouton href="/mot-de-passe-oublie" className="mt-6">Demander un nouveau lien</LienBouton>}</>
        : <><p className="mt-4 mb-6">{l.texte}</p>
          <a rel="nofollow" className={styleBouton("principal")} href={jeton ? `/auth/confirmer?token_hash=${encodeURIComponent(jeton)}&type=${genre}&suite=${l.suite}` : undefined}>{l.bouton}</a></>}
    </>
  );
}
