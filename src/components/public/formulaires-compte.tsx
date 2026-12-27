"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState, type ComponentProps, type FormEvent } from "react";
import { z } from "zod";
import { Bouton, LienBouton } from "@/components/ui/base";
import { attenteAuth, delai, traduireAuth, type Attente } from "@/lib/erreurs";
import { cheminInterne } from "@/lib/format";
import { versAdresse } from "@/lib/identifiants";
import { PROFILS, type NomProfil } from "@/lib/profils-compte";
import { erreursParChamp, inscription, motDePasse } from "@/lib/ressources";
import { supabaseNavigateur } from "@/lib/supabase/navigateur";

export function Saisie({ label, erreur, aide, secret, ...r }: ComponentProps<"input"> & { label: string; erreur?: string; aide?: string; secret?: boolean }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-medium">{label}</label>
      <div className="flex">
        <input id={id} className="champ" aria-invalid={erreur ? true : undefined} aria-describedby={`${erreur ? `${id}-e ` : ""}${aide ? `${id}-a` : ""}` || undefined} {...{ ...r, type: secret ? (visible ? "text" : "password") : r.type }} />
        {secret && <button type="button" onClick={() => setVisible((v) => !v)} className="ml-2 shrink-0 px-2 underline underline-offset-4" aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}>{visible ? "Masquer" : "Afficher"}</button>}
      </div>
      {aide && <p id={`${id}-a`} className="mt-1 text-sm text-ardoise-fonce">{aide}</p>}
      {erreur && <p id={`${id}-e`} className="mt-1 font-medium text-danger">{erreur}</p>}
    </div>
  );
}
export const Alerte = ({ children }: { children: React.ReactNode }) => <p role="alert" className="border-l-4 border-danger bg-[#f7dfdb] px-4 py-3">{children}</p>;

/** Compte à rebours en secondes. Il suit l'horloge : un onglet en veille ne le retarde pas. */
function useDecompte(depart = 0) {
  const [fin, setFin] = useState(0), [reste, setReste] = useState(depart);
  useEffect(() => {
    const limite = fin || Date.now() + depart * 1000;
    const t = setInterval(() => { const r = Math.max(0, Math.ceil((limite - Date.now()) / 1000)); setReste(r); if (!r) clearInterval(t); }, 500);
    return () => clearInterval(t);
  }, [fin, depart]);
  return [reste, (secondes: number) => { setReste(secondes); setFin(Date.now() + secondes * 1000); }] as const;
}
/** Le délai défile à l'écran, mais un lecteur d'écran ne l'annonce qu'une fois. */
export const AlerteAttente = ({ attente, reste }: { attente: Attente; reste: number }) => (
  <div className="border-l-4 border-or bg-white px-4 py-3"><p role="alert">{attente.texte} <span className="sr-only">{delai(attente.secondes)}</span></p><p aria-hidden className="mt-1 font-semibold" data-delai>{delai(reste)}</p></div>
);
const refus = (e: { code?: string; status?: number; message: string }) => attenteAuth(e) ?? traduireAuth(e);

