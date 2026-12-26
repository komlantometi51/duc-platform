"use client";
import { FileText, Paperclip, X } from "lucide-react";
import Link from "@/components/ui/lien";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ACCEPTES, controler, extension, MIMES, refus } from "@/components/espace/envoi-fichier";
import { useAvis } from "@/components/ui/avis";
import { Bouton } from "@/components/ui/base";
import { traduire } from "@/lib/erreurs";
import { formaterHeure } from "@/lib/format";
import { supabaseNavigateur } from "@/lib/supabase/navigateur";

type Message = { id: string; auteur_id: string | null; auteur_nom: string; contenu: string; created_at: string; piece_id: string | null; piece_nom: string | null; piece_mime: string | null };
export function Conversation({ fil, moi, modere, initiaux, brouillon }: { fil: { id: string; titre: string; detail: string }; moi: string; modere: boolean; initiaux: Message[]; brouillon: string }) {
  const [recus, setRecus] = useState<Message[]>([]), [retires, setRetires] = useState<string[]>([]), [texte, setTexte] = useState(brouillon), [fichiers, setFichiers] = useState<File[]>([]), [enCours, setEnCours] = useState(false);
  const fin = useRef<HTMLDivElement>(null), choisir = useRef<HTMLInputElement>(null), routeur = useRouter(), avis = useAvis();
  const connus = new Set(initiaux.map((m) => m.id));
  const messages = [...initiaux, ...recus.filter((m) => !connus.has(m.id))].filter((m) => !retires.includes(m.id));
  const nombre = messages.length;
  const recevoir = (m: Message) => setRecus((l) => (l.some((x) => x.id === m.id) ? l : [...l, m]));

  useEffect(() => {
    const s = supabaseNavigateur();
    let annule = false, canal: ReturnType<typeof s.channel> | undefined;
    void s.realtime.setAuth().then(() => {
      if (annule) return;
      canal = s.channel(`fil-${fil.id}`).on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${fil.id}` }, (e) => recevoir(e.new as Message)).subscribe();
    });
    return () => { annule = true; if (canal) void s.removeChannel(canal); };
  }, [fil.id]);
  useEffect(() => {
    const boite = fin.current?.parentElement;
    if (boite) boite.scrollTop = boite.scrollHeight;
    void supabaseNavigateur().from("lectures").upsert({ fil: fil.id, utilisateur_id: moi, lu_le: new Date().toISOString() }).then(() => routeur.refresh());
  }, [nombre, fil.id, moi, routeur]);

  /** Dépose le fichier, le fait contrôler, puis renvoie l'identifiant de la pièce. */
  const deposer = async (f: File): Promise<{ id: string } | { erreur: string }> => {
    const s = supabaseNavigateur(), chemin = `${fil.id}/${crypto.randomUUID()}.${extension(f)}`, mime = MIMES[extension(f)];
    const envoi = await s.storage.from("messages").upload(chemin, f, { contentType: mime });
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
        const { data, error } = await s.from("messages").insert({ conversation_id: fil.id, contenu: premier, piece_id: piece?.id ?? null }).select().single();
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
