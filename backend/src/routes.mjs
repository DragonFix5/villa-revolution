import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import QRCode from 'qrcode';
import { db, expireStaleHolds, hashPassword, verifyPassword } from './db.mjs';
import {
  buildClearCookie,
  buildSetCookie,
  createSession,
  getSessionUser,
  revokeSession,
} from './auth.mjs';
import {
  buildPreviewSignature,
  createSnapTransaction,
  fetchMidtransStatus,
  getMidtransConfig,
  verifyMidtransSignature,
} from './midtrans.mjs';

const PLANS = {
  starter: {
    code: 'starter',
    name: 'Paket Starter (1 Unit Villa)',
    setup_fee: 2500000,
    monthly_fee: 450000,
    max_units: 1,
    features: [
      'Halaman booking white-label berbrand sendiri',
      'Dashboard Admin kelola unit, kalender, dan transaksi',
      'Mode Pengurus scan QR check-in & verifikasi KTP',
      'Integrasi Midtrans QRIS otomatis (0% komisi booking)',
      'Gratis pajang dan promosi di Aplikasi & Web Villa Revolution',
    ],
  },
  pro: {
    code: 'pro',
    name: 'Paket Pro (Hingga 3 Unit + In-Stay)',
    setup_fee: 4500000,
    monthly_fee: 750000,
    max_units: 3,
    features: [
      'Semua fitur Paket Starter hingga 3 unit villa',
      'Mode Menginap (In-Stay): pesan makanan, office boy, laundry',
      'Laporan keuangan & okupansi lengkap + Export CSV',
      'Priority listing promosi gratis di Marketplace Villa Revolution',
      'Kustomisasi warna, logo, notifikasi WA/Email & metode bayar',
    ],
  },
  resort: {
    code: 'resort',
    name: 'Paket Resort (Hingga 10 Unit + Featured)',
    setup_fee: 7500000,
    monthly_fee: 1250000,
    max_units: 10,
    features: [
      'Semua fitur Paket Pro hingga 10 unit villa / resort',
      'Featured banner promosi gratis di beranda Web & Aplikasi Android',
      'Multi-akun staf pengurus check-in & laporan lintas unit',
      'Dukungan custom domain dan onboarding staf langsung',
      'Prioritas dukungan teknis SLA 99,5%',
    ],
  },
};

function json(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > 2_000_000) {
        reject(new Error('Payload terlalu besar'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('Format JSON tidak valid'));
      }
    });
    req.on('error', reject);
  });
}

function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'villa';
}

function randomCode(prefix, len = 6) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  const bytes = crypto.randomBytes(len);
  for (let i = 0; i < len; i++) out += chars[bytes[i] % chars.length];
  return prefix ? `${prefix}-${out}` : out;
}

function daysBetween(d1, d2) {
  const a = new Date(d1 + 'T00:00:00Z');
  const b = new Date(d2 + 'T00:00:00Z');
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return 0;
  return Math.round((b - a) / 86400000);
}

