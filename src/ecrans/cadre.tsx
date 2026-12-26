import type { Metadata } from "next";
import { Navigation, type Groupe } from "@/components/espace/navigation";
import { RetourHaut } from "@/components/effets/effets";
import { EnvoiEnAttente } from "@/components/chantier/envoi-en-attente";
import { lireFils, nomDe } from "@/lib/donnees";
import { DEPARTEMENTS, ROLES } from "@/lib/libelles";
import { NOMS_ESPACES, PAGES, espacesDe, type Espace } from "@/lib/espaces";
import { droits, exigerEspace, maFiche } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";

export const metadonnees = (e: Espace): Metadata => ({ title: { default: NOMS_ESPACES[e], template: "%s | DUC Ingénierie" }, robots: { index: false, follow: false } });

/** Cadre commun à tous les espaces : menu, notifications et contenu. */
export async function Cadre({ espace, children }: { espace: Espace; children: React.ReactNode }) {
  const profil = await exigerEspace(espace), d = droits(profil), s = await supabaseServeur();
  const [{ count }, fils, annonces, lues, fiche, relire, chantiers] = await Promise.all([
    s.from("notifications").select("id", { count: "exact", head: true }).eq("lu", false),
    lireFils(), s.from("annonces").select("id, auteur_id").gte("created_at", profil.created_at).order("created_at", { ascending: false }).limit(50), s.from("lectures_annonces").select("annonce_id").order("lu_le", { ascending: false }).limit(200), d.client ? maFiche() : null,
    d.admin ? s.from("rapports_soir").select("id", { count: "exact", head: true }).eq("statut", "A_RELIRE") : null, d.employe || d.chef ? s.rpc("mes_chantiers") : null,
  ]);
  const loc = espace === "location";
  const visites = loc ? (await s.from("demandes_immo").select("id", { count: "exact", head: true }).eq("utilisateur_id", profil.id).eq("statut", "NOUVELLE")).count ?? 0 : 0;
  const redige = (chantiers?.data ?? []).filter((x) => x.redige), aFaire = redige.filter((x) => x.statut === "EN_COURS" && !x.rapport).length + redige.filter((x) => x.correction).length;
  const nonLus = fils.reduce((n, f) => n + f.nonLus, 0);
  const vues = new Set((lues.data ?? []).map((x) => x.annonce_id)), nouvelles = (annonces.data ?? []).filter((a) => a.auteur_id !== profil.id && !vues.has(a.id)).length;
  type Lien = [boolean, string, string, number?];
  const groupe = (titre: string | undefined, liens: Lien[]): Groupe => ({ titre, liens: liens.filter(([v, href]) => v && PAGES[espace].includes(href.slice(1))).map(([, href, label, compte]) => ({ href: `/${espace}${href}`, label, compte })) });
  const groupes = [
    groupe(undefined, [[true, "", "Tableau de bord"], [d.employe || d.chef, "/mon-chantier", "Mon chantier"], [redige.length > 0, "/rapport-du-soir", "Rapport du soir", aFaire], [true, "/messages", "Messagerie", nonLus], [true, "/annonces", "Annonces", nouvelles], [d.personnel, "/taches", "Tâches"], [d.personnel, "/calendrier", "Calendrier"]]),
    groupe("Chantiers", [[d.encadreBtp || d.client, "/chantiers", d.client ? "Mes chantiers" : "Chantiers"], [d.admin, "/rapports", "Rapports du soir", relire?.count ?? 0], [d.client, "/rapports", "Rapports de chantier"], [d.encadreBtp, "/equipes", "Personnel et affectations"], [d.encadreBtp, "/moyens", "Stocks et machines"], [d.encadreBtp, "/carte", "Localisation"]]),
    groupe("Immobilier", [[d.immo, "/biens", "Parc immobilier"], [d.immo, "/contrats", "Contrats, baux et ventes"], [d.immo, "/demandes", "Demandes reçues"], [d.client && !!fiche?.types.some((t) => t !== "MAITRE_OUVRAGE"), "/mon-immobilier", "Mes biens et mon bail"]]),
    groupe("Mon logement", [[loc, "/logements", "Logements à louer"], [loc, "/visites", "Mes demandes de visite", visites], [loc, "/mon-bail", "Mon logement et mon bail"], [loc, "/loyers", "Mes loyers"]]),
    groupe(loc ? "Mes papiers" : "Gestion", [[d.btp || d.immo, "/clients", "Registre des clients"], [d.immo || d.secretaire, "/finances", d.secretaire ? "Paiements" : "Finances"], [d.client, "/paiements", "Mes paiements"], [d.encadreBtp || d.client, "/factures", "Devis et factures"], [true, "/documents", "Documents"]]),
    groupe("Administration", [[d.admin, "/realisations", "Réalisations publiées"], [d.admin, "/visites", "Visites virtuelles"], [d.admin, "/comptes", "Comptes et rôles"], [d.admin, "/journal", "Journal des actions"], [d.admin, "/parametres", "Paramètres"], [d.admin, "/remise", "Remise du site"]]),
  ].filter((g) => g.liens.length);
  const role = loc ? "Locataire ou candidat à la location" : ROLES[profil.role] + (profil.departement ? `, ${DEPARTEMENTS[profil.departement]}` : "");
  // Une personne qui a les deux profils passe d'un espace à l'autre sans se reconnecter.
  const second = espacesDe(profil).find((e) => e !== espace);
  const autre = second ? { href: `/${second}`, label: `Aller à l'${NOMS_ESPACES[second].toLowerCase()}` } : undefined;
  return (
    <div className="relative lg:flex">
      {espace === "equipe" && <EnvoiEnAttente moi={profil.id} />}
      <Navigation accueil={`/${espace}`} espace={NOMS_ESPACES[espace]} groupes={groupes} moi={profil.id} nom={nomDe(profil)} role={role} notifications={count ?? 0} autre={autre} />
      <main id="contenu" tabIndex={-1} className="min-w-0 flex-1 px-4 py-6 outline-none sm:px-8 lg:py-9"><div className="mx-auto max-w-[80rem]">{children}</div></main>
      <RetourHaut />
    </div>
  );
}
