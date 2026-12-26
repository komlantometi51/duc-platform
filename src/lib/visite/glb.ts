/** Contrôle d'un modèle 3D avant l'envoi. Renvoie le problème en français, ou rien si le site peut l'afficher. */
export const MAX_GLB = 25 * 1024 * 1024;
const COMPRESSIONS: Record<string, string> = { KHR_draco_mesh_compression: "Draco", EXT_meshopt_compression: "Meshopt", KHR_meshopt_compression: "Meshopt", KHR_texture_basisu: "Basis (KTX2)" };
export function refusGlb(octets: ArrayBuffer): string | null {
  if (octets.byteLength > MAX_GLB) return "Le modèle dépasse 25 Mo. Demandez une version allégée à la personne qui l'a créé.";
  const v = new DataView(octets);
  if (octets.byteLength < 20 || v.getUint32(0, true) !== 0x46546c67) return "Ce fichier n'est pas un modèle 3D au format GLB.";
  if (v.getUint32(4, true) !== 2 || v.getUint32(8, true) !== octets.byteLength || v.getUint32(16, true) !== 0x4e4f534a || 20 + v.getUint32(12, true) > octets.byteLength) return "Ce modèle 3D est abîmé ou trop ancien. Exportez-le à nouveau en GLB (glTF 2.0).";
  let j: { extensionsRequired?: string[]; meshes?: unknown[]; images?: { uri?: string }[]; buffers?: { uri?: string }[] };
  try { j = JSON.parse(new TextDecoder().decode(new Uint8Array(octets, 20, v.getUint32(12, true)))); } catch { return "Ce modèle 3D est abîmé. Exportez-le à nouveau."; }
  const c = (j.extensionsRequired ?? []).map((x) => COMPRESSIONS[x]).find(Boolean);
  if (c) return `Ce modèle utilise la compression ${c}, que le site ne lit pas. Exportez-le à nouveau sans compression.`;
  if (!j.meshes?.length) return "Ce modèle ne contient aucun objet à afficher.";
  // Un fichier voisin ou une adresse extérieure ne suivrait pas le modèle.
  if ([...(j.images ?? []), ...(j.buffers ?? [])].some((x) => x.uri && !x.uri.startsWith("data:"))) return "Les images de ce modèle sont dans des fichiers séparés. Exportez tout dans un seul fichier GLB.";
  return null;
}
export type SceneVisite = { chemin: string; titre: string };
