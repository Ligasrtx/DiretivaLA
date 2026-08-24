// Roda supabase/schema.sql direto no banco via conexão Postgres.
// Uso local só: node scripts/migrate.js
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { Client } from 'pg';

const sql = readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8');

const client = new Client({
  host: process.env.PGHOST,
  port: Number(process.env.PGPORT || 5432),
  database: process.env.PGDATABASE,
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,
  ssl: { rejectUnauthorized: false },
});

try {
  await client.connect();
  await client.query(sql);
  console.log('schema.sql aplicado com sucesso.');
} catch (err) {
  console.error('Falha ao aplicar schema.sql:', err.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
