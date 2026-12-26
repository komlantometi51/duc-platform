"use client";
import { useSyncExternalStore } from "react";
import { styleBouton } from "@/components/ui/base";
const rien = () => () => {};
/** Le jeton est après le « # » : il n'est jamais envoyé au serveur avant que la personne clique. Un aperçu de lien ne peut donc pas l'user. */
export function Activation() {
  const jeton = useSyncExternalStore(rien, () => location.hash.slice(1), () => null);
  return (
    <>
      <h1 className="text-3xl">Activer mon compte</h1>
      {jeton === "" ? <p className="mt-4">Ce lien est incomplet. Demandez à l&apos;administrateur de vous en envoyer un nouveau.</p>
        : <><p className="mt-4 mb-6">Bienvenue chez DUC Ingénierie. Cliquez sur le bouton, puis choisissez votre mot de passe.</p>
          <a rel="nofollow" className={styleBouton("principal")} href={jeton ? `/auth/confirmer?token_hash=${encodeURIComponent(jeton)}&type=invite&suite=/nouveau-mot-de-passe` : undefined}>Choisir mon mot de passe</a></>}
    </>
  );
}
