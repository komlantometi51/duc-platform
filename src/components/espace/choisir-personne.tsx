"use client";
import { useEffect, useState } from "react";
import Link from "@/components/ui/lien";
import { ROLES } from "@/lib/libelles";
import { supabaseNavigateur } from "@/lib/supabase/navigateur";

type Contact = { id: string; nom: string; role: keyof typeof ROLES };
/** Beaucoup de contacts : on tape un nom, et la base renvoie vingt personnes au plus. */
export function ChoisirPersonne() {
  const [texte, setTexte] = useState(""), [liste, setListe] = useState<Contact[] | null>(null), [erreur, setErreur] = useState(false), cherche = texte.trim();
  useEffect(() => {
    if (cherche.length < 2) return;
    let ancien = false;
    const t = setTimeout(async () => {
      const { data, error } = await supabaseNavigateur().rpc("contacts_messagerie", { cherche, limite: 20 });
      if (!ancien) { setErreur(!!error); setListe(data ?? null); }
    }, 300);
    return () => { ancien = true; clearTimeout(t); };
  }, [cherche]);
  const montre = cherche.length >= 2;
  return (
    <div className="border-b border-trait p-4">
      <label className="block">Écrire à une personne<input type="search" value={texte} onChange={(e) => setTexte(e.target.value)} placeholder="Deux lettres du nom au moins" autoComplete="off" className="champ mt-1" /></label>
      <div role="status" className="text-sm text-ardoise-fonce">{montre && (erreur ? "La recherche n'a pas abouti. Réessayez." : liste && !liste.length ? "Personne ne porte ce nom." : liste?.length === 20 ? "Les vingt premiers noms. Précisez pour affiner." : "")}</div>
      {montre && !!liste?.length && <ul className="mt-2 max-h-72 divide-y divide-trait overflow-y-auto border border-trait">{liste.map((p) => (
        <li key={p.id}><Link href={`/espace/messages?avec=${p.id}`} prefetch={false} className="block min-h-11 px-3 py-2 hover:bg-ivoire/50"><span className="font-semibold">{p.nom}</span><span className="block text-sm text-ardoise-fonce">{ROLES[p.role]}</span></Link></li>))}</ul>}
    </div>
  );
}
