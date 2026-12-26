import sharp from "sharp";
/** Petit modèle GLB valable : une pièce de 6 m sur 6 m, fabriquée ici pour ne dépendre d'aucun fichier. */
export function glb(changer: (j: Record<string, unknown>) => void = () => {}) {
  const s = 3, h = 2.6, pos: number[] = [], face = (...p: number[][]) => pos.push(...[p[0], p[1], p[2], p[0], p[2], p[3]].flat());
  face([-s, 0, -s], [-s, 0, s], [s, 0, s], [s, 0, -s]);
  for (const [a, b] of [[[-s, -s], [s, -s]], [[s, -s], [s, s]], [[s, s], [-s, s]], [[-s, s], [-s, -s]]]) face([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], h, b[1]], [a[0], h, a[1]]);
  const bin = Buffer.from(new Float32Array(pos).buffer), j: Record<string, unknown> = { asset: { version: "2.0" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }], meshes: [{ primitives: [{ attributes: { POSITION: 0 }, material: 0 }] }], materials: [{ doubleSided: true, pbrMetallicRoughness: { baseColorFactor: [0.84, 0.7, 0.42, 1] } }], accessors: [{ bufferView: 0, componentType: 5126, count: pos.length / 3, type: "VEC3", min: [-s, 0, -s], max: [s, h, s] }], bufferViews: [{ buffer: 0, byteLength: bin.length }], buffers: [{ byteLength: bin.length }] };
  changer(j);
  let t = JSON.stringify(j); while (Buffer.byteLength(t) % 4) t += " ";
  const json = Buffer.from(t), tete = Buffer.alloc(20), suite = Buffer.alloc(8);
  tete.writeUInt32LE(0x46546c67, 0); tete.writeUInt32LE(2, 4); tete.writeUInt32LE(28 + json.length + bin.length, 8); tete.writeUInt32LE(json.length, 12); tete.writeUInt32LE(0x4e4f534a, 16);
  suite.writeUInt32LE(bin.length, 0); suite.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([tete, json, suite, bin]);
}
export const photo = (l: number, h: number) => sharp({ create: { width: l, height: h, channels: 3, background: "#9fb0bb" } }).jpeg().toBuffer();
