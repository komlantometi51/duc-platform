"use client";
import { Camera, Check, Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useAvis } from "@/components/ui/avis";
import { Bouton, styleBouton } from "@/components/ui/base";
import { alleger } from "@/components/ui/champ-photos";
import { aujourdhui, formaterDate, formaterNombre } from "@/lib/format";
import { cleBrouillon, ecrireBrouillon, effacerBrouillon, enNombre, envoyer, garderPage, garderPhoto, lireBrouillon, lirePhoto, oublierPhoto, type Brouillon, type LigneMateriau, type Saisie } from "@/lib/hors-ligne";
import { MATERIAUX_COURANTS } from "@/lib/libelles";

type Stock = { id: string; nom: string; unite: string; avant: number; reste: number };
type Props = {
  moi: string; chantier: { id: string; nom: string }; jour: string; equipe: { id: string; nom: string; metier: string }[]; stock: Stock[];
  existant: { saisie: Saisie; statut: "A_RELIRE" | "A_CORRIGER"; correction: string | null } | null;
};
const VIDE: Saisie = { travaille: true, travaux: "", presents: [], autres: "", materiaux: [], manquants: [], pannes: "", problemes: "", note: "", photos: [] };
/** Les matériaux du chantier sont toujours affichés, même sans mouvement. */
const completer = (l: LigneMateriau[], stock: Stock[]) => [...stock.map((s) => l.find((x) => x.stock_id === s.id || (!x.stock_id && x.nom.trim().toLowerCase() === s.nom.toLowerCase())) ?? { stock_id: s.id, nom: s.nom, unite: s.unite, recu: "", utilise: "", compte: "" }), ...l.filter((x) => !x.stock_id && !stock.some((s) => s.nom.toLowerCase() === x.nom.trim().toLowerCase()))];

const Partie = ({ titre, children, aide }: { titre: string; children: ReactNode; aide?: string }) => <section className="border border-trait bg-white p-4 sm:p-5"><h2 className="text-xl">{titre}</h2>{aide && <p className="mt-1 text-ardoise-fonce">{aide}</p>}<div className="mt-3">{children}</div></section>;
function Zone({ label, valeur, changer, aide, lignes = 3, max }: { label: string; valeur: string; changer: (v: string) => void; aide?: string; lignes?: number; max: number }) {
  const id = useId();
  return <div><label htmlFor={id} className="mb-1 block font-medium">{label}</label><textarea id={id} rows={lignes} maxLength={max} value={valeur} onChange={(e) => changer(e.target.value)} className="champ text-lg" aria-describedby={aide && `${id}-a`} />{aide && <p id={`${id}-a`} className="mt-1 text-sm text-ardoise-fonce">{aide}</p>}</div>;
}
function Nombre({ label, valeur, changer, unite }: { label: string; valeur: string; changer: (v: string) => void; unite?: string }) {
  const id = useId();
  return <div className="min-w-0 flex-1 basis-28"><label htmlFor={id} className="mb-1 block">{label}</label><input id={id} inputMode="decimal" autoComplete="off" value={valeur} placeholder={unite} onChange={(e) => changer(e.target.value.replace(/[^\d.,]/g, "").slice(0, 10))} className="champ text-lg tabular-nums" /></div>;
}

