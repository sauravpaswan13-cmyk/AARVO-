import test from 'node:test';
import assert from 'node:assert/strict';
import { databasePoolOptions } from '../src/runtime-config.js';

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

test('database pool clamps invalid or excessive values to safe bounds', () => {
  const options = databasePoolOptions({
    PG_POOL_MAX: '999',
    PG_POOL_MIN: '-4',
    PG_IDLE_TIMEOUT_MS: '0',
    PG_CONNECTION_TIMEOUT_MS: 'n/a',
    PG_POOL_MAX_USES: '1'
  });
  assert.equal(options.max, 20);
  assert.equal(options.min, 0);
  assert.equal(options.idleTimeoutMillis, 1000);
  assert.equal(options.connectionTimeoutMillis, 5000);
  assert.equal(options.maxUses, 100);
});
