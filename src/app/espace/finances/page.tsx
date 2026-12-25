import type { Metadata } from "next";
import * as C from "@/components/espace/champs";
import { Lien } from "@/components/espace/morceaux";
import { Bloc, Bouton, Chiffre, EnTetePage, LienBouton, Onglets, Statut, Tableau } from "@/components/ui/base";
import { BoutonAnnulerTransaction, BoutonFormulaire } from "@/components/ui/formulaire";
import { choix, lignes, loyersDuMois, moisCourant, nomDe, optionsClients, optionsEmployes, optionsProjets, type Recherche } from "@/lib/donnees";
import { fcfa, formaterDate, formaterHeure } from "@/lib/format";
import * as L from "@/lib/libelles";
import { avoir } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";

export const metadata: Metadata = { title: "Finances" };
const nomMois = (d: string) => new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
const TABLES: Record<string, string> = { paiements: "Encaissement", paies: "Paie", depenses: "Dépense" };
const CHAMPS_SUIVIS: Record<string, string> = { montant: "Montant", date_paiement: "Date", date_depense: "Date", mode: "Moyen", reference: "Référence", libelle: "Note", categorie: "Catégorie", fournisseur: "Fournisseur", reference_facture: "Numéro de facture", commission: "Commission", statut: "État" };
function differences(avant: Record<string, unknown>, apres: Record<string, unknown>) {
  const v = (c: string, x: unknown) => (c === "montant" || c === "commission" ? fcfa(Number(x)) : c === "statut" ? L.libelle(L.STATUTS_TRANSACTION, String(x)) : c === "mode" ? L.libelle(L.MODES_PAIEMENT, String(x)) : c.startsWith("date_") ? formaterDate(String(x)) : String(x ?? "vide"));
  return Object.entries(CHAMPS_SUIVIS).filter(([c]) => c in avant && avant[c] !== apres[c]).map(([c, l]) => `${l} : ${v(c, avant[c])}, devenu ${v(c, apres[c])}`);
}

