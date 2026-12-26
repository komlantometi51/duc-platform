import type { Metadata } from "next";
import { FormRecherche } from "@/components/espace/morceaux";
import { Bloc, EnTetePage, LienBouton, Tableau } from "@/components/ui/base";
import { lignes, termes, type Recherche } from "@/lib/donnees";
import { formaterHeure } from "@/lib/format";
import { avoir } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";
export const metadata: Metadata = { title: "Journal des actions" };
export default async function Journal({ searchParams }: Recherche) {
  await avoir("admin");
  const r = await searchParams, q = termes(r.q), page = Math.max(1, Math.min(10000, Number(r.page) || 1)), s = await supabaseServeur();
  let req = s.from("journal").select("*").order("id", { ascending: false }).range((page - 1) * 100, page * 100);
  if (q) req = req.or(`acteur_nom.ilike.*${q}*,objet.ilike.*${q}*,resume.ilike.*${q}*,action.ilike.*${q}*`);
  const l = lignes(await req), suite = l.length > 100, lien = (p: number) => `/espace/journal?${new URLSearchParams({ ...(q && { q }), page: String(p) })}`;
  const veille = ((await s.rpc("surveillance")).data ?? []).map((x, i) => ({ ...x, id: `${x.source}-${x.sujet}-${i}` }));
  return <><EnTetePage titre="Journal des actions" texte="Qui a fait quoi, et quand. Ce journal ne peut être ni modifié ni effacé depuis la plateforme." />
    <Bloc titre="Surveillance des dernières 24 heures">
      <p className="px-4 pt-4 text-ardoise-fonce sm:px-5">Nombre d&apos;envois comptés pour les limites, et mouvements de comptes. Un nombre inhabituel sur « contact » ou « login » mérite un coup d&apos;œil aux journaux Supabase.</p>
      <Tableau legende="Surveillance" lignes={veille} vide="Aucune activité enregistrée depuis 24 heures."
        colonnes={[{ titre: "Source", cellule: (x) => x.source }, { titre: "Sujet", cellule: (x) => x.sujet }, { titre: "Nombre", nombre: true, cellule: (x) => x.nombre }, { titre: "Dernier", cellule: (x) => formaterHeure(x.dernier) }]} />
    </Bloc>
    <h2 className="mt-8 mb-3 text-2xl">Toutes les actions</h2>
    <FormRecherche valeur={q} label="Personne, action ou élément" /><Bloc><Tableau legende="Journal" lignes={l.slice(0, 100)} vide="Aucune action enregistrée." colonnes={[{ titre: "Action", cellule: (x) => `${x.action} : ${x.objet}` }, { titre: "Élément", cellule: (x) => x.resume }, { titre: "Par", cellule: (x) => x.acteur_nom }, { titre: "Champs modifiés", cellule: (x) => x.champs.join(", ") || "Aucun" }, { titre: "Quand", cellule: (x) => formaterHeure(x.created_at) }]} /></Bloc>
    <nav aria-label="Pages" className="mt-5 flex gap-3">{page > 1 && <LienBouton variante="secondaire" href={lien(page - 1)}>Plus récentes</LienBouton>}{suite && <LienBouton variante="secondaire" href={lien(page + 1)}>Plus anciennes</LienBouton>}</nav></>;
}
