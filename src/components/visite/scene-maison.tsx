"use client";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Suspense, use, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DEBORD, construireMurs, construireToit, plaque, type CleMur, type Etage } from "@/components/visite/geometrie";
import { COMMUN, carteOmbre, carteSol, creerLumieres, matierePiece, type LumierePiece } from "@/components/visite/matieres";
import type { Mode, Pilote } from "@/components/visite/pilote";
import * as P from "@/lib/visite/plan";

export type EtatScene = {
  mode: Mode; choix: P.Choix; compare: P.Finitions | null; lumieres: Record<P.CodePiece, boolean>; portes: Record<P.CodePorte, boolean>; nuit: boolean; selection: string | null; deplacer: boolean;
};
export type Actions = {
  choisirMeuble: (id: string | null) => void; basculerPorte: (c: P.CodePorte, ouverte?: boolean) => void; basculerLumiere: (c: P.CodePiece) => void; poserMeuble: (id: string, p: P.Place) => void;
  allerPiece: (c: P.CodePiece) => void; marcherVers: (x: number, z: number) => void; dansPiece: (c: P.CodePiece | null) => void; presDe: (c: P.CodePorte | null) => void; pret: () => void; lent: () => void; perdu: () => void;
};
type Props = { etat: EtatScene; actions: Actions; pilote: RefObject<Pilote>; sobre: boolean };
const NOMS = Object.keys(P.PORTES) as P.CodePorte[];
const stop = (e: ThreeEvent<MouseEvent>) => e.stopPropagation();
/** Un clic, pas la fin d'un glissement. */
const clic = (f: (e: ThreeEvent<MouseEvent>) => void) => (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); if (e.delta < 8) f(e); };
const curseur = (v: string) => { document.body.style.cursor = v; };
const main = { onPointerOver: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); curseur("pointer"); }, onPointerOut: () => curseur("") };

// Meubles : un seul fichier, gardé en mémoire ---------------------------------------------------------------------
let fichier: Promise<THREE.Group> | null = null;
const chargerMeubles = () => (fichier ??= new GLTFLoader().loadAsync("/3d/meubles-1.glb").then((g) => g.scene, (e) => { fichier = null; throw e; }));
const COULEURS: Record<string, string> = { wood: "#b88a63", woodDark: "#8f6848", metal: "#c8cdd0", metalLight: "#eceeed", metalMedium: "#7d868c", metalDark: "#4a525a", carpetWhite: "#f4f2ec", _defaultMat: "#fbfaf7", plant: "#6a9a6c", glass: "#c4d8df", lamp: "#f1dcb0" };
function couleurDe(nom: string, m: P.Meuble) {
  if (nom === "carpet" || nom === "carpetBlue") return m.tissu ?? "#6f8290";
  if (nom === "carpetDarker") return `#${new THREE.Color(m.tissu ?? "#6f8290").multiplyScalar(0.62).getHexString()}`;
  if (m.modele === "televisionModern" && nom === "metal") return "#11151b";
  return COULEURS[nom] ?? "#cccccc";
}
function Meubles({ etat, actions, pilote, lum, ombre }: Omit<Props, "sobre"> & { lum: Record<P.CodePiece, LumierePiece>; ombre: THREE.Texture }) {
  const source = use(chargerMeubles());
  const liste = useMemo(() => {
    const cache = new Map<string, THREE.Material>();
    return P.MEUBLES.map((m) => {
      const objet = source.getObjectByName(m.modele)!.clone(true), b = new THREE.Box3().setFromObject(objet), c = b.getCenter(new THREE.Vector3()), dans = new THREE.Group();
      objet.position.x -= c.x; objet.position.y -= b.min.y; objet.position.z -= c.z; dans.add(objet); dans.scale.setScalar(m.echelle);
      objet.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const nom = (o.material as THREE.Material).name, couleur = couleurDe(nom, m), verre = nom === "glass" && m.modele !== "bathroomMirror", cle = `${m.piece}${couleur}${verre}`;
        if (!cache.has(cle)) cache.set(cle, matierePiece(lum[m.piece], { couleur, transparent: verre, opacite: verre ? 0.18 : 1 }));
        o.material = cache.get(cle)!; o.castShadow = !verre && !m.plat; o.receiveShadow = true; if (nom === "lamp") o.userData.abatjour = true;
      });
      return { m, dans };
    });
  }, [source, lum]);
  useEffect(() => {
    // Les abat-jour brillent avec la lumière de leur pièce.
    for (const { m, dans } of liste) dans.traverse((o) => { if (o instanceof THREE.Mesh && o.userData.abatjour) (o.material as THREE.MeshLambertMaterial).emissive.set(etat.lumieres[m.piece] ? "#c98d3c" : "#000000"); });
    pilote.current.reveiller();
  }, [liste, etat.lumieres, pilote]);
  const prise = useRef<{ id: string; dx: number; dz: number } | null>(null), sol = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), []), pt = useMemo(() => new THREE.Vector3(), []);
  const { pret } = actions; useEffect(() => { pret(); }, [pret]);
  return liste.map(({ m, dans }) => {
    const p = P.place(m, etat.choix.places), choisi = etat.selection === m.id, e = P.emprise(m, p), mobile = !m.fixe && !m.sur;
    return (
      <group key={m.id}>
        <group position={[p.x, m.y ?? 0, p.z]} rotation-y={p.tour * Math.PI / 2} userData={{ haut: (m.y ?? 0) > 1 }} {...main}
          onClick={clic(() => actions.choisirMeuble(m.id))}
          onPointerDown={(v) => { if (!etat.deplacer || !choisi || !mobile || !v.ray.intersectPlane(sol, pt)) return; v.stopPropagation(); (v.target as Element).setPointerCapture(v.pointerId); prise.current = { id: m.id, dx: p.x - pt.x, dz: p.z - pt.z }; pilote.current.glisse = true; }}
          onPointerMove={(v) => { const g = prise.current; if (!g || g.id !== m.id || !v.ray.intersectPlane(sol, pt)) return; const n = P.poser(m, { x: pt.x + g.dx, z: pt.z + g.dz, tour: p.tour }, etat.choix.places); if (n) actions.poserMeuble(m.id, n); }}
          onPointerUp={() => { prise.current = null; pilote.current.glisse = false; }} onPointerCancel={() => { prise.current = null; pilote.current.glisse = false; }}>
          <primitive object={dans} />
        </group>
        {!m.plat && !m.sur && !(m.y && m.y > 0.5) && <mesh position={[p.x, 0.014, p.z]} rotation-x={-Math.PI / 2} renderOrder={1}><planeGeometry args={[(e.x1 - e.x0) * 1.35 + 0.1, (e.z1 - e.z0) * 1.35 + 0.1]} /><meshBasicMaterial map={ombre} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-2} /></mesh>}
        {choisi && <Contour r={e} y={m.y ?? 0} h={P.MODELES[m.modele][1] * m.echelle} />}
      </group>
    );
  });
}
function Contour({ r, y, h }: { r: P.Rect; y: number; h: number }) {
  const g = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), []);
  return <lineSegments geometry={g} position={[(r.x0 + r.x1) / 2, y + h / 2 + 0.01, (r.z0 + r.z1) / 2]} scale={[r.x1 - r.x0 + 0.06, h + 0.04, r.z1 - r.z0 + 0.06]}><lineBasicMaterial color="#d6b36a" /></lineSegments>;
}