function expandDates(checkIn, checkOut) {
  const out = [];
  const cur = new Date(checkIn + 'T00:00:00Z');
  const end = new Date(checkOut + 'T00:00:00Z');
  while (cur < end) {
    out.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}

function hydrateVilla(v) {
  const partner = db.prepare('SELECT id, slug, brand_name, monogram, city, primary_color, accent_color, plan_code, featured_promo, payment_methods_json FROM partners WHERE id = ?').get(v.partner_id);
  const revStats = db.prepare('SELECT COUNT(*) AS cnt, COALESCE(AVG(rating), 0) AS avg_rating FROM reviews WHERE villa_id = ?').get(v.id);
  return {
    ...v,
    facilities: JSON.parse(v.facilities_json || '[]'),
    gallery: JSON.parse(v.gallery_json || '[]'),
    rating: revStats.cnt > 0 ? Number(revStats.avg_rating.toFixed(1)) : 4.8,
    review_count: revStats.cnt,
    partner: partner
      ? {
          ...partner,
          payment_methods: JSON.parse(partner.payment_methods_json || '["qris"]'),
        }
      : null,
  };
}

function applyPaymentTransition(orderId, transactionStatus, statusCode, grossAmount, source, signatureValid, rawPayload) {
  db.prepare(`
    INSERT INTO payment_callbacks (order_id, source, status_code, transaction_status, gross_amount, signature_valid, payload_json)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(orderId, source, String(statusCode || '200'), String(transactionStatus || ''), String(grossAmount || '0'), signatureValid ? 1 : 0, JSON.stringify(rawPayload || {}));

  const isPaid = ['settlement', 'capture'].includes(transactionStatus);
  const isFailed = ['expire', 'cancel', 'deny', 'failure'].includes(transactionStatus);

  // Case 1: Guest Villa Booking
  const booking = db.prepare('SELECT * FROM bookings WHERE midtrans_order_id = ?').get(orderId);
  if (booking) {
    if (isPaid) {
      db.prepare(`
        UPDATE bookings SET payment_status = 'PAID', booking_status = 'Lunas'
        WHERE id = ? AND booking_status IN ('Menunggu Pembayaran','Batal')
      `).run(booking.id);
    } else if (isFailed) {
      db.prepare(`
        UPDATE bookings SET payment_status = ?, booking_status = 'Batal'
        WHERE id = ? AND booking_status = 'Menunggu Pembayaran'
      `).run(transactionStatus.toUpperCase(), booking.id);
    }
    return { type: 'booking', record: db.prepare('SELECT * FROM bookings WHERE id = ?').get(booking.id) };
  }

  // Case 2: Partner Template Purchase Order
  const tpl = db.prepare('SELECT * FROM template_orders WHERE midtrans_order_id = ?').get(orderId);
  if (tpl) {
    if (isPaid) {
      db.prepare(`
        UPDATE template_orders SET payment_status = 'PAID', paid_at = datetime('now')
        WHERE id = ?
      `).run(tpl.id);
      db.prepare(`UPDATE partners SET plan_status = 'active', featured_promo = 1 WHERE id = ?`).run(tpl.partner_id);
      db.prepare(`UPDATE villas SET is_active = 1 WHERE partner_id = ?`).run(tpl.partner_id);
    } else if (isFailed) {
      db.prepare(`UPDATE template_orders SET payment_status = ? WHERE id = ?`).run(transactionStatus.toUpperCase(), tpl.id);
    }
    return { type: 'template_order', record: db.prepare('SELECT * FROM template_orders WHERE id = ?').get(tpl.id) };
  }
  return null;
}

function loadFinancialSummary() {
  const candidates = [
    path.resolve(process.cwd(), '../docs/financial_summary.json'),
    path.resolve(process.cwd(), 'data/financial_summary.json'),
    '/srv/villa-revolution/data/financial_summary.json',
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      try {
        return JSON.parse(fs.readFileSync(p, 'utf8'));
      } catch {}
    }
  }
  return null;
}

export async function handleApi(req, res, urlObj) {
  expireStaleHolds();
  const pathname = urlObj.pathname;
  const method = req.method.toUpperCase();

  try {
    // -------------------------------------------------------------------------
    // 1. HEALTH & MIDTRANS CONFIG STATUS
    // -------------------------------------------------------------------------
    if (method === 'GET' && pathname === '/api/health') {
      const cfg = getMidtransConfig();
      const villasCnt = db.prepare('SELECT COUNT(*) AS c FROM villas WHERE is_active = 1').get().c;
      const partnersCnt = db.prepare("SELECT COUNT(*) AS c FROM partners WHERE plan_status = 'active'").get().c;
      const bookingsCnt = db.prepare('SELECT COUNT(*) AS c FROM bookings').get().c;
      return json(res, 200, {
        ok: true,
        service: 'villa-revolution-api',
        version: '2.0.0',
        midtrans: {
          configured: cfg.configured,
          mode: cfg.configured ? (cfg.isProduction ? 'production' : 'sandbox_core_live') : 'sandbox_preview',
          api_type: cfg.configured ? 'core_v2' : 'preview',
          client_key: cfg.configured ? cfg.clientKey : null,
          snap_js_url: cfg.snapJsUrl,
        },
        stats: { active_villas: villasCnt, active_partners: partnersCnt, total_bookings: bookingsCnt },
      });
    }

    // -------------------------------------------------------------------------
    // 2. REAL PNG QR CODE ENDPOINT (ZERO SVG!)
    // -------------------------------------------------------------------------
    if (method === 'GET' && pathname.startsWith('/api/qr/') && pathname.endsWith('.png')) {
      const code = decodeURIComponent(pathname.slice('/api/qr/'.length, -4)).slice(0, 512);
      const pngBuf = await QRCode.toBuffer(code || 'VILLA-REVOLUTION', {
        type: 'png',
        width: 320,
        margin: 2,
        color: { dark: '#1C1917', light: '#FFFFFF' },
      });
      res.writeHead(200, {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=86400',
      });
      return res.end(pngBuf);
    }

    // -------------------------------------------------------------------------
    // 3. AUTHENTICATION (FR-01, NFR-01, TC-01-03)
    // -------------------------------------------------------------------------
    if (method === 'GET' && pathname === '/api/auth/me') {
      const user = getSessionUser(req);
      if (!user) return json(res, 200, { authenticated: false, user: null });
      let partner = null;
      if (user.partner_id) {
        partner = db.prepare('SELECT * FROM partners WHERE id = ?').get(user.partner_id);
        if (partner) {
          partner.payment_methods = JSON.parse(partner.payment_methods_json || '["qris"]');
          partner.in_stay_features = JSON.parse(partner.in_stay_features_json || '{}');
        }
      }
      return json(res, 200, { authenticated: true, user, partner });
    }

    if (method === 'POST' && pathname === '/api/auth/register') {
      const body = await readJsonBody(req);
      const name = String(body.name || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const phone = String(body.phone || '').trim();
      const password = String(body.password || '');
      if (!name || !email || !password || password.length < 6) {
        return json(res, 400, { error: 'Nama, email, dan password minimal 6 karakter wajib diisi.' });
      }
      const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
      if (exists) {
        return json(res, 409, { error: 'Email tersebut sudah terdaftar. Silakan masuk atau gunakan email lain.' });
      }
      const resIns = db.prepare(`
        INSERT INTO users (name, email, phone, password_hash, role, partner_id)
        VALUES (?, ?, ?, ?, 'guest', NULL)
      `).run(name, email, phone, hashPassword(password));
      const userId = Number(resIns.lastInsertRowid);
      const sess = createSession(userId);
      const user = { id: userId, name, email, phone, role: 'guest', partner_id: null };
      return json(res, 201, { ok: true, user, token: sess.token }, { 'Set-Cookie': buildSetCookie(sess.token) });
    }

    if (method === 'POST' && pathname === '/api/auth/login') {
      const body = await readJsonBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      const u = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
      // TC-01-03: Generic error message without revealing whether email or password failed
      if (!u || !verifyPassword(password, u.password_hash)) {
        return json(res, 401, { error: 'Email atau kata sandi tidak sesuai. Silakan periksa kembali.' });
      }
      const sess = createSession(u.id);
      let partner = null;
      if (u.partner_id) {
        partner = db.prepare('SELECT * FROM partners WHERE id = ?').get(u.partner_id);
      }
      const user = { id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, partner_id: u.partner_id };
      return json(res, 200, { ok: true, user, partner, token: sess.token }, { 'Set-Cookie': buildSetCookie(sess.token) });
    }

    if (method === 'POST' && pathname === '/api/auth/logout') {
      revokeSession(req);
      return json(res, 200, { ok: true }, { 'Set-Cookie': buildClearCookie() });
    }

    // -------------------------------------------------------------------------
    // 4. PUBLIC MARKETPLACE, PARTNER STOREFRONT, VILLAS & PLANS
    // -------------------------------------------------------------------------
    if (method === 'GET' && pathname === '/api/plans') {
      const fin = loadFinancialSummary();
      return json(res, 200, {
        plans: Object.values(PLANS),
        client_savings: fin ? fin.client_savings : null,
      });
    }

    if (method === 'GET' && pathname === '/api/marketplace') {
      const q = (urlObj.searchParams.get('q') || '').trim().toLowerCase();
      const city = (urlObj.searchParams.get('city') || '').trim().toLowerCase();
      const partnerSlug = (urlObj.searchParams.get('partner') || '').trim().toLowerCase();
      const maxPrice = Number(urlObj.searchParams.get('max_price') || 0);
      const minCap = Number(urlObj.searchParams.get('min_capacity') || 0);
      const facility = (urlObj.searchParams.get('facility') || '').trim().toLowerCase();

      const rawVillas = db.prepare(`
        SELECT v.* FROM villas v
        JOIN partners p ON p.id = v.partner_id
        WHERE v.is_active = 1 AND p.plan_status = 'active'
        ORDER BY p.featured_promo DESC, v.id ASC
      `).all();

      let list = rawVillas.map(hydrateVilla);
      if (q) {
        list = list.filter((v) =>
          (v.name + ' ' + v.city + ' ' + v.address + ' ' + v.description + ' ' + (v.partner?.brand_name || '')).toLowerCase().includes(q)
        );
      }
      if (city && city !== 'semua') {
        list = list.filter((v) => v.city.toLowerCase().includes(city));
      }
      if (partnerSlug) {
        list = list.filter((v) => v.partner && v.partner.slug.toLowerCase() === partnerSlug);
      }
      if (maxPrice > 0) {
        list = list.filter((v) => v.price_per_night <= maxPrice);
      }
      if (minCap > 0) {
        list = list.filter((v) => v.capacity >= minCap);
      }
      if (facility) {
        list = list.filter((v) => v.facilities.some((f) => f.toLowerCase().includes(facility)));
      }

      const partners = db.prepare(`
        SELECT p.id, p.slug, p.brand_name, p.monogram, p.tagline, p.city, p.plan_code, p.primary_color, p.accent_color, p.featured_promo,
               (SELECT COUNT(*) FROM villas v WHERE v.partner_id = p.id AND v.is_active = 1) AS villa_count
        FROM partners p
        WHERE p.plan_status = 'active'
        ORDER BY p.featured_promo DESC, p.id ASC
      `).all();

      const cities = [...new Set(rawVillas.map((v) => v.city))];
      return json(res, 200, { villas: list, partners, cities });
    }

    if (method === 'GET' && pathname.startsWith('/api/partners/')) {
      const slug = decodeURIComponent(pathname.slice('/api/partners/'.length));
      const partner = db.prepare('SELECT * FROM partners WHERE slug = ?').get(slug);
      if (!partner) return json(res, 404, { error: 'Mitra villa tidak ditemukan.' });
      partner.payment_methods = JSON.parse(partner.payment_methods_json || '["qris"]');
      partner.in_stay_features = JSON.parse(partner.in_stay_features_json || '{}');
      const villas = db.prepare('SELECT * FROM villas WHERE partner_id = ? AND is_active = 1 ORDER BY id ASC').all(partner.id).map(hydrateVilla);
      return json(res, 200, { partner, villas });
    }

    if (method === 'GET' && pathname.startsWith('/api/villas/')) {
      const idOrSlug = decodeURIComponent(pathname.slice('/api/villas/'.length));
      const v = /^\d+$/.test(idOrSlug)
        ? db.prepare('SELECT * FROM villas WHERE id = ?').get(Number(idOrSlug))
        : db.prepare('SELECT * FROM villas WHERE slug = ?').get(idOrSlug);
      if (!v) return json(res, 404, { error: 'Villa tidak ditemukan.' });
      const hydrated = hydrateVilla(v);

      // Compute all currently locked/booked dates
      const activeBookings = db.prepare(`
        SELECT check_in, check_out, booking_status, hold_expires_at
        FROM bookings
        WHERE villa_id = ? AND booking_status IN ('Menunggu Pembayaran','Lunas','Check-in')
      `).all(v.id);
      const bookedSet = new Set();
      for (const b of activeBookings) {
        for (const d of expandDates(b.check_in, b.check_out)) bookedSet.add(d);
      }
      const reviews = db.prepare('SELECT * FROM reviews WHERE villa_id = ? ORDER BY id DESC').all(v.id);
      return json(res, 200, {
        villa: hydrated,
        booked_dates: [...bookedSet].sort(),
        reviews,
      });
    }

    // -------------------------------------------------------------------------
    // 5. BOOKING & MIDTRANS SANDBOX CHECKOUT (FR-05, FR-06, FR-07, NFR-05)
    // -------------------------------------------------------------------------
    if (method === 'POST' && pathname === '/api/bookings') {
      const user = getSessionUser(req);
      const body = await readJsonBody(req);
      const villaId = Number(body.villa_id);
      const checkIn = String(body.check_in || '').trim();
      const checkOut = String(body.check_out || '').trim();
      const guestsCount = Math.max(1, Number(body.guests_count || 2));
      const guestName = String(body.guest_name || (user ? user.name : '')).trim();
      const guestEmail = String(body.guest_email || (user ? user.email : '')).trim().toLowerCase();
      const guestPhone = String(body.guest_phone || (user ? user.phone : '')).trim();
      const paymentMethod = String(body.payment_method || 'qris').trim();

      const villa = db.prepare('SELECT * FROM villas WHERE id = ? AND is_active = 1').get(villaId);
      if (!villa) return json(res, 404, { error: 'Villa tidak tersedia.' });
      const partner = db.prepare('SELECT * FROM partners WHERE id = ?').get(villa.partner_id);
      const allowedMethods = JSON.parse(partner.payment_methods_json || '["qris"]');
      if (!allowedMethods.includes(paymentMethod)) {
        return json(res, 400, { error: 'Metode pembayaran tersebut tidak diaktifkan oleh admin villa.' });
      }
      if (!guestName || !guestEmail || !guestPhone) {
        return json(res, 400, { error: 'Nama tamu, email, dan nomor WhatsApp wajib diisi.' });
      }
      const nights = daysBetween(checkIn, checkOut);
      if (nights <= 0 || nights > 30) {
        return json(res, 400, { error: 'Tanggal check-out harus setelah tanggal check-in (maksimal 30 malam).' });
      }
      if (guestsCount > villa.capacity) {
        return json(res, 400, { error: `Jumlah tamu melebihi kapasitas maksimal (${villa.capacity} orang).` });
      }

      // Prevent Double Booking: check overlap against locked/paid/checked-in bookings
      const requestedDays = new Set(expandDates(checkIn, checkOut));
      const existing = db.prepare(`
        SELECT check_in, check_out FROM bookings
        WHERE villa_id = ? AND booking_status IN ('Menunggu Pembayaran','Lunas','Check-in')
      `).all(villa.id);
      for (const ex of existing) {
        for (const d of expandDates(ex.check_in, ex.check_out)) {
          if (requestedDays.has(d)) {
            return json(res, 409, { error: `Tanggal ${d} sudah dipesan atau sedang dikunci tamu lain. Silakan pilih tanggal lain.` });
          }
        }
      }

      const subtotal = villa.price_per_night * nights;
      const totalAmount = subtotal; // 0% platform commission for guests/owners!
      const prefix = partner.monogram.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3) || 'VLR';
      const bookingCode = `${prefix}-26${randomCode('', 2)}-${randomCode('', 4)}`;
      const accessCode = randomCode('', 6);
      const midtransOrderId = `VR-BK-${Date.now()}-${randomCode('', 4)}`;
      const holdExpires = new Date(Date.now() + 15 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' ');

      const snap = await createSnapTransaction({
        orderId: midtransOrderId,
        grossAmount: totalAmount,
        customer: { name: guestName, email: guestEmail, phone: guestPhone },
        items: [{ id: `VILLA-${villa.id}`, price: villa.price_per_night, quantity: nights, name: villa.name }],
        paymentMethod,
      });

      const ins = db.prepare(`
        INSERT INTO bookings (
          booking_code, access_code, villa_id, partner_id, guest_user_id,
          guest_name, guest_email, guest_phone, check_in, check_out, nights, guests_count,
          price_per_night, subtotal, total_amount, payment_method, payment_status,
          booking_status, midtrans_order_id, midtrans_snap_token, midtrans_redirect_url, hold_expires_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', 'Menunggu Pembayaran', ?, ?, ?, ?)
      `).run(
        bookingCode, accessCode, villa.id, partner.id, user ? user.id : null,
        guestName, guestEmail, guestPhone, checkIn, checkOut, nights, guestsCount,
        villa.price_per_night, subtotal, totalAmount, paymentMethod,
        midtransOrderId, snap.token || null, snap.redirect_url || null, holdExpires
      );

      const created = db.prepare(`
        SELECT b.*, v.name AS villa_name, v.city AS villa_city, v.hero_image, p.brand_name, p.primary_color
        FROM bookings b JOIN villas v ON v.id = b.villa_id JOIN partners p ON p.id = b.partner_id
        WHERE b.id = ?
      `).get(Number(ins.lastInsertRowid));

      return json(res, 201, { ok: true, booking: created, midtrans: snap });
    }

    if (method === 'GET' && pathname === '/api/bookings/mine') {
      const user = getSessionUser(req);
      const emailQ = (urlObj.searchParams.get('email') || '').trim().toLowerCase();
      if (!user && !emailQ) return json(res, 401, { error: 'Silakan login untuk melihat riwayat pesanan Anda.' });
      const rows = user
        ? db.prepare(`
            SELECT b.*, v.name AS villa_name, v.city AS villa_city, v.hero_image, p.brand_name, p.primary_color,
                   (SELECT id FROM reviews r WHERE r.booking_id = b.id) AS review_id
            FROM bookings b JOIN villas v ON v.id = b.villa_id JOIN partners p ON p.id = b.partner_id
            WHERE b.guest_user_id = ? OR lower(b.guest_email) = lower(?)
            ORDER BY b.id DESC
          `).all(user.id, user.email)
        : db.prepare(`
            SELECT b.*, v.name AS villa_name, v.city AS villa_city, v.hero_image, p.brand_name, p.primary_color,
                   (SELECT id FROM reviews r WHERE r.booking_id = b.id) AS review_id
            FROM bookings b JOIN villas v ON v.id = b.villa_id JOIN partners p ON p.id = b.partner_id
            WHERE lower(b.guest_email) = ?
            ORDER BY b.id DESC
          `).all(emailQ);
      return json(res, 200, { bookings: rows });
    }

    // TC-07-01 / NFR-05: Manual transfer proof upload MUST be rejected
    if (method === 'POST' && pathname.match(/^\/api\/bookings\/[^/]+\/manual-proof$/)) {
      return json(res, 403, {
        error: 'Upload bukti transfer manual ditolak oleh sistem (NFR-05 / FR-07). Status Lunas hanya berubah secara otomatis melalui callback resmi payment gateway Midtrans.',
      });
    }

    if (method === 'GET' && pathname.startsWith('/api/bookings/')) {
      const code = decodeURIComponent(pathname.slice('/api/bookings/'.length));
      const row = db.prepare(`
        SELECT b.*, v.name AS villa_name, v.city AS villa_city, v.address AS villa_address, v.hero_image,
               p.brand_name, p.primary_color, p.phone AS partner_phone, p.wifi_ssid, p.wifi_pass
        FROM bookings b JOIN villas v ON v.id = b.villa_id JOIN partners p ON p.id = b.partner_id
        WHERE b.booking_code = ? OR b.midtrans_order_id = ?
      `).get(code, code);
      if (!row) return json(res, 404, { error: 'Booking tidak ditemukan.' });
      return json(res, 200, { booking: row });
    }

    // -------------------------------------------------------------------------
    // 6. MIDTRANS WEBHOOK + SANDBOX CALLBACK SIMULATOR + LIVE SYNC
    // -------------------------------------------------------------------------
    if (method === 'POST' && pathname === '/api/payments/midtrans/webhook') {
      const body = await readJsonBody(req);
      const { order_id, status_code, gross_amount, signature_key, transaction_status } = body;
      if (!order_id || !transaction_status) {
        return json(res, 400, { error: 'Payload callback Midtrans tidak lengkap.' });
      }
      const sigOk = verifyMidtransSignature(order_id, String(status_code || '200'), String(gross_amount || '0.00'), String(signature_key || ''));
      if (!sigOk) {
        db.prepare(`
          INSERT INTO payment_callbacks (order_id, source, status_code, transaction_status, gross_amount, signature_valid, payload_json)
          VALUES (?, 'midtrans_webhook_rejected', ?, ?, ?, 0, ?)
        `).run(order_id, String(status_code || ''), String(transaction_status), String(gross_amount || ''), JSON.stringify(body));
        return json(res, 403, { error: 'Signature SHA-512 Midtrans tidak valid.' });
      }
      const result = applyPaymentTransition(order_id, transaction_status, status_code, gross_amount, 'midtrans_webhook', true, body);
      return json(res, 200, { ok: true, signature_valid: true, result });
    }

    if (method === 'POST' && pathname === '/api/payments/midtrans/sandbox-simulate') {
      const body = await readJsonBody(req);
      const orderId = String(body.order_id || '').trim();
      const action = String(body.action || 'settlement').trim(); // settlement | expire | deny
      const booking = db.prepare('SELECT total_amount FROM bookings WHERE midtrans_order_id = ?').get(orderId);
      const tpl = !booking ? db.prepare('SELECT total_amount FROM template_orders WHERE midtrans_order_id = ?').get(orderId) : null;
      const target = booking || tpl;
      if (!target) return json(res, 404, { error: 'Order ID Midtrans tidak ditemukan.' });

      const grossAmount = `${Number(target.total_amount).toFixed(2)}`;
      const statusCode = action === 'settlement' ? '200' : (action === 'expire' ? '407' : '202');
      const sig = buildPreviewSignature(orderId, statusCode, grossAmount);
      const valid = verifyMidtransSignature(orderId, statusCode, grossAmount, sig);
      const payload = {
        order_id: orderId,
        status_code: statusCode,
        gross_amount: grossAmount,
        transaction_status: action,
        signature_key: sig,
        payment_type: 'qris',
      };
      const result = applyPaymentTransition(orderId, action, statusCode, grossAmount, 'midtrans_sandbox_callback', valid, payload);
      return json(res, 200, { ok: true, signature_verified: valid, result });
    }

    if (method === 'POST' && pathname.startsWith('/api/payments/midtrans/sync/')) {
      const orderId = decodeURIComponent(pathname.slice('/api/payments/midtrans/sync/'.length));
      const statusData = await fetchMidtransStatus(orderId);
      if (!statusData) {
        return json(res, 400, { error: 'Midtrans Sandbox live API belum terkonfigurasi atau order belum ditemukan di Midtrans.' });
      }
      const result = applyPaymentTransition(
        orderId,
        statusData.transaction_status,
        statusData.status_code,
        statusData.gross_amount,
        'midtrans_live_sync',
        true,
        statusData
      );
      return json(res, 200, { ok: true, midtrans_status: statusData, result });
    }

    // -------------------------------------------------------------------------
    // 7. GUEST REVIEWS (FR-10, TC-10-02)
    // -------------------------------------------------------------------------
    if (method === 'POST' && pathname === '/api/reviews') {
      const user = getSessionUser(req);
      const body = await readJsonBody(req);
      const bookingId = Number(body.booking_id);
      const rating = Number(body.rating);
      const comment = String(body.comment || '').trim();
      const b = db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId);
      if (!b) return json(res, 404, { error: 'Booking tidak ditemukan.' });
      if (b.booking_status !== 'Selesai') {
        return json(res, 400, { error: 'Ulasan dan rating hanya dapat diberikan untuk booking berstatus Selesai (TC-10-02).' });
      }
      if (rating < 1 || rating > 5 || !comment) {
        return json(res, 400, { error: 'Rating 1 sampai 5 dan komentar wajib diisi.' });
      }
      const dup = db.prepare('SELECT id FROM reviews WHERE booking_id = ?').get(b.id);
      if (dup) return json(res, 409, { error: 'Ulasan untuk booking ini sudah pernah dikirim.' });
      db.prepare(`
        INSERT INTO reviews (booking_id, villa_id, user_id, guest_name, rating, comment)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(b.id, b.villa_id, user ? user.id : b.guest_user_id, b.guest_name, rating, comment);
      return json(res, 201, { ok: true });
    }

    // -------------------------------------------------------------------------
    // 8. IN-STAY MODE (MODE MENGINAP)
    // -------------------------------------------------------------------------
    if (method === 'POST' && pathname === '/api/instay/enter') {
      const body = await readJsonBody(req);
      const code = String(body.access_code || '').trim().toUpperCase();
      const b = db.prepare(`
        SELECT b.*, v.name AS villa_name, v.city AS villa_city, v.hero_image,
               p.brand_name, p.primary_color, p.wifi_ssid, p.wifi_pass, p.house_rules, p.in_stay_features_json, p.phone AS partner_phone
        FROM bookings b JOIN villas v ON v.id = b.villa_id JOIN partners p ON p.id = b.partner_id
        WHERE upper(b.access_code) = ?
      `).get(code);
      if (!b) return json(res, 404, { error: 'Kode akses tidak ditemukan. Periksa kode 6 karakter pada e-voucher Anda.' });
      if (!['Lunas', 'Check-in'].includes(b.booking_status)) {
        return json(res, 403, { error: `Kode akses tidak aktif karena status booking saat ini adalah "${b.booking_status}".` });
      }
      const menus = db.prepare('SELECT * FROM in_stay_menus WHERE partner_id = ? AND available = 1 ORDER BY category, id').all(b.partner_id);
      const requests = db.prepare('SELECT * FROM in_stay_requests WHERE booking_id = ? ORDER BY id DESC').all(b.id);
      return json(res, 200, {
        ok: true,
        booking: b,
        features: JSON.parse(b.in_stay_features_json || '{}'),
        menus,
        requests,
      });
    }

    if (method === 'POST' && pathname === '/api/instay/requests') {
      const body = await readJsonBody(req);
      const code = String(body.access_code || '').trim().toUpperCase();
      const reqType = String(body.request_type || 'office_boy');
      const title = String(body.title || '').trim();
      const detail = String(body.detail || '').trim();
      const totalAmount = Math.max(0, Number(body.total_amount || 0));
      const b = db.prepare(`
        SELECT b.*, v.name AS villa_name FROM bookings b JOIN villas v ON v.id = b.villa_id
        WHERE upper(b.access_code) = ? AND b.booking_status IN ('Lunas','Check-in')
      `).get(code);
      if (!b) return json(res, 403, { error: 'Sesi In-Stay tidak valid atau sudah check-out.' });
      if (!title) return json(res, 400, { error: 'Detail permintaan wajib diisi.' });
      const ins = db.prepare(`
        INSERT INTO in_stay_requests (partner_id, booking_id, guest_name, villa_name, request_type, title, detail, total_amount, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Baru')
      `).run(b.partner_id, b.id, b.guest_name, b.villa_name, reqType, title, detail, totalAmount);
      const created = db.prepare('SELECT * FROM in_stay_requests WHERE id = ?').get(Number(ins.lastInsertRowid));
      return json(res, 201, { ok: true, request: created });
    }

    // -------------------------------------------------------------------------
    // 9. STAFF CHECK-IN / CHECK-OUT (FR-09, TC-07-03, TC-09-02)
    // -------------------------------------------------------------------------
    if (method === 'GET' && pathname.startsWith('/api/staff/lookup/')) {
      const user = getSessionUser(req);
      if (!user || !['staff', 'partner_admin', 'super_admin'].includes(user.role)) {
        return json(res, 403, { error: 'Akses khusus akun Pengurus atau Admin Villa.' });
      }
      const code = decodeURIComponent(pathname.slice('/api/staff/lookup/'.length)).trim().toUpperCase();
      const b = db.prepare(`
        SELECT b.*, v.name AS villa_name, v.city AS villa_city, p.brand_name
        FROM bookings b JOIN villas v ON v.id = b.villa_id JOIN partners p ON p.id = b.partner_id
        WHERE upper(b.booking_code) = ? OR upper(b.access_code) = ?
      `).get(code, code);
      if (!b) return json(res, 404, { error: 'Kode booking tidak ditemukan di sistem.' });
      if (user.role !== 'super_admin' && user.partner_id && b.partner_id !== user.partner_id) {
        return json(res, 403, { error: 'Booking ini milik mitra villa lain.' });
      }
      return json(res, 200, { booking: b });
    }

    if (method === 'GET' && pathname === '/api/staff/queue') {
      const user = getSessionUser(req);
      if (!user || !['staff', 'partner_admin', 'super_admin'].includes(user.role)) {
        return json(res, 403, { error: 'Akses khusus Pengurus atau Admin.' });
      }
      const rows = user.role === 'super_admin'
        ? db.prepare(`
            SELECT b.*, v.name AS villa_name, p.brand_name
            FROM bookings b JOIN villas v ON v.id = b.villa_id JOIN partners p ON p.id = b.partner_id
            WHERE b.booking_status IN ('Lunas','Check-in','Selesai')
            ORDER BY b.id DESC LIMIT 25
          `).all()
        : db.prepare(`
            SELECT b.*, v.name AS villa_name, p.brand_name
            FROM bookings b JOIN villas v ON v.id = b.villa_id JOIN partners p ON p.id = b.partner_id
            WHERE b.partner_id = ? AND b.booking_status IN ('Lunas','Check-in','Selesai')
            ORDER BY b.id DESC LIMIT 25
          `).all(user.partner_id);
      return json(res, 200, { bookings: rows });
    }

    if (method === 'POST' && pathname === '/api/staff/checkin') {
      const user = getSessionUser(req);
      if (!user || !['staff', 'partner_admin', 'super_admin'].includes(user.role)) {
        return json(res, 403, { error: 'Akses khusus Pengurus atau Admin Villa.' });
      }
      const body = await readJsonBody(req);
      const code = String(body.booking_code || '').trim().toUpperCase();
      const ktpVerified = Boolean(body.ktp_verified);
      const ktpNote = String(body.ktp_note || '').trim();
      const b = db.prepare('SELECT * FROM bookings WHERE upper(booking_code) = ?').get(code);
      if (!b) return json(res, 404, { error: 'Kode booking tidak ditemukan.' });
      if (user.role !== 'super_admin' && user.partner_id && b.partner_id !== user.partner_id) {
        return json(res, 403, { error: 'Kode booking bukan milik properti Anda.' });
      }
      if (b.booking_status === 'Check-in' || b.booking_status === 'Selesai') {
        return json(res, 409, { error: 'Kode booking sudah pernah digunakan untuk check-in (sekali pakai - TC-07-03).' });
      }
      if (b.booking_status !== 'Lunas') {
        return json(res, 400, { error: `Check-in ditolak: status booking adalah "${b.booking_status}", bukan Lunas.` });
      }
      if (!ktpVerified) {
        return json(res, 400, { error: 'Pengurus wajib mencocokkan KTP tamu dengan nama pemesan sebelum menyerahkan kartu akses (FR-09).' });
      }
      db.prepare(`
        UPDATE bookings SET booking_status = 'Check-in', ktp_verified = 1, ktp_note = ?, checked_in_at = datetime('now')
        WHERE id = ?
      `).run(ktpNote, b.id);
      return json(res, 200, { ok: true, booking: db.prepare('SELECT * FROM bookings WHERE id = ?').get(b.id) });
    }

    if (method === 'POST' && pathname === '/api/staff/checkout') {
      const user = getSessionUser(req);
      if (!user || !['staff', 'partner_admin', 'super_admin'].includes(user.role)) {
        return json(res, 403, { error: 'Akses khusus Pengurus atau Admin Villa.' });
      }
      const body = await readJsonBody(req);
      const code = String(body.booking_code || '').trim().toUpperCase();
      const b = db.prepare('SELECT * FROM bookings WHERE upper(booking_code) = ?').get(code);
      if (!b) return json(res, 404, { error: 'Kode booking tidak ditemukan.' });
      if (b.booking_status !== 'Check-in') {
        return json(res, 400, { error: 'Hanya booking berstatus Check-in yang dapat di-check-out.' });
      }
      db.prepare(`
        UPDATE bookings SET booking_status = 'Selesai', checked_out_at = datetime('now')
        WHERE id = ?
      `).run(b.id);
      return json(res, 200, { ok: true, booking: db.prepare('SELECT * FROM bookings WHERE id = ?').get(b.id) });
    }

    // -------------------------------------------------------------------------
    // 10. PARTNER CLIENT ONBOARDING & TEMPLATE PURCHASE (B2B + FREE PROMO!)
    // -------------------------------------------------------------------------
    if (method === 'POST' && pathname === '/api/partner-onboarding') {
      const body = await readJsonBody(req);
      const ownerName = String(body.owner_name || '').trim();
      const ownerEmail = String(body.owner_email || '').trim().toLowerCase();
      const ownerPhone = String(body.owner_phone || '').trim();
      const password = String(body.password || '');
      const brandName = String(body.brand_name || '').trim();
      const city = String(body.city || '').trim();
      const primaryColor = String(body.primary_color || '#1B4332').trim();
      const planCode = String(body.plan_code || 'pro').trim();
      const villaName = String(body.villa_name || `${brandName} Signature Villa`).trim();
      const villaPrice = Math.max(300000, Number(body.villa_price || 1500000));
      const villaRooms = Math.max(1, Number(body.villa_rooms || 2));
      const villaCapacity = Math.max(2, Number(body.villa_capacity || 4));
      const villaAddress = String(body.villa_address || `Kawasan Wisata ${city}`).trim();
      const villaDesc = String(body.villa_description || `Villa privat resmi milik ${brandName} di ${city}, dilengkapi kolam renang privat dan pemesanan otomatis via Villa Revolution.`).trim();

      const plan = PLANS[planCode];
      if (!plan) return json(res, 400, { error: 'Paket template tidak valid.' });
      if (!ownerName || !ownerEmail || password.length < 6 || !brandName || !city) {
        return json(res, 400, { error: 'Data pemilik, email, password (min 6 karakter), nama brand villa, dan kota wajib diisi.' });
      }
      if (db.prepare('SELECT id FROM users WHERE email = ?').get(ownerEmail)) {
        return json(res, 409, { error: 'Email tersebut sudah terdaftar.' });
      }

      let pSlug = slugify(brandName);
      if (db.prepare('SELECT id FROM partners WHERE slug = ?').get(pSlug)) {
        pSlug = `${pSlug}-${randomCode('', 3).toLowerCase()}`;
      }
      const monogram = brandName.split(/\s+/).map((w) => w[0] || '').join('').toUpperCase().slice(0, 2) || 'VR';

      const pRes = db.prepare(`
        INSERT INTO partners (
          slug, brand_name, monogram, tagline, city, phone, email, plan_code, plan_status,
          primary_color, accent_color, notify_wa, notify_email, payment_methods_json, featured_promo
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending_payment', ?, '#B45309', 1, 1, '["qris","bca_va","gopay"]', 1)
      `).run(pSlug, brandName, monogram, `Hunian villa resmi ${brandName} di ${city}.`, city, ownerPhone, ownerEmail, plan.code, primaryColor);
      const partnerId = Number(pRes.lastInsertRowid);

      const uRes = db.prepare(`
        INSERT INTO users (name, email, phone, password_hash, role, partner_id)
        VALUES (?, ?, ?, ?, 'partner_admin', ?)
      `).run(ownerName, ownerEmail, ownerPhone, hashPassword(password), partnerId);
      const ownerUserId = Number(uRes.lastInsertRowid);

      const vSlug = `${pSlug}-${randomCode('', 3).toLowerCase()}`;
      db.prepare(`
        INSERT INTO villas (
          partner_id, slug, name, category, city, address, price_per_night,
          rooms, bathrooms, capacity, area_sqm, description, facilities_json, hero_image, gallery_json, is_active
        ) VALUES (?, ?, ?, 'Pool Villa', ?, ?, ?, ?, ?, ?, 220, ?, ?, '/assets/photos/partner-hero.jpg', ?, 0)
      `).run(
        partnerId, vSlug, villaName, city, villaAddress, villaPrice,
        villaRooms, villaRooms, villaCapacity, villaDesc,
        JSON.stringify(['Kolam Renang Privat', 'Wi-Fi Fiber', 'Dapur Lengkap', 'Parkir Privat', 'Pemanas Air']),
        JSON.stringify(['/assets/photos/partner-hero.jpg', '/assets/photos/instay-room.jpg'])
      );

      const totalAmount = plan.setup_fee + plan.monthly_fee;
      const orderCode = `TPL-${new Date().getFullYear()}-${randomCode('', 4)}`;
      const midtransOrderId = `VR-TPL-${Date.now()}-${randomCode('', 4)}`;
      const snap = await createSnapTransaction({
        orderId: midtransOrderId,
        grossAmount: totalAmount,
        customer: { name: ownerName, email: ownerEmail, phone: ownerPhone },
        items: [
          { id: `SETUP-${plan.code}`, price: plan.setup_fee, quantity: 1, name: `Setup ${plan.name}` },
          { id: `MRR-${plan.code}`, price: plan.monthly_fee, quantity: 1, name: `Langganan Bln-1 ${plan.code}` },
        ],
        paymentMethod: 'qris',
      });

      const oRes = db.prepare(`
        INSERT INTO template_orders (
          order_code, partner_id, owner_user_id, plan_code, plan_name,
          setup_fee, monthly_fee, total_amount, midtrans_order_id, midtrans_snap_token, midtrans_redirect_url, payment_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')
      `).run(orderCode, partnerId, ownerUserId, plan.code, plan.name, plan.setup_fee, plan.monthly_fee, totalAmount, midtransOrderId, snap.token || null, snap.redirect_url || null);

      const sess = createSession(ownerUserId);
      const order = db.prepare('SELECT * FROM template_orders WHERE id = ?').get(Number(oRes.lastInsertRowid));
      return json(res, 201, {
        ok: true,
        order,
        partner: db.prepare('SELECT * FROM partners WHERE id = ?').get(partnerId),
        user: { id: ownerUserId, name: ownerName, email: ownerEmail, phone: ownerPhone, role: 'partner_admin', partner_id: partnerId },
        token: sess.token,
        midtrans: snap,
      }, { 'Set-Cookie': buildSetCookie(sess.token) });
    }

    // -------------------------------------------------------------------------
    // 11. PARTNER ADMIN DASHBOARD (FR-02, FR-11, FR-12, NFR-06)
    // -------------------------------------------------------------------------
    if (pathname.startsWith('/api/partner/')) {
      const user = getSessionUser(req);
      if (!user || !['partner_admin', 'super_admin'].includes(user.role)) {
        return json(res, 403, { error: 'Akses khusus akun Admin Mitra Villa.' });
      }
      const partnerId = user.role === 'super_admin'
        ? Number(urlObj.searchParams.get('partner_id') || 1)
        : user.partner_id;

      if (method === 'GET' && pathname === '/api/partner/dashboard') {
        const partner = db.prepare('SELECT * FROM partners WHERE id = ?').get(partnerId);
        if (!partner) return json(res, 404, { error: 'Mitra tidak ditemukan.' });
        partner.payment_methods = JSON.parse(partner.payment_methods_json || '["qris"]');
        partner.in_stay_features = JSON.parse(partner.in_stay_features_json || '{}');

        const villas = db.prepare('SELECT * FROM villas WHERE partner_id = ? ORDER BY id DESC').all(partnerId).map(hydrateVilla);
        const bookings = db.prepare(`
          SELECT b.*, v.name AS villa_name FROM bookings b JOIN villas v ON v.id = b.villa_id
          WHERE b.partner_id = ? ORDER BY b.id DESC
        `).all(partnerId);
        const menus = db.prepare('SELECT * FROM in_stay_menus WHERE partner_id = ? ORDER BY category, id').all(partnerId);
        const requests = db.prepare('SELECT * FROM in_stay_requests WHERE partner_id = ? ORDER BY id DESC').all(partnerId);
        const templateOrders = db.prepare('SELECT * FROM template_orders WHERE partner_id = ? ORDER BY id DESC').all(partnerId);

        const paidBookings = bookings.filter((b) => ['Lunas', 'Check-in', 'Selesai'].includes(b.booking_status));
        const totalRevenue = paidBookings.reduce((s, b) => s + Number(b.total_amount), 0);
        const totalNights = paidBookings.reduce((s, b) => s + Number(b.nights), 0);
        const capacityNights = Math.max(1, villas.filter((v) => v.is_active).length * 30);
        const occupancyPct = Math.min(100, Math.round((totalNights / capacityNights) * 100));

        return json(res, 200, {
          partner,
          kpi: {
            total_bookings: bookings.length,
            paid_bookings: paidBookings.length,
            total_revenue: totalRevenue,
            occupancy_pct: occupancyPct,
            active_villas: villas.filter((v) => v.is_active).length,
            pending_instay: requests.filter((r) => r.status !== 'Selesai').length,
          },
          villas,
          bookings,
          menus,
          requests,
          template_orders: templateOrders,
        });
      }

      if (method === 'POST' && pathname === '/api/partner/villas') {
        const body = await readJsonBody(req);
        const name = String(body.name || '').trim();
        const price = Number(body.price_per_night || 0);
        const capacity = Number(body.capacity || 0);
        const rooms = Math.max(1, Number(body.rooms || 2));
        const category = String(body.category || 'Pool Villa').trim();
        const address = String(body.address || '').trim();
        const description = String(body.description || '').trim();
        const facilities = Array.isArray(body.facilities) ? body.facilities : String(body.facilities || '').split(',').map((s) => s.trim()).filter(Boolean);
        const heroImage = String(body.hero_image || '/assets/photos/villa-lembayung-1.jpg').trim();

        if (!name || price < 100000 || capacity < 1 || !facilities.length || !heroImage) {
          return json(res, 400, { error: 'Nama villa, harga per malam, kapasitas, fasilitas, dan minimal 1 foto wajib diisi (FR-02).' });
        }
        const partner = db.prepare('SELECT city FROM partners WHERE id = ?').get(partnerId);
        const slug = `${slugify(name)}-${randomCode('', 3).toLowerCase()}`;
        const ins = db.prepare(`
          INSERT INTO villas (
            partner_id, slug, name, category, city, address, price_per_night,
            rooms, bathrooms, capacity, area_sqm, description, facilities_json, hero_image, gallery_json, is_active
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 210, ?, ?, ?, ?, 1)
        `).run(
          partnerId, slug, name, category, body.city || partner.city, address || partner.city,
          price, rooms, rooms, capacity, description || `Villa resmi dengan fasilitas lengkap di ${partner.city}.`,
          JSON.stringify(facilities), heroImage, JSON.stringify([heroImage, '/assets/photos/instay-room.jpg'])
        );
        return json(res, 201, { ok: true, villa: hydrateVilla(db.prepare('SELECT * FROM villas WHERE id = ?').get(Number(ins.lastInsertRowid))) });
      }

      if (method === 'PUT' && pathname.match(/^\/api\/partner\/villas\/\d+$/)) {
        const vid = Number(pathname.split('/').pop());
        const existing = db.prepare('SELECT * FROM villas WHERE id = ? AND partner_id = ?').get(vid, partnerId);
        if (!existing) return json(res, 404, { error: 'Unit villa tidak ditemukan.' });
        const body = await readJsonBody(req);
        const isActive = body.is_active !== undefined ? (body.is_active ? 1 : 0) : existing.is_active;
        const name = body.name ? String(body.name).trim() : existing.name;
        const price = body.price_per_night ? Number(body.price_per_night) : existing.price_per_night;
        const capacity = body.capacity ? Number(body.capacity) : existing.capacity;
        const description = body.description !== undefined ? String(body.description).trim() : existing.description;
        db.prepare(`
          UPDATE villas SET name = ?, price_per_night = ?, capacity = ?, description = ?, is_active = ?
          WHERE id = ?
        `).run(name, price, capacity, description, isActive, vid);
        return json(res, 200, { ok: true, villa: hydrateVilla(db.prepare('SELECT * FROM villas WHERE id = ?').get(vid)) });
      }

      if (method === 'DELETE' && pathname.match(/^\/api\/partner\/villas\/\d+$/)) {
        const vid = Number(pathname.split('/').pop());
        const existing = db.prepare('SELECT * FROM villas WHERE id = ? AND partner_id = ?').get(vid, partnerId);
        if (!existing) return json(res, 404, { error: 'Unit villa tidak ditemukan.' });
        // FR-02 AC #3: Villa with active bookings cannot be deleted
        const activeCnt = db.prepare(`
          SELECT COUNT(*) AS c FROM bookings
          WHERE villa_id = ? AND booking_status IN ('Menunggu Pembayaran','Lunas','Check-in')
        `).get(vid).c;
        if (activeCnt > 0) {
          return json(res, 409, {
            error: `Villa tidak dapat dihapus karena masih memiliki ${activeCnt} booking aktif. Gunakan tombol Nonaktifkan sebagai gantinya (FR-02).`,
          });
        }
        db.prepare('DELETE FROM villas WHERE id = ?').run(vid);
        return json(res, 200, { ok: true });
      }

      if (method === 'PUT' && pathname === '/api/partner/settings') {
        const body = await readJsonBody(req);
        const cur = db.prepare('SELECT * FROM partners WHERE id = ?').get(partnerId);
        const brandName = String(body.brand_name || cur.brand_name).trim();
        const monogram = String(body.monogram || cur.monogram).trim().toUpperCase().slice(0, 3);
        const tagline = String(body.tagline ?? cur.tagline).trim();
        const primaryColor = /^#[0-9a-fA-F]{6}$/.test(body.primary_color || '') ? body.primary_color : cur.primary_color;
        const accentColor = /^#[0-9a-fA-F]{6}$/.test(body.accent_color || '') ? body.accent_color : cur.accent_color;
        const notifyWa = body.notify_wa !== undefined ? (body.notify_wa ? 1 : 0) : cur.notify_wa;
        const notifyEmail = body.notify_email !== undefined ? (body.notify_email ? 1 : 0) : cur.notify_email;
        let methods = Array.isArray(body.payment_methods) ? body.payment_methods : JSON.parse(cur.payment_methods_json);
        if (!methods.includes('qris')) methods.unshift('qris'); // FR-06: QRIS always available as default
        const inStayFeatures = body.in_stay_features ? JSON.stringify(body.in_stay_features) : cur.in_stay_features_json;

        db.prepare(`
          UPDATE partners
          SET brand_name = ?, monogram = ?, tagline = ?, primary_color = ?, accent_color = ?,
              notify_wa = ?, notify_email = ?, payment_methods_json = ?, in_stay_features_json = ?,
              wifi_ssid = ?, wifi_pass = ?, house_rules = ?
          WHERE id = ?
        `).run(
          brandName, monogram, tagline, primaryColor, accentColor,
          notifyWa, notifyEmail, JSON.stringify(methods), inStayFeatures,
          String(body.wifi_ssid ?? cur.wifi_ssid),
          String(body.wifi_pass ?? cur.wifi_pass),
          String(body.house_rules ?? cur.house_rules),
          partnerId
        );
        const updated = db.prepare('SELECT * FROM partners WHERE id = ?').get(partnerId);
        updated.payment_methods = JSON.parse(updated.payment_methods_json);
        updated.in_stay_features = JSON.parse(updated.in_stay_features_json);
        return json(res, 200, { ok: true, partner: updated });
      }

      if (method === 'POST' && pathname === '/api/partner/menus') {
        const body = await readJsonBody(req);
        const name = String(body.name || '').trim();
        const category = String(body.category || 'Makanan').trim();
        const price = Math.max(5000, Number(body.price || 0));
        if (!name || !price) return json(res, 400, { error: 'Nama menu dan harga wajib diisi.' });
        const ins = db.prepare('INSERT INTO in_stay_menus (partner_id, name, category, price, available) VALUES (?, ?, ?, ?, 1)')
          .run(partnerId, name, category, price);
        return json(res, 201, { ok: true, menu: db.prepare('SELECT * FROM in_stay_menus WHERE id = ?').get(Number(ins.lastInsertRowid)) });
      }

      if (method === 'PUT' && pathname.match(/^\/api\/partner\/instay-requests\/\d+$/)) {
        const rid = Number(pathname.split('/').pop());
        const body = await readJsonBody(req);
        const status = String(body.status || 'Diproses');
        if (!['Baru', 'Diproses', 'Selesai'].includes(status)) return json(res, 400, { error: 'Status tidak valid.' });
        db.prepare('UPDATE in_stay_requests SET status = ? WHERE id = ? AND partner_id = ?').run(status, rid, partnerId);
        return json(res, 200, { ok: true });
      }

      if (method === 'GET' && pathname === '/api/partner/export.csv') {
        const rows = db.prepare(`
          SELECT b.booking_code, b.guest_name, b.guest_email, v.name AS villa_name, b.check_in, b.check_out,
                 b.nights, b.total_amount, b.payment_method, b.payment_status, b.booking_status, b.created_at
          FROM bookings b JOIN villas v ON v.id = b.villa_id
          WHERE b.partner_id = ? ORDER BY b.id DESC
        `).all(partnerId);
        const header = 'Kode Booking,Nama Tamu,Email,Unit Villa,Check-in,Check-out,Malam,Total (IDR),Metode,Pembayaran,Status,Dibuat';
        const lines = [header, ...rows.map((r) => [
          r.booking_code, r.guest_name, r.guest_email, r.villa_name, r.check_in, r.check_out,
          r.nights, r.total_amount, r.payment_method, r.payment_status, r.booking_status, r.created_at,
        ].map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))];
        res.writeHead(200, {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="laporan-transaksi-villa.csv"',
        });
        return res.end(lines.join('\r\n'));
      }
    }

    // -------------------------------------------------------------------------
    // 12. SUPER ADMIN PLATFORM OVERVIEW (PARTNERS + SAAS REVENUE + FINANCIALS)
    // -------------------------------------------------------------------------
    if (pathname.startsWith('/api/superadmin/')) {
      const user = getSessionUser(req);
      if (!user || user.role !== 'super_admin') {
        return json(res, 403, { error: 'Akses khusus Super Admin platform Villa Revolution.' });
      }
      if (method === 'GET' && pathname === '/api/superadmin/overview') {
        const partners = db.prepare(`
          SELECT p.*,
            (SELECT COUNT(*) FROM villas v WHERE v.partner_id = p.id AND v.is_active = 1) AS active_villas,
            (SELECT COUNT(*) FROM bookings b WHERE b.partner_id = p.id) AS total_bookings,
            (SELECT COALESCE(SUM(b.total_amount),0) FROM bookings b WHERE b.partner_id = p.id AND b.payment_status = 'PAID') AS gmv
          FROM partners p ORDER BY p.id DESC
        `).all();
        const templateOrders = db.prepare(`
          SELECT t.*, p.brand_name, p.city FROM template_orders t JOIN partners p ON p.id = t.partner_id
          ORDER BY t.id DESC
        `).all();
        const callbacks = db.prepare('SELECT * FROM payment_callbacks ORDER BY id DESC LIMIT 20').all();
        const totalSaasRevenue = templateOrders.filter((t) => t.payment_status === 'PAID').reduce((s, t) => s + Number(t.total_amount), 0);
        const totalGmv = partners.reduce((s, p) => s + Number(p.gmv), 0);
        const financialModel = loadFinancialSummary();
        return json(res, 200, {
          kpi: {
            total_partners: partners.length,
            active_partners: partners.filter((p) => p.plan_status === 'active').length,
            total_saas_revenue: totalSaasRevenue,
            total_marketplace_gmv: totalGmv,
            midtrans_callbacks: callbacks.length,
          },
          partners,
          template_orders: templateOrders,
          callbacks,
          financial_model: financialModel,
        });
      }

      if (method === 'PUT' && pathname.match(/^\/api\/superadmin\/partners\/\d+$/)) {
        const pid = Number(pathname.split('/').pop());
        const body = await readJsonBody(req);
        const p = db.prepare('SELECT * FROM partners WHERE id = ?').get(pid);
        if (!p) return json(res, 404, { error: 'Mitra tidak ditemukan.' });
        const featured = body.featured_promo !== undefined ? (body.featured_promo ? 1 : 0) : p.featured_promo;
        const status = ['active', 'suspended', 'pending_payment'].includes(body.plan_status) ? body.plan_status : p.plan_status;
        db.prepare('UPDATE partners SET featured_promo = ?, plan_status = ? WHERE id = ?').run(featured, status, pid);
        return json(res, 200, { ok: true });
      }
    }

    return json(res, 404, { error: `Endpoint API tidak ditemukan: ${method} ${pathname}` });
  } catch (err) {
    console.error('[API ERROR]', err);
    return json(res, 500, { error: err.message || 'Terjadi kesalahan pada server.' });
  }
}
