"use client";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAvis } from "@/components/ui/avis";
import { styleBouton } from "@/components/ui/base";
import { supabaseNavigateur } from "@/lib/supabase/navigateur";

/** Réduit la photo et la réenregistre en WebP : plus légère, et sans données de localisation. */
export async function alleger(fichier: File, max = 1800): Promise<Blob> {
  const image = await createImageBitmap(fichier, { imageOrientation: "from-image" });
  const echelle = Math.min(1, max / Math.max(image.width, image.height));
  const toile = document.createElement("canvas");
  toile.width = Math.round(image.width * echelle); toile.height = Math.round(image.height * echelle);
  toile.getContext("2d")!.drawImage(image, 0, 0, toile.width, toile.height);
  image.close();
  const blob = await new Promise<Blob | null>((ok) => toile.toBlob(ok, "image/webp", 0.82));
  if (!blob) throw new Error("conversion");
  return blob;
}

export function ChampPhotos({ nom, espace, dossier, valeur, labelId }: { nom: string; espace: "vitrine" | "photos-chantier"; dossier: string; valeur: string[]; labelId: string }) {
  const [photos, setPhotos] = useState(valeur);
  const [apercus, setApercus] = useState<Record<string, string>>({});
  const [envoi, setEnvoi] = useState(false);
  const avis = useAvis();
  const s = useRef(supabaseNavigateur());

  useEffect(() => {
    if (espace === "vitrine") { setApercus(Object.fromEntries(valeur.map((p) => [p, s.current.storage.from(espace).getPublicUrl(p).data.publicUrl]))); return; }
    if (valeur.length) s.current.storage.from(espace).createSignedUrls(valeur, 3600).then(({ data }) => setApercus((a) => ({ ...a, ...Object.fromEntries((data ?? []).map((d) => [d.path!, d.signedUrl!])) })));
    // Les photos de départ ne changent pas tant que le formulaire est ouvert.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ajouter = async (liste: FileList | null) => {
    if (!liste?.length) return;
    setEnvoi(true);
    for (const f of Array.from(liste).slice(0, 12 - photos.length)) {
      try {
        const chemin = `${dossier}/${crypto.randomUUID()}.webp`;
        const blob = await alleger(f);
        const { error } = await s.current.storage.from(espace).upload(chemin, blob, { contentType: "image/webp", cacheControl: "31536000" });
        if (error) throw error;
        setApercus((a) => ({ ...a, [chemin]: URL.createObjectURL(blob) }));
        setPhotos((p) => [...p, chemin]);
      } catch { avis(`« ${f.name} » n'a pas pu être envoyée. Choisissez une photo JPG, PNG ou WebP.`, true); }
    }
    setEnvoi(false);
  };
  return (
    <div role="group" aria-labelledby={labelId}>
      <input type="hidden" name={nom} value={JSON.stringify(photos)} />
      {photos.length > 0 && (
        <ul className="mb-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
          {photos.map((p, i) => (
            <li key={p} className="relative aspect-square bg-fond">
              {/* eslint-disable-next-line @next/next/no-img-element -- aperçu local, déjà réduit */}
              {apercus[p] && <img src={apercus[p]} alt={`Photo ${i + 1}`} className="size-full object-cover" />}
              <button type="button" onClick={() => setPhotos((x) => x.filter((y) => y !== p))} className="absolute top-1 right-1 grid size-8 place-items-center bg-nuit text-white" aria-label={`Retirer la photo ${i + 1}`}><X size={18} aria-hidden /></button>
            </li>
          ))}
        </ul>
      )}
      <label className={`${styleBouton("secondaire")} cursor-pointer focus-within:outline-3 focus-within:outline-or ${envoi ? "opacity-60" : ""}`}>
        {envoi ? "Envoi des photos" : "Ajouter des photos"}
        <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={envoi || photos.length >= 12} className="sr-only" onChange={(e) => { void ajouter(e.target.files); e.target.value = ""; }} />
      </label>
      <p className="mt-1 text-sm text-ardoise-fonce">12 photos au maximum. La première sert de couverture.</p>
    </div>
  );
}
