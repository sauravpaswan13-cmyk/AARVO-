import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import rawBody from 'fastify-raw-body';
import pg from 'pg';
import Redis from 'ioredis';
import { databasePoolOptions } from './runtime-config.js';
import { normalizePageLimit, decodeProductCursor, encodeProductCursor } from './catalog-pagination.js';
import jwt from 'jsonwebtoken';
import Razorpay from 'razorpay';
import { assistant, smartSearch, summarizeReviews, compareProducts, sellerListing, smartDealHints, aiConfigured } from './ai.js';
import { createHmac, randomBytes, randomUUID, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';
import { createThirdPartyShipmentForOrder, enqueueSellerShipment, registerThirdPartyDelivery } from './third-party-delivery.js';

const app = Fastify({ logger: true });
const { Pool } = pg;
const pool = process.env.DATABASE_URL ? new Pool({ connectionString: process.env.DATABASE_URL, ...databasePoolOptions(process.env) }) : null;
const JWT_SECRET = process.env.JWT_SECRET;
const DELIVERY_FEE_PAISE = Number(process.env.DELIVERY_FEE_PAISE || 0);
const PLATFORM_FEE_BPS = Number(process.env.PLATFORM_FEE_BPS || 0);
const PAYMENT_WINDOW_MINUTES = Math.max(5, Number(process.env.PAYMENT_WINDOW_MINUTES || 15));
const RAZORPAY_WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET;
const razorpay = process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET ? new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET }) : null;

await app.register(helmet);
await app.register(cors, { origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true });
const rateLimitRedis = process.env.REDIS_URL
  ? new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: 1, enableOfflineQueue: false, connectTimeout: 5000 })
  : null;
rateLimitRedis?.on('error', (error) => app.log.error({ err: error }, 'distributed rate-limit Redis error'));
if (rateLimitRedis) {
  try { await rateLimitRedis.ping(); }
  catch (error) {
    await rateLimitRedis.quit().catch(() => {});
    throw new Error('REDIS_RATE_LIMIT_STORE_UNAVAILABLE', { cause: error });
  }
}
await app.register(rateLimit, {
  max: 120,
  timeWindow: '1 minute',
  ...(rateLimitRedis ? { redis: rateLimitRedis } : {}),
  errorResponseBuilder: () => ({ error: 'RATE_LIMITED' })
});
app.addHook('onClose', async () => { if (rateLimitRedis) await rateLimitRedis.quit(); });
await app.register(rawBody, { field: 'rawBody', global: false, encoding: 'utf8', runFirst: true });

