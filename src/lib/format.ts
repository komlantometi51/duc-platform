const nombre = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });
// L'espace fine de séparation des milliers est trop serrée à l'écran : on la remplace par une espace insécable.
const espaces = (s: string) => s.replace(/\u202f/g, "\u00a0");
export const formaterNombre = (n: number | string | null | undefined) => espaces(nombre.format(Number(n ?? 0)));
export const fcfa = (n: number | string | null | undefined) => `${formaterNombre(Math.round(Number(n ?? 0)))}\u00a0FCFA`;

/** Les dates « AAAA-MM-JJ » sont lues sans fuseau horaire pour ne jamais glisser d'un jour. */
export function formaterDate(d: string | null | undefined, vide = "Non définie") {
  if (!d) return vide;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(`${d}T12:00:00Z`) : new Date(d);
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lome" }).format(date);
}
export const formaterHeure = (d: string) =>
  new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lome" }).format(new Date(d));
export function formaterTaille(o: number) {
  if (!o) return "";
  return o < 1048576 ? `${Math.max(1, Math.round(o / 1024))} Ko` : `${(o / 1048576).toFixed(1).replace(".", ",")} Mo`;
}
export const aujourdhui = () => new Date().toISOString().slice(0, 10);
/** Date d'il y a quelques jours, « AAAA-MM-JJ ». */
export const ilYA = (jours: number) => new Date(Date.now() - jours * 864e5).toISOString().slice(0, 10);
export const A_COMPLETER = "[À COMPLÉTER]";
export const nomFichier = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^[-.]+|-+$/g, "").slice(0, 80) || "fichier";
/** N'accepte qu'une adresse interne du site (évite les redirections piégées). */
export function cheminInterne(s: string | null | undefined, defaut = "/espace") {
  if (!s || !s.startsWith("/") || /^\/[/\\]/.test(s) || /[\u0000-\u001f\\]/.test(s)) return defaut;
  return s;
}
