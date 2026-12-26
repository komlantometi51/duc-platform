import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { FormulaireRapport } from "@/components/chantier/formulaire-rapport";
import { Bloc, EnTetePage } from "@/components/ui/base";
import { lignes, type Recherche } from "@/lib/donnees";
import { aujourdhui, formaterDate } from "@/lib/format";
import type { Saisie } from "@/lib/hors-ligne";
import { STATUTS_RAPPORT } from "@/lib/libelles";
import { avoir } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";

export const metadata: Metadata = { title: "Rapport du soir" };
const texte = (n: number | string | null) => (n === null || Number(n) === 0 ? "" : String(Number(n)).replace(".", ","));
export default async function RapportDuSoir({ params, searchParams }: Recherche & { params: Promise<{ id: string }> }) {
  const { profil } = await avoir("employe", "chef"), { id } = await params, q = (await searchParams).jour, s = await supabaseServeur();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const jour = typeof q === "string" && /^\d{4}-\d{2}-\d{2}$/.test(q) ? q : aujourdhui();
  const chantier = lignes(await s.rpc("mes_chantiers")).find((c) => c.id === id);
  if (!chantier?.redige) redirect("/equipe/mon-chantier");
  const [equipe, stock, releves, { data: r }] = await Promise.all([
    s.rpc("equipe_du_jour", { chantier: id }), s.from("stock_chantier").select("id, nom, unite, quantite").eq("projet_id", id).order("nom"),
    s.from("releves_stock").select("stock_id, rapport_id, reste, compte, recu, utilise").eq("projet_id", id).lte("jour", jour).order("jour", { ascending: false }).order("created_at", { ascending: false }).limit(1000),
    s.from("rapports_soir").select("*").eq("projet_id", id).eq("jour", jour).maybeSingle(),
  ]);
  const retour = { href: "/espace/mon-chantier", label: "mon chantier" }, l = lignes(releves), miens = l.filter((x) => r && x.rapport_id === r.id);
  if (r && (r.statut === "VALIDE" || r.statut === "ENVOYE")) return <><EnTetePage retour={retour} titre={chantier.nom} /><Bloc titre={`Rapport du ${formaterDate(jour)} : ${STATUTS_RAPPORT.VALIDE.toLowerCase()}`}><p className="p-5 whitespace-pre-line">{r.travaux}</p></Bloc></>;
  const lignesStock = lignes(stock).map((x) => { const avant = l.find((y) => y.stock_id === x.id && (!r || y.rapport_id !== r.id)); return { id: x.id, nom: x.nom, unite: x.unite, avant: Number(avant ? (avant.compte ?? avant.reste) : 0), reste: Number(x.quantite) }; });
  const saisie: Saisie | null = r && {
    travaille: r.travaille, travaux: r.travaux, presents: r.presents, autres: texte(r.autres_presents), pannes: r.pannes ?? "", problemes: r.problemes ?? "", note: r.note_interne ?? "", photos: r.photos.map((chemin) => ({ chemin, envoyee: true })),
    manquants: (r.manquants as { nom: string; quantite: number | null; unite: string | null }[]).map((m) => ({ nom: m.nom, quantite: m.quantite === null ? (m.unite ?? "") : texte(m.quantite) })),
    materiaux: miens.map((m) => { const x = lignesStock.find((y) => y.id === m.stock_id); return { stock_id: m.stock_id, nom: x?.nom ?? "", unite: x?.unite ?? "", recu: texte(m.recu), utilise: texte(m.utilise), compte: m.compte === null ? "" : String(Number(m.compte)).replace(".", ",") }; }),
  };
  return <><EnTetePage retour={retour} titre={chantier.nom} texte="Remplissez ce que vous savez. Tout est gardé sur le téléphone au fur et à mesure." />
    <FormulaireRapport key={`${id}-${jour}-${r?.updated_at ?? ""}`} moi={profil.id} chantier={{ id, nom: chantier.nom }} jour={jour} equipe={lignes(equipe)} stock={lignesStock} existant={saisie && { saisie, statut: r!.statut as "A_RELIRE" | "A_CORRIGER", correction: r!.statut === "A_CORRIGER" ? r!.demande_correction : null }} /></>;
}
