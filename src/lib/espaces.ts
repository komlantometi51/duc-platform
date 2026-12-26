import type { Database } from "@/lib/base.types";
/** Les trois espaces du site. Chaque page existe seulement dans les espaces où elle a un sens. */
export type Espace = "admin" | "equipe" | "client";
export const NOMS_ESPACES: Record<Espace, string> = { admin: "Espace administrateur", equipe: "Espace équipe", client: "Espace client" };
export const espaceDuRole = (r: Database["public"]["Enums"]["role_utilisateur"]): Espace => (r === "ADMIN" ? "admin" : r === "CLIENT" ? "client" : "equipe");
const COMMUNES = ["", "messages", "annonces", "notifications", "profil", "documents", "chantiers", "chantiers/[id]", "factures", "factures/[id]"];
const GESTION = ["taches", "calendrier", "equipes", "equipes/[id]", "moyens", "carte", "biens", "contrats", "demandes", "clients", "clients/[id]", "finances"];
export const PAGES: Record<Espace, string[]> = {
  admin: [...COMMUNES, ...GESTION, "rapports", "rapports/[id]", "realisations", "visites", "comptes", "journal", "parametres", "remise"],
  equipe: [...COMMUNES, ...GESTION, "mon-chantier", "rapport-du-soir", "rapport-du-soir/[id]"],
  client: [...COMMUNES, "rapports", "mon-immobilier", "paiements"],
};
const estEspace = (s: string | undefined): s is Espace => s === "admin" || s === "equipe" || s === "client";
/** Les liens du code et des notifications commencent par « /espace » : ils mènent à la même page dans l'espace où l'on se trouve. */
export function dansEspace(href: string, chemin: string) {
  const ici = chemin.split("/")[1];
  // Les notifications d'avant les trois espaces gardent l'ancien nom de la page.
  return estEspace(ici) ? href.replace("/espace/mon-travail", "/espace/mon-chantier").replace(/^\/espace(?=[/?#]|$)/, `/${ici}`) : href;
}
/** Adresse « /espace/… » vers l'espace de la personne. Une page absente de son espace mène à son accueil. */
export function aiguiller(espace: Espace, morceaux: string[]) {
  const [page = "", id] = morceaux[0] === "mon-travail" ? ["mon-chantier"] : morceaux;
  if (id !== undefined ? !PAGES[espace].includes(`${page}/[id]`) || !/^[0-9a-f-]{36}$/i.test(id) : !PAGES[espace].includes(page)) return `/${espace}`;
  return `/${[espace, page, id].filter(Boolean).join("/")}`;
}
