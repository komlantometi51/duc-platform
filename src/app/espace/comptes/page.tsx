import type { Metadata } from "next";
import { champsCompte, champsInvitation } from "@/components/espace/champs";
import { FormRecherche } from "@/components/espace/morceaux";
import { Bloc, EnTetePage, LienBouton, Tableau } from "@/components/ui/base";
import { BoutonFormulaire, BoutonSupprimer } from "@/components/ui/formulaire";
import { lignes, nomDe, termes, type Recherche } from "@/lib/donnees";
import { formaterDate } from "@/lib/format";
import { DEPARTEMENTS, ROLES } from "@/lib/libelles";
import { avoir } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";
export const metadata: Metadata = { title: "Comptes et rôles" };
const role = (x: { role: keyof typeof ROLES; departement: keyof typeof DEPARTEMENTS | null }) => ROLES[x.role] + (x.departement ? `, ${DEPARTEMENTS[x.departement]}` : "");
export default async function Comptes({ searchParams }: Recherche) {
  const { profil } = await avoir("admin"), q = termes((await searchParams).q), s = await supabaseServeur();
  let req = s.from("profils").select("*").order("created_at", { ascending: false }).limit(500);
  if (q) req = req.or(`nom.ilike.*${q}*,prenom.ilike.*${q}*,email.ilike.*${q}*`);
  const [comptes, invitations] = await Promise.all([req, s.from("invitations").select("*").is("utilisee_le", null).order("created_at", { ascending: false })]);
  return <><EnTetePage titre="Comptes et rôles" texte="Préparez le rôle d'une personne avec son adresse e-mail. Elle le reçoit quand elle crée son compte et confirme cette adresse. Aucun e-mail n'est envoyé par ce bouton : prévenez-la vous-même." action={<BoutonFormulaire ressource="invitations" champs={champsInvitation} titre="Préparer un accès" bouton="Préparer l'accès">Préparer un accès</BoutonFormulaire>} />
    <div className="space-y-6">{(invitations.data?.length ?? 0) > 0 && <Bloc titre="Accès préparés, pas encore utilisés"><Tableau legende="Accès préparés" lignes={lignes(invitations).map((i) => ({ ...i, email: String(i.email), id: String(i.email) }))} vide="" colonnes={[{ titre: "E-mail", cellule: (i) => i.email }, { titre: "Rôle prévu", cellule: role }, { titre: "Préparé le", cellule: (i) => formaterDate(i.created_at) }]} actions={(i) => <BoutonSupprimer table="invitations" id={i.email} nom={i.email} />} /></Bloc>}
      <div><FormRecherche valeur={q} label="Nom ou e-mail" /><Bloc titre="Comptes"><Tableau legende="Comptes" lignes={lignes(comptes)} vide="Aucun compte ne correspond." colonnes={[{ titre: "Personne", cellule: (x) => nomDe(x) }, { titre: "E-mail", cellule: (x) => x.email }, { titre: "Rôle", cellule: role }, { titre: "Accès", cellule: (x) => x.actif ? "Actif" : <span className="font-semibold text-danger">Désactivé</span> }, { titre: "Créé le", cellule: (x) => formaterDate(x.created_at) }]}
        actions={(x) => x.id === profil.id ? <span className="text-sm text-ardoise-fonce">Votre compte</span> : <><BoutonFormulaire petit variante="secondaire" ressource="comptes" id={x.id} champs={champsCompte} valeurs={x} titre={`Rôle de ${nomDe(x)}`}>Changer le rôle</BoutonFormulaire>{x.role !== "EMPLOYE" && x.actif && <LienBouton petit variante="discret" href={`/espace/messages?fil=${x.id}`}>Écrire</LienBouton>}</>} /></Bloc></div></div></>;
}
