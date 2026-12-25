// Contrôle le contenu réel d'un document ou d'une pièce jointe (signature du fichier).
// Un fichier conforme devient téléchargeable ; un fichier trompeur est supprimé.
// Sans dépendance externe : seulement les adresses REST et Storage de Supabase.
import { correspond } from "./signature.ts";

const entetes = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const repondre = (corps: unknown, status = 200) => new Response(JSON.stringify(corps), { status, headers: entetes });

const url = Deno.env.get("SUPABASE_URL")!;
const cleService = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const service = { apikey: cleService, Authorization: `Bearer ${cleService}` };

// Table et espace de stockage de chaque sorte de fichier.
const SORTES = { document: { table: "documents", espace: "documents" }, piece: { table: "pieces_jointes", espace: "messages" } } as const;
type Sorte = (typeof SORTES)[keyof typeof SORTES];

async function supprimer(s: Sorte, id: string, chemin: string) {
  await fetch(`${url}/storage/v1/object/${s.espace}/${chemin}`, { method: "DELETE", headers: service });
  await fetch(`${url}/rest/v1/${s.table}?id=eq.${id}`, { method: "DELETE", headers: service });
}

Deno.serve(async (req: Request) => {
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

    const fichier = await fetch(`${url}/storage/v1/object/${s.espace}/${doc.chemin}`, { headers: service });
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
