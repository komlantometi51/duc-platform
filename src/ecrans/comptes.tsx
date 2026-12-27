import type { Metadata } from "next";
import { BoutonIdentifiant, BoutonReinitialiser } from "@/components/compte/acces";
import { champsCompte } from "@/components/espace/champs";
import { BoutonActiver, BoutonCompte } from "@/components/espace/comptes";
import { Bloc, Bouton, EnTetePage, LienBouton, Pages, Tableau } from "@/components/ui/base";
import { BoutonFormulaire, BoutonSupprimer } from "@/components/ui/formulaire";
import { lignes, nomDe, termes, type Recherche } from "@/lib/donnees";
import { formaterDate } from "@/lib/format";
import { adresseVisible } from "@/lib/identifiants";
import { DEPARTEMENTS, ROLES } from "@/lib/libelles";
import { bornes, decouper, numero } from "@/lib/pages";
import { avoir } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";
export const metadata: Metadata = { title: "Comptes et rôles" };
const role = (x: { role: keyof typeof ROLES; departement: keyof typeof DEPARTEMENTS | null }) => ROLES[x.role] + (x.departement ? `, ${DEPARTEMENTS[x.departement]}` : "");
export default async function Comptes({ searchParams }: Recherche) {
  const { profil } = await avoir("admin"), r = await searchParams, q = termes(r.q), filtre = typeof r.role === "string" && r.role in ROLES ? (r.role as keyof typeof ROLES) : "", page = numero(r.page), s = await supabaseServeur();
  let req = s.from("profils").select("*").order("created_at", { ascending: false }).order("id").range(...bornes(page));
  if (q) req = req.or(`nom.ilike.*${q}*,prenom.ilike.*${q}*,email.ilike.*${q}*`);
  if (filtre) req = req.eq("role", filtre);
  const [comptes, invitations] = await Promise.all([req, s.from("invitations").select("*").is("utilisee_le", null).not("email", "like", "%.invalid").order("created_at", { ascending: false })]);
  const { l, suite } = decouper(lignes(comptes)), attente = new Map(lignes(invitations).map((i) => [String(i.email).toLowerCase(), i]));
  const prevus = await s.from("profils").select("email, prenom, nom, telephone").in("email", [...attente.values()].map((i) => String(i.email)));
  return <><EnTetePage titre="Comptes et rôles" texte="Avec un e-mail : envoyez le lien d'activation à la personne, elle choisit son mot de passe. Sans e-mail : remettez-lui un identifiant et un mot de passe temporaire." action={<><BoutonCompte>Créer un compte avec e-mail</BoutonCompte><BoutonIdentifiant>Créer un compte sans e-mail</BoutonIdentifiant></>} />
    <div className="space-y-6">{attente.size > 0 && <Bloc titre="En attente d'activation"><Tableau legende="Comptes en attente d'activation" lignes={[...attente.values()].map((i) => ({ ...i, email: String(i.email), id: String(i.email) }))} vide="" colonnes={[{ titre: "E-mail", cellule: (i) => i.email }, { titre: "Rôle prévu", cellule: role }, { titre: "Créé le", cellule: (i) => formaterDate(i.created_at) }]} actions={(i) => { const p = lignes(prevus).find((x) => x.email === i.email); return <><BoutonCompte petit valeurs={{ email: i.email, role: i.role, departement: i.departement, prenom: p?.prenom, nom: p?.nom, telephone: p?.telephone }}>Nouveau lien</BoutonCompte><BoutonSupprimer table="invitations" id={i.email} nom={i.email} consequence="La personne n'aura pas le rôle prévu. Si elle active quand même son compte, elle sera un simple client." /></>; }} /></Bloc>}
      <div><form role="search" className="mb-5 flex flex-wrap items-end gap-3"><label className="flex-1 basis-52">Nom ou e-mail<input name="q" defaultValue={q} className="champ mt-1" /></label><label className="flex-1 basis-40">Rôle<select name="role" defaultValue={filtre} className="champ mt-1"><option value="">Tous</option>{Object.entries(ROLES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label><Bouton type="submit" variante="secondaire">Filtrer</Bouton></form>
        <Bloc titre="Comptes"><Tableau legende="Comptes" lignes={l.filter((x) => !attente.has(x.email.toLowerCase()))} vide="Aucun compte ne correspond." colonnes={[{ titre: "Personne", cellule: (x) => nomDe(x) }, { titre: "E-mail ou identifiant", cellule: (x) => adresseVisible(x.email) }, { titre: "Rôle", cellule: role }, { titre: "Accès", cellule: (x) => x.actif ? (x.mot_de_passe_temporaire ? "Mot de passe temporaire" : "Actif") : <span className="font-semibold text-danger">Désactivé</span> }, { titre: "Créé le", cellule: (x) => formaterDate(x.created_at) }]}
        actions={(x) => x.id === profil.id ? <span className="text-sm text-ardoise-fonce">Votre compte</span> : <>{x.actif && <LienBouton petit variante="secondaire" prefetch={false} href={`/espace/messages?avec=${x.id}`}>Écrire</LienBouton>}<BoutonFormulaire petit variante="secondaire" ressource="comptes" id={x.id} champs={champsCompte} valeurs={x} titre={`Rôle de ${nomDe(x)}`}>Changer le rôle</BoutonFormulaire>{x.actif && x.role !== "CLIENT" && <BoutonReinitialiser id={x.id} nom={nomDe(x)} />}<BoutonActiver id={x.id} nom={nomDe(x)} actif={x.actif} /></>} /></Bloc><Pages base="/espace/comptes" page={page} suite={suite} garder={{ q, role: filtre }} /></div></div></>;
}
