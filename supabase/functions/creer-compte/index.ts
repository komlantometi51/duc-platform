// Crée un compte et renvoie à l'administrateur un lien d'activation à usage unique.
// Aucun mot de passe n'est fixé : la personne choisit le sien en ouvrant le lien.
// Le rôle ADMIN de la personne qui appelle est vérifié ici avant toute action ; son rôle ne s'applique qu'après activation.
const entetes = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const repondre = (corps: unknown, status = 200) => new Response(JSON.stringify(corps), { status, headers: entetes });
const url = Deno.env.get("SUPABASE_URL")!;
const cleService = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const service = { apikey: cleService, Authorization: `Bearer ${cleService}`, "Content-Type": "application/json" };
const ROLES = ["ADMIN", "CHEF_DEPARTEMENT", "CHEF_CHANTIER", "SECRETAIRE", "EMPLOYE", "CLIENT"];
const court = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: entetes });
  if (req.method !== "POST") return repondre({ erreur: "Méthode non autorisée." }, 405);
  try {
    const session = { apikey: Deno.env.get("SUPABASE_ANON_KEY")!, Authorization: req.headers.get("Authorization") ?? "", "Content-Type": "application/json" };
    const qui = await fetch(`${url}/auth/v1/user`, { headers: session });
    const moi = qui.ok ? (await qui.json()).id : null;
    if (!moi) return repondre({ erreur: "Connectez-vous." }, 401);
    const fiche = await fetch(`${url}/rest/v1/profils?id=eq.${moi}&select=role,actif`, { headers: service }).then((r) => r.json());
    if (fiche[0]?.role !== "ADMIN" || !fiche[0].actif) return repondre({ erreur: "Action réservée à un administrateur." }, 403);

    const c = await req.json().catch(() => ({}));
    const email = court(c.email, 200).toLowerCase(), role = court(c.role, 30), departement = role === "CHEF_DEPARTEMENT" ? court(c.departement, 20) : null;
    if (!/^[^@\s"',()]+@[^@\s"',()]+\.[^@\s"',()]+$/.test(email)) return repondre({ erreur: "Adresse e-mail invalide." }, 400);
    if (!ROLES.includes(role) || (role === "CHEF_DEPARTEMENT" && !["BTP", "IMMOBILIER"].includes(departement!))) return repondre({ erreur: "Rôle invalide." }, 400);

    // Un compte déjà activé garde son mot de passe : jamais de lien qui permettrait d'entrer à la place de quelqu'un.
    const existants = await fetch(`${url}/rest/v1/profils?email=eq.${encodeURIComponent(email)}&select=id`, { headers: service }).then((r) => r.json());
    if (existants[0]) {
      const u = await fetch(`${url}/auth/v1/admin/users/${existants[0].id}`, { headers: service }).then((r) => r.json());
      if (u.email_confirmed_at) return repondre({ erreur: "Cette adresse a déjà un compte actif. Changez plutôt son rôle dans la liste." }, 409);
      // Compte commencé mais jamais confirmé : on ne sait pas qui l'a créé, son mot de passe est donc remplacé par une valeur inconnue de tous.
      const maj = await fetch(`${url}/auth/v1/admin/users/${existants[0].id}`, { method: "PUT", headers: service, body: JSON.stringify({ password: crypto.randomUUID() + crypto.randomUUID().slice(0, 30) }) });
      if (!maj.ok) throw new Error(`mot de passe ${maj.status}`);
      if (court(c.nom, 80)) await fetch(`${url}/rest/v1/profils?id=eq.${existants[0].id}`, { method: "PATCH", headers: service, body: JSON.stringify({ prenom: court(c.prenom, 80), nom: court(c.nom, 80), telephone: court(c.telephone, 30) || null }) });
    }
    const invitation = await fetch(`${url}/rest/v1/invitations?on_conflict=email`, {
      method: "POST", headers: { ...service, Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ email, role, departement, cree_par: moi, utilisee_le: null }),
    });
    if (!invitation.ok) throw new Error(`invitation ${invitation.status}`);

    const lien = await fetch(`${url}/auth/v1/admin/generate_link`, {
      method: "POST", headers: service,
      body: JSON.stringify({ type: "invite", email, data: { prenom: court(c.prenom, 80), nom: court(c.nom, 80), telephone: court(c.telephone, 30) } }),
    });
    const l = await lien.json();
    if (!lien.ok || !l.hashed_token) throw new Error(`lien ${lien.status}`);
    return repondre({ jeton: l.hashed_token });
  } catch (e) {
    console.error("creer-compte", e instanceof Error ? e.message : "erreur");
    return repondre({ erreur: "Création impossible pour le moment. Réessayez." }, 500);
  }
});
