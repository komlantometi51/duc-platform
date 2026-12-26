import { test } from "vitest"; import { appendFileSync, writeFileSync } from "node:fs"; import pg from "pg";
import { compte, service, visiteur, local, fil, filPrive, MOT_DE_PASSE, type Compte } from "../aide";
const J = "test-results/attaques.txt"; writeFileSync(J, "");
const note = (n: string, r: unknown) => appendFileSync(J, `${n} => ${typeof r === "string" ? r : JSON.stringify(r)}\n`);
const PDF = new Blob(["%PDF-1.4\n%essai\n"], { type: "application/pdf" });
const jeton = async (c: Compte) => (await c.c.auth.getSession()).data.session!.access_token;
const verifier = async (c: Compte, id: string, sorte = "document") => { const r = await fetch(`${local().API_URL}/functions/v1/verifier-fichier`, { method: "POST", headers: { Authorization: `Bearer ${await jeton(c)}`, apikey: local().PUBLISHABLE_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ id, sorte }) }); return `${r.status} ${await r.text()}`; };
const e = (r: { error: unknown; data?: unknown }) => { const x = r.error as { code?: string; message?: string } | null; return x ? `REFUS ${x.code ?? ""} ${x.message}` : `OK ${JSON.stringify(r.data)?.slice(0, 160)}`; };
test("attaques", async () => {
  const s = service(), [admin, chef, pirate, victime, btp, ouvrier, sec] = await Promise.all([compte("Adm", "ADMIN"), compte("Chef", "CHEF_CHANTIER"), compte("Pirate", "CLIENT"), compte("Victime", "CLIENT"), compte("Btp", "CHEF_DEPARTEMENT", "BTP"), compte("Ouvrier", "EMPLOYE"), compte("Sec", "SECRETAIRE")]);
  // --- 1. chemin de fichier utilisé avec la clé maîtresse
  const p = await pirate.c.from("projets").insert({ nom: "Projet du pirate", client_id: pirate.fiche, statut: "NOUVELLE_DEMANDE", budget_total: 1 }).select("id").single(); note("pirate crée une demande de projet (normal)", e(p));
  const pid = p.data!.id as string;
  const cible = await s.from("clients").insert({ nom: "CIBLE-AUDIT", prenom: "x" }).select("id").single();
  const piege = async (chemin: string, mime = "application/pdf") => { const d = await pirate.c.from("documents").insert({ projet_id: pid, nom: "x", chemin, mime, lecteurs: ["CLIENT"] }).select("id").single(); if (d.error) return e(d); return `${await verifier(pirate, d.data.id)}`; };
  note("1a chemin piégé vers la table clients", await piege(`${pid}/../../../../../rest/v1/clients?id=eq.${cible.data!.id}&x=`)); 
  note("1a la fiche CIBLE existe encore ?", (await s.from("clients").select("id").eq("id", cible.data!.id)).data);
  const v2 = await s.auth.admin.createUser({ email: `cible-${Date.now()}@test.local`, password: MOT_DE_PASSE, email_confirm: true });
  note("1b chemin piégé vers la suppression d'un compte", await piege(`${pid}/../../../../../auth/v1/admin/users/${v2.data.user!.id}`));
  note("1b le compte cible existe encore ?", (await s.auth.admin.getUserById(v2.data.user!.id)).data.user ? "oui" : "NON, SUPPRIMÉ");
  const pv = await s.from("projets").insert({ nom: "Projet victime", client_id: victime.fiche, conducteur_id: chef.id }).select("id").single(), fv = `${pv.data!.id}/${crypto.randomUUID()}.jpg`;
  await s.storage.from("documents").upload(fv, new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0])], { type: "image/jpeg" }), { contentType: "image/jpeg" });
  note("1c chemin piégé vers le fichier d'un autre client", await piege(`${pid}/../${fv}`)); note("1c le fichier de la victime existe encore ?", (await s.storage.from("documents").download(fv)).data ? "oui" : "NON, SUPPRIMÉ");
  // --- 2. contenu remplacé après contrôle ; extension choisie
  const ch = `${pid}/${crypto.randomUUID()}.pdf`; await pirate.c.storage.from("documents").upload(ch, PDF, { contentType: "application/pdf" });
  const d2 = await pirate.c.from("documents").insert({ projet_id: pid, nom: "contrat", chemin: ch, mime: "application/pdf" }).select("id").single(); note("2 contrôle du vrai PDF", await verifier(pirate, d2.data!.id));
  note("2 suppression du fichier contrôlé", e(await pirate.c.storage.from("documents").remove([ch]))); note("2 remplacement par un programme", e(await pirate.c.storage.from("documents").upload(ch, new Blob(["MZ programme"]), { contentType: "application/pdf" })));
  note("2 ce que l'administrateur télécharge", await (await admin.c.storage.from("documents").download(ch)).data?.text() ?? "rien"); note("2 toujours marqué vérifié ?", (await admin.c.from("documents").select("verifie").eq("id", d2.data!.id).single()).data);
  const bat = `${pid}/${crypto.randomUUID()}.bat`; note("2b dépôt .bat", e(await pirate.c.storage.from("documents").upload(bat, new Blob(["%PDF-\r\n@echo pirate"], { type: "application/pdf" }), { contentType: "application/pdf" })));
  const db = await pirate.c.from("documents").insert({ projet_id: pid, nom: "facture", chemin: bat, mime: "application/pdf" }).select("id").single(); note("2b .bat accepté par le contrôle", db.error ? e(db) : await verifier(pirate, db.data.id));
  const c1 = await filPrive(pirate, admin), pj = `${c1}/${crypto.randomUUID()}.pdf`; await pirate.c.storage.from("messages").upload(pj, PDF, { contentType: "application/pdf" }); const p1 = await pirate.c.from("pieces_jointes").insert({ conversation_id: c1, nom: "a.pdf", chemin: pj, mime: "application/pdf" }).select("id").single(); await verifier(pirate, p1.data!.id, "piece");
  note("2c message avec pièce", e(await pirate.c.from("messages").insert({ conversation_id: c1, contenu: "voir", piece_id: p1.data!.id }).select("id").single())); note("2c retrait", e(await pirate.c.storage.from("messages").remove([pj]))); note("2c remplacement", e(await pirate.c.storage.from("messages").upload(pj, new Blob(["MZ"]), { contentType: "application/pdf" })));
  // --- 3. rôle et compte
  for (const [n, c] of [["client", pirate], ["ouvrier", ouvrier], ["chef", chef], ["secrétaire", sec], ["chef dép.", btp]] as const) {
    note(`3 ${n} se nomme administrateur`, e(await c.c.from("profils").update({ role: "ADMIN" }).eq("id", c.id).select("role")));
    note(`3 ${n} change le rôle d'un autre`, e(await c.c.from("profils").update({ role: "CHEF_CHANTIER" }).eq("id", victime.id).select("role")));
    note(`3 ${n} invite un administrateur`, e(await c.c.from("invitations").insert({ email: "p@test.local", role: "ADMIN" })));
    note(`3 ${n} efface les données`, e(await c.c.rpc("effacer_donnees_test", { phrase: "EFFACER LES DONNÉES DE TEST", garder_vitrine: false }))); note(`3 ${n} demande un transfert`, e(await c.c.rpc("demarrer_transfert", { courriel: pirate.email })));
  }
  for (const col of [{ mot_de_passe_temporaire: false }, { identifiant: "admin" }, { email: "a@b.c" }]) note(`3 client modifie ${Object.keys(col)[0]}`, e(await pirate.c.from("profils").update(col).eq("id", pirate.id)));
  const a1 = visiteur(); await a1.auth.signInWithPassword({ email: admin.email, password: MOT_DE_PASSE });
  note("3 admin sans code lit les clients", e(await a1.from("clients").select("id"))); note("3 admin sans code ajoute un autre téléphone", e(await a1.auth.mfa.enroll({ factorType: "totp", friendlyName: "x" + Date.now() }))); note("3 admin sans code change le mot de passe", e(await a1.auth.updateUser({ password: "Nouveau-2026-xx" })));
  note("3 admin sans code change l'adresse", e(await a1.auth.updateUser({ email: `x${Date.now()}@test.local` })));
  const su = visiteur(), r = await su.auth.signUp({ email: `role-${Date.now()}@test.local`, password: "Pirate-2026-x", options: { data: { role: "ADMIN", prenom: "<img src=x onerror=alert(1)>" } } }); note("3 inscription en demandant ADMIN", { erreur: r.error?.message, role: (await s.from("profils").select("role").eq("id", r.data.user!.id).single()).data, session: !!r.data.session });
  note("3 mot de passe simple", (await visiteur().auth.signUp({ email: `f${Date.now()}@test.local`, password: "aaaaaaaaaa" })).error?.message ?? "ACCEPTÉ"); note("3 mot de passe très connu Password123", (await visiteur().auth.signUp({ email: `g${Date.now()}@test.local`, password: "Password123" })).error?.message ?? "ACCEPTÉ");
  note("3 changement de mot de passe sans redonner l'ancien", e(await victime.c.auth.updateUser({ password: "Autre-mot-2026" })));
  // --- 4. données d'un autre
  await s.from("depenses").insert({ projet_id: pv.data!.id, libelle: "Ciment secret", montant: 5 }); const cv = await filPrive(victime, admin); await victime.c.from("messages").insert({ conversation_id: cv, contenu: "secret de la victime" });
  for (const [n, c] of [["autre client", pirate], ["admin", admin], ["btp", btp], ["ouvrier", ouvrier], ["secrétaire", sec]] as const) {
    note(`4 ${n} : chantier de la victime`, e(await c.c.from("projets").select("id").eq("id", pv.data!.id))); note(`4 ${n} : dépenses`, e(await c.c.from("depenses").select("libelle").eq("projet_id", pv.data!.id)));
    if (n !== "admin") { note(`4 ${n} : message privé`, e(await c.c.from("messages").select("contenu").eq("conversation_id", cv))); note(`4 ${n} : écrire dans le fil privé`, e(await c.c.from("messages").insert({ conversation_id: cv, contenu: "x" }))); }
  }
  const c3 = await filPrive(victime, sec); await victime.c.from("messages").insert({ conversation_id: c3, contenu: "privé secrétaire" }); note("4 admin lit un fil privé entre deux autres", e(await admin.c.from("messages").select("contenu").eq("conversation_id", c3)));
  note("4 pirate : fil du chantier victime", e(await pirate.c.from("messages").insert({ conversation_id: await fil(pv.data!.id), contenu: "x" }))); note("4 pirate dépose dans le dossier victime", e(await pirate.c.storage.from("documents").upload(`${pv.data!.id}/z.pdf`, PDF, { contentType: "application/pdf" })));
  note("4 pirate liste le dossier victime", e(await pirate.c.storage.from("documents").list(pv.data!.id))); note("4 pirate crée un chantier au nom de la victime", e(await pirate.c.from("projets").insert({ nom: "xx", client_id: victime.fiche, statut: "NOUVELLE_DEMANDE" })));
  note("4 pirate usurpe l'auteur d'un message", e(await pirate.c.from("messages").insert({ conversation_id: c1, contenu: "y", auteur_id: admin.id, auteur_nom: "Direction" }).select("auteur_nom").single()));
  note("4 pirate demande avec un gros budget / statut EN_COURS", e(await pirate.c.from("projets").insert({ nom: "yy", client_id: pirate.fiche, statut: "EN_COURS" })));
  // --- 5. ancien employé devenu client
  const emp = await s.from("employes").insert({ prenom: "O", nom: "Ex", specialite: "maçon", profil_id: ouvrier.id }).select("id").single(); await s.from("affectations").insert({ employe_id: emp.data!.id, projet_id: pv.data!.id, fonction: "maçon" }); await chef.c.from("messages").insert({ conversation_id: await fil(pv.data!.id, "EQUIPE"), contenu: "message d'équipe" });
  await s.from("profils").update({ role: "CLIENT" }).eq("id", ouvrier.id); note("5 ex-employé devenu CLIENT lit le groupe d'équipe", e(await ouvrier.c.from("messages").select("contenu").eq("conversation_id", await fil(pv.data!.id, "EQUIPE"))));
  // --- 6. le client voit-il des noms, des notes internes
  await s.from("rapports").insert({ projet_id: pv.data!.id, date_visite: "2026-12-20", contenu: "Visite numéro un", auteur_id: chef.id }); note("6 client lit une visite non envoyée / envoyée (colonnes)", e(await victime.c.from("rapports").select("*").eq("projet_id", pv.data!.id)));
  for (const t of ["rapports_soir", "main_oeuvre", "employes", "paies", "solvabilites", "journal", "stock_chantier", "affectations"]) note(`6 client lit ${t}`, e(await victime.c.from(t).select("*").limit(3)));
  const bien = await s.from("biens").insert({ titre: "Bien", type: "MAISON", mode: "VENTE", prix_vente: 1, ville: "Lomé", publie: true, proprietaire_id: victime.fiche }).select("id").single(); note("6 un client lit le propriétaire d'un bien publié", e(await pirate.c.from("biens").select("proprietaire_id").eq("id", bien.data!.id)));
  // --- 7. limites
  const bf: string[] = []; const db2 = new pg.Client(local().DB_URL); await db2.connect(); for (let i = 0; i < 40; i++) bf.push(String((await visiteur().auth.signInWithPassword({ email: victime.email, password: "faux" + i })).error?.status)); note("7 40 mauvais mots de passe de suite (base locale, limites relevées pour les tests)", bf.join(","));
  const co: string[] = []; for (let i = 0; i < 7; i++) co.push((await visiteur("203.0.113." + (Date.now() % 250)).from("contacts").insert({ nom: "Aa", email: "a@b.co", sujet: "aa", message: "0123456789" })).error?.message ?? "ok"); note("7 formulaire de contact 7 fois", co);
  note("7 visiteur lit les messages de contact", e(await visiteur().from("contacts").select("*")));
  const gros = "x".repeat(3_000_000); const px = await s.from("projets").insert({ nom: "gros", conducteur_id: chef.id, statut: "EN_COURS" }).select("id").single(); note("7 rapport du soir de 3 Mo dans « manquants »", e(await chef.c.rpc("envoyer_rapport_soir", { r: { projet_id: px.data!.id, jour: new Date().toISOString().slice(0, 10), travaux: "abcdef", manquants: [{ nom: "a", z: gros }] } })));
  // --- 8. fonctions Edge
  for (const [n, h] of [["sans jeton", {}], ["clé publique", { Authorization: `Bearer ${local().PUBLISHABLE_KEY}` }], ["client", { Authorization: `Bearer ${await jeton(pirate)}` }], ["admin sans code", { Authorization: `Bearer ${(await a1.auth.getSession()).data.session?.access_token}` }]] as const) for (const action of ["inviter", "reinitialiser", "effacer"]) { const q = await fetch(`${local().API_URL}/functions/v1/creer-compte`, { method: "POST", headers: { ...h, apikey: local().PUBLISHABLE_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ action, email: "z@z.zz", role: "CLIENT", id: victime.id, phrase: "EFFACER LES DONNÉES DE TEST" }) }); note(`8 creer-compte ${action}, ${n}`, `${q.status} ${(await q.text()).slice(0, 90)}`); }
  await db2.end();
}, 170000);
