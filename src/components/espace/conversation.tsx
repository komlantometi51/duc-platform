"use client";
import { FileText, Paperclip, X } from "lucide-react";
import Link from "@/components/ui/lien";
import { useEffect, useMemo, useRef, useState } from "react";
import { actualiserCompteurs } from "@/components/espace/compteurs";
import { ACCEPTES, controler, extension, MIMES, refus } from "@/components/espace/envoi-fichier";
import { useRelecture } from "@/components/espace/veille";
import { useAvis } from "@/components/ui/avis";
import { Bouton } from "@/components/ui/base";
import { alleger } from "@/components/ui/champ-photos";
import { insister, useDirect } from "@/lib/direct";
import { traduire } from "@/lib/erreurs";
import { formaterHeure } from "@/lib/format";
import { supabaseNavigateur } from "@/lib/supabase/navigateur";

const COLONNES = "id, auteur_id, auteur_nom, contenu, created_at, piece_id, piece_nom, piece_mime", PAQUET = 50;
/** Une photo lourde est réduite avant l'envoi : plus rapide sur une connexion faible, et sans données de localisation. */
async function reduire(f: File): Promise<File> {
  if (!f.type.startsWith("image/") || f.size < 400_000) return f;
  try { const b = await alleger(f, 2000); return b.size < f.size ? new File([b], f.name.replace(/\.\w+$/, "") + ".webp", { type: "image/webp" }) : f; } catch { return f; }
}
type Message = { id: string; auteur_id: string | null; auteur_nom: string; contenu: string; created_at: string; piece_id: string | null; piece_nom: string | null; piece_mime: string | null };
export function Conversation({ fil, moi, modere, initiaux, brouillon, suite }: { /** Il existe des messages plus anciens. */ suite: boolean; fil: { id: string; titre: string; detail: string; nonLus: number }; moi: string; modere: boolean; initiaux: Message[]; brouillon: string }) {
  const [recus, setRecus] = useState<Message[]>([]), [retires, setRetires] = useState<string[]>([]), [texte, setTexte] = useState(brouillon), [fichiers, setFichiers] = useState<File[]>([]), [enCours, setEnCours] = useState(false), [anciens, setAnciens] = useState(suite), [cherche, setCherche] = useState(false);
  const fin = useRef<HTMLDivElement>(null), choisir = useRef<HTMLInputElement>(null), avis = useAvis(), relire = useRelecture();
  const messages = useMemo(() => {
    const connus = new Set(initiaux.map((m) => m.id));
    return [...initiaux, ...recus.filter((m) => !connus.has(m.id))].filter((m) => !retires.includes(m.id)).sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  }, [initiaux, recus, retires]);
  const dernier = messages.at(-1), dernierAutre = messages.findLast((m) => m.auteur_id !== moi)?.id;
  const recevoir = (...n: Message[]) => setRecus((l) => { const vus = new Set(l.map((x) => x.id)), neufs = n.filter((m) => !vus.has(m.id)); return neufs.length ? [...l, ...neufs] : l; });

  /** Messages arrivés pendant une coupure. On reprend dix secondes avant le dernier connu ; les doublons sont écartés. */
  const rattraper = async () => {
    let q = supabaseNavigateur().from("messages").select(COLONNES).eq("conversation_id", fil.id);
    if (dernier) q = q.gte("created_at", new Date(Date.parse(dernier.created_at) - 10_000).toISOString());
    const { data } = await q.order("created_at").limit(200);
    if (data) recevoir(...data);
  };
  const etat = useDirect(`fil-${fil.id}`, [
    { table: "messages", filtre: `conversation_id=eq.${fil.id}`, recevoir: (m) => recevoir(m as unknown as Message) },
    // Un message dans une autre conversation : la liste de gauche se met à jour.
    { table: "notifications", filtre: `utilisateur_id=eq.${moi}`, recevoir: (n) => { if (!String(n.lien).includes(fil.id)) { relire(); actualiserCompteurs(); } } },
  ], rattraper);

  const voirAnciens = async () => {
    const boite = fin.current?.parentElement, hauteur = boite?.scrollHeight ?? 0; if (!messages[0]) return;
    setCherche(true);
    const { data, error } = await supabaseNavigateur().from("messages").select(COLONNES).eq("conversation_id", fil.id).lt("created_at", messages[0].created_at).order("created_at", { ascending: false }).limit(PAQUET);
    setCherche(false);
    if (error) { avis("Les messages plus anciens n'ont pas pu être chargés. Réessayez.", true); return; }
    recevoir(...data); setAnciens(data.length === PAQUET);
    // La lecture reste au même endroit : les anciens messages s'ajoutent au-dessus.
    requestAnimationFrame(() => { if (boite) boite.scrollTop += boite.scrollHeight - hauteur; });
  };
  useEffect(() => { const boite = fin.current?.parentElement; if (boite) boite.scrollTop = boite.scrollHeight; }, [dernier?.id]);
  // La lecture est notée une fois, un instant après l'arrivée, et seulement s'il y avait quelque chose à lire.
  const lu = useRef(fil.nonLus ? undefined : dernierAutre);
  useEffect(() => {
    if (!dernierAutre || lu.current === dernierAutre) return;
    const noter = () => {
      if (document.hidden) return;
      lu.current = dernierAutre;
      void supabaseNavigateur().from("lectures").upsert({ fil: fil.id, utilisateur_id: moi, lu_le: new Date().toISOString() }).then(actualiserCompteurs);
    };
    const t = setTimeout(noter, 600), retour = () => { if (lu.current !== dernierAutre) noter(); };
    document.addEventListener("visibilitychange", retour);
    return () => { clearTimeout(t); document.removeEventListener("visibilitychange", retour); };
  }, [dernierAutre, fil.id, moi]);

  /** Dépose le fichier, le fait contrôler, puis renvoie l'identifiant de la pièce. */
  const deposer = async (original: File): Promise<{ id: string } | { erreur: string }> => {
    const f = await reduire(original), s = supabaseNavigateur(), chemin = `${fil.id}/${crypto.randomUUID()}.${extension(f)}`, mime = MIMES[extension(f)];
    // Trois essais. « Existe déjà » veut dire que le premier envoi était arrivé et que seule la réponse s'est perdue.
    const envoi = await insister(async () => { const { error } = await s.storage.from("messages").upload(chemin, f, { contentType: mime }); const code = Number((error as { statusCode?: string } | null)?.statusCode ?? 0); return { error: code === 409 ? null : error, status: error ? code : 200 }; });
    if (envoi.error) return { erreur: `« ${f.name} » n'a pas pu être envoyé. Vérifiez votre connexion et réessayez.` };
    const { data, error } = await s.from("pieces_jointes").insert({ conversation_id: fil.id, nom: f.name.slice(0, 200), chemin, taille: f.size, mime }).select("id").single();
    if (error) return { erreur: traduire(error) };
    const refuse = await controler(data.id, "piece");
    return refuse ? { erreur: refuse } : { id: data.id };
  };
  const envoyer = async () => {
    const contenu = texte.trim();
    if ((!contenu && !fichiers.length) || enCours) return;
    setEnCours(true);
    const s = supabaseNavigateur(), attente: (File | null)[] = fichiers.length ? [...fichiers] : [null];
    let premier = contenu;
    try {
      while (attente.length) {
        const f = attente[0], piece = f ? await deposer(f) : null;
        if (piece && "erreur" in piece) { avis(piece.erreur, true); break; }
        // Le numéro du message est choisi ici : le même envoi répété ne crée jamais deux messages.
        const ligne = { id: crypto.randomUUID() as string, conversation_id: fil.id, contenu: premier, piece_id: piece?.id ?? null };
        let r = await insister(() => s.from("messages").insert(ligne).select(COLONNES).abortSignal(AbortSignal.timeout(20_000)).single());
        if (r.error?.code === "23505") r = await insister(() => s.from("messages").select(COLONNES).eq("id", ligne.id).single());
        const { data, error } = r;
        if (error) { avis(traduire(error), true); break; }
        recevoir(data); setTexte(""); premier = ""; attente.shift();
      }
    } catch { avis("La connexion a été coupée. Réessayez.", true); }
    setFichiers(attente.filter((f) => f !== null)); setEnCours(false);
  };
  const retirer = async (m: Message) => {
    const s = supabaseNavigateur(), piece = m.piece_id ? (await s.from("pieces_jointes").select("chemin").eq("id", m.piece_id).maybeSingle()).data : null;
    const { data, error } = await s.from("messages").delete().eq("id", m.id).select("id");
    if (error || !data.length) { avis(error ? traduire(error) : "Vous n'avez pas le droit de faire cette action.", true); return; }
    if (piece) { await s.storage.from("messages").remove([piece.chemin]); await s.from("pieces_jointes").delete().eq("id", m.piece_id!); }
    setRetires((l) => [...l, m.id]); avis("Message supprimé.");
  };
  const ajouter = (l: FileList | null) => {
    const nouveaux = [...(l ?? [])], probleme = nouveaux.map((f) => refus(f)).find(Boolean);
    if (probleme) avis(probleme, true);
    setFichiers((x) => [...x, ...nouveaux.filter((f) => !refus(f))].slice(0, 5));
    if (choisir.current) choisir.current.value = "";
  };
  return (
    <section aria-label={`Conversation : ${fil.titre}`} className="flex min-h-0 min-w-0 flex-col max-lg:h-[calc(100dvh-13rem)] max-lg:min-h-96">
      <div className="border-b border-trait px-5 py-3"><Link href="/espace/messages" className="text-ardoise-fonce underline underline-offset-4 lg:hidden">Toutes les conversations</Link><h2 className="text-lg">{fil.titre}</h2><p className="text-sm text-ardoise-fonce">{fil.detail}</p></div>
      <div className="relative flex-1 space-y-4 overflow-y-auto bg-fond p-5" tabIndex={0} role="log" aria-label="Messages">
        {anciens && <button type="button" disabled={cherche} onClick={() => void voirAnciens()} className="mx-auto block min-h-11 border border-ardoise bg-white px-4 font-semibold hover:bg-ivoire/50 disabled:opacity-60">{cherche ? "Chargement" : "Voir les messages précédents"}</button>}
        {!messages.length && <p className="text-ardoise-fonce">Aucun message. Écrivez le premier.</p>}
        {messages.map((m) => { const mien = m.auteur_id === moi, discret = mien ? "text-[#d5dce3]" : "text-ardoise-fonce"; return (
          <article key={m.id} className={`w-fit max-w-[min(34rem,92%)] px-4 py-2.5 ${mien ? "ml-auto bg-nuit text-white" : "mr-auto border border-trait bg-white"}`}>
            <p className={`text-sm ${discret}`}>{mien ? "Vous" : m.auteur_nom}, {formaterHeure(m.created_at)}</p>{m.contenu && <p className="break-words whitespace-pre-line">{m.contenu}</p>}
            {m.piece_id && <a href={`/api/pieces/${m.piece_id}${m.piece_mime?.startsWith("image/") ? "?voir" : ""}`} target="_blank" rel="noopener" className="mt-1 block font-semibold underline underline-offset-4">
              {m.piece_mime?.startsWith("image/")
                /* eslint-disable-next-line @next/next/no-img-element -- fichier privé servi par un lien signé temporaire */
                ? <img src={`/api/pieces/${m.piece_id}?voir`} alt={m.piece_nom ?? "Photo jointe"} loading="lazy" className="max-h-72 w-auto max-w-full" />
                : <span className="flex items-center gap-2 break-all"><FileText aria-hidden className="size-5 shrink-0" />{m.piece_nom}</span>}</a>}
            {(mien || modere) && <button type="button" onClick={() => void retirer(m)} className={`mt-1 min-h-6 text-sm underline underline-offset-4 ${discret}`}>Supprimer</button>}
          </article>); })}
        <div ref={fin} />
      </div>
      <form className="relative border-t border-trait p-3" onSubmit={(e) => { e.preventDefault(); void envoyer(); }}>
        <p role="status" className={etat === "reprise" || etat === "hors-ligne" ? "mb-2 border-l-4 border-or bg-ivoire/50 px-3 py-1.5 text-sm" : "sr-only"}>{etat === "hors-ligne" ? "Vous êtes hors connexion. Votre texte reste ici, envoyez-le au retour du réseau." : etat === "reprise" ? "Connexion faible : les nouveaux messages arrivent avec quelques secondes de retard." : ""}</p>
        {fichiers.length > 0 && <ul className="mb-2 flex flex-wrap gap-2">{fichiers.map((f, i) => <li key={`${f.name}-${i}`} className="flex max-w-full items-center gap-1 bg-ivoire pl-3 text-sm"><span className="truncate">{f.name}</span><button type="button" className="grid size-9 shrink-0 place-items-center" aria-label={`Retirer ${f.name}`} disabled={enCours} onClick={() => setFichiers((l) => l.filter((_, j) => j !== i))}><X aria-hidden className="size-4" /></button></li>)}</ul>}
        <div className="flex items-end gap-2">
          <input ref={choisir} type="file" multiple accept={ACCEPTES} className="sr-only" tabIndex={-1} aria-label="Fichiers à joindre" onChange={(e) => ajouter(e.target.files)} />
          <button type="button" className="grid size-11 shrink-0 place-items-center border border-ardoise bg-white hover:bg-ivoire/50" aria-label="Joindre un fichier" disabled={enCours} onClick={() => choisir.current?.click()}><Paperclip aria-hidden className="size-5" /></button>
          <label className="min-w-0 flex-1"><span className="sr-only">Votre message</span><textarea value={texte} onChange={(e) => setTexte(e.target.value)} maxLength={2000} rows={2} placeholder="Votre message" className="champ block resize-none" onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void envoyer(); } }} /></label>
          <Bouton type="submit" disabled={enCours || (!texte.trim() && !fichiers.length)}>{enCours ? "Envoi" : "Envoyer"}</Bouton>
        </div>
      </form>
    </section>
  );
}