const requireAuth = async (request, reply) => {
  if (!JWT_SECRET) return reply.code(503).send({ error: 'AUTH_NOT_CONFIGURED' });
  const header = request.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return reply.code(401).send({ error: 'AUTH_REQUIRED' });
  try { request.user = jwt.verify(header.slice(7), JWT_SECRET); }
  catch { return reply.code(401).send({ error: 'INVALID_TOKEN' }); }
};
const requireRole = (role) => async (request, reply) => {
  const result = await requireAuth(request, reply);
  if (result) return result;
  const actualRole = String(request.user.role || '').toUpperCase();
  const roleAllowed = actualRole === role || (role === 'BUYER' && actualRole === 'SELLER');
  if (!roleAllowed) return reply.code(403).send({ error: `${role}_ROLE_REQUIRED` });
};
const hashPassword = (password) => { const salt = randomBytes(16).toString('hex'); return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`; };
const verifyPassword = (password, stored) => { const [salt, expected] = String(stored || '').split(':'); if (!salt || !expected) return false; const actual = scryptSync(password, salt, 64), expectedBuffer = Buffer.from(expected, 'hex'); return expectedBuffer.length === actual.length && timingSafeEqual(actual, expectedBuffer); };
const issueToken = (user) => jwt.sign({ sub: user.id, role: user.role, email: user.email || null, phone: user.phone || null }, JWT_SECRET, { expiresIn: '7d' });
const normalizePhone = (value) => { const digits = String(value || '').replace(/\D/g, ''); const normalized = digits.startsWith('91') && digits.length === 12 ? digits.slice(2) : digits; return /^[6-9]\d{9}$/.test(normalized) ? normalized : null; };
const badAddress = (a) => !a || !a.fullName || !a.phone || !a.line1 || !a.city || !a.state || !a.postalCode || !a.country;
const httpError = (statusCode, message) => Object.assign(new Error(message), { statusCode, publicMessage: message });
const safeSignatureEqual = (expected, received) => { const a = Buffer.from(String(expected), 'utf8'), b = Buffer.from(String(received), 'utf8'); return a.length === b.length && timingSafeEqual(a, b); };
const audit = async (client, actor, entityType, entityId, action, metadata = {}) => client.query('INSERT INTO audit_events(actor_id,actor_role,entity_type,entity_id,action,metadata) VALUES($1,$2,$3,$4,$5,$6)', [actor?.sub || null, actor?.role || null, entityType, String(entityId), action, JSON.stringify(metadata)]);
const normalizeStatus = (value) => String(value || '').trim().toUpperCase();

const healthHandler = async (_request, reply) => {
  let database = false;
  if (pool) {
    try {
      await pool.query('SELECT 1');
      database = true;
    } catch (error) {
      app.log.error({ err: error }, 'database readiness check failed');
    }
  }
  const ready = database && Boolean(JWT_SECRET);
  return reply.code(ready ? 200 : 503).send({
    service: 'aarvo-api',
    status: ready ? 'ok' : 'degraded',
    database,
    databaseConfigured: Boolean(pool),
    auth: Boolean(JWT_SECRET),
    paymentsConfigured: Boolean(razorpay),
    razorpayWebhookConfigured: Boolean(RAZORPAY_WEBHOOK_SECRET),
    rateLimitStore: !process.env.REDIS_URL ? 'instance-local' : (rateLimitRedis?.status === 'ready' ? 'redis' : 'redis-unavailable')
  });
};
app.get('/health', healthHandler);
app.get('/healthz', healthHandler);

const renderPlayLegalPage = (title, heading, bodyHtml) => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${title} | AARVO</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; margin: 0; background: #FFFBF7; color: #1F1612; line-height: 1.65; }
    .wrap { max-width: 780px; margin: 0 auto; padding: 28px 18px 48px; }
    .brand { display: inline-flex; align-items: center; gap: 8px; font-weight: 800; font-size: 18px; color: #FF5722; letter-spacing: 0.5px; }
    .card { background: #FFFFFF; border: 1px solid #FFE2CC; border-radius: 18px; padding: 24px; margin-top: 16px; box-shadow: 0 6px 24px rgba(255,87,34,0.06); }
    h1 { margin: 0 0 8px; font-size: 24px; color: #1F1612; }
    h2 { margin: 20px 0 8px; font-size: 16px; color: #E64A19; }
    p, li { font-size: 14px; color: #4A3B34; }
    ul { padding-left: 20px; }
    .nav { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 20px; font-size: 13px; }
    .nav a { color: #FF5722; text-decoration: none; font-weight: 600; }
    .meta { font-size: 12px; color: #8A766C; margin-bottom: 16px; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="brand">AARVO MARKETPLACE</div>
    <div class="card">
      <h1>${heading}</h1>
      <div class="meta">Effective Date: November 2026 &bull; Operated by AARVO</div>
      ${bodyHtml}
      <div class="nav">
        <a href="/privacy-policy">Privacy Policy</a>
        <a href="/terms">Terms &amp; Conditions</a>
        <a href="/refund-policy">7-Day Return &amp; Refund Policy</a>
        <a href="/delete-account">Delete Account</a>
      </div>
    </div>
  </div>
</body>
</html>`;

app.get('/privacy-policy', async (_request, reply) => reply.type('text/html; charset=utf-8').send(renderPlayLegalPage(
  'Privacy Policy',
  'AARVO Privacy Policy',
  `<p>AARVO respects your privacy and collects only the minimum personal information needed to operate our Indian shopping marketplace.</p>
  <h2>1. Data We Collect</h2>
  <ul>
    <li><strong>Account &amp; Contact Information:</strong> Display name, mobile phone number (for OTP authentication), and optional email address.</li>
    <li><strong>Delivery &amp; Order Details:</strong> Delivery addresses, 6-digit Indian PIN code, purchased items, and shipment tracking events.</li>
    <li><strong>Payments:</strong> Online payments are processed securely by Razorpay. AARVO does not store raw card numbers, CVVs, or UPI PINs.</li>
  </ul>
  <h2>2. How Data Is Shared</h2>
  <p>Delivery addresses, recipient name, phone number, and parcel details are shared strictly with verified sellers and Shiprocket courier partners to compute shipping rates, generate airway bills (AWB), and complete doorstep delivery. AARVO never sells user data to advertisers or third parties.</p>
  <h2>3. Security &amp; Retention</h2>
  <p>All API communications use HTTPS/TLS encryption. Completed order tax invoices are archived for statutory Indian GST compliance.</p>
  <h2>4. Account Deletion &amp; Contact</h2>
  <p>You can permanently delete your account anytime inside the AARVO app under <strong>Account &rarr; Delete My Account</strong> or via our <a href="/delete-account">Account Deletion page</a>. For privacy questions, contact <a href="mailto:support@aarvo.in">support@aarvo.in</a>.</p>`
)));

app.get('/terms', async (_request, reply) => reply.type('text/html; charset=utf-8').send(renderPlayLegalPage(
  'Terms & Conditions',
  'Terms & Conditions',
  `<p>By accessing or placing orders on AARVO, you agree to the following marketplace terms.</p>
  <h2>1. Orders &amp; Pricing</h2>
  <p>All product prices are listed in Indian Rupees (INR) inclusive of applicable taxes. Exact delivery timelines are estimated dynamically via Shiprocket courier serviceability for your selected destination PIN code.</p>
  <h2>2. Payments &amp; Cash on Delivery</h2>
  <p>Buyers may pay via Razorpay (UPI, cards, netbanking) or Cash on Delivery (COD) where supported by the seller and destination PIN code.</p>
  <h2>3. Account Conduct</h2>
  <p>Users must provide accurate delivery contact details and refrain from fraudulent orders, false disputes, or automated scraping.</p>`
)));

app.get('/refund-policy', async (_request, reply) => reply.type('text/html; charset=utf-8').send(renderPlayLegalPage(
  'Return & Refund Policy',
  '7-Day Replacement & Refund Policy',
  `<p>AARVO offers a transparent 7-day replacement and refund window from the date of confirmed delivery for damaged, defective, expired, or wrong items.</p>
  <h2>1. How to Request a Return</h2>
  <p>Open <strong>My Orders</strong> in the AARVO app or website, select the delivered order, and tap <strong>Return / Report Issue</strong> within 7 days of delivery.</p>
  <h2>2. Refund Timeline</h2>
  <p>Prepaid order refunds are credited back to the original payment method (UPI, bank account, or card) via Razorpay within 5&ndash;7 business days after pickup verification.</p>`
)));

app.get('/delete-account', async (_request, reply) => reply.type('text/html; charset=utf-8').send(renderPlayLegalPage(
  'Delete Account',
  'Delete Your AARVO Account',
  `<p>AARVO provides instant self-service account deletion directly inside both the AARVO Android app and AARVO web app.</p>
  <h2>How to Delete In-App (Recommended)</h2>
  <ul>
    <li>Open the <strong>AARVO</strong> app and sign in to your account.</li>
    <li>Go to the <strong>Account</strong> tab.</li>
    <li>Tap <strong>Delete My Account</strong>, type <strong>DELETE</strong> to confirm, and tap <strong>Confirm Delete</strong>.</li>
  </ul>
  <h2>What Data Is Deleted vs Retained</h2>
  <ul>
    <li><strong>Deleted Immediately:</strong> Your profile display name, email, verified phone login link, saved cart items, and saved delivery addresses are erased/anonymized via <code>DELETE /v1/account</code>.</li>
    <li><strong>Statutory Retention:</strong> Completed GST order invoices and financial ledger records are retained solely for Indian tax compliance (and cannot be deleted while active paid/shipped orders are still in transit).</li>
  </ul>
  <p>If you no longer have the app installed and want manual assistance deleting your account, email <a href="mailto:support@aarvo.in?subject=Delete%20My%20AARVO%20Account">support@aarvo.in</a> from your registered details or mobile number.</p>`
)));

app.post('/v1/auth/register', { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (request, reply) => {
  if (!pool) return reply.code(503).send({ error: 'DATABASE_NOT_CONFIGURED' });
  if (!JWT_SECRET) return reply.code(503).send({ error: 'AUTH_NOT_CONFIGURED' });
  const { email = '', password, displayName, role = 'BUYER', phone = '' } = request.body || {};
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const normalizedRole = String(role).toUpperCase();
  const normalizedPhone = normalizePhone(phone);
  if (!password || String(password).length < 8 || !String(displayName || '').trim() || !['BUYER', 'SELLER'].includes(normalizedRole) || !normalizedPhone) {
    return reply.code(400).send({ error: 'INVALID_REGISTRATION' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Seller onboarding is phone-first. If this mobile already belongs to an
    // existing BUYER, reuse that identity instead of creating a duplicate user.
    // The phone OTP below is still required before the seller session is issued.
    if (normalizedRole === 'SELLER') {
      const existing = await client.query(
        'SELECT id,email,display_name,role,phone,phone_verified FROM users WHERE phone=$1 FOR UPDATE',
        [normalizedPhone]
      );

      if (existing.rowCount) {
        const current = existing.rows[0];

        if (current.role === 'SELLER') {
          await client.query('ROLLBACK');
          return reply.code(409).send({ error: 'SELLER_ALREADY_REGISTERED' });
        }

        if (current.role !== 'BUYER') {
          await client.query('ROLLBACK');
          return reply.code(409).send({ error: 'PHONE_ACCOUNT_ROLE_CONFLICT' });
        }

        const updated = await client.query(
          'UPDATE users SET display_name=$1,password_hash=$2,role=\'SELLER\',phone_verified=false,phone_verified_at=NULL WHERE id=$3 RETURNING id,email,display_name,role,phone,phone_verified',
          [String(displayName).trim(), hashPassword(String(password)), current.id]
        );

        await client.query(
          'INSERT INTO seller_profiles(seller_id,phone) VALUES($1,$2) ON CONFLICT (seller_id) DO UPDATE SET phone=EXCLUDED.phone',
          [current.id, normalizedPhone]
        );
        await audit(client, { sub: current.id, role: 'SELLER' }, 'USER', current.id, 'SELLER_ONBOARDING_STARTED', {
          reusedExistingPhoneAccount: true
        });
        await client.query('COMMIT');

        return reply.code(200).send({
          user: updated.rows[0],
          requiresPhoneVerification: true,
          reusedExistingAccount: true
        });
      }
    }

    const id = randomBytes(12).toString('hex');
    const user = await client.query(
      'INSERT INTO users(id,email,display_name,password_hash,role,phone,phone_verified) VALUES($1,$2,$3,$4,$5,$6,false) RETURNING id,email,display_name,role,phone,phone_verified',
      [id, normalizedEmail || null, String(displayName).trim(), hashPassword(String(password)), normalizedRole, normalizedPhone]
    );
    if (normalizedRole === 'SELLER') {
      await client.query(
        'INSERT INTO seller_profiles(seller_id,phone) VALUES($1,$2)',
        [id, normalizedPhone]
      );
    }
    await audit(client, { sub: id, role: normalizedRole }, 'USER', id, 'REGISTERED');
    await client.query('COMMIT');
    return reply.code(201).send({
      user: user.rows[0],
      requiresPhoneVerification: true,
      reusedExistingAccount: false
    });
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23505') {
      return reply.code(409).send({ error: 'PHONE_OR_EMAIL_ALREADY_REGISTERED' });
    }
    throw error;
  } finally {
    client.release();
  }
});
app.post('/v1/auth/login', { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (request, reply) => {
  if (!pool) return reply.code(503).send({ error: 'DATABASE_NOT_CONFIGURED' });
  if (!JWT_SECRET) return reply.code(503).send({ error: 'AUTH_NOT_CONFIGURED' });
  const { phone, email, password } = request.body || {};
  const normalizedPhone = normalizePhone(phone);
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if ((!normalizedPhone && !normalizedEmail) || !password) return reply.code(400).send({ error: 'INVALID_LOGIN' });
  const result = normalizedPhone ? await pool.query('SELECT id,email,display_name,role,password_hash,phone,phone_verified FROM users WHERE phone=$1', [normalizedPhone]) : await pool.query('SELECT id,email,display_name,role,password_hash,phone,phone_verified FROM users WHERE email=$1', [normalizedEmail]);
  if (!result.rowCount || !verifyPassword(String(password || ''), result.rows[0].password_hash)) return reply.code(401).send({ error: 'INVALID_CREDENTIALS' });
  const { password_hash, ...user } = result.rows[0];
  return { user, token: issueToken(user), requiresPhoneVerification: !Boolean(user.phone_verified) };
});

app.get('/v1/products', async (request, reply) => {
  if (!pool) return reply.code(503).send({ error: 'DATABASE_NOT_CONFIGURED' });
  const { q = '', category = '' } = request.query || {};
  const paginationRequested = request.query?.limit !== undefined || request.query?.cursor !== undefined;
  if (!paginationRequested) {
    return (await pool.query(`SELECT p.id,p.seller_id,p.seller_name,p.name,p.category,COALESCE(FLOOR(p.price_paise*(100-d.discount_percent)/100),p.price_paise)::bigint AS price_paise,COALESCE(p.mrp_price_paise,p.price_paise) AS original_price_paise,p.delivery_fee_paise,p.warranty_period_months,p.guarantee_period_months,p.online_payment_enabled,p.cod_enabled,p.rating,p.description,p.stock_quantity,p.is_published,p.image_url FROM products p LEFT JOIN LATERAL (SELECT discount_percent FROM aarvo_product_deals WHERE product_id=p.id AND status='APPROVED' AND starts_at<=now() AND ends_at>now() ORDER BY discount_percent DESC LIMIT 1) d ON true WHERE p.is_published=true AND p.stock_quantity>0 AND ($1='' OR p.name ILIKE '%'||$1||'%' OR p.description ILIKE '%'||$1||'%') AND ($2='' OR p.category=$2) ORDER BY p.created_at DESC,p.id DESC LIMIT 100`, [q, category])).rows;
  }
  let rawLimit, cursor;
  try {
    rawLimit = normalizePageLimit(request.query?.limit);
    cursor = decodeProductCursor(request.query?.cursor);
  } catch (error) {
    if (error.code === 'INVALID_PAGE_LIMIT') return reply.code(400).send({ error: error.code, max: 100 });
    return reply.code(400).send({ error: 'INVALID_PAGE_CURSOR' });
  }
  const result = await pool.query(`SELECT p.id,p.seller_id,p.seller_name,p.name,p.category,COALESCE(FLOOR(p.price_paise*(100-d.discount_percent)/100),p.price_paise)::bigint AS price_paise,COALESCE(p.mrp_price_paise,p.price_paise) AS original_price_paise,p.delivery_fee_paise,p.warranty_period_months,p.guarantee_period_months,p.online_payment_enabled,p.cod_enabled,p.rating,p.description,p.stock_quantity,p.is_published,p.image_url,to_char(p.created_at AT TIME ZONE 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"') AS cursor_created_at FROM products p LEFT JOIN LATERAL (SELECT discount_percent FROM aarvo_product_deals WHERE product_id=p.id AND status='APPROVED' AND starts_at<=now() AND ends_at>now() ORDER BY discount_percent DESC LIMIT 1) d ON true WHERE p.is_published=true AND p.stock_quantity>0 AND ($1='' OR p.name ILIKE '%'||$1||'%' OR p.description ILIKE '%'||$1||'%') AND ($2='' OR p.category=$2) AND ($3::timestamptz IS NULL OR (p.created_at,p.id)<($3::timestamptz,$4::bigint)) ORDER BY p.created_at DESC,p.id DESC LIMIT $5`, [q, category, cursor?.createdAt || null, cursor?.id || null, rawLimit + 1]);
  const hasMore = result.rows.length > rawLimit;
  const items = result.rows.slice(0, rawLimit).map(({ created_at, cursor_created_at, ...product }) => product);
  const last = result.rows[rawLimit - 1];
  const nextCursor = hasMore && last ? encodeProductCursor(last) : null;
  return { items, nextCursor, hasMore };
});
app.get('/v1/products/:id', async (request, reply) => { if (!pool) return reply.code(503).send({ error: 'DATABASE_NOT_CONFIGURED' }); const result = await pool.query(`SELECT p.id,p.seller_id,p.seller_name,p.name,p.category,COALESCE(FLOOR(p.price_paise*(100-d.discount_percent)/100),p.price_paise)::bigint AS price_paise,COALESCE(p.mrp_price_paise,p.price_paise) AS original_price_paise,p.delivery_fee_paise,p.warranty_period_months,p.guarantee_period_months,p.online_payment_enabled,p.cod_enabled,p.rating,p.description,p.stock_quantity,p.is_published,p.image_url FROM products p LEFT JOIN LATERAL (SELECT discount_percent FROM aarvo_product_deals WHERE product_id=p.id AND status='APPROVED' AND starts_at<=now() AND ends_at>now() ORDER BY discount_percent DESC LIMIT 1) d ON true WHERE p.id=$1 AND p.is_published=true`, [request.params.id]); if (!result.rowCount) return reply.code(404).send({ error: 'PRODUCT_NOT_FOUND' }); return result.rows[0]; });
app.get('/v1/products/:id/reviews', async (request, reply) => { if (!pool) return reply.code(503).send({ error: 'DATABASE_NOT_CONFIGURED' }); return (await pool.query(`SELECT r.id,r.product_id,r.rating,r.review_text,r.created_at,u.display_name FROM product_reviews r JOIN users u ON u.id=r.buyer_id WHERE r.product_id=$1 ORDER BY r.created_at DESC LIMIT 100`, [request.params.id])).rows; });

app.post('/v1/auth/verify-phone', { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (request, reply) => {
  if (!pool || !JWT_SECRET) return reply.code(503).send({ error: !pool ? 'DATABASE_NOT_CONFIGURED' : 'AUTH_NOT_CONFIGURED' });
  const phone = normalizePhone(request.body?.phone), otp = String(request.body?.otp || '').trim();
  if (!phone || !/^\d{4,8}$/.test(otp)) return reply.code(400).send({ error: 'INVALID_OTP' });
  const challenge = await pool.query('SELECT id,user_id,otp_hash,expires_at,attempts,verified_at FROM phone_verification_challenges WHERE phone=$1 ORDER BY created_at DESC LIMIT 1', [phone]);
  if (!challenge.rowCount || challenge.rows[0].verified_at || new Date(challenge.rows[0].expires_at) < new Date() || challenge.rows[0].attempts >= 5) return reply.code(400).send({ error: 'OTP_EXPIRED_OR_INVALID' });
  const ok = verifyPassword(otp, challenge.rows[0].otp_hash);
  if (!ok) { await pool.query('UPDATE phone_verification_challenges SET attempts=attempts+1 WHERE id=$1', [challenge.rows[0].id]); return reply.code(400).send({ error: 'OTP_EXPIRED_OR_INVALID' }); }
  const userId = challenge.rows[0].user_id;
  const client = await pool.connect();
  try { await client.query('BEGIN'); await client.query('UPDATE users SET phone_verified=true,phone_verified_at=now() WHERE id=$1', [userId]); await client.query('UPDATE phone_verification_challenges SET verified_at=now() WHERE id=$1', [challenge.rows[0].id]); await client.query('COMMIT'); } catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
  const user = (await pool.query('SELECT id,email,display_name,role,phone,phone_verified FROM users WHERE id=$1', [userId])).rows[0];
  return { user, token: issueToken(user), verified: true };
});

app.post('/v1/auth/resend-phone-otp', { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } }, async (request, reply) => {
  if (!pool) return reply.code(503).send({ error: 'DATABASE_NOT_CONFIGURED' });
  const phone = normalizePhone(request.body?.phone);
  if (!phone) return reply.code(400).send({ error: 'INVALID_PHONE' });
  const user = await pool.query('SELECT id FROM users WHERE phone=$1', [phone]);
  if (!user.rowCount) return reply.code(404).send({ error: 'USER_NOT_FOUND' });
  const otp = String(Math.floor(100000 + Math.random() * 900000));
  const otpHash = hashPassword(otp);
  await pool.query('UPDATE phone_verification_challenges SET verified_at=COALESCE(verified_at,now()) WHERE phone=$1 AND verified_at IS NULL', [phone]);
  await pool.query('INSERT INTO phone_verification_challenges(user_id,phone,otp_hash,expires_at,attempts) VALUES($1,$2,$3,now()+interval \'10 minutes\',0)', [user.rows[0].id, phone, otpHash]);
  const response = { sent: true, expiresInSeconds: 600 };
  if (process.env.NODE_ENV !== 'production' || process.env.OTP_PREVIEW === 'true') response.otpPreview = otp;
  return response;
});

app.post('/v1/ai/assistant', async (request, reply) => { if (!pool) return reply.code(503).send({ error: 'DATABASE_NOT_CONFIGURED' }); const message = String(request.body?.message || '').trim(); if (!message || message.length > 1000) return reply.code(400).send({ error: 'INVALID_AI_MESSAGE' }); const products = (await pool.query('SELECT id,seller_id,seller_name,name,category,price_paise,rating,description,stock_quantity,is_published FROM products WHERE is_published=true AND stock_quantity>0 ORDER BY rating DESC,created_at DESC LIMIT 100')).rows; return assistant({ message, products, user: request.user || null }); });
app.post('/v1/ai/search', async (request, reply) => { if (!pool) return reply.code(503).send({ error: 'DATABASE_NOT_CONFIGURED' }); const query = String(request.body?.query || '').trim(); if (!query || query.length > 500) return reply.code(400).send({ error: 'INVALID_AI_QUERY' }); const parsed = await smartSearch({ query }); const q = String(parsed.normalizedQuery || query).slice(0,200); const maxPrice = Number(parsed.maxPricePaise || 0); const result = await pool.query(`SELECT id,seller_id,seller_name,name,category,price_paise,rating,description,stock_quantity,is_published FROM products WHERE is_published=true AND stock_quantity>0 AND ($1='' OR name ILIKE '%'||$1||'%' OR description ILIKE '%'||$1||'%' OR category ILIKE '%'||$1||'%') AND ($2=0 OR price_paise<=$2) AND ($3=0 OR rating>=$3) ORDER BY rating DESC,created_at DESC LIMIT 100`, [q, maxPrice, Number(parsed.minRating || 0)]); return { intent: parsed.intent || 'SEARCH', normalizedQuery: q, products: result.rows }; });
app.post('/v1/ai/compare', async (request, reply) => { if (!pool) return reply.code(503).send({ error: 'DATABASE_NOT_CONFIGURED' }); const ids = Array.isArray(request.body?.productIds) ? [...new Set(request.body.productIds.map(Number))].filter(Number.isInteger).slice(0,3) : []; if (ids.length < 2) return reply.code(400).send({ error: 'TWO_OR_MORE_PRODUCTS_REQUIRED' }); const result = await pool.query('SELECT id,seller_id,seller_name,name,category,price_paise,rating,description,stock_quantity,is_published FROM products WHERE id=ANY($1::int[]) AND is_published=true', [ids]); return compareProducts(result.rows); });
app.get('/v1/ai/reviews/:id', async (request, reply) => { if (!pool) return reply.code(503).send({ error: 'DATABASE_NOT_CONFIGURED' }); const product = await pool.query('SELECT id,name,rating FROM products WHERE id=$1 AND is_published=true', [request.params.id]); if (!product.rowCount) return reply.code(404).send({ error: 'PRODUCT_NOT_FOUND' }); const reviews = await pool.query('SELECT rating,review_text FROM product_reviews WHERE product_id=$1 ORDER BY created_at DESC LIMIT 100', [request.params.id]); return summarizeReviews({ product: product.rows[0], reviews: reviews.rows }); });
app.post('/v1/ai/seller-listing', { preHandler: requireRole('SELLER') }, async (request, reply) => { const body = request.body || {}; if (!String(body.name || '').trim()) return reply.code(400).send({ error: 'PRODUCT_NAME_REQUIRED' }); return sellerListing(body); });
app.post('/v1/ai/deals', async (request, reply) => { if (!pool) return reply.code(503).send({ error: 'DATABASE_NOT_CONFIGURED' }); const products = (await pool.query('SELECT id,name,price_paise,rating,stock_quantity FROM products WHERE is_published=true AND stock_quantity>0 ORDER BY rating DESC,created_at DESC LIMIT 50')).rows; return { aiConfigured: aiConfigured(), deals: smartDealHints(products) }; });

app.post('/v1/seller/products', { preHandler: requireRole('SELLER') }, async (request, reply) => { if (!pool) return reply.code(503).send({ error: 'DATABASE_NOT_CONFIGURED' }); const { name, category, pricePaise, mrpPricePaise, deliveryFeePaise = 0, warrantyPeriodMonths = null, guaranteePeriodMonths = null, onlinePaymentEnabled = false, codEnabled = false, description, stockQuantity = 0, publish = false, hsnCode = '', gstRate = 0, packageLengthCm, packageBreadthCm, packageHeightCm, packageWeightKg } = request.body || {}; const price = Number(pricePaise), mrp = Number(mrpPricePaise ?? pricePaise), deliveryFee = Number(deliveryFeePaise), warranty = warrantyPeriodMonths === null || warrantyPeriodMonths === '' ? null : Number(warrantyPeriodMonths), guarantee = guaranteePeriodMonths === null || guaranteePeriodMonths === '' ? null : Number(guaranteePeriodMonths), stock = Number(stockQuantity), rate = Number(gstRate); const hsn = String(hsnCode || '').trim().toUpperCase(); const parcel=[packageLengthCm,packageBreadthCm,packageHeightCm,packageWeightKg].map(v=>v===undefined||v===null||v===''?null:Number(v)); const parcelAny=parcel.some(v=>v!==null); const parcelValid=parcel.every(v=>v!==null&&Number.isFinite(v)&&v>0)&&parcel[0]<=300&&parcel[1]<=300&&parcel[2]<=300&&parcel[3]<=100; if (!name || !category || !description || !Number.isInteger(price) || price <= 0 || !Number.isInteger(mrp) || mrp < price || !Number.isInteger(deliveryFee) || deliveryFee < 0 || (warranty !== null && (!Number.isInteger(warranty) || warranty < 1 || warranty > 120)) || (guarantee !== null && (!Number.isInteger(guarantee) || guarantee < 1 || guarantee > 120)) || (!onlinePaymentEnabled && !codEnabled) || !Number.isInteger(stock) || stock < 0 || !Number.isFinite(rate) || rate < 0 || rate > 100 || (hsn && !/^[A-Z0-9]{4,8}$/.test(hsn)) || (parcelAny&&!parcelValid)) return reply.code(400).send({ error: 'INVALID_PRODUCT', parcelDimensionsRequired: true }); const seller = await pool.query('SELECT u.display_name,s.verified,s.payout_account_ready FROM users u JOIN seller_profiles s ON s.seller_id=u.id WHERE u.id=$1', [request.user.sub]); if (!seller.rowCount) return reply.code(403).send({ error: 'SELLER_PROFILE_REQUIRED' }); const canPublish = Boolean(seller.rows[0].verified), isPublished = Boolean(publish) && canPublish; const result = await pool.query('INSERT INTO products(seller_id,seller_name,name,category,price_paise,mrp_price_paise,delivery_fee_paise,warranty_period_months,guarantee_period_months,online_payment_enabled,cod_enabled,description,stock_quantity,is_published,hsn_code,gst_rate,gst_rate_source,package_length_cm,package_breadth_cm,package_height_cm,package_weight_kg) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,\'PENDING_REVIEW\',$17,$18,$19,$20) RETURNING id,seller_id,seller_name,name,category,price_paise,mrp_price_paise,delivery_fee_paise,warranty_period_months,guarantee_period_months,online_payment_enabled,cod_enabled,rating,description,stock_quantity,is_published,hsn_code,gst_rate,gst_rate_source,package_length_cm,package_breadth_cm,package_height_cm,package_weight_kg', [request.user.sub,seller.rows[0].display_name,String(name).trim(),String(category).trim(),price,mrp,deliveryFee,warranty,guarantee,Boolean(onlinePaymentEnabled),Boolean(codEnabled),String(description).trim(),stock,isPublished,hsn,rate,...parcel]); await audit(pool, request.user, 'PRODUCT', result.rows[0].id, 'CREATED', { published: isPublished, gstRate: rate, hsnCode: hsn }); return reply.code(201).send({ product: result.rows[0], published: isPublished, publishBlocked: Boolean(publish) && !canPublish }); });
app.get('/v1/seller/products', { preHandler: requireRole('SELLER') }, async (request, reply) => { if (!pool) return reply.code(503).send({ error: 'DATABASE_NOT_CONFIGURED' }); return (await pool.query('SELECT id,seller_id,seller_name,name,category,price_paise,mrp_price_paise,delivery_fee_paise,warranty_period_months,guarantee_period_months,online_payment_enabled,cod_enabled,rating,description,stock_quantity,is_published,package_length_cm,package_breadth_cm,package_height_cm,package_weight_kg,created_at,updated_at FROM products WHERE seller_id=$1 ORDER BY created_at DESC', [request.user.sub])).rows; });
app.post('/v1/seller/products/:id/inventory', { preHandler: requireRole('SELLER') }, async (request, reply) => { if (!pool) return reply.code(503).send({ error: 'DATABASE_NOT_CONFIGURED' }); const stock = Number(request.body?.stockQuantity); if (!Number.isInteger(stock) || stock < 0 || stock > 1000000) return reply.code(400).send({ error: 'INVALID_STOCK' }); const result = await pool.query('UPDATE products SET stock_quantity=$1,updated_at=now() WHERE id=$2 AND seller_id=$3 RETURNING id,stock_quantity,is_published', [stock, request.params.id, request.user.sub]); if (!result.rowCount) return reply.code(404).send({ error: 'PRODUCT_NOT_FOUND' }); await audit(pool, request.user, 'PRODUCT', request.params.id, 'INVENTORY_UPDATED', { stockQuantity: stock }); return result.rows[0]; });
app.get('/v1/seller/profile', { preHandler: requireRole('SELLER') }, async (request, reply) => {
  if (!pool) return reply.code(503).send({ error: 'DATABASE_NOT_CONFIGURED' });
  const result = await pool.query('SELECT s.seller_id,u.display_name,s.phone,s.verified,s.payout_account_ready,s.business_name,s.business_email,s.pickup_phone,s.pickup_address,s.pickup_address_2,s.pickup_city,s.pickup_state,s.pickup_postal_code FROM seller_profiles s JOIN users u ON u.id=s.seller_id WHERE s.seller_id=$1', [request.user.sub]);
  if (!result.rowCount) return reply.code(404).send({ error: 'SELLER_PROFILE_NOT_FOUND' });
  return result.rows[0];
});
app.put('/v1/seller/profile/pickup', { preHandler: requireRole('SELLER') }, async (request, reply) => {
  if (!pool) return reply.code(503).send({ error: 'DATABASE_NOT_CONFIGURED' });
  const body = request.body || {};
  const businessName = String(body.businessName || '').trim().slice(0, 120);
  const businessEmail = String(body.businessEmail || '').trim().toLowerCase().slice(0, 254);
  const pickupPhone = String(body.pickupPhone || '').replace(/\D/g, '').slice(0, 13);
  const address = String(body.pickupAddress || '').trim().slice(0, 80);
  const address2 = String(body.pickupAddress2 || '').trim().slice(0, 80);
  const city = String(body.pickupCity || '').trim().slice(0, 80);
  const state = String(body.pickupState || '').trim().slice(0, 80);
  const pin = String(body.pickupPostalCode || '').trim();
  if (!businessName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(businessEmail) || !/^[6-9]\d{9}$/.test(pickupPhone) || address.length < 3 || !city || !state || !/^\d{6}$/.test(pin)) {
    return reply.code(400).send({ error: 'INVALID_SELLER_PICKUP_DETAILS', required: ['businessName','businessEmail','pickupPhone','pickupAddress','pickupCity','pickupState','6-digit pickupPostalCode'] });
  }
  const result = await pool.query(`UPDATE seller_profiles SET business_name=$1,business_email=$2,pickup_phone=$3,pickup_address=$4,pickup_address_2=$5,pickup_city=$6,pickup_state=$7,pickup_postal_code=$8 WHERE seller_id=$9 RETURNING seller_id,business_name,business_email,pickup_phone,pickup_address,pickup_address_2,pickup_city,pickup_state,pickup_postal_code`, [businessName,businessEmail,pickupPhone,address,address2,city,state,pin,request.user.sub]);
  if (!result.rowCount) return reply.code(404).send({ error: 'SELLER_PROFILE_NOT_FOUND' });
  await audit(pool, request.user, 'SELLER_PROFILE', request.user.sub, 'PICKUP_DETAILS_UPDATED');
  return result.rows[0];
});
app.get('/v1/seller/orders', { preHandler: requireRole('SELLER') }, async (request, reply) => {
  if (!pool) return reply.code(503).send({ error: 'DATABASE_NOT_CONFIGURED' });
  return (await pool.query(`SELECT o.id,o.buyer_id,o.total_paise,o.payment_method,o.cod_collected_at,o.cod_collection_reference,o.payment_status,o.status,o.tracking_json,o.created_at,o.updated_at,
    EXISTS (SELECT 1 FROM delivery_events de WHERE de.order_id=o.id AND de.actor_id=$1 AND de.status='PACKED') AS seller_packed,
    (SELECT COUNT(*)::int FROM order_lines ol2 JOIN products p2 ON p2.id=ol2.product_id WHERE ol2.order_id=o.id AND ol2.seller_id=$1 AND (p2.package_length_cm IS NULL OR p2.package_breadth_cm IS NULL OR p2.package_height_cm IS NULL OR p2.package_weight_kg IS NULL OR p2.package_length_cm<=0 OR p2.package_breadth_cm<=0 OR p2.package_height_cm<=0 OR p2.package_weight_kg<=0)) AS missing_package_items,
    COALESCE(json_agg(json_build_object('productId',ol.product_id,'quantity',ol.quantity,'unitPricePaise',ol.unit_price_paise,'sellerAmountPaise',ol.seller_amount_paise)) FILTER (WHERE ol.order_id IS NOT NULL),'[]') AS items
    FROM orders o JOIN order_lines ol ON ol.order_id=o.id WHERE ol.seller_id=$1 GROUP BY o.id ORDER BY o.created_at DESC LIMIT 200`, [request.user.sub])).rows;
});

app.put('/v1/seller/products/:id', { preHandler: requireRole('SELLER') }, async (request, reply) => {
  if (!pool) return reply.code(503).send({ error: 'DATABASE_NOT_CONFIGURED' });
  const { name, category, pricePaise, description, stockQuantity, publish } = request.body || {};
  const price = Number(pricePaise), stock = Number(stockQuantity);
  if (!String(name || '').trim() || !String(category || '').trim() || !String(description || '').trim() || !Number.isInteger(price) || price <= 0 || !Number.isInteger(stock) || stock < 0) return reply.code(400).send({ error: 'INVALID_PRODUCT' });
  const seller = await pool.query('SELECT verified,payout_account_ready FROM seller_profiles WHERE seller_id=$1', [request.user.sub]);
  if (!seller.rowCount) return reply.code(403).send({ error: 'SELLER_PROFILE_REQUIRED' });
  const wantsPublish = publish === undefined ? undefined : Boolean(publish);
  const manualSettlementEnabled = String(process.env.AARVO_MANUAL_SELLER_SETTLEMENT_ENABLED || '').toLowerCase() === 'true';
  const isPublished = wantsPublish === undefined ? undefined : (wantsPublish && seller.rows[0].verified && (seller.rows[0].payout_account_ready || manualSettlementEnabled));
  const result = isPublished === undefined ? await pool.query('UPDATE products SET name=$1,category=$2,price_paise=$3,description=$4,stock_quantity=$5,updated_at=now() WHERE id=$6 AND seller_id=$7 RETURNING id,seller_id,seller_name,name,category,price_paise,rating,description,stock_quantity,is_published,updated_at', [String(name).trim(),String(category).trim(),price,String(description).trim(),stock,request.params.id,request.user.sub]) : await pool.query('UPDATE products SET name=$1,category=$2,price_paise=$3,description=$4,stock_quantity=$5,is_published=$6,updated_at=now() WHERE id=$7 AND seller_id=$8 RETURNING id,seller_id,seller_name,name,category,price_paise,rating,description,stock_quantity,is_published,updated_at', [String(name).trim(),String(category).trim(),price,String(description).trim(),stock,isPublished,request.params.id,request.user.sub]);
  if (!result.rowCount) return reply.code(404).send({ error: 'PRODUCT_NOT_FOUND' });
  await audit(pool, request.user, 'PRODUCT', request.params.id, 'UPDATED', { published: result.rows[0].is_published });
  return { product: result.rows[0], publishBlocked: wantsPublish === true && !result.rows[0].is_published };
});
app.put('/v1/seller/products/:id/package', { preHandler: requireRole('SELLER') }, async (request, reply) => {
  if (!pool) return reply.code(503).send({ error: 'DATABASE_NOT_CONFIGURED' });
  const length=Number(request.body?.packageLengthCm), breadth=Number(request.body?.packageBreadthCm), height=Number(request.body?.packageHeightCm), weight=Number(request.body?.packageWeightKg);
  if (![length,breadth,height,weight].every(v=>Number.isFinite(v)&&v>0) || length>300 || breadth>300 || height>300 || weight>100) return reply.code(400).send({ error: 'INVALID_PACKAGE_DIMENSIONS', required:['packageLengthCm','packageBreadthCm','packageHeightCm','packageWeightKg'], limits:{dimensionCm:300,weightKg:100} });
  const result=await pool.query('UPDATE products SET package_length_cm=$1,package_breadth_cm=$2,package_height_cm=$3,package_weight_kg=$4,updated_at=now() WHERE id=$5 AND seller_id=$6 RETURNING id,package_length_cm,package_breadth_cm,package_height_cm,package_weight_kg', [length,breadth,height,weight,request.params.id,request.user.sub]);
  if (!result.rowCount) return reply.code(404).send({ error: 'PRODUCT_NOT_FOUND' });
  await audit(pool,request.user,'PRODUCT',request.params.id,'PACKAGE_DIMENSIONS_UPDATED');
  return { product: result.rows[0] };
});
app.delete('/v1/seller/products/:id', { preHandler: requireRole('SELLER') }, async (request, reply) => { if (!pool) return reply.code(503).send({ error: 'DATABASE_NOT_CONFIGURED' }); const result = await pool.query('DELETE FROM products WHERE id=$1 AND seller_id=$2 AND NOT EXISTS (SELECT 1 FROM order_lines WHERE product_id=$1) RETURNING id', [request.params.id, request.user.sub]); if (!result.rowCount) return reply.code(409).send({ error: 'PRODUCT_NOT_FOUND_OR_ALREADY_ORDERED' }); await audit(pool, request.user, 'PRODUCT', request.params.id, 'DELETED'); return { deleted: true, productId: Number(request.params.id) }; });
app.post('/v1/seller/products/:id/publish', { preHandler: requireRole('SELLER') }, async (request, reply) => { if (!pool) return reply.code(503).send({ error: 'DATABASE_NOT_CONFIGURED' }); const publish = request.body?.publish !== false; const seller = await pool.query('SELECT verified,payout_account_ready FROM seller_profiles WHERE seller_id=$1', [request.user.sub]); if (!seller.rowCount) return reply.code(403).send({ error: 'SELLER_PROFILE_REQUIRED' }); const allowed = Boolean(seller.rows[0].verified); if (publish && !allowed) return reply.code(403).send({ error: 'SELLER_VERIFICATION_AND_PAYOUT_REQUIRED' }); const result = await pool.query('UPDATE products SET is_published=$1,updated_at=now() WHERE id=$2 AND seller_id=$3 RETURNING id,is_published', [publish, request.params.id, request.user.sub]); if (!result.rowCount) return reply.code(404).send({ error: 'PRODUCT_NOT_FOUND' }); await audit(pool, request.user, 'PRODUCT', request.params.id, publish ? 'PUBLISHED' : 'UNPUBLISHED'); return result.rows[0]; });
app.get('/v1/seller/settlements', { preHandler: requireRole('SELLER') }, async (request, reply) => { if (!pool) return reply.code(503).send({ error: 'DATABASE_NOT_CONFIGURED' }); const rows = (await pool.query(`SELECT type,COALESCE(SUM(amount_paise),0)::bigint AS amount_paise,COUNT(*)::int AS entries FROM seller_ledger WHERE seller_id=$1 GROUP BY type ORDER BY type`, [request.user.sub])).rows; const ledger = (await pool.query(`SELECT id,order_id,amount_paise,type,gateway_transfer_id,settlement_reference,settlement_memo,settled_by,created_at FROM seller_ledger WHERE seller_id=$1 ORDER BY created_at DESC LIMIT 200`, [request.user.sub])).rows; return { summary: rows, ledger }; });
app.post('/v1/admin/orders/:id/cod-collect', { preHandler: requireRole('ADMIN') }, async (request, reply) => {
  if (!pool) return reply.code(503).send({error:'DATABASE_NOT_CONFIGURED'});
  const reference = String(request.body?.reference || '').trim().slice(0,120);
  if (!reference) return reply.code(400).send({error:'COD_COLLECTION_REFERENCE_REQUIRED'});
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const order = await client.query("SELECT id,payment_method,payment_status,status,cod_collected_at FROM orders WHERE id=$1 FOR UPDATE", [request.params.id]);
    if (!order.rowCount) throw httpError(404,'ORDER_NOT_FOUND');
    const o = order.rows[0];
    if (o.payment_method !== 'COD') throw httpError(409,'NOT_A_COD_ORDER');
    if (o.cod_collected_at || o.payment_status === 'COD_COLLECTED') throw httpError(409,'COD_ALREADY_COLLECTED');
    if (normalizeStatus(o.status) !== 'DELIVERED') throw httpError(409,'COD_COLLECTION_REQUIRES_DELIVERED_ORDER');
    await client.query("UPDATE orders SET payment_status='COD_COLLECTED',cod_collected_at=now(),cod_collected_by=$1,cod_collection_reference=$2,updated_at=now() WHERE id=$3", [request.user.sub,reference,request.params.id]);
    await client.query("INSERT INTO seller_ledger(seller_id,order_id,amount_paise,type) SELECT seller_id,order_id,seller_amount_paise,'SALE' FROM order_lines WHERE order_id=$1 AND NOT EXISTS (SELECT 1 FROM seller_ledger sl WHERE sl.order_id=order_lines.order_id AND sl.seller_id=order_lines.seller_id AND sl.type='SALE')", [request.params.id]);
    await audit(client,request.user,'ORDER',request.params.id,'COD_CASH_COLLECTED',{reference});
    await client.query('COMMIT');
    return {orderId:request.params.id,paymentMethod:'COD',paymentStatus:'COD_COLLECTED',collectedAt:new Date().toISOString(),reference};
  } catch(error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
});
app.post('/v1/admin/sellers/:id/manual-payout', { preHandler: requireRole('ADMIN') }, async (request, reply) => {
  if (!pool) return reply.code(503).send({error:'DATABASE_NOT_CONFIGURED'});
  if (String(process.env.AARVO_MANUAL_SELLER_SETTLEMENT_ENABLED || '').toLowerCase() !== 'true') return reply.code(403).send({error:'MANUAL_SETTLEMENT_DISABLED'});
  const amount = Number(request.body?.amountPaise);
  const reference = String(request.body?.reference || '').trim().slice(0,120);
  const memo = String(request.body?.memo || '').trim().slice(0,500);
  if (!Number.isSafeInteger(amount) || amount <= 0 || !reference || !memo) return reply.code(400).send({error:'INVALID_MANUAL_PAYOUT'});
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const seller = await client.query('SELECT seller_id,verified FROM seller_profiles WHERE seller_id=$1 FOR UPDATE',[request.params.id]);
    if (!seller.rowCount || !seller.rows[0].verified) throw httpError(403,'VERIFIED_SELLER_REQUIRED');
    const duplicate = await client.query("SELECT id FROM seller_ledger WHERE type='MANUAL_PAYOUT' AND settlement_reference=$1 FOR UPDATE",[reference]);
    if (duplicate.rowCount) throw httpError(409,'SETTLEMENT_REFERENCE_ALREADY_USED');
    const balance = await client.query("SELECT COALESCE(SUM(CASE WHEN type='SALE' THEN amount_paise WHEN type IN ('REFUND','REVERSAL','PAYOUT','MANUAL_PAYOUT') THEN -amount_paise ELSE 0 END),0)::bigint AS available_paise FROM seller_ledger WHERE seller_id=$1",[request.params.id]);
    const available = Number(balance.rows[0].available_paise);
    if (amount > available) throw httpError(409,'PAYOUT_EXCEEDS_AVAILABLE_BALANCE');
    const entry = await client.query("INSERT INTO seller_ledger(seller_id,order_id,amount_paise,type,settlement_reference,settlement_memo,settled_by) VALUES($1,NULL,$2,'MANUAL_PAYOUT',$3,$4,$5) RETURNING id,seller_id,amount_paise,type,settlement_reference,settlement_memo,settled_by,created_at",[request.params.id,amount,reference,memo,request.user.sub]);
    await audit(client,request.user,'SELLER',request.params.id,'MANUAL_PAYOUT_RECORDED',{amountPaise:amount,reference});
    await client.query('COMMIT');
    return {payout:entry.rows[0],availableAfterPaise:available-amount};
  } catch(error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
});
app.post('/v1/orders/:id/return', { preHandler: requireRole('BUYER') }, async (request, reply) => { if (!pool) return reply.code(503).send({ error: 'DATABASE_NOT_CONFIGURED' }); const reason = String(request.body?.reason || 'RETURN_REQUESTED').trim().slice(0,200); const details = String(request.body?.details || '').trim().slice(0,3000); const order = await pool.query('SELECT id,status FROM orders WHERE id=$1 AND buyer_id=$2', [request.params.id, request.user.sub]); if (!order.rowCount) return reply.code(404).send({ error: 'ORDER_NOT_FOUND' }); if (!['DELIVERED','SHIPPED','OUT_FOR_DELIVERY'].includes(normalizeStatus(order.rows[0].status))) return reply.code(409).send({ error: 'RETURN_NOT_ALLOWED' }); try { const result = await pool.query('INSERT INTO order_disputes(id,order_id,buyer_id,reason,details) VALUES($1,$2,$3,$4,$5) RETURNING id,order_id,reason,details,status,created_at', [randomUUID(),request.params.id,request.user.sub,reason,details]); await audit(pool,request.user,'ORDER',request.params.id,'RETURN_REQUESTED',{reason}); return reply.code(201).send(result.rows[0]); } catch (error) { if (error.code === '23505') return reply.code(409).send({ error: 'OPEN_RETURN_EXISTS' }); throw error; } });
app.post('/v1/admin/orders/:id/refund', { preHandler: requireRole('ADMIN') }, async (request, reply) => { if (!pool || !razorpay) return reply.code(503).send({ error: 'PAYMENTS_NOT_CONFIGURED' }); const order = await pool.query('SELECT id,total_paise,gateway_payment_id,payment_status,status FROM orders WHERE id=$1', [request.params.id]); if (!order.rowCount) return reply.code(404).send({ error: 'ORDER_NOT_FOUND' }); const o = order.rows[0]; if (o.payment_status !== 'CAPTURED' || !o.gateway_payment_id) return reply.code(409).send({ error: 'ORDER_NOT_REFUNDABLE' }); const amount = request.body?.amountPaise === undefined ? Number(o.total_paise) : Number(request.body.amountPaise); if (!Number.isInteger(amount) || amount <= 0 || amount > Number(o.total_paise)) return reply.code(400).send({ error: 'INVALID_REFUND_AMOUNT' }); const refund = await razorpay.payments.refund(o.gateway_payment_id, { amount }); const client = await pool.connect(); try { await client.query('BEGIN'); await client.query('UPDATE orders SET refund_status=$1,payment_status=CASE WHEN $2=$3 THEN \'REFUNDED\' ELSE payment_status END,refunded_at=CASE WHEN $2=$3 THEN now() ELSE refunded_at END,status=CASE WHEN $2=$3 AND status<>\'DELIVERED\' THEN \'REFUNDED\' ELSE status END,updated_at=now() WHERE id=$4', [amount === Number(o.total_paise) ? 'PROCESSED' : 'PARTIAL', amount, Number(o.total_paise), request.params.id]); await client.query('INSERT INTO seller_ledger(seller_id,order_id,amount_paise,type,gateway_transfer_id) SELECT seller_id,order_id,LEAST(seller_amount_paise,$1),\'REFUND\',$2 FROM order_lines WHERE order_id=$3', [amount, refund.id, request.params.id]); await audit(client,request.user,'ORDER',request.params.id,'REFUND_PROCESSED',{refundId:refund.id,amountPaise:amount}); await client.query('COMMIT'); } catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); } return { orderId: request.params.id, refundId: refund.id, amountPaise: amount, refundStatus: amount === Number(o.total_paise) ? 'PROCESSED' : 'PARTIAL' }; });
app.get('/v1/admin/sellers', { preHandler: requireRole('ADMIN') }, async (request, reply) => { if (!pool) return reply.code(503).send({ error: 'DATABASE_NOT_CONFIGURED' }); return (await pool.query('SELECT s.seller_id,u.email,u.display_name,s.phone,s.verified,s.payout_account_ready,s.gateway_account_id FROM seller_profiles s JOIN users u ON u.id=s.seller_id ORDER BY s.created_at DESC')).rows; });
app.post('/v1/admin/sellers/:id/verify', { preHandler: requireRole('ADMIN') }, async (request, reply) => { if (!pool) return reply.code(503).send({ error: 'DATABASE_NOT_CONFIGURED' }); const verified = Boolean(request.body?.verified); const result = await pool.query('UPDATE seller_profiles SET verified=$1,verified_at=CASE WHEN $1 THEN now() ELSE NULL END,verified_by=CASE WHEN $1 THEN $3 ELSE NULL END WHERE seller_id=$2 RETURNING seller_id,verified,verified_at,verified_by,payout_account_ready', [verified, request.params.id, request.user.sub]); if (!result.rowCount) return reply.code(404).send({ error: 'SELLER_NOT_FOUND' }); await audit(pool, request.user, 'SELLER', request.params.id, verified ? 'VERIFIED' : 'UNVERIFIED'); return result.rows[0]; });
app.get('/v1/checkout/options', { preHandler: requireRole('BUYER') }, async (request, reply) => {
  const codEnabled = String(process.env.AARVO_COD_ENABLED || '').toLowerCase() === 'true';
  const testCheckout = String(process.env.AARVO_TEST_CHECKOUT || '').toLowerCase() === 'true';
  return {
    paymentMethods: ['RAZORPAY', ...(codEnabled ? ['COD'] : [])],
    codEnabled,
    razorpayEnabled: Boolean(razorpay),
    paymentMode: testCheckout ? 'TEST' : 'LIVE',
    livePaymentReady: Boolean(razorpay && !testCheckout)
  };
});
app.post('/v1/orders', { preHandler: requireRole('BUYER') }, async (request, reply) => {
  if (!pool) return reply.code(503).send({ error: 'DATABASE_NOT_CONFIGURED' });
  const testCheckout = String(process.env.AARVO_TEST_CHECKOUT || '').toLowerCase() === 'true';
  const codEnabled = String(process.env.AARVO_COD_ENABLED || '').toLowerCase() === 'true';
  const paymentMethod = String(request.body?.paymentMethod || 'RAZORPAY').trim().toUpperCase();
  // Public website checkout must never create a fake paid order in test mode.
  if (String(request.body?.clientPlatform || '').toUpperCase() === 'WEB' && testCheckout) {
    return reply.code(503).send({ error: 'LIVE_PAYMENTS_NOT_CONFIGURED' });
  }
  if (!['RAZORPAY', 'COD'].includes(paymentMethod)) return reply.code(400).send({ error: 'INVALID_PAYMENT_METHOD' });
  if (paymentMethod === 'COD' && !codEnabled) return reply.code(403).send({ error: 'COD_DISABLED' });
  if (paymentMethod === 'RAZORPAY' && !razorpay && !testCheckout) return reply.code(503).send({ error: 'PAYMENTS_NOT_CONFIGURED' });
  const idempotencyKey = String(request.headers['idempotency-key'] || request.body?.idempotencyKey || '').trim();
  if (idempotencyKey.length < 8 || idempotencyKey.length > 128) return reply.code(400).send({ error: 'IDEMPOTENCY_KEY_REQUIRED' });
  const existing = await pool.query('SELECT id,total_paise,gateway_order_id,payment_status,status,payment_method FROM orders WHERE buyer_id=$1 AND idempotency_key=$2', [request.user.sub, idempotencyKey]);
  if (existing.rowCount) {
    const o = existing.rows[0];
    if (o.payment_method !== paymentMethod) return reply.code(409).send({ error: 'IDEMPOTENCY_PAYMENT_METHOD_MISMATCH' });
    return { orderId:o.id,amountPaise:o.total_paise,currency:'INR',...(o.gateway_order_id ? {gatewayOrderId:o.gateway_order_id,keyId:process.env.RAZORPAY_KEY_ID} : {}),paymentStatus:o.payment_status,status:o.status,paymentMethod:o.payment_method,paymentMode:o.payment_method==='COD'?'COD':(testCheckout?'TEST':'RAZORPAY'),idempotentReplay:true };
  }
  const { items, address } = request.body || {};
  if (!Array.isArray(items) || items.length < 1 || items.length > 50 || badAddress(address)) return reply.code(400).send({ error: 'INVALID_ORDER' });
  const normalized = items.map(x => ({productId:Number(x.productId),quantity:Number(x.quantity)}));
  if (normalized.some(x => !Number.isInteger(x.productId) || !Number.isInteger(x.quantity) || x.quantity < 1 || x.quantity > 100)) return reply.code(400).send({ error:'INVALID_ORDER_ITEMS' });
  const merged = new Map();
  for (const item of normalized) merged.set(item.productId, (merged.get(item.productId) || 0) + item.quantity);
  const ids = [...merged.keys()].sort((a,b) => a-b);
  const orderId = randomUUID();
  let gatewayOrder = null;
  let preflightTotal = null;
  if (paymentMethod === 'RAZORPAY' && !testCheckout) {
    const preflight = await pool.query(
      'SELECT id,price_paise,delivery_fee_paise,online_payment_enabled,cod_enabled,stock_quantity,is_published FROM products WHERE id=ANY($1::bigint[])',
      [ids]
    );
    if (preflight.rowCount !== ids.length) return reply.code(409).send({ error: 'PRODUCT_CHANGED' });
    let preflightSubtotal = 0, preflightSellerDelivery = 0;
    for (const product of preflight.rows) {
      const qty = merged.get(Number(product.id));
      if (!product.is_published || Number(product.stock_quantity) < qty) return reply.code(409).send({ error: `INSUFFICIENT_STOCK:${product.id}` });
      if (product.online_payment_enabled === false) return reply.code(409).send({ error: `ONLINE_PAYMENT_NOT_AVAILABLE:${product.id}` });
      preflightSubtotal += Number(product.price_paise) * qty;
      preflightSellerDelivery += Number(product.delivery_fee_paise || 0) * qty;
    }
    preflightTotal = preflightSubtotal + DELIVERY_FEE_PAISE + preflightSellerDelivery
      + Math.floor(preflightSubtotal * PLATFORM_FEE_BPS / 10000);
    // Razorpay is an external network call: create its order before opening the
    // PostgreSQL transaction so row locks and pool connections are not held.
    gatewayOrder = await razorpay.orders.create({ amount: preflightTotal, currency: 'INR', receipt: orderId });
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const duplicate = await client.query('SELECT id,total_paise,gateway_order_id,payment_status,status,payment_method FROM orders WHERE buyer_id=$1 AND idempotency_key=$2 FOR UPDATE', [request.user.sub,idempotencyKey]);
    if (duplicate.rowCount) {
      await client.query('COMMIT');
      const o = duplicate.rows[0];
      if (o.payment_method !== paymentMethod) return reply.code(409).send({ error:'IDEMPOTENCY_PAYMENT_METHOD_MISMATCH' });
      return { orderId:o.id,amountPaise:o.total_paise,currency:'INR',...(o.gateway_order_id ? {gatewayOrderId:o.gateway_order_id,keyId:process.env.RAZORPAY_KEY_ID} : {}),paymentStatus:o.payment_status,status:o.status,paymentMethod:o.payment_method,paymentMode:o.payment_method==='COD'?'COD':(testCheckout?'TEST':'RAZORPAY'),idempotentReplay:true };
    }
    const products = await client.query('SELECT id,seller_id,price_paise,delivery_fee_paise,warranty_period_months,guarantee_period_months,online_payment_enabled,cod_enabled,stock_quantity,is_published FROM products WHERE id=ANY($1::bigint[]) FOR UPDATE', [ids]);
    if (products.rowCount !== ids.length) throw httpError(409,'PRODUCT_CHANGED');
    let subtotal = 0, sellerDeliveryFee = 0;
    for (const p of products.rows) {
      const qty = merged.get(Number(p.id));
      if (!p.is_published || p.stock_quantity < qty) throw httpError(409,`INSUFFICIENT_STOCK:${p.id}`);
      if (paymentMethod === 'COD' && p.cod_enabled === false) throw httpError(409,`COD_NOT_AVAILABLE:${p.id}`);
      if (paymentMethod === 'RAZORPAY' && p.online_payment_enabled === false) throw httpError(409,`ONLINE_PAYMENT_NOT_AVAILABLE:${p.id}`);
      subtotal += Number(p.price_paise)*qty;
      sellerDeliveryFee += Number(p.delivery_fee_paise || 0)*qty;
    }
    const platformFee = Math.floor(subtotal*PLATFORM_FEE_BPS/10000);
    const totalDeliveryFee = DELIVERY_FEE_PAISE + sellerDeliveryFee;
    const total = subtotal + totalDeliveryFee + platformFee;
    if (paymentMethod === 'RAZORPAY' && !testCheckout && total !== preflightTotal) {
      throw httpError(409, 'CART_CHANGED_RETRY_CHECKOUT');
    }
    if (paymentMethod === 'RAZORPAY' && testCheckout) gatewayOrder = { id: `TEST_${orderId}` };
    const initialPaymentStatus = paymentMethod === 'COD' ? 'COD_PENDING' : (testCheckout ? 'CAPTURED' : 'CREATED');
    const initialOrderStatus = paymentMethod === 'COD' ? 'CONFIRMED' : (testCheckout ? 'PAID' : 'PENDING_PAYMENT');
    await client.query("INSERT INTO orders(id,buyer_id,subtotal_paise,delivery_fee_paise,platform_fee_paise,total_paise,payment_status,status,address_json,gateway_order_id,payment_expires_at,idempotency_key,payment_method) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,CASE WHEN $7='CREATED' THEN now()+($11 * interval '1 minute') ELSE NULL END,$12,$13)", [orderId,request.user.sub,subtotal,totalDeliveryFee,platformFee,total,initialPaymentStatus,initialOrderStatus,JSON.stringify(address),gatewayOrder?.id || null,PAYMENT_WINDOW_MINUTES,idempotencyKey,paymentMethod]);
    for (const p of products.rows) {
      const qty = merged.get(Number(p.id)), lineTotal = Number(p.price_paise) * qty;
      const sellerAmount = lineTotal - Math.floor(lineTotal * PLATFORM_FEE_BPS / 10000);
      await client.query('INSERT INTO order_lines(order_id,product_id,seller_id,quantity,unit_price_paise,seller_amount_paise) VALUES($1,$2,$3,$4,$5,$6)', [orderId,p.id,p.seller_id,qty,p.price_paise,sellerAmount]);
      await client.query('UPDATE products SET stock_quantity=stock_quantity-$1,updated_at=now() WHERE id=$2', [qty,p.id]);
    }
    await audit(client,request.user,'ORDER',''+orderId,'CREATED',{totalPaise:total,paymentMethod});
    await client.query('COMMIT');
    return reply.code(201).send({orderId,amountPaise:total,currency:'INR',...(gatewayOrder ? {gatewayOrderId:gatewayOrder.id,keyId:process.env.RAZORPAY_KEY_ID || ''} : {}),paymentStatus:initialPaymentStatus,status:initialOrderStatus,paymentMethod,paymentMode:paymentMethod==='COD'?'COD':(testCheckout?'TEST':'RAZORPAY'),paymentExpiresInMinutes:paymentMethod==='COD'||testCheckout?0:PAYMENT_WINDOW_MINUTES});
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23505') {
      const duplicate = await pool.query('SELECT id,total_paise,gateway_order_id,payment_status,status,payment_method FROM orders WHERE buyer_id=$1 AND idempotency_key=$2', [request.user.sub,idempotencyKey]);
      if (duplicate.rowCount) {
        const o = duplicate.rows[0];
        if (o.payment_method !== paymentMethod) return reply.code(409).send({error:'IDEMPOTENCY_PAYMENT_METHOD_MISMATCH'});
        return {orderId:o.id,amountPaise:o.total_paise,currency:'INR',...(o.gateway_order_id?{gatewayOrderId:o.gateway_order_id,keyId:process.env.RAZORPAY_KEY_ID}:{}),paymentStatus:o.payment_status,status:o.status,paymentMethod:o.payment_method,paymentMode:o.payment_method==='COD'?'COD':(testCheckout?'TEST':'RAZORPAY'),idempotentReplay:true};
      }
    }
    throw error;
  } finally { client.release(); }
});
const orderQuery=`SELECT o.*,COALESCE(json_agg(json_build_object('productId',ol.product_id,'sellerId',ol.seller_id,'quantity',ol.quantity,'unitPricePaise',ol.unit_price_paise,'sellerAmountPaise',ol.seller_amount_paise)) FILTER (WHERE ol.order_id IS NOT NULL),'[]') AS items FROM orders o LEFT JOIN order_lines ol ON ol.order_id=o.id WHERE o.id=$1`;
app.get('/v1/orders',{preHandler:requireRole('BUYER')},async(request,reply)=>{if(!pool)return reply.code(503).send({error:'DATABASE_NOT_CONFIGURED'});return(await pool.query(`SELECT o.id,o.subtotal_paise,o.delivery_fee_paise,o.platform_fee_paise,o.total_paise,o.payment_method,o.cod_collected_at,o.cod_collection_reference,o.payment_status,o.status,o.address_json,o.gateway_order_id,o.gateway_payment_id,o.tracking_json,o.payment_expires_at,o.cancelled_at,o.cancel_reason,o.created_at,o.updated_at FROM orders o WHERE o.buyer_id=$1 ORDER BY o.created_at DESC`,[request.user.sub])).rows;});
app.get('/v1/orders/:id',{preHandler:requireAuth},async(request,reply)=>{if(!pool)return reply.code(503).send({error:'DATABASE_NOT_CONFIGURED'});let result;if(request.user.role==='ADMIN')result=await pool.query(`${orderQuery} GROUP BY o.id`,[request.params.id]);else{const ownership=request.user.role==='BUYER'?'o.buyer_id=$2':'EXISTS (SELECT 1 FROM order_lines x WHERE x.order_id=o.id AND x.seller_id=$2)';result=await pool.query(`${orderQuery} AND ${ownership} GROUP BY o.id`,[request.params.id,request.user.sub]);}if(!result.rowCount)return reply.code(404).send({error:'ORDER_NOT_FOUND'});return result.rows[0];});
app.post('/v1/payments/verify', { preHandler: requireRole('BUYER') }, async (request, reply) => {
  if (!pool || !razorpay || !process.env.RAZORPAY_KEY_SECRET) return reply.code(503).send({ error: 'PAYMENTS_NOT_CONFIGURED' });
  const { orderId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = request.body || {};
  if (!orderId || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) return reply.code(400).send({ error: 'INVALID_PAYMENT' });

  // Read and verify the order and payment with Razorpay before opening a SQL
  // transaction. The transaction below re-locks and revalidates local state.
  const preview = await pool.query(
    'SELECT id,total_paise,gateway_order_id,payment_status,status,payment_expires_at FROM orders WHERE id=$1 AND buyer_id=$2',
    [orderId, request.user.sub]
  );
  if (!preview.rowCount) return reply.code(404).send({ error: 'ORDER_NOT_FOUND' });
  const previewOrder = preview.rows[0];
  if (previewOrder.gateway_order_id !== razorpayOrderId) return reply.code(400).send({ error: 'PAYMENT_ORDER_MISMATCH' });
  const expected = createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(`${previewOrder.gateway_order_id}|${razorpayPaymentId}`).digest('hex');
  if (!safeSignatureEqual(expected, razorpaySignature)) return reply.code(400).send({ error: 'INVALID_PAYMENT_SIGNATURE' });
  if (previewOrder.payment_status === 'CAPTURED') return { orderId, paymentStatus: 'CAPTURED', status: previewOrder.status };
  if (previewOrder.payment_expires_at && new Date(previewOrder.payment_expires_at).getTime() <= Date.now()) {
    return reply.code(409).send({ error: 'PAYMENT_WINDOW_EXPIRED' });
  }

  const payment = await razorpay.payments.fetch(razorpayPaymentId);
  if (payment.order_id !== previewOrder.gateway_order_id || Number(payment.amount) !== Number(previewOrder.total_paise)) {
    return reply.code(400).send({ error: 'PAYMENT_DETAILS_MISMATCH' });
  }
  if (!['authorized', 'captured'].includes(payment.status)) return reply.code(400).send({ error: 'PAYMENT_NOT_SUCCESSFUL' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(
      'SELECT id,total_paise,gateway_order_id,payment_status,status,payment_expires_at FROM orders WHERE id=$1 AND buyer_id=$2 FOR UPDATE',
      [orderId, request.user.sub]
    );
    if (!result.rowCount) throw httpError(404, 'ORDER_NOT_FOUND');
    const order = result.rows[0];
    if (order.gateway_order_id !== razorpayOrderId) throw httpError(400, 'PAYMENT_ORDER_MISMATCH');
    if (order.payment_status === 'CAPTURED') {
      await client.query('COMMIT');
      return { orderId, paymentStatus: 'CAPTURED', status: order.status };
    }
    if (order.payment_expires_at && new Date(order.payment_expires_at).getTime() <= Date.now()) {
      throw httpError(409, 'PAYMENT_WINDOW_EXPIRED');
    }
    if (payment.order_id !== order.gateway_order_id || Number(payment.amount) !== Number(order.total_paise)) {
      throw httpError(400, 'PAYMENT_DETAILS_MISMATCH');
    }
    await client.query(
      'UPDATE orders SET payment_status=$1,status=$2,gateway_payment_id=$3,payment_expires_at=NULL,updated_at=now() WHERE id=$4',
      ['CAPTURED', 'PAID', razorpayPaymentId, orderId]
    );
    await client.query("INSERT INTO seller_ledger(seller_id,order_id,amount_paise,type) SELECT seller_id,order_id,seller_amount_paise,'SALE' FROM order_lines WHERE order_id=$1 AND NOT EXISTS (SELECT 1 FROM seller_ledger sl WHERE sl.order_id=order_lines.order_id AND sl.seller_id=order_lines.seller_id AND sl.type='SALE')", [orderId]);
    await audit(client, request.user, 'ORDER', orderId, 'PAYMENT_CAPTURED', { paymentId: razorpayPaymentId });
    await client.query('COMMIT');
    return { orderId, paymentStatus: 'CAPTURED', status: 'PAID' };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
});
app.post('/v1/orders/:id/cancel',{preHandler:requireRole('BUYER')},async(request,reply)=>{if(!pool)return reply.code(503).send({error:'DATABASE_NOT_CONFIGURED'});const client=await pool.connect();try{await client.query('BEGIN');const order=await client.query('SELECT id,payment_status,status,payment_method FROM orders WHERE id=$1 AND buyer_id=$2 FOR UPDATE',[request.params.id,request.user.sub]);if(!order.rowCount)throw httpError(404,'ORDER_NOT_FOUND');const isCod=order.rows[0].payment_method==='COD';if(isCod ? order.rows[0].status!=='CONFIRMED' : order.rows[0].status!=='PENDING_PAYMENT')throw httpError(409,'ORDER_CANNOT_BE_CANCELLED');const reason=String(request.body?.reason||'BUYER_CANCELLED').slice(0,250);const lines=await client.query('SELECT product_id,quantity FROM order_lines WHERE order_id=$1',[request.params.id]);for(const line of lines.rows)await client.query('UPDATE products SET stock_quantity=stock_quantity+$1,updated_at=now() WHERE id=$2',[line.quantity,line.product_id]);const cancelPaymentStatus=isCod?'COD_CANCELLED':'FAILED';await client.query('UPDATE orders SET status=$1,payment_status=$2,payment_expires_at=NULL,cancelled_at=now(),cancel_reason=$3,updated_at=now() WHERE id=$4',['CANCELLED',cancelPaymentStatus,reason,request.params.id]);await audit(client,request.user,'ORDER',request.params.id,'CANCELLED',{reason,paymentMethod:order.rows[0].payment_method});await client.query('COMMIT');return{orderId:request.params.id,status:'CANCELLED',paymentStatus:cancelPaymentStatus};}catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}});
const transitionMap={PAID:['PACKED','CANCELLED'],CONFIRMED:['PACKED','CANCELLED'],PACKED:['SHIPPED','CANCELLED'],SHIPPED:['OUT_FOR_DELIVERY','DELIVERED'],OUT_FOR_DELIVERY:['DELIVERED'],DELIVERED:[]};
app.post('/v1/orders/:id/tracking',{preHandler:requireAuth},async(request,reply)=>{if(!pool)return reply.code(503).send({error:'DATABASE_NOT_CONFIGURED'});if(!['SELLER','ADMIN'].includes(request.user.role))return reply.code(403).send({error:'SELLER_OR_ADMIN_REQUIRED'});const nextStatus=normalizeStatus(request.body?.status),carrier=String(request.body?.carrier||'').slice(0,100),trackingNumber=String(request.body?.trackingNumber||'').slice(0,150),note=String(request.body?.note||'').slice(0,500);if(!['PACKED','SHIPPED','OUT_FOR_DELIVERY','DELIVERED','CANCELLED'].includes(nextStatus))return reply.code(400).send({error:'INVALID_TRACKING_STATUS'});const client=await pool.connect();try{await client.query('BEGIN');const order=await client.query(`SELECT o.id,o.status,COALESCE((SELECT sp.pickup_city FROM order_lines ol JOIN seller_profiles sp ON sp.seller_id=ol.seller_id WHERE ol.order_id=o.id LIMIT 1),'') AS pickup_city FROM orders o WHERE o.id=$1 AND (${request.user.role==='ADMIN'?'TRUE':'EXISTS (SELECT 1 FROM order_lines x WHERE x.order_id=o.id AND x.seller_id=$2)'}) FOR UPDATE`,request.user.role==='ADMIN'?[request.params.id]:[request.params.id,request.user.sub]);if(!order.rowCount)throw httpError(404,'ORDER_NOT_FOUND');const current=normalizeStatus(order.rows[0].status);if(nextStatus==='PACKED'&&request.user.role==='SELLER'){const prior=await client.query("SELECT 1 FROM delivery_events WHERE order_id=$1 AND actor_id=$2 AND status='PACKED' LIMIT 1",[request.params.id,request.user.sub]);if(prior.rowCount)throw httpError(409,'SELLER_ALREADY_MARKED_PACKED');if(!['PAID','CONFIRMED','PACKED'].includes(current))throw httpError(409,'INVALID_ORDER_TRANSITION');}else if(nextStatus!=='CANCELLED'&&!(transitionMap[current]||[]).includes(nextStatus))throw httpError(409,'INVALID_ORDER_TRANSITION');if(nextStatus==='CANCELLED'&&!['PAID','PACKED','SHIPPED'].includes(current))throw httpError(409,'ORDER_CANNOT_BE_CANCELLED');if(nextStatus==='SHIPPED'&&request.user.role==='SELLER'){const counts=await client.query("SELECT COUNT(DISTINCT seller_id)::int AS total,(SELECT COUNT(DISTINCT actor_id)::int FROM delivery_events WHERE order_id=$1 AND status='PACKED' AND actor_id IS NOT NULL) AS packed FROM order_lines WHERE order_id=$1",[request.params.id]);if(Number(counts.rows[0].packed)<Number(counts.rows[0].total))throw httpError(409,'ORDER_SELLERS_NOT_ALL_PACKED');}const tracking={status:nextStatus,carrier,trackingNumber,note,updatedAt:new Date().toISOString()};await client.query('UPDATE orders SET status=$1,tracking_json=$2,updated_at=now() WHERE id=$3',[nextStatus,JSON.stringify(tracking),request.params.id]);
if(nextStatus==='PACKED') {
  // AARVO uses third-party delivery only. Do not create an internal rider assignment.
}
await client.query('INSERT INTO delivery_events(order_id,status,tracking_code,carrier,note,actor_id) VALUES($1,$2,$3,$4,$5,$6)',[request.params.id,nextStatus,trackingNumber,carrier,note,request.user.sub]);await audit(client,request.user,'ORDER',request.params.id,'STATUS_CHANGED',{from:current,to:nextStatus,tracking});await client.query('COMMIT');
if(nextStatus==='PACKED') {
  const queued=await enqueueSellerShipment({pool,orderId:request.params.id,sellerId:request.user.role==='SELLER'?request.user.sub:null});
  return {orderId:request.params.id,status:nextStatus,tracking,delivery:{mode:'THIRD_PARTY',status:queued.queued?'QUEUED':'PENDING',job:queued.job||null}};
}
return{orderId:request.params.id,status:nextStatus,tracking};}catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}});
app.get('/v1/orders/:id/tracking',{preHandler:requireAuth},async(request,reply)=>{if(!pool)return reply.code(503).send({error:'DATABASE_NOT_CONFIGURED'});const ownership=request.user.role==='ADMIN'?'TRUE':request.user.role==='BUYER'?'o.buyer_id=$2':'EXISTS (SELECT 1 FROM order_lines x WHERE x.order_id=o.id AND x.seller_id=$2)';const params=request.user.role==='ADMIN'?[request.params.id]:[request.params.id,request.user.sub];const order=await pool.query(`SELECT o.id FROM orders o WHERE o.id=$1 AND ${ownership}`,params);if(!order.rowCount)return reply.code(404).send({error:'ORDER_NOT_FOUND'});return(await pool.query('SELECT id,status,tracking_code,carrier,note,actor_id,created_at FROM delivery_events WHERE order_id=$1 ORDER BY created_at ASC',[request.params.id])).rows;});
app.post('/v1/orders/:id/reviews',{preHandler:requireRole('BUYER')},async(request,reply)=>{if(!pool)return reply.code(503).send({error:'DATABASE_NOT_CONFIGURED'});const rating=Number(request.body?.rating),reviewText=String(request.body?.reviewText||'').trim().slice(0,2000),productId=Number(request.body?.productId);if(!Number.isInteger(productId)||!Number.isInteger(rating)||rating<1||rating>5)return reply.code(400).send({error:'INVALID_REVIEW'});const client=await pool.connect();try{await client.query('BEGIN');const order=await client.query('SELECT id FROM orders WHERE id=$1 AND buyer_id=$2 AND status=\'DELIVERED\'',[request.params.id,request.user.sub]);if(!order.rowCount)throw httpError(409,'ORDER_NOT_DELIVERED');const line=await client.query('SELECT product_id FROM order_lines WHERE order_id=$1 AND product_id=$2',[request.params.id,productId]);if(!line.rowCount)throw httpError(400,'PRODUCT_NOT_IN_ORDER');const inserted=await client.query('INSERT INTO product_reviews(product_id,buyer_id,order_id,rating,review_text) VALUES($1,$2,$3,$4,$5) ON CONFLICT (product_id,buyer_id,order_id) DO UPDATE SET rating=EXCLUDED.rating,review_text=EXCLUDED.review_text RETURNING id,product_id,rating,review_text,created_at',[productId,request.user.sub,request.params.id,rating,reviewText]);await client.query('UPDATE products SET rating=(SELECT ROUND(AVG(rating)::numeric,1) FROM product_reviews WHERE product_id=$1) WHERE id=$1',[productId]);await audit(client,request.user,'REVIEW',inserted.rows[0].id,'UPSERTED',{productId,orderId:request.params.id});await client.query('COMMIT');return reply.code(201).send(inserted.rows[0]);}catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}});
app.post('/v1/orders/:id/disputes',{preHandler:requireRole('BUYER')},async(request,reply)=>{if(!pool)return reply.code(503).send({error:'DATABASE_NOT_CONFIGURED'});const reason=String(request.body?.reason||'').trim().slice(0,200),details=String(request.body?.details||'').trim().slice(0,3000);if(!reason)return reply.code(400).send({error:'DISPUTE_REASON_REQUIRED'});const order=await pool.query('SELECT id,status FROM orders WHERE id=$1 AND buyer_id=$2',[request.params.id,request.user.sub]);if(!order.rowCount)return reply.code(404).send({error:'ORDER_NOT_FOUND'});if(!['PAID','PACKED','SHIPPED','OUT_FOR_DELIVERY','DELIVERED'].includes(normalizeStatus(order.rows[0].status)))return reply.code(409).send({error:'DISPUTE_NOT_ALLOWED'});try{const result=await pool.query('INSERT INTO order_disputes(id,order_id,buyer_id,reason,details) VALUES($1,$2,$3,$4,$5) RETURNING id,order_id,reason,details,status,created_at',[randomUUID(),request.params.id,request.user.sub,reason,details]);await audit(pool,request.user,'ORDER',request.params.id,'DISPUTE_OPENED',{reason});return reply.code(201).send(result.rows[0]);}catch(error){if(error.code==='23505')return reply.code(409).send({error:'OPEN_DISPUTE_EXISTS'});throw error;}});
app.get('/v1/admin/disputes',{preHandler:requireRole('ADMIN')},async(request,reply)=>{if(!pool)return reply.code(503).send({error:'DATABASE_NOT_CONFIGURED'});return(await pool.query(`SELECT d.*,u.email,u.display_name FROM order_disputes d JOIN users u ON u.id=d.buyer_id ORDER BY d.created_at DESC LIMIT 200`)).rows;});
app.post('/v1/admin/disputes/:id/resolve',{preHandler:requireRole('ADMIN')},async(request,reply)=>{if(!pool)return reply.code(503).send({error:'DATABASE_NOT_CONFIGURED'});const status=normalizeStatus(request.body?.status),resolution=String(request.body?.resolution||'').slice(0,2000);if(!['RESOLVED','REJECTED','UNDER_REVIEW'].includes(status))return reply.code(400).send({error:'INVALID_DISPUTE_STATUS'});const result=await pool.query('UPDATE order_disputes SET status=$1,resolution=$2,updated_at=now() WHERE id=$3 RETURNING *',[status,resolution,request.params.id]);if(!result.rowCount)return reply.code(404).send({error:'DISPUTE_NOT_FOUND'});await audit(pool,request.user,'DISPUTE',request.params.id,'STATUS_CHANGED',{status});return result.rows[0];});
app.post('/v1/webhooks/razorpay',{config:{rawBody:true,rateLimit:{max:300,timeWindow:'1 minute'}}},async(request,reply)=>{if(!pool||!RAZORPAY_WEBHOOK_SECRET)return reply.code(503).send({error:'WEBHOOK_NOT_CONFIGURED'});const signature=request.headers['x-razorpay-signature'],eventId=request.headers['x-razorpay-event-id'];if(!signature||!eventId)return reply.code(400).send({error:'WEBHOOK_HEADERS_REQUIRED'});const raw=request.rawBody||'',expected=createHmac('sha256',RAZORPAY_WEBHOOK_SECRET).update(raw).digest('hex');if(!safeSignatureEqual(expected,signature))return reply.code(400).send({error:'INVALID_WEBHOOK_SIGNATURE'});const payload=request.body||{},event=String(payload.event||'');const client=await pool.connect();try{await client.query('BEGIN');const paymentEntity=payload?.payload?.payment?.entity,orderEntity=payload?.payload?.order?.entity,gatewayOrderId=paymentEntity?.order_id||orderEntity?.id,paymentId=paymentEntity?.id;const linked=gatewayOrderId?await client.query('SELECT id FROM orders WHERE gateway_order_id=$1',[gatewayOrderId]):{rowCount:0};const inserted=await client.query('INSERT INTO payment_events(event_id,order_id,event_type,payload) VALUES($1,$2,$3,$4) ON CONFLICT (event_id) DO NOTHING RETURNING event_id',[String(eventId),linked.rowCount?linked.rows[0].id:null,event,JSON.stringify(payload)]);if(!inserted.rowCount){await client.query('COMMIT');return{received:true,duplicate:true};}const captured=event==='payment.captured'||event==='order.paid'||paymentEntity?.status==='captured'||orderEntity?.status==='paid',failed=event==='payment.failed',refunded=event.startsWith('refund.')||event==='payment.refunded';if(gatewayOrderId){const order=await client.query('SELECT id,total_paise,payment_status,status,gateway_payment_id FROM orders WHERE gateway_order_id=$1 FOR UPDATE',[gatewayOrderId]);if(order.rowCount){const o=order.rows[0];if(captured&&paymentId&&Number(paymentEntity?.amount)===Number(o.total_paise)){await client.query('UPDATE orders SET payment_status=\'CAPTURED\',status=CASE WHEN status=\'PENDING_PAYMENT\' THEN \'PAID\' ELSE status END,gateway_payment_id=$1,payment_expires_at=NULL,updated_at=now() WHERE id=$2',[paymentId,o.id]);await client.query('INSERT INTO seller_ledger(seller_id,order_id,amount_paise,type) SELECT seller_id,order_id,seller_amount_paise,\'SALE\' FROM order_lines WHERE order_id=$1 AND NOT EXISTS (SELECT 1 FROM seller_ledger sl WHERE sl.order_id=order_lines.order_id AND sl.seller_id=order_lines.seller_id AND sl.type=\'SALE\')',[o.id]);}else if(failed&&o.payment_status!=='CAPTURED'&&o.status==='PENDING_PAYMENT'){const lines=await client.query('SELECT product_id,quantity FROM order_lines WHERE order_id=$1',[o.id]);for(const line of lines.rows)await client.query('UPDATE products SET stock_quantity=stock_quantity+$1,updated_at=now() WHERE id=$2',[line.quantity,line.product_id]);await client.query('UPDATE orders SET payment_status=\'FAILED\',status=\'CANCELLED\',payment_expires_at=NULL,updated_at=now() WHERE id=$1',[o.id]);}else if(refunded&&o.gateway_payment_id){await client.query('UPDATE orders SET payment_status=\'REFUNDED\',refund_status=\'PROCESSED\',refunded_at=now(),status=CASE WHEN status=\'DELIVERED\' THEN status ELSE \'REFUNDED\' END,updated_at=now() WHERE id=$1',[o.id]);await client.query('INSERT INTO seller_ledger(seller_id,order_id,amount_paise,type) SELECT seller_id,order_id,seller_amount_paise,\'REFUND\' FROM order_lines WHERE order_id=$1 AND NOT EXISTS (SELECT 1 FROM seller_ledger sl WHERE sl.order_id=order_lines.order_id AND sl.seller_id=order_lines.seller_id AND sl.type=\'REFUND\')',[o.id]);}}}await client.query('COMMIT');return{received:true};}catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}});
const expirePendingOrders=async()=>{if(!pool)return;const client=await pool.connect();try{await client.query('BEGIN');const expired=await client.query(`SELECT id FROM orders WHERE payment_status='CREATED' AND status='PENDING_PAYMENT' AND payment_expires_at IS NOT NULL AND payment_expires_at<=now() FOR UPDATE SKIP LOCKED LIMIT 50`);for(const order of expired.rows){const lines=await client.query('SELECT product_id,quantity FROM order_lines WHERE order_id=$1',[order.id]);for(const line of lines.rows)await client.query('UPDATE products SET stock_quantity=stock_quantity+$1,updated_at=now() WHERE id=$2',[line.quantity,line.product_id]);await client.query('UPDATE orders SET payment_status=\'FAILED\',status=\'CANCELLED\',payment_expires_at=NULL,cancel_reason=\'PAYMENT_EXPIRED\',cancelled_at=now(),updated_at=now() WHERE id=$1',[order.id]);await audit(client,null,'ORDER',order.id,'PAYMENT_EXPIRED');}await client.query('COMMIT');}catch(error){await client.query('ROLLBACK');app.log.error(error);}finally{client.release();}};setInterval(expirePendingOrders,60000).unref();

