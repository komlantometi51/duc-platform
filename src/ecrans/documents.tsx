import type { Metadata } from "next";
import { DeposerDocument, ListeDocuments } from "@/components/espace/documents";
import { Bloc, Bouton, EnTetePage, Pages } from "@/components/ui/base";
import { lignes, nomDe, optionsBiens, optionsClients, optionsDossiers, termes, type Recherche } from "@/lib/donnees";
import { STATUTS_DOCUMENT, TYPES_DOCUMENT } from "@/lib/libelles";
import { bornes, decouper, numero } from "@/lib/pages";
import { droits, exiger, maFiche } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";

export const metadata: Metadata = { title: "Documents" };
const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v) ? v : "");
export default async function Documents({ searchParams }: Recherche) {
  const profil = await exiger(), d = droits(profil), r = await searchParams, q = termes(r.q), page = numero(r.page), s = await supabaseServeur(), gere = !d.client && !d.employe;
  const type = typeof r.type === "string" && r.type in TYPES_DOCUMENT ? (r.type as keyof typeof TYPES_DOCUMENT) : "", statut = typeof r.statut === "string" && r.statut in STATUTS_DOCUMENT ? (r.statut as keyof typeof STATUTS_DOCUMENT) : "";
  const serie = uuid(r.serie), dossier = typeof r.dossier === "string" ? uuid(r.dossier.split(":").pop()) : "", tousBiens = d.immo || d.secretaire;
  let req = s.from("documents").select("*, projets(nom), clients(prenom, nom), biens(titre)").order("created_at", { ascending: false }).order("id").range(...bornes(page));
  if (serie) req = req.eq("serie", serie); else req = req.eq("derniere", true);
  if (type) req = req.eq("type", type);
  if (statut) req = req.eq("statut", statut);
  if (dossier) req = req.eq("dossier", dossier);
  if (q) req = req.ilike("nom", `%${q}%`);
  const [docs, projets, clients, biens, fiche] = await Promise.all([req, optionsDossiers(), tousBiens ? optionsClients() : [], tousBiens ? optionsBiens() : [], d.client ? maFiche() : null]);
  const { l, suite } = decouper(lignes(docs)), noms = new Map(projets.map((p) => [p.valeur, p.libelle]));
  const dossiers = [...projets.map((p) => ({ valeur: `projet:${p.valeur}`, libelle: `Chantier : ${p.libelle}` })), ...biens.map((b) => ({ valeur: `bien:${b.valeur}`, libelle: `Bien : ${b.libelle}` })), ...clients.map((c) => ({ valeur: `client:${c.valeur}`, libelle: `Client : ${c.libelle}` })), ...(fiche ? [{ valeur: `client:${fiche.id}`, libelle: "Mon dossier personnel" }] : [])];
  // Le chef du département immobilier ne range rien dans les chantiers.
  const depot = d.immo && !d.admin ? dossiers.filter((x) => !x.valeur.startsWith("projet")) : dossiers;
  const nomDossier = (x: (typeof l)[number]) => x.projet_id ? (x.projets?.nom ?? noms.get(x.projet_id) ?? "Chantier") : x.client_id ? (d.client ? "Mon dossier" : nomDe(x.clients)) : (x.biens?.titre ?? "Bien immobilier");
  const filtre = q || type || statut || dossier;
  return (
    <>
      <EnTetePage titre={serie ? "Versions du document" : "Documents"} retour={serie ? { href: "/espace/documents", label: "tous les documents" } : undefined} texte={serie ? "Toutes les versions sont gardées. La plus récente est affichée dans la liste générale." : gere ? "Plans, architecture, contrats, rapports et reçus. Le contenu de chaque fichier est contrôlé à l'arrivée." : "Les documents que l'équipe a partagés avec vous."} action={!serie && !d.employe && <DeposerDocument petit={false} dossiers={depot} gere={gere} />} />
      {!serie && <form className="mb-5 flex flex-wrap items-end gap-3"><label className="flex-1 basis-44">Nom du document<input name="q" defaultValue={q} className="champ mt-1" /></label>{dossiers.length > 1 && <label className="min-w-0 flex-1 basis-44">Chantier, bien ou client<select name="dossier" defaultValue={dossiers.find((x) => x.valeur.endsWith(dossier) && dossier)?.valeur ?? ""} className="champ mt-1"><option value="">Tous</option>{dossiers.map((x) => <option key={x.valeur} value={x.valeur}>{x.libelle}</option>)}</select></label>}<label className="flex-1 basis-36">Type<select name="type" defaultValue={type} className="champ mt-1"><option value="">Tous</option>{Object.entries(TYPES_DOCUMENT).map(([v, x]) => <option key={v} value={v}>{x}</option>)}</select></label>{!d.employe && <label className="flex-1 basis-36">Validation<select name="statut" defaultValue={statut} className="champ mt-1"><option value="">Toutes</option>{Object.entries(STATUTS_DOCUMENT).map(([v, x]) => <option key={v} value={v}>{x}</option>)}</select></label>}<Bouton type="submit" variante="secondaire">Filtrer</Bouton></form>}
      <Bloc><ListeDocuments documents={l.map((x) => ({ ...x, dossier_nom: nomDossier(x) }))} gere={gere} efface={!d.secretaire} versions={!!serie} moi={profil.id} vide={filtre ? "Aucun document ne correspond." : undefined} /></Bloc>
      <Pages base="/espace/documents" page={page} suite={suite} garder={{ q, type, statut, serie, dossier: typeof r.dossier === "string" ? r.dossier : undefined }} />
    </>
  );
}
