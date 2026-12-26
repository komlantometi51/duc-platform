import type { Metadata } from "next";
import { Navigation, type Groupe } from "@/components/espace/navigation";
import { lireFils, nomDe } from "@/lib/donnees";
import { DEPARTEMENTS, ROLES } from "@/lib/libelles";
import { droits, exiger, maFiche } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";

export const metadata: Metadata = { title: { default: "Mon espace", template: "%s | DUC Ingénierie" }, robots: { index: false, follow: false } };

export default async function Espace({ children }: { children: React.ReactNode }) {
  const profil = await exiger(), d = droits(profil), s = await supabaseServeur();
  const [{ count }, fils, annonces, lues, fiche] = await Promise.all([
    s.from("notifications").select("id", { count: "exact", head: true }).eq("lu", false),
    lireFils(), s.from("annonces").select("id, auteur_id").gte("created_at", profil.created_at).order("created_at", { ascending: false }).limit(50), s.from("lectures_annonces").select("annonce_id").order("lu_le", { ascending: false }).limit(200), d.client ? maFiche() : null,
  ]);
  const nonLus = fils.reduce((n, f) => n + f.nonLus, 0);
  const vues = new Set((lues.data ?? []).map((x) => x.annonce_id)), nouvelles = (annonces.data ?? []).filter((a) => a.auteur_id !== profil.id && !vues.has(a.id)).length;
  type Lien = [boolean, string, string, number?];
  const groupe = (titre: string | undefined, liens: Lien[]): Groupe => ({ titre, liens: liens.filter(([v]) => v).map(([, href, label, compte]) => ({ href: `/espace${href}`, label, compte })) });
  const groupes = [
    groupe(undefined, [[true, "", "Tableau de bord"], [d.employe, "/mon-travail", "Mon travail"], [true, "/messages", "Messagerie", nonLus], [true, "/annonces", "Annonces", nouvelles], [d.personnel, "/taches", "Tâches"], [d.personnel, "/calendrier", "Calendrier"]]),
    groupe("Chantiers", [[d.encadreBtp || d.client, "/chantiers", d.client ? "Mes chantiers" : "Chantiers"], [d.encadreBtp, "/equipes", "Personnel et affectations"], [d.encadreBtp, "/moyens", "Stocks et machines"], [d.encadreBtp, "/carte", "Localisation"]]),
    groupe("Immobilier", [[d.immo, "/biens", "Parc immobilier"], [d.immo, "/contrats", "Contrats, baux et ventes"], [d.immo, "/demandes", "Demandes reçues"], [d.client && !!fiche?.types.some((t) => t !== "MAITRE_OUVRAGE"), "/mon-immobilier", "Mes biens et mon bail"]]),
    groupe("Gestion", [[d.btp || d.immo, "/clients", "Registre des clients"], [d.immo || d.secretaire, "/finances", d.secretaire ? "Paiements" : "Finances"], [d.client, "/paiements", "Mes paiements"], [d.encadreBtp || d.client, "/factures", "Devis et factures"], [true, "/documents", "Documents"]]),
    groupe("Administration", [[d.admin, "/realisations", "Réalisations publiées"], [d.admin, "/visites", "Visites virtuelles"], [d.admin, "/comptes", "Comptes et rôles"], [d.admin, "/journal", "Journal des actions"], [d.admin, "/parametres", "Paramètres"]]),
  ].filter((g) => g.liens.length);
  const role = ROLES[profil.role] + (profil.departement ? `, ${DEPARTEMENTS[profil.departement]}` : "");
  return (
    <div className="lg:flex">
      <Navigation groupes={groupes} moi={profil.id} nom={nomDe(profil)} role={role} notifications={count ?? 0} />
      <main id="contenu" tabIndex={-1} className="min-w-0 flex-1 px-4 py-6 outline-none sm:px-8 lg:py-9"><div className="mx-auto max-w-[80rem]">{children}</div></main>
    </div>
  );
}
