import Link from "@/components/ui/lien";
import type { ComponentProps, ReactNode } from "react";
import { TONS, type Ton } from "@/lib/libelles";

type Variante = "principal" | "or" | "secondaire" | "discret" | "danger" | "surSombre";
const VARIANTES: Record<Variante, string> = {
  principal: "bg-nuit text-white hover:bg-ardoise-fonce",
  or: "bg-or text-nuit hover:bg-ivoire",
  secondaire: "border border-ardoise bg-white text-nuit hover:bg-ivoire/50",
  discret: "text-ardoise-fonce underline underline-offset-4 decoration-trait hover:text-nuit hover:decoration-nuit",
  danger: "bg-danger text-white hover:bg-[#7d2218]",
  surSombre: "border border-white/60 text-white hover:bg-white/10",
};
export const styleBouton = (v: Variante = "principal", petit = false) =>
  `bouton ${v === "principal" || v === "or" || v === "surSombre" ? "bouton-principal " : ""}inline-flex items-center justify-center gap-2 rounded-champ font-semibold disabled:opacity-60 ${petit ? "min-h-9 px-3 text-sm" : "min-h-11 px-5"} ${VARIANTES[v]}`;

export function Bouton({ variante = "principal", petit, className = "", type = "button", ...r }: ComponentProps<"button"> & { variante?: Variante; petit?: boolean }) {
  return <button type={type} className={`${styleBouton(variante, petit)} ${className}`} {...r} />;
}
export function LienBouton({ variante = "principal", petit, className = "", ...r }: ComponentProps<typeof Link> & { variante?: Variante; petit?: boolean }) {
  return <Link className={`${styleBouton(variante, petit)} ${className}`} {...r} />;
}

const COULEURS: Record<Ton, string> = {
  neutre: "bg-[#e4e8eb] text-ardoise-fonce", or: "bg-ivoire text-brun", succes: "bg-[#dcebe3] text-[#1f4d38]",
  danger: "bg-[#f7dfdb] text-[#7d2218]", info: "bg-[#dbe3ea] text-nuit",
};
/** Étiquette de statut : le texte porte toujours l'information, la couleur l'appuie. */
export function Statut({ code, libelles }: { code: string; libelles: Record<string, string> }) {
  return <span className={`inline-block rounded-champ px-2 py-0.5 text-sm font-medium whitespace-nowrap ${COULEURS[TONS[code] ?? "neutre"]}`}>{libelles[code] ?? code}</span>;
}

export function Bloc({ titre, action, children, className = "", id }: { titre?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={`min-w-0 border border-trait bg-white ${className}`}>
      {(titre || action) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-trait px-4 py-3 sm:px-5">
          {titre && <h2 className="text-lg">{titre}</h2>}
          {action && <div className="flex flex-wrap gap-2">{action}</div>}
        </div>
      )}
      {children}
    </section>
  );
}
export function Vide({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return <div className="flex flex-col items-start gap-3 px-4 py-8 text-ardoise-fonce sm:px-5"><p className="max-w-prose">{children}</p>{action}</div>;
}
export function EnTetePage({ titre, texte, action, retour }: { titre: ReactNode; texte?: ReactNode; action?: ReactNode; retour?: { href: string; label: string } }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {retour && <Link href={retour.href} className="mb-2 inline-block text-ardoise-fonce underline underline-offset-4">Retour : {retour.label}</Link>}
        <h1 className="text-2xl break-words sm:text-3xl">{titre}</h1>
        {texte && <div className="mt-2 max-w-prose text-ardoise-fonce">{texte}</div>}
      </div>
      {action && <div className="flex flex-wrap gap-2">{action}</div>}
    </div>
  );
}

