"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Bouton } from "@/components/ui/base";
import { Dialogue } from "@/components/ui/dialogue";
import { formaterHeure } from "@/lib/format";
import { ROLES } from "@/lib/libelles";
import { supabaseNavigateur } from "@/lib/supabase/navigateur";

/** Accusé de lecture : enregistré quand la page des annonces s'affiche. */
export function MarquerLues({ annonces }: { annonces: string[] }) {
  const routeur = useRouter(), cle = annonces.join();
  useEffect(() => {
    if (!cle) return;
    void supabaseNavigateur().from("lectures_annonces").upsert(cle.split(",").map((annonce_id) => ({ annonce_id })), { onConflict: "annonce_id,utilisateur_id", ignoreDuplicates: true }).then(({ error }) => { if (!error) routeur.refresh(); });
  }, [cle, routeur]);
  return null;
}
type Lecteur = { nom: string; role: keyof typeof ROLES; lu_le: string | null };
export function BoutonLecteurs({ id, titre, lus, total }: { id: string; titre: string; lus: number; total: number }) {
  const [liste, setListe] = useState<Lecteur[] | null>(null), [erreur, setErreur] = useState(false), [ouvert, setOuvert] = useState(false);
  const ouvrir = async () => {
    setOuvert(true); setListe(null); setErreur(false);
    const { data, error } = await supabaseNavigateur().rpc("lecteurs_annonce", { annonce: id });
    if (error) setErreur(true); else setListe(data as Lecteur[]);
  };
  const groupe = (t: string, l: Lecteur[]) => l.length > 0 && <section><h3 className="mb-1 font-semibold">{t} ({l.length})</h3><ul className="divide-y divide-trait">{l.map((x, i) => <li key={i} className="flex flex-wrap justify-between gap-x-4 py-2"><span>{x.nom}<span className="text-ardoise-fonce">, {ROLES[x.role].toLowerCase()}</span></span>{x.lu_le && <span className="text-ardoise-fonce">{formaterHeure(x.lu_le)}</span>}</li>)}</ul></section>;
  return (
    <>
      <Bouton petit variante="secondaire" onClick={() => void ouvrir()}>Lu par {lus} sur {total}<span className="sr-only"> : {titre}</span></Bouton>
      {ouvert && <Dialogue titre={`Lecture : ${titre}`} fermer={() => setOuvert(false)} etroit>
        {erreur ? <p role="alert">La liste n&apos;a pas pu être chargée. Fermez et réessayez.</p> : !liste ? <p>Chargement de la liste.</p> : <div className="space-y-5">{groupe("Pas encore lu", liste.filter((x) => !x.lu_le))}{groupe("Lu", liste.filter((x) => x.lu_le))}{!liste.length && <p>Cette annonce n&apos;a pas encore de destinataire.</p>}</div>}
      </Dialogue>}
    </>
  );
}
