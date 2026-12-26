/** Évite qu'une cellule commençant par = + - @ soit exécutée comme une formule par Excel. */
const cellule = (v: unknown) => { const t = String(v ?? ""); return `"${(/^[=+\-@\t\r]/.test(t) && !/^-?\d+([.,]\d+)?$/.test(t) ? `'${t}` : t).replace(/"/g, '""')}"`; };
/** Fichier lisible directement par Excel en français. */
export const csv = (titres: string[], lignes: unknown[][]) => `\ufeff${[titres, ...lignes].map((l) => l.map(cellule).join(";")).join("\r\n")}`;
