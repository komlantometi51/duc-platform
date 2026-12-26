"use client";
import { ArrowLeftRight, Box, DoorOpen, Footprints, House, Images, Lightbulb, Map as Carte, Moon, PaintRoller, RotateCw, Ruler, Sofa, Sun, X } from "lucide-react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { Component, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type PointerEvent as Pointage, type ReactNode } from "react";
import { FormulaireVisite, type But } from "@/components/visite/formulaire-visite";
import { nouveauPilote, type Mode } from "@/components/visite/pilote";
import type { Actions, EtatScene } from "@/components/visite/scene-maison";
import { formaterNombre } from "@/lib/format";
import * as P from "@/lib/visite/plan";

const Scene = dynamic(() => import("@/components/visite/scene-maison"), { ssr: false });
const CLE = "duc-maison-temoin", metres = (n: number) => `${formaterNombre(Math.round(n * 100) / 100)} m`;
const TOUTES = (v: boolean) => Object.fromEntries(P.PIECES.map((p) => [p.code, v])) as Record<P.CodePiece, boolean>;
const FERMEES = Object.fromEntries(P.CODES_PORTES.map((c) => [c, false])) as Record<P.CodePorte, boolean>;
type Volet = "pieces" | "finitions" | "meubles";
const VOLETS: [Volet, string, typeof Sofa][] = [["pieces", "Lumières et portes", Lightbulb], ["finitions", "Finitions", PaintRoller], ["meubles", "Meubles", Sofa]];
const MODES_VUE: [Mode, string, typeof Box][] = [["maquette", "Maquette", Box], ["marche", "Se promener", Footprints], ["plan", "Plan", Carte]];
const jamais = () => () => {};

