// Aplica as migrações em falta, por ordem. Uso: npm run db:migrate
import fs from "node:fs";
import pg from "pg";
import { dbConfig } from "../src/lib/db-config.ts";

const dir = new URL("./migrations/", import.meta.url);
const files = fs.readdirSync(dir).filter((f) => /^\d{4}_\w+\.sql$/.test(f)).sort();
// Uma migração grande demora mais do que uma consulta normal da app.
const client = new pg.Client({ ...dbConfig(), query_timeout: 120_000, statement_timeout: 120_000 });

try {
  await client.connect();
  // Tudo ou nada. O bloqueio impede duas migrações ao mesmo tempo.
  await client.query("begin");
  await client.query("select pg_advisory_xact_lock(727201)");
  await client.query("create schema if not exists nuvi_meta");
  await client.query("revoke all on schema nuvi_meta from public");
  await client.query(
    "create table if not exists nuvi_meta.migrations (name text primary key, applied_at timestamptz not null default now())"
  );
  await client.query("alter table nuvi_meta.migrations enable row level security");
  const done = new Set((await client.query("select name from nuvi_meta.migrations")).rows.map((r) => r.name));
  const pending = files.filter((f) => !done.has(f));
  for (const name of pending) {
    await client.query(fs.readFileSync(new URL(name, dir), "utf8"));
    await client.query("insert into nuvi_meta.migrations (name) values ($1)", [name]);
  }
  await client.query("commit");
  console.log(pending.length ? `Aplicadas: ${pending.join(", ")}` : "Nada por aplicar.");
} catch (error) {
  await client.query("rollback").catch(() => {});
  console.error("Migração cancelada, nada mudou:", error.code ?? "", error.message);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
