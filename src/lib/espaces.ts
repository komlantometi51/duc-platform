import type { Database } from "@/lib/base.types";
/** Les espaces du site. Chaque page existe seulement dans les espaces où elle a un sens. */
export type Espace = "admin" | "equipe" | "client" | "location";
export const NOMS_ESPACES: Record<Espace, string> = { admin: "Espace administrateur", equipe: "Espace équipe", client: "Espace client", location: "Espace location" };
type Appartenance = { role: Database["public"]["Enums"]["role_utilisateur"]; espace_client: boolean; espace_location: boolean };
/** Les espaces d'une personne, le premier étant celui où elle arrive. Seule la base décide : le bouton choisi à l'inscription n'est qu'une demande. */
export function espacesDe(p: Appartenance): [Espace, ...Espace[]] {
  if (p.role === "ADMIN") return ["admin"];
  if (p.role !== "CLIENT") return ["equipe"];
  const miens: Espace[] = [...(p.espace_client ? (["client"] as const) : []), ...(p.espace_location ? (["location"] as const) : [])];
  // Un compte sans aucun accès garde l'espace client : personne ne se retrouve enfermé dehors.
  return miens.length ? (miens as [Espace, ...Espace[]]) : ["client"];
}
const COMMUNES = ["", "messages", "annonces", "notifications", "profil", "documents"];
const CHANTIER = ["chantiers", "chantiers/[id]", "factures", "factures/[id]"];
const GESTION = ["taches", "calendrier", "equipes", "equipes/[id]", "moyens", "carte", "biens", "contrats", "demandes", "clients", "clients/[id]", "finances"];
export const PAGES: Record<Espace, string[]> = {
  admin: [...COMMUNES, ...CHANTIER, ...GESTION, "rapports", "rapports/[id]", "realisations", "visites", "comptes", "journal", "parametres", "remise"],
  equipe: [...COMMUNES, ...CHANTIER, ...GESTION, "mon-chantier", "rapport-du-soir", "rapport-du-soir/[id]"],
  client: [...COMMUNES, ...CHANTIER, "rapports", "mon-immobilier", "paiements"],
  location: [...COMMUNES, "logements", "visites", "mon-bail", "loyers"],
};
const ESPACES = Object.keys(NOMS_ESPACES) as Espace[];
const estEspace = (s: string | undefined): s is Espace => ESPACES.includes(s as Espace);
/** Les liens du code et des notifications commencent par « /espace » : ils mènent à la même page dans l'espace où l'on se trouve. */
export function dansEspace(href: string, chemin: string) {
  const ici = chemin.split("/")[1];
  // Les notifications d'avant les trois espaces gardent l'ancien nom de la page.
  return estEspace(ici) ? href.replace("/espace/mon-travail", "/espace/mon-chantier").replace(/^\/espace(?=[/?#]|$)/, `/${ici}`) : href;
}
const connue = (espace: Espace, page: string, id: string | undefined) =>
  id !== undefined ? PAGES[espace].includes(`${page}/[id]`) && /^[0-9a-f-]{36}$/i.test(id) : PAGES[espace].includes(page);
/** Adresse « /espace/… » vers l'espace de la personne. Une page absente de ses espaces mène à son accueil. */
export function aiguiller(espaces: [Espace, ...Espace[]], morceaux: string[]) {
  const [page = "", id] = morceaux[0] === "mon-travail" ? ["mon-chantier"] : morceaux;
  // Avec deux espaces, la page ouverte décide : le bail ouvre l'espace location, le chantier l'espace client.
  const espace = espaces.find((e) => connue(e, page, id));
  if (!espace) return `/${espaces[0]}`;
  return `/${[espace, page, id].filter(Boolean).join("/")}`;
}
