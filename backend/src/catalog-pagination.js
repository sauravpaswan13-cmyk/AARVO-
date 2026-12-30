export function normalizePageLimit(value, fallback = 30) {
  if (value === undefined) return fallback;
  const limit = Number(value);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    const error = new Error('INVALID_PAGE_LIMIT');
    error.code = 'INVALID_PAGE_LIMIT';
    throw error;
  }
  return limit;
}

export function decodeProductCursor(value) {
  if (!value) return null;
  try {
    const decoded = JSON.parse(Buffer.from(String(value), 'base64url').toString('utf8'));
    const createdAt = new Date(decoded.createdAt);
    const id = String(decoded.id || '');
    if (!Number.isFinite(createdAt.getTime()) || !/^\d+$/.test(id) || BigInt(id) <= 0n) throw new Error('invalid');
    return { createdAt: createdAt.toISOString(), id };
  } catch {
    const error = new Error('INVALID_PAGE_CURSOR');
    error.code = 'INVALID_PAGE_CURSOR';
    throw error;
  }
}

export function encodeProductCursor(row) {
  if (!(row?.cursor_created_at || row?.created_at) || row?.id === undefined || row?.id === null) {
    throw new Error('INVALID_CURSOR_ROW');
  }
  return Buffer.from(JSON.stringify({
    createdAt: row.cursor_created_at ? String(row.cursor_created_at) : new Date(row.created_at).toISOString(),
    id: String(row.id)
  })).toString('base64url');
}
