// Remplit la base LOCALE avec des données fictives pour les essais de charge.
// Refuse toute autre base : `node tests/charge/donnees.mjs` après `npx supabase start`.
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const brut = execFileSync("npx", ["supabase", "status", "-o", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
const e = JSON.parse(brut.slice(brut.indexOf("{")));
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(e.API_URL)) throw new Error("Refusé : ce script ne vise que la base locale.");
const secret = `Charge-${randomBytes(9).toString("hex")}1`;
const sql = readFileSync(new URL("./donnees.sql", import.meta.url));
const r = execFileSync("docker", ["exec", "-i", "supabase_db_duc-platform", "psql", "-U", "postgres", "-v", "ON_ERROR_STOP=1", "-v", `secret=${secret}`, "-q"], { input: sql, encoding: "utf8", timeout: 240000 });
if (r.trim()) console.log(r);
writeFileSync(new URL("./.acces.json", import.meta.url), JSON.stringify({ api: e.API_URL, cle: e.PUBLISHABLE_KEY, secret }));
console.log("Données fictives prêtes : 1 000 comptes pour l'essai, 1 000 comptes dormants.");
