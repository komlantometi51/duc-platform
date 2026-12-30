// Fichiers 3D du site, préparés par rendus/cuire.py et rendus/bonhomme.py : un en-tête JSON, puis des nombres serrés, le tout compressé.
import * as THREE from "three";

async function ouvrir(url: string, signal: AbortSignal) {
  const r = await fetch(url, { signal });
  if (!r.ok) throw new Error(`${url} : ${r.status}`);
  let b = await r.arrayBuffer();
  const o = new Uint8Array(b, 0, 2);
  if (o[0] === 0x1f && o[1] === 0x8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  const n = new DataView(b).getUint32(0, true);
  return { entete: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), b, debut: 4 + n };
}

type Partie = { nom: string; n: number; i: number; o: number; t: "u2" | "u4"; min: number[]; ech: number[] };
export type Forme = { nom: string; geo: THREE.BufferGeometry; min: THREE.Vector3; ech: THREE.Vector3 };

export async function lireFormes(url: string, signal: AbortSignal): Promise<Forme[]> {
  const { entete, b, debut } = await ouvrir(url, signal);
  return (entete as Partie[]).map((p) => {
    const d = new DataView(b, debut + p.o), pos = new Uint16Array(p.n * 3), uv = new Uint16Array(p.n * 2), eclat = new Uint8Array(p.n * 2), nor = new Int8Array(p.n * 3);
    for (let k = 0, o = 0; k < p.n; k++, o += 16) {
      for (let a = 0; a < 3; a++) { pos[k * 3 + a] = d.getUint16(o + a * 2, true); nor[k * 3 + a] = d.getInt8(o + 12 + a); }
      eclat[k * 2] = d.getUint8(o + 6); eclat[k * 2 + 1] = d.getUint8(o + 7);
      uv[k * 2] = d.getUint16(o + 8, true); uv[k * 2 + 1] = d.getUint16(o + 10, true);
    }
    const io = debut + p.o + p.n * 16, index = p.t === "u2" ? new Uint16Array(b.slice(io, io + p.i * 2)) : new Uint32Array(b.slice(io, io + p.i * 4));
    const geo = new THREE.BufferGeometry(); geo.setIndex(new THREE.BufferAttribute(index, 1));
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3, true)); geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3, true));
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2, true)); geo.setAttribute("eclat", new THREE.BufferAttribute(eclat, 2, true));
    return { nom: p.nom, geo, min: new THREE.Vector3(...p.min), ech: new THREE.Vector3(...p.ech) };
  });
}

export type Os = { nom: string; parent: number; p: number[] };
export async function lireHomme(url: string, signal: AbortSignal): Promise<{ geo: THREE.BufferGeometry; os: Os[] }> {
  const { entete: e, b, debut } = await ouvrir(url, signal), n = e.n as number, d = new DataView(b, debut);
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 3), coul = new Float32Array(n * 3), si = new Uint8Array(n * 4), sw = new Float32Array(n * 4), c = new THREE.Color();
  for (let k = 0, o = 0; k < n; k++, o += 16) {
    for (let a = 0; a < 3; a++) { pos[k * 3 + a] = e.min[a] + (d.getUint16(o + a * 2, true) / 65535) * e.ech[a]; nor[k * 3 + a] = d.getInt8(o + 8 + a); }
    si[k * 4] = d.getUint8(o + 6); si[k * 4 + 1] = d.getUint8(o + 7); sw[k * 4] = d.getUint8(o + 11) / 255; sw[k * 4 + 1] = 1 - sw[k * 4];
    c.setRGB(d.getUint8(o + 12) / 255, d.getUint8(o + 13) / 255, d.getUint8(o + 14) / 255, THREE.SRGBColorSpace).toArray(coul, k * 3);
  }
  const io = debut + n * 16, geo = new THREE.BufferGeometry(); geo.setIndex(new THREE.BufferAttribute(new Uint16Array(b.slice(io, io + e.i * 2)), 1));
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3, true)); geo.setAttribute("color", new THREE.BufferAttribute(coul, 3));
  geo.setAttribute("skinIndex", new THREE.BufferAttribute(si, 4)); geo.setAttribute("skinWeight", new THREE.BufferAttribute(sw, 4));
  return { geo, os: e.os as Os[] };
}

export function lireImage(url: string, signal: AbortSignal, reglages: Partial<Pick<THREE.Texture, "anisotropy" | "generateMipmaps" | "wrapS">> = {}): Promise<THREE.Texture> {
  return fetch(url, { signal }).then(async (r) => {
    if (!r.ok) throw new Error(`${url} : ${r.status}`);
    const im = await createImageBitmap(await r.blob(), { imageOrientation: "flipY" }), t = new THREE.Texture(im);
    t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.minFilter = reglages.generateMipmaps === false ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter; Object.assign(t, reglages); t.needsUpdate = true; return t;
  });
}
