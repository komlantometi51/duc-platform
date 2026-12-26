import { describe, expect, test } from "vitest";
import * as P from "../../src/lib/visite/plan";
const obstacles = [...P.OBSTACLES, ...P.obstaclesMeubles({})];
describe("maison témoin", () => {
  test("les quatre pièces demandées existent, avec des dimensions cohérentes", () => {
    for (const c of ["salon", "chambre", "cuisine", "douche"] as const) expect(P.dimensions(P.piece(c)).surface).toBeGreaterThan(4);
    expect(P.SURFACE_HABITABLE).toBeGreaterThan(55); expect(P.SURFACE_HABITABLE).toBeLessThan(65);
    for (const a of P.PIECES) for (const b of P.PIECES) if (a !== b) expect(a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0, `${a.nom} / ${b.nom}`).toBe(false);
  });
  test("chaque meuble tient dans sa pièce et ne chevauche aucun autre", () => {
    for (const m of P.MEUBLES.filter((x) => !x.sur && !(x.y && x.y > 0.5))) { const p = P.poser(m, m, {}); expect(p, m.id).not.toBeNull(); expect(Math.hypot(p!.x - m.x, p!.z - m.z), `${m.id} dépasse`).toBeLessThan(0.05); }
  });
  test("on peut marcher de l'entrée à chaque pièce, et d'une pièce à l'autre", () => {
    for (const a of [{ vue: P.DEPART, nom: "dehors" }, ...P.PIECES]) for (const b of P.PIECES) if (a.nom !== b.nom) { const c = P.chemin(a.vue, b.vue, obstacles); expect(c.length, `${a.nom} vers ${b.nom}`).toBeGreaterThan(0); const f = c.at(-1)!; expect(Math.hypot(f.x - b.vue.x, f.z - b.vue.z)).toBeLessThan(0.4); }
  });
  test("on ne traverse ni les murs ni une porte fermée", () => {
    let p = { x: 2, z: 7.6 }; for (let i = 0; i < 200; i++) p = P.avancer(p.x, p.z, 0, 0.05, P.OBSTACLES); expect(p.z).toBeLessThan(8);
    p = { x: 4.78, z: 7 }; for (let i = 0; i < 60; i++) p = P.avancer(p.x, p.z, 0, 0.05, P.OBSTACLES); expect(p.z).toBeGreaterThan(9);
    p = { x: 4.78, z: 7 }; for (let i = 0; i < 60; i++) p = P.avancer(p.x, p.z, 0, 0.05, [...P.OBSTACLES, P.RECT_PORTES.entree]); expect(p.z).toBeLessThan(8);
  });
  test("un meuble reste dans la pièce, refuse une place occupée et emporte ce qu'il porte", () => {
    const c = P.meuble("canape"), loin = P.poser(c, { x: 50, z: 50, tour: 3 }, {}); expect(loin && P.emprise(c, loin).x1).toBeLessThanOrEqual(5.74);
    expect(P.poser(c, { x: 1.95, z: 5.9, tour: 3 }, {})).toBeNull();
    const t = P.place(P.meuble("tele"), { meubletele: { x: 2, z: 7.6, tour: 2 } }); expect(t).toMatchObject({ x: 2, z: 7.6, tour: 2 });
  });
  test("les choix s'enregistrent puis se relisent, et un code trafiqué est sans danger", () => {
    const c: P.Choix = { ...P.AMBIANCES[1].fin, places: { canape: { x: 3.2, z: 6.1, tour: 3 } } };
    expect(P.decoder(P.coder(c))).toEqual(c); expect(P.coder(c).length).toBeLessThan(200);
    for (const x of ["", null, "2-a", "1-bbbbbb", "<script>", "1-bbbbbb-cccccc"]) expect(P.decoder(x)).toBeNull();
    expect(P.decoder("1-zzzzzz-zzzzzz-z-inconnu_1_1_1-evier_100_100_1-canape_9999_9999_9")).toEqual({ ...P.decoder("1-bbbbbb-cccccc-b") });
    expect(P.resumer(c).find((l) => l.titre === "Cuisine")?.valeur).toBe("murs latérite, sol granito");
  });
});
