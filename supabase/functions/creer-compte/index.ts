// Comptes gérés par l'administrateur. Quatre actions :
// - inviter : lien d'activation à usage unique, la personne choisit son mot de passe ;
// - identifiant : compte du personnel sans e-mail, avec un mot de passe temporaire tiré au hasard, montré une seule fois ;
// - reinitialiser : nouveau mot de passe temporaire pour un membre du personnel ;
// - transfert : lien d'activation du futur propriétaire ; - effacer : données et fichiers de test, avant la remise.
// Le rôle, la double authentification et les droits de la personne qui appelle sont vérifiés ici, puis une deuxième fois par la base.
// Seules les adresses du site peuvent appeler cette fonction depuis un navigateur.
// SITE_URL (réglage de la fonction) complète la liste ; en local, n'importe quel port de la machine.
const SITES = [Deno.env.get("SITE_URL"), "https://duc-platform.vercel.app", "https://duc-platform-komlantometi51s-projects.vercel.app"]
  .filter((v): v is string => !!v).map((v) => v.replace(/\/$/, ""));
const permis = (o: string | null) =>
  o && (SITES.includes(o) || /^https:\/\/duc-platform-[a-z0-9-]+\.vercel\.app$/.test(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o)) ? o : SITES[0] ?? "";
const entetesDe = (req: Request) => ({
  "Access-Control-Allow-Origin": permis(req.headers.get("origin")),
  "Vary": "Origin",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
});

const url = Deno.env.get("SUPABASE_URL")!;
const cleService = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const service = { apikey: cleService, Authorization: `Bearer ${cleService}`, "Content-Type": "application/json" };
const PERSONNEL = ["CHEF_DEPARTEMENT", "CHEF_CHANTIER", "SECRETAIRE", "EMPLOYE"], ROLES = [...PERSONNEL, "CLIENT"];
/** Domaine réservé (RFC 2606) : aucun courrier ne peut y arriver. Le même que dans src/lib/identifiants.ts. */
const DOMAINE = "compte.invalid";
const court = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const UUID = /^[0-9a-f-]{36}$/i;
class Refus extends Error { constructor(message: string, public status = 400) { super(message); } }

