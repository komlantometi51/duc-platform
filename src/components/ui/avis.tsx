"use client";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

type Avis = { texte: string; erreur: boolean } | null;
const Contexte = createContext<(texte: string, erreur?: boolean) => void>(() => {});
/** Affiche un court message de confirmation ou d'erreur, lu par les lecteurs d'écran. */
export const useAvis = () => useContext(Contexte);

export function FournisseurAvis({ children }: { children: ReactNode }) {
  const [avis, setAvis] = useState<Avis>(null);
  const minuterie = useRef<ReturnType<typeof setTimeout>>(undefined);
  const montrer = useCallback((texte: string, erreur = false) => {
    clearTimeout(minuterie.current);
    setAvis({ texte, erreur });
    minuterie.current = setTimeout(() => setAvis(null), erreur ? 9000 : 5000);
  }, []);
  return (
    <Contexte value={montrer}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[1200] flex justify-center px-4" role="status" aria-live="polite">
        {avis && <p className={`pointer-events-auto max-w-lg border-l-4 bg-nuit px-4 py-3 text-white shadow-lg ${avis.erreur ? "border-[#e58a7d]" : "border-or"}`}>{avis.texte}</p>}
      </div>
    </Contexte>
  );
}
export const versCorps = (n: ReactNode) => (typeof document === "undefined" ? null : createPortal(n, document.body));
