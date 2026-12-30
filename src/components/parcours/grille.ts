// Sol où l'on peut marcher : une grille de 10 cm par lieu, et le chemin le plus court entre deux points.
export type SolBrut = { x: number; y: number; pas: number; nx: number; ny: number; lignes: string[]; murs: string[] };
export type Point = { x: number; y: number };

export class Sol {
  readonly x0: number; readonly y0: number; readonly pas: number; readonly nx: number; readonly ny: number;
  private plein: Uint8Array; private mur: Uint8Array; private cout: Float32Array; private de: Int32Array; private marge: Float32Array;
  constructor(b: SolBrut) {
    this.x0 = b.x; this.y0 = b.y; this.pas = b.pas; this.nx = b.nx; this.ny = b.ny; const n = b.nx * b.ny;
    const lire = (l: string[]) => { const t = new Uint8Array(n); l.forEach((s, j) => { for (let i = 0; i < s.length; i++) t[j * b.nx + i] = s.charCodeAt(i) === 49 ? 1 : 0; }); return t; };
    this.plein = lire(b.lignes); this.mur = lire(b.murs); this.cout = new Float32Array(n); this.de = new Int32Array(n); this.marge = new Float32Array(n);
    // Une case proche d'un obstacle coûte un peu plus : la personne passe au milieu des portes.
    for (let j = 0; j < b.ny; j++) for (let i = 0; i < b.nx; i++) { let c = 0; for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) if (this.bloque(i + u, j + v)) c++; this.marge[j * b.nx + i] = 1 + c * 0.09; }
  }
  private bloque(i: number, j: number) { return i < 0 || j < 0 || i >= this.nx || j >= this.ny || this.plein[j * this.nx + i] === 1; }
  private case(p: Point) { return [Math.floor((p.x - this.x0) / this.pas), Math.floor((p.y - this.y0) / this.pas)] as const; }
  libre(p: Point) { const [i, j] = this.case(p); return !this.bloque(i, j); }
  /** Vrai s'il y a un mur (ou un meuble haut) à cet endroit : la caméra ne doit pas passer derrière. */
  opaque(p: Point) { const [i, j] = this.case(p); return i >= 0 && j >= 0 && i < this.nx && j < this.ny && this.mur[j * this.nx + i] === 1; }
  /** Point libre le plus proche, ou rien si on est trop loin. */
  proche(p: Point, max = 1.6): Point | null {
    const [a, b] = this.case(p); let m = Infinity, r: Point | null = null; const k = Math.ceil(max / this.pas);
    for (let j = b - k; j <= b + k; j++) for (let i = a - k; i <= a + k; i++) { const d = (i - a) ** 2 + (j - b) ** 2; if (d < m && d <= k * k && !this.bloque(i, j)) { m = d; r = m === 0 ? p : { x: this.x0 + (i + 0.5) * this.pas, y: this.y0 + (j + 0.5) * this.pas }; } }
    return r;
  }
  private droit(a: Point, b: Point) { const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(d / (this.pas * 0.5)); for (let k = 0; k <= n; k++) if (!this.libre({ x: a.x + ((b.x - a.x) * k) / (n || 1), y: a.y + ((b.y - a.y) * k) / (n || 1) })) return false; return true; }
  chemin(depart: Point, arrivee: Point): Point[] | null {
    const a = this.proche(depart), b = this.proche(arrivee); if (!a || !b) return null; if (this.droit(a, b)) return [b];
    const { nx, cout, de } = this; cout.fill(Infinity); const [ai, aj] = this.case(a), [bi, bj] = this.case(b), but = bj * nx + bi, s = aj * nx + ai; cout[s] = 0; de[s] = -1;
    // File de priorité binaire.
    const tas: number[] = [s], cle = new Map<number, number>([[s, 0]]), f = (n: number) => cle.get(n)!;
    const monter = (k: number) => { while (k > 0) { const p = (k - 1) >> 1; if (f(tas[p]) <= f(tas[k])) break; [tas[p], tas[k]] = [tas[k], tas[p]]; k = p; } };
    const sortir = () => { const t = tas[0], d = tas.pop()!; if (tas.length) { tas[0] = d; let k = 0; for (;;) { let m = k; const g = 2 * k + 1; if (g < tas.length && f(tas[g]) < f(tas[m])) m = g; if (g + 1 < tas.length && f(tas[g + 1]) < f(tas[m])) m = g + 1; if (m === k) break; [tas[m], tas[k]] = [tas[k], tas[m]]; k = m; } } return t; };
    const fait = new Uint8Array(cout.length);
    while (tas.length) {
      const c = sortir(); if (fait[c]) continue; fait[c] = 1; if (c === but) break; const i = c % nx, j = (c / nx) | 0;
      for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) {
        if ((!u && !v) || this.bloque(i + u, j + v) || (u && v && (this.bloque(i + u, j) || this.bloque(i, j + v)))) continue;
        const q = (j + v) * nx + i + u, g = cout[c] + (u && v ? 1.4142 : 1) * this.marge[q]; if (g >= cout[q]) continue;
        cout[q] = g; de[q] = c; cle.set(q, g + Math.hypot(i + u - bi, j + v - bj)); tas.push(q); monter(tas.length - 1);
      }
    }
    if (!fait[but]) return null;
    const brut: Point[] = []; for (let c = but; c !== -1; c = de[c]) brut.push({ x: this.x0 + ((c % nx) + 0.5) * this.pas, y: this.y0 + (((c / nx) | 0) + 0.5) * this.pas }); brut.reverse(); brut[brut.length - 1] = b;
    // Lignes droites dès que la voie est libre.
    const r: Point[] = []; let k = 0; while (k < brut.length - 1) { let m = brut.length - 1; while (m > k + 1 && !this.droit(brut[k], brut[m])) m--; r.push(brut[m]); k = m; } return r;
  }
}
