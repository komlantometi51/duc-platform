// Mesure chaque page seule : temps médian, poids, requêtes et temps passé dans la base. `node tests/charge/pages.mjs`
import pg from "pg";
import { PAGES, PUBLIQUES, SITE, connecter } from "./session.mjs";
const db = new pg.Client("postgresql://postgres:postgres@127.0.0.1:54322/postgres"); await db.connect();
const N = 7, resultats = [];
async function mesurer(qui, chemin, cookie) {
  const temps = []; let poids = 0, etat = 0, cache = "";
  const lire = async () => { const t = performance.now(), r = await fetch(SITE + chemin, { headers: cookie ? { cookie } : {}, redirect: "manual" }), b = await r.arrayBuffer(); poids = b.byteLength; etat = r.status; cache = r.headers.get("x-nextjs-cache") ?? ""; return performance.now() - t; };
  await lire(); await db.query("select pg_stat_statements_reset()");
  for (let i = 0; i < N; i++) temps.push(await lire());
  const { rows: [x] } = await db.query("select coalesce(sum(calls) filter (where query like 'WITH pgrst%'), 0)::int appels, coalesce(sum(total_exec_time), 0) total from pg_stat_statements where query not like '%pg_stat%'");
  temps.sort((a, b) => a - b);
  resultats.push({ qui, chemin, etat, "ms": Math.round(temps[N >> 1]), "Ko": Math.round(poids / 1024), "requêtes": +(x.appels / N).toFixed(1), "ms base": +(x.total / N).toFixed(1), cache });
}
for (const p of PUBLIQUES) await mesurer("visiteur", p);
for (const [qui, pages] of Object.entries(PAGES)) { const { cookie } = await connecter(`${qui}@charge.test`); for (const p of pages) await mesurer(qui, p, cookie); }
await db.end(); console.table(resultats);