/** Si la 3D tombe en panne, la version photos prend le relais. */
class Garde extends Component<{ children: ReactNode; panne: () => void }, { casse: boolean }> {
  state = { casse: false };
  static getDerivedStateFromError() { return { casse: true }; }
  componentDidCatch() { this.props.panne(); }
  render() { return this.state.casse ? null : this.props.children; }
}
let webgl: boolean | undefined;
/** Vérifié une seule fois : chaque essai ouvre un moteur 3D, et le navigateur coupe le plus ancien au bout de seize. */
function peut3D(): "3d" | "economie" | "absente" {
  if (webgl === undefined) try { const g = document.createElement("canvas").getContext("webgl2"); webgl = !!g; g?.getExtension("WEBGL_lose_context")?.loseContext(); } catch { webgl = false; }
  if (!webgl) return "absente";
  return (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData ? "economie" : "3d";
}
const lireSauvegarde = () => { try { return P.decoder(localStorage.getItem(CLE)); } catch { return null; } };

export function VisiteMaison({ but, choixDepart }: { but: But; choixDepart: string | null }) {
  const support = useSyncExternalStore(jamais, peut3D, () => null), sobre = useSyncExternalStore(jamais, () => matchMedia("(prefers-reduced-motion: reduce)").matches, () => false);
  const [photos, setPhotos] = useState<string | null>(null), [force, setForce] = useState(false), [pret, setPret] = useState(false);
  const [mode, setMode] = useState<Mode>("maquette"), [choix, setChoix] = useState<P.Choix>(() => P.decoder(choixDepart) ?? P.CHOIX_DEPART), [compare, setCompare] = useState<string | null>(null);
  const [lumieres, setLumieres] = useState(() => TOUTES(false)), [portes, setPortes] = useState(FERMEES), [nuit, setNuit] = useState(false);
  const [selection, setSelection] = useState<string | null>(null), [deplacer, setDeplacer] = useState(false), [volet, setVolet] = useState<Volet | null>(null), [dims, setDims] = useState(false);
  const [ici, setIci] = useState<P.CodePiece | null>(null), [cible, setCible] = useState<P.CodePiece>("salon"), [pres, setPres] = useState<P.CodePorte | null>(null), [annonce, setAnnonce] = useState(""), [occupe, setOccupe] = useState(false);
  const pilote = useRef(nouveauPilote()), scene = useRef<HTMLDivElement>(null), charge = useRef(false);

  // Les choix restent dans l'appareil : on retrouve sa maison en revenant sur la page.
  useEffect(() => { if (charge.current) { try { localStorage.setItem(CLE, P.coder(choix)); } catch { /* stockage refusé */ } return; } charge.current = true; const s = choixDepart ? null : lireSauvegarde(); if (s) queueMicrotask(() => setChoix(s)); }, [choix, choixDepart]);
  const libres = useMemo(() => [...P.OBSTACLES, ...P.obstaclesMeubles(choix.places)], [choix.places]);
  useEffect(() => { pilote.current.obstacles = [...libres, ...P.CODES_PORTES.filter((c) => !portes[c]).map((c) => P.RECT_PORTES[c])]; }, [libres, portes]);

  const changerMode = useCallback((m: Mode) => { const p = pilote.current; p.decoller(m === "plan" ? 1.2 : 1.5); p.trajet = []; p.touches.clear(); setMode(m); setDeplacer(false); }, []);
  /** Première entrée : on part du portail, la porte s'ouvre, on arrive au salon. */
  const entrer = useCallback((c: P.CodePiece = "salon") => {
    const p = pilote.current, v = P.piece(c).vue; Object.assign(p.regard, { tangage: 0 }, P.DEPART); p.decoller(2); p.trajet = P.chemin(P.DEPART, v, libres); p.arrivee = v; p.touches.clear();
    setPortes((x) => ({ ...x, entree: true })); setMode("marche"); setSelection(null); setDeplacer(false); setVolet(null); setCompare(null); setCible(c); scene.current?.focus({ preventScroll: true });
  }, [libres]);
  const allerPiece = useCallback((c: P.CodePiece) => {
    const p = pilote.current, v = P.piece(c).vue; setCible(c);
    if (mode !== "marche") { p.decoller(1.8); Object.assign(p.regard, { tangage: 0 }, v); p.trajet = []; p.arrivee = null; setMode("marche"); setDeplacer(false); }
    else { const t = P.chemin(p.regard, v, libres); if (t.length) { p.trajet = t; p.arrivee = v; p.reveiller(); } else setAnnonce("Un meuble bloque le passage."); }
    scene.current?.focus({ preventScroll: true });
  }, [mode, libres]);
  const depart = () => { const p = pilote.current; p.decoller(1.2); Object.assign(p.regard, { tangage: 0 }, P.DEPART); p.trajet = []; p.arrivee = null; p.orbite = nouveauPilote().orbite; p.planZoom = 1; setPortes(FERMEES); setMode("marche"); setSelection(null); setDeplacer(false); setAnnonce("Vous êtes devant la maison."); };
  const basculerPorte = useCallback((c: P.CodePorte, ouverte?: boolean) => setPortes((x) => ({ ...x, [c]: ouverte ?? !x[c] })), []);
  const poserMeuble = useCallback((id: string, p: P.Place) => setChoix((c) => ({ ...c, places: { ...c.places, [id]: p } })), []);
  const actions = useMemo<Actions>(() => ({
    choisirMeuble: (id) => { setSelection(id); setDeplacer(false); }, basculerPorte, basculerLumiere: (c) => setLumieres((x) => ({ ...x, [c]: !x[c] })), poserMeuble, allerPiece,
    marcherVers: (x, z) => { const p = pilote.current, t = P.chemin(p.regard, { x, z }, libres); p.arrivee = null; p.trajet = t; p.reveiller(); if (!t.length) setAnnonce("On ne peut pas aller là."); },
    dansPiece: (c) => { setIci(c); if (c) setCible(c); }, presDe: setPres, pret: () => setPret(true), lent: () => setPhotos("La 3D est trop lente sur cet appareil. Voici la version photos."), perdu: () => setPhotos("La 3D s'est arrêtée. Voici la version photos."),
  }), [allerPiece, basculerPorte, poserMeuble, libres]);
  const etat = useMemo<EtatScene>(() => ({ mode, choix, compare: compare ? P.AMBIANCES.find((a) => a.code === compare)!.fin : null, lumieres, portes, nuit, selection, deplacer }), [mode, choix, compare, lumieres, portes, nuit, selection, deplacer]);

  const m = selection ? P.meuble(selection) : null, mobile = !!m && !m.fixe && !m.sur;
  const bouger = (dx: number, dz: number, t = 0) => {
    if (!m) return; const p = P.place(m, choix.places), n = P.poser(m, { x: p.x + dx, z: p.z + dz, tour: p.tour + t }, choix.places);
    if (n && (n.x !== p.x || n.z !== p.z || n.tour !== p.tour)) { poserMeuble(m.id, n); setOccupe(false); } else setOccupe(true);
  };
  const touche = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement) !== scene.current) return;
    if (e.key === "Escape") { setSelection(null); setDeplacer(false); return; }
    const fleche = { ArrowUp: [0, -0.1], ArrowDown: [0, 0.1], ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0] }[e.key];
    if (deplacer && fleche) { e.preventDefault(); bouger(fleche[0], fleche[1]); return; }
    if (deplacer && e.key.toLowerCase() === "r") { bouger(0, 0, 1); return; }
    if (mode !== "marche" || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Enter" && pres) { basculerPorte(pres); return; }
    if (/^(Arrow(Up|Down|Left|Right)|Key[WASDQE])$/.test(e.code)) { e.preventDefault(); pilote.current.touches.add(e.code); pilote.current.reveiller(); }
  };

  const abri = photos ?? (support === "absente" ? "Votre appareil n'affiche pas la 3D. Voici la version photos." : support === "economie" && !force ? "Le mode économie de données est activé. Voici la version photos." : null);
  if (abri) return <><VersionPhotos message={abri} reprendre={support === "absente" ? null : () => { setPhotos(null); setForce(true); setPret(false); setMode("maquette"); }} /><Suite but={but} choix={choix} /></>;
  const vue = P.piece(cible), d = P.dimensions(vue), marche = mode === "marche";
  return (
    <>
      <div ref={scene} data-scene tabIndex={0} role="application" aria-label="Maison témoin en 3D. En promenade : flèches ou lettres Z, Q, S, D pour marcher, glisser pour regarder. Toutes les commandes existent aussi en boutons."
        onKeyDown={touche} onKeyUp={(e) => pilote.current.touches.delete(e.code)} onBlur={() => pilote.current.touches.clear()} onPointerDown={(e) => { if (!(e.target as HTMLElement).closest("button, input, a")) scene.current?.focus({ preventScroll: true }); }}
        data-mode={mode} data-pret={pret} data-ici={ici ?? ""} className="relative h-[calc(100dvh-11.2rem)] min-h-[27rem] sm:h-[calc(100dvh-8.5rem)] w-full touch-none overflow-hidden bg-[#e6ebee] select-none focus-visible:outline-offset-[-3px] lg:min-h-[36rem]">
        {!pret && <Image src="/images/visite/maquette-jour.webp" alt="" fill preload sizes="100vw" className="object-cover" />}
        {support && <Garde panne={() => setPhotos("La 3D n'a pas pu démarrer. Voici la version photos.")}><div className={`absolute inset-0 transition-opacity duration-500 ${pret ? "" : "opacity-0"}`}><Scene etat={etat} actions={actions} pilote={pilote} sobre={sobre} /></div></Garde>}
        {/* Étiquettes des pièces */}
        {pret && !marche && P.PIECES.map((p) => { const q = P.dimensions(p); return (
          <button key={p.code} type="button" ref={(el) => { if (el) { pilote.current.etiquettes.set(p.code, el); pilote.current.reveiller(); } else pilote.current.etiquettes.delete(p.code); }} onClick={() => (p.code === "salon" && mode === "maquette" ? entrer() : allerPiece(p.code))}
            className="absolute top-0 left-0 min-h-9 rounded-champ bg-nuit/90 px-2.5 py-1 text-left text-xs leading-tight font-semibold text-white opacity-0 hover:bg-or hover:text-nuit sm:text-sm">
            {p.nom}{(dims || mode === "plan") && <span className="block font-normal tabular-nums">{formaterNombre(Math.round(q.surface * 10) / 10)} m²</span>}</button>); })}
        {/* Haut : mention, mode de visite */}
        <>
          <p className="absolute top-15 right-2 rounded-champ bg-or px-3 py-1.5 text-sm font-semibold text-nuit sm:top-3 sm:right-auto sm:left-3">Modèle de démonstration</p>
          <div role="group" aria-label="Façon de visiter" className="absolute top-2 right-2 flex rounded-champ bg-white p-1 shadow-md sm:top-3 sm:right-3">
            {MODES_VUE.map(([c, l, I]) => <button key={c} type="button" aria-pressed={mode === c} onClick={() => (c === mode ? null : c === "marche" ? entrer() : changerMode(c))} className={`inline-flex min-h-10 items-center gap-1.5 rounded-[2px] px-2.5 text-sm font-semibold sm:px-3 ${mode === c ? "bg-nuit text-white" : "hover:bg-fond"}`}><I aria-hidden className="size-4" />{l}</button>)}
          </div>
        </>
        {!pret && <p role="status" className="absolute bottom-24 left-1/2 -translate-x-1/2 rounded-champ bg-nuit px-4 py-2 font-medium whitespace-nowrap text-white">Chargement de la maison…</p>}
        {pret && mode === "maquette" && !m && !volet && <button type="button" onClick={() => entrer()} className="absolute bottom-20 left-1/2 inline-flex min-h-13 -translate-x-1/2 items-center gap-2 rounded-champ bg-nuit px-6 text-lg font-semibold whitespace-nowrap text-white shadow-lg hover:bg-ardoise-fonce sm:bottom-24"><DoorOpen aria-hidden />Entrer dans la maison</button>}
        {/* Mini-carte et manette */}
        {pret && marche && <div className={`absolute top-15 left-2 w-32 sm:top-16 sm:left-3 sm:w-52 ${volet || m ? "max-lg:hidden" : ""}`}>
          <MiniCarte piloteRef={pilote} ici={ici} lumieres={lumieres} aller={allerPiece} />
          <p aria-live="polite" className="bg-nuit px-2.5 pb-2 text-xs text-white sm:text-sm"><strong className="block text-sm sm:text-base">{ici ? P.piece(ici).nom : "Dehors"}</strong>{ici && <>{metres(d.largeur)} × {metres(d.profondeur)}, {formaterNombre(Math.round(d.surface * 10) / 10)} m²</>}</p>
        </div>}
        {pret && marche && !volet && !m && <Manette piloteRef={pilote} />}
        {pret && marche && pres && <button type="button" onClick={() => basculerPorte(pres)} className="absolute bottom-20 left-1/2 inline-flex min-h-11 -translate-x-1/2 items-center gap-2 rounded-champ bg-white px-4 font-semibold whitespace-nowrap shadow-lg hover:bg-ivoire max-sm:bottom-52"><DoorOpen aria-hidden className="size-5" />{portes[pres] ? "Fermer" : "Ouvrir"} : {P.PORTES[pres].nom.toLowerCase()}</button>}
        {/* Comparaison de deux ambiances */}
        {compare && <Rideau piloteRef={pilote} nom={P.AMBIANCES.find((a) => a.code === compare)!.nom} fermer={() => setCompare(null)} adopter={() => { setChoix((c) => ({ ...P.AMBIANCES.find((a) => a.code === compare)!.fin, places: c.places })); setCompare(null); }} />}
        {/* Fiche du meuble */}
        {m && <div role="group" aria-label={m.nom} className="absolute right-2 bottom-19 left-2 rounded-champ bg-white p-4 shadow-xl sm:right-auto sm:left-3 sm:w-88">
          <div className="flex items-start justify-between gap-3"><div><p className="text-lg font-semibold">{m.nom}</p><p className="mt-0.5 text-ardoise-fonce">{m.texte}</p></div><button type="button" aria-label="Fermer la fiche" onClick={() => { setSelection(null); setDeplacer(false); }} className="-mt-1.5 -mr-1.5 grid size-11 shrink-0 place-items-center hover:bg-fond"><X aria-hidden /></button></div>
          <p className="mt-2 text-sm tabular-nums">Environ {metres(P.MODELES[m.modele][0] * m.echelle)} de large, {metres(P.MODELES[m.modele][2] * m.echelle)} de profondeur, {metres(P.MODELES[m.modele][1] * m.echelle)} de haut.</p>
          {mobile && !deplacer && <button type="button" onClick={() => { setDeplacer(true); setOccupe(false); scene.current?.focus({ preventScroll: true }); }} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-champ bg-nuit px-4 font-semibold text-white hover:bg-ardoise-fonce"><ArrowLeftRight aria-hidden className="size-4" />Déplacer</button>}
          {mobile && deplacer && <div className="mt-3">
            <p className="text-sm text-ardoise-fonce">Faites glisser le meuble, ou utilisez ces boutons.</p>
            <div className="mt-2 flex flex-wrap gap-1.5">{([["Vers la gauche", "←", -0.2, 0], ["Vers la droite", "→", 0.2, 0], ["Vers le fond", "↑", 0, -0.2], ["Vers la rue", "↓", 0, 0.2]] as const).map(([l, s, x, z]) => <button key={l} type="button" aria-label={l} onClick={() => bouger(x, z)} className="grid size-11 place-items-center rounded-champ border border-ardoise text-lg hover:bg-ivoire/60">{s}</button>)}
              <button type="button" aria-label="Tourner d'un quart de tour" onClick={() => bouger(0, 0, 1)} className="grid size-11 place-items-center rounded-champ border border-ardoise hover:bg-ivoire/60"><RotateCw aria-hidden className="size-5" /></button>
              <button type="button" onClick={() => { setChoix((c) => { const places = { ...c.places }; delete places[m.id]; return P.poser(m, m, places) ? { ...c, places } : c; }); }} className="min-h-11 px-2 underline underline-offset-4">Remettre</button></div>
            <p role="status" className="mt-1.5 min-h-5 text-sm font-medium text-danger">{occupe ? "Pas de place de ce côté." : ""}</p>
          </div>}
        </div>}
        {/* Volet de réglages */}
        {volet && <div className="absolute right-0 bottom-17 left-0 max-h-[56%] overflow-y-auto overscroll-contain bg-white p-4 shadow-xl select-text sm:right-3 sm:left-auto sm:w-92 sm:rounded-champ lg:top-17 lg:max-h-none" style={{ touchAction: "pan-y" }}>
          <div className="mb-3 flex items-center justify-between"><h2 className="text-lg">{VOLETS.find(([c]) => c === volet)![1]}</h2><button type="button" aria-label="Fermer le panneau" onClick={() => setVolet(null)} className="-my-2 -mr-2 grid size-11 place-items-center hover:bg-fond"><X aria-hidden /></button></div>
          {volet === "pieces" && <Reglages {...{ lumieres, setLumieres, portes, basculerPorte }} />}
          {volet === "finitions" && <Finitions {...{ choix, setChoix, cible, setCible, compare }} comparer={(c) => { pilote.current.coupe = 0.5; setCompare(c); setSelection(null); if (innerWidth < 1024) setVolet(null); }} />}
          {volet === "meubles" && <ListeMeubles cible={cible} setCible={setCible} selection={selection} choisir={(id) => { setSelection(id); setDeplacer(false); if (innerWidth < 1024) setVolet(null); }} deplaces={Object.keys(choix.places).length} remettre={() => setChoix((c) => ({ ...c, places: {} }))} />}
        </div>}
        {/* Barre du bas */}
        <div className="absolute inset-x-0 bottom-0 flex items-stretch gap-1 overflow-x-auto bg-nuit px-2 py-2 text-white" style={{ touchAction: "pan-x" }}>
          {VOLETS.map(([c, l, I]) => <Outil key={c} actif={volet === c} clic={() => { setVolet(volet === c ? null : c); if (volet !== c) { setSelection(null); setCompare(null); } }} icone={<I aria-hidden className="size-5" />} label={l} />)}
          <Outil actif={nuit} clic={() => { setNuit(!nuit); if (!nuit) setLumieres(TOUTES(true)); }} icone={nuit ? <Moon aria-hidden className="size-5" /> : <Sun aria-hidden className="size-5" />} label={nuit ? "Nuit" : "Jour"} />
          {!marche && <Outil actif={dims} clic={() => setDims(!dims)} icone={<Ruler aria-hidden className="size-5" />} label="Dimensions" />}
          <Outil clic={depart} icone={<House aria-hidden className="size-5" />} label="Revenir au départ" />
          <Outil clic={() => setPhotos("Voici la version photos de la maison.")} icone={<Images aria-hidden className="size-5" />} label="Version photos" />
        </div>
        <p role="status" className="sr-only">{annonce}</p>
      </div>
      <Suite but={but} choix={choix} />
    </>
  );
}