export function useEnvoi(action: (d: Record<string, string>) => Promise<string | Attente | Record<string, string> | null>) {
  const [erreurs, setErreurs] = useState<Record<string, string>>({}), [alerte, setAlerte] = useState<string | null>(null), [enCours, setEnCours] = useState(false);
  const [attente, setAttente] = useState<Attente | null>(null), [reste, attendre] = useDecompte();
  const soumettre = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setEnCours(true); setErreurs({}); setAlerte(null); setAttente(null);
    const r = await action(Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>).catch(() => "La connexion a été coupée. Réessayez.");
    if (typeof r === "string") setAlerte(r);
    else if (r && typeof r.secondes === "number") { attendre(r.secondes); setAttente(r as Attente); }
    else if (r) setErreurs(r as Record<string, string>);
    setEnCours(false);
  };
  // Pour un délai court et exact, le bouton attend aussi : un essai de plus serait refusé.
  return { erreurs, alerte, enCours, soumettre, bloque: enCours || (!!attente && attente.secondes <= 120 && reste > 0), avis: attente && <AlerteAttente attente={attente} reste={reste} /> };
}
/** Renvoie un e-mail, une fois par minute au plus (réglage de Supabase). */
function Renvoi({ libelle, depart, envoyer }: { libelle: string; depart: number; envoyer: () => Promise<{ error: { code?: string; status?: number; message: string } | null }> }) {
  const [reste, attendre] = useDecompte(depart), [etat, setEtat] = useState<string | null>(null), [enCours, setEnCours] = useState(false);
  const renvoyer = async () => {
    setEnCours(true); setEtat(null);
    const { error } = await envoyer().catch(() => ({ error: { message: "" } })), a = error && attenteAuth(error);
    if (a?.cause === "adresse") attendre(a.secondes);
    else if (error) setEtat(traduireAuth(error));
    else { attendre(60); setEtat("C'est envoyé. Regardez aussi les courriers indésirables."); }
    setEnCours(false);
  };
  return <div className="mt-6"><Bouton type="button" variante="secondaire" disabled={enCours || reste > 0} onClick={renvoyer}>{reste > 0 ? `${libelle} (dans ${reste} s)` : libelle}</Bouton><p role="status" className="mt-2">{etat}</p></div>;
}
const versConfirmer = (suite: string) => `${location.origin}/auth/confirmer?suite=${suite}`;
const renvoyerConfirmation = (email: string) => supabaseNavigateur().auth.resend({ type: "signup", email, options: { emailRedirectTo: versConfirmer("/espace") } });
const demanderMotDePasse = (email: string) => supabaseNavigateur().auth.resetPasswordForEmail(email, { redirectTo: versConfirmer("/nouveau-mot-de-passe") });

const pause = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
/**
 * Beaucoup de personnes peuvent se connecter à la même minute (début de journée, même connexion internet au bureau).
 * Quand le service est débordé ou demande d'attendre, on réessaie tout seul, à des moments différents pour chacun.
 * Un mot de passe refusé n'est jamais réessayé.
 */
