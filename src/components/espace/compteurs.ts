"use client";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Compteurs } from "@/lib/compteurs";
import { supabaseNavigateur } from "@/lib/supabase/navigateur";

const SIGNAL = "duc:compteurs", RYTHME = 90_000, FRAIS = 30_000;
/** À appeler quand la personne vient de lire quelque chose : le menu se met à jour tout de suite. */
export const actualiserCompteurs = () => { dispatchEvent(new Event(SIGNAL)); };

/**
 * Nombres du menu. Une seule petite demande à la base, à l'ouverture d'une page, au retour sur l'onglet,
 * et toutes les 90 secondes environ quand l'onglet est regardé. Aucune liaison permanente.
 */
export function useCompteurs(initiaux: Compteurs): Compteurs {
  const [lu, setLu] = useState({ base: initiaux, n: initiaux }), le = useRef(0), chemin = usePathname();
  const relire = useCallback(async (force = false) => {
    if (document.hidden || !navigator.onLine || (!force && Date.now() - le.current < FRAIS)) return;
    le.current = Date.now();
    const { data } = await supabaseNavigateur().rpc("compteurs");
    if (data) setLu((x) => ({ base: x.base, n: { ...x.n, ...(data as Compteurs) } }));
  }, []);
  // Le serveur vient de recalculer le menu : ses nombres remplacent les nôtres.
  if (lu.base !== initiaux) setLu({ base: initiaux, n: initiaux });
  useEffect(() => { le.current = Date.now(); }, [initiaux]);
  // Un instant après l'ouverture : la page passe d'abord.
  useEffect(() => { const t = setTimeout(() => void relire(), 1500); return () => clearTimeout(t); }, [chemin, relire]);
  useEffect(() => {
    const force = () => void relire(true), doux = () => void relire(), t = setInterval(doux, RYTHME + Math.random() * FRAIS);
    addEventListener(SIGNAL, force); addEventListener("online", doux); document.addEventListener("visibilitychange", doux);
    return () => { clearInterval(t); removeEventListener(SIGNAL, force); removeEventListener("online", doux); document.removeEventListener("visibilitychange", doux); };
  }, [relire]);
  return lu.n;
}
