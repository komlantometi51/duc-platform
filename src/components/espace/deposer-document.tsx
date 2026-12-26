"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAvis } from "@/components/ui/avis";
import { Bouton } from "@/components/ui/base";
import { Dialogue } from "@/components/ui/dialogue";
import type { Option } from "@/components/ui/types";
import { traduire } from "@/lib/erreurs";
import { nomFichier } from "@/lib/format";
import { TYPES_DOCUMENT } from "@/lib/libelles";
import { lecteursPossibles } from "@/components/espace/champs";
import { ACCEPTES, controler, extension, MIMES, refus } from "@/components/espace/envoi-fichier";
import { supabaseNavigateur } from "@/lib/supabase/navigateur";

/** Envoi d'un document : du navigateur au coffre privé, puis contrôle du contenu réel du fichier. */
type Version = { serie: string; nom: string; type: string; lecteurs: string[] };
const COLONNES = { projet: "projet_id", client: "client_id", bien: "bien_id" } as const;
export function DeposerDocument({ dossiers, gere, petit = true, version }: { dossiers: Option[]; gere: boolean; petit?: boolean; /** Nouvelle version d'un document existant. */ version?: Version }) {
  const [choisi, setChoisi] = useState(dossiers.length === 1 ? dossiers[0].valeur : ""), genreChoisi = choisi.split(":")[0];
  const [ouvert, setOuvert] = useState(false), [erreur, setErreur] = useState<string | null>(null), [enCours, setEnCours] = useState(false);
  const avis = useAvis(), routeur = useRouter();
  const envoyer = async (d: FormData) => {
    const fichier = d.get("fichier") as File, [genre, dossier] = String(d.get("dossier") ?? "").split(":"), ext = extension(fichier);
    if (!dossier) return "Choisissez un dossier.";
    const probleme = refus(fichier);
    if (probleme) return probleme;
    const s = supabaseNavigateur(), chemin = `${dossier}/${crypto.randomUUID()}.${ext}`;
    const envoi = await s.storage.from("documents").upload(chemin, fichier, { contentType: MIMES[ext] });
    if (envoi.error) return "Le fichier n'a pas pu être envoyé. Vérifiez votre connexion et réessayez.";
    const { data, error } = await s.from("documents").insert({ [COLONNES[genre as keyof typeof COLONNES]]: dossier, nom: String(d.get("nom") || nomFichier(fichier.name)), type: String(d.get("type")) as keyof typeof TYPES_DOCUMENT, chemin, taille: fichier.size, mime: MIMES[ext], lecteurs: gere ? (d.getAll("lecteurs") as "CLIENT"[]) : ["CLIENT"], statut: gere ? "APPROUVE" : "EN_ATTENTE", ...(version ? { serie: version.serie } : {}) } as never).select("id").single();
    if (error) { await s.storage.from("documents").remove([chemin]); return traduire(error); }
    const refuse = await controler(data.id, "document");
    if (refuse) return refuse;
    return null;
  };
  return (
    <>
      <Bouton petit={petit} variante={version ? "secondaire" : "principal"} onClick={() => { setErreur(null); setOuvert(true); }} disabled={!dossiers.length}>{version ? "Nouvelle version" : "Déposer un document"}</Bouton>
      {ouvert && <Dialogue titre={version ? `Nouvelle version : ${version.nom}` : "Déposer un document"} fermer={() => setOuvert(false)} etroit>
        <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); const d = new FormData(e.currentTarget); setEnCours(true); setErreur(null);
          const r = await envoyer(d).catch(() => "La connexion a été coupée. Réessayez."); setEnCours(false);
          if (r) setErreur(r); else { setOuvert(false); avis(version ? "Nouvelle version ajoutée." : "Document ajouté."); } routeur.refresh(); }}>
          {dossiers.length > 1 ? <label className="block">Dossier<select name="dossier" required className="champ mt-1" value={choisi} onChange={(e) => setChoisi(e.target.value)}><option value="" disabled>Choisir</option>{dossiers.map((x) => <option key={x.valeur} value={x.valeur}>{x.libelle}</option>)}</select></label> : <input type="hidden" name="dossier" value={dossiers[0]?.valeur} />}
          <label className="block">Fichier<input name="fichier" type="file" required accept={ACCEPTES} className="champ mt-1" /></label><p className="text-sm text-ardoise-fonce">PDF, image, Word ou Excel, 20 Mo au maximum.</p>
          <label className="block">Nom affiché (facultatif)<input name="nom" maxLength={200} defaultValue={version?.nom} className="champ mt-1" /></label>
          <label className="block">Type<select name="type" className="champ mt-1" defaultValue={version?.type ?? "AUTRE"}>{Object.entries(TYPES_DOCUMENT).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          {gere && genreChoisi && <fieldset key={genreChoisi}><legend className="mb-1 font-medium">Qui peut voir ce document ?</legend><p className="text-sm text-ardoise-fonce">Les responsables du dossier le voient toujours.</p>
            {lecteursPossibles(genreChoisi).map((x) => <label key={x.valeur} className="flex min-h-11 items-center gap-3"><input type="checkbox" name="lecteurs" value={x.valeur} defaultChecked={version?.lecteurs.includes(x.valeur)} className="size-5 accent-nuit" />{x.libelle}</label>)}</fieldset>}
          {erreur && <p role="alert" className="border-l-4 border-danger bg-[#f7dfdb] px-4 py-3">{erreur}</p>}
          <Bouton type="submit" disabled={enCours}>{enCours ? "Envoi en cours" : "Déposer"}</Bouton>
        </form></Dialogue>}
    </>
  );
}
