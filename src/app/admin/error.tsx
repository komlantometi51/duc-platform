"use client";
import { useEffect } from "react";
import { Bouton } from "@/components/ui/base";
export default function Erreur({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return <div role="alert" className="border-l-4 border-danger bg-white p-6"><h1 className="text-2xl">Cette page n&apos;a pas pu s&apos;afficher</h1><p className="mt-2 mb-4">Vérifiez votre connexion, puis réessayez.{error.digest && ` Code : ${error.digest}.`}</p><Bouton onClick={() => reset()}>Réessayer</Bouton></div>;
}