// Portes -----------------------------------------------------------------------------------------------------------
const VANTAUX: Record<Exclude<P.CodePorte, "baie">, { x: number; z: number; l: number; ferme: number; ouvert: number; couleur: string }> = {
  entree: { x: 5.2, z: 8, l: 0.85, ferme: Math.PI, ouvert: Math.PI / 2 + 0.06, couleur: "#94673f" }, chambre: { x: 5.88, z: 2.5, l: 0.75, ferme: -Math.PI / 2, ouvert: Math.PI / 2 - 0.12, couleur: "#c39a72" }, douche: { x: 4.35, z: 2.2, l: 0.65, ferme: 0, ouvert: -Math.PI / 2 + 0.06, couleur: "#c39a72" },
};
function Portes({ actions, groupesRef }: { actions: Actions; groupesRef: RefObject<Record<string, THREE.Group | null>> }) {
  const bois = useMemo(() => Object.fromEntries(Object.entries(VANTAUX).map(([k, v]) => [k, new THREE.MeshLambertMaterial({ color: v.couleur })])), []);
  return (
    <>
      {(Object.entries(VANTAUX) as [Exclude<P.CodePorte, "baie">, (typeof VANTAUX)["entree"]][]).map(([k, v]) => (
        <group key={k} ref={(g) => { groupesRef.current[k] = g; }} position={[v.x, 0, v.z]} rotation-y={v.ferme} {...main} onClick={clic(() => actions.basculerPorte(k))}>
          <mesh position={[v.l / 2, 1.05, 0]} material={bois[k]} castShadow receiveShadow><boxGeometry args={[v.l, 2.09, 0.045]} /></mesh>
          {[-1, 1].map((s) => <mesh key={s} position={[v.l - 0.1, 1.02, s * 0.045]}><boxGeometry args={[0.13, 0.025, 0.025]} /><meshLambertMaterial color="#c9ced1" /></mesh>)}
          {k === "entree" && [0.55, 1.55].map((y) => <mesh key={y} position={[v.l / 2, y, 0]}><boxGeometry args={[v.l - 0.26, 0.72, 0.052]} /><meshLambertMaterial color="#a87850" /></mesh>)}
        </group>
      ))}
      <Vantail x={5.77} z={5.725} /><group ref={(g) => { groupesRef.current.baie = g; }} position={[0, 0, 0]} {...main} onClick={clic(() => actions.basculerPorte("baie"))}><Vantail x={5.84} z={6.675} /></group>
    </>
  );
}
function Vantail({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      {([[0, 1.05, 0.47, 2.09, 0.05], [0, 1.05, -0.47, 2.09, 0.05], [0, 0.035, 0, 0.07, 0.99], [0, 2.07, 0, 0.05, 0.99]] as const).map(([, y, dz, h, l], i) => <mesh key={i} position={[0, y, dz]} castShadow><boxGeometry args={[0.04, h, l]} /><meshLambertMaterial color="#39434d" /></mesh>)}
      <mesh position={[0, 1.05, 0]}><boxGeometry args={[0.008, 1.98, 0.9]} /><meshLambertMaterial color="#bcd3dc" transparent opacity={0.16} depthWrite={false} /></mesh>
    </group>
  );
}

