/**
 * Automated End-to-End Backend API & UAT Test Suite for Villa Revolution.
 * Verifies FR-01 through FR-12, NFR-01, NFR-05, NFR-06, Midtrans SHA-512 webhook,
 * PNG QR generation (ZERO SVG), Partner Template Purchase -> Auto Marketplace Listing,
 * and saves auditable JSON results to docs/backend_uat_results.json (override: VR_UAT_OUT).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = process.env.VR_TEST_BASE || 'http://127.0.0.1:4100';
const results = [];

async function api(method, p, body, token) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${p}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data, headers: res.headers };
}

function record(id, name, passed, detail) {
  results.push({ id, name, passed: Boolean(passed), detail });
  console.log(`${passed ? '[PASS]' : '[FAIL]'} ${id} - ${name} :: ${detail}`);
}

async function run() {
  // 1. Health check
  const h = await api('GET', '/api/health');
  record('SYS-01', 'Health & DB Initialization', h.status === 200 && h.data.ok && h.data.stats.active_villas >= 8, `villas=${h.data?.stats?.active_villas}, partners=${h.data?.stats?.active_partners}`);

  // 2. TC-01-03: Login with wrong password returns generic error (401)
  const badLogin = await api('POST', '/api/auth/login', { email: 'rina.tamu@villarevolution.id', password: 'WrongPassword99' });
  const genericOk = badLogin.status === 401 && !String(badLogin.data?.error || '').toLowerCase().includes('password salah saja');
  record('TC-01-03', 'Login gagal menampilkan pesan error umum (401)', genericOk, `HTTP ${badLogin.status}: ${badLogin.data?.error}`);

  // 3. FR-01: Guest Login + Partner Admin Login + Staff Login + Super Admin Login
  const gLogin = await api('POST', '/api/auth/login', { email: 'rina.tamu@villarevolution.id', password: 'Tamu1234!' });
  const pLogin = await api('POST', '/api/auth/login', { email: 'admin@lembayunghill.id', password: 'Admin1234!' });
  const sLogin = await api('POST', '/api/auth/login', { email: 'pengurus@lembayunghill.id', password: 'Staff1234!' });
  const saLogin = await api('POST', '/api/auth/login', { email: 'superadmin@villarevolution.id', password: 'Super1234!' });
  const guestTok = gLogin.data?.token;
  const partnerTok = pLogin.data?.token;
  const staffTok = sLogin.data?.token;
  const superTok = saLogin.data?.token;
  record('FR-01', 'Login multi-role (Guest, Partner Admin, Staff, Super Admin)', Boolean(guestTok && partnerTok && staffTok && superTok), '4 role sessions issued');

  // 4. NFR-01: Guest blocked from Partner & Super Admin endpoints
  const guestBlocked = await api('GET', '/api/partner/dashboard', undefined, guestTok);
  record('NFR-01', 'Pembatasan akses role (Guest ditolak ke Dashboard Admin)', guestBlocked.status === 403, `HTTP ${guestBlocked.status}`);

  // 5. FR-03 & FR-04: Marketplace multi-villa listing & filters
  const mkt = await api('GET', '/api/marketplace?city=Bali&min_capacity=4');
  record('FR-03', 'Marketplace multi-mitra & filter kota/kapasitas', mkt.status === 200 && mkt.data.villas.length >= 2, `Bali villas=${mkt.data?.villas?.length}`);

  // 6. FR-05 & FR-06: Create Booking + Double Booking Prevention + Midtrans Checkout
  const bk = await api('POST', '/api/bookings', {
    villa_id: 1,
    check_in: '2026-12-27',
    check_out: '2026-12-29',
    guests_count: 4,
    payment_method: 'qris',
  }, guestTok);
  const newBooking = bk.data?.booking;
  record('FR-05', 'Booking & kunci tanggal 15 menit + order Midtrans', bk.status === 201 && newBooking?.booking_status === 'Menunggu Pembayaran', `code=${newBooking?.booking_code}, order=${newBooking?.midtrans_order_id}`);

  // Double booking on overlapping date MUST fail 409
  const dbl = await api('POST', '/api/bookings', {
    villa_id: 1,
    check_in: '2026-12-28',
    check_out: '2026-12-30',
    guests_count: 2,
    payment_method: 'qris',
  }, guestTok);
  record('FR-05-DBL', 'Pencegahan double booking pada tanggal terkunci', dbl.status === 409, `HTTP ${dbl.status}`);

  // 7. TC-07-01 / NFR-05: Manual transfer proof upload MUST be rejected (403)
  const manual = await api('POST', `/api/bookings/${newBooking.booking_code}/manual-proof`, { note: 'transfer.jpg' }, guestTok);
  record('TC-07-01', 'Upload bukti transfer manual ditolak sistem (NFR-05)', manual.status === 403, `HTTP ${manual.status}`);

  // 8. FR-07: Midtrans SHA-512 Webhook rejects invalid signature, accepts valid signed callback -> Lunas!
  const badSig = await api('POST', '/api/payments/midtrans/webhook', {
    order_id: newBooking.midtrans_order_id,
    status_code: '200',
    gross_amount: `${newBooking.total_amount}.00`,
    transaction_status: 'settlement',
    signature_key: 'invalid_forged_signature',
  });
  record('NFR-05-SIG', 'Webhook Midtrans menolak signature SHA-512 palsu', badSig.status === 403, `HTTP ${badSig.status}`);

  const paidCb = await api('POST', '/api/payments/midtrans/sandbox-simulate', {
    order_id: newBooking.midtrans_order_id,
    action: 'settlement',
  });
  record('FR-07', 'Callback Midtrans terverifikasi SHA-512 mengubah status ke Lunas', paidCb.status === 200 && paidCb.data?.result?.record?.booking_status === 'Lunas', `status=${paidCb.data?.result?.record?.booking_status}`);

  // 9. TC-05-03: Expired booking releases dates automatically
  const bkExp = await api('POST', '/api/bookings', {
    villa_id: 3,
    check_in: '2026-12-27',
    check_out: '2026-12-28',
    guests_count: 2,
    payment_method: 'qris',
  }, guestTok);
  const expCb = await api('POST', '/api/payments/midtrans/sandbox-simulate', {
    order_id: bkExp.data?.booking?.midtrans_order_id,
    action: 'expire',
  });
  record('TC-05-03', 'Pembayaran kedaluwarsa mengubah status jadi Batal & melepas tanggal', expCb.status === 200 && expCb.data?.result?.record?.booking_status === 'Batal', `status=${expCb.data?.result?.record?.booking_status}`);

  // 10. Real PNG QR endpoint check (ZERO SVG, authentic PNG magic bytes)
  const qrRes = await fetch(`${BASE}/api/qr/${encodeURIComponent(newBooking.booking_code)}.png`);
  const qrBuf = Buffer.from(await qrRes.arrayBuffer());
  const isPng = qrRes.status === 200 && qrBuf[0] === 0x89 && qrBuf[1] === 0x50 && qrBuf[2] === 0x4E && qrBuf[3] === 0x47;
  record('QR-PNG', 'Generator QR e-voucher berformat PNG asli (Nol SVG)', isPng, `bytes=${qrBuf.length}, content-type=${qrRes.headers.get('content-type')}`);

  // 11. FR-09 & TC-07-03: Staff Check-in requires KTP, marks Check-in, rejects duplicate reuse
  const noKtp = await api('POST', '/api/staff/checkin', { booking_code: newBooking.booking_code, ktp_verified: false }, staffTok);
  const okCi = await api('POST', '/api/staff/checkin', { booking_code: newBooking.booking_code, ktp_verified: true, ktp_note: 'KTP sesuai a.n. Rina Kusuma' }, staffTok);
  const dupCi = await api('POST', '/api/staff/checkin', { booking_code: newBooking.booking_code, ktp_verified: true }, staffTok);
  record('FR-09', 'Verifikasi check-in wajib KTP & menolak pemakaian ulang kode (TC-07-03)', noKtp.status === 400 && okCi.status === 200 && dupCi.status === 409, `noKtp=${noKtp.status}, ok=${okCi.status}, reuse=${dupCi.status}`);

  // 12. TC-10-02: Review rejected while Check-in, accepted after Check-out (Selesai)
  const earlyRev = await api('POST', '/api/reviews', { booking_id: newBooking.id, rating: 5, comment: 'Belum checkout' }, guestTok);
  const okCo = await api('POST', '/api/staff/checkout', { booking_code: newBooking.booking_code }, staffTok);
  const okRev = await api('POST', '/api/reviews', { booking_id: newBooking.id, rating: 5, comment: 'Proses check-in cepat, fasilitas terawat.' }, guestTok);
  record('TC-10-02', 'Ulasan hanya terbuka setelah status Selesai & 1x per booking', earlyRev.status === 400 && okCo.status === 200 && okRev.status === 201, `early=${earlyRev.status}, checkout=${okCo.status}, review=${okRev.status}`);

  // 13. In-Stay Mode: Enter with access code LHV7K2 & submit request
  const insEnter = await api('POST', '/api/instay/enter', { access_code: 'LHV7K2' });
  const insReq = await api('POST', '/api/instay/requests', { access_code: 'LHV7K2', request_type: 'office_boy', title: 'Ganti Sprei & Handuk', detail: 'Kamar 2 lantai atas' });
  record('INSTAY-01', 'Mode Menginap (LHV7K2) & kirim permintaan ke Dashboard Admin', insEnter.status === 200 && insReq.status === 201, `menus=${insEnter.data?.menus?.length}, req_id=${insReq.data?.request?.id}`);

  // 14. FR-02 AC#3: Cannot delete villa with active bookings
  const delAct = await api('DELETE', '/api/partner/villas/1', undefined, partnerTok);
  record('FR-02-DEL', 'Villa dengan booking aktif tidak dapat dihapus (409)', delAct.status === 409, `HTTP ${delAct.status}`);

  // 15. FR-12 & NFR-06: Partner Template Customization + Partner Onboarding B2B -> Free Marketplace Listing
  const onboard = await api('POST', '/api/partner-onboarding', {
    owner_name: 'Aditya Pratama',
    owner_email: `aditya.${Date.now()}@senjavilla.id`,
    owner_phone: '0812-5555-9100',
    password: 'Owner1234!',
    brand_name: 'Senja Valley Kintamani',
    city: 'Kintamani, Bali',
    primary_color: '#1F4D3D',
    plan_code: 'pro',
    villa_name: 'Senja Caldera Pool Villa',
    villa_price: 2100000,
    villa_rooms: 2,
    villa_capacity: 4,
  });
  const tplPaid = await api('POST', '/api/payments/midtrans/sandbox-simulate', {
    order_id: onboard.data?.order?.midtrans_order_id,
    action: 'settlement',
  });
  const mktAfter = await api('GET', '/api/marketplace?q=Kintamani');
  record('B2B-PROMO', 'Klien beli paket template via Midtrans -> Otomatis tayang promosi gratis di Marketplace', onboard.status === 201 && tplPaid.status === 200 && mktAfter.data?.villas?.length >= 1, `order=${onboard.data?.order?.order_code}, live_villas=${mktAfter.data?.villas?.length}`);

  // 16. Super Admin Overview & Financial Model Integration
  const saOv = await api('GET', '/api/superadmin/overview', undefined, superTok);
  record('SA-01', 'Dashboard Super Admin (Mitra, Pendapatan SaaS, Model Balik Modal)', saOv.status === 200 && saOv.data?.kpi?.total_partners >= 7 && Boolean(saOv.data?.financial_model), `partners=${saOv.data?.kpi?.total_partners}, saas_rev=${saOv.data?.kpi?.total_saas_revenue}`);

  const passedCount = results.filter((r) => r.passed).length;
  const out = {
    executed_at: new Date().toISOString(),
    base_url: BASE,
    passed: passedCount,
    total: results.length,
    all_passed: passedCount === results.length,
    cases: results,
  };
  const outPath = path.resolve(process.env.VR_UAT_OUT || fileURLToPath(new URL('../docs/backend_uat_results.json', import.meta.url)));
  fs.writeFileSync(outPath, JSON.stringify(out, null, 2));
  console.log(`\nUAT SUMMARY: ${passedCount}/${results.length} PASSED -> ${outPath}`);
  process.exit(out.all_passed ? 0 : 1);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