export default async function Finances({ searchParams }: Recherche) {
  const { d } = await avoir("immo"), r = await searchParams, s = await supabaseServeur();
  const onglets: [string, string][] = [["encaissements", "Encaissements"], ["loyers", "Registre des loyers"], ...(d.admin ? [["paies", "Paies"], ["depenses", "Dépenses des chantiers"], ["factures", "Factures à encaisser"]] as [string, string][] : []), ["historique", "Corrections et annulations"]];
  const vue = choix(r.onglet, onglets.map((x) => x[0]));
  const mois = typeof r.mois === "string" && /^20\d{2}-(0[1-9]|1[0-2])$/.test(r.mois) ? `${r.mois}-01` : moisCourant();
  const suivant = new Date(Date.UTC(Number(mois.slice(0, 4)), Number(mois.slice(5, 7)), 1)).toISOString().slice(0, 10);

  const [baux, ventes, projets, factures, clients, employes] = await Promise.all([
    s.from("baux").select("id, loyer_mensuel, biens(titre), clients(prenom, nom)").eq("statut", "ACTIF").limit(1000), s.from("ventes").select("id, prix, biens(titre), clients(prenom, nom)").neq("statut", "ANNULEE").limit(500),
    d.admin ? optionsProjets() : [], d.admin ? s.from("factures").select("id, numero, objet, total_ttc, montant_paye, date_echeance, projets(id, nom, clients(prenom, nom))").eq("type", "FACTURE").eq("statut", "EN_ATTENTE").order("date_echeance").limit(500) : null, optionsClients(), d.admin ? optionsEmployes() : [],
  ]);
  const aPayer = factures ? lignes(factures) : [], natures = L.options(L.NATURES_PAIEMENT).filter((n) => d.admin || ["LOYER", "ACHAT", "COMMISSION"].includes(n.valeur));
  const optBaux = lignes(baux).map((b) => ({ valeur: b.id, libelle: `${nomDe(b.clients)}, ${b.biens?.titre}, ${fcfa(b.loyer_mensuel)}` }));
  const champsP = C.champsPaiement({ natures, baux: optBaux, ventes: lignes(ventes).map((v) => ({ valeur: v.id, libelle: `${nomDe(v.clients)}, ${v.biens?.titre}` })), projets, factures: aPayer.map((f) => ({ valeur: f.id, libelle: `${f.numero}, reste ${fcfa(Number(f.total_ttc) - Number(f.montant_paye))}` })), clients });
  const choixMois = ["encaissements", "loyers", "paies", "depenses"].includes(vue) && <form className="mb-5 flex max-w-sm items-end gap-2"><input type="hidden" name="onglet" value={vue} /><label className="flex-1">Mois<input type="month" name="mois" defaultValue={mois.slice(0, 7)} className="champ mt-1" /></label><Bouton type="submit" variante="secondaire">Afficher</Bouton></form>;
  const etat = (x: { statut: string; motif: string | null }) => <><Statut code={x.statut} libelles={L.STATUTS_TRANSACTION} />{x.motif && <span className="block text-sm text-ardoise-fonce">{x.motif}</span>}</>;
  const total = <T extends { statut: string; montant: number }>(l: T[]) => l.filter((x) => x.statut === "VALIDE").reduce((n, x) => n + Number(x.montant), 0);
  return (
    <>
      <EnTetePage titre="Finances" texte="Une transaction ne s'efface jamais. Elle se corrige ou s'annule, avec un motif gardé dans l'historique." action={<><BoutonFormulaire ressource="paiements" champs={champsP} titre="Enregistrer un encaissement" bouton="Enregistrer l'encaissement">Enregistrer un encaissement</BoutonFormulaire>{d.admin && <BoutonFormulaire variante="secondaire" ressource="paies" champs={C.champsPaie(employes, projets)} titre="Enregistrer une paie">Enregistrer une paie</BoutonFormulaire>}</>} />
      <Onglets base="/espace/finances" actif={vue} onglets={onglets} />{choixMois}
      {vue === "encaissements" && await (async () => {
        const l = lignes(await s.from("paiements").select("*, clients(id, prenom, nom), projets(nom), baux(biens(titre)), ventes(biens(titre)), factures(numero)").gte("date_paiement", mois).lt("date_paiement", suivant).order("date_paiement", { ascending: false }).limit(1000));
        return <><dl className="mb-5 grid gap-4 sm:grid-cols-2"><Chiffre titre={`Encaissé en ${nomMois(mois)}`} valeur={fcfa(total(l))} /><Chiffre titre="Dont commission de l'agence sur les loyers" valeur={fcfa(l.filter((x) => x.statut === "VALIDE").reduce((n, x) => n + Number(x.commission), 0))} /></dl>
          <Bloc><Tableau legende="Encaissements" lignes={l} vide="Aucun encaissement ce mois-ci." colonnes={[{ titre: "Reçu", cellule: (x) => x.numero }, { titre: "Client", cellule: (x) => x.clients ? <Lien href={`/espace/clients/${x.clients.id}`}>{nomDe(x.clients)}</Lien> : "Non précisé" }, { titre: "Type", cellule: (x) => <>{L.NATURES_PAIEMENT[x.nature]}<span className="block text-sm text-ardoise-fonce">{[x.baux?.biens?.titre ?? x.ventes?.biens?.titre ?? x.factures?.numero ?? x.projets?.nom, x.periode && nomMois(x.periode)].filter(Boolean).join(", ")}</span></> }, { titre: "Date", cellule: (x) => <>{formaterDate(x.date_paiement)}<span className="block text-sm text-ardoise-fonce">{L.MODES_PAIEMENT[x.mode]}</span></> }, { titre: "État", cellule: etat }, { titre: "Montant", nombre: true, cellule: (x) => <>{fcfa(x.montant)}{Number(x.commission) > 0 && <span className="block text-sm text-ardoise-fonce">commission {fcfa(x.commission)}</span>}</> }]}
            actions={(x) => <><LienBouton petit variante="secondaire" href={`/api/paiements/${x.id}/pdf`} prefetch={false}>Reçu PDF</LienBouton>{x.statut === "VALIDE" && <><BoutonFormulaire petit variante="secondaire" ressource="correction_paiement" id={x.id} champs={C.champsCorrectionPaiement} valeurs={{ ...x, motif: "" }} titre={`Corriger ${x.numero}`}>Corriger</BoutonFormulaire><BoutonAnnulerTransaction table="paiements" id={x.id} nom={x.numero ?? "le paiement"} /></>}</>} /></Bloc></>;
      })()}
      {vue === "loyers" && await (async () => {
        const l = await loyersDuMois(mois), attendu = l.reduce((n, x) => n + Number(x.loyer_mensuel), 0), reste = l.reduce((n, x) => n + x.reste, 0);
        return <><dl className="mb-5 grid gap-4 sm:grid-cols-3"><Chiffre titre="Loyers attendus" valeur={fcfa(attendu)} detail={nomMois(mois)} /><Chiffre titre="Reçus" valeur={fcfa(l.reduce((n, x) => n + x.paye, 0))} /><Chiffre titre="Reste à recevoir" valeur={fcfa(reste)} /></dl>
          <Bloc><Tableau legende="Registre des loyers" lignes={l} vide="Aucun bail actif sur ce mois." colonnes={[{ titre: "Locataire", cellule: (x) => <Lien href={`/espace/clients/${x.clients?.id}`}>{nomDe(x.clients)}</Lien> }, { titre: "Bien", cellule: (x) => x.biens?.titre }, { titre: "Loyer", nombre: true, cellule: (x) => fcfa(x.loyer_mensuel) }, { titre: "Payé", nombre: true, cellule: (x) => fcfa(x.paye) }, { titre: "Situation", cellule: (x) => x.reste === 0 ? <Statut code="PAYE" libelles={{ PAYE: "Payé" }} /> : <Statut code={x.paye ? "EN_ATTENTE" : "MANQUANT"} libelles={{ EN_ATTENTE: `Reste ${fcfa(x.reste)}`, MANQUANT: "Impayé" }} /> }]}
            actions={(x) => x.reste > 0 && <><BoutonFormulaire petit ressource="paiements" fixes={{ nature: "LOYER", bail_id: x.id }} champs={C.champsPaiement({ natures, baux: [], ventes: [], projets: [], factures: [], clients: [] }).filter((c) => ["periode", "montant", "date_paiement", "mode", "reference", "libelle"].includes(c.nom)).map((c) => ({ ...c, si: undefined }))} valeurs={{ montant: x.reste, periode: mois }} titre={`Loyer de ${nomDe(x.clients)}`} bouton="Enregistrer le loyer">Encaisser</BoutonFormulaire>
              {d.admin && x.clients?.profil_id && <LienBouton petit variante="secondaire" href={`/espace/messages?fil=${x.clients.profil_id}&brouillon=${encodeURIComponent(`Bonjour, sauf erreur de notre part, il reste ${fcfa(x.reste)} à régler pour le loyer de ${nomMois(mois)} (${x.biens?.titre}). Merci de nous dire quand vous pourrez le régler.`)}`}>Relancer</LienBouton>}</>} /></Bloc></>;
      })()}
      {vue === "paies" && await (async () => {
        const l = lignes(await s.from("paies").select("*, employes(id, prenom, nom, specialite), projets(nom)").gte("date_paiement", mois).lt("date_paiement", suivant).order("date_paiement", { ascending: false }).limit(1000));
        return <Bloc titre={`Payé en ${nomMois(mois)} : ${fcfa(total(l))}`}><Tableau legende="Paies" lignes={l} vide="Aucune paie ce mois-ci." colonnes={[{ titre: "Personne", cellule: (x) => <Lien href={`/espace/equipes/${x.employe_id}`}>{nomDe(x.employes)}</Lien> }, { titre: "Mois travaillé", cellule: (x) => nomMois(x.periode) }, { titre: "Chantier", cellule: (x) => x.projets?.nom ?? "Hors chantier" }, { titre: "Payée le", cellule: (x) => formaterDate(x.date_paiement) }, { titre: "État", cellule: etat }, { titre: "Montant", nombre: true, cellule: (x) => fcfa(x.montant) }]}
          actions={(x) => x.statut === "VALIDE" && <><BoutonFormulaire petit variante="secondaire" ressource="correction_paie" id={x.id} champs={C.champsCorrectionPaie} valeurs={{ ...x, motif: "" }} titre="Corriger la paie">Corriger</BoutonFormulaire><BoutonAnnulerTransaction table="paies" id={x.id} nom={`paie de ${nomDe(x.employes)}`} /></>} /></Bloc>;
      })()}
      {vue === "depenses" && await (async () => {
        const l = lignes(await s.from("depenses").select("*, projets(id, nom)").gte("date_depense", mois).lt("date_depense", suivant).order("date_depense", { ascending: false }).limit(1000));
        return <Bloc titre={`Dépensé en ${nomMois(mois)} : ${fcfa(total(l))}`} action={<BoutonFormulaire petit ressource="depenses" champs={[{ nom: "projet_id", label: "Chantier", type: "liste", requis: true, options: projets, large: true }, ...C.champsDepense]} titre="Nouvelle dépense">Ajouter une dépense</BoutonFormulaire>}><Tableau legende="Dépenses" lignes={l} vide="Aucune dépense ce mois-ci." colonnes={[{ titre: "Dépense", cellule: (x) => x.libelle }, { titre: "Chantier", cellule: (x) => <Lien href={`/espace/chantiers/${x.projet_id}?onglet=budget`}>{x.projets?.nom}</Lien> }, { titre: "Fournisseur", cellule: (x) => [x.fournisseur, x.reference_facture].filter(Boolean).join(", ") || "Non renseigné" }, { titre: "Date", cellule: (x) => formaterDate(x.date_depense) }, { titre: "État", cellule: etat }, { titre: "Montant", nombre: true, cellule: (x) => fcfa(x.montant) }]}
          actions={(x) => x.statut === "VALIDE" && <><BoutonFormulaire petit variante="secondaire" ressource="correction_depense" id={x.id} champs={C.champsCorrectionDepense} valeurs={{ ...x, motif: "" }} titre="Corriger la dépense">Corriger</BoutonFormulaire><BoutonAnnulerTransaction table="depenses" id={x.id} nom={x.libelle} /></>} /></Bloc>;
      })()}
      {vue === "factures" && <Bloc titre={`Reste à encaisser : ${fcfa(aPayer.reduce((n, f) => n + Number(f.total_ttc) - Number(f.montant_paye), 0))}`}><Tableau legende="Factures à encaisser" lignes={aPayer} vide="Toutes les factures émises sont payées." colonnes={[{ titre: "Facture", cellule: (x) => <Lien href={`/espace/factures/${x.id}`}>{x.numero}</Lien> }, { titre: "Client", cellule: (x) => nomDe(x.projets?.clients, "Sans client") }, { titre: "Chantier", cellule: (x) => x.projets?.nom }, { titre: "Échéance", cellule: (x) => formaterDate(x.date_echeance) }, { titre: "Total", nombre: true, cellule: (x) => fcfa(x.total_ttc) }, { titre: "Reste", nombre: true, cellule: (x) => fcfa(Number(x.total_ttc) - Number(x.montant_paye)) }]} /></Bloc>}
      {vue === "historique" && <Bloc><Tableau legende="Corrections et annulations" lignes={lignes(await s.from("historique_transactions").select("*").order("id", { ascending: false }).limit(300))} vide="Aucune correction, aucune annulation." colonnes={[{ titre: "Transaction", cellule: (x) => <>{TABLES[x.table_source]} {(x.avant as Record<string, string>).numero}<span className="block text-sm font-normal text-ardoise-fonce">{x.action}</span></> }, { titre: "Quand", cellule: (x) => formaterHeure(x.created_at) }, { titre: "Par", cellule: (x) => x.acteur_nom }, { titre: "Changement", cellule: (x) => <ul>{differences(x.avant as Record<string, unknown>, x.apres as Record<string, unknown>).map((t) => <li key={t}>{t}</li>)}</ul> }, { titre: "Motif", cellule: (x) => x.motif }]} /></Bloc>}
    </>
  );
}