// Murs, sols et finitions ----------------------------------------------------------------------------------------------
function Maison({ etat, actions, lum, haut, toit, taille }: { etat: EtatScene; actions: Actions; lum: Record<P.CodePiece, LumierePiece>; haut: RefObject<THREE.Group | null>; toit: RefObject<THREE.Group | null>; taille: number }) {
  const { gl, invalidate } = useThree();
  const fixe = useMemo(() => {
    const murs = construireMurs(), uni = (color: string) => new THREE.MeshLambertMaterial({ color }), aniso = Math.min(8, gl.capabilities.getMaxAnisotropy());
    const b = Object.fromEntries(P.PIECES.map((p) => [p.code, { mur: { value: new THREE.Color() }, a: { value: null as THREE.Texture | null }, b: { value: null as THREE.Texture | null } }])) as Record<P.CodePiece, { mur: { value: THREE.Color }; a: { value: THREE.Texture | null }; b: { value: THREE.Texture | null } }>;
    const facadeB = { value: new THREE.Color() }, matieres: Record<string, THREE.MeshLambertMaterial> = { facade: matierePiece(lum.terrasse, { couleurB: facadeB }), tranche: uni("#f4f1ea"), coupe: uni("#3f4e5a"), cadre: uni("#39434d"), verre: new THREE.MeshLambertMaterial({ color: "#bcd3dc", transparent: true, opacity: 0.2, depthWrite: false }) };
    for (const p of P.PIECES) { matieres[`mur:${p.code}`] = matierePiece(lum[p.code], { couleurB: b[p.code].mur }); matieres[`plinthe:${p.code}`] = matierePiece(lum[p.code], { couleur: "#ebe5d8" }); matieres[`sol:${p.code}`] = matierePiece(lum[p.code], { carte: b[p.code].a, carteB: b[p.code].b }); matieres[`plafond:${p.code}`] = matierePiece(lum[p.code], { couleur: "#fbf9f4" }); }
    const sols = P.PIECES.map((p) => ({ p, sol: plaque(p, p.dehors ? -0.02 : 0, true), plafond: plaque(p, P.HAUTEUR - 0.005, false) }));
    return { murs, matieres, b, facadeB, sols, toit: construireToit(), cartes: new Map<string, THREE.Texture>(), aniso };
  }, [gl, lum]);
  useEffect(() => {
    // Appliquer les finitions ; à droite du curseur, celles que l'on compare.
    const carte = (c: string) => { const s = P.sol(c).code; if (!fixe.cartes.has(s)) fixe.cartes.set(s, carteSol(s, taille, fixe.aniso)); return fixe.cartes.get(s)!; }, z = etat.compare ?? etat.choix;
    for (const p of P.PIECES) { fixe.matieres[`mur:${p.code}`].color.set(P.teinte(etat.choix.murs[p.code]).couleur); fixe.b[p.code].mur.value.set(P.teinte(z.murs[p.code]).couleur); fixe.b[p.code].a.value = carte(etat.choix.sols[p.code]); fixe.b[p.code].b.value = carte(z.sols[p.code]); }
    fixe.matieres.facade.color.set(P.teinte(etat.choix.facade).couleur); fixe.facadeB.value.set(P.teinte(z.facade).couleur);
    invalidate();
  }, [etat.choix, etat.compare, fixe, invalidate, taille]);
  const etage = (e: Etage, h: string) => (Object.entries(e) as [CleMur, THREE.BufferGeometry][]).map(([k, g]) => <mesh key={h + k} geometry={g} material={fixe.matieres[k]} name={h + k} castShadow={k !== "verre"} receiveShadow={k !== "verre"} onClick={k === "verre" ? undefined : stop} />);
  return (
    <>
      {etage(fixe.murs.bas, "b")}
      <group ref={haut} position-y={P.COUPE} scale-y={0.0001}><group position-y={-P.COUPE}>{etage(fixe.murs.haut, "h")}</group></group>
      {fixe.sols.map(({ p, sol }) => <mesh key={p.code} geometry={sol} material={fixe.matieres[`sol:${p.code}`]} receiveShadow onClick={clic((e) => (etat.mode === "marche" ? actions.marcherVers(e.point.x, e.point.z) : actions.allerPiece(p.code)))} />)}
      <group ref={toit} visible={false}>
        <mesh geometry={fixe.toit} material={fixe.matieres.facade} castShadow />
        {fixe.sols.map(({ p, plafond }) => <mesh key={p.code} geometry={plafond} material={fixe.matieres[`plafond:${p.code}`]} />)}
        {P.PIECES.map((p) => (
          <group key={p.code} position={[p.lampe[0], P.HAUTEUR, p.lampe[2]]} {...main} onClick={clic(() => actions.basculerLumiere(p.code))}>
            <mesh position-y={-0.2}><cylinderGeometry args={[0.008, 0.008, 0.4, 5]} /><meshBasicMaterial color="#2b333b" /></mesh>
            <mesh position-y={-0.48}><coneGeometry args={[0.24, 0.2, 20, 1, true]} /><meshLambertMaterial color={p.code === "douche" ? "#eceeed" : "#0f172a"} side={THREE.DoubleSide} /></mesh>
            <mesh position-y={-0.55}><sphereGeometry args={[0.07, 12, 10]} /><meshBasicMaterial color={etat.lumieres[p.code] ? "#fff2d2" : "#8e9296"} /></mesh>
          </group>))}
      </group>
      <mesh position={[5, -0.11, 4]} receiveShadow onClick={stop}><boxGeometry args={[10 + DEBORD * 2, 0.14, 8 + DEBORD * 2]} /><meshLambertMaterial color="#d8d3c8" /></mesh>
    </>
  );
}