function Outil({ icone, label, clic, actif }: { icone: ReactNode; label: string; clic: () => void; actif?: boolean }) {
  return <button type="button" onClick={clic} aria-pressed={actif} className={`flex min-h-12 shrink-0 items-center gap-2 rounded-champ px-3 text-sm font-medium whitespace-nowrap max-sm:flex-col max-sm:gap-0.5 max-sm:px-2 max-sm:text-xs ${actif ? "bg-or text-nuit" : "hover:bg-white/10"}`}>{icone}{label}</button>;
}
function MiniCarte({ piloteRef, ici, lumieres, aller }: { piloteRef: React.RefObject<ReturnType<typeof nouveauPilote>>; ici: P.CodePiece | null; lumieres: Record<P.CodePiece, boolean>; aller: (c: P.CodePiece) => void }) {
  return (
    <svg viewBox={`-0.6 -0.5 11.2 ${ici ? 9.4 : 13.6}`} className="block w-full bg-nuit" role="group" aria-label="Mini-carte. Choisissez une pièce pour y aller.">
      {P.PIECES.map((p) => <g key={p.code} role="button" tabIndex={0} aria-label={`Aller : ${p.nom}`} onClick={() => aller(p.code)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); aller(p.code); } }} className="cursor-pointer outline-offset-0">
        <rect x={p.x0} y={p.z0} width={p.x1 - p.x0} height={p.z1 - p.z0} fill={ici === p.code ? "#d6b36a" : lumieres[p.code] ? "#6d6547" : "#2c3a52"} />
        <text x={(p.x0 + p.x1) / 2} y={(p.z0 + p.z1) / 2 + 0.2} textAnchor="middle" fontSize={p.code === "degagement" ? 0.44 : 0.66} fontWeight="600" fill={ici === p.code ? "#0f172a" : "#ffffff"} pointerEvents="none">{p.nom}</text></g>)}
      <rect x="4.03" y="8.4" width="1.5" height="4.6" fill="#2c3a52" pointerEvents="none" />
      <g fill="#ffffff" pointerEvents="none">{P.OBSTACLES.map((r, i) => <rect key={i} x={r.x0} y={r.z0} width={r.x1 - r.x0} height={r.z1 - r.z0} />)}</g>
      <g ref={(g) => { piloteRef.current.curseur = g; piloteRef.current.reveiller(); }} pointerEvents="none"><path d="M0 0L-1.1 -2A2.3 2.3 0 0 1 1.1 -2Z" fill="#ffffff" opacity=".35" /><circle r=".34" fill="#ffffff" stroke="#0f172a" strokeWidth=".14" /></g>
    </svg>
  );
}
function Manette({ piloteRef }: { piloteRef: React.RefObject<ReturnType<typeof nouveauPilote>> }) {
  const [p, setP] = useState({ x: 0, y: 0 });
  const lire = (e: Pointage<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1, n = Math.max(1, Math.hypot(x, y)), v = { x: x / n, y: y / n }; piloteRef.current.manette = v; setP(v); piloteRef.current.reveiller(); };
  const fin = () => { piloteRef.current.manette = { x: 0, y: 0 }; setP({ x: 0, y: 0 }); };
  return (
    <div aria-hidden onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); lire(e); }} onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) lire(e); }} onPointerUp={fin} onPointerCancel={fin}
      data-manette className="absolute bottom-22 left-4 size-28 touch-none rounded-full border-2 border-white/80 bg-nuit/35 pointer-fine:hidden"><div className="absolute top-1/2 left-1/2 size-12 rounded-full bg-white/90 shadow" style={{ transform: `translate(calc(-50% + ${p.x * 34}px), calc(-50% + ${p.y * 34}px))` }} /></div>
  );
}
function Rideau({ piloteRef, nom, fermer, adopter }: { piloteRef: React.RefObject<ReturnType<typeof nouveauPilote>>; nom: string; fermer: () => void; adopter: () => void }) {
  const [x, setX] = useState(50);
  return (
    <>
      <div className="pointer-events-none absolute top-0 bottom-16 w-0.5 bg-white shadow-[0_0_0_1px_#0f172a]" style={{ left: `${x}%` }} />
      <div className="absolute right-2 bottom-19 left-2 rounded-champ bg-white p-3 shadow-xl sm:left-1/2 sm:w-112 sm:-translate-x-1/2">
        <label className="block"><span className="flex justify-between text-sm font-semibold"><span>Vos choix</span><span>Ambiance {nom}</span></span>
          <input type="range" min={0} max={100} value={x} aria-label="Déplacer la séparation" onChange={(e) => { const v = +e.target.value; setX(v); piloteRef.current.coupe = v / 100; piloteRef.current.reveiller(); }} className="h-10 w-full accent-nuit" /></label>
        <div className="flex flex-wrap gap-2"><button type="button" onClick={adopter} className="min-h-11 rounded-champ bg-nuit px-4 font-semibold text-white hover:bg-ardoise-fonce">Adopter cette ambiance</button><button type="button" onClick={fermer} className="min-h-11 px-3 underline underline-offset-4">Garder mes choix</button></div>
      </div>
    </>
  );
}
function Interrupteur({ nom, actif, clic, mots }: { nom: string; actif: boolean; clic: () => void; mots: [string, string] }) {
  return <button type="button" role="switch" aria-checked={actif} onClick={clic} className="flex min-h-11 w-full items-center justify-between gap-3 text-left hover:bg-fond"><span>{nom}</span><span className="flex items-center gap-2 text-sm text-ardoise-fonce">{mots[actif ? 0 : 1]}<span aria-hidden className={`relative h-6 w-11 rounded-full transition-colors ${actif ? "bg-or" : "bg-[#9aa7b1]"}`}><span className={`absolute top-0.5 size-5 rounded-full bg-white transition-[left] ${actif ? "left-5.5" : "left-0.5"}`} /></span></span></button>;
}
function Reglages({ lumieres, setLumieres, portes, basculerPorte }: { lumieres: Record<P.CodePiece, boolean>; setLumieres: (f: (x: Record<P.CodePiece, boolean>) => Record<P.CodePiece, boolean>) => void; portes: Record<P.CodePorte, boolean>; basculerPorte: (c: P.CodePorte) => void }) {
  const tout = Object.values(lumieres).every(Boolean);
  return (
    <>
      <Interrupteur nom="Toutes les lumières" actif={tout} mots={["Allumées", "Éteintes"]} clic={() => setLumieres(() => TOUTES(!tout))} />
      <div className="border-t border-trait">{P.PIECES.map((p) => <Interrupteur key={p.code} nom={p.nom} actif={lumieres[p.code]} mots={["Allumée", "Éteinte"]} clic={() => setLumieres((x) => ({ ...x, [p.code]: !x[p.code] }))} />)}</div>
      <h3 className="mt-3 border-t border-trait pt-3 text-base">Portes</h3>
      {P.CODES_PORTES.map((c) => <Interrupteur key={c} nom={P.PORTES[c].nom} actif={portes[c]} mots={["Ouverte", "Fermée"]} clic={() => basculerPorte(c)} />)}
    </>
  );
}
function ChoixPiece({ cible, setCible, facade }: { cible: string; setCible: (c: string) => void; facade?: boolean }) {
  return <label className="mb-3 block"><span className="mb-1 block font-medium">Pièce</span><select className="champ" value={cible} onChange={(e) => setCible(e.target.value)}>{P.PIECES.map((p) => <option key={p.code} value={p.code}>{p.nom}</option>)}{facade && <option value="facade">Façade</option>}</select></label>;
}
function Pastilles({ titre, options, actif, choisir }: { titre: string; options: readonly { code: string; nom: string; couleur: string }[]; actif: string; choisir: (c: string) => void }) {
  return <fieldset className="mb-4"><legend className="mb-1.5 font-medium">{titre}</legend><div className="grid grid-cols-2 gap-1.5">{options.map((o) => <button key={o.code} type="button" aria-pressed={o.code === actif} onClick={() => choisir(o.code)} className={`flex min-h-11 items-center gap-2 rounded-champ border p-1.5 text-left text-sm leading-tight ${o.code === actif ? "border-nuit bg-ivoire/60 font-semibold" : "border-trait hover:border-ardoise"}`}><span aria-hidden className="size-8 shrink-0 rounded-[2px] border border-black/15" style={{ background: o.couleur }} />{o.nom}</button>)}</div></fieldset>;
}
function Finitions({ choix, setChoix, cible, setCible, compare, comparer }: { choix: P.Choix; setChoix: (f: (c: P.Choix) => P.Choix) => void; cible: P.CodePiece; setCible: (c: P.CodePiece) => void; compare: string | null; comparer: (c: string) => void }) {
  const [facade, setFacade] = useState(false), p = P.piece(cible);
  return (
    <>
      <ChoixPiece facade cible={facade ? "facade" : cible} setCible={(c) => { setFacade(c === "facade"); if (c !== "facade") setCible(c as P.CodePiece); }} />
      {facade ? <Pastilles titre="Couleur de la façade" options={P.TEINTES} actif={choix.facade} choisir={(c) => setChoix((x) => ({ ...x, facade: c }))} /> : <>
        {p.dehors ? <p className="mb-4 text-ardoise-fonce">Les murs de la terrasse suivent la couleur de la façade.</p> : <Pastilles titre="Couleur des murs" options={P.TEINTES} actif={choix.murs[cible]} choisir={(c) => setChoix((x) => ({ ...x, murs: { ...x.murs, [cible]: c } }))} />}
        <Pastilles titre="Type de sol" options={P.SOLS} actif={choix.sols[cible]} choisir={(c) => setChoix((x) => ({ ...x, sols: { ...x.sols, [cible]: c } }))} />
        {!p.dehors && <button type="button" onClick={() => setChoix((x) => ({ ...x, murs: Object.fromEntries(P.PIECES.map((q) => [q.code, x.murs[cible]])), sols: Object.fromEntries(P.PIECES.map((q) => [q.code, x.sols[cible]])) }))} className="mb-4 min-h-11 underline underline-offset-4">Appliquer à toute la maison</button>}
      </>}
      <h3 className="border-t border-trait pt-3 text-base">Comparer avec une ambiance</h3>
      <div className="mt-2 space-y-1.5">{P.AMBIANCES.map((a) => <button key={a.code} type="button" aria-pressed={compare === a.code} onClick={() => comparer(a.code)} className={`block w-full rounded-champ border p-2.5 text-left ${compare === a.code ? "border-nuit bg-ivoire/60" : "border-trait hover:border-ardoise"}`}><strong>{a.nom}</strong><span className="block text-sm text-ardoise-fonce">{a.texte}</span></button>)}</div>
    </>
  );
}
function ListeMeubles({ cible, setCible, selection, choisir, deplaces, remettre }: { cible: P.CodePiece; setCible: (c: P.CodePiece) => void; selection: string | null; choisir: (id: string) => void; deplaces: number; remettre: () => void }) {
  return (
    <>
      <ChoixPiece cible={cible} setCible={(c) => setCible(c as P.CodePiece)} />
      <ul className="divide-y divide-trait border-y border-trait">{P.MEUBLES.filter((m) => m.piece === cible).map((m) => <li key={m.id}><button type="button" aria-pressed={selection === m.id} onClick={() => choisir(m.id)} className="flex min-h-11 w-full items-center justify-between gap-3 px-1 text-left hover:bg-fond"><span>{m.nom}</span><span className="text-sm text-ardoise-fonce">{m.fixe ? "Fixe" : m.sur ? "Suit son support" : "Déplaçable"}</span></button></li>)}</ul>
      {deplaces > 0 && <button type="button" onClick={remettre} className="mt-3 min-h-11 underline underline-offset-4">Remettre tous les meubles à leur place</button>}
    </>
  );
}
function VersionPhotos({ message, reprendre }: { message: string; reprendre: (() => void) | null }) {
  const [c, setC] = useState<string>("maquette"), [nuit, setNuit] = useState(false), p = P.PIECES.find((x) => x.code === c), d = p && P.dimensions(p);
  return (
    <div className="bg-nuit text-white" data-photos>
      <div className="cadre py-5">
        <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2"><p className="rounded-champ bg-or px-3 py-1.5 text-sm font-semibold text-nuit">Modèle de démonstration</p><p role="status">{message}</p>{reprendre && <button type="button" onClick={reprendre} className="min-h-11 font-semibold underline underline-offset-4">Passer en 3D</button>}</div>
        <div className="relative aspect-[4/3] sm:aspect-[16/9]"><Image src={`/images/visite/${c}-${nuit ? "nuit" : "jour"}.webp`} alt={`${p?.nom ?? "Maison vue de haut"}, ${nuit ? "de nuit" : "de jour"}`} fill preload sizes="(min-width: 1216px) 76rem, 100vw" className="object-cover" /></div>
        <div className="mt-3 flex flex-wrap gap-1.5">{[["maquette", "Vue d'ensemble"], ...P.PIECES.filter((x) => x.code !== "degagement").map((x) => [x.code, x.nom])].map(([k, l]) => <button key={k} type="button" aria-pressed={c === k} onClick={() => setC(k)} className={`min-h-11 rounded-champ px-4 font-medium ${c === k ? "bg-or text-nuit" : "bg-white/10 hover:bg-white/20"}`}>{l}</button>)}
          <button type="button" aria-pressed={nuit} onClick={() => setNuit(!nuit)} className="ml-auto inline-flex min-h-11 items-center gap-2 rounded-champ border border-white/50 px-4 font-medium hover:bg-white/10">{nuit ? <Moon aria-hidden className="size-5" /> : <Sun aria-hidden className="size-5" />}{nuit ? "Nuit" : "Jour"}</button></div>
        {p && d && <p className="mt-4 max-w-prose">{p.texte} {metres(d.largeur)} × {metres(d.profondeur)}, soit {formaterNombre(Math.round(d.surface * 10) / 10)} m².</p>}
      </div>
    </div>
  );
}
/** Sous la visite : dimensions, choix enregistrés et demande. */
function Suite({ but, choix }: { but: But; choix: P.Choix }) {
  return (
    <div className="cadre grid gap-12 py-12 lg:grid-cols-[1fr_1.1fr] lg:gap-16 lg:py-16">
      <div className="min-w-0 space-y-10">
        <section><h2 className="text-2xl">Dimensions des pièces</h2>
          <table className="mt-4 w-full tabular-nums"><thead><tr className="border-b-2 border-nuit text-left text-sm"><th scope="col" className="py-2 font-medium">Pièce</th><th scope="col" className="py-2 text-right font-medium">Largeur × profondeur</th><th scope="col" className="py-2 text-right font-medium">Surface</th></tr></thead>
            <tbody>{P.PIECES.map((p) => { const d = P.dimensions(p); return <tr key={p.code} className="border-b border-trait"><th scope="row" className="py-2 text-left font-medium">{p.nom}</th><td className="py-2 text-right">{metres(d.largeur)} × {metres(d.profondeur)}</td><td className="py-2 text-right">{formaterNombre(Math.round(d.surface * 10) / 10)} m²</td></tr>; })}</tbody>
            <tfoot><tr><th scope="row" className="py-2 text-left">Surface habitable, hors terrasse</th><td /><td className="py-2 text-right font-semibold">{formaterNombre(Math.round(P.SURFACE_HABITABLE * 10) / 10)} m²</td></tr></tfoot></table>
          <p className="mt-3 text-sm text-ardoise-fonce">Hauteur sous plafond : {metres(P.HAUTEUR)}. Ces mesures sont celles du modèle de démonstration, pas d&apos;un bien réel.</p></section>
        <section><h2 className="text-2xl">Vos choix</h2><dl className="mt-4 divide-y divide-trait border-y border-trait">{P.resumer(choix).map((l) => <div key={l.titre} className="flex justify-between gap-6 py-2"><dt className="font-medium">{l.titre}</dt><dd className="text-right text-ardoise-fonce">{l.valeur}</dd></div>)}</dl><p className="mt-3 text-sm text-ardoise-fonce">Ils sont gardés sur cet appareil et joints à votre demande de devis.</p></section>
      </div>
      <FormulaireVisite but={but} choix={P.coder(choix)} />
    </div>
  );
}
