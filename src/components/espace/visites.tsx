"use client";
import { X } from "lucide-react";
import { useState, useTransition } from "react";
import { basculerMaisonTemoin, enregistrerVisite, publierVisite } from "@/app/espace/actions";
import { useAvis } from "@/components/ui/avis";
import { Bouton, styleBouton } from "@/components/ui/base";
import { alleger } from "@/components/ui/champ-photos";
import { Dialogue } from "@/components/ui/dialogue";
import type { Option } from "@/components/ui/types";
import { supabaseNavigateur } from "@/lib/supabase/navigateur";
import { refusGlb, type SceneVisite } from "@/lib/visite/glb";

export type VisiteAdmin = { id: string; titre: string; genre: "MODELE_3D" | "PHOTOS_360"; cible: string; scenes: SceneVisite[]; reel: boolean; publie: boolean };
export type Cibles = { titre: string; options: Option[] }[];
/** Ajoute ou modifie une visite : le fichier part directement vers le stockage, puis la fiche est enregistrée. */
export function BoutonVisite({ visite, cibles, children }: { visite?: VisiteAdmin; cibles: Cibles; children: React.ReactNode }) {
  const [ouvert, setOuvert] = useState(false);
  return <><Bouton petit={!!visite} variante={visite ? "secondaire" : "principal"} onClick={() => setOuvert(true)}>{children}{visite && <span className="sr-only"> {visite.titre}</span>}</Bouton>{ouvert && <Dialogue titre={visite ? "Modifier la visite" : "Nouvelle visite virtuelle"} fermer={() => setOuvert(false)}><Saisie visite={visite} cibles={cibles} fermer={() => setOuvert(false)} /></Dialogue>}</>;
}
function Saisie({ visite, cibles, fermer }: { visite?: VisiteAdmin; cibles: Cibles; fermer: () => void }) {
  const [id] = useState(() => visite?.id ?? crypto.randomUUID()), [genre, setGenre] = useState(visite?.genre ?? "MODELE_3D"), [scenes, setScenes] = useState<SceneVisite[]>(visite?.scenes ?? []), [envoi, setEnvoi] = useState(false), [erreur, setErreur] = useState<string | null>(null), [enCours, demarrer] = useTransition(), avis = useAvis();
  const modele = genre === "MODELE_3D";
  const ajouter = async (liste: FileList | null) => {
    if (!liste?.length) return; setEnvoi(true); setErreur(null); const s = supabaseNavigateur().storage.from("visites");
    try {
      for (const f of Array.from(liste).slice(0, modele ? 1 : 12 - scenes.length)) {
        let corps: Blob, fin: string, type: string;
        if (modele) { const octets = await f.arrayBuffer(), r = refusGlb(octets); if (r) throw new Error(r); fin = "glb"; type = "model/gltf-binary"; corps = new Blob([octets], { type }); }
        else {
          const im = await createImageBitmap(f).catch(() => null); if (!im) throw new Error(`« ${f.name} » n'est pas une photo lisible.`); const ratio = im.width / im.height; im.close();
          if (Math.abs(ratio - 2) > 0.04) throw new Error(`« ${f.name} » n'est pas une photo à 360° complète : elle doit être deux fois plus large que haute.`);
          corps = await alleger(f, 4096); fin = "webp"; type = "image/webp";
        }
        const chemin = `${id}/${crypto.randomUUID()}.${fin}`, { error } = await s.upload(chemin, corps, { contentType: type, cacheControl: "31536000" }); if (error) throw new Error("L'envoi a échoué. Vérifiez votre connexion et réessayez.");
        const nom = f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").slice(0, 60); setScenes((x) => (modele ? [{ chemin, titre: nom }] : [...x, { chemin, titre: nom }]));
      }
    } catch (e) { setErreur(e instanceof Error ? e.message : "L'envoi a échoué."); }
    setEnvoi(false);
  };
  return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); const d = new FormData(e.currentTarget); d.set("scenes", JSON.stringify(scenes)); d.set("genre", genre); demarrer(async () => { const r = await enregistrerVisite(id, !visite, d).catch(() => ({ ok: false, message: "La connexion a été coupée. Réessayez." })); if (r.ok) { avis(r.message); fermer(); } else setErreur(r.message); }); }}>
      <label className="block font-medium">Titre<input name="titre" required minLength={2} maxLength={150} defaultValue={visite?.titre} className="champ mt-1 font-normal" /></label>
      <label className="block font-medium">Bien, chantier ou réalisation<select name="cible" required defaultValue={visite?.cible ?? ""} className="champ mt-1 font-normal"><option value="">Choisir</option>{cibles.map((g) => g.options.length > 0 && <optgroup key={g.titre} label={g.titre}>{g.options.map((o) => <option key={o.valeur} value={o.valeur}>{o.libelle}</option>)}</optgroup>)}</select></label>
      <fieldset><legend className="font-medium">Type de visite</legend><div className="mt-1 flex flex-wrap gap-x-6">{([["MODELE_3D", "Modèle 3D (fichier GLB)"], ["PHOTOS_360", "Photos à 360°"]] as const).map(([c, l]) => <label key={c} className="flex min-h-11 items-center gap-2"><input type="radio" name="choix-genre" className="size-5 accent-nuit" checked={genre === c} disabled={!!visite} onChange={() => { setGenre(c); setScenes([]); }} />{l}</label>)}</div></fieldset>
      <div>
        {scenes.length > 0 && <ul className="mb-3 divide-y divide-trait border border-trait">{scenes.map((s, i) => <li key={s.chemin} className="flex items-center gap-3 p-2 pl-3"><label className="min-w-0 flex-1 text-sm">{modele ? "Modèle" : `Pièce ${i + 1}`}<input value={s.titre} maxLength={60} required onChange={(e) => setScenes((x) => x.map((y, j) => (j === i ? { ...y, titre: e.target.value } : y)))} className="champ mt-0.5" /></label><button type="button" aria-label={`Retirer ${s.titre}`} onClick={() => setScenes((x) => x.filter((_, j) => j !== i))} className="grid size-11 place-items-center hover:bg-fond"><X aria-hidden /></button></li>)}</ul>}
        <label className={`${styleBouton("secondaire")} cursor-pointer focus-within:outline-3 focus-within:outline-or ${envoi ? "opacity-60" : ""}`}>{envoi ? "Envoi en cours" : modele ? (scenes.length ? "Remplacer le modèle" : "Choisir le fichier GLB") : "Ajouter des photos à 360°"}<input type="file" accept={modele ? ".glb,model/gltf-binary" : "image/jpeg,image/png,image/webp"} multiple={!modele} disabled={envoi} className="sr-only" onChange={(e) => { void ajouter(e.target.files); e.target.value = ""; }} /></label>
        <p className="mt-1 text-sm text-ardoise-fonce">{modele ? "25 Mo au maximum, sans compression Draco. Pour rester fluide sur un petit téléphone, visez moins de 5 Mo." : "12 photos au maximum, deux fois plus larges que hautes (format des appareils 360°)."}</p>
      </div>
      <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="reel" defaultChecked={visite?.reel} className="size-5 shrink-0 accent-nuit" />C&apos;est bien ce bien ou ce chantier. Sinon, la visite porte la mention « Modèle de démonstration ».</label>
      <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="publie" defaultChecked={visite?.publie} className="size-5 shrink-0 accent-nuit" />Publier</label>
      {erreur && <p role="alert" className="border-l-4 border-danger bg-[#f7dfdb] px-4 py-3">{erreur}</p>}
      <Bouton type="submit" disabled={enCours || envoi || !scenes.length}>{enCours ? "Envoi en cours" : "Enregistrer"}</Bouton>
    </form>
  );
}
function Bascule({ actif, oui, non, nom, agir }: { actif: boolean; oui: string; non: string; nom: string; agir: (v: boolean) => ReturnType<typeof publierVisite> }) {
  const [enCours, demarrer] = useTransition(), avis = useAvis();
  return <Bouton petit variante="secondaire" disabled={enCours} onClick={() => demarrer(async () => { const r = await agir(!actif).catch(() => ({ ok: false, message: "La connexion a été coupée. Réessayez." })); avis(r.message, !r.ok); })}>{actif ? non : oui}<span className="sr-only"> {nom}</span></Bouton>;
}
export const BoutonPublier = ({ id, titre, publie }: { id: string; titre: string; publie: boolean }) => <Bascule actif={publie} oui="Publier" non="Retirer" nom={titre} agir={(v) => publierVisite(id, v)} />;
export const BoutonMaison = ({ actif }: { actif: boolean }) => <Bascule actif={actif} oui="Publier" non="Retirer du site" nom="la maison témoin" agir={basculerMaisonTemoin} />;
