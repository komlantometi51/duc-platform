import type { Metadata } from "next";
import Link from "next/link";
import { CarteBien, lieuBien, prixBien } from "@/components/public/carte-bien";
import { Bouton, LienBouton, Vide } from "@/components/ui/base";
import { CarteLieux } from "@/components/ui/carte-lieux";
import { MODES, TYPES_BIEN } from "@/lib/libelles";
import { COLONNES_BIEN, lireParametres, publique, supabasePublic, temoinVisible } from "@/lib/supabase/public";

export const metadata: Metadata = { title: "Immobilier", description: "Maisons, appartements, terrains et locaux à vendre ou à louer à Lomé et au Togo.", alternates: { canonical: "/immobilier" } };
const PAR_PAGE = 12;
type Recherche = { mode?: string; type?: string; lieu?: string; max?: string; page?: string; vue?: string };
const premier = (v: unknown) => (Array.isArray(v) ? v[0] : v) as string | undefined;

export default async function Immobilier({ searchParams }: { searchParams: Promise<Record<string, string | string[]>> }) {
  const brut = await searchParams;
  const r: Recherche = Object.fromEntries(["mode", "type", "lieu", "max", "page", "vue"].map((k) => [k, premier(brut[k])]));
  const mode = r.mode && r.mode in MODES ? (r.mode as keyof typeof MODES) : null, type = r.type && r.type in TYPES_BIEN ? (r.type as keyof typeof TYPES_BIEN) : null;
  const max = Number((r.max ?? "").replace(/\D/g, "")) || null, lieu = (r.lieu ?? "").replace(/[^\p{L}\p{N} '-]/gu, "").trim().slice(0, 60);
  const page = Math.max(1, Math.min(500, Number(r.page) || 1)), carte = r.vue === "carte";
  let q = supabasePublic().from("biens").select(COLONNES_BIEN, { count: "exact" }).eq("publie", true).order("statut").order("created_at", { ascending: false });
  if (mode) q = q.eq("mode", mode);
  if (type) q = q.eq("type", type);
  if (lieu) q = q.or(`ville.ilike.*${lieu}*,zone.ilike.*${lieu}*`);
  if (max) q = mode ? q.lte(mode === "LOCATION" ? "loyer_mensuel" : "prix_vente", max) : q.or(`and(mode.eq.LOCATION,loyer_mensuel.lte.${max}),and(mode.eq.VENTE,prix_vente.lte.${max})`);
  const reponse = await (carte ? q.not("latitude", "is", null).not("longitude", "is", null).limit(300) : q.range((page - 1) * PAR_PAGE, page * PAR_PAGE - 1));
  const biens = publique(reponse) ?? [], count = reponse.count, temoin = temoinVisible(await lireParametres()), pages = Math.ceil((count ?? 0) / PAR_PAGE);
  const adresse = (m: Partial<Recherche>) => `/immobilier?${new URLSearchParams(Object.entries({ ...r, ...m }).filter(([, v]) => v) as [string, string][])}`;
  const filtre = mode || type || lieu || max;
  return (
    <div className="cadre py-12 lg:py-16">
      <h1 className="text-4xl sm:text-5xl">Biens à vendre et à louer</h1>
      <form action="/immobilier" className="mt-8 grid gap-4 bg-white p-5 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.3fr_1fr_auto] lg:items-end" role="search">
        <label>Vente ou location<select name="mode" defaultValue={mode ?? ""} className="champ mt-1"><option value="">Les deux</option>{Object.entries(MODES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label>Type de bien<select name="type" defaultValue={type ?? ""} className="champ mt-1"><option value="">Tous</option>{Object.entries(TYPES_BIEN).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label>Ville ou quartier<input name="lieu" defaultValue={lieu} className="champ mt-1" /></label>
        <label>Prix maximum (FCFA)<input name="max" inputMode="numeric" defaultValue={max ?? ""} className="champ mt-1" /></label>
        {carte && <input type="hidden" name="vue" value="carte" />}
        <Bouton type="submit">Rechercher</Bouton>
      </form>
      <h2 className="sr-only">Résultats</h2>
      <div className="mt-8 mb-5 flex flex-wrap items-center justify-between gap-3">
        <p role="status">{count ? `${count} bien${count > 1 ? "s" : ""}` : "Aucun bien"}{carte && count ? " sur la carte" : ""}</p>
        <LienBouton petit variante="secondaire" href={adresse({ vue: carte ? undefined : "carte", page: undefined })}>{carte ? "Voir la liste" : "Voir la carte"}</LienBouton>
      </div>
      {!biens.length ? <div className="border border-trait bg-white"><Vide action={filtre ? <LienBouton href="/immobilier" variante="secondaire">Effacer les filtres</LienBouton> : <LienBouton href="/contact" variante="secondaire">Décrire ma recherche</LienBouton>}>
          {filtre ? "Aucun bien ne correspond à cette recherche. Élargissez les critères." : "Aucun bien n'est publié pour le moment. Décrivez-nous ce que vous cherchez."}</Vide></div>
        : carte ? <><CarteLieux className="h-[32rem]" label="Carte des biens" points={biens.map((b) => ({ id: b.id, latitude: b.latitude!, longitude: b.longitude!, titre: b.titre, detail: prixBien(b), href: `/immobilier/${b.id}` }))} />
            <ul className="mt-5 grid gap-x-8 gap-y-2 sm:grid-cols-2">{biens.map((b) => <li key={b.id}><Link href={`/immobilier/${b.id}`} className="font-medium underline underline-offset-4">{b.titre}</Link>, {lieuBien(b)}, {prixBien(b)}</li>)}</ul></>
        : <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{biens.map((b, i) => <CarteBien key={b.id} b={b} prioritaire={i < 2} />)}</div>}
      {!carte && pages > 1 && (
        <nav aria-label="Pages" className="mt-10 flex items-center justify-center gap-4">
          {page > 1 && <LienBouton variante="secondaire" href={adresse({ page: String(page - 1) })}>Page précédente</LienBouton>}
          <span>Page {page} sur {pages}</span>
          {page < pages && <LienBouton variante="secondaire" href={adresse({ page: String(page + 1) })}>Page suivante</LienBouton>}
        </nav>
      )}
      {temoin && <p className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t-4 border-or bg-white p-5 text-lg"><span className="max-w-prose">Vous voulez vous faire une idée avant de vous déplacer ? Promenez-vous dans un immeuble en 3D, du jardin à l&apos;appartement.</span><LienBouton href="/visite-virtuelle?pour=location">Visiter un logement en 3D</LienBouton></p>}
    </div>
  );
}