async function seConnecter(email: string, password: string, prevenir: (texte: string | null) => void) {
  for (let essai = 0; ; essai++) {
    const { error } = await supabaseNavigateur().auth.signInWithPassword({ email, password }), statut = error?.status ?? 0;
    if (!error || essai === 4 || !(statut === 429 || statut >= 500 || (statut === 0 && navigator.onLine))) { prevenir(null); return error; }
    const secondes = Math.round((statut === 429 ? 4 : 2) * 1.8 ** essai * (0.6 + Math.random() * 0.8)) + 1;
    prevenir(`Beaucoup de personnes se connectent en ce moment. Nouvel essai dans ${secondes} secondes, restez sur cette page.`);
    await pause(secondes * 1000);
  }
}
export function Connexion({ suite, message, profil }: { suite: string; message?: string; profil: NomProfil }) {
  const routeur = useRouter(), [patience, setPatience] = useState<string | null>(null);
  const personnel = profil === "employe";
  const [aConfirmer, setAConfirmer] = useState<string | null>(null);
  const { alerte, avis, enCours, bloque, soumettre } = useEnvoi(async (d) => {
    setAConfirmer(null);
    const error = await seConnecter(versAdresse(d.email), d.mot_de_passe, setPatience);
    if (error?.code === "email_not_confirmed") setAConfirmer(versAdresse(d.email));
    if (error) return refus(error);
    const { data: niveau } = await supabaseNavigateur().auth.mfa.getAuthenticatorAssuranceLevel(), vers = cheminInterne(suite);
    routeur.replace(niveau?.nextLevel === "aal2" && niveau.currentLevel !== "aal2" ? `/double-authentification?suite=${encodeURIComponent(vers)}` : vers); routeur.refresh();
    return null;
  });
  return (
    <>
      <h1 className="text-3xl">Connexion</h1>
      <p className="mt-2 text-ardoise-fonce">{PROFILS[profil].titre}{personnel ? " : identifiant remis par l'administrateur." : ""} <Link href={`/connexion${suite && suite !== "/espace" ? `?suite=${encodeURIComponent(suite)}` : ""}`} className="underline underline-offset-4">Changer d&apos;espace</Link></p>
      {message && <p role="status" className="mt-5 border-l-4 border-or bg-white px-4 py-3">{message}</p>}
      <form onSubmit={soumettre} className="mt-6 space-y-5">
        <Saisie label={personnel ? "E-mail ou identifiant" : "E-mail"} name="email" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} required aide={personnel ? "Sans e-mail : l'identifiant remis par l'administrateur." : undefined} />
        <Saisie label="Mot de passe" name="mot_de_passe" secret autoComplete="current-password" required />
        {alerte && <Alerte>{alerte}</Alerte>}{avis}
        <p role="status" className={patience ? "border-l-4 border-or bg-white px-4 py-3" : "sr-only"}>{patience}</p>
        <Bouton type="submit" disabled={bloque} className="w-full">{enCours ? "Connexion en cours" : "Se connecter"}</Bouton>
      </form>
      {aConfirmer && <Renvoi key={aConfirmer} libelle="Renvoyer le lien de confirmation" depart={0} envoyer={() => renvoyerConfirmation(aConfirmer)} />}
      <p className="mt-6"><Link href="/mot-de-passe-oublie" className="underline underline-offset-4">Mot de passe oublié</Link></p>
      {PROFILS[profil].inscription
        ? <p className="mt-2">Pas encore de compte ? <Link href={`/inscription?profil=${profil}`} className="font-semibold underline underline-offset-4">Créer mon espace</Link></p>
        : <p className="mt-2 text-ardoise-fonce">Le personnel ne s&apos;inscrit pas ici : l&apos;administrateur crée le compte, puis vous remet vos accès.</p>}
    </>
  );
}
export function Inscription({ profil }: { profil: "client" | "location" }) {
  const [envoye, setEnvoye] = useState<string | null>(null);
  const routeur = useRouter();
  const { erreurs, alerte, avis, enCours, bloque, soumettre } = useEnvoi(async (d) => {
    const v = inscription.safeParse(d);
    if (!v.success) return erreursParChamp(v.error);
    const { mot_de_passe, email, ...reste } = v.data;
    // « profil » n'est qu'une demande : la base met le rôle CLIENT et ouvre l'espace correspondant.
    const { data, error } = await supabaseNavigateur().auth.signUp({ email, password: mot_de_passe, options: { data: { ...reste, profil }, emailRedirectTo: versConfirmer("/espace") } });
    if (error) return refus(error);
    if (data.session) { routeur.replace("/espace"); routeur.refresh(); } else setEnvoye(email);
    return null;
  });
  if (envoye) return <div role="status"><h1 className="text-3xl">Ouvrez votre boîte e-mail</h1><p className="mt-4 text-lg">Un lien de confirmation est parti vers <strong className="break-all">{envoye}</strong>. Ouvrez-le pour activer votre compte. Pensez à regarder les courriers indésirables.</p><p className="mt-4 text-ardoise-fonce">Vous avez déjà un compte avec cette adresse ? Connectez-vous ou demandez un nouveau mot de passe.</p><Renvoi libelle="Renvoyer l'e-mail" depart={60} envoyer={() => renvoyerConfirmation(envoye)} /><LienBouton href={`/connexion?profil=${profil}`} variante="secondaire" className="mt-6">Aller à la connexion</LienBouton></div>;
  return (
    <>
      <h1 className="text-3xl">Créer mon espace</h1>
      <p className="mt-2 text-ardoise-fonce">{PROFILS[profil].titre} : {PROFILS[profil].resume.toLowerCase()} <Link href="/inscription" className="underline underline-offset-4">Changer</Link></p>
      <p className="mt-2 text-ardoise-fonce">Utilisez l&apos;adresse e-mail que vous avez donnée à DUC : votre dossier s&apos;y rattachera tout seul.</p>
      <form onSubmit={soumettre} noValidate className="mt-6 space-y-5">
        <div className="grid gap-5 sm:grid-cols-2"><Saisie label="Prénom" name="prenom" autoComplete="given-name" required maxLength={80} erreur={erreurs.prenom} /><Saisie label="Nom" name="nom" autoComplete="family-name" required maxLength={80} erreur={erreurs.nom} /></div>
        <Saisie label="Téléphone (facultatif)" name="telephone" type="tel" autoComplete="tel" erreur={erreurs.telephone} />
        <Saisie label="E-mail" name="email" type="email" autoComplete="email" required erreur={erreurs.email} />
        <Saisie label="Mot de passe" name="mot_de_passe" secret autoComplete="new-password" required aide="10 caractères au moins, avec une lettre et un chiffre." erreur={erreurs.mot_de_passe} />
        {alerte && <Alerte>{alerte}</Alerte>}{avis}
        <p className="text-sm text-ardoise-fonce">En créant votre espace, vous acceptez les <Link href="/conditions" className="underline">conditions d&apos;utilisation</Link>. Vos données sont décrites dans la page <Link href="/confidentialite" className="underline">Confidentialité</Link>.</p>
        <Bouton type="submit" disabled={bloque} className="w-full">{enCours ? "Création en cours" : "Créer mon espace"}</Bouton>
      </form>
      <p className="mt-6">Déjà un compte ? <Link href={`/connexion?profil=${profil}`} className="font-semibold underline underline-offset-4">Se connecter</Link></p>
    </>
  );
}
export function MotDePasseOublie() {
  const [envoye, setEnvoye] = useState<{ email: string; secondes: number } | null>(null);
  const { erreurs, alerte, avis, bloque, soumettre } = useEnvoi(async (d) => {
    if (!d.email.includes("@")) return { email: "Sans e-mail, demandez un nouveau mot de passe à l'administrateur." };
    const v = z.object({ email: z.string().trim().pipe(z.email("Adresse e-mail invalide.")) }).safeParse(d);
    if (!v.success) return erreursParChamp(v.error);
    const { error } = await demanderMotDePasse(v.data.email), attente = error && attenteAuth(error);
    // Un lien parti il y a moins d'une minute : même écran que d'habitude, pour ne pas révéler que le compte existe.
    if (error && attente?.cause !== "adresse") return refus(error);
    setEnvoye({ email: v.data.email, secondes: attente?.secondes ?? 60 });
    return null;
  });
  if (envoye) return <div role="status"><h1 className="text-3xl">Regardez votre boîte e-mail</h1><p className="mt-4 text-lg">Si un compte existe avec cette adresse, un lien pour choisir un nouveau mot de passe vient de partir. Pensez à regarder les courriers indésirables.</p><Renvoi libelle="Renvoyer le lien" depart={envoye.secondes} envoyer={() => demanderMotDePasse(envoye.email)} /><LienBouton href="/connexion" variante="secondaire" className="mt-6">Retour à la connexion</LienBouton></div>;
  return (
    <><h1 className="text-3xl">Mot de passe oublié</h1><p className="mt-2 text-ardoise-fonce">Nous vous envoyons un lien pour en choisir un nouveau.</p>
      <form onSubmit={soumettre} noValidate className="mt-6 space-y-5"><Saisie label="E-mail" name="email" type="email" autoComplete="email" required erreur={erreurs.email} />{alerte && <Alerte>{alerte}</Alerte>}{avis}<Bouton type="submit" disabled={bloque} className="w-full">Recevoir le lien</Bouton></form>
      <p className="mt-6"><Link href="/connexion" className="underline underline-offset-4">Retour à la connexion</Link></p></>
  );
}
export function NouveauMotDePasse({ temporaire }: { temporaire?: boolean }) {
  const routeur = useRouter();
  const { erreurs, alerte, enCours, soumettre } = useEnvoi(async (d) => {
    const v = z.object({ mot_de_passe: motDePasse }).safeParse(d);
    if (!v.success) return erreursParChamp(v.error);
    if (d.mot_de_passe !== d.confirmation) return { confirmation: "Les deux mots de passe sont différents." };
    const s = supabaseNavigateur();
    const { error } = await s.auth.updateUser({ password: v.data.mot_de_passe });
    if (error) return traduireAuth(error);
    // Les autres appareils sont déconnectés : utile si le compte avait été utilisé par quelqu'un d'autre.
    await s.auth.signOut({ scope: "others" });
    routeur.replace("/espace"); routeur.refresh();
    return null;
  });
  return (
    <><h1 className="text-3xl">{temporaire ? "Choisissez votre mot de passe" : "Nouveau mot de passe"}</h1>{temporaire && <p className="mt-3">Le mot de passe reçu était temporaire. Choisissez le vôtre et gardez-le pour vous : personne chez DUC ne peut le voir.</p>}
      <form onSubmit={soumettre} noValidate className="mt-6 space-y-5"><Saisie label="Nouveau mot de passe" name="mot_de_passe" secret autoComplete="new-password" required aide="10 caractères au moins, avec une lettre et un chiffre." erreur={erreurs.mot_de_passe} /><Saisie label="Répétez le mot de passe" name="confirmation" secret autoComplete="new-password" required erreur={erreurs.confirmation} />{alerte && <Alerte>{alerte}</Alerte>}<Bouton type="submit" disabled={enCours} className="w-full">Enregistrer le mot de passe</Bouton></form></>
  );
}
