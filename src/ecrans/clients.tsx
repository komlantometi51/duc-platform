import type { Metadata } from "next";
import { champsClient } from "@/components/espace/champs";
import { FormRecherche, Lien } from "@/components/espace/morceaux";
import { Bloc, EnTetePage, Onglets, Pages, Statut, Tableau } from "@/components/ui/base";
import { BoutonFormulaire } from "@/components/ui/formulaire";
import { choix, lignes, nomDe, termes, type Recherche } from "@/lib/donnees";
import { SOLVABILITES, TYPES_CLIENT, libelle } from "@/lib/libelles";
import { bornes, decouper, numero } from "@/lib/pages";
import { avoir } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";

export const metadata: Metadata = { title: "Registre des clients" };
export default async function Clients({ searchParams }: Recherche) {
  const { d } = await avoir("btp", "immo"), r = await searchParams, vue = d.immo ? choix(r.onglet, ["TOUS", "MAITRE_OUVRAGE", "PROPRIETAIRE", "LOCATAIRE", "ACHETEUR"] as const) : "TOUS", q = termes(r.q), page = numero(r.page), s = await supabaseServeur();
  let req = s.from("clients").select("*, solvabilites(niveau)").order("nom").order("id").range(...bornes(page));
  if (vue !== "TOUS") req = req.contains("types", [vue]);
  if (q) req = req.or(`nom.ilike.*${q}*,prenom.ilike.*${q}*,telephone.ilike.*${q}*,email.ilike.*${q}*`);
  const { l, suite } = decouper(lignes(await req)), champs = d.immo ? champsClient : champsClient.slice(1);
  return (
    <>
      <EnTetePage titre="Registre des clients" texte="Une même personne peut être maître d'ouvrage, propriétaire, locataire et acheteur." action={<BoutonFormulaire ressource="clients" fixes={d.immo ? undefined : { types: "MAITRE_OUVRAGE" }} champs={champs} titre="Nouveau client" vers="/espace/clients/">Ajouter un client</BoutonFormulaire>} />
      {d.immo && <Onglets base="/espace/clients" actif={vue} onglets={[["TOUS", "Tous"], ["MAITRE_OUVRAGE", "Maîtres d'ouvrage"], ["PROPRIETAIRE", "Propriétaires"], ["LOCATAIRE", "Locataires"], ["ACHETEUR", "Acheteurs"]]} />}
      <FormRecherche valeur={q} label="Nom, téléphone ou e-mail" caches={{ onglet: vue }} />
      <Bloc><Tableau legende="Clients" lignes={l} vide={q || vue !== "TOUS" ? "Aucun client dans cette liste." : "Le registre est vide."} colonnes={[
        { titre: "Client", cellule: (c) => <Lien href={`/espace/clients/${c.id}`}>{nomDe(c)}</Lien> }, { titre: "Profil", cellule: (c) => c.types.map((t) => libelle(TYPES_CLIENT, t)).join(", ") || "Non précisé" }, { titre: "Téléphone", cellule: (c) => c.telephone || "Non renseigné" }, { titre: "E-mail", cellule: (c) => c.email || "Non renseigné" },
        ...(d.immo ? [{ titre: "Solvabilité", cellule: (c: (typeof l)[number]) => <Statut code={c.solvabilites?.niveau ?? "NON_EVALUEE"} libelles={SOLVABILITES} /> }] : []), { titre: "Accès en ligne", cellule: (c) => c.profil_id ? "Oui" : "Non" }]} /></Bloc>
      <Pages base="/espace/clients" page={page} suite={suite} garder={{ onglet: vue, q }} />
    </>
  );
}
