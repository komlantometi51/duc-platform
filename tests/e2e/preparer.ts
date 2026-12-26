import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import pg from "pg";
import { compte, fil, filPrive, local, service, type Compte } from "../aide";

/** Crée, dans la base LOCALE seulement, une personne par rôle et un jeu de données complet. */
export default async function preparer() {
  const s = service();
  const [admin, btp, immo, chef, secretaire, ouvrier, client, locataire, proprio, acheteur, autre] = await Promise.all([
    compte("Afi", "ADMIN"), compte("Bruno", "CHEF_DEPARTEMENT", "BTP"), compte("Ines", "CHEF_DEPARTEMENT", "IMMOBILIER"), compte("Koffi", "CHEF_CHANTIER"), compte("Sena", "SECRETAIRE"), compte("Yao", "EMPLOYE"),
    compte("Claire", "CLIENT"), compte("Luc", "CLIENT"), compte("Paul", "CLIENT"), compte("Awa", "CLIENT"), compte("Omar", "CLIENT"),
  ]);
  const creer = async (c: Compte, table: string, v: object) => { const { data, error } = await c.c.from(table).insert(v).select("id").single(); if (error) throw new Error(`${table} : ${error.message}`); return data.id as string; };
  const jour = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), mois = `${jour(0).slice(0, 7)}-01`;
  const image = (r: number, v: number, b: number) => sharp({ create: { width: 900, height: 675, channels: 3, background: { r, g: v, b } } }).webp().toBuffer();
  const photo = async (seau: string, dossier: string, im: Buffer) => { const chemin = `${dossier}/${crypto.randomUUID()}.webp`; const { error } = await s.storage.from(seau).upload(chemin, im, { contentType: "image/webp" }); if (error) throw error; return chemin; };

  const chantier = await creer(admin, "projets", { nom: "Villa d'essai", type_projet: "Villa", client_id: client.fiche, conducteur_id: chef.id, statut: "EN_COURS", budget_total: 45000000, localisation: "Agoè, Lomé", latitude: 6.23, longitude: 1.2, date_debut: jour(-60), date_livraison: jour(120), description: "Chantier fictif utilisé par les tests." });
  const chantier2 = await creer(admin, "projets", { nom: "Chantier d'un autre client", client_id: autre.fiche, statut: "EN_COURS", budget_total: 1000 });
  for (const [i, [nom, statut]] of [["Fondations", "TERMINE"], ["Élévation des murs", "EN_COURS"], ["Toiture", "A_VENIR"]].entries()) await creer(admin, "jalons", { projet_id: chantier, nom, statut, ordre: i + 1, date_prevue: jour(-30 + i * 40) });
  await creer(admin, "depenses", { projet_id: chantier, libelle: "Ciment et fer à béton", categorie: "Matériaux", montant: 3200000, fournisseur: "Fournisseur fictif" });
  await creer(admin, "materiaux", { projet_id: chantier, nom: "Ciment", quantite: 120, unite: "sacs", statut: "RECU" });
  const visite = await creer(chef, "rapports", { projet_id: chantier, date_visite: jour(-3), contenu: "Les fondations sont terminées.\nLe ferraillage des poteaux est conforme aux plans.", photos: [await photo("photos-chantier", chantier, await image(120, 130, 140))] });
  { const { error } = await admin.c.from("rapports").update({ envoye_le: new Date().toISOString() }).eq("id", visite); if (error) throw error; }
  const ciment = await creer(chef, "stock_chantier", { projet_id: chantier, nom: "Ciment", unite: "sacs", seuil_alerte: 20 });
  await creer(chef, "releves_stock", { stock_id: ciment, projet_id: chantier, jour: jour(-10), recu: 100 });
  await creer(admin, "stock", { nom: "Fer à béton 12 mm", unite: "barres", quantite: 8, seuil_alerte: 50, prix_unitaire: 6500 });
  const machine = await creer(admin, "machines", { type: "Bétonnière", projet_id: chantier, cout_journalier: 25000, prochaine_maintenance: jour(-2) });
  const employe = await creer(admin, "employes", { prenom: "Yao", nom: "Test", specialite: "Maçon", profil_id: ouvrier.id });
  await creer(admin, "affectations", { employe_id: employe, projet_id: chantier, fonction: "Maçonnerie" });
  await creer(chef, "taches", { titre: "Couler la dalle du premier niveau", projet_id: chantier, employe_id: employe, echeance: jour(5), priorite: "HAUTE" });
  await creer(admin, "paies", { employe_id: employe, projet_id: chantier, periode: mois, montant: 95000, mode: "MOBILE_MONEY" });

  // Un rapport d'hier, envoyé au client : les pages de chaque espace ont quelque chose à montrer.
  const soir = await chef.c.rpc("envoyer_rapport_soir", { r: { projet_id: chantier, jour: jour(-1), travaille: true, travaux: "Pose des parpaings du premier niveau", presents: [employe], autres_presents: 1, note_interne: "Prévoir une prime", materiaux: [{ stock_id: ciment, nom: "Ciment", recu: 0, utilise: 20 }], manquants: [{ nom: "Gravier", quantite: 5, unite: "m³" }] } }); if (soir.error) throw soir.error;
  for (const r of [await admin.c.rpc("relire_rapport", { rapport: soir.data, valide: true }), await admin.c.rpc("envoyer_au_client", { rapport: soir.data, texte: "Les murs du premier niveau avancent.", points: "", avec_materiaux: true, avec_effectif: true, photos: [] })]) if (r.error) throw r.error;
  await creer(chef, "interventions_machine", { machine_id: machine, genre: "PANNE", description: "Courroie cassée" });
  await creer(admin, "employes", { prenom: "Edem", nom: "Libre", specialite: "Plombier" });

  const appartement = await creer(immo, "biens", { titre: "Appartement lumineux à Bè", type: "APPARTEMENT", mode: "LOCATION", ville: "Lomé", zone: "Bè", loyer_mensuel: 150000, superficie: 85, chambres: 2, proprietaire_id: proprio.fiche, publie: false });
  const terrain = await creer(immo, "biens", { titre: "Terrain à Baguida", type: "TERRAIN", mode: "VENTE", ville: "Lomé", zone: "Baguida", prix_vente: 12000000, superficie: 600, proprietaire_id: proprio.fiche, publie: false });
  const maison = await creer(immo, "biens", { titre: "Maison familiale à Adidogomé", type: "MAISON", mode: "LOCATION", ville: "Lomé", zone: "Adidogomé", loyer_mensuel: 250000, superficie: 180, chambres: 4, latitude: 6.19, longitude: 1.16, description: "Annonce fictive utilisée par les tests.", publie: true, photos: [await photo("vitrine", "biens", await image(83, 101, 116))] });
  await creer(immo, "contrats_gestion", { bien_id: appartement, pourcentage: 10, date_debut: jour(-200), date_fin: jour(165) });
  await creer(immo, "baux", { bien_id: appartement, locataire_id: locataire.fiche, loyer_mensuel: 150000, caution: 300000, date_debut: jour(-90) });
  const vente = await creer(immo, "ventes", { bien_id: terrain, acheteur_id: acheteur.fiche, prix: 12000000 });
  await creer(immo, "paiements", { nature: "ACHAT", vente_id: vente, montant: 4000000, mode: "VIREMENT" });
  for (const type of ["DEVIS", "FACTURE"]) {
    const f = await creer(admin, "factures", { type, projet_id: chantier, objet: type === "DEVIS" ? "Lot électricité" : "Gros œuvre, première tranche", tva_taux: 18, date_echeance: jour(20) });
    await creer(admin, "lignes_facture", { facture_id: f, designation: "Fourniture et pose", quantite: 1, prix_unitaire: 2500000, ordre: 1 });
    const { error } = await admin.c.from("factures").update({ statut: "EN_ATTENTE" }).eq("id", f); if (error) throw error;
  }
  // Un candidat à la location : il s'est inscrit par le bouton « Location », il n'a pas encore de bail.
  const candidat = await compte("Rita", "CLIENT");
  { const { error } = await s.from("profils").update({ espace_client: false, espace_location: true }).eq("id", candidat.id); if (error) throw error; }
  await creer(candidat, "demandes_immo", { bien_id: maison, utilisateur_id: candidat.id, message: "Bonjour, je souhaite visiter la maison familiale à Adidogomé." });
  await creer(admin, "annonces", { titre: "Réunion de chantier", contenu: "Rendez-vous lundi à 8 h au bureau.", audience: "PERSONNEL" });
  await creer(admin, "messages", { conversation_id: await filPrive(admin, client), contenu: "Bonjour, votre devis est disponible." });
  await creer(chef, "messages", { conversation_id: await fil(chantier), contenu: "Les fondations sont terminées." });
  // Les compteurs antispam sont remis à zéro : sinon les essais précédents bloquent le formulaire de contact.
  { const db = new pg.Client(local().DB_URL); await db.connect(); await db.query("delete from private.tentatives"); await db.end(); }
  mkdirSync("test-results", { recursive: true });
  const e = (c: Compte) => c.email;
  writeFileSync("tests/e2e/.donnees.json", JSON.stringify({ admin: e(admin), btp: e(btp), immo: e(immo), chef: e(chef), secretaire: e(secretaire), ouvrier: e(ouvrier), chantier2, appartement, secretaireId: secretaire.id, client: e(client), candidat: e(candidat), locataire: e(locataire), proprio: e(proprio), acheteur: e(acheteur), autre: e(autre), chantier, maison, soir: soir.data }, null, 1));
}
