import "server-only";
import { Pool, type QueryResult, type QueryResultRow } from "pg";
import { dbConfig } from "./db-config";

// Um conjunto de ligações por processo, também quando o `next dev` recarrega os módulos.
const root = globalThis as typeof globalThis & { __nuviPool?: Pool };

function pool(): Pool {
  if (!root.__nuviPool) {
    const p = new Pool({ ...dbConfig(), max: 5, idleTimeoutMillis: 10_000 });
    // Uma ligação parada que caia não pode derrubar o servidor: o Pool abre outra.
    p.on("error", (error) => console.error("[Nuvi] Ligação à base de dados perdida:", error.message));
    root.__nuviPool = p;
  }
  return root.__nuviPool;
}

/** Uma instrução SQL. Os valores vão sempre em `values`, nunca dentro do texto. */
export const query = <T extends QueryResultRow>(text: string, values: unknown[] = []): Promise<QueryResult<T>> =>
  pool().query<T>(text, values);

/** Várias instruções numa transação: ou ficam todas, ou nenhuma. */
export async function transaction<T>(work: (q: typeof query) => Promise<T>): Promise<T> {
  const client = await pool().connect();
  try {
    await client.query("begin");
    const result = await work(<R extends QueryResultRow>(text: string, values: unknown[] = []) => client.query<R>(text, values));
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
