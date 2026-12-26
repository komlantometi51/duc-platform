// Contrôle le contenu réel d'un document ou d'une pièce jointe (signature du fichier).
// Un fichier conforme devient téléchargeable ; un fichier trompeur est supprimé.
// Sans dépendance externe : seulement les adresses REST et Storage de Supabase.
import { correspond } from "./signature.ts";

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
const service = { apikey: cleService, Authorization: `Bearer ${cleService}` };

// Table et espace de stockage de chaque sorte de fichier.
const SORTES = { document: { table: "documents", espace: "documents" }, piece: { table: "pieces_jointes", espace: "messages" } } as const;
type Sorte = (typeof SORTES)[keyof typeof SORTES];

// Un seul dossier (un identifiant), un nom simple, une extension connue : le chemin ne peut pas sortir
// de son dossier ni viser une autre adresse du serveur. Même règle que private.chemin_valide() dans la base.
const CHEMIN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[a-z0-9][a-z0-9._-]{0,120}\.(pdf|jpg|jpeg|png|webp|docx|xlsx)$/;
/** Le type annoncé doit correspondre à l'extension du nom, sinon « facture.bat » passerait pour un PDF. */
const TYPES: Record<string, string> = {
  pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};
const adresse = (espace: string, chemin: string) => `${url}/storage/v1/object/${espace}/${chemin.split("/").map(encodeURIComponent).join("/")}`;
const oublier = (s: Sorte, id: string) => fetch(`${url}/rest/v1/${s.table}?id=eq.${id}`, { method: "DELETE", headers: service });

async function supprimer(s: Sorte, id: string, chemin: string) {
  await fetch(adresse(s.espace, chemin), { method: "DELETE", headers: service });
  await oublier(s, id);
}

Deno.serve(async (req: Request) => {
  // Les en-têtes dépendent de l'appelant : ils sont calculés pour chaque demande.
  const entetes = entetesDe(req);
  const repondre = (corps: unknown, status = 200) => new Response(JSON.stringify(corps), { status, headers: entetes });
  if (req.method === "OPTIONS") return new Response("ok", { headers: entetes });
  if (req.method !== "POST") return repondre({ erreur: "Méthode non autorisée." }, 405);
  try {
    const { id, sorte = "document" } = await req.json().catch(() => ({}));
    if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) return repondre({ erreur: "Identifiant invalide." }, 400);
    if (sorte !== "document" && sorte !== "piece") return repondre({ erreur: "Fichier inconnu." }, 400);
    const s = SORTES[sorte as keyof typeof SORTES];

    // Lecture avec les droits de la personne connectée : impossible de viser le document d'un autre.
    const lecture = await fetch(`${url}/rest/v1/${s.table}?id=eq.${id}&select=id,chemin,mime,verifie`, {
      headers: { apikey: Deno.env.get("SUPABASE_ANON_KEY")!, Authorization: req.headers.get("Authorization") ?? "" },
    });
    const doc = lecture.ok ? (await lecture.json())[0] : null;
    if (!doc) return repondre({ erreur: "Document introuvable." }, 404);
    if (doc.verifie) return repondre({ verifie: true });
    // Chemin ou type douteux : la fiche est retirée, et aucune adresse n'est construite avec ce chemin.
    const bas = String(doc.chemin ?? "").toLowerCase();
    if (!CHEMIN.test(bas) || TYPES[bas.split(".").pop()!] !== doc.mime) {
      await oublier(s, id);
      return repondre({ verifie: false, erreur: "Ce fichier n'est pas accepté. Déposez un PDF, une image, un .docx ou un .xlsx." }, 422);
    }

    const fichier = await fetch(adresse(s.espace, doc.chemin), { headers: service });
    if (fichier.status >= 500) throw new Error(`stockage ${fichier.status}`);
    if (!fichier.ok) {
      await supprimer(s, id, doc.chemin);
      return repondre({ verifie: false, erreur: "Le fichier n'a pas été reçu. Déposez-le à nouveau." }, 422);
    }
    const octets = new Uint8Array(await fichier.arrayBuffer());
    if (!correspond(octets, doc.mime)) {
      await supprimer(s, id, doc.chemin);
      return repondre({ verifie: false, erreur: "Le contenu du fichier ne correspond pas à son type. Il a été supprimé." }, 422);
    }
    const maj = await fetch(`${url}/rest/v1/${s.table}?id=eq.${id}`, {
      method: "PATCH", headers: { ...service, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ verifie: true, taille: octets.length }),
    });
    if (!maj.ok) throw new Error(`mise à jour ${maj.status}`);
    return repondre({ verifie: true });
  } catch (e) {
    console.error("verifier-fichier", e);
    return repondre({ erreur: "Contrôle impossible pour le moment." }, 500);
  }
});
