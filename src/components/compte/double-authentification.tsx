"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BoutonDeconnexion } from "@/components/espace/deconnexion";
import { Alerte, Saisie, useEnvoi } from "@/components/public/formulaires-compte";
import { Bouton } from "@/components/ui/base";
import { traduireAuth } from "@/lib/erreurs";
import { supabaseNavigateur } from "@/lib/supabase/navigateur";

type Etat = { etape: "lecture" | "presentation" } | { etape: "code"; facteurs: string[] } | { etape: "installation"; facteur: string; qr: string; secret: string } | { etape: "panne" };
/** Dès qu'un appareil valide son code, le serveur ferme les connexions du compte restées sans code : il faut alors se reconnecter. */
const fermee = (e: { code?: string; name?: string } | null, suite: string) => {
  if (!e || !(e.code === "session_not_found" || e.name === "AuthSessionMissingError")) return false;
  window.location.replace(`/auth/sortir?suite=${encodeURIComponent(suite)}`); return true;
};
/** Première fois : relier une application au compte. Ensuite : saisir le code qu'elle affiche. */
export function DoubleAuthentification({ suite, ajouter, obligatoire }: { suite: string; ajouter: boolean; obligatoire: boolean }) {
  const [etat, setEtat] = useState<Etat>({ etape: "lecture" }), routeur = useRouter();
  useEffect(() => {
    let actif = true;
    void supabaseNavigateur().auth.mfa.listFactors().then(({ data, error }) => {
      if (!actif || fermee(error, suite)) return;
      setEtat(error ? { etape: "panne" } : data.totp.length && !ajouter ? { etape: "code", facteurs: data.totp.map((f) => f.id) } : { etape: "presentation" });
    });
    return () => { actif = false; };
  }, [ajouter, suite]);
  const creation = useEnvoi(async () => {
    const { mfa } = supabaseNavigateur().auth, { data: liste } = await mfa.listFactors();
    for (const f of liste?.all ?? []) if (f.status === "unverified") await mfa.unenroll({ factorId: f.id });
    const { data, error } = await mfa.enroll({ factorType: "totp", issuer: "DUC Ingénierie", friendlyName: `Téléphone ajouté le ${new Date().toLocaleString("fr-FR")}` });
    if (fermee(error, suite)) return null;
    if (error) return traduireAuth(error);
    setEtat({ etape: "installation", facteur: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
    return null;
  });
  const verification = useEnvoi(async (d) => {
    const code = d.code.replace(/\s/g, "");
    if (!/^\d{6}$/.test(code)) return { code: "Le code contient 6 chiffres." };
    const facteurs = etat.etape === "installation" ? [etat.facteur] : etat.etape === "code" ? etat.facteurs : [];
    let derniere: string | null = "Code incorrect.";
    // Deux téléphones peuvent être reliés : le code peut venir de l'un ou de l'autre.
    for (const factorId of facteurs) {
      const { error } = await supabaseNavigateur().auth.mfa.challengeAndVerify({ factorId, code });
      if (!error) { routeur.replace(suite); routeur.refresh(); return null; }
      if (fermee(error, suite)) return null;
      derniere = traduireAuth(error);
    }
    return derniere;
  });
  const formulaire = (
    <form onSubmit={verification.soumettre} noValidate className="mt-6 space-y-5">
      <Saisie label="Code à 6 chiffres" name="code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required erreur={verification.erreurs.code} />
      {verification.alerte && <Alerte>{verification.alerte}</Alerte>}
      <Bouton type="submit" disabled={verification.enCours} className="w-full">{verification.enCours ? "Vérification en cours" : "Vérifier le code"}</Bouton>
    </form>
  );
  return (
    <>
      <h1 className="text-3xl">{etat.etape === "code" ? "Saisissez votre code" : "Double authentification"}</h1>
      {etat.etape === "lecture" && <p role="status" className="mt-4">Chargement</p>}
      {etat.etape === "panne" && <div className="mt-4"><Alerte>La connexion a été coupée. Rechargez la page.</Alerte></div>}
      {etat.etape === "code" && <><p className="mt-3">Ouvrez l&apos;application d&apos;authentification de votre téléphone et recopiez le code de DUC Ingénierie.</p>{formulaire}</>}
      {etat.etape === "presentation" && (
        <form onSubmit={creation.soumettre} className="mt-3 space-y-5">
          <p>{ajouter ? "Reliez un deuxième téléphone. Il servira de secours si vous perdez le premier." : obligatoire ? "Le compte administrateur voit tout : un mot de passe ne suffit pas. À chaque connexion, votre téléphone donne un code en plus." : "À la connexion, votre téléphone donne un code en plus du mot de passe."}</p>
          <p>Installez d&apos;abord une application gratuite sur votre téléphone, par exemple Google Authenticator ou Microsoft Authenticator.</p>
          {creation.alerte && <Alerte>{creation.alerte}</Alerte>}
          <Bouton type="submit" disabled={creation.enCours} className="w-full">L&apos;application est installée</Bouton>
        </form>)}
      {etat.etape === "installation" && <>
        <p className="mt-3">Dans l&apos;application, ajoutez un compte et scannez ce carré.</p>
        {/* eslint-disable-next-line @next/next/no-img-element -- image fabriquée à l'instant, jamais enregistrée */}
        <img src={etat.qr} alt="Carré à scanner avec l'application d'authentification" width={220} height={220} className="mt-4 border border-trait bg-white p-3" />
        <details className="mt-3"><summary className="cursor-pointer underline underline-offset-4">Je lis cette page sur le même téléphone</summary><p className="mt-2">Dans l&apos;application, choisissez « Saisir une clé » et recopiez : <strong data-cle className="font-mono text-lg break-all">{etat.secret}</strong></p></details>
        {formulaire}
      </>}
      <p className="mt-6"><BoutonDeconnexion className="underline underline-offset-4" /></p>
    </>
  );
}