const hasard = (n: number) => { const t = new Uint32Array(1), limite = Math.floor(2 ** 32 / n) * n; do crypto.getRandomValues(t); while (t[0] >= limite); return t[0] % n; };
/** Facile à dicter au téléphone : cinq syllabes et quatre chiffres. */
function motDePasse() {
  const s = Array.from({ length: 5 }, () => "bdfgklmnprstvz"[hasard(14)] + "aeiou"[hasard(5)]).join("");
  return `${s.slice(0, 6)}-${s.slice(6)}-${Array.from({ length: 4 }, () => hasard(10)).join("")}`;
}
const simplifier = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 18);
const lire = (chemin: string) => fetch(`${url}/rest/v1/${chemin}`, { headers: service }).then((r) => r.json());
async function auth(chemin: string, method: string, corps?: unknown) {
  const r = await fetch(`${url}/auth/v1/${chemin}`, { method, headers: service, body: corps ? JSON.stringify(corps) : undefined }), j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${chemin.split("/").slice(0, 2).join("/")} ${r.status} ${j.error_code ?? ""}`);
  return j;
}
async function lien(email: string, c: Record<string, unknown>) {
  const l = await auth("admin/generate_link", "POST", { type: "invite", email, data: { prenom: court(c.prenom, 80), nom: court(c.nom, 80), telephone: court(c.telephone, 30) } });
  if (!l.hashed_token) throw new Error("lien");
  return l.hashed_token as string;
}
/** Compte déjà présent mais jamais confirmé : on ne sait pas qui l'a créé, son mot de passe devient inconnu de tous. */
async function neutraliser(id: string) {
  const u = await auth(`admin/users/${id}`, "GET");
  if (u.email_confirmed_at) return false;
  await auth(`admin/users/${id}`, "PUT", { password: crypto.randomUUID() + crypto.randomUUID().slice(0, 30) });
  return true;
}
async function inviter(email: string, role: string, departement: string | null, moi: string) {
  const r = await fetch(`${url}/rest/v1/invitations?on_conflict=email`, { method: "POST", headers: { ...service, Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ email, role, departement, cree_par: moi, utilisee_le: null }) });
  if (!r.ok) throw new Error(`invitation ${r.status}`);
}
/** Fichiers d'un espace de stockage, dossier par dossier. */
async function fichiers(seau: string, prefixe = ""): Promise<string[]> {
  const sortie: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const l = await fetch(`${url}/storage/v1/object/list/${seau}`, { method: "POST", headers: service, body: JSON.stringify({ prefix: prefixe, limit: 1000, offset }) }).then((r) => r.json());
    if (!Array.isArray(l)) throw new Error(`liste ${seau}`);
    for (const x of l) if (x.id) sortie.push(prefixe + x.name); else sortie.push(...(await fichiers(seau, `${prefixe}${x.name}/`)));
    if (l.length < 1000) return sortie;
  }
}

Deno.serve(async (req: Request) => {
  // Les en-têtes dépendent de l'appelant : ils sont calculés pour chaque demande.
  const entetes = entetesDe(req);
  const repondre = (corps: unknown, status = 200) => new Response(JSON.stringify(corps), { status, headers: entetes });
  if (req.method === "OPTIONS") return new Response("ok", { headers: entetes });
  if (req.method !== "POST") return repondre({ erreur: "Méthode non autorisée." }, 405);
  try {
    const jeton = req.headers.get("Authorization") ?? "", session = { apikey: Deno.env.get("SUPABASE_ANON_KEY")!, Authorization: jeton, "Content-Type": "application/json" };
    const qui = await fetch(`${url}/auth/v1/user`, { headers: session });
    const moi = qui.ok ? (await qui.json()).id as string : null;
    if (!moi) return repondre({ erreur: "Connectez-vous." }, 401);
    // Le jeton vient d'être validé par le serveur d'authentification : son contenu est sûr.
    const niveau = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(jeton.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")), (x) => x.charCodeAt(0)))).aal;
    const fiche = (await lire(`profils?id=eq.${moi}&select=role,actif`))[0];
    if (fiche?.role !== "ADMIN" || !fiche.actif || niveau !== "aal2") return repondre({ erreur: "Action réservée à l'administrateur, avec la double authentification." }, 403);
    /** Appel de la base avec la session de l'administrateur : ses droits sont contrôlés une deuxième fois. */
    const appeler = async (f: string, corps: unknown) => { const r = await fetch(`${url}/rest/v1/rpc/${f}`, { method: "POST", headers: session, body: JSON.stringify(corps) }); if (!r.ok) { const e = await r.json().catch(() => ({})); if (["42501", "23514", "P0001"].includes(e.code)) throw new Refus(e.message, 409); throw new Error(`${f} ${r.status}`); } };

    const c = await req.json().catch(() => ({})), action = court(c.action, 20) || "inviter";
    const role = court(c.role, 30), departement = role === "CHEF_DEPARTEMENT" ? court(c.departement, 20) : null;
    const verifierRole = (liste: string[]) => { if (!liste.includes(role) || (role === "CHEF_DEPARTEMENT" && !["BTP", "IMMOBILIER"].includes(departement!))) throw new Refus("Rôle invalide."); };

    if (action === "inviter" || action === "transfert") {
      const email = court(c.email, 200).toLowerCase();
      if (!/^[^@\s"',()]+@[^@\s"',()]+\.[^@\s"',()]+$/.test(email) || email.endsWith(".invalid")) throw new Refus("Adresse e-mail invalide.");
      const existant = (await lire(`profils?email=eq.${encodeURIComponent(email)}&select=id`))[0];
      if (action === "transfert") {
        // La préparation du transfert (code récent exigé) est faite et journalisée par la base.
        await appeler("demarrer_transfert", { courriel: email });
        if (existant && !(await neutraliser(existant.id))) return repondre({ jeton: null });
        return repondre({ jeton: await lien(email, c) });
      }
      verifierRole(ROLES);
      if (existant) {
        if (!(await neutraliser(existant.id))) throw new Refus("Cette adresse a déjà un compte actif. Changez plutôt son rôle dans la liste.", 409);
        if (court(c.nom, 80)) await fetch(`${url}/rest/v1/profils?id=eq.${existant.id}`, { method: "PATCH", headers: service, body: JSON.stringify({ prenom: court(c.prenom, 80), nom: court(c.nom, 80), telephone: court(c.telephone, 30) || null }) });
      }
      await inviter(email, role, departement, moi);
      return repondre({ jeton: await lien(email, c) });
    }

    if (action === "identifiant") {
      verifierRole(PERSONNEL);
      const prenom = court(c.prenom, 80), nom = court(c.nom, 80), employe = court(c.employe_id, 40) || null;
      if (!prenom || !nom || (employe && !UUID.test(employe))) throw new Refus("Prénom et nom sont obligatoires.");
      const base = [simplifier(prenom), simplifier(nom)].filter(Boolean).join(".") || "equipe";
      const pris = new Set((await lire(`profils?identifiant=like.${encodeURIComponent(base)}*&select=identifiant`)).map((x: { identifiant: string }) => x.identifiant));
      let identifiant = base.length < 3 ? `${base}-duc` : base; for (let n = 2; pris.has(identifiant); n++) identifiant = `${base}${n}`;
      const email = `${identifiant}@${DOMAINE}`, passe = motDePasse();
      await inviter(email, role, departement, moi);
      const u = await auth("admin/users", "POST", { email, password: passe, email_confirm: true, user_metadata: { prenom, nom, telephone: court(c.telephone, 30) } });
      try { await appeler("marquer_temporaire", { compte: u.id, identifiant, employe }); }
      catch (e) { await auth(`admin/users/${u.id}`, "DELETE").catch(() => {}); throw e; }
      return repondre({ identifiant, motDePasse: passe });
    }

    if (action === "reinitialiser") {
      const id = court(c.id, 40); if (!UUID.test(id)) throw new Refus("Compte inconnu.");
      const p = (await lire(`profils?id=eq.${id}&select=role,identifiant,email,actif`))[0];
      if (!p || !PERSONNEL.includes(p.role)) throw new Refus("Seuls les comptes du personnel se réinitialisent ici. Un client utilise « Mot de passe oublié ».", 403);
      if (!p.actif) throw new Refus("Réactivez d'abord ce compte.", 409);
      const passe = motDePasse();
      await auth(`admin/users/${id}`, "PUT", { password: passe, email_confirm: true });
      await appeler("marquer_temporaire", { compte: id });
      return repondre({ identifiant: p.identifiant ?? p.email, motDePasse: passe });
    }

    if (action === "effacer") {
      const garder = c.garder_vitrine === true;
      await appeler("effacer_donnees_test", { phrase: court(c.phrase, 60), garder_vitrine: garder });
      const gardees = new Set((await lire("visites?select=id")).map((v: { id: string }) => v.id));
      for (const seau of ["documents", "messages", "photos-chantier", "visites", "vitrine"]) {
        const l = (await fichiers(seau)).filter((f) => !(garder && seau === "vitrine" && !f.startsWith("biens/")) && !(seau === "visites" && gardees.has(f.split("/")[0])));
        for (let i = 0; i < l.length; i += 200) { const r = await fetch(`${url}/storage/v1/object/${seau}`, { method: "DELETE", headers: service, body: JSON.stringify({ prefixes: l.slice(i, i + 200) }) }); if (!r.ok) throw new Error(`fichiers ${seau} ${r.status}`); }
      }
      return repondre({ ok: true });
    }
    return repondre({ erreur: "Action inconnue." }, 400);
  } catch (e) {
    if (e instanceof Refus) return repondre({ erreur: e.message }, e.status);
    console.error("creer-compte", e instanceof Error ? e.message : "erreur");
    return repondre({ erreur: "L'opération n'a pas abouti. Réessayez." }, 500);
  }
});
