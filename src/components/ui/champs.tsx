"use client";
import dynamic from "next/dynamic";
import { useId, useState } from "react";
import { ChampPhotos } from "@/components/ui/champ-photos";
import type { Champ, Valeurs } from "@/components/ui/types";

const ChampPosition = dynamic(() => import("@/components/ui/champ-position"), { ssr: false, loading: () => <div className="h-64 bg-fond" /> });
const enTexte = (v: unknown) => (v === null || v === undefined ? "" : String(v));

function Liste({ c, valeur, attributs, changer }: { c: Champ; valeur: string; attributs: object; changer: (v: string) => void }) {
  return (
    <select {...attributs} className="champ" value={valeur} onChange={(e) => changer(e.target.value)}>
      {(!c.requis || !valeur) && <option value="">{c.requis ? "Choisir" : (c.vide ?? "Aucun")}</option>}
      {c.options!.map((o) => <option key={o.valeur} value={o.valeur}>{o.libelle}</option>)}
    </select>
  );
}
function Cases({ c, defaut, id }: { c: Champ; defaut: string[]; id: string }) {
  const [choix, setChoix] = useState(defaut);
  return (
    <div role="group" aria-labelledby={`${id}-l`} className="flex flex-wrap gap-x-5 gap-y-1">
      <input type="hidden" name={c.nom} value={choix.join(",")} />
      {c.options!.map((o) => (
        <label key={o.valeur} className="flex min-h-11 items-center gap-2">
          <input type="checkbox" className="size-5 accent-nuit" checked={choix.includes(o.valeur)}
            onChange={(e) => setChoix((x) => (e.target.checked ? [...x, o.valeur] : x.filter((y) => y !== o.valeur)))} />{o.libelle}
        </label>
      ))}
    </div>
  );
}

export function Champs({ champs, valeurs = {}, erreurs = {} }: { champs: Champ[]; valeurs?: Valeurs; erreurs?: Record<string, string> }) {
  const base = useId();
  const initial = (c: Champ) => valeurs[c.nom] ?? c.defaut;
  const [suivis, setSuivis] = useState<Record<string, string>>(() => Object.fromEntries(champs.filter((c) => c.type === "liste").map((c) => [c.nom, enTexte(initial(c))])));
  return (
    <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
      {champs.filter((c) => !c.si || c.si.valeurs.includes(suivis[c.si.champ] ?? "")).map((c) => {
        const id = `${base}-${c.nom}`, erreur = erreurs[c.nom], v = initial(c);
        const attributs = { id, name: c.nom, required: c.requis, "aria-invalid": erreur ? true : undefined, "aria-describedby": [c.aide && `${id}-a`, erreur && `${id}-e`].filter(Boolean).join(" ") || undefined };
        const large = c.large || ["zone", "photos", "position", "cases"].includes(c.type);
        return (
          <div key={c.nom} className={`min-w-0 ${large ? "sm:col-span-2" : ""}`}>
            {c.type === "oui" ? (
              <label className="flex min-h-11 items-center gap-3 sm:mt-6"><input {...attributs} type="checkbox" className="size-5 shrink-0 accent-nuit" defaultChecked={Boolean(v)} />{c.label}</label>
            ) : (
              <>
                {["photos", "position", "cases"].includes(c.type)
                  ? <p id={`${id}-l`} className="mb-1 font-medium">{c.label}</p>
                  : <label htmlFor={id} className="mb-1 block font-medium">{c.label}{!c.requis && <span className="font-normal text-ardoise-fonce"> (facultatif)</span>}</label>}
                {c.type === "zone" ? <textarea {...attributs} className="champ min-h-28" rows={c.lignes ?? 4} maxLength={c.max} defaultValue={enTexte(v)} />
                  : c.type === "liste" ? <Liste c={c} valeur={suivis[c.nom] ?? ""} attributs={attributs} changer={(x) => setSuivis((s) => ({ ...s, [c.nom]: x }))} />
                  : c.type === "cases" ? <Cases c={c} id={id} defaut={Array.isArray(v) ? (v as string[]) : []} />
                  : c.type === "photos" ? <ChampPhotos nom={c.nom} espace={c.espace!} dossier={c.dossier!} valeur={(v as string[]) ?? []} labelId={`${id}-l`} />
                  : c.type === "position" ? <ChampPosition latitude={valeurs.latitude as number | null} longitude={valeurs.longitude as number | null} />
                  : <input {...attributs} list={c.suggestions && `${id}-s`} className="champ" maxLength={c.max} autoComplete={c.auto ?? "off"}
                      type={{ date: "date", mois: "month", email: "email", tel: "tel" }[c.type as string] ?? "text"}
                      inputMode={c.type === "montant" || c.type === "nombre" ? "decimal" : undefined}
                      defaultValue={c.type === "mois" ? enTexte(v).slice(0, 7) : enTexte(v)} />}
              </>
            )}
            {c.suggestions && <datalist id={`${id}-s`}>{c.suggestions.map((x) => <option key={x} value={x} />)}</datalist>}
            {c.aide && <p id={`${id}-a`} className="mt-1 text-sm text-ardoise-fonce">{c.aide}</p>}
            {erreur && <p id={`${id}-e`} className="mt-1 font-medium text-danger">{erreur}</p>}
          </div>
        );
      })}
    </div>
  );
}