export type Colonne<T> = { titre: string; cellule: (l: T) => ReactNode; nombre?: boolean; principale?: boolean };
/** Tableau sur ordinateur, fiches empilées sur téléphone. */
export function Tableau<T extends { id: string | number }>({ lignes, colonnes, vide, legende, actions }: {
  lignes: T[]; colonnes: Colonne<T>[]; vide: ReactNode; legende: string; actions?: (l: T) => ReactNode;
}) {
  if (!lignes.length) return <Vide>{vide}</Vide>;
  return (
    <div className="md:overflow-x-auto" role="region" aria-label={legende} tabIndex={0}>
      <table className="w-full max-md:block">
        <caption className="sr-only">{legende}</caption>
        <thead className="max-md:hidden"><tr className="border-b border-trait text-left text-sm text-ardoise-fonce">
          {colonnes.map((c) => <th key={c.titre} scope="col" className={`px-4 py-2 font-medium first:pl-5 ${c.nombre ? "text-right" : ""}`}>{c.titre}</th>)}
          {actions && <th scope="col" className="px-4 py-2"><span className="sr-only">Actions</span></th>}
        </tr></thead>
        <tbody className="max-md:block">
          {lignes.map((l) => (
            <tr key={l.id} className="border-b border-trait last:border-0 max-md:block max-md:px-4 max-md:py-3">
              {colonnes.map((c, i) => (
                <td key={c.titre} className={`align-top md:px-4 md:py-3 md:first:pl-5 max-md:flex max-md:justify-between max-md:gap-4 max-md:py-0.5 ${i === 0 ? "font-semibold max-md:text-lg" : ""} ${c.nombre ? "tabular-nums md:text-right md:whitespace-nowrap" : ""}`}>
                  {i > 0 && <span className="shrink-0 text-sm font-normal text-ardoise-fonce md:hidden">{c.titre}</span>}
                  <div className={`min-w-0 break-words ${i > 0 ? "max-md:text-right" : ""}`}>{c.cellule(l)}</div>
                </td>
              ))}
              {actions && <td className="align-top md:px-4 md:py-2 max-md:block max-md:pt-2"><div className="flex flex-wrap gap-2 md:justify-end">{actions(l)}</div></td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
/** Suite d'informations « intitulé, valeur ». */
export function Fiche({ lignes, className = "" }: { lignes: [string, ReactNode][]; className?: string }) {
  return (
    <dl className={`grid gap-x-8 gap-y-4 sm:grid-cols-2 ${className}`}>
      {lignes.map(([t, v]) => <div key={t} className="min-w-0"><dt className="text-sm text-ardoise-fonce">{t}</dt><dd className="mt-0.5 font-medium break-words">{v || "Non renseigné"}</dd></div>)}
    </dl>
  );
}
export function Jauge({ valeur, label, alerte }: { valeur: number; label: string; alerte?: boolean }) {
  const v = Math.max(0, Math.min(100, Math.round(valeur)));
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} className="h-2.5 w-full overflow-hidden bg-[#dfe5e9]">
      <div className={`h-full ${alerte ? "bg-danger" : "bg-ardoise"}`} style={{ width: `${v}%` }} />
    </div>
  );
}
/** Onglets par adresse : partageables, utilisables sans JavaScript. */
export function Onglets({ base, actif, onglets, cle = "onglet" }: { base: string; actif: string; onglets: [string, string, number?][]; cle?: string }) {
  return (
    <nav aria-label="Rubriques" className="mb-5 flex gap-1 overflow-x-auto border-b border-trait">
      {onglets.map(([code, label, n]) => (
        <Link key={code} href={`${base}?${cle}=${code}`} scroll={false} aria-current={code === actif ? "page" : undefined}
          className={`border-b-4 px-3 py-2.5 font-medium whitespace-nowrap ${code === actif ? "border-or text-nuit" : "border-transparent text-ardoise-fonce hover:text-nuit"}`}>
          {label}{n !== undefined && <span className="ml-1.5 text-sm tabular-nums">({n})</span>}
        </Link>
      ))}
    </nav>
  );
}
export function Chiffre({ titre, valeur, detail, href }: { titre: string; valeur: ReactNode; detail?: ReactNode; href?: string }) {
  const contenu = <><dt className="text-ardoise-fonce">{titre}</dt><dd className={`mt-1 font-semibold tabular-nums [overflow-wrap:anywhere] ${typeof valeur === "string" && valeur.length > 9 ? "text-base sm:text-xl xl:text-2xl" : "text-2xl"}`}>{valeur}{href && <Link href={href} className="absolute inset-0"><span className="sr-only">Voir : {titre}</span></Link>}</dd>{detail && <dd className="text-sm text-ardoise-fonce">{detail}</dd>}</>;
  return <div className="relative min-w-0 border-l-4 border-or bg-white py-3 pr-3 pl-4">{contenu}</div>;
}
/** Page suivante et précédente d'une longue liste. `garder` : la recherche et l'onglet en cours. */
export function Pages({ base, page, suite, garder = {} }: { base: string; page: number; suite: boolean; garder?: Record<string, string | undefined> }) {
  if (page === 1 && !suite) return null;
  const lien = (p: number) => `${base}?${new URLSearchParams([...Object.entries(garder).filter((x): x is [string, string] => !!x[1]), ["page", String(p)]])}`;
  return <nav aria-label="Pages" className="mt-5 flex flex-wrap items-center gap-3">{page > 1 && <LienBouton variante="secondaire" href={lien(page - 1)}>Page précédente</LienBouton>}<span>Page {page}</span>{suite && <LienBouton variante="secondaire" href={lien(page + 1)}>Page suivante</LienBouton>}</nav>;
}
