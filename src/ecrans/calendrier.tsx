import type { Metadata } from "next";
import Link from "@/components/ui/lien";
import { Bloc, EnTetePage, LienBouton, Vide } from "@/components/ui/base";
import { lignes, nomDe, type Recherche } from "@/lib/donnees";
import { aujourdhui, formaterDate } from "@/lib/format";
import { exiger, droits } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Calendrier" };
const GENRES = { tache: ["Tâche", "bg-ivoire text-brun"], jalon: ["Étape", "bg-[#dbe3ea] text-nuit"], livraison: ["Livraison", "bg-nuit text-white"], affectation: ["Affectation", "bg-[#dcebe3] text-[#1f4d38]"], entretien: ["Entretien", "bg-[#e4e8eb] text-ardoise-fonce"], bail: ["Fin de bail", "bg-[#f7dfdb] text-[#7d2218]"], contrat: ["Fin de contrat", "bg-[#f7dfdb] text-[#7d2218]"], facture: ["Facture à payer", "bg-ivoire text-brun"] } as const;
type Evenement = { id: string; date: string; genre: keyof typeof GENRES; titre: string; href: string };
const decaler = (mois: string, n: number) => new Date(Date.UTC(Number(mois.slice(0, 4)), Number(mois.slice(5, 7)) - 1 + n, 1)).toISOString().slice(0, 7);

