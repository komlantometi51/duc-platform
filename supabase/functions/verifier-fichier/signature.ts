const commence = (o: Uint8Array, s: number[], decalage = 0) => s.every((v, i) => o[i + decalage] === v);

function contient(octets: Uint8Array, texte: string): boolean {
  const motif = new TextEncoder().encode(texte);
  boucle: for (let i = 0; i <= octets.length - motif.length; i++) {
    for (let j = 0; j < motif.length; j++) if (octets[i + j] !== motif[j]) continue boucle;
    return true;
  }
  return false;
}

/** Vrai si les premiers octets du fichier correspondent au type annoncé. */
export function correspond(o: Uint8Array, mime: string): boolean {
  switch (mime) {
    case "application/pdf": return commence(o, [0x25, 0x50, 0x44, 0x46, 0x2d]);
    case "image/jpeg": return commence(o, [0xff, 0xd8, 0xff]);
    case "image/png": return commence(o, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "image/webp": return commence(o, [0x52, 0x49, 0x46, 0x46]) && commence(o, [0x57, 0x45, 0x42, 0x50], 8);
    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
      return commence(o, [0x50, 0x4b, 0x03, 0x04]) && contient(o, "word/") && !contient(o, "vbaProject.bin");
    case "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
      return commence(o, [0x50, 0x4b, 0x03, 0x04]) && contient(o, "xl/") && !contient(o, "vbaProject.bin");
    default: return false;
  }
}
