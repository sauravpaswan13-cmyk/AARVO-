import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { databasePoolOptions } from '../src/runtime-config.js';

const server = fs.readFileSync(new URL('../src/server.js', import.meta.url), 'utf8');

test('database pool uses conservative bounded production defaults', () => {
  assert.deepEqual(databasePoolOptions({}), {
    max: 5,
    min: 0,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
    maxUses: 7500,
    allowExitOnIdle: false,
    keepAlive: true
  });
});

test('database pool accepts safe operator overrides', () => {
  const options = databasePoolOptions({
    PG_POOL_MAX: '8',
    PG_POOL_MIN: '2',
    PG_IDLE_TIMEOUT_MS: '45000',
    PG_CONNECTION_TIMEOUT_MS: '7000',
    PG_POOL_MAX_USES: '9000',
    DATABASE_SSL: 'true'
  });
  assert.equal(options.max, 8);
  assert.equal(options.min, 2);
  assert.equal(options.idleTimeoutMillis, 45000);
  assert.equal(options.connectionTimeoutMillis, 7000);
  assert.equal(options.maxUses, 9000);
  assert.deepEqual(options.ssl, { rejectUnauthorized: false });
});

test('database pool clamps invalid values and keeps min no greater than max', () => {
  const options = databasePoolOptions({
    PG_POOL_MAX: '2',
    PG_POOL_MIN: '10',
    PG_IDLE_TIMEOUT_MS: '0',
    PG_CONNECTION_TIMEOUT_MS: 'n/a',
    PG_POOL_MAX_USES: '1'
  });
  assert.equal(options.max, 2);
  assert.equal(options.min, 2);
  assert.equal(options.idleTimeoutMillis, 1000);
  assert.equal(options.connectionTimeoutMillis, 5000);
  assert.equal(options.maxUses, 100);
});

test('readiness endpoints query the database and return degraded status on dependency failure', () => {
  assert.match(server, /await pool\.query\('SELECT 1'\)/);
  assert.match(server, /return reply\.code\(ready \? 200 : 503\)/);
  assert.match(server, /app\.get\('\/health', healthHandler\)/);
  assert.match(server, /app\.get\('\/healthz', healthHandler\)/);
  assert.match(server, /paymentsConfigured: Boolean\(razorpay\)/);
  assert.match(server, /razorpayWebhookConfigured: Boolean\(RAZORPAY_WEBHOOK_SECRET\)/);
});
