import type { Metadata } from "next";
import { LienNotification, ToutLire } from "@/components/espace/notifications";
import { Bloc, EnTetePage, Vide } from "@/components/ui/base";
import { BoutonSupprimer } from "@/components/ui/formulaire";
import { lignes } from "@/lib/donnees";
import { formaterHeure } from "@/lib/format";
import { exiger } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";
export const metadata: Metadata = { title: "Notifications" };
export default async function Notifications() {
  await exiger();
  const l = lignes(await (await supabaseServeur()).from("notifications").select("*").order("created_at", { ascending: false }).limit(200));
  return <><EnTetePage titre="Notifications" action={l.some((n) => !n.lu) && <ToutLire />} /><Bloc>{l.length ? <ul className="divide-y divide-trait">{l.map((n) => <li key={n.id} className={`flex items-start justify-between gap-3 border-l-4 px-4 py-3.5 sm:px-5 ${n.lu ? "border-transparent" : "border-or"}`}><div className="min-w-0"><LienNotification id={n.id} lien={n.lien} lu={n.lu} titre={n.titre} />{n.corps && <p className="break-words">{n.corps}</p>}<p className="text-sm text-ardoise-fonce">{formaterHeure(n.created_at)}</p></div><BoutonSupprimer table="notifications" id={n.id} nom={n.titre} /></li>)}</ul> : <Vide>Rien de nouveau.</Vide>}</Bloc></>;
}
