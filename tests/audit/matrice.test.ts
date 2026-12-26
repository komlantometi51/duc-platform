import { test } from "vitest"; import pg from "pg"; import { readFileSync, writeFileSync } from "node:fs";
import preparer from "../e2e/preparer"; import { local } from "../aide";
test("matrice", async () => {
  await preparer();
  const d = JSON.parse(readFileSync("tests/e2e/.donnees.json", "utf8"));
  const c = new pg.Client(local().DB_URL); await c.connect();
  const ids: Record<string, string> = {}; for (const r of ["admin","btp","immo","chef","secretaire","ouvrier","client","locataire","proprio","acheteur","autre"]) ids[r] = (await c.query("select id from public.profils where email=lower($1)", [d[r]])).rows[0].id;
  const tables = (await c.query("select tablename t from pg_tables where schemaname='public' order by 1")).rows.map((x) => x.t);
  const roles = [["anon", null, "anon", "aal1"], ["adminSansCode", ids.admin, "authenticated", "aal1"], ...Object.entries(ids).map(([k, v]) => [k, v, "authenticated", k === "admin" ? "aal2" : "aal1"])] as [string, string | null, string, string][];
  const sortie = ["table | total | " + roles.map((r) => r[0]).join(" ")];
  for (const t of tables) {
    const total = (await c.query(`select count(*)::int n from public.${t}`)).rows[0].n, l: string[] = [];
    for (const [, id, role, aal] of roles) {
      await c.query("begin");
      try { await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: id ?? undefined, role, aal, email: "x@x", amr: aal === "aal2" ? [{ method: "totp", timestamp: Math.floor(Date.now()/1000) }] : [] })]); await c.query(`set local role ${role}`); const r = await c.query(`select count(*)::int n from public.${t}`); l.push(String(r.rows[0].n)); }
      catch (e) { const x = e as { code: string }; l.push(x.code === "42501" ? "-" : `!${x.code}`); }
      finally { await c.query("rollback"); }
    }
    sortie.push(`${t} | ${total} | ${l.join(" ")}`);
  }
  writeFileSync("test-results/matrice.txt", sortie.join("\n")); await c.end();
}, 170000);
