import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { attente, insister } from "@/lib/direct";
import { PAR_PAGE, bornes, decouper, numero, trancher } from "@/lib/pages";
import { PROTEGEES, SOURCE_PUBLIQUE } from "@/lib/protection";
import { politique } from "@/lib/securite";

describe("pages publiques et pages protégées", () => {
  it("la liste de proxy.ts est la même que celle de protection.ts", () => {
    const m = /source: "\/\(([^)]+)\)\/:suite\*"/.exec(readFileSync("src/proxy.ts", "utf8"));
    expect(m?.[1].split("|").sort()).toEqual([...PROTEGEES].sort());
  });
  it("aucune page protégée ne reçoit la politique des pages publiques", () => {
    const publique = new RegExp(`^${SOURCE_PUBLIQUE}$`);
    for (const p of PROTEGEES) { expect(publique.test(`/${p}`), p).toBe(false); expect(publique.test(`/${p}/x`), p).toBe(false); }
    for (const p of ["/", "/immobilier", "/immobilier/abc", "/contact", "/tour"]) expect(publique.test(p), p).toBe(true);
  });
  it("les pages protégées exigent un nonce, les publiques refusent les attributs exécutables", () => {
    expect(politique("abc")).toMatch(/script-src 'self' 'nonce-abc' 'strict-dynamic'/);
    expect(politique("abc")).not.toMatch(/script-src [^;]*unsafe-inline/);
    expect(politique()).toContain("script-src-attr 'none'");
  });
});
describe("longues listes", () => {
  it("lit un numéro de page sans se laisser tromper", () => {
    expect([undefined, "abc", "-3", "0", "2", "2.9", ["4"], "999999999"].map(numero)).toEqual([1, 1, 1, 1, 2, 2, 4, 5000]);
  });
  it("demande une ligne de plus pour savoir s'il reste une page", () => {
    expect(bornes(1)).toEqual([0, PAR_PAGE]); expect(bornes(3, 10)).toEqual([20, 30]);
    const l = Array.from({ length: 11 }, (_, i) => i);
    expect(decouper(l, 10)).toEqual({ l: l.slice(0, 10), suite: true });
    expect(decouper(l.slice(0, 10), 10).suite).toBe(false);
    expect(trancher(l, 2, 10)).toEqual({ l: [10], suite: false });
  });
});
describe("connexions faibles", () => {
  it("attend de plus en plus longtemps, trente secondes au plus, et pas tous en même temps", () => {
    expect([0, 1, 2, 3].map((n) => attente(n, 1))).toEqual([1000, 2000, 4000, 8000]);
    expect(attente(20, 1)).toBe(30000); expect(attente(3, 0)).toBe(4000);
  });
  it("renvoie quand le réseau a lâché, jamais quand la base a refusé", async () => {
    vi.useFakeTimers();
    const coupe = { status: 0, error: { message: "Failed to fetch" } }, bon = { status: 201, error: null }, refus = { status: 403, error: { code: "42501", message: "non" } };
    const a = vi.fn().mockResolvedValueOnce(coupe).mockResolvedValueOnce(coupe).mockResolvedValue(bon), pa = insister(a);
    await vi.runAllTimersAsync(); expect((await pa).status).toBe(201); expect(a).toHaveBeenCalledTimes(3);
    const b = vi.fn().mockResolvedValue(refus), pb = insister(b);
    await vi.runAllTimersAsync(); expect((await pb).status).toBe(403); expect(b).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});
