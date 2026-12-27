/** Longues listes : une page à la fois. On demande une ligne de plus que la page pour savoir s'il en reste. */
export const PAR_PAGE = 40;
export const numero = (v: unknown) => Math.max(1, Math.min(5000, Math.trunc(Number(v)) || 1));
export const bornes = (page: number, par = PAR_PAGE): [number, number] => [(page - 1) * par, page * par];
export const decouper = <T,>(l: T[], par = PAR_PAGE) => ({ l: l.slice(0, par), suite: l.length > par });
/** Même chose pour une liste déjà calculée en entier (loyers du mois, impayés). */
export const trancher = <T,>(l: T[], page: number, par = PAR_PAGE) => ({ l: l.slice((page - 1) * par, page * par), suite: l.length > page * par });
