import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { PROFILS, type NomProfil } from "@/lib/profils-compte";

const lien = (base: string, profil: NomProfil, suite?: string) =>
  `${base}?profil=${profil}${suite ? `&suite=${encodeURIComponent(suite)}` : ""}`;

function Choix({ href, titre, resume }: { href: string; titre: string; resume: string }) {
  return (
    <li>
      <Link href={href} className="group flex min-h-16 items-center gap-4 border border-trait bg-white px-5 py-4 hover:border-nuit hover:bg-ivoire/50">
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-semibold">{titre}</span>
          <span className="block text-ardoise-fonce">{resume}</span>
        </span>
        <ChevronRight aria-hidden className="shrink-0 text-or" />
      </Link>
    </li>
  );
}

/** Première page de la connexion : trois portes claires. Chacune mène au même contrôle côté serveur. */
export function ChoixConnexion({ suite, message }: { suite?: string; message?: string }) {
  return (
    <>
      <h1 className="text-3xl">Connexion</h1>
      <p className="mt-2 text-ardoise-fonce">Choisissez votre espace. Votre rôle est vérifié par nos serveurs : vous arrivez toujours dans le vôtre, quel que soit le bouton.</p>
      {message && <p role="status" className="mt-5 border-l-4 border-or bg-white px-4 py-3">{message}</p>}
      <ul className="mt-6 space-y-3">
        {(Object.keys(PROFILS) as NomProfil[]).map((p) => <Choix key={p} href={lien("/connexion", p, suite)} titre={PROFILS[p].titre} resume={PROFILS[p].resume} />)}
      </ul>
      <p className="mt-6"><Link href="/mot-de-passe-oublie" className="underline underline-offset-4">Mot de passe oublié</Link></p>
      <p className="mt-2">Pas encore de compte ? <Link href="/inscription" className="font-semibold underline underline-offset-4">Créer mon espace</Link></p>
    </>
  );
}

/** Première page de l'inscription : seuls le client et le locataire créent eux-mêmes leur compte. */
export function ChoixInscription() {
  return (
    <>
      <h1 className="text-3xl">Créer mon espace</h1>
      <p className="mt-2 text-ardoise-fonce">Pour quoi venez-vous ? Vous pourrez demander l&apos;autre espace plus tard, avec le même compte.</p>
      <ul className="mt-6 space-y-3">
        {(["client", "location"] as const).map((p) => <Choix key={p} href={lien("/inscription", p)} titre={PROFILS[p].titre} resume={PROFILS[p].resume} />)}
      </ul>
      <p className="mt-6 border-l-4 border-or bg-white px-4 py-3">Employé ou ouvrier de DUC Ingénierie ? Votre compte est créé par l&apos;administrateur. Demandez-le, puis connectez-vous.</p>
      <p className="mt-6">Déjà un compte ? <Link href="/connexion" className="font-semibold underline underline-offset-4">Se connecter</Link></p>
    </>
  );
}
