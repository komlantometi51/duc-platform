import type { Metadata } from "next";
import { DeposerDocument, ListeDocuments } from "@/components/espace/documents";
import { Bloc, Bouton, EnTetePage } from "@/components/ui/base";
import { lignes, nomDe, optionsClients, optionsProjets, termes, type Recherche } from "@/lib/donnees";
import { STATUTS_DOCUMENT, TYPES_DOCUMENT } from "@/lib/libelles";
import { avoir, maFiche } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";

export const metadata: Metadata = { title: "Documents" };
export default async function Documents({ searchParams }: Recherche) {
  const { profil, d } = await avoir("admin", "btp", "immo", "chef", "client"), r = await searchParams, q = termes(r.q), s = await supabaseServeur();
  const type = typeof r.type === "string" && r.type in TYPES_DOCUMENT ? (r.type as keyof typeof TYPES_DOCUMENT) : "", statut = typeof r.statut === "string" && r.statut in STATUTS_DOCUMENT ? (r.statut as keyof typeof STATUTS_DOCUMENT) : "";
  let req = s.from("documents").select("*, projets(nom), clients(prenom, nom)").order("created_at", { ascending: false }).limit(300);
  if (type) req = req.eq("type", type);
  if (statut) req = req.eq("statut", statut);
  if (q) req = req.ilike("nom", `%${q}%`);
  const [docs, projets, clients, fiche] = await Promise.all([req, optionsProjets(), d.immo ? optionsClients() : [], d.client ? maFiche() : null]);
  const dossiers = [...projets.map((p) => ({ valeur: `projet:${p.valeur}`, libelle: `Chantier : ${p.libelle}` })), ...clients.map((c) => ({ valeur: `client:${c.valeur}`, libelle: `Client : ${c.libelle}` })), ...(fiche ? [{ valeur: `client:${fiche.id}`, libelle: "Mon dossier personnel" }] : [])];
  return (
    <>
      <EnTetePage titre="Documents" texte="Plans, baux, devis, reçus et comptes-rendus. Le contenu de chaque fichier est contrôlé à l'arrivée." action={<DeposerDocument petit={false} dossiers={d.immo && !d.admin ? dossiers.filter((x) => x.valeur.startsWith("client")) : dossiers} gere={!d.client} />} />
      <form className="mb-5 flex flex-wrap items-end gap-3"><label className="flex-1 basis-52">Nom du document<input name="q" defaultValue={q} className="champ mt-1" /></label><label className="flex-1 basis-40">Type<select name="type" defaultValue={type} className="champ mt-1"><option value="">Tous</option>{Object.entries(TYPES_DOCUMENT).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label><label className="flex-1 basis-40">Validation<select name="statut" defaultValue={statut} className="champ mt-1"><option value="">Toutes</option>{Object.entries(STATUTS_DOCUMENT).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label><Bouton type="submit" variante="secondaire">Filtrer</Bouton></form>
      <Bloc><ListeDocuments documents={lignes(docs).map((x) => ({ ...x, dossier_nom: x.projets?.nom ?? (d.client ? "Mon dossier" : nomDe(x.clients)) }))} gere={!d.client} moi={profil.id} vide={q || type || statut ? "Aucun document ne correspond." : undefined} /></Bloc>
    </>
  );
}