// Dehors : parcelle, clôture, palmiers ------------------------------------------------------------------------------------
function palmier() {
  const tronc = new THREE.CylinderGeometry(0.1, 0.17, 4.6, 7, 6), pos = tronc.attributes.position; for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) + 2.3; pos.setX(i, pos.getX(i) + 0.035 * y * y * 0.6); pos.setY(i, y); } tronc.computeVertexNormals();
  const p: number[] = [], ix: number[] = [], tx = 0.035 * 4.6 * 4.6 * 0.6;
  for (let f = 0; f < 9; f++) { const a = f * 0.698, l = 1.9 + (f % 3) * 0.25, k0 = p.length / 3; for (let s = 0; s <= 5; s++) { const u = s / 5, r = u * l, y = 4.6 + Math.sin(u * 2.3) * 0.62 - u * u * 1.35, w = 0.3 * Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.14)); for (const e of [-1, 0, 1]) p.push(tx + Math.cos(a) * r - Math.sin(a) * w * e, y - Math.abs(e) * w * 0.45, Math.sin(a) * r + Math.cos(a) * w * e); if (s) { const k = k0 + s * 3; ix.push(k - 3, k, k - 2, k - 2, k, k + 1, k - 2, k + 1, k - 1, k - 1, k + 1, k + 2); } } }
  const palmes = new THREE.BufferGeometry(); palmes.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); palmes.setIndex(ix); palmes.computeVertexNormals();
  return { tronc, palmes };
}
const PALMIERS: [number, number, number, number][] = [[-2.2, 11.4, 0.3, 1], [12.2, 11.6, 2.4, 0.88], [12.3, 1.2, 4, 1.05], [-2.4, -1.8, 1.2, 0.94], [-9, 19, 5, 1.2], [18, 21, 1, 1.1], [24, 6, 3, 1.25], [-14, 5, 2, 1.15], [4, -12, 0, 1.2]];
function Dehors({ actions, etat, loin, decor }: { actions: Actions; etat: EtatScene; loin: RefObject<THREE.Group | null>; decor: RefObject<THREE.Group | null> }) {
  const g = useMemo(() => palmier(), []), r = P.PARCELLE, l = r.x1 - r.x0, d = r.z1 - r.z0, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
  const marcher = clic((e) => { if (etat.mode === "marche") actions.marcherVers(e.point.x, e.point.z); });
  const mur = useMemo(() => new THREE.MeshLambertMaterial({ color: "#e4dccb" }), []);
  const poser = (m: THREE.InstancedMesh | null, liste: typeof PALMIERS) => { if (!m) return; const o = new THREE.Object3D(); liste.forEach(([x, z, a, s], i) => { o.position.set(x, -0.1, z); o.rotation.set(0, a, 0); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); };
  const palmiers = (liste: typeof PALMIERS) => <><instancedMesh ref={(m) => poser(m, liste)} args={[g.tronc, undefined, liste.length]} castShadow><meshLambertMaterial color="#8a7358" /></instancedMesh><instancedMesh ref={(m) => poser(m, liste)} args={[g.palmes, undefined, liste.length]} castShadow><meshLambertMaterial color="#5d8a5a" side={THREE.DoubleSide} /></instancedMesh></>;
  return (
    <>
      <mesh position={[cx, -0.19, cz]} receiveShadow onClick={marcher}><boxGeometry args={[l, 0.16, d]} /><meshLambertMaterial color="#d6b48f" /></mesh>
      {[[4.78, 10.75, 1.5, 4.5], [8, 9.1, 5, 1.2]].map(([x, z, a, b]) => <mesh key={x} position={[x, -0.1, z]} receiveShadow onClick={marcher}><boxGeometry args={[a, 0.05, b]} /><meshLambertMaterial color="#ddd6c8" /></mesh>)}
      {[[1.4, 10.6, 3.2, 1.9], [11.8, 6, 1.8, 6], [-1.9, 4, 1.8, 7]].map(([x, z, a, b]) => <mesh key={x} position={[x, -0.1, z]} receiveShadow onClick={marcher}><boxGeometry args={[a, 0.06, b]} /><meshLambertMaterial color="#9db585" /></mesh>)}
      <group ref={decor} scale-y={0.25}>
        {([[cx, r.z0, l, 0.15], [r.x0, cz, 0.15, d], [r.x1, cz, 0.15, d], [(r.x0 + 3.8) / 2, r.z1, 3.8 - r.x0, 0.15], [(r.x1 + 5.8) / 2, r.z1, r.x1 - 5.8, 0.15]] as const).map(([x, z, a, b], i) => <mesh key={i} position={[x, 0.65, z]} material={mur} castShadow receiveShadow onClick={stop}><boxGeometry args={[a, 1.55, b]} /></mesh>)}
      </group>
      <group ref={loin} visible={false}>
        {palmiers(PALMIERS)}
        <mesh position={[5, -0.29, 4]} rotation-x={-Math.PI / 2} onClick={stop}><circleGeometry args={[88, 40]} /><meshLambertMaterial color="#c4a07c" /></mesh>
        <mesh position={[5, -0.27, 17.5]} rotation-x={-Math.PI / 2}><planeGeometry args={[170, 6]} /><meshLambertMaterial color="#a88868" /></mesh>
      </group>
    </>
  );
}
const CIEL = {
  vertexShader: "varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: "varying vec3 vP; uniform vec3 uHaut, uBas; uniform float uVoile; void main() { float h = clamp(normalize(vP).y * 1.6 + .04, 0., 1.); gl_FragColor = vec4(mix(uBas, uHaut, pow(h, .6)), uVoile);\n#include <colorspace_fragment>\n}",
};
const JOUR = { fond: new THREE.Color("#e6ebee"), haut: new THREE.Color("#6fa3c9"), bas: new THREE.Color("#e9e6d8"), soleil: new THREE.Color("#fff1da"), ciel: new THREE.Color("#eef4f8"), terre: new THREE.Color("#e8dfd2"), fs: 2.3, fc: 2.75 };
const NUIT = { fond: new THREE.Color("#131c33"), haut: new THREE.Color("#0b1226"), bas: new THREE.Color("#2a3a5c"), soleil: new THREE.Color("#8ea6d6"), ciel: new THREE.Color("#5a70a4"), terre: new THREE.Color("#3a4468"), fs: 0.5, fc: 0.95 };

// Moteur : caméra, animations, qualité --------------------------------------------------------------------------------------
const lisse = (t: number) => t * t * (3 - 2 * t), tour = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
function Scene(props: Props) {
  const { etat, actions, pilote, sobre } = props, { gl, scene, camera, size, setDpr, invalidate } = useThree();
  const lum = useMemo(() => creerLumieres(), []), ombre = useMemo(() => carteOmbre(), []);
  const haut = useRef<THREE.Group>(null), toit = useRef<THREE.Group>(null), loin = useRef<THREE.Group>(null), decor = useRef<THREE.Group>(null), portes = useRef<Record<string, THREE.Group | null>>({}), suspendus = useRef<THREE.Group>(null), tranche = useRef<THREE.Object3D | null | undefined>(undefined);
  const soleil = useRef<THREE.DirectionalLight>(null), hemi = useRef<THREE.HemisphereLight>(null), ciel = useRef<THREE.Mesh>(null);
  const [niveau, setNiveau] = useState(() => { const n = navigator as Navigator & { deviceMemory?: number }; return matchMedia("(pointer: coarse)").matches || (n.deviceMemory ?? 8) <= 4 || (n.hardwareConcurrency ?? 8) <= 4 ? 1 : 2; });
  const v = useRef({ montage: etat.mode === "marche" ? 1 : 0, nuit: etat.nuit ? 1 : 0, ouvert: Object.fromEntries(NOMS.map((k) => [k, 0])) as Record<string, number>, lampes: {} as Record<string, number>, temps: 0, images: 0, actif: false, piece: undefined as P.CodePiece | null | undefined, ombreA: -1, lent: 0, porte: null as P.CodePorte | null });
  const uCiel = useMemo(() => ({ uHaut: { value: JOUR.haut.clone() }, uBas: { value: JOUR.bas.clone() }, uVoile: { value: 0 } }), []);
  const t = useMemo(() => ({ pos: new THREE.Vector3(), quat: new THREE.Quaternion(), e: new THREE.Euler(0, 0, 0, "YXZ"), m: new THREE.Matrix4(), cible: new THREE.Vector3(), c: new THREE.Color(), haut: new THREE.Vector3(0, 1, 0) }), []);

  useEffect(() => {
    const p = pilote.current; p.reveiller = invalidate;
    p.decoller = (duree) => { const c = camera as THREE.PerspectiveCamera; p.vol = sobre ? null : { pos: c.position.clone(), quat: c.quaternion.clone(), fov: c.fov, t: 0, duree }; invalidate(); };
    const perdu = (e: Event) => { e.preventDefault(); actions.perdu(); }; gl.domElement.addEventListener("webglcontextlost", perdu);
    return () => { gl.domElement.removeEventListener("webglcontextlost", perdu); curseur(""); };
  }, [pilote, invalidate, camera, gl, actions, sobre]);
  useEffect(() => { setDpr(niveau === 2 ? Math.min(devicePixelRatio, 2) : niveau === 1 ? Math.min(devicePixelRatio, 1.5) : 0.8); gl.shadowMap.enabled = niveau > 0; gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true; scene.traverse((o) => { if (o instanceof THREE.Mesh) for (const m of [o.material].flat()) (m as THREE.Material).needsUpdate = true; }); invalidate(); }, [niveau, gl, scene, setDpr, invalidate]);
  useEffect(() => { gl.shadowMap.needsUpdate = true; invalidate(); }, [etat, gl, invalidate]);
  useEffect(() => {
    // Souris, doigts et molette : regarder autour de soi, tourner la maquette, zoomer.
    const el = gl.domElement, doigts = new Map<number, { x: number; y: number }>(); let ecart = 0;
    const zoomer = (f: number) => { const p = pilote.current; if (etatRef.current.mode === "maquette") p.orbite.zoom = THREE.MathUtils.clamp(p.orbite.zoom * f, 0.45, 1.5); if (etatRef.current.mode === "plan") p.planZoom = THREE.MathUtils.clamp(p.planZoom * f, 0.4, 1.3); invalidate(); };
    const bas = (e: PointerEvent) => { doigts.set(e.pointerId, { x: e.clientX, y: e.clientY }); ecart = 0; };
    const bouger = (e: PointerEvent) => {
      const d = doigts.get(e.pointerId), p = pilote.current; if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY; if (p.glisse) return;
      if (doigts.size === 2) { const [a, b] = [...doigts.values()], n = Math.hypot(a.x - b.x, a.y - b.y); if (ecart) zoomer(ecart / n); ecart = n; return; }
      if (etatRef.current.mode === "maquette") { p.orbite.angle -= dx * 0.006; p.orbite.hauteur = THREE.MathUtils.clamp(p.orbite.hauteur + dy * 0.004, 0.35, 1.45); }
      else if (etatRef.current.mode === "marche") { const k = e.pointerType === "touch" ? 0.0052 : 0.0036; p.regard.cap += dx * k; p.regard.tangage = THREE.MathUtils.clamp(p.regard.tangage + dy * k, -1.1, 0.9); p.arrivee = null; }
      invalidate();
    };
    const fin = (e: PointerEvent) => { doigts.delete(e.pointerId); ecart = 0; pilote.current.glisse = false; };
    const molette = (e: WheelEvent) => { if (!el.closest("[data-scene]")?.contains(document.activeElement)) return; e.preventDefault(); if (etatRef.current.mode === "marche") { const p = pilote.current, k = -Math.sign(e.deltaY) * 0.22, n = P.avancer(p.regard.x, p.regard.z, -Math.sin(p.regard.cap) * k, -Math.cos(p.regard.cap) * k, p.obstacles); Object.assign(p.regard, n); p.trajet = []; invalidate(); } else zoomer(e.deltaY > 0 ? 1.08 : 0.926); };
    el.addEventListener("pointerdown", bas); addEventListener("pointermove", bouger); addEventListener("pointerup", fin); addEventListener("pointercancel", fin); el.addEventListener("wheel", molette, { passive: false });
    return () => { el.removeEventListener("pointerdown", bas); removeEventListener("pointermove", bouger); removeEventListener("pointerup", fin); removeEventListener("pointercancel", fin); el.removeEventListener("wheel", molette); };
  }, [gl, pilote, invalidate]);
  const etatRef = useRef(etat); useEffect(() => { etatRef.current = etat; }, [etat]);

  useFrame((_, delta) => {
    const p = pilote.current, s = v.current, cam = camera as THREE.PerspectiveCamera, etait = s.actif; let actif = false;
    const dt = Math.min(delta, 0.06), vers = (a: number, b: number, duree: number) => { if (a === b) return b; actif = true; const pas = sobre ? 1 : dt / duree; return Math.abs(b - a) <= pas ? b : a + Math.sign(b - a) * pas; };
    // 1. Déplacement à pied
    if (etat.mode === "marche") {
      const r = p.regard, k = p.touches; let av = -p.manette.y, co = p.manette.x, to = 0;
      if (k.has("KeyW") || k.has("ArrowUp")) av += 1; if (k.has("KeyS") || k.has("ArrowDown")) av -= 1; if (k.has("KeyA")) co -= 1; if (k.has("KeyD")) co += 1; if (k.has("ArrowLeft") || k.has("KeyQ")) to += 1; if (k.has("ArrowRight") || k.has("KeyE")) to -= 1;
      if (to) { r.cap += to * dt * 1.7; p.arrivee = null; actif = true; }
      if (av || co) {
        p.trajet = []; p.arrivee = null; const n = Math.max(1, Math.hypot(av, co)), l = 1.9 * dt / n, dx = (-Math.sin(r.cap) * av + Math.cos(r.cap) * co) * l, dz = (-Math.cos(r.cap) * av - Math.sin(r.cap) * co) * l;
        Object.assign(r, P.avancer(r.x, r.z, dx, dz, p.obstacles)); actif = true;
      } else if (p.trajet.length && !(p.vol && p.vol.t < 0.85)) {
        actif = true; let reste = sobre ? 1e3 : 2.3 * dt;
        while (reste > 0 && p.trajet.length) { const c = p.trajet[0], d = Math.hypot(c.x - r.x, c.z - r.z); if (d <= reste) { r.x = c.x; r.z = c.z; p.trajet.shift(); reste -= d; } else { r.x += (c.x - r.x) / d * reste; r.z += (c.z - r.z) / d * reste; reste = 0; } }
        const c = p.trajet[0]; if (c && Math.hypot(c.x - r.x, c.z - r.z) > 0.25) { r.cap += tour(Math.atan2(-(c.x - r.x), -(c.z - r.z)) - r.cap) * Math.min(1, dt * 4.5); r.tangage += (-0.04 - r.tangage) * Math.min(1, dt * 3); }
        for (const c of NOMS) if (!etat.portes[c]) { const q = P.RECT_PORTES[c]; if (Math.hypot((q.x0 + q.x1) / 2 - r.x, (q.z0 + q.z1) / 2 - r.z) < 1.5 && p.trajet.length) actions.basculerPorte(c, true); }
      } else if (p.arrivee && !p.trajet.length) {
        const a = p.arrivee, e = tour(a.cap - r.cap), f = (a.tangage ?? 0) - r.tangage, k = sobre ? 1 : Math.min(1, dt * 4); r.cap += e * k; r.tangage += f * k; actif = true; if (Math.abs(e) < 0.01 && Math.abs(f) < 0.01) p.arrivee = null;
      }
      const ici = P.pieceA(r.x, r.z)?.code ?? null; if (ici !== s.piece) { s.piece = ici; actions.dansPiece(ici); }
      const pres = NOMS.find((c) => { const q = P.RECT_PORTES[c]; return Math.hypot((q.x0 + q.x1) / 2 - r.x, (q.z0 + q.z1) / 2 - r.z) < 1.35; }) ?? null; if (pres !== s.porte) { s.porte = pres; actions.presDe(pres); }
      if (p.curseur) p.curseur.setAttribute("transform", `translate(${r.x.toFixed(2)} ${r.z.toFixed(2)}) rotate(${(-r.cap * 180 / Math.PI).toFixed(1)})`);
    } else if (s.piece !== undefined) { s.piece = undefined; actions.dansPiece(null); }
    // 2. Caméra voulue selon le mode
    const aspect = size.width / size.height; let fov = 45, pres = 0.6;
    if (etat.mode === "marche") { const r = p.regard; t.pos.set(r.x, P.YEUX, r.z); t.quat.setFromEuler(t.e.set(r.tangage, r.cap, 0)); fov = Math.min(80, Math.max(60, 2 * Math.atan(Math.tan(0.52) / aspect) * 57.3)); pres = 0.06; }
    else if (etat.mode === "maquette") { const o = p.orbite, d = (aspect < 1 ? Math.min(30, 17.5 / aspect) : 20) * o.zoom; fov = 38; t.cible.set(5, -0.9, 4.9); t.pos.setFromSphericalCoords(d, Math.PI / 2 - o.hauteur, o.angle).add(t.cible); t.quat.setFromRotationMatrix(t.m.lookAt(t.pos, t.cible, t.haut)); }
    else { fov = 14; const k = 2 * Math.tan(7 / 57.3), d = Math.max(10.5 / k, 12 / (k * aspect)) * p.planZoom * 1.15; t.pos.set(5, d, 4); t.quat.setFromEuler(t.e.set(-Math.PI / 2, 0, 0)); }
    if (p.vol) {
      const o = p.vol; o.t = Math.min(1, o.t + dt / o.duree); const k = lisse(o.t); cam.position.lerpVectors(o.pos, t.pos, k); cam.quaternion.slerpQuaternions(o.quat, t.quat, k); fov = o.fov + (fov - o.fov) * k; actif = true; if (o.t >= 1) p.vol = null;
    } else { cam.position.copy(t.pos); cam.quaternion.copy(t.quat); }
    if (Math.abs(cam.fov - fov) > 0.01 || cam.near !== pres) { cam.fov = fov; cam.near = pres; cam.far = 220; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
    // 3. La maison se monte quand on y entre
    s.montage = vers(s.montage, etat.mode === "marche" && !(p.vol && p.vol.t < 0.45) ? 1 : 0, 0.9); const m = lisse(s.montage);
    if (haut.current) { haut.current.scale.y = Math.max(0.0001, m); haut.current.visible = m > 0.001; }
    if (toit.current) { toit.current.visible = m > 0.35; toit.current.position.y = (1 - m) * 2.5; }
    if (suspendus.current) for (const g of suspendus.current.children) for (const x of g.children) if (x.userData.haut) x.visible = m > 0.6;
    if (loin.current) { loin.current.visible = m > 0.05; loin.current.scale.y = Math.max(0.05, m); } if (decor.current) decor.current.scale.y = 0.22 + 0.78 * m;
    for (const [k, d] of Object.entries(VANTAUX)) { s.ouvert[k] = vers(s.ouvert[k], etat.portes[k as P.CodePorte] ? 1 : 0, 0.7); const g = portes.current[k]; if (g) { g.rotation.y = d.ferme + (d.ouvert - d.ferme) * lisse(s.ouvert[k]); g.scale.y = P.COUPE / 2.1 + (1 - P.COUPE / 2.1) * m; } }
    s.ouvert.baie = vers(s.ouvert.baie, etat.portes.baie ? 1 : 0, 0.8); if (portes.current.baie) portes.current.baie.position.z = -0.93 * lisse(s.ouvert.baie);
    // 4. Jour, nuit et lampes
    s.nuit = vers(s.nuit, etat.nuit ? 1 : 0, 0.8); const n = lisse(s.nuit), mel = (a: THREE.Color, b: THREE.Color) => t.c.copy(a).lerp(b, n);
    if (soleil.current && hemi.current) { soleil.current.color.copy(mel(JOUR.soleil, NUIT.soleil)); soleil.current.intensity = (JOUR.fs + (NUIT.fs - JOUR.fs) * n) * (niveau > 0 ? 1 : 0.35); hemi.current.color.copy(mel(JOUR.ciel, NUIT.ciel)); hemi.current.groundColor.copy(mel(JOUR.terre, NUIT.terre)); hemi.current.intensity = JOUR.fc + (NUIT.fc - JOUR.fc) * n; }
    (scene.background as THREE.Color)?.copy(mel(JOUR.fond, NUIT.fond)); uCiel.uHaut.value.copy(mel(JOUR.haut, NUIT.haut)); uCiel.uBas.value.copy(mel(JOUR.bas, NUIT.bas)); uCiel.uVoile.value = m; if (ciel.current) ciel.current.visible = m > 0.01;
    for (const q of P.PIECES) { s.lampes[q.code] = vers(s.lampes[q.code] ?? 0, etat.lumieres[q.code] ? 1 : 0, 0.25); lum[q.code].uForce.value = s.lampes[q.code] * (0.85 + 1.25 * n); }
    if (tranche.current === undefined) tranche.current = scene.getObjectByName("bcoupe") ?? null; if (tranche.current) tranche.current.visible = m < 0.98;
    COMMUN.uToit.value = m; COMMUN.uCoupe.value = etat.compare ? p.coupe * gl.domElement.width : 1e9;
    const ombres = m * 10 + s.ouvert.entree + s.ouvert.baie * 2 + s.ouvert.chambre * 3; if (Math.abs(ombres - s.ombreA) > 0.001) { s.ombreA = ombres; gl.shadowMap.needsUpdate = true; }
    if (etat.mode === "marche") gl.domElement.dataset.appels = String(gl.info.render.calls); gl.domElement.dataset.triangles = String(gl.info.render.triangles);
    // 5. Noms des pièces posés sur la maquette et le plan
    for (const [c, el] of p.etiquettes) { const q = P.piece(c), r = P.interieur(q); t.cible.set((r.x0 + r.x1) / 2, etat.mode === "plan" ? 0 : 1.1, (r.z0 + r.z1) / 2).project(cam); el.style.transform = `translate(-50%, -50%) translate(${((t.cible.x + 1) / 2 * size.width).toFixed(1)}px, ${((1 - t.cible.y) / 2 * size.height).toFixed(1)}px)`; el.style.opacity = p.vol && p.vol.t < 0.8 ? "0" : "1"; }
    // 6. Qualité ajustée à l'appareil : on mesure seulement les images qui s'enchaînent
    if (etait && delta < 1) { s.temps += delta; s.images++; if (s.temps > 1.6 && s.images > 6) { const moyenne = s.temps / s.images; s.temps = 0; s.images = 0; if (moyenne > 0.036) { if (niveau > 0) setNiveau((x) => Math.max(0, x - 1)); else if (moyenne > 0.09 && ++s.lent === 2) actions.lent(); } } }
    s.actif = actif; if (actif) invalidate();
  });
  return (
    <>
      <color attach="background" args={["#e6ebee"]} />
      <hemisphereLight ref={hemi} />
      <directionalLight ref={soleil} position={[-5, 15, 17]} target-position={[5, 0, 4]} castShadow={niveau > 0} shadow-mapSize={niveau === 2 ? [2048, 2048] : [1024, 1024]} shadow-camera-left={-13} shadow-camera-right={13} shadow-camera-top={12} shadow-camera-bottom={-12} shadow-camera-far={45} shadow-normalBias={0.03} shadow-bias={-0.0004} />
      <mesh ref={ciel} visible={false} renderOrder={-2} position={[5, 0, 4]}><sphereGeometry args={[95, 24, 14]} /><shaderMaterial args={[{ ...CIEL, uniforms: uCiel }]} side={THREE.BackSide} transparent depthWrite={false} /></mesh>
      <Maison etat={etat} actions={actions} lum={lum} haut={haut} toit={toit} taille={niveau === 2 ? 1024 : 512} />
      <Portes actions={actions} groupesRef={portes} />
      <Dehors etat={etat} actions={actions} loin={loin} decor={decor} />
      <group ref={suspendus}><Suspense fallback={null}><Meubles etat={etat} actions={actions} pilote={pilote} lum={lum} ombre={ombre} /></Suspense></group>
    </>
  );
}
export default function SceneMaison(props: Props) {
  return (
    <Canvas frameloop="demand" shadows="percentage" gl={{ antialias: true, powerPreference: "high-performance", toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 0.92 }} camera={{ fov: 38, near: 0.6, far: 220, position: [-4, 17, 20] }}
      onPointerMissed={(e) => { if (e.type === "click") props.actions.choisirMeuble(null); }} style={{ touchAction: "none" }} aria-hidden>
      <Scene {...props} />
    </Canvas>
  );
}