app.post('/v1/admin/orders/:id/assign-rider',{preHandler:requireRole('ADMIN')},async(request,reply)=>{if(!pool)return reply.code(503).send({error:'DATABASE_NOT_CONFIGURED'});const riderId=String(request.body?.riderId||'');const client=await pool.connect();try{await client.query('BEGIN');const rider=await client.query('SELECT rider_id,active FROM rider_profiles WHERE rider_id=$1',[riderId]);if(!rider.rowCount||!rider.rows[0].active)throw httpError(404,'RIDER_NOT_AVAILABLE');const order=await client.query('SELECT id,status FROM orders WHERE id=$1 FOR UPDATE',[request.params.id]);if(!order.rowCount)throw httpError(404,'ORDER_NOT_FOUND');if(!['PAID','PACKED','SHIPPED'].includes(normalizeStatus(order.rows[0].status)))throw httpError(409,'ORDER_NOT_READY_FOR_RIDER');await client.query("UPDATE delivery_assignments SET status='CANCELLED',updated_at=now() WHERE order_id=$1 AND status IN ('ASSIGNED','ACCEPTED','PICKED_UP','OUT_FOR_DELIVERY')",[request.params.id]);const a=await client.query("INSERT INTO delivery_assignments(order_id,rider_id,status) VALUES($1,$2,'ASSIGNED') RETURNING *",[request.params.id,riderId]);await client.query('INSERT INTO rider_notifications(rider_id,order_id,title,body) VALUES($1,$2,$3,$4)',[riderId,request.params.id,'New AARVO delivery','A new order has been assigned to you.']);await audit(client,request.user,'DELIVERY',a.rows[0].id,'RIDER_ASSIGNED',{riderId});await client.query('COMMIT');return a.rows[0];}catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}});
app.get('/v1/rider/assignments',{preHandler:requireRole('RIDER')},async(request,reply)=>{if(!pool)return reply.code(503).send({error:'DATABASE_NOT_CONFIGURED'});return(await pool.query("SELECT a.id,a.order_id,a.status,u.display_name AS buyer_name,u.phone AS buyer_phone,concat_ws(', ',o.address_json->>'line1',o.address_json->>'city',o.address_json->>'state',o.address_json->>'postalCode') AS address_line FROM delivery_assignments a JOIN orders o ON o.id=a.order_id JOIN users u ON u.id=o.buyer_id WHERE a.rider_id=$1 AND a.status<>'CANCELLED' ORDER BY a.updated_at DESC",[request.user.sub])).rows;});
app.get('/v1/rider/notifications',{preHandler:requireRole('RIDER')},async(request,reply)=>{if(!pool)return reply.code(503).send({error:'DATABASE_NOT_CONFIGURED'});return(await pool.query('SELECT id,order_id,title,body,read_at,created_at FROM rider_notifications WHERE rider_id=$1 ORDER BY created_at DESC LIMIT 100',[request.user.sub])).rows;});
app.post('/v1/rider/assignments/:id/status',{preHandler:requireRole('RIDER')},async(request,reply)=>{if(!pool)return reply.code(503).send({error:'DATABASE_NOT_CONFIGURED'});const next=normalizeStatus(request.body?.status),allowed={ASSIGNED:'ACCEPTED',ACCEPTED:'PICKED_UP',PICKED_UP:'OUT_FOR_DELIVERY',OUT_FOR_DELIVERY:'DELIVERED'};const client=await pool.connect();try{await client.query('BEGIN');const r=await client.query('SELECT a.*,o.status AS order_status FROM delivery_assignments a JOIN orders o ON o.id=a.order_id WHERE a.id=$1 AND a.rider_id=$2 FOR UPDATE',[request.params.id,request.user.sub]);if(!r.rowCount)throw httpError(404,'ASSIGNMENT_NOT_FOUND');const cur=normalizeStatus(r.rows[0].status);if(allowed[cur]!==next)throw httpError(409,'INVALID_RIDER_TRANSITION');const field={ACCEPTED:'accepted_at',PICKED_UP:'picked_up_at',DELIVERED:'delivered_at'}[next];const q=field?'UPDATE delivery_assignments SET status=$1,'+field+'=now(),updated_at=now() WHERE id=$2':'UPDATE delivery_assignments SET status=$1,updated_at=now() WHERE id=$2';await client.query(q,[next,request.params.id]);const currentOrderStatus=normalizeStatus(r.rows[0].order_status);const orderStatus=next==='ACCEPTED'?(currentOrderStatus==='SHIPPED'?'SHIPPED':'PACKED'):next==='PICKED_UP'?'OUT_FOR_DELIVERY':next==='OUT_FOR_DELIVERY'?'OUT_FOR_DELIVERY':'DELIVERED';await client.query('UPDATE orders SET status=$1,tracking_json=$2,updated_at=now() WHERE id=$3',[orderStatus,JSON.stringify({status:orderStatus,carrier:'AARVO Delivery',note:'Updated by assigned rider',updatedAt:new Date().toISOString()}),r.rows[0].order_id]);await client.query('INSERT INTO delivery_events(order_id,status,carrier,note,actor_id) VALUES($1,$2,$3,$4,$5)',[r.rows[0].order_id,orderStatus,'AARVO Delivery','Rider updated delivery status',request.user.sub]);await client.query('COMMIT');return{assignmentId:request.params.id,status:next,orderStatus};}catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}});


