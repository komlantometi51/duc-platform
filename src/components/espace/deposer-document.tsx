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
import { supabaseNavigateur } from "@/lib/supabase/navigateur";

const MIMES: Record<string, string> = { pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" };
const MAX = 20 * 1024 * 1024;
/** Envoi d'un document : du navigateur au coffre privé, puis contrôle du contenu réel du fichier. */
export function DeposerDocument({ dossiers, gere, petit = true }: { dossiers: Option[]; gere: boolean; petit?: boolean }) {
  const [ouvert, setOuvert] = useState(false), [erreur, setErreur] = useState<string | null>(null), [enCours, setEnCours] = useState(false);
  const avis = useAvis(), routeur = useRouter();
  const envoyer = async (d: FormData) => {
    const fichier = d.get("fichier") as File, [genre, dossier] = String(d.get("dossier") ?? "").split(":");
    const ext = fichier?.name.split(".").pop()?.toLowerCase() ?? "";
    if (!dossier) return "Choisissez un dossier.";
    if (!fichier?.size) return "Choisissez un fichier.";
    if (!MIMES[ext]) return "Format non accepté. Choisissez un PDF, une image, un fichier Word (.docx) ou Excel (.xlsx).";
    if (fichier.size > MAX) return "Le fichier dépasse 20 Mo.";
    const s = supabaseNavigateur(), chemin = `${dossier}/${crypto.randomUUID()}.${ext}`;
    const envoi = await s.storage.from("documents").upload(chemin, fichier, { contentType: MIMES[ext] });
    if (envoi.error) return "Le fichier n'a pas pu être envoyé. Vérifiez votre connexion et réessayez.";
    const { data, error } = await s.from("documents").insert({ ...(genre === "projet" ? { projet_id: dossier } : { client_id: dossier }), nom: String(d.get("nom") || nomFichier(fichier.name)), type: String(d.get("type")) as keyof typeof TYPES_DOCUMENT, chemin, taille: fichier.size, mime: MIMES[ext], visible_client: !gere || d.get("visible") === "on", statut: gere ? "APPROUVE" : "EN_ATTENTE" }).select("id").single();
    if (error) { await s.storage.from("documents").remove([chemin]); return traduire(error); }
    const controle = await s.functions.invoke("verifier-fichier", { body: { id: data.id } });
    if (controle.error) return "Ce fichier n'est pas ce que son nom annonce, ou il est abîmé. Il a été refusé.";
    return null;
  };
  return (
    <>
      <Bouton petit={petit} onClick={() => { setErreur(null); setOuvert(true); }} disabled={!dossiers.length}>Déposer un document</Bouton>
      {ouvert && <Dialogue titre="Déposer un document" fermer={() => setOuvert(false)} etroit>
        <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); const d = new FormData(e.currentTarget); setEnCours(true); setErreur(null);
          const r = await envoyer(d).catch(() => "La connexion a été coupée. Réessayez."); setEnCours(false);
          if (r) setErreur(r); else { setOuvert(false); avis("Document ajouté."); } routeur.refresh(); }}>
          {dossiers.length > 1 ? <label className="block">Dossier<select name="dossier" required className="champ mt-1" defaultValue=""><option value="" disabled>Choisir</option>{dossiers.map((x) => <option key={x.valeur} value={x.valeur}>{x.libelle}</option>)}</select></label> : <input type="hidden" name="dossier" value={dossiers[0]?.valeur} />}
          <label className="block">Fichier<input name="fichier" type="file" required accept={Object.keys(MIMES).map((x) => `.${x}`).join(",")} className="champ mt-1" /></label><p className="text-sm text-ardoise-fonce">PDF, image, Word ou Excel, 20 Mo au maximum.</p>
          <label className="block">Nom affiché (facultatif)<input name="nom" maxLength={200} className="champ mt-1" /></label>
          <label className="block">Type<select name="type" className="champ mt-1" defaultValue="AUTRE">{Object.entries(TYPES_DOCUMENT).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          {gere && <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="visible" defaultChecked className="size-5 accent-nuit" />Visible par le client</label>}
          {erreur && <p role="alert" className="border-l-4 border-danger bg-[#f7dfdb] px-4 py-3">{erreur}</p>}
          <Bouton type="submit" disabled={enCours}>{enCours ? "Envoi en cours" : "Déposer"}</Bouton>
        </form></Dialogue>}
    </>
  );
}
