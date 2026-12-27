"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
import { actualiserCompteurs } from "@/components/espace/compteurs";
import { useDirect } from "@/lib/direct";

/** Relit la page affichée, au plus une fois toutes les cinq secondes, même si dix messages arrivent d'un coup. */
export function useRelecture() {
  const routeur = useRouter(), t = useRef<ReturnType<typeof setTimeout>>(undefined), le = useRef(0);
  useEffect(() => () => clearTimeout(t.current), []);
  return useCallback(() => {
    clearTimeout(t.current);
    t.current = setTimeout(() => { le.current = Date.now(); routeur.refresh(); }, Math.max(300, 5000 - (Date.now() - le.current)));
  }, [routeur]);
}
/** Messagerie sans conversation ouverte, et page des notifications : une nouveauté met la liste à jour toute seule. */
export function Veille({ moi }: { moi: string }) {
  const relire = useRelecture(), premier = useRef(true);
  useDirect(`veille-${moi}`, [{ table: "notifications", filtre: `utilisateur_id=eq.${moi}`, recevoir: () => { relire(); actualiserCompteurs(); } }], () => {
    // La page vient d'être affichée : inutile de la relire à la première liaison.
    if (premier.current) premier.current = false; else relire();
  });
  return null;
}
