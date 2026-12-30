import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizePageLimit, decodeProductCursor, encodeProductCursor } from '../src/catalog-pagination.js';

test('catalog page limit defaults to 30 and accepts bounded integers', () => {
  assert.equal(normalizePageLimit(undefined), 30);
  assert.equal(normalizePageLimit('1'), 1);
  assert.equal(normalizePageLimit('100'), 100);
});

test('catalog page limit rejects invalid and excessive values', () => {
  for (const value of ['0', '-1', '101', '1.5', 'abc']) {
    assert.throws(() => normalizePageLimit(value), { code: 'INVALID_PAGE_LIMIT' });
  }
});

test('product cursor round-trips timestamp and bigint id safely', () => {
  const row = { id: '9007199254740993', cursor_created_at: '2026-12-30 01:02:03.123456+00' };
  const cursor = encodeProductCursor(row);
  assert.deepEqual(decodeProductCursor(cursor), { createdAt: row.cursor_created_at, id: row.id });
});

test('product cursor rejects malformed, non-positive, or invalid IDs', () => {
  for (const value of ['not-base64-json', Buffer.from(JSON.stringify({ createdAt: 'not-a-date', id: '2' })).toString('base64url'), Buffer.from(JSON.stringify({ createdAt: '2026-12-30T00:00:00Z', id: '0' })).toString('base64url'), Buffer.from(JSON.stringify({ createdAt: '2026-12-30T00:00:00Z', id: '1 OR 1=1' })).toString('base64url')]) {
    assert.throws(() => decodeProductCursor(value), { code: 'INVALID_PAGE_CURSOR' });
  }
  assert.equal(decodeProductCursor(undefined), null);
});

test('catalog route uses stable keyset ordering and keeps legacy response path', async () => {
  const fs = await import('node:fs');
  const server = fs.readFileSync(new URL('../src/server.js', import.meta.url), 'utf8');
  assert.match(server, /paginationRequested = request\.query\?\.limit !== undefined \|\| request\.query\?\.cursor !== undefined/);
  assert.match(server, /ORDER BY p\.created_at DESC,p\.id DESC LIMIT \$5/);
  assert.match(server, /\(p\.created_at,p\.id\)<\(\$3::timestamptz,\$4::bigint\)/);
});
