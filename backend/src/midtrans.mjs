import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Load .env file if present (zero external dotenv dependency).
 */
export function loadEnvFile() {
  const candidates = [
    process.env.VR_ENV_PATH,
    path.join(process.cwd(), '.env'),
    '/srv/villa-revolution/.env',
  ].filter(Boolean);

  for (const p of candidates) {
    if (!fs.existsSync(p)) continue;
    const lines = fs.readFileSync(p, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const s = line.trim();
      if (!s || s.startsWith('#') || !s.includes('=')) continue;
      const idx = s.indexOf('=');
      const k = s.slice(0, idx).trim();
      const v = s.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
      if (k && !(k in process.env)) process.env[k] = v;
    }
    break;
  }
}

export function getMidtransConfig() {
  const serverKey = (process.env.MIDTRANS_SERVER_KEY || '').trim();
  const clientKey = (process.env.MIDTRANS_CLIENT_KEY || '').trim();
  const isProd = (process.env.MIDTRANS_IS_PRODUCTION || 'false').toLowerCase() === 'true';
  return {
    configured: Boolean(serverKey && clientKey),
    isProduction: isProd,
    serverKey,
    clientKey,
    snapBase: isProd ? 'https://app.midtrans.com' : 'https://app.sandbox.midtrans.com',
    apiBase: isProd ? 'https://api.midtrans.com' : 'https://api.sandbox.midtrans.com',
    snapJsUrl: isProd
      ? 'https://app.midtrans.com/snap/snap.js'
      : 'https://app.sandbox.midtrans.com/snap/snap.js',
  };
}

/**
 * Official Midtrans Webhook SHA-512 Signature Verification:
 * SHA512(order_id + status_code + gross_amount + ServerKey)
 */
export function verifyMidtransSignature(orderId, statusCode, grossAmount, signatureKey) {
  const cfg = getMidtransConfig();
  if (!cfg.configured) {
    // Allow internal sandbox preview signature check using deterministic preview key
    const expected = crypto
      .createHash('sha512')
      .update(`${orderId}${statusCode}${grossAmount}SANDBOX_PREVIEW_KEY`)
      .digest('hex');
    return signatureKey === expected;
  }
  const expected = crypto
    .createHash('sha512')
    .update(`${orderId}${statusCode}${grossAmount}${cfg.serverKey}`)
    .digest('hex');
  return signatureKey === expected;
}

export function buildPreviewSignature(orderId, statusCode, grossAmount) {
  const cfg = getMidtransConfig();
  const secret = cfg.configured ? cfg.serverKey : 'SANDBOX_PREVIEW_KEY';
  return crypto
    .createHash('sha512')
    .update(`${orderId}${statusCode}${grossAmount}${secret}`)
    .digest('hex');
}

const METHOD_MAP = {
  qris: ['other_qris', 'gopay'],
  gopay: ['gopay'],
  bca_va: ['bca_va'],
  bni_va: ['bni_va'],
  bri_va: ['bri_va'],
};

/**
 * Create a genuine Midtrans Sandbox Snap transaction when MIDTRANS_SERVER_KEY is configured,
 * or return clean sandbox_preview metadata while waiting for merchant credentials.
 */
export async function createSnapTransaction({ orderId, grossAmount, customer, items, paymentMethod }) {
  const cfg = getMidtransConfig();
  if (!cfg.configured) {
    return {
      mode: 'sandbox_preview',
      configured: false,
      token: null,
      redirect_url: null,
      client_key: null,
      snap_js_url: cfg.snapJsUrl,
      message: 'Midtrans Sandbox menunggu Server Key & Client Key pada .env; simulasi callback SHA-512 aktif untuk pengujian.',
    };
  }

  const enabledPayments = METHOD_MAP[paymentMethod] || ['other_qris', 'gopay', 'bca_va', 'bni_va'];
  const payload = {
    transaction_details: {
      order_id: orderId,
      gross_amount: Math.round(grossAmount),
    },
    customer_details: {
      first_name: customer.name || 'Tamu Villa',
      email: customer.email || 'tamu@villarevolution.id',
      phone: customer.phone || '081200000000',
    },
    item_details: items.map((it) => ({
      id: String(it.id).slice(0, 48),
      price: Math.round(it.price),
      quantity: Math.round(it.quantity || 1),
      name: String(it.name).slice(0, 48),
    })),
    enabled_payments: enabledPayments,
    expiry: {
      unit: 'minutes',
      duration: 15,
    },
  };

  const authHeader = 'Basic ' + Buffer.from(`${cfg.serverKey}:`).toString('base64');
  const res = await fetch(`${cfg.snapBase}/snap/v1/transactions`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: authHeader,
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.token) {
    return {
      mode: 'midtrans_error',
      configured: true,
      error: data.error_messages ? data.error_messages.join('; ') : `Midtrans HTTP ${res.status}`,
      token: null,
      redirect_url: null,
      client_key: cfg.clientKey,
      snap_js_url: cfg.snapJsUrl,
    };
  }

  return {
    mode: 'midtrans_sandbox_live',
    configured: true,
    token: data.token,
    redirect_url: data.redirect_url || null,
    client_key: cfg.clientKey,
    snap_js_url: cfg.snapJsUrl,
  };
}

export async function fetchMidtransStatus(orderId) {
  const cfg = getMidtransConfig();
  if (!cfg.configured) return null;
  const authHeader = 'Basic ' + Buffer.from(`${cfg.serverKey}:`).toString('base64');
  const res = await fetch(`${cfg.apiBase}/v2/${encodeURIComponent(orderId)}/status`, {
    headers: { Accept: 'application/json', Authorization: authHeader },
  });
  if (!res.ok) return null;
  return await res.json().catch(() => null);
}