app.get('/v1/profile',{preHandler:requireRole('BUYER')},async(request,reply)=>{if(!pool)return reply.code(503).send({error:'DATABASE_NOT_CONFIGURED'});const r=await pool.query('SELECT id,email,display_name,phone,phone_verified,created_at FROM users WHERE id=$1',[request.user.sub]);if(!r.rowCount)return reply.code(404).send({error:'USER_NOT_FOUND'});return r.rows[0];});
app.put('/v1/profile',{preHandler:requireRole('BUYER')},async(request,reply)=>{if(!pool)return reply.code(503).send({error:'DATABASE_NOT_CONFIGURED'});const name=String(request.body?.displayName||'').trim().slice(0,120),email=String(request.body?.email||'').trim().toLowerCase().slice(0,200);if(!name)return reply.code(400).send({error:'DISPLAY_NAME_REQUIRED'});try{const r=await pool.query("UPDATE users SET display_name=$1,email=CASE WHEN $2='' THEN email ELSE $2 END WHERE id=$3 RETURNING id,email,display_name,phone,phone_verified,created_at",[name,email,request.user.sub]);await audit(pool,request.user,'USER',request.user.sub,'PROFILE_UPDATED');return r.rows[0];}catch(e){if(e.code==='23505')return reply.code(409).send({error:'EMAIL_ALREADY_REGISTERED'});throw e;}});
app.delete('/v1/account',{preHandler:requireAuth},async(request,reply)=>{if(!pool)return reply.code(503).send({error:'DATABASE_NOT_CONFIGURED'});const userId=request.user.sub;const client=await pool.connect();try{await client.query('BEGIN');const activeOrders=await client.query("SELECT id FROM orders WHERE buyer_id=$1 AND status IN ('PAID','CONFIRMED','PACKED','SHIPPED','OUT_FOR_DELIVERY') LIMIT 1",[userId]);if(activeOrders.rowCount)throw httpError(409,'ACTIVE_ORDERS_IN_PROGRESS');await client.query('DELETE FROM buyer_addresses WHERE buyer_id=$1',[userId]).catch(()=>{});await client.query('DELETE FROM cart_items WHERE buyer_id=$1',[userId]).catch(()=>{});await client.query("UPDATE users SET display_name='Deleted User',email=NULL,phone=concat('DEL_',id),password_hash='',phone_verified=false WHERE id=$1",[userId]);await audit(client,request.user,'USER',userId,'ACCOUNT_DELETED');await client.query('COMMIT');return{deleted:true};}catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}});
app.get('/v1/admin/orders',{preHandler:requireRole('ADMIN')},async(request,reply)=>{if(!pool)return reply.code(503).send({error:'DATABASE_NOT_CONFIGURED'});return(await pool.query(`SELECT o.id,o.buyer_id,u.display_name AS buyer_name,u.phone AS buyer_phone,o.total_paise,o.payment_method,o.cod_collected_at,o.cod_collection_reference,o.payment_status,o.status,o.tracking_json,o.created_at,
  (SELECT COUNT(DISTINCT ol.seller_id)::int FROM order_lines ol WHERE ol.order_id=o.id) AS seller_count,
  (SELECT COUNT(DISTINCT de.actor_id)::int FROM delivery_events de JOIN order_lines ol ON ol.order_id=de.order_id AND ol.seller_id=de.actor_id WHERE de.order_id=o.id AND de.status='PACKED') AS packed_seller_count,
  (SELECT COUNT(*)::int FROM third_party_delivery_jobs j WHERE j.order_id=o.id AND j.status IN ('PENDING','PROCESSING','RETRY')) AS active_shipment_jobs,
  (SELECT COUNT(*)::int FROM order_lines ol JOIN products p ON p.id=ol.product_id WHERE ol.order_id=o.id AND (p.package_length_cm IS NULL OR p.package_breadth_cm IS NULL OR p.package_height_cm IS NULL OR p.package_weight_kg IS NULL OR p.package_length_cm<=0 OR p.package_breadth_cm<=0 OR p.package_height_cm<=0 OR p.package_weight_kg<=0)) AS missing_package_items
  FROM orders o JOIN users u ON u.id=o.buyer_id ORDER BY o.created_at DESC LIMIT 300`)).rows;});
