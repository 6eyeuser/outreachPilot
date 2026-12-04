import { readFile } from "node:fs/promises";
import path from "node:path";
import { Pool } from "pg";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. The app already auto-creates an embedded PGlite database in .data/pglite.");
  console.error("Set DATABASE_URL to point at your own Postgres, then re-run `npm run db:setup`.");
  process.exit(1);
}

const pool = new Pool({ connectionString: url });

try {
  const schema = await readFile(path.join(process.cwd(), "db", "schema.sql"), "utf8");
  await pool.query(schema);
  console.log("✓ schema applied");

  const seed = await readFile(path.join(process.cwd(), "db", "seed.sql"), "utf8");
  await pool.query(seed);
  console.log("✓ seed applied (sample data only: .example.com domains)");

  const { rows } = await pool.query("SELECT count(*)::int AS n FROM leads");
  console.log(`✓ ${rows[0].n} leads in the database`);
} catch (e) {
  console.error("Database setup failed:", e);
  process.exitCode = 1;
} finally {
  await pool.end();
}
