import { readFile, mkdir } from "node:fs/promises";
import path from "node:path";

export type Row = Record<string, any>;

export interface Db {
  query<T extends object = Row>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
  exec(sql: string): Promise<void>;
}

const globalForDb = globalThis as unknown as { __outreachpilotDb?: Promise<Db> };

/**
 * Postgres when DATABASE_URL is set, otherwise embedded PGlite (real Postgres in
 * WASM) so `npm run dev` works with no database server and no setup step.
 */
export function getDb(): Promise<Db> {
  if (!globalForDb.__outreachpilotDb) {
    globalForDb.__outreachpilotDb = createDb().catch((e) => {
      // Do not cache a rejected promise: the next request should retry.
      globalForDb.__outreachpilotDb = undefined;
      throw e;
    });
  }
  return globalForDb.__outreachpilotDb;
}

async function createDb(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { Pool } = await import("pg");
    const pool = new Pool({ connectionString: url, max: 5 });
    const db: Db = {
      query: (sql, params = []) => pool.query(sql, params as any[]) as any,
      exec: async (sql) => {
        await pool.query(sql);
      },
    };
    await ensureSchema(db);
    return db;
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const dir = path.join(process.cwd(), ".data", "pglite");
  await mkdir(dir, { recursive: true });
  const client = new PGlite(dir);
  await client.waitReady;
  const db: Db = {
    query: async (sql, params = []) =>
      (await client.query(sql, params as any[])) as unknown as { rows: any[] },
    exec: async (sql) => {
      await client.exec(sql);
    },
  };
  await ensureSchema(db);
  return db;
}

async function ensureSchema(db: Db) {
  const table = await db.query<{ t: string | null }>(
    "SELECT to_regclass('public.leads') AS t",
  );
  if (!table.rows[0]?.t) {
    await db.exec(await readFile(path.join(process.cwd(), "db", "schema.sql"), "utf8"));
  }
  const count = await db.query<{ n: number | string }>("SELECT count(*)::int AS n FROM leads");
  if (Number(count.rows[0]?.n ?? 0) === 0) {
    await db.exec(await readFile(path.join(process.cwd(), "db", "seed.sql"), "utf8"));
  }
}

export async function q<T extends object = Row>(
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  const db = await getDb();
  const res = await db.query<T>(sql, params);
  return res.rows;
}

export async function one<T extends object = Row>(
  sql: string,
  params: unknown[] = [],
): Promise<T | null> {
  const rows = await q<T>(sql, params);
  return rows[0] ?? null;
}
