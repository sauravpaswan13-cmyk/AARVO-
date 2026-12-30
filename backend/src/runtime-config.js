const boundedInteger = (value, fallback, min, max) => {
  const parsed = Number.parseInt(String(value ?? ''), 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
};

/**
 * Conservative PostgreSQL pool defaults for a small single-instance service.
 * Keep these configurable so Render/Neon can be tuned without a code change.
 */
export function databasePoolOptions(env = process.env) {
  const max = boundedInteger(env.PG_POOL_MAX, 5, 1, 20);
  return {
    max,
    min: boundedInteger(env.PG_POOL_MIN, 0, 0, max),
    idleTimeoutMillis: boundedInteger(env.PG_IDLE_TIMEOUT_MS, 30000, 1000, 300000),
    connectionTimeoutMillis: boundedInteger(env.PG_CONNECTION_TIMEOUT_MS, 5000, 1000, 60000),
    maxUses: boundedInteger(env.PG_POOL_MAX_USES, 7500, 100, 1000000),
    allowExitOnIdle: false,
    keepAlive: true,
    ...(String(env.DATABASE_SSL || '').toLowerCase() === 'true'
      ? { ssl: { rejectUnauthorized: false } }
      : {})
  };
}
