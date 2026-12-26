import type { Metadata } from "next";
import { Telephones } from "@/components/compte/telephones";
import { champsProfil } from "@/components/espace/champs";
import { BoutonDeconnexion } from "@/components/espace/deconnexion";
import { FormulaireProfil } from "@/components/espace/formulaire-ressource";
import { Bloc, EnTetePage, LienBouton } from "@/components/ui/base";
import { adresseVisible, sansAdresse } from "@/lib/identifiants";
import { DEPARTEMENTS, ROLES } from "@/lib/libelles";
import { exiger } from "@/lib/session";
export const metadata: Metadata = { title: "Mon profil" };
export default async function Profil() {
  const p = await exiger();
  return <><EnTetePage titre="Mon profil" /><div className="grid items-start gap-6 lg:grid-cols-2"><Bloc titre="Mes informations"><div className="p-5"><FormulaireProfil ressource="profils" id={null} champs={champsProfil} valeurs={p} /></div></Bloc>
    <Bloc titre="Mon compte"><div className="space-y-4 p-5"><p>{sansAdresse(p.email) ? "Identifiant" : "E-mail"} : <strong className="break-all">{adresseVisible(p.email)}</strong></p><p>Rôle : <strong>{ROLES[p.role]}{p.departement && `, ${DEPARTEMENTS[p.departement]}`}</strong>. {p.role === "ADMIN" ? "Il se transmet dans « Remise du site »." : "Seul l'administrateur peut le changer."}</p><div className="flex flex-wrap gap-3"><LienBouton variante="secondaire" href="/nouveau-mot-de-passe">Changer mon mot de passe</LienBouton><BoutonDeconnexion className="min-h-11 px-3 underline underline-offset-4" /></div></div></Bloc>
    <Bloc titre="Double authentification"><div className="p-5"><Telephones obligatoire={p.role === "ADMIN"} /></div></Bloc></div></>;
}
