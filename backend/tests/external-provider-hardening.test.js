import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const server = fs.readFileSync(new URL('../src/server.js', import.meta.url), 'utf8');
const delivery = fs.readFileSync(new URL('../src/third-party-delivery.js', import.meta.url), 'utf8');
const packageJson = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

test('Razorpay order creation is outside the order database transaction', () => {
  const route = server.slice(server.indexOf("app.post('/v1/orders'"), server.indexOf('const orderQuery='));
  const providerCall = route.indexOf('razorpay.orders.create');
  const transactionStart = route.indexOf("await client.query('BEGIN')");
  const transactionEnd = route.indexOf("await client.query('COMMIT')", transactionStart);
  assert.ok(providerCall >= 0);
  assert.ok(transactionStart > providerCall);
  assert.ok(transactionEnd > transactionStart);
  assert.ok(route.indexOf('CART_CHANGED_RETRY_CHECKOUT') > transactionStart);
});

test('Razorpay payment verification fetch is outside the SQL transaction', () => {
  const route = server.slice(server.indexOf("app.post('/v1/payments/verify'"), server.indexOf("app.post('/v1/orders/:id/cancel'"));
  const providerFetch = route.indexOf('razorpay.payments.fetch');
  const transactionStart = route.indexOf("await client.query('BEGIN')");
  assert.ok(providerFetch >= 0);
  assert.ok(transactionStart > providerFetch);
  assert.match(route, /FOR UPDATE/);
});

test('distributed rate limiting uses Redis when REDIS_URL is configured', () => {
  assert.equal(packageJson.dependencies.ioredis, '^5.4.2');
  assert.match(server, /process\.env\.REDIS_URL/);
  assert.match(server, /new Redis\(process\.env\.REDIS_URL/);
  assert.match(server, /redis: rateLimitRedis/);
  assert.match(server, /REDIS_RATE_LIMIT_STORE_UNAVAILABLE/);
  assert.match(server, /rateLimitStore:/);
  assert.match(server, /rateLimitRedis\?\.status === 'ready'/);
});

test('Shiprocket creates a database reservation before calling the provider', () => {
  const reserve = delivery.indexOf("status='CREATING'");
  const providerCreate = delivery.indexOf('providerRequest(shiprocketPath.create,payload)');
  assert.ok(reserve >= 0);
  assert.ok(providerCreate > reserve);
  assert.match(delivery, /ON CONFLICT\(order_id,seller_id\) WHERE seller_id IS NOT NULL DO NOTHING/);
  assert.match(delivery, /SHIPMENT_CREATION_IN_PROGRESS/);
  assert.match(delivery, /WHERE id=\$7 AND status='CREATING' RETURNING \*/);
});

test('uncertain Shiprocket reservation is not silently reset or retried as a new shipment', () => {
  const inProgress = delivery.indexOf("String(existing.rows[0].status)==='CREATING'");
  const providerCreate = delivery.indexOf('providerRequest(shiprocketPath.create,payload)');
  assert.ok(inProgress >= 0 && inProgress < providerCreate);
  assert.match(delivery, /const terminal=attempts>=8\|\|error\.code==='SHIPMENT_CREATION_IN_PROGRESS'/);
});