export function FormulaireRapport({ moi, chantier, jour: jourPage, equipe, stock, existant }: Props) {
  const [b, setB] = useState<Brouillon | null>(null), [apercus, setApercus] = useState<Record<string, string>>({}), [etat, setEtat] = useState<{ sorte: "envoye" | "attente" | "refus" | "travail"; message?: string } | null>(null);
  const [garde, setGarde] = useState(false), [ajout, setAjout] = useState(false), avis = useAvis(), routeur = useRouter(), idListe = useId(), alerte = useRef<HTMLDivElement>(null);
  // La page peut avoir été gardée hier : la date vient de l'adresse ou du téléphone, jamais de la copie.
  useEffect(() => {
    let actif = true;
    const q = new URLSearchParams(location.search).get("jour"), jour = q && /^\d{4}-\d{2}-\d{2}$/.test(q) ? q : aujourdhui(), cle = cleBrouillon(moi, chantier.id, jour);
    void lireBrouillon(cle).then(async (trouve) => {
      const saisie = trouve?.saisie ?? (existant && jour === jourPage ? existant.saisie : VIDE);
      const complet: Brouillon = { cle, moi, chantier: chantier.id, nom: chantier.nom, jour, aEnvoyer: false, ...trouve, saisie: { ...saisie, materiaux: completer(saisie.materiaux, stock) } };
      if (!actif) return;
      setB(complet); setGarde(!!trouve);
      if (complet.aEnvoyer) setEtat({ sorte: "attente" }); else if (complet.refus) setEtat({ sorte: "refus", message: complet.refus });
      const vues: Record<string, string> = {};
      for (const p of complet.saisie.photos) { const x = await lirePhoto(p.chemin); if (x) vues[p.chemin] = URL.createObjectURL(x); }
      if (actif) setApercus((a) => ({ ...vues, ...a }));
    });
    void garderPage(`/equipe/rapport-du-soir/${chantier.id}`);
    return () => { actif = false; };
    // Les données de départ ne changent pas tant que la page est ouverte.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const changer = useCallback((f: (s: Saisie) => Partial<Saisie>) => {
    setEtat((e) => (e?.sorte === "travail" ? e : null));
    setB((x) => {
      if (!x) return x;
      const n = { ...x, saisie: { ...x.saisie, ...f(x.saisie) }, aEnvoyer: false, refus: undefined };
      void ecrireBrouillon(n).then(() => setGarde(true), () => setGarde(false));
      return n;
    });
  }, []);
  if (!b) return <p role="status">Ouverture du rapport</p>;
  if (etat?.sorte === "envoye") return <div role="status" className="border-l-4 border-or bg-white p-5"><h2 className="text-2xl">Rapport envoyé</h2><p className="mt-2">Merci. L&apos;administrateur va le relire. Vous serez prévenu s&apos;il faut corriger quelque chose.</p><div className="mt-4"><Bouton onClick={() => { routeur.push("/equipe/mon-chantier"); routeur.refresh(); }}>Retour à mon chantier</Bouton></div></div>;

  const s = b.saisie, ici = b.jour === jourPage, avantDe = (m: LigneMateriau) => { const x = stock.find((y) => y.id === m.stock_id || y.nom.toLowerCase() === m.nom.trim().toLowerCase()); return x ? (ici ? x.avant : x.reste) : 0; };
  const materiau = (i: number, v: Partial<LigneMateriau>) => changer((x) => ({ materiaux: x.materiaux.map((m, j) => (j === i ? { ...m, ...v } : m)) }));
  const ajouterPhotos = async (liste: FileList | null) => {
    if (!liste?.length) return;
    setAjout(true);
    for (const f of Array.from(liste).slice(0, 12 - s.photos.length)) try {
      const blob = await alleger(f, 1400), chemin = `${chantier.id}/${crypto.randomUUID()}.webp`;
      await garderPhoto(chemin, blob);
      setApercus((a) => ({ ...a, [chemin]: URL.createObjectURL(blob) }));
      changer((x) => ({ photos: [...x.photos, { chemin, envoyee: false }] }));
    } catch { avis(`La photo « ${f.name} » n'a pas pu être gardée.`, true); }
    setAjout(false);
  };
  const soumettre = async () => {
    const negatif = s.materiaux.find((m) => enNombre(m.compte) === null && avantDe(m) + (enNombre(m.recu) ?? 0) - (enNombre(m.utilise) ?? 0) < 0);
    const refus = s.travaille && s.travaux.trim().length < 5 ? "Décrivez les travaux réalisés." : s.travaille && negatif ? `${negatif.nom} : vous avez utilisé plus que ce qu'il y avait. Vérifiez, ou comptez ce qui reste.` : s.materiaux.some((m) => !m.stock_id && !m.nom.trim() && (m.recu || m.utilise)) ? "Écrivez le nom du matériau ajouté." : null;
    if (refus) { setEtat({ sorte: "refus", message: refus }); setTimeout(() => alerte.current?.scrollIntoView({ block: "center" }), 30); return; }
    const n = { ...b, aEnvoyer: true, refus: undefined };
    setEtat({ sorte: "travail" });
    try { await ecrireBrouillon(n); } catch { setEtat({ sorte: "refus", message: "Le téléphone n'a plus de place. Libérez de la mémoire, puis réessayez." }); return; }
    setB(n);
    const r = await envoyer(n.cle);
    if (r.etat === "attente") dispatchEvent(new Event("duc-rapport"));
    setEtat(r.etat === "envoye" ? { sorte: "envoye" } : r.etat === "attente" ? { sorte: "attente" } : { sorte: "refus", message: r.message });
    if (r.etat === "envoye") scrollTo(0, 0);
  };
  const effacer = async () => { if (confirm("Effacer ce brouillon et ses photos ?")) { await effacerBrouillon(b); location.reload(); } };
  const tous = equipe.length > 0 && equipe.every((e) => s.presents.includes(e.id));
  return (
    <form onSubmit={(e) => { e.preventDefault(); void soumettre(); }} noValidate className="max-w-3xl space-y-5 pb-28">
      <p className="text-lg">Rapport du <strong>{formaterDate(b.jour)}</strong></p>
      {existant?.correction && ici && <div className="border-l-4 border-danger bg-[#f7dfdb] px-4 py-3"><p className="font-semibold">À corriger</p><p className="whitespace-pre-line">{existant.correction}</p></div>}
      <fieldset className="grid grid-cols-2 gap-2"><legend className="sr-only">Y a-t-il eu du travail ?</legend>{([[true, "On a travaillé"], [false, "Pas de travail"]] as const).map(([v, l]) => <label key={l} className={`grid min-h-14 cursor-pointer place-items-center border-2 px-2 text-center text-lg font-semibold has-focus-visible:outline-3 has-focus-visible:outline-or ${s.travaille === v ? "border-nuit bg-nuit text-white" : "border-trait bg-white"}`}><input type="radio" name="travaille" className="sr-only" checked={s.travaille === v} onChange={() => changer(() => ({ travaille: v }))} />{l}</label>)}</fieldset>
      <Partie titre={s.travaille ? "Travaux réalisés" : "Pourquoi ?"}><Zone label={s.travaille ? "Qu'est-ce qui a été fait aujourd'hui ?" : "Pluie, jour férié, manque de matériaux"} valeur={s.travaux} max={5000} lignes={4} changer={(v) => changer(() => ({ travaux: v }))} /></Partie>
      {s.travaille && <>
        <Partie titre="Ouvriers présents">
          {equipe.length > 0 ? <><Bouton petit variante="secondaire" onClick={() => changer(() => ({ presents: tous ? [] : equipe.map((e) => e.id) }))}>{tous ? "Tout décocher" : "Tous présents"}</Bouton>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">{equipe.map((e) => { const la = s.presents.includes(e.id); return <li key={e.id}><label className={`flex min-h-14 cursor-pointer items-center gap-3 border-2 px-3 has-focus-visible:outline-3 has-focus-visible:outline-or ${la ? "border-nuit bg-[#e4e8eb]" : "border-trait"}`}><input type="checkbox" className="sr-only" checked={la} onChange={() => changer((x) => ({ presents: la ? x.presents.filter((i) => i !== e.id) : [...x.presents, e.id] }))} /><span aria-hidden className={`grid size-7 shrink-0 place-items-center border-2 ${la ? "border-nuit bg-nuit text-white" : "border-ardoise"}`}>{la && <Check size={18} />}</span><span className="min-w-0"><span className="block font-semibold">{e.nom}</span><span className="block text-sm text-ardoise-fonce">{e.metier}</span></span></label></li>; })}</ul></> : <p className="text-ardoise-fonce">Personne n&apos;est encore affecté à ce chantier.</p>}
          <div className="mt-4 max-w-56"><Nombre label="Autres personnes présentes" valeur={s.autres} changer={(v) => changer(() => ({ autres: v.replace(/\D/g, "").slice(0, 3) }))} /></div>
        </Partie>
        <Partie titre="Matériaux" aide="Écrivez ce qui est arrivé et ce qui a servi. Le reste se calcule tout seul.">
          <datalist id={idListe}>{MATERIAUX_COURANTS.map((m) => <option key={m} value={m} />)}</datalist>
          <ul className="space-y-4">{s.materiaux.map((m, i) => {
            const avant = avantDe(m), reste = Math.round((avant + (enNombre(m.recu) ?? 0) - (enNombre(m.utilise) ?? 0)) * 100) / 100, compte = enNombre(m.compte), ecart = compte === null ? 0 : Math.round((compte - reste) * 100) / 100;
            return <li key={m.stock_id ?? `n${i}`} className="border-t border-trait pt-4 first:border-0 first:pt-0" data-materiau={m.nom}>
              {m.stock_id ? <h3 className="text-lg">{m.nom} <span className="font-normal text-ardoise-fonce">avant : {formaterNombre(avant)} {m.unite}</span></h3>
                : <div className="flex flex-wrap items-end gap-3"><label className="flex-2 basis-40">Matériau<input list={idListe} value={m.nom} maxLength={100} onChange={(e) => materiau(i, { nom: e.target.value })} className="champ mt-1 text-lg" /></label><label className="flex-1 basis-24">Unité<input value={m.unite} maxLength={30} onChange={(e) => materiau(i, { unite: e.target.value })} className="champ mt-1 text-lg" /></label><button type="button" aria-label={`Retirer ${m.nom || "ce matériau"}`} className="grid size-11 place-items-center border border-ardoise" onClick={() => changer((x) => ({ materiaux: x.materiaux.filter((_, j) => j !== i) }))}><X aria-hidden /></button></div>}
              <div className="mt-2 flex flex-wrap gap-3"><Nombre label="Reçu" valeur={m.recu} unite="0" changer={(v) => materiau(i, { recu: v })} /><Nombre label="Utilisé" valeur={m.utilise} unite="0" changer={(v) => materiau(i, { utilise: v })} /><Nombre label="Compté (facultatif)" valeur={m.compte} changer={(v) => materiau(i, { compte: v })} /></div>
              <p className={`mt-2 text-lg ${reste < 0 && compte === null ? "font-semibold text-danger" : ""}`}>Reste : <strong data-reste>{formaterNombre(compte ?? reste)}</strong> {m.unite}{reste < 0 && compte === null && ". Vérifiez les quantités."}</p>
              {ecart !== 0 && <p className="font-semibold text-danger">Écart : {ecart > 0 ? "+" : "−"}{formaterNombre(Math.abs(ecart))} {m.unite} par rapport au calcul ({formaterNombre(reste)}). Il sera signalé.</p>}
            </li>; })}</ul>
          <Bouton variante="secondaire" className="mt-4" onClick={() => changer((x) => ({ materiaux: [...x.materiaux, { stock_id: null, nom: "", unite: "sacs", recu: "", utilise: "", compte: "" }] }))}><Plus aria-hidden className="size-5" />Ajouter un matériau</Bouton>
        </Partie>
      </>}
      <Partie titre="Ce qui manque">
        <ul className="space-y-3">{s.manquants.map((m, i) => <li key={i} className="flex flex-wrap items-end gap-3"><label className="flex-2 basis-40">Il manque<input list={idListe} value={m.nom} maxLength={100} onChange={(e) => changer((x) => ({ manquants: x.manquants.map((y, j) => (j === i ? { ...y, nom: e.target.value } : y)) }))} className="champ mt-1 text-lg" /></label><label className="flex-1 basis-24">Combien<input value={m.quantite} maxLength={20} onChange={(e) => changer((x) => ({ manquants: x.manquants.map((y, j) => (j === i ? { ...y, quantite: e.target.value } : y)) }))} className="champ mt-1 text-lg" /></label><button type="button" aria-label={`Retirer ${m.nom || "cette ligne"}`} className="grid size-11 place-items-center border border-ardoise" onClick={() => changer((x) => ({ manquants: x.manquants.filter((_, j) => j !== i) }))}><X aria-hidden /></button></li>)}</ul>
        <Bouton variante="secondaire" className={s.manquants.length ? "mt-4" : ""} onClick={() => changer((x) => ({ manquants: [...x.manquants, { nom: "", quantite: "" }] }))}><Plus aria-hidden className="size-5" />Signaler un manque</Bouton>
      </Partie>
      <Partie titre="Pannes et problèmes"><div className="space-y-4"><Zone label="Machine ou outil en panne" lignes={2} max={2000} valeur={s.pannes} changer={(v) => changer(() => ({ pannes: v }))} /><Zone label="Problème, retard ou accident" lignes={2} max={2000} valeur={s.problemes} changer={(v) => changer(() => ({ problemes: v }))} /></div></Partie>
      <Partie titre="Photos">
        {s.photos.length > 0 && <ul className="mb-3 grid grid-cols-3 gap-2 sm:grid-cols-4">{s.photos.map((p, i) => <li key={p.chemin} className="relative aspect-square bg-fond">
          {/* eslint-disable-next-line @next/next/no-img-element -- photo du téléphone, déjà réduite */}
          {apercus[p.chemin] ? <img src={apercus[p.chemin]} alt={`Photo ${i + 1}`} className="size-full object-cover" /> : <span className="grid size-full place-items-center p-1 text-center text-sm">Photo {i + 1} déjà envoyée</span>}
          <button type="button" className="absolute top-1 right-1 grid size-10 place-items-center bg-nuit text-white" aria-label={`Retirer la photo ${i + 1}`} onClick={() => { changer((x) => ({ photos: x.photos.filter((y) => y.chemin !== p.chemin) })); void oublierPhoto(p.chemin); }}><X size={20} aria-hidden /></button></li>)}</ul>}
        <label className={`${styleBouton("secondaire")} cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-or`}><Camera aria-hidden className="size-5" />{ajout ? "Préparation" : "Ajouter des photos"}<input type="file" accept="image/*" multiple disabled={ajout || s.photos.length >= 12} className="sr-only" onChange={(e) => { void ajouterPhotos(e.target.files); e.target.value = ""; }} /></label>
        <p className="mt-1 text-sm text-ardoise-fonce">12 photos au maximum.</p>
      </Partie>
      <Partie titre="Note pour le bureau"><Zone label="Réservée à la direction" aide="Le client ne la verra jamais." lignes={2} max={2000} valeur={s.note} changer={(v) => changer(() => ({ note: v }))} /></Partie>
      <div ref={alerte} aria-live="polite">
        {etat?.sorte === "refus" && <p role="alert" className="border-l-4 border-danger bg-[#f7dfdb] px-4 py-3">{etat.message}</p>}
        {etat?.sorte === "attente" && <p className="border-l-4 border-or bg-ivoire px-4 py-3"><strong>Pas de réseau.</strong> Le rapport est gardé sur ce téléphone. Il partira tout seul quand la connexion reviendra et que le site sera ouvert.</p>}
      </div>
      <div className="flex flex-wrap items-center gap-4"><button type="submit" disabled={etat?.sorte === "travail" || ajout} className={`${styleBouton("principal")} min-h-14! w-full text-lg sm:w-auto`}>{etat?.sorte === "travail" ? "Envoi en cours" : "Envoyer le rapport"}</button>
        {garde && <><p className="text-ardoise-fonce">Brouillon gardé sur ce téléphone.</p><button type="button" className="underline underline-offset-4" onClick={() => void effacer()}>Effacer</button></>}</div>
    </form>
  );
}
