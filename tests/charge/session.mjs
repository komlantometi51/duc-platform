// Sessions des comptes fictifs, au format des cookies de @supabase/ssr. Base LOCALE seulement.
import { readFileSync } from "node:fs";
export const acces = JSON.parse(readFileSync(new URL("./.acces.json", import.meta.url), "utf8"));
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(acces.api)) throw new Error("Refusé : base locale seulement.");
export const SITE = process.env.SITE ?? "http://localhost:3100";
export async function connecter(email) {
  const r = await fetch(`${acces.api}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: acces.cle, "content-type": "application/json" }, body: JSON.stringify({ email, password: acces.secret }) });
  if (!r.ok) throw new Error(`connexion ${email} : ${r.status} ${await r.text()}`);
  const session = await r.json(), v = `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`;
  const nom = "sb-127-auth-token", cookie = v.length <= 3180 ? `${nom}=${v}` : v.match(/.{1,3180}/g).map((x, i) => `${nom}.${i}=${x}`).join("; ");
  return { session, cookie, entetes: { apikey: acces.cle, authorization: `Bearer ${session.access_token}`, "content-type": "application/json" } };
}
export const PAGES = {
  client1: ["/client", "/client/chantiers", "/client/messages", "/client/annonces", "/client/documents", "/client/factures", "/client/paiements", "/client/rapports", "/client/notifications"],
  location1: ["/location", "/location/logements", "/location/mon-bail", "/location/loyers", "/location/messages"],
  employe1: ["/equipe", "/equipe/mon-chantier", "/equipe/messages", "/equipe/taches", "/equipe/annonces", "/equipe/calendrier"],
  chef1: ["/equipe", "/equipe/chantiers", "/equipe/equipes", "/equipe/moyens", "/equipe/messages", "/equipe/carte", "/equipe/factures", "/equipe/documents", "/equipe/rapport-du-soir"],
  btp1: ["/equipe", "/equipe/chantiers", "/equipe/equipes", "/equipe/moyens", "/equipe/messages", "/equipe/clients", "/equipe/factures", "/equipe/documents"],
  immo1: ["/equipe", "/equipe/biens", "/equipe/contrats", "/equipe/demandes", "/equipe/finances", "/equipe/messages", "/equipe/clients", "/equipe/documents"],
  secretaire1: ["/equipe", "/equipe/documents", "/equipe/finances", "/equipe/messages", "/equipe/annonces"],
};
export const PUBLIQUES = ["/", "/services", "/immobilier", "/realisations", "/tour", "/visite-virtuelle", "/contact", "/connexion", "/connexion?profil=client", "/inscription", "/mentions-legales"];
