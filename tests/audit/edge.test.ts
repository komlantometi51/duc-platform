// Deuxième barrière : même si une fiche piégée existait déjà dans la base, la fonction Edge ne doit plus
// construire d'adresse avec son chemin. La fiche est créée ici avec la clé maîtresse, ce qu'un client ne peut plus faire.
import { expect, test } from "vitest";
import { compte, service, local, MOT_DE_PASSE, type Compte } from "../aide";
const jeton = async (c: Compte) => (await c.c.auth.getSession()).data.session!.access_token;
const verifier = async (c: Compte, id: string) => { const r = await fetch(`${local().API_URL}/functions/v1/verifier-fichier`, { method: "POST", headers: { Authorization: `Bearer ${await jeton(c)}`, apikey: local().PUBLISHABLE_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ id, sorte: "document" }) }); return `${r.status} ${(await r.text()).slice(0, 80)}`; };

test("fonction Edge", async () => {
  const s = service(), pirate = await compte("Pirate2", "CLIENT");
  const p = await s.from("projets").insert({ nom: "Chantier d'essai Edge", client_id: pirate.fiche, statut: "NOUVELLE_DEMANDE" }).select("id").single();
  const pid = p.data!.id as string;
  const cible = await s.auth.admin.createUser({ email: `cible-edge-${Date.now()}@test.local`, password: MOT_DE_PASSE, email_confirm: true });
  const cid = cible.data.user!.id;
  // Fiche piégée déposée directement dans la base, comme si elle venait d'une ancienne faille.
  const piege = async (chemin: string, mime = "application/pdf") => {
    const d = await s.from("documents").insert({ projet_id: pid, nom: "x", chemin, mime, lecteurs: ["CLIENT"], depose_par: pirate.id }).select("id").single();
    if (d.error) return `fiche refusée : ${d.error.message}`;
    return await verifier(pirate, d.data.id);
  };
  const refuse = async (r: Promise<string>) => expect(await r).toMatch(/^422 |^fiche refusée/);
  await refuse(piege(`${pid}/../../../../../auth/v1/admin/users/${cid}`));
  expect((await s.auth.admin.getUserById(cid)).data.user?.id).toBe(cid);
  const f = `${pid}/${crypto.randomUUID()}.jpg`;
  await s.storage.from("documents").upload(f, new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0])], { type: "image/jpeg" }), { contentType: "image/jpeg" });
  await refuse(piege(`${pid}/../${f}`));
  expect((await s.storage.from("documents").download(f)).data).toBeTruthy();
  await refuse(piege(`${pid}/${crypto.randomUUID()}.bat`));
  await refuse(piege(`${pid}/${crypto.randomUUID()}.pdf`, "image/png"));
  // Un vrai fichier, lui, passe toujours.
  const bon = `${pid}/${crypto.randomUUID()}.pdf`;
  await s.storage.from("documents").upload(bon, new Blob(["%PDF-1.4\n"], { type: "application/pdf" }), { contentType: "application/pdf" });
  expect(await piege(bon)).toMatch(/^200 .*"verifie":true/);
  await s.auth.admin.deleteUser(cid).catch(() => {});
}, 120000);
