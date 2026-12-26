type ErreurBase = { code?: string; message: string; hint?: string | null };
/** Traduit une erreur technique de la base en phrase compréhensible. */
export function traduire(e: ErreurBase): string {
  if (e.hint === "LIMITE") return e.message;
  switch (e.code) {
    case "42501": return /row-level security|permission denied/.test(e.message) ? "Vous n'avez pas le droit de faire cette action." : e.message;
    case "23503": return "Impossible : cet élément est encore utilisé ailleurs (chantier, contrat, document ou facture).";
    case "23P01": return "Ce bien a déjà un contrat ou un bail actif sur cette période. Terminez l'ancien avant d'en créer un autre.";
    case "23505": return /un_seul_admin/.test(e.message) ? "Il n'y a qu'un seul administrateur. Utilisez « Remise du site »." : /interventions_une_ouverte/.test(e.message) ? "Cette machine a déjà une panne ou un entretien en cours. Terminez-le d'abord." : "Cet élément existe déjà.";
    case "23514": return /violates check constraint/.test(e.message) ? "Une valeur saisie n'est pas acceptée. Vérifiez les champs obligatoires." : e.message;
    case "P0001": return e.message;
    default: return "L'enregistrement a échoué. Vérifiez votre connexion et réessayez.";
  }
}
/** Traduit les erreurs de connexion et d'inscription, sans révéler si un compte existe. */
export function traduireAuth(e: { code?: string; status?: number; message: string }): string {
  switch (e.code) {
    case "invalid_credentials": return "Identifiant ou mot de passe incorrect.";
    case "email_not_confirmed": return "Confirmez d'abord votre adresse : ouvrez le lien reçu par e-mail.";
    case "weak_password": return "Mot de passe trop simple : 10 caractères au moins, avec une lettre et un chiffre.";
    case "same_password": return "Choisissez un mot de passe différent de l'ancien.";
    case "over_request_rate_limit": case "over_email_send_rate_limit": return "Trop de tentatives. Patientez quelques minutes avant de réessayer.";
    case "email_address_not_authorized": return "L'envoi d'e-mails n'est pas encore activé pour cette adresse. Contactez DUC.";
    case "email_address_invalid": return "Cette adresse e-mail n'est pas acceptée.";
    case "mfa_verification_failed": case "mfa_challenge_expired": return "Code incorrect. Saisissez le code affiché en ce moment par votre application.";
    case "insufficient_aal": return "Saisissez d'abord le code de votre application d'authentification.";
    case "user_banned": return "Ce compte est désactivé.";
    case "session_expired": case "session_not_found": return "Le lien a expiré. Demandez-en un nouveau.";
    default: return e.status === 429 ? "Trop de tentatives. Patientez quelques minutes avant de réessayer." : "La demande a échoué. Réessayez dans un instant.";
  }
}
