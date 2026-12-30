import type { Metadata } from "next";
import { Bloc, EnTetePage, LienBouton, Onglets, Pages, Statut, Vide } from "@/components/ui/base";
import { BoutonStatut, BoutonSupprimer } from "@/components/ui/formulaire";
import { choix, lignes, nomDe, type Recherche } from "@/lib/donnees";
import { formaterHeure } from "@/lib/format";
import { STATUTS_DEMANDE } from "@/lib/libelles";
import { bornes, decouper, numero } from "@/lib/pages";
import { avoir } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";
import { decoder, resumer } from "@/lib/visite/plan";

/** Finitions choisies pendant la visite de la maison témoin. */
function ChoixMaison({ code }: { code: string }) {
  const c = decoder(code); if (!c) return null;
  return <details className="mt-3 max-w-prose border border-trait bg-fond"><summary className="min-h-11 cursor-pointer px-4 py-2.5 font-semibold">Choix faits dans la maison témoin</summary><div className="px-4 pb-4"><dl className="space-y-1">{resumer(c).map((l) => <div key={l.titre}><dt className="inline font-medium">{l.titre} : </dt><dd className="inline">{l.valeur}</dd></div>)}</dl><LienBouton petit variante="secondaire" className="mt-3" href={`/visite-virtuelle/maison?choix=${code}`}>Revoir cette maison en 3D</LienBouton></div></details>;
}
export const metadata: Metadata = { title: "Demandes reçues" };
export default async function Demandes({ searchParams }: Recherche) {
  const { d } = await avoir("immo"), r = await searchParams, page = numero(r.page), vue = d.admin ? choix(r.onglet, ["biens", "contact"] as const) : "biens", s = await supabaseServeur();
  const { l, suite } = decouper(vue === "biens"
    ? lignes(await s.from("demandes_immo").select("*, biens(id, titre), profils(id, prenom, nom, email, telephone)").order("statut").order("created_at", { ascending: false }).order("id").range(...bornes(page))).map((x) => ({ id: x.id, statut: x.statut, message: x.message, created_at: x.created_at, titre: x.biens?.titre ?? "Bien supprimé", qui: nomDe(x.profils), email: x.profils?.email, telephone: x.profils?.telephone, compte: x.profils?.id, choix: null as string | null }))
    : lignes(await s.from("contacts").select("*").order("statut").order("created_at", { ascending: false }).order("id").range(...bornes(page))).map((x) => ({ id: x.id, statut: x.statut, message: x.message, created_at: x.created_at, titre: x.sujet, qui: x.nom, email: x.email as string | undefined, telephone: x.telephone as string | null | undefined, compte: undefined as string | undefined, choix: x.choix_maison })));
  const table = vue === "biens" ? "demandes_immo" : "contacts";
  return (
    <>
      <EnTetePage titre="Demandes reçues" />
      {d.admin && <Onglets base="/espace/demandes" actif={vue} onglets={[["biens", "Demandes sur les biens"], ["contact", "Messages du site"]]} />}
      <Bloc>{l.length ? <ul className="divide-y divide-trait">{l.map((x) => (
        <li key={x.id} className="p-5"><div className="flex flex-wrap items-start justify-between gap-3"><h2 className="text-lg">{x.titre}</h2><Statut code={x.statut} libelles={STATUTS_DEMANDE} /></div>
          <p className="text-ardoise-fonce">{x.qui}, {formaterHeure(x.created_at)}</p><p className="mt-2 max-w-prose whitespace-pre-line">{x.message}</p>{x.choix && <ChoixMaison code={x.choix} />}
          <p className="mt-3 flex flex-wrap gap-x-5">{x.email && <a className="underline underline-offset-4" href={`mailto:${x.email}`}>{x.email}</a>}{x.telephone && <a className="underline underline-offset-4" href={`tel:${x.telephone.replace(/\s/g, "")}`}>{x.telephone}</a>}</p>
          <div className="mt-3 flex flex-wrap gap-2">{x.statut === "NOUVELLE" ? <BoutonStatut table={table} id={x.id} statut="TRAITEE">Marquer comme traitée</BoutonStatut> : <BoutonStatut table={table} id={x.id} statut="NOUVELLE">Rouvrir</BoutonStatut>}{x.compte && <LienBouton petit variante="secondaire" prefetch={false} href={`/espace/messages?avec=${x.compte}`}>Répondre</LienBouton>}<BoutonSupprimer table={table} id={x.id} nom={x.titre} /></div></li>))}</ul> : <Vide>Aucune demande pour le moment.</Vide>}</Bloc>
      <Pages base="/espace/demandes" page={page} suite={suite} garder={{ onglet: vue }} />
    </>
  );
}