app.get('/v1/admin/riders',{preHandler:requireRole('ADMIN')},async(request,reply)=>{if(!pool)return reply.code(503).send({error:'DATABASE_NOT_CONFIGURED'});return(await pool.query('SELECT r.rider_id,u.display_name,r.phone,r.active,r.current_city FROM rider_profiles r JOIN users u ON u.id=r.rider_id ORDER BY r.created_at DESC')).rows;});
app.post('/v1/admin/riders',{preHandler:requireRole('ADMIN')},async(request,reply)=>{if(!pool||!JWT_SECRET)return reply.code(503).send({error:!pool?'DATABASE_NOT_CONFIGURED':'AUTH_NOT_CONFIGURED'});const name=String(request.body?.displayName||'').trim(),phone=normalizePhone(request.body?.phone),password=String(request.body?.password||'');if(!name||!phone||password.length<8)return reply.code(400).send({error:'INVALID_RIDER'});const client=await pool.connect();try{await client.query('BEGIN');const id=randomBytes(12).toString('hex');const u=await client.query("INSERT INTO users(id,display_name,password_hash,role,phone,phone_verified) VALUES($1,$2,$3,'RIDER',$4,true) RETURNING id,display_name,phone,role",[id,name,hashPassword(password),phone]);await client.query('INSERT INTO rider_profiles(rider_id,phone) VALUES($1,$2)',[id,phone]);await audit(client,request.user,'RIDER',id,'CREATED');await client.query('COMMIT');return{user:u.rows[0]};}catch(e){await client.query('ROLLBACK');if(e.code==='23505')return reply.code(409).send({error:'PHONE_ALREADY_REGISTERED'});throw e;}finally{client.release();}});


await registerThirdPartyDelivery({ app, pool, requireRole, audit });

app.setErrorHandler((error,request,reply)=>{request.log.error(error);const status=error.statusCode&&error.statusCode<500?error.statusCode:500;reply.code(status).send({error:status<500&&error.publicMessage?error.publicMessage:'INTERNAL_SERVER_ERROR'});
});
const port=Number(process.env.PORT||8080);await app.listen({port,host:'0.0.0.0'});