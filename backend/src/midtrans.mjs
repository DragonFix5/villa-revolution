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

const SIMULATOR_URLS = {
  qris: 'https://simulator.sandbox.midtrans.com/qris/index',
  gopay: 'https://simulator.sandbox.midtrans.com/gopay/ui/index',
  bca_va: 'https://simulator.sandbox.midtrans.com/bca/va/index',
  bni_va: 'https://simulator.sandbox.midtrans.com/bni/va/index',
  bri_va: 'https://simulator.sandbox.midtrans.com/bri/va/index',
};

/**
 * Create a genuine Midtrans Sandbox Core API v2 charge when MIDTRANS_SERVER_KEY is configured,
 * returning live QRIS EMVCo qr_string / QR URL, GoPay actions, or Bank Virtual Account numbers.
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

  const method = String(paymentMethod || 'qris').toLowerCase();
  const chargeBody = {
    transaction_details: {
      order_id: orderId,
      gross_amount: Math.round(grossAmount),
    },
    customer_details: {
      first_name: (customer.name || 'Tamu Villa').slice(0, 60),
      email: customer.email || 'tamu@villarevolution.id',
      phone: customer.phone || '081200000000',
    },
    item_details: items.map((it) => ({
      id: String(it.id).slice(0, 48),
      price: Math.round(it.price),
      quantity: Math.round(it.quantity || 1),
      name: String(it.name).slice(0, 48),
    })),
    custom_expiry: {
      expiry_duration: 15,
      unit: 'minute',
    },
  };

  if (method === 'bca_va' || method === 'bni_va' || method === 'bri_va') {
    chargeBody.payment_type = 'bank_transfer';
    chargeBody.bank_transfer = { bank: method.replace('_va', '') };
  } else if (method === 'gopay') {
    chargeBody.payment_type = 'gopay';
  } else {
    chargeBody.payment_type = 'qris';
    chargeBody.qris = { acquirer: 'gopay' };
  }

  const authHeader = 'Basic ' + Buffer.from(`${cfg.serverKey}:`).toString('base64');
  const res = await fetch(`${cfg.apiBase}/v2/charge`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: authHeader,
    },
    body: JSON.stringify(chargeBody),
  });

  const data = await res.json().catch(() => ({}));
  const okCode = String(data.status_code || '');
  if (!res.ok || (okCode !== '200' && okCode !== '201')) {
    return {
      mode: 'midtrans_error',
      configured: true,
      error: data.status_message || `Midtrans HTTP ${res.status}`,
      token: null,
      redirect_url: null,
      client_key: cfg.clientKey,
      snap_js_url: cfg.snapJsUrl,
    };
  }

  const actions = Array.isArray(data.actions) ? data.actions : [];
  const qrV2 = actions.find((a) => a.name === 'generate-qr-code-v2');
  const qrV1 = actions.find((a) => a.name === 'generate-qr-code');
  const deeplink = actions.find((a) => a.name === 'deeplink-redirect');
  const vaList = Array.isArray(data.va_numbers) ? data.va_numbers : [];
  const vaEntry = vaList[0] || null;
  const simulatorUrl = SIMULATOR_URLS[method] || SIMULATOR_URLS.qris;

  return {
    mode: 'midtrans_core_live',
    configured: true,
    api_type: 'core_v2',
    transaction_id: data.transaction_id || null,
    merchant_id: data.merchant_id || null,
    payment_type: data.payment_type || method,
    transaction_status: data.transaction_status || 'pending',
    expiry_time: data.expiry_time || null,
    qr_string: data.qr_string || null,
    qr_url: (qrV1 && qrV1.url) || (qrV2 && qrV2.url) || null,
    qr_url_v2: (qrV2 && qrV2.url) || null,
    deeplink_url: (deeplink && deeplink.url) || null,
    va_number: vaEntry ? vaEntry.va_number : null,
    va_bank: vaEntry ? String(vaEntry.bank || '').toUpperCase() : null,
    simulator_url: simulatorUrl,
    token: data.transaction_id || null,
    redirect_url: (qrV1 && qrV1.url) || simulatorUrl,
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
