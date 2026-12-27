import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Conversation } from "@/components/espace/conversation";
import { ChoisirPersonne } from "@/components/espace/choisir-personne";
import { Veille } from "@/components/espace/veille";
import { FilsParRubrique, FormRecherche } from "@/components/espace/morceaux";
import { EnTetePage, Vide } from "@/components/ui/base";
import { lignes, lireFils, termes, type Recherche } from "@/lib/donnees";
import { ROLES, RUBRIQUES } from "@/lib/libelles";
import { droits, exiger } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";

export const metadata: Metadata = { title: "Messagerie" };
/** Au-delà de soixante, conversations et contacts se cherchent par leur nom. */
const MAX = 60, PAQUET = 50;
const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v) ? v : null);
export default async function Messages({ searchParams }: Recherche) {
  const profil = await exiger(), d = droits(profil), r = await searchParams, s = await supabaseServeur();
  const brouillon = typeof r.brouillon === "string" ? r.brouillon.slice(0, 2000) : "", avec = uuid(r.avec), chantier = uuid(r.chantier);
  // Première prise de contact : la base vérifie que cette personne peut être contactée.
  if (avec) {
    const { data } = await s.rpc("ouvrir_conversation", { autre: avec });
    redirect(data ? `/espace/messages?fil=${data}${brouillon ? `&brouillon=${encodeURIComponent(brouillon)}` : ""}` : "/espace/messages");
  }
  if (chantier) {
    const { data: c } = await s.from("conversations").select("id").eq("projet_id", chantier).eq("genre", d.client || r.avec === "client" ? "SUIVI" : "EQUIPE").maybeSingle();
    redirect(c ? `/espace/messages?fil=${c.id}` : "/espace/messages");
  }
  const id = uuid(r.fil), q = termes(r.q);
  const [fils, contacts, recents] = await Promise.all([lireFils(MAX, q), s.rpc("contacts_messagerie", { limite: MAX + 1 }),
    id ? s.from("messages").select("id, auteur_id, auteur_nom, contenu, created_at, piece_id, piece_nom, piece_mime").eq("conversation_id", id).order("created_at", { ascending: false }).limit(PAQUET + 1) : null]);
  // Une conversation ancienne ou encore vide n'est pas dans la liste : elle est demandée à part. La base vérifie l'accès.
  const fil = id ? (fils.find((f) => f.id === id) ?? (await lireFils(1, "", id))[0]) : undefined;
  const personnes = lignes(contacts), l = fil && recents ? lignes(recents) : [], messages = l.slice(0, PAQUET).reverse();
  return (
    <>
      <EnTetePage titre="Messagerie" />
      <div className="grid border border-trait bg-white lg:h-[calc(100dvh-10rem)] lg:min-h-[30rem] lg:grid-cols-[21rem_1fr]">
        <div className={`relative min-w-0 overflow-y-auto border-trait lg:border-r ${fil ? "max-lg:hidden" : ""}`} tabIndex={0} role="region" aria-label="Liste des conversations">
          {personnes.length > MAX ? <ChoisirPersonne /> : personnes.length > 0 && <form className="space-y-2 border-b border-trait p-4"><label className="block">Écrire à une personne<select name="avec" required defaultValue="" className="champ mt-1"><option value="" disabled>Choisir</option>{(Object.keys(RUBRIQUES) as (keyof typeof RUBRIQUES)[]).map((c) => { const l = personnes.filter((p) => p.categorie === c); return l.length > 0 && <optgroup key={c} label={d.client ? "L'équipe DUC" : RUBRIQUES[c]}>{l.map((p) => <option key={p.id} value={p.id}>{p.nom}{p.role !== "CLIENT" && `, ${ROLES[p.role].toLowerCase()}`}</option>)}</optgroup>; })}</select></label><button className="min-h-11 w-full border border-ardoise px-4 font-semibold hover:bg-ivoire/50">Ouvrir la conversation</button></form>}
          {(fils.length === MAX || q) && <div className="border-b border-trait px-4 pt-4"><FormRecherche valeur={q} label="Chercher une conversation" /></div>}
          <FilsParRubrique fils={fils.map((f) => (f.id === fil?.id ? { ...f, nonLus: 0 } : f))} actif={fil?.id} client={d.client} />
        </div>
        {fil ? <Conversation key={fil.id} fil={{ id: fil.id, titre: fil.titre, detail: fil.detail, nonLus: fil.nonLus }} suite={l.length > PAQUET} moi={profil.id} modere={d.admin && fil.genre !== "PRIVEE"} initiaux={messages} brouillon={brouillon} /> : <div className="hidden place-content-center lg:grid"><Veille moi={profil.id} /><Vide>Choisissez une conversation dans la liste.</Vide></div>}
      </div>
    </>
  );
}
