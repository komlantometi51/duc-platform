import type { Metadata } from "next";
import { champsFacture } from "@/components/espace/champs";
import { FormRecherche, Lien } from "@/components/espace/morceaux";
import { Bloc, EnTetePage, LienBouton, Onglets, Pages, Statut, Tableau } from "@/components/ui/base";
import { BoutonFormulaire } from "@/components/ui/formulaire";
import { choix, lignes, nomDe, optionsProjets, termes, type Recherche } from "@/lib/donnees";
import { fcfa, formaterDate } from "@/lib/format";
import { STATUTS_FACTURE } from "@/lib/libelles";
import { bornes, decouper, numero } from "@/lib/pages";
import { avoir } from "@/lib/session";
import { lireParametres } from "@/lib/supabase/public";
import { supabaseServeur } from "@/lib/supabase/serveur";

export const metadata: Metadata = { title: "Devis et factures" };
export default async function Factures({ searchParams }: Recherche) {
  const { d } = await avoir("encadreBtp", "client"), r = await searchParams, vue = choix(r.onglet, ["DEVIS", "FACTURE"] as const), q = termes(r.q), page = numero(r.page), s = await supabaseServeur();
  let req = s.from("factures").select("id, numero, objet, date_emission, statut, total_ttc, projets(nom, clients(prenom, nom))").eq("type", vue).order("created_at", { ascending: false }).order("id").range(...bornes(page));
  if (q) req = req.or(`numero.ilike.*${q}*,objet.ilike.*${q}*`);
  const [factures, projets, p] = await Promise.all([req, d.admin ? optionsProjets() : [], d.admin ? lireParametres() : null]);
  const { l, suite } = decouper(lignes(factures));
  return (
    <>
      <EnTetePage titre="Devis et factures" action={d.admin && <BoutonFormulaire ressource="factures" champs={champsFacture(projets, p?.tva_taux)} valeurs={{ type: vue }} titre="Nouveau devis ou facture" bouton="Créer le brouillon" vers="/espace/factures/">Nouveau devis ou facture</BoutonFormulaire>} />
      <Onglets base="/espace/factures" actif={vue} onglets={[["DEVIS", "Devis"], ["FACTURE", "Factures"]]} />
      <FormRecherche valeur={q} label="Numéro ou objet" caches={{ onglet: vue }} />
      <Bloc><Tableau legende={vue === "DEVIS" ? "Devis" : "Factures"} lignes={l} vide={q ? "Rien ne correspond à cette recherche." : vue === "DEVIS" ? "Aucun devis pour le moment." : "Aucune facture pour le moment."} colonnes={[
        { titre: "Numéro", cellule: (x) => <Lien href={`/espace/factures/${x.id}`}>{x.numero ?? "Brouillon"}</Lien> }, { titre: "Objet", cellule: (x) => x.objet }, { titre: "Chantier", cellule: (x) => <>{x.projets?.nom}{!d.client && <span className="block text-sm text-ardoise-fonce">{nomDe(x.projets?.clients, "Sans client")}</span>}</> }, { titre: "Date", cellule: (x) => formaterDate(x.date_emission) },
        { titre: "Statut", cellule: (x) => <Statut code={x.statut} libelles={STATUTS_FACTURE} /> }, { titre: "Total TTC", nombre: true, cellule: (x) => fcfa(x.total_ttc) }]} actions={(x) => x.statut !== "BROUILLON" && <LienBouton petit variante="secondaire" href={`/api/factures/${x.id}/pdf`} prefetch={false}>PDF</LienBouton>} /></Bloc>
      <Pages base="/espace/factures" page={page} suite={suite} garder={{ onglet: vue, q }} />
    </>
  );
}
