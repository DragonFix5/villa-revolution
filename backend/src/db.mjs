import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DEFAULT_DB = path.resolve(process.env.VR_DB_PATH || path.join(process.cwd(), 'data', 'villa.db'));
fs.mkdirSync(path.dirname(DEFAULT_DB), { recursive: true });

export const db = new DatabaseSync(DEFAULT_DB);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, keyHex] = stored.split(':');
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('guest','partner_admin','staff','super_admin')),
      partner_id INTEGER NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS partners (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      brand_name TEXT NOT NULL,
      monogram TEXT NOT NULL DEFAULT 'VR',
      tagline TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      plan_code TEXT NOT NULL DEFAULT 'pro',
      plan_status TEXT NOT NULL DEFAULT 'active',
      primary_color TEXT NOT NULL DEFAULT '#1B4332',
      accent_color TEXT NOT NULL DEFAULT '#B45309',
      notify_wa INTEGER NOT NULL DEFAULT 1,
      notify_email INTEGER NOT NULL DEFAULT 1,
      payment_methods_json TEXT NOT NULL DEFAULT '["qris","bca_va","bni_va","gopay"]',
      in_stay_features_json TEXT NOT NULL DEFAULT '{"office_boy":true,"food_order":true,"laundry":true,"extra_rent":true,"villa_info":true,"help_report":true}',
      featured_promo INTEGER NOT NULL DEFAULT 1,
      wifi_ssid TEXT NOT NULL DEFAULT '',
      wifi_pass TEXT NOT NULL DEFAULT '',
      house_rules TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS villas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      partner_id INTEGER NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Pool Villa',
      city TEXT NOT NULL,
      address TEXT NOT NULL,
      price_per_night INTEGER NOT NULL,
      rooms INTEGER NOT NULL DEFAULT 2,
      bathrooms INTEGER NOT NULL DEFAULT 2,
      capacity INTEGER NOT NULL DEFAULT 4,
      area_sqm INTEGER NOT NULL DEFAULT 180,
      description TEXT NOT NULL,
      facilities_json TEXT NOT NULL DEFAULT '[]',
      hero_image TEXT NOT NULL,
      gallery_json TEXT NOT NULL DEFAULT '[]',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (partner_id) REFERENCES partners(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_code TEXT NOT NULL UNIQUE,
      access_code TEXT NOT NULL UNIQUE,
      villa_id INTEGER NOT NULL,
      partner_id INTEGER NOT NULL,
      guest_user_id INTEGER NULL,
      guest_name TEXT NOT NULL,
      guest_email TEXT NOT NULL,
      guest_phone TEXT NOT NULL,
      check_in TEXT NOT NULL,
      check_out TEXT NOT NULL,
      nights INTEGER NOT NULL,
      guests_count INTEGER NOT NULL DEFAULT 2,
      price_per_night INTEGER NOT NULL,
      subtotal INTEGER NOT NULL,
      total_amount INTEGER NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'qris',
      payment_status TEXT NOT NULL DEFAULT 'PENDING',
      booking_status TEXT NOT NULL DEFAULT 'Menunggu Pembayaran',
      midtrans_order_id TEXT NOT NULL UNIQUE,
      midtrans_snap_token TEXT NULL,
      midtrans_redirect_url TEXT NULL,
      hold_expires_at TEXT NOT NULL,
      ktp_verified INTEGER NOT NULL DEFAULT 0,
      ktp_note TEXT NOT NULL DEFAULT '',
      checked_in_at TEXT NULL,
      checked_out_at TEXT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (villa_id) REFERENCES villas(id),
      FOREIGN KEY (partner_id) REFERENCES partners(id)
    );

    CREATE TABLE IF NOT EXISTS template_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_code TEXT NOT NULL UNIQUE,
      partner_id INTEGER NOT NULL,
      owner_user_id INTEGER NOT NULL,
      plan_code TEXT NOT NULL,
      plan_name TEXT NOT NULL,
      setup_fee INTEGER NOT NULL,
      monthly_fee INTEGER NOT NULL,
      total_amount INTEGER NOT NULL,
      midtrans_order_id TEXT NOT NULL UNIQUE,
      midtrans_snap_token TEXT NULL,
      midtrans_redirect_url TEXT NULL,
      payment_status TEXT NOT NULL DEFAULT 'PENDING',
      paid_at TEXT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (partner_id) REFERENCES partners(id),
      FOREIGN KEY (owner_user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS in_stay_menus (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      partner_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Makanan',
      price INTEGER NOT NULL,
      available INTEGER NOT NULL DEFAULT 1,
      FOREIGN KEY (partner_id) REFERENCES partners(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS in_stay_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      partner_id INTEGER NOT NULL,
      booking_id INTEGER NOT NULL,
      guest_name TEXT NOT NULL,
      villa_name TEXT NOT NULL,
      request_type TEXT NOT NULL,
      title TEXT NOT NULL,
      detail TEXT NOT NULL DEFAULT '',
      total_amount INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Baru',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (partner_id) REFERENCES partners(id),
      FOREIGN KEY (booking_id) REFERENCES bookings(id)
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_id INTEGER NOT NULL UNIQUE,
      villa_id INTEGER NOT NULL,
      user_id INTEGER NULL,
      guest_name TEXT NOT NULL,
      rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
      comment TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (booking_id) REFERENCES bookings(id),
      FOREIGN KEY (villa_id) REFERENCES villas(id)
    );

    CREATE TABLE IF NOT EXISTS payment_callbacks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id TEXT NOT NULL,
      source TEXT NOT NULL,
      status_code TEXT NOT NULL DEFAULT '',
      transaction_status TEXT NOT NULL DEFAULT '',
      gross_amount TEXT NOT NULL DEFAULT '',
      signature_valid INTEGER NOT NULL DEFAULT 0,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

export function seedIfEmpty() {
  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM partners').get();
  if (countRow && countRow.cnt > 0) return;

  const insPartner = db.prepare(`
    INSERT INTO partners (
      slug, brand_name, monogram, tagline, city, phone, email, plan_code, plan_status,
      primary_color, accent_color, notify_wa, notify_email, payment_methods_json,
      featured_promo, wifi_ssid, wifi_pass, house_rules
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, 1, 1, ?, ?, ?, ?, ?)
  `);

  const partnersData = [
    [
      'lembayung-hill', 'Lembayung Hill Villa', 'LH',
      'Villa privat berlatar Gunung Panderman dengan kolam hangat dan layanan menginap digital.',
      'Kota Batu', '0812-3401-8890', 'admin@lembayunghill.id', 'pro', '#1B4332', '#B45309',
      '["qris","bca_va","bni_va","gopay"]', 1,
      'Lembayung_Guest_5G', 'BatuSejuk2026',
      'Check-in mulai 14:00 WIB, Check-out maksimal 12:00 WIB. Kolam renang privat aktif 24 jam, mohon jaga ketenangan setelah pukul 22:00 WIB.'
    ],
    [
      'teduh-ubud', 'Teduh Villa Ubud', 'TU',
      'Hunian tropis kayu jati dan batu alam menghadap terasering sawah Ubud.',
      'Ubud, Bali', '0813-5520-4411', 'admin@teduhvilla.id', 'resort', '#8C3B1A', '#1B4332',
      '["qris","bca_va","bri_va","gopay"]', 1,
      'TeduhUbud_Fiber', 'SawahTenang26',
      'Check-in 15:00 WITA, Check-out 12:00 WITA. Sarapan terapung dapat dipesan melalui menu In-Stay paling lambat pukul 20:00 WITA.'
    ],
    [
      'aruna-canggu', 'Aruna Cliff Canggu', 'AC',
      'Arsitektur tropis modern 8 menit menuju pantai Berawa dengan ruang keluarga terbuka.',
      'Canggu, Bali', '0818-7741-2090', 'stay@arunacanggu.id', 'pro', '#1E3A5F', '#B45309',
      '["qris","bca_va","gopay"]', 1,
      'ArunaCanggu_Mesh', 'BerawaSunset26',
      'Check-in 14:00 WITA, Check-out 11:30 WITA. Area parkir muat 2 mobil, tersedia layanan antar-jemput bandara sesuai permintaan.'
    ],
    [
      'selaras-lembang', 'Selaras Forest Lembang', 'SF',
      'Kabin kayu dan kaca di tengah hutan pinus sejuk Lembang untuk keluarga maupun retreat tim.',
      'Lembang, Bandung', '0811-2209-6754', 'halo@selaraslembang.id', 'starter', '#365314', '#A16207',
      '["qris","bni_va"]', 1,
      'SelarasPinus_WiFi', 'LembangDingin26',
      'Check-in 14:00 WIB, Check-out 12:00 WIB. Tersedia area api unggun dan alat BBQ di teras belakang.'
    ],
    [
      'cakrawala-puncak', 'Cakrawala Ridge Puncak', 'CR',
      'Villa kaca perbukitan menghadap lembah Cisarua dengan kolam infinity air hangat.',
      'Puncak, Bogor', '0812-8901-3342', 'cs@cakrawalaridge.id', 'pro', '#292524', '#B45309',
      '["qris","bca_va","bri_va"]', 1,
      'Cakrawala_5G', 'PuncakAsri2026',
      'Check-in 14:00 WIB, Check-out 12:00 WIB. Bebas ganjil-genap melalui jalur alternatif Gunung Mas.'
    ],
    [
      'saraswati-jogja', 'Saraswati Heritage Jogja', 'SH',
      'Villa courtyard bergaya Jawa kontemporer dengan taman tropis tenang di utara Yogyakarta.',
      'Yogyakarta', '0815-6678-1120', 'reservasi@saraswatijogja.id', 'starter', '#6B3E26', '#1B4332',
      '["qris","bni_va","gopay"]', 1,
      'Saraswati_Courtyard', 'JogjaIstimewa26',
      'Check-in 14:00 WIB, Check-out 12:00 WIB. Tersedia sepeda ontel gratis bagi tamu menginap.'
    ],
  ];

  const partnerIds = {};
  for (const row of partnersData) {
    const res = insPartner.run(...row);
    partnerIds[row[0]] = Number(res.lastInsertRowid);
  }

  // Users (5 default accounts covering every role)
  const insUser = db.prepare(`
    INSERT INTO users (name, email, phone, password_hash, role, partner_id)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const uGuest = Number(insUser.run('Rina Kusuma', 'rina.tamu@villarevolution.id', '0812-8899-1024', hashPassword('Tamu1234!'), 'guest', null).lastInsertRowid);
  const uPartner1 = Number(insUser.run('Budi Santoso (Owner Lembayung)', 'admin@lembayunghill.id', '0812-3401-8890', hashPassword('Admin1234!'), 'partner_admin', partnerIds['lembayung-hill']).lastInsertRowid);
  const uPartner2 = Number(insUser.run('Made Wijaya (Owner Teduh)', 'admin@teduhvilla.id', '0813-5520-4411', hashPassword('Admin1234!'), 'partner_admin', partnerIds['teduh-ubud']).lastInsertRowid);
  insUser.run('Agus Pratama (Pengurus Lembayung)', 'pengurus@lembayunghill.id', '0813-9021-4402', hashPassword('Staff1234!'), 'staff', partnerIds['lembayung-hill']);
  insUser.run('I Made Anggirah Kesa (Super Admin)', 'superadmin@villarevolution.id', '0811-1632-4300', hashPassword('Super1234!'), 'super_admin', null);
  const uPartner3 = Number(insUser.run('Nadia Prameswari (Owner Aruna)', 'stay@arunacanggu.id', '0818-7741-2090', hashPassword('Admin1234!'), 'partner_admin', partnerIds['aruna-canggu']).lastInsertRowid);
  const uPartner4 = Number(insUser.run('Hendra Gunawan (Owner Selaras)', 'halo@selaraslembang.id', '0811-2209-6754', hashPassword('Admin1234!'), 'partner_admin', partnerIds['selaras-lembang']).lastInsertRowid);
  const uPartner5 = Number(insUser.run('Dimas Saputra (Owner Cakrawala)', 'cs@cakrawalaridge.id', '0812-8901-3342', hashPassword('Admin1234!'), 'partner_admin', partnerIds['cakrawala-puncak']).lastInsertRowid);
  const uPartner6 = Number(insUser.run('Ratna Dewi (Owner Saraswati)', 'reservasi@saraswatijogja.id', '0815-6678-1120', hashPassword('Admin1234!'), 'partner_admin', partnerIds['saraswati-jogja']).lastInsertRowid);

  // Villas (8 curated Indonesian villas across 6 partners)
  const insVilla = db.prepare(`
    INSERT INTO villas (
      partner_id, slug, name, category, city, address, price_per_night,
      rooms, bathrooms, capacity, area_sqm, description, facilities_json,
      hero_image, gallery_json, is_active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  const villasData = [
    [
      partnerIds['lembayung-hill'], 'lembayung-hill-deluxe', 'Lembayung Hill Deluxe 3BR', 'Mountain Pool Villa',
      'Kota Batu', 'Jl. Abdul Gani Atas No. 18, Ngaglik, Kota Batu, Jawa Timur', 1450000,
      3, 3, 6, 240,
      'Villa tiga kamar tidur dengan kolam renang privat air hangat dan panorama langsung ke lereng Gunung Panderman. Dilengkapi dapur bersih lengkap, ruang keluarga terbuka, area BBQ, serta akses 10 menit ke Jatim Park dan Alun-Alun Kota Batu.',
      JSON.stringify(['Kolam Renang Privat', 'Wi-Fi Fiber 100 Mbps', 'Dapur Lengkap', 'Area BBQ', 'Parkir 2 Mobil', 'Pemanas Air', 'Smart TV 55 Inch']),
      '/assets/photos/villa-lembayung-1.jpg',
      JSON.stringify(['/assets/photos/villa-lembayung-1.jpg', '/assets/photos/villa-lembayung-2.jpg', '/assets/photos/instay-room.jpg'])
    ],
    [
      partnerIds['lembayung-hill'], 'lembayung-pine-pavilion', 'Lembayung Pine Pavilion 4BR', 'Family Villa',
      'Kota Batu', 'Jl. Panderman Hill Blok C-4, Kota Batu, Jawa Timur', 1950000,
      4, 4, 8, 310,
      'Unit paviliun kayu pinus dan kaca dengan dek rooftop menghadap lampu kota Batu pada malam hari. Sangat cocok untuk rombongan keluarga besar dan acara kumpul akhir pekan dengan layanan in-stay langsung ke kamar.',
      JSON.stringify(['Kolam Renang Privat', 'Dek Rooftop', 'Wi-Fi Fiber', 'Area BBQ', 'Dapur Lengkap', 'Parkir 3 Mobil']),
      '/assets/photos/villa-lembayung-3.jpg',
      JSON.stringify(['/assets/photos/villa-lembayung-3.jpg', '/assets/photos/villa-lembayung-2.jpg', '/assets/photos/instay-dining.jpg'])
    ],
    [
      partnerIds['teduh-ubud'], 'teduh-sawah-pool-villa', 'Teduh Sawah Infinity Villa', 'Tropical Resort Villa',
      'Ubud, Bali', 'Jl. Raya Sayan No. 42, Ubud, Gianyar, Bali', 2350000,
      2, 2, 4, 210,
      'Dirancang menggunakan kayu jati daur ulang dan batu paras Bali, menghadap langsung ke lembah hijau Ubud. Menawarkan kolam infinity 11 meter, bale bengong privat, serta layanan sarapan terapung dari dapur internal villa.',
      JSON.stringify(['Infinity Pool', 'Pemandangan Sawah', 'Floating Breakfast', 'Wi-Fi Fiber', 'Bathtub Batu Alam', 'AC di Semua Kamar']),
      '/assets/photos/villa-teduh-1.jpg',
      JSON.stringify(['/assets/photos/villa-teduh-1.jpg', '/assets/photos/villa-teduh-2.jpg', '/assets/photos/villa-teduh-3.jpg'])
    ],
    [
      partnerIds['teduh-ubud'], 'teduh-sanctuary-4br', 'Teduh Sanctuary Residence 4BR', 'Luxury Estate',
      'Ubud, Bali', 'Banjar Kutuh Kaja, Petulu, Ubud, Gianyar, Bali', 3400000,
      4, 5, 8, 420,
      'Kompleks villa privat empat kamar untuk keluarga dan workation tim kecil. Memiliki dua paviliun tidur terpisah, ruang kerja berpemandangan taman tropis, serta staf housekeeping penuh waktu.',
      JSON.stringify(['Infinity Pool', 'Ruang Kerja Privat', 'Wi-Fi 150 Mbps', 'Dapur Koki', 'Taman Tropis', 'Parkir 3 Mobil']),
      '/assets/photos/villa-teduh-2.jpg',
      JSON.stringify(['/assets/photos/villa-teduh-2.jpg', '/assets/photos/villa-teduh-3.jpg', '/assets/photos/instay-dining.jpg'])
    ],
    [
      partnerIds['aruna-canggu'], 'aruna-tropical-loft', 'Aruna Tropical Loft 3BR', 'Modern Coastal Villa',
      'Canggu, Bali', 'Jl. Pantai Berawa Gg. Melati No. 9, Kuta Utara, Badung, Bali', 2650000,
      3, 3, 6, 260,
      'Villa minimalis dengan dinding semen ekspos hangat dan ruang tamu sunken sofa di tepi kolam renang. Berjarak 8 menit berkendara menuju Pantai Berawa serta deretan kafe dan restoran populer di Canggu.',
      JSON.stringify(['Kolam Renang Privat', 'Sunken Lounge', 'Wi-Fi Fiber 200 Mbps', 'Dapur Modern', 'Parkir Mobil & Motor', 'AC & Smart TV']),
      '/assets/photos/villa-aruna-1.jpg',
      JSON.stringify(['/assets/photos/villa-aruna-1.jpg', '/assets/photos/villa-aruna-2.jpg', '/assets/photos/instay-room.jpg'])
    ],
    [
      partnerIds['selaras-lembang'], 'selaras-timber-cabin', 'Selaras Timber Cabin 2BR', 'Forest Cabin Villa',
      'Lembang, Bandung', 'Jl. Maribaya Timur Km 4, Lembang, Bandung Barat', 1250000,
      2, 2, 4, 155,
      'Kabin kayu hangat di tepi hutan pinus Lembang dengan teras luas dan perapian luar ruang. Udara sejuk alami sepanjang hari, ideal untuk liburan singkat dari Jakarta dan Bandung.',
      JSON.stringify(['Teras Hutan Pinus', 'Area Api Unggun', 'Wi-Fi Cepat', 'Dapur Lengkap', 'Pemanas Air', 'Parkir Luas']),
      '/assets/photos/villa-selaras-1.jpg',
      JSON.stringify(['/assets/photos/villa-selaras-1.jpg', '/assets/photos/instay-room.jpg', '/assets/photos/villa-lembayung-3.jpg'])
    ],
    [
      partnerIds['cakrawala-puncak'], 'cakrawala-glass-villa', 'Cakrawala Glass Ridge 3BR', 'Hilltop Pool Villa',
      'Puncak, Bogor', 'Jl. Citeko Panjang No. 27, Cisarua, Kabupaten Bogor', 1750000,
      3, 3, 6, 275,
      'Villa berdinding kaca panoramik di punggungan bukit Cisarua dengan pemandangan langsung ke Gunung Pangrango. Dilengkapi kolam renang air hangat, ruang karaoke keluarga, dan halaman rumput luas.',
      JSON.stringify(['Kolam Air Hangat', 'Pemandangan Gunung', 'Wi-Fi Fiber', 'Area BBQ', 'Halaman Rumput', 'Parkir 4 Mobil']),
      '/assets/photos/villa-cakrawala-1.jpg',
      JSON.stringify(['/assets/photos/villa-cakrawala-1.jpg', '/assets/photos/villa-aruna-2.jpg', '/assets/photos/instay-dining.jpg'])
    ],
    [
      partnerIds['saraswati-jogja'], 'saraswati-courtyard-villa', 'Saraswati Courtyard 2BR', 'Heritage Villa',
      'Yogyakarta', 'Jl. Kaliurang Km 9,5, Ngaglik, Sleman, Yogyakarta', 1150000,
      2, 2, 4, 190,
      'Perpaduan pendopo kayu Jawa dan kenyamanan modern di kawasan tenang Sleman. Memiliki kolam renang halaman dalam yang sangat privat, taman kamboja, dan akses 20 menit ke pusat kota Yogyakarta.',
      JSON.stringify(['Kolam Renang Privat', 'Taman Courtyard', 'Wi-Fi Fiber', 'Dapur Lengkap', 'Sepeda Gratis', 'Parkir 2 Mobil']),
      '/assets/photos/villa-saraswati-1.jpg',
      JSON.stringify(['/assets/photos/villa-saraswati-1.jpg', '/assets/photos/instay-room.jpg', '/assets/photos/villa-teduh-3.jpg'])
    ],
  ];

  const villaIds = {};
  for (const v of villasData) {
    const res = insVilla.run(...v);
    villaIds[v[1]] = Number(res.lastInsertRowid);
  }

  // Seed Template Purchase Orders (B2B SaaS sales proving business model in Super Admin!)
  const insTpl = db.prepare(`
    INSERT INTO template_orders (
      order_code, partner_id, owner_user_id, plan_code, plan_name,
      setup_fee, monthly_fee, total_amount, midtrans_order_id, payment_status, paid_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PAID', ?)
  `);
  insTpl.run('TPL-2026-001', partnerIds['lembayung-hill'], uPartner1, 'pro', 'Paket Pro (Hingga 3 Unit + In-Stay)', 4500000, 750000, 5250000, 'VR-TPL-001', '2026-11-04 10:15:00');
  insTpl.run('TPL-2026-002', partnerIds['teduh-ubud'], uPartner2, 'resort', 'Paket Resort (Hingga 10 Unit + Featured)', 7500000, 1250000, 8750000, 'VR-TPL-002', '2026-11-09 14:22:00');
  insTpl.run('TPL-2026-003', partnerIds['aruna-canggu'], uPartner3, 'pro', 'Paket Pro (Hingga 3 Unit + In-Stay)', 4500000, 750000, 5250000, 'VR-TPL-003', '2026-11-16 09:40:00');
  insTpl.run('TPL-2026-004', partnerIds['selaras-lembang'], uPartner4, 'starter', 'Paket Starter (1 Unit Villa)', 2500000, 450000, 2950000, 'VR-TPL-004', '2026-11-21 16:05:00');
  insTpl.run('TPL-2026-005', partnerIds['cakrawala-puncak'], uPartner5, 'pro', 'Paket Pro (Hingga 3 Unit + In-Stay)', 4500000, 750000, 5250000, 'VR-TPL-005', '2026-11-28 11:30:00');
  insTpl.run('TPL-2026-006', partnerIds['saraswati-jogja'], uPartner6, 'starter', 'Paket Starter (1 Unit Villa)', 2500000, 450000, 2950000, 'VR-TPL-006', '2026-12-03 15:12:00');

  // Seed realistic Bookings covering ALL presentation demo flows!
  const insBooking = db.prepare(`
    INSERT INTO bookings (
      booking_code, access_code, villa_id, partner_id, guest_user_id,
      guest_name, guest_email, guest_phone, check_in, check_out, nights, guests_count,
      price_per_night, subtotal, total_amount, payment_method, payment_status,
      booking_status, midtrans_order_id, hold_expires_at, ktp_verified, checked_in_at, checked_out_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // 1. Booking LUNAS ready for Staff QR Check-in Demo (LMB-26X7-Q4K9)
  const b1 = Number(insBooking.run(
    'LMB-26X7-Q4K9', 'LHV9M4', villaIds['lembayung-hill-deluxe'], partnerIds['lembayung-hill'], uGuest,
    'Rina Kusuma', 'rina.tamu@villarevolution.id', '0812-8899-1024',
    '2026-12-14', '2026-12-16', 2, 4,
    1450000, 2900000, 2900000, 'qris', 'PAID', 'Lunas',
    'VR-BK-LMB26X7', '2026-12-10 12:00:00', 0, null, null
  ).lastInsertRowid);

  // 2. Booking CHECK-IN active right now for In-Stay Mode Demo (access code: LHV7K2)
  const b2 = Number(insBooking.run(
    'LMB-26A2-K8N1', 'LHV7K2', villaIds['lembayung-pine-pavilion'], partnerIds['lembayung-hill'], uGuest,
    'Rina Kusuma', 'rina.tamu@villarevolution.id', '0812-8899-1024',
    '2026-12-09', '2026-12-12', 3, 5,
    1950000, 5850000, 5850000, 'qris', 'PAID', 'Check-in',
    'VR-BK-LMB26A2', '2026-12-08 12:00:00', 1, '2026-12-09 14:18:00', null
  ).lastInsertRowid);

  // 3. Booking SELESAI ready for Guest Review Demo (FR-10)
  const b3 = Number(insBooking.run(
    'TDH-26C9-R3P5', 'TDH4R2', villaIds['teduh-sawah-pool-villa'], partnerIds['teduh-ubud'], uGuest,
    'Rina Kusuma', 'rina.tamu@villarevolution.id', '0812-8899-1024',
    '2026-11-20', '2026-11-22', 2, 2,
    2350000, 4700000, 4700000, 'bca_va', 'PAID', 'Selesai',
    'VR-BK-TDH26C9', '2026-11-18 12:00:00', 1, '2026-11-20 15:10:00', '2026-11-22 11:45:00'
  ).lastInsertRowid);

  // 4. Additional paid bookings across partners (for realistic calendar locks & revenue KPI)
  const b4 = Number(insBooking.run(
    'ARN-26D4-M7W2', 'ARN8P1', villaIds['aruna-tropical-loft'], partnerIds['aruna-canggu'], null,
    'Bagas Adi Nugroho', 'bagas.adi@gmail.com', '0819-3310-7821',
    '2026-12-18', '2026-12-21', 3, 6,
    2650000, 7950000, 7950000, 'qris', 'PAID', 'Lunas',
    'VR-BK-ARN26D4', '2026-12-01 12:00:00', 0, null, null
  ).lastInsertRowid);

  const b5 = Number(insBooking.run(
    'LMB-26F1-T5V8', 'LHV2C9', villaIds['lembayung-hill-deluxe'], partnerIds['lembayung-hill'], null,
    'Dewi Anggraini', 'dewi.anggraini@gmail.com', '0812-7745-9901',
    '2026-12-20', '2026-12-22', 2, 4,
    1450000, 2900000, 2900000, 'gopay', 'PAID', 'Selesai',
    'VR-BK-LMB26F1', '2026-11-12 12:00:00', 1, '2026-11-15 14:20:00', '2026-11-17 11:30:00'
  ).lastInsertRowid);

  insBooking.run(
    'CKW-26H8-Z2K4', 'CKW6N3', villaIds['cakrawala-glass-villa'], partnerIds['cakrawala-puncak'], null,
    'Reza Mahendra', 'reza.mahendra@gmail.com', '0817-4452-8812',
    '2026-12-24', '2026-12-26', 2, 6,
    1750000, 3500000, 3500000, 'qris', 'PAID', 'Lunas',
    'VR-BK-CKW26H8', '2026-12-02 12:00:00', 0, null, null
  );

  // Seed authentic reviews (attached to completed stays)
  const insRev = db.prepare(`
    INSERT INTO reviews (booking_id, villa_id, user_id, guest_name, rating, comment)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insRev.run(b5, villaIds['lembayung-hill-deluxe'], null, 'Dewi Anggraini', 5, 'Proses booking langsung lewat aplikasi sangat cepat, QRIS otomatis terverifikasi dan check-in tinggal tunjukkan QR ke pengurus. Kolam air hangatnya bersih sekali.');

  // Seed In-Stay Menus for Lembayung Hill & Teduh Ubud
  const insMenu = db.prepare(`
    INSERT INTO in_stay_menus (partner_id, name, category, price, available) VALUES (?, ?, ?, ?, 1)
  `);
  for (const [pid, name, cat, price] of [
    [partnerIds['lembayung-hill'], 'Nasi Goreng Kampung Lembayung', 'Makanan', 45000],
    [partnerIds['lembayung-hill'], 'Mie Kuah Seafood Hangat', 'Makanan', 52000],
    [partnerIds['lembayung-hill'], 'Sate Ayam Madura (10 Tusuk)', 'Makanan', 42000],
    [partnerIds['lembayung-hill'], 'Paket BBQ Keluarga (4 Porsi)', 'Paket Spesial', 240000],
    [partnerIds['lembayung-hill'], 'Wedang Jahe Susu Panderman', 'Minuman', 22000],
    [partnerIds['lembayung-hill'], 'Kopi Tubruk Arabika Arjuno', 'Minuman', 25000],
    [partnerIds['teduh-ubud'], 'Floating Breakfast untuk 2 Orang', 'Paket Spesial', 185000],
    [partnerIds['teduh-ubud'], 'Nasi Campur Bali Organik', 'Makanan', 68000],
    [partnerIds['teduh-ubud'], 'Jus Kelapa Muda Ubud', 'Minuman', 30000],
  ]) {
    insMenu.run(pid, name, cat, price);
  }

  // Seed In-Stay Active Requests for Lembayung Hill
  const insReq = db.prepare(`
    INSERT INTO in_stay_requests (partner_id, booking_id, guest_name, villa_name, request_type, title, detail, total_amount, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insReq.run(partnerIds['lembayung-hill'], b2, 'Rina Kusuma', 'Lembayung Pine Pavilion 4BR', 'office_boy', 'Tambah 2 Handuk Mandi', 'Antar ke kamar utama lantai 1', 0, 'Diproses');
  insReq.run(partnerIds['lembayung-hill'], b2, 'Rina Kusuma', 'Lembayung Pine Pavilion 4BR', 'food_order', 'Nasi Goreng Kampung Lembayung x2, Wedang Jahe x2', 'Tanpa cabe untuk 1 porsi', 134000, 'Baru');

  // Seed Midtrans callback audit log sample
  db.prepare(`
    INSERT INTO payment_callbacks (order_id, source, status_code, transaction_status, gross_amount, signature_valid, payload_json)
    VALUES (?, 'midtrans_sandbox', '200', 'settlement', '2900000.00', 1, ?)
  `).run('VR-BK-LMB26X7', JSON.stringify({ order_id: 'VR-BK-LMB26X7', payment_type: 'qris', transaction_status: 'settlement', status_code: '200', gross_amount: '2900000.00' }));
}

export function expireStaleHolds() {
  db.prepare(`
    UPDATE bookings
    SET booking_status = 'Batal', payment_status = 'EXPIRED'
    WHERE booking_status = 'Menunggu Pembayaran'
      AND datetime(hold_expires_at) <= datetime('now')
  `).run();
}
