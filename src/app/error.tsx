"use client";
import { useEffect } from "react";
import { PageMessage } from "@/components/page-message";
import { Bouton, LienBouton } from "@/components/ui/base";
export default function Erreur({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return <PageMessage titre="La page n'a pas pu s'afficher" action={<><Bouton variante="or" onClick={() => reset()}>Réessayer</Bouton><LienBouton variante="surSombre" href="/">Aller à l&apos;accueil</LienBouton></>}><p>Vérifiez votre connexion, puis réessayez.{error.digest && ` Code à transmettre si le problème continue : ${error.digest}.`}</p></PageMessage>;
}