export default async function Calendrier({ searchParams }: Recherche) {
  const profil = await exiger(), d = droits(profil), r = await searchParams, s = await supabaseServeur(), jour = aujourdhui();
  if (d.client) redirect("/espace");
  const mois = typeof r.mois === "string" && /^20\d{2}-(0[1-9]|1[0-2])$/.test(r.mois) ? r.mois : jour.slice(0, 7), debut = `${mois}-01`, fin = `${decaler(mois, 1)}-01`, e: Evenement[] = [];
  await Promise.all([
    s.from("taches").select("id, titre, echeance").neq("statut", "ANNULEE").gte("echeance", debut).lt("echeance", fin).limit(500).then((x) => lignes(x).forEach((t) => e.push({ id: t.id, date: t.echeance!, genre: "tache", titre: t.titre, href: "/espace/taches" }))),
    s.from("affectations").select("id, employe_id, projet_nom, date_debut, employes(prenom, nom)").gte("date_debut", debut).lt("date_debut", fin).limit(500).then((x) => lignes(x).forEach((a) => e.push({ id: a.id, date: a.date_debut, genre: "affectation", titre: `${nomDe(a.employes)}, ${a.projet_nom}`, href: d.encadreBtp ? `/espace/equipes/${a.employe_id}` : "/espace/mon-chantier" }))),
    d.encadreBtp && s.from("jalons").select("id, nom, date_prevue, projet_id, projets(nom)").gte("date_prevue", debut).lt("date_prevue", fin).limit(500).then((x) => lignes(x).forEach((j) => e.push({ id: j.id, date: j.date_prevue!, genre: "jalon", titre: `${j.nom}, ${j.projets?.nom}`, href: `/espace/chantiers/${j.projet_id}` }))),
    d.encadreBtp && s.from("projets").select("id, nom, date_livraison").neq("statut", "ANNULE").gte("date_livraison", debut).lt("date_livraison", fin).limit(500).then((x) => lignes(x).forEach((p) => e.push({ id: p.id, date: p.date_livraison!, genre: "livraison", titre: p.nom, href: `/espace/chantiers/${p.id}` }))),
    d.encadreBtp && s.from("machines").select("id, type, prochaine_maintenance").gte("prochaine_maintenance", debut).lt("prochaine_maintenance", fin).limit(500).then((x) => lignes(x).forEach((m) => e.push({ id: m.id, date: m.prochaine_maintenance!, genre: "entretien", titre: m.type, href: "/espace/moyens?onglet=machines" }))),
    d.encadreBtp && s.from("factures").select("id, numero, date_echeance").eq("type", "FACTURE").eq("statut", "EN_ATTENTE").gte("date_echeance", debut).lt("date_echeance", fin).limit(500).then((x) => lignes(x).forEach((f) => e.push({ id: f.id, date: f.date_echeance!, genre: "facture", titre: f.numero ?? "Facture", href: `/espace/factures/${f.id}` }))),
    d.immo && s.from("baux").select("id, date_fin, biens(titre)").eq("statut", "ACTIF").gte("date_fin", debut).lt("date_fin", fin).limit(500).then((x) => lignes(x).forEach((b) => e.push({ id: b.id, date: b.date_fin!, genre: "bail", titre: b.biens?.titre ?? "Bail", href: "/espace/contrats?onglet=echeances" }))),
    d.immo && s.from("contrats_gestion").select("id, date_fin, biens(titre)").eq("statut", "ACTIF").gte("date_fin", debut).lt("date_fin", fin).limit(500).then((x) => lignes(x).forEach((c) => e.push({ id: c.id, date: c.date_fin!, genre: "contrat", titre: c.biens?.titre ?? "Contrat de gestion", href: "/espace/contrats?onglet=echeances" }))),
  ]);
  e.sort((a, b) => a.date.localeCompare(b.date) || a.titre.localeCompare(b.titre));
  const parJour = new Map<string, Evenement[]>();
  for (const x of e) parJour.set(x.date, [...(parJour.get(x.date) ?? []), x]);
  const nombre = Math.round((Date.parse(fin) - Date.parse(debut)) / 864e5), vides = (new Date(`${debut}T12:00:00Z`).getUTCDay() + 6) % 7;
  const jours = Array.from({ length: nombre }, (_, i) => `${mois}-${String(i + 1).padStart(2, "0")}`), cases: (string | null)[] = [...Array<null>(vides).fill(null), ...jours];
  while (cases.length % 7) cases.push(null);
  const titre = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${debut}T12:00:00Z`));
  const etiquette = (x: Evenement) => <Link href={x.href} className={`block px-2 py-1 break-words hover:underline ${GENRES[x.genre][1]}`}><span className="font-semibold">{GENRES[x.genre][0]}</span> {x.titre}</Link>;
  return (
    <>
      <EnTetePage titre="Calendrier" texte={d.encadreBtp || d.immo ? "Échéances des tâches, étapes, livraisons, entretiens et contrats. Chaque ligne ouvre le dossier concerné." : "Vos tâches et vos affectations."} />
      <nav aria-label="Mois" className="mb-5 flex flex-wrap items-center gap-3"><LienBouton variante="secondaire" href={`?mois=${decaler(mois, -1)}`}>Mois précédent</LienBouton><h2 className="text-xl first-letter:uppercase">{titre}</h2><LienBouton variante="secondaire" href={`?mois=${decaler(mois, 1)}`}>Mois suivant</LienBouton>{mois !== jour.slice(0, 7) && <LienBouton variante="discret" href="/espace/calendrier">Aujourd&apos;hui</LienBouton>}</nav>
      <Bloc className="max-lg:hidden"><table className="w-full table-fixed border-collapse text-sm"><caption className="sr-only">Calendrier de {titre}</caption><thead><tr>{["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"].map((x) => <th key={x} scope="col" className="border-b border-trait px-2 py-2 text-left font-medium text-ardoise-fonce">{x}</th>)}</tr></thead>
        <tbody>{Array.from({ length: cases.length / 7 }, (_, i) => <tr key={i}>{cases.slice(i * 7, i * 7 + 7).map((c, k) => <td key={k} className={`h-28 border border-trait p-1.5 align-top ${c ? "" : "bg-fond"}`}>{c && <><span className={`inline-block min-w-7 px-1 text-center font-semibold tabular-nums ${c === jour ? "bg-or" : ""}`}>{Number(c.slice(8))}{c === jour && <span className="sr-only">, aujourd&apos;hui</span>}</span><ul className="mt-1 space-y-1">{(parJour.get(c) ?? []).map((x) => <li key={x.genre + x.id}>{etiquette(x)}</li>)}</ul></>}</td>)}</tr>)}</tbody></table></Bloc>
      <Bloc className="lg:hidden">{parJour.size ? <ul className="divide-y divide-trait">{[...parJour].map(([c, l]) => <li key={c} className="px-4 py-3"><h3 className="mb-2 font-semibold">{formaterDate(c)}{c === jour && ", aujourd'hui"}</h3><ul className="space-y-1.5">{l.map((x) => <li key={x.genre + x.id}>{etiquette(x)}</li>)}</ul></li>)}</ul> : <Vide>Rien de prévu ce mois-ci.</Vide>}</Bloc>
    </>
  );
}
