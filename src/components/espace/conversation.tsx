"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAvis } from "@/components/ui/avis";
import { Bouton } from "@/components/ui/base";
import { traduire } from "@/lib/erreurs";
import { formaterHeure } from "@/lib/format";
import { supabaseNavigateur } from "@/lib/supabase/navigateur";

type Message = { id: string; auteur_id: string | null; auteur_nom: string; contenu: string; created_at: string };
export function Conversation({ fil, moi, admin, initiaux, brouillon }: { fil: { id: string; titre: string; detail: string; prive: boolean }; moi: string; admin: boolean; initiaux: Message[]; brouillon: string }) {
  const [recus, setRecus] = useState<Message[]>([]), [retires, setRetires] = useState<string[]>([]), [texte, setTexte] = useState(brouillon), [enCours, setEnCours] = useState(false);
  const fin = useRef<HTMLDivElement>(null), routeur = useRouter(), avis = useAvis();
  const connus = new Set(initiaux.map((m) => m.id));
  const messages = [...initiaux, ...recus.filter((m) => !connus.has(m.id))].filter((m) => !retires.includes(m.id));
  const nombre = messages.length;
  const recevoir = (m: Message) => setRecus((l) => (l.some((x) => x.id === m.id) ? l : [...l, m]));

  useEffect(() => {
    const s = supabaseNavigateur();
    let annule = false, canal: ReturnType<typeof s.channel> | undefined;
    void s.realtime.setAuth().then(() => {
      if (annule) return;
      canal = s.channel(`fil-${fil.id}`).on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `${fil.prive ? "interlocuteur_id" : "projet_id"}=eq.${fil.id}` }, (e) => recevoir(e.new as Message)).subscribe();
    });
    return () => { annule = true; if (canal) void s.removeChannel(canal); };
  }, [fil.id, fil.prive]);
  useEffect(() => {
    const boite = fin.current?.parentElement;
    if (boite) boite.scrollTop = boite.scrollHeight;
    void supabaseNavigateur().from("lectures").upsert({ fil: fil.id, utilisateur_id: moi, lu_le: new Date().toISOString() }).then(() => routeur.refresh());
  }, [nombre, fil.id, moi, routeur]);

  const envoyer = async () => {
    const contenu = texte.trim();
    if (!contenu || enCours) return;
    setEnCours(true);
    const { data, error } = await supabaseNavigateur().from("messages").insert({ ...(fil.prive ? { interlocuteur_id: fil.id } : { projet_id: fil.id }), contenu }).select().single();
    if (error) avis(traduire(error), true); else { recevoir(data); setTexte(""); }
    setEnCours(false);
  };
  const retirer = async (id: string) => {
    const { error } = await supabaseNavigateur().from("messages").delete().eq("id", id);
    if (error) avis(traduire(error), true); else { setRetires((l) => [...l, id]); avis("Message supprimé."); }
  };
  return (
    <section aria-label={`Conversation : ${fil.titre}`} className="flex min-h-0 min-w-0 flex-col max-lg:h-[calc(100dvh-13rem)] max-lg:min-h-96">
      <div className="border-b border-trait px-5 py-3"><Link href="/espace/messages" className="text-ardoise-fonce underline underline-offset-4 lg:hidden">Toutes les conversations</Link><h2 className="text-lg">{fil.titre}</h2><p className="text-sm text-ardoise-fonce">{fil.detail}</p></div>
      <div className="flex-1 space-y-4 overflow-y-auto bg-fond p-5" tabIndex={0} role="log" aria-label="Messages">
        {!messages.length && <p className="text-ardoise-fonce">Aucun message. Écrivez le premier.</p>}
        {messages.map((m) => { const mien = m.auteur_id === moi; return (
          <article key={m.id} className={`max-w-[34rem] px-4 py-2.5 ${mien ? "ml-auto bg-nuit text-white" : "mr-auto border border-trait bg-white"}`}>
            <p className={`text-sm ${mien ? "text-[#d5dce3]" : "text-ardoise-fonce"}`}>{mien ? "Vous" : m.auteur_nom}, {formaterHeure(m.created_at)}</p><p className="break-words whitespace-pre-line">{m.contenu}</p>
            {(mien || admin) && <button type="button" onClick={() => void retirer(m.id)} className={`mt-1 text-sm underline underline-offset-4 ${mien ? "text-[#d5dce3]" : "text-ardoise-fonce"}`}>Supprimer</button>}
          </article>); })}
        <div ref={fin} />
      </div>
      <form className="flex items-end gap-2 border-t border-trait p-3" onSubmit={(e) => { e.preventDefault(); void envoyer(); }}>
        <label className="flex-1"><span className="sr-only">Votre message</span><textarea value={texte} onChange={(e) => setTexte(e.target.value)} maxLength={2000} rows={2} placeholder="Votre message" className="champ block resize-none" onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void envoyer(); } }} /></label>
        <Bouton type="submit" disabled={enCours || !texte.trim()}>Envoyer</Bouton>
      </form>
    </section>
  );
}
