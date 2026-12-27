"use client";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { useEffect, useRef, useState } from "react";
import { supabaseNavigateur } from "@/lib/supabase/navigateur";

/** « direct » : tout arrive aussitôt. « reprise » : la liaison est coupée, on relit la base régulièrement en attendant. */
export type EtatDirect = "connexion" | "direct" | "reprise" | "hors-ligne";
type Ecoute = { table: string; filtre: string; recevoir: (ligne: Record<string, unknown>) => void };
const SECOURS = 15_000, REPOS = 60_000;
/** Attente avant une nouvelle tentative : 1 s, 2 s, 4 s, jusqu'à 30 s. La part de hasard évite que mille appareils reviennent à la même seconde. */
export const attente = (essai: number, hasard = Math.random()) => Math.round(Math.min(30_000, 1000 * 2 ** essai) * (0.5 + hasard / 2));

/**
 * Liaison en direct avec la base, ouverte seulement sur la page qui l'utilise.
 * Elle se ferme en quittant la page, et après une minute quand l'onglet n'est plus regardé. Au retour, `rattraper` relit ce qui a été manqué.
 */
export function useDirect(nom: string, ecoutes: Ecoute[], rattraper: () => unknown): EtatDirect {
  const [etat, setEtat] = useState<EtatDirect>("connexion"), derniers = useRef({ ecoutes, rattraper });
  useEffect(() => { derniers.current = { ecoutes, rattraper }; });
  useEffect(() => {
    const s = supabaseNavigateur();
    let canal: RealtimeChannel | null = null, tour = 0, essai = 0, fini = false, relance: ReturnType<typeof setTimeout> | undefined, repos: ReturnType<typeof setTimeout> | undefined, secours: ReturnType<typeof setInterval> | undefined;
    const relire = () => { if (!document.hidden && navigator.onLine) void derniers.current.rattraper(); };
    const fermer = () => { tour++; clearTimeout(relance); const c = canal; canal = null; if (c) void s.removeChannel(c); };
    const ouvrir = async () => {
      if (fini || canal || document.hidden || !navigator.onLine) return;
      const mien = ++tour;
      await s.realtime.setAuth().catch(() => {});
      if (fini || mien !== tour) return;
      let c = s.channel(`${nom}-${mien}`);
      derniers.current.ecoutes.forEach((e, i) => { c = c.on("postgres_changes", { event: "INSERT", schema: "public", table: e.table, filter: e.filtre }, (x) => derniers.current.ecoutes[i]?.recevoir(x.new)); });
      canal = c;
      c.subscribe((statut) => {
        if (fini || mien !== tour) return;
        if (statut === "SUBSCRIBED") { essai = 0; clearInterval(secours); secours = undefined; setEtat("direct"); relire(); return; }
        // Refusée, trop lente ou coupée : on ferme proprement, on relit la base de temps en temps, et on réessaie plus tard.
        fermer(); setEtat(navigator.onLine ? "reprise" : "hors-ligne");
        secours ??= setInterval(relire, SECOURS);
        relance = setTimeout(() => void ouvrir(), attente(essai++));
      });
    };
    const visible = () => {
      clearTimeout(repos);
      if (document.hidden) { repos = setTimeout(fermer, REPOS); return; }
      if (canal) relire(); else void ouvrir();
    };
    const coupe = () => { fermer(); setEtat("hors-ligne"); };
    const revenu = () => { fermer(); essai = 0; setEtat("connexion"); relire(); void ouvrir(); };
    document.addEventListener("visibilitychange", visible); addEventListener("offline", coupe); addEventListener("online", revenu);
    void ouvrir();
    return () => {
      fini = true; fermer(); clearTimeout(repos); clearInterval(secours);
      document.removeEventListener("visibilitychange", visible); removeEventListener("offline", coupe); removeEventListener("online", revenu);
    };
  }, [nom]);
  return etat;
}

type Reponse = { status: number; error: { code?: string; message: string } | null };
/** Réessaie un envoi quand le réseau a lâché, jamais quand la base a refusé. L'envoi doit pouvoir être répété sans créer de doublon. */
export async function insister<R extends Reponse>(envoi: () => PromiseLike<R>, essais = 3): Promise<R> {
  for (let i = 0; ; i++) {
    const r = await envoi();
    if (!r.error || !(r.status === 0 || r.status === 408 || r.status >= 500) || i >= essais - 1) return r;
    await new Promise((ok) => setTimeout(ok, attente(i)));
  }
}
