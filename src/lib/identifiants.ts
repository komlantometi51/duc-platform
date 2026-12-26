/** Un ouvrier sans e-mail se connecte avec un identifiant. Domaine réservé (RFC 2606) : aucun courrier n'y arrive jamais. */
export const DOMAINE_IDENTIFIANT = "compte.invalid";
export const versAdresse = (saisie: string) => { const t = saisie.trim().toLowerCase(); return t.includes("@") ? t : `${t}@${DOMAINE_IDENTIFIANT}`; };
export const sansAdresse = (email: string) => email.endsWith(`@${DOMAINE_IDENTIFIANT}`);
/** Ce que l'on montre : l'identifiant, ou la vraie adresse. */
export const adresseVisible = (email: string) => (sansAdresse(email) ? email.slice(0, email.indexOf("@")) : email);
