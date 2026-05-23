import { Pool, type PoolConfig } from 'pg';

let pool: Pool | null = null;

export function getPool(databaseUrl?: string): Pool {
  if (pool) return pool;
  const config: PoolConfig = {
    connectionString: databaseUrl ?? process.env.DATABASE_URL,
    max: 10,
    idleTimeoutMillis: 30_000,
  };
  pool = new Pool(config);
  return pool;
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
