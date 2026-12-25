import type { Metadata } from "next";
import { Conversation } from "@/components/espace/conversation";
import { ListeFils } from "@/components/espace/morceaux";
import { EnTetePage, Vide } from "@/components/ui/base";
import { lignes, lireFils, nomDe, type Recherche } from "@/lib/donnees";
import { ROLES } from "@/lib/libelles";
import { avoir } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";

export const metadata: Metadata = { title: "Messagerie" };
export default async function Messages({ searchParams }: Recherche) {
  const { profil, d } = await avoir("admin", "btp", "immo", "chef", "client"), r = await searchParams, s = await supabaseServeur();
  const id = typeof r.fil === "string" && /^[0-9a-f-]{36}$/i.test(r.fil) ? r.fil : null;
  const [fils, personnes] = await Promise.all([lireFils(profil.id, d.admin, true), d.admin ? s.from("profils").select("id, prenom, nom, email, role").eq("actif", true).neq("role", "EMPLOYE").neq("id", profil.id).order("nom").limit(1000) : null]);
  const contacts = personnes ? lignes(personnes) : [];
  let fil = fils.find((f) => f.id === id);
  // Première prise de contact de la direction avec une personne.
  const nouveau = !fil && contacts.find((c) => c.id === id);
  if (nouveau) fil = { id: nouveau.id, titre: nomDe(nouveau), detail: ROLES[nouveau.role], prive: true, nonLus: 0 };
  const messages = fil ? lignes(await s.from("messages").select("*").eq("fil", fil.id).order("created_at", { ascending: false }).limit(200)).reverse() : [];
  return (
    <>
      <EnTetePage titre="Messagerie" />
      <div className="grid border border-trait bg-white lg:h-[calc(100dvh-10rem)] lg:min-h-[30rem] lg:grid-cols-[21rem_1fr]">
        <div className={`min-w-0 overflow-y-auto border-trait lg:border-r ${fil ? "max-lg:hidden" : ""}`}>
          {d.admin && <form className="space-y-2 border-b border-trait p-4"><label className="block">Écrire à une personne<select name="fil" required defaultValue="" className="champ mt-1"><option value="" disabled>Choisir</option>{contacts.map((c) => <option key={c.id} value={c.id}>{nomDe(c)}, {ROLES[c.role].toLowerCase()}</option>)}</select></label><button className="min-h-11 w-full border border-ardoise px-4 font-semibold hover:bg-ivoire/50">Ouvrir la conversation</button></form>}
          <ListeFils fils={fils} actif={fil?.id} />
        </div>
        {fil ? <Conversation key={fil.id} fil={{ id: fil.id, titre: fil.titre, detail: fil.detail, prive: fil.prive }} moi={profil.id} admin={d.admin} initiaux={messages} brouillon={typeof r.brouillon === "string" ? r.brouillon.slice(0, 2000) : ""} /> : <div className="hidden place-content-center lg:grid"><Vide>Choisissez une conversation dans la liste.</Vide></div>}
      </div>
    </>
  );
}
