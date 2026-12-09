(() => {
  'use strict';

  const STATE = {
    user: null,
    partner: null,
    health: null,
    marketplace: { villas: [], partners: [], cities: [] },
    plans: [],
    clientSavings: null,
    filters: { q: '', city: 'semua', max_price: '', min_capacity: '', facility: '' },
    adminTab: 'overview',
    superTab: 'overview',
    demoMode: 'phone', // 'phone' | 'split'
    demoPhonePath: '/',
    demoWebPath: '/admin',
    instaySession: null,
    instayCart: {},
    calMonth: { year: 2026, month: 11 }, // 0-indexed: 11 = Desember 2026
    selCheckIn: null,
    selCheckOut: null,
    activeTimer: null,
    isAndroidClient: new URLSearchParams(window.location.search).get('client') === 'android',
    isEmbeddedWeb: new URLSearchParams(window.location.search).get('embed') === 'web',
  };

  if (STATE.isAndroidClient) {
    document.body.classList.add('client-android');
  }
  if (STATE.isEmbeddedWeb) {
    document.body.classList.add('embed-web');
  }

  // ---------------------------------------------------------------------------
  // Helpers (ZERO SVG, ZERO EMOJI - Crisp Raster PNG Icons only)
  // ---------------------------------------------------------------------------
  function ic(name, variant = 'dark', cls = '') {
    return `<img class="ic ${cls}" src="/assets/icons/${name}-${variant}.png" alt="" aria-hidden="true" />`;
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function rp(num) {
    return 'Rp ' + Math.round(Number(num || 0)).toLocaleString('id-ID');
  }

  function fmtDate(d) {
    if (!d) return '-';
    const dt = new Date(d.length === 10 ? d + 'T00:00:00' : d);
    if (Number.isNaN(dt.getTime())) return d;
    return dt.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function statusClass(st) {
    if (['Lunas', 'PAID', 'Selesai', 'active'].includes(st)) return 'st-ok';
    if (['Check-in', 'Diproses'].includes(st)) return 'st-info';
    if (['Menunggu Pembayaran', 'PENDING', 'Baru', 'pending_payment'].includes(st)) return 'st-warn';
    if (['Batal', 'EXPIRED', 'DENY', 'suspended'].includes(st)) return 'st-bad';
    return 'st-neutral';
  }

  function toast(msg, type = 'ok') {
    const el = document.getElementById('toast-root');
    el.textContent = msg;
    el.className = `vr-toast show ${type}`;
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.className = 'vr-toast'; }, 3800);
  }

  function openModal(title, bodyHtml) {
    const root = document.getElementById('modal-root');
    root.innerHTML = `
      <div class="vr-modal" role="dialog" aria-modal="true">
        <div class="vr-modal-head">
          <h3>${esc(title)}</h3>
          <button type="button" class="vr-btn vr-btn-ghost vr-btn-sm" id="modal-close-btn">Tutup</button>
        </div>
        <div class="vr-modal-body">${bodyHtml}</div>
      </div>
    `;
    root.classList.remove('hidden');
    root.setAttribute('aria-hidden', 'false');
    document.getElementById('modal-close-btn').onclick = closeModal;
    root.onclick = (e) => { if (e.target === root) closeModal(); };
  }

  function closeModal() {
    if (STATE.activeTimer) {
      clearInterval(STATE.activeTimer);
      STATE.activeTimer = null;
    }
    const root = document.getElementById('modal-root');
    root.classList.add('hidden');
    root.setAttribute('aria-hidden', 'true');
    root.innerHTML = '';
  }

  async function api(method, url, body) {
    const opts = {
      method,
      headers: { Accept: 'application/json' },
      credentials: 'same-origin',
    };
    if (body !== undefined) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    const res = await fetch(url, opts);
    const text = await res.text();
    let data = {};
    try { data = JSON.parse(text); } catch { data = { raw: text }; }
    if (!res.ok) {
      const err = new Error(data.error || `Permintaan gagal (${res.status})`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  function setBrandTheme(color = '#1B4332', monogram = 'VR', title = 'Villa Revolution', sub = 'Katalog Villa Resmi & Template Mitra') {
    document.documentElement.style.setProperty('--brand', color || '#1B4332');
    const monoEl = document.getElementById('nav-monogram');
    const nameEl = document.getElementById('nav-brand-name');
    const subEl = document.getElementById('nav-brand-sub');
    if (monoEl) monoEl.textContent = monogram || 'VR';
    if (nameEl) nameEl.textContent = title || 'Villa Revolution';
    if (subEl) subEl.textContent = sub || 'Katalog Villa Resmi & Template Mitra';
  }

  function initReveals() {
    const els = document.querySelectorAll('[data-reveal]');
    if (!els.length) return;
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-revealed'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add('is-revealed');
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -24px 0px' });
    els.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.96) el.classList.add('is-revealed');
      else io.observe(el);
    });
  }

  function rolePortalPath(role) {
    if (role === 'super_admin') return '/superadmin';
    if (role === 'partner_admin') return '/admin';
    if (role === 'staff') return '/staff';
    return '/account';
  }

  function roleLabel(role) {
    return { guest: 'Tamu', partner_admin: 'Admin Mitra', staff: 'Pengurus', super_admin: 'Super Admin' }[role] || role;
  }

  function renderNav() {
    const actions = document.getElementById('nav-actions');
    const curPath = window.location.pathname;
    document.querySelectorAll('.vr-nav-link').forEach((a) => {
      const target = a.getAttribute('data-nav');
      if (target) a.classList.toggle('active', target === curPath);
    });
    if (!actions) return;
    if (!STATE.user) {
      actions.innerHTML = `
        <button type="button" class="vr-btn vr-btn-ghost" data-nav="/login">Masuk</button>
        <button type="button" class="vr-btn vr-btn-primary" data-nav="/partner-join">Daftarkan Villa</button>
      `;
    } else {
      const portal = rolePortalPath(STATE.user.role);
      const parts = STATE.user.name.trim().split(/\s+/);
      const shortName = parts[0].length <= 2 && parts.length >= 3 ? parts[2] : parts[0];
      actions.innerHTML = `
        <button type="button" class="vr-user-pill" data-nav="${portal}">
          <span>${esc(shortName)}</span>
          <span class="vr-role-tag">${esc(roleLabel(STATE.user.role))}</span>
        </button>
        <button type="button" class="vr-btn vr-btn-outline vr-btn-sm" id="nav-logout-btn">Keluar</button>
      `;
      document.getElementById('nav-logout-btn').onclick = async () => {
        await api('POST', '/api/auth/logout');
        STATE.user = null;
        STATE.partner = null;
        toast('Anda telah keluar dari sesi.');
        renderNav();
        navigate('/');
      };
    }
    const badge = document.getElementById('footer-midtrans-badge');
    if (badge && STATE.health) {
      const mode = STATE.health.midtrans?.configured ? 'Midtrans Sandbox Live' : 'Midtrans Sandbox (Menunggu Key .env)';
      badge.textContent = `Payment Gateway: ${mode}`;
    }
  }

  function navigate(path) {
    let target = path;
    if (STATE.isAndroidClient && !target.includes('client=android')) {
      target += target.includes('?') ? '&client=android' : '?client=android';
    }
    if (STATE.isEmbeddedWeb && !target.includes('embed=web')) {
      target += target.includes('?') ? '&embed=web' : '?embed=web';
    }
    if (window.location.pathname + window.location.search !== target) {
      window.history.pushState({}, '', target);
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
    route();
  }
  window.vrNavigate = navigate;

  document.addEventListener('click', (e) => {
    const navEl = e.target.closest('[data-nav]');
    if (navEl) {
      e.preventDefault();
      navigate(navEl.getAttribute('data-nav'));
    }
  });
  window.addEventListener('popstate', route);

  // ---------------------------------------------------------------------------
  // Shared Card Renderer
  // ---------------------------------------------------------------------------
  function villaCardHtml(v, idx = 0) {
    const delay = idx % 3 === 1 ? 'd1' : (idx % 3 === 2 ? 'd2' : '');
    const pColor = v.partner?.primary_color || '#1B4332';
    return `
      <article class="vr-card vr-card-click" data-reveal="up" data-villa-slug="${esc(v.slug)}" style="--rev-d:${delay ? (idx % 3) * 70 : 0}ms">
        <div class="vr-card-media">
          <img src="${esc(v.hero_image)}" alt="${esc(v.name)}" />
          <div class="vr-card-scrim"></div>
          <div class="vr-card-top-badges">
            <span class="vr-pill">${esc(v.category)}</span>
            <span class="vr-pill vr-pill-dark">${ic('star', 'white', 'ic-sm')} ${esc(v.rating)}</span>
          </div>
          <div class="vr-card-brand-bar">
            <span class="vr-mini-mono" style="background:${esc(pColor)}">${esc(v.partner?.monogram || 'VR')}</span>
            <span>${esc(v.partner?.brand_name || 'Mitra Resmi')}</span>
          </div>
        </div>
        <div class="vr-card-body">
          <div class="vr-card-loc">${ic('pin', 'muted', 'ic-sm')} ${esc(v.city)}</div>
          <h3 class="vr-card-title">${esc(v.name)}</h3>
          <div class="vr-card-specs">
            <span>${ic('bed', 'muted', 'ic-sm')} ${v.rooms} Kamar</span>
            <span>${ic('users', 'muted', 'ic-sm')} Maks. ${v.capacity} Tamu</span>
            <span>${v.area_sqm} m2</span>
          </div>
          <div class="vr-card-foot">
            <div>
              <span class="vr-price-label">Mulai per malam</span>
              <span class="vr-price">${rp(v.price_per_night)} <small>/mlm</small></span>
            </div>
            <span class="vr-btn vr-btn-outline vr-btn-sm">Lihat Detail ${ic('arrow-right', 'dark', 'ic-sm')}</span>
          </div>
        </div>
      </article>
    `;
  }

  function bindVillaCardClicks(container) {
    container.querySelectorAll('[data-villa-slug]').forEach((el) => {
      el.onclick = () => navigate(`/villa/${el.getAttribute('data-villa-slug')}`);
    });
  }

  // ---------------------------------------------------------------------------
  // VIEW 1: MARKETPLACE HOME (/)
  // ---------------------------------------------------------------------------
  async function renderMarketplace() {
    setBrandTheme('#1B4332', 'VR', 'Villa Revolution', 'Katalog Villa Resmi & Template Mitra');
    const qs = new URLSearchParams();
    Object.entries(STATE.filters).forEach(([k, v]) => { if (v && v !== 'semua') qs.set(k, v); });
    const [mkt, plansData] = await Promise.all([
      api('GET', `/api/marketplace?${qs.toString()}`),
      STATE.plans.length ? Promise.resolve({ plans: STATE.plans, client_savings: STATE.clientSavings }) : api('GET', '/api/plans'),
    ]);
    STATE.marketplace = mkt;
    STATE.plans = plansData.plans || [];
    STATE.clientSavings = plansData.client_savings || null;

    const root = document.getElementById('app-root');
    const cities = mkt.cities || [];
    const partners = mkt.partners || [];
    const villas = mkt.villas || [];

    root.innerHTML = `
      <section class="vr-hero">
        <img class="vr-hero-bg" src="/assets/photos/hero-main.jpg" alt="Koleksi Villa Tropis Indonesia" />
        <div class="vr-hero-scrim"></div>
        <div class="vr-wrap vr-hero-grid">
          <div class="vr-enter">
            <div class="vr-eyebrow">${ic('shield', 'white', 'ic-sm')} KANAL RESERVASI RESMI VILLA INDONESIA</div>
            <h1>Pesan Villa Resmi Langsung ke Pemilik, Tanpa Perantara.</h1>
            <p class="vr-hero-lead">
              Seluruh villa yang tampil di katalog ini merupakan mitra resmi pengguna template <strong>Villa Revolution</strong>. Ketersediaan tanggal terkunci otomatis 15 menit, pembayaran terverifikasi Midtrans QRIS, dan check-in tervalidasi QR plus KTP.
            </p>
            <div class="vr-hero-actions">
              <a href="#katalog-villa" class="vr-btn vr-btn-accent">Jelajahi ${villas.length} Unit Villa ${ic('arrow-right', 'white', 'ic-sm')}</a>
              <button type="button" class="vr-btn vr-btn-outline" data-nav="/partner-join">Punya Villa? Beli Template &amp; Promosi Gratis</button>
            </div>
            <div class="vr-hero-stats">
              <div class="vr-hero-stat"><strong>${partners.length} Mitra</strong><span>Brand Villa Aktif</span></div>
              <div class="vr-hero-stat"><strong>0% Komisi</strong><span>Booking Langsung</span></div>
              <div class="vr-hero-stat"><strong>15 Menit</strong><span>Kunci Anti Double-Book</span></div>
            </div>
          </div>

          <div class="vr-workbench vr-enter" style="animation-delay:110ms">
            <div class="vr-wb-head">
              <strong>Cari Ketersediaan Villa</strong>
              <span>REAL-TIME DB</span>
            </div>
            <div class="vr-wb-body">
              <div class="vr-field">
                <label>Destinasi / Kota</label>
                <select class="vr-select" id="hero-city">
                  <option value="semua">Semua Kota (${cities.length} destinasi)</option>
                  ${cities.map((c) => `<option value="${esc(c)}" ${STATE.filters.city === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
                </select>
              </div>
              <div class="vr-grid-2">
                <div class="vr-field">
                  <label>Minimal Kapasitas</label>
                  <select class="vr-select" id="hero-cap">
                    <option value="">Bebas</option>
                    <option value="4" ${STATE.filters.min_capacity === '4' ? 'selected' : ''}>4+ Tamu</option>
                    <option value="6" ${STATE.filters.min_capacity === '6' ? 'selected' : ''}>6+ Tamu</option>
                    <option value="8" ${STATE.filters.min_capacity === '8' ? 'selected' : ''}>8+ Tamu</option>
                  </select>
                </div>
                <div class="vr-field">
                  <label>Batas Harga / Malam</label>
                  <select class="vr-select" id="hero-price">
                    <option value="">Semua Harga</option>
                    <option value="1500000" ${STATE.filters.max_price === '1500000' ? 'selected' : ''}>Maks. Rp 1.500.000</option>
                    <option value="2500000" ${STATE.filters.max_price === '2500000' ? 'selected' : ''}>Maks. Rp 2.500.000</option>
                    <option value="3500000" ${STATE.filters.max_price === '3500000' ? 'selected' : ''}>Maks. Rp 3.500.000</option>
                  </select>
                </div>
              </div>
              <button type="button" class="vr-btn vr-btn-primary vr-btn-block" id="hero-search-btn">
                ${ic('search', 'white', 'ic-sm')} Tampilkan Villa Tersedia
              </button>
              <div class="vr-notice" style="margin-top:12px;font-size:12.5px">
                Sudah memiliki kode akses menginap (misal <strong class="vr-mono">LHV7K2</strong>)?
                <a href="/instay" data-nav="/instay" style="color:var(--brand);font-weight:700;text-decoration:underline">Buka Mode Menginap</a>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div class="vr-ticker">
        <div class="vr-ticker-mask">
          ${[0, 1].map(() => `
            <ul class="vr-ticker-track">
              <li><span class="vr-dot"></span>Kota Batu - Lembayung Hill Villa</li>
              <li><span class="vr-dot"></span>Ubud, Bali - Teduh Villa Ubud</li>
              <li><span class="vr-dot"></span>Canggu, Bali - Aruna Cliff Canggu</li>
              <li><span class="vr-dot"></span>Lembang, Bandung - Selaras Forest</li>
              <li><span class="vr-dot"></span>Puncak, Bogor - Cakrawala Ridge</li>
              <li><span class="vr-dot"></span>Yogyakarta - Saraswati Heritage</li>
              <li><span class="vr-dot"></span>Integrasi Payment Gateway Midtrans Sandbox</li>
              <li><span class="vr-dot"></span>Gratis Promosi Marketplace bagi Pemilik Villa Mitra</li>
            </ul>
          `).join('')}
        </div>
      </div>

      <section class="vr-sec vr-sec-white">
        <div class="vr-wrap">
          <div class="vr-sec-head" data-reveal="up">
            <div>
              <span class="vr-eyebrow vr-eyebrow-dark">ETALASE MITRA RESMI (WHITE-LABEL)</span>
              <h2 class="vr-h2">Brand Villa yang Aktif Menggunakan Template Kami</h2>
            </div>
            <p class="vr-sec-sub">
              Setiap klien pemilik villa mendapat halaman booking berbrand sendiri sekaligus otomatis tampil di katalog aplikasi ini tanpa biaya komisi per booking. Klik salah satu mitra untuk melihat tema brand mereka.
            </p>
          </div>
          <div class="vr-partner-strip">
            ${partners.map((p, i) => `
              <div class="vr-partner-chip" data-reveal="up" style="--rev-d:${(i % 3) * 60}ms" data-nav="/v/${esc(p.slug)}">
                <div class="vr-partner-chip-left">
                  <span class="vr-partner-badge" style="background:${esc(p.primary_color)}">${esc(p.monogram)}</span>
                  <div style="min-width:0">
                    <strong>${esc(p.brand_name)}</strong>
                    <small>${esc(p.city)} - ${p.villa_count} unit aktif</small>
                  </div>
                </div>
                <span class="vr-status st-info">Lihat Brand</span>
              </div>
            `).join('')}
          </div>
        </div>
      </section>

      <section class="vr-sec" id="katalog-villa">
        <div class="vr-wrap">
          <div class="vr-sec-head" data-reveal="up">
            <div>
              <span class="vr-eyebrow vr-eyebrow-dark">KATALOG MARKETPLACE</span>
              <h2 class="vr-h2">Pilihan Villa Terverifikasi (${villas.length} Unit)</h2>
            </div>
            <p class="vr-sec-sub">Filter langsung berdasarkan nama, kota, rentang harga, kapasitas tamu, dan fasilitas favorit Anda.</p>
          </div>

          <div class="vr-filter-bar" data-reveal="up">
            <div class="vr-input-icon">
              ${ic('search', 'muted', 'ic-sm')}
              <input class="vr-input" id="f-q" placeholder="Cari nama villa, kota, atau brand..." value="${esc(STATE.filters.q)}" />
            </div>
            <select class="vr-select" id="f-city" style="max-width:190px">
              <option value="semua">Semua Kota</option>
              ${cities.map((c) => `<option value="${esc(c)}" ${STATE.filters.city === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
            </select>
            <select class="vr-select" id="f-fac" style="max-width:190px">
              <option value="">Semua Fasilitas</option>
              <option value="Kolam" ${STATE.filters.facility === 'Kolam' ? 'selected' : ''}>Kolam Renang</option>
              <option value="Infinity" ${STATE.filters.facility === 'Infinity' ? 'selected' : ''}>Infinity Pool</option>
              <option value="BBQ" ${STATE.filters.facility === 'BBQ' ? 'selected' : ''}>Area BBQ</option>
              <option value="Wi-Fi" ${STATE.filters.facility === 'Wi-Fi' ? 'selected' : ''}>Wi-Fi Fiber</option>
            </select>
            <button type="button" class="vr-btn vr-btn-primary" id="f-apply">Terapkan</button>
            <button type="button" class="vr-btn vr-btn-outline" id="f-reset">Reset</button>
          </div>

          ${villas.length ? `
            <div class="vr-villa-grid" id="mkt-grid">
              ${villas.map((v, i) => villaCardHtml(v, i)).join('')}
            </div>
          ` : `
            <div class="vr-panel" style="text-align:center;padding:48px 24px">
              <h3 style="font-family:var(--serif);margin:0 0 8px">Villa Tidak Ditemukan</h3>
              <p style="color:var(--muted);margin:0 0 18px">Tidak ada unit villa yang cocok dengan kombinasi filter Anda. Ubah kriteria pencarian atau reset filter.</p>
              <button type="button" class="vr-btn vr-btn-primary" id="empty-reset-btn">Tampilkan Semua Villa</button>
            </div>
          `}
        </div>
      </section>

      <section class="vr-sec vr-sec-alt">
        <div class="vr-wrap">
          <div class="vr-detail-layout" style="align-items:center">
            <div data-reveal="right">
              <span class="vr-eyebrow vr-eyebrow-dark">MODEL BISNIS SAAS + PROMOSI GRATIS</span>
              <h2 class="vr-h2">Beli Template Villa Revolution, Villa Anda Langsung Dipromosikan Gratis di Aplikasi.</h2>
              <p style="color:var(--ink-2);margin:16px 0 20px">
                Pemilik villa tidak lagi membayar komisi 15% setiap pesanan masuk seperti di OTA. Cukup sekali setup template dan langganan bulanan ringan, Anda langsung memperoleh website booking berbrand sendiri, Dashboard Admin lengkap, Mode Menginap (In-Stay), aplikasi pengurus check-in QR, serta penayangan gratis di aplikasi Android dan web Villa Revolution.
              </p>
              ${STATE.clientSavings ? `
                <div class="vr-grid-2" style="margin-bottom:20px">
                  <div class="vr-kpi-card">
                    <small>Balik Modal Biaya Setup Pemilik Villa</small>
                    <strong>${STATE.clientSavings.client_payback_months} Bulan</strong>
                  </div>
                  <div class="vr-kpi-card">
                    <small>Estimasi Hemat vs Komisi OTA 15%</small>
                    <strong>${rp(STATE.clientSavings.client_year2_net_saving)}/thn</strong>
                  </div>
                </div>
              ` : ''}
              <div style="display:flex;flex-wrap:wrap;gap:10px">
                <button type="button" class="vr-btn vr-btn-primary" data-nav="/partner-join">Lihat Paket &amp; Daftarkan Villa ${ic('arrow-right', 'white', 'ic-sm')}</button>
                <a href="/downloads/VillaRevolution.apk" class="vr-btn vr-btn-outline">${ic('download', 'dark', 'ic-sm')} Unduh Aplikasi Android (APK)</a>
              </div>
            </div>
            <div class="vr-card" data-reveal="left">
              <div class="vr-card-media" style="aspect-ratio:16/11">
                <img src="/assets/photos/partner-hero.jpg" alt="Properti Villa Mitra" />
              </div>
              <div class="vr-card-body">
                <strong style="font-family:var(--serif);font-size:18px">Satu Produk, Identitas Setiap Mitra Berbeda</strong>
                <p style="font-size:13.5px;color:var(--muted);margin:8px 0 0">
                  Atur warna brand, monogram, foto unit, harga per malam, metode bayar Midtrans, hingga layanan kamar langsung dari Dashboard Admin tanpa menyentuh kode program.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    `;

    bindVillaCardClicks(root);
    document.getElementById('hero-search-btn').onclick = () => {
      STATE.filters.city = document.getElementById('hero-city').value;
      STATE.filters.min_capacity = document.getElementById('hero-cap').value;
      STATE.filters.max_price = document.getElementById('hero-price').value;
      renderMarketplace().then(() => {
        document.getElementById('katalog-villa')?.scrollIntoView({ behavior: 'smooth' });
      });
    };
    document.getElementById('f-apply').onclick = () => {
      STATE.filters.q = document.getElementById('f-q').value;
      STATE.filters.city = document.getElementById('f-city').value;
      STATE.filters.facility = document.getElementById('f-fac').value;
      renderMarketplace();
    };
    const doReset = () => {
      STATE.filters = { q: '', city: 'semua', max_price: '', min_capacity: '', facility: '' };
      renderMarketplace();
    };
    document.getElementById('f-reset').onclick = doReset;
    const emptyReset = document.getElementById('empty-reset-btn');
    if (emptyReset) emptyReset.onclick = doReset;
    initReveals();
  }

  // ---------------------------------------------------------------------------
  // VIEW 2: WHITE-LABEL PARTNER STOREFRONT (/v/:slug)
  // ---------------------------------------------------------------------------
  async function renderPartnerStorefront(slug) {
    const data = await api('GET', `/api/partners/${encodeURIComponent(slug)}`);
    const { partner, villas } = data;
    setBrandTheme(partner.primary_color, partner.monogram, partner.brand_name, `Website Booking Resmi - ${partner.city}`);

    const root = document.getElementById('app-root');
    root.innerHTML = `
      <section class="vr-storefront-hero">
        <div class="vr-wrap">
          <button type="button" class="vr-btn vr-btn-outline vr-btn-sm" data-nav="/" style="margin-bottom:16px">
            Kembali ke Marketplace Villa Revolution
          </button>
          <div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap">
            <span class="vr-monogram" style="width:56px;height:56px;font-size:21px;background:rgba(255,255,255,0.18);border:1px solid rgba(255,255,255,0.35)">${esc(partner.monogram)}</span>
            <div>
              <div class="vr-eyebrow">TEMPLATE WHITE-LABEL AKTIF - PAKET ${esc(partner.plan_code.toUpperCase())}</div>
              <h1 style="margin:4px 0 6px;font-family:var(--serif);font-size:34px">${esc(partner.brand_name)}</h1>
              <p style="margin:0;opacity:0.9;max-width:640px">${esc(partner.tagline)}</p>
            </div>
          </div>
          <div style="margin-top:20px;display:flex;gap:14px;flex-wrap:wrap;font-size:13px;opacity:0.9">
            <span>Lokasi: ${esc(partner.city)}</span>
            <span>Kontak Resmi: ${esc(partner.phone)}</span>
            <span>Metode Bayar Aktif: ${esc((partner.payment_methods || []).map((m) => m.toUpperCase()).join(', '))}</span>
          </div>
        </div>
      </section>

      <section class="vr-sec">
        <div class="vr-wrap">
          <div class="vr-sec-head">
            <div>
              <span class="vr-eyebrow vr-eyebrow-dark">UNIT TERSEDIA</span>
              <h2 class="vr-h2">Daftar Unit ${esc(partner.brand_name)}</h2>
            </div>
            <p class="vr-sec-sub">Seluruh warna tema, monogram, metode pembayaran, dan daftar unit pada halaman ini dikendalikan langsung dari Dashboard Admin mitra tanpa mengubah kode (FR-12 / NFR-06).</p>
          </div>
          <div class="vr-villa-grid">
            ${villas.map((v, i) => villaCardHtml(v, i)).join('')}
          </div>
        </div>
      </section>
    `;
    bindVillaCardClicks(root);
    initReveals();
  }

  // ---------------------------------------------------------------------------
  // VIEW 3: VILLA DETAIL + LIVE CALENDAR + MIDTRANS CHECKOUT (/villa/:slug)
  // ---------------------------------------------------------------------------
  async function renderVillaDetail(slug) {
    const data = await api('GET', `/api/villas/${encodeURIComponent(slug)}`);
    const { villa, booked_dates: bookedDates, reviews } = data;
    const partner = villa.partner || { primary_color: '#1B4332', monogram: 'VR', brand_name: 'Villa Revolution', payment_methods: ['qris'] };
    setBrandTheme(partner.primary_color, partner.monogram, partner.brand_name, `Unit Resmi di ${villa.city}`);

    STATE.selCheckIn = null;
    STATE.selCheckOut = null;
    const bookedSet = new Set(bookedDates || []);

    const root = document.getElementById('app-root');
    const gallery = villa.gallery?.length ? villa.gallery : [villa.hero_image];
    const payLabels = {
      qris: 'QRIS (Midtrans - Bawaan)',
      bca_va: 'Virtual Account BCA',
      bni_va: 'Virtual Account BNI',
      bri_va: 'Virtual Account BRI',
      gopay: 'GoPay / E-Wallet',
    };

    root.innerHTML = `
      <section class="vr-sec" style="padding-top:28px">
        <div class="vr-wrap">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:20px">
            <button type="button" class="vr-btn vr-btn-outline vr-btn-sm" data-nav="/">Kembali ke Katalog</button>
            <button type="button" class="vr-btn vr-btn-ghost vr-btn-sm" data-nav="/v/${esc(partner.slug)}">
              Etalase Mitra: ${esc(partner.brand_name)}
            </button>
          </div>

          <div class="vr-detail-layout">
            <div class="vr-enter">
              <div class="vr-gallery-main">
                <img id="detail-main-img" src="${esc(gallery[0])}" alt="${esc(villa.name)}" />
              </div>
              <div class="vr-gallery-thumbs">
                ${gallery.map((img, i) => `
                  <div class="vr-thumb ${i === 0 ? 'active' : ''}" data-thumb="${esc(img)}">
                    <img src="${esc(img)}" alt="Foto ${i + 1}" />
                  </div>
                `).join('')}
              </div>

              <div style="margin-top:26px">
                <div class="vr-card-loc">${ic('pin', 'muted', 'ic-sm')} ${esc(villa.address)}</div>
                <h1 style="margin:6px 0 12px;font-family:var(--serif);font-size:32px;line-height:1.15">${esc(villa.name)}</h1>
                <div class="vr-card-specs" style="margin-bottom:20px">
                  <span>${ic('bed', 'muted', 'ic-sm')} ${villa.rooms} Kamar Tidur</span>
                  <span>${villa.bathrooms} Kamar Mandi</span>
                  <span>${ic('users', 'muted', 'ic-sm')} Maks. ${villa.capacity} Tamu</span>
                  <span>Luas ${villa.area_sqm} m2</span>
                  <span>${ic('star', 'terra', 'ic-sm')} ${villa.rating} (${villa.review_count} ulasan)</span>
                </div>

                <h3 style="font-family:var(--serif);margin:0 0 10px">Tentang Villa</h3>
                <p style="color:var(--ink-2);margin:0 0 22px">${esc(villa.description)}</p>

                <h3 style="font-family:var(--serif);margin:0 0 12px">Fasilitas Termasuk</h3>
                <div class="vr-chip-list" style="margin-bottom:28px">
                  ${(villa.facilities || []).map((f) => `<span class="vr-chip">${esc(f)}</span>`).join('')}
                </div>

                <h3 style="font-family:var(--serif);margin:0 0 12px">Ulasan Tamu Terverifikasi</h3>
                ${reviews.length ? reviews.map((r) => `
                  <div class="vr-panel" style="margin-bottom:12px;padding:16px">
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
                      <strong>${esc(r.guest_name)}</strong>
                      <span class="vr-mono" style="font-size:13px;color:var(--accent);font-weight:600">${r.rating}.0 / 5.0</span>
                    </div>
                    <p style="margin:0;color:var(--ink-2);font-size:14px">${esc(r.comment)}</p>
                  </div>
                `).join('') : `<div class="vr-notice">Belum ada ulasan tambahan. Ulasan hanya dapat ditulis tamu yang telah menyelesaikan masa menginap (FR-10).</div>`}
              </div>
            </div>

            <aside class="vr-panel vr-sticky vr-enter" style="animation-delay:80ms">
              <div style="display:flex;justify-content:space-between;align-items:baseline;padding-bottom:14px;border-bottom:1px solid var(--line);margin-bottom:16px">
                <div>
                  <span class="vr-price-label">Tarif Langsung Pemilik (0% Komisi)</span>
                  <span class="vr-price" style="font-size:22px">${rp(villa.price_per_night)} <small>/ malam</small></span>
                </div>
                <span class="vr-status st-ok">Tersedia</span>
              </div>

              <div style="margin-bottom:14px">
                <div class="vr-cal-head">
                  <button type="button" class="vr-btn vr-btn-outline vr-btn-sm" id="cal-prev">Sebelumnya</button>
                  <strong id="cal-title" style="font-size:14px"></strong>
                  <button type="button" class="vr-btn vr-btn-outline vr-btn-sm" id="cal-next">Berikutnya</button>
                </div>
                <div class="vr-cal-grid" id="cal-grid"></div>
                <div style="font-size:11.5px;color:var(--muted);margin-top:8px">
                  Tanggal dicoret sudah terpesan atau sedang dikunci 15 menit. Klik tanggal Check-in lalu Check-out.
                </div>
              </div>

              <div class="vr-grid-2" style="margin-bottom:12px">
                <div class="vr-notice" style="padding:9px 12px">
                  <small style="display:block;color:var(--muted);font-size:11px">CHECK-IN</small>
                  <strong class="vr-mono" id="lbl-ci">Pilih tanggal</strong>
                </div>
                <div class="vr-notice" style="padding:9px 12px">
                  <small style="display:block;color:var(--muted);font-size:11px">CHECK-OUT</small>
                  <strong class="vr-mono" id="lbl-co">Pilih tanggal</strong>
                </div>
              </div>

              <div class="vr-grid-2">
                <div class="vr-field">
                  <label>Jumlah Tamu</label>
                  <select class="vr-select" id="bk-guests">
                    ${Array.from({ length: villa.capacity }, (_, i) => `<option value="${i + 1}" ${i + 1 === Math.min(2, villa.capacity) ? 'selected' : ''}>${i + 1} Tamu</option>`).join('')}
                  </select>
                </div>
                <div class="vr-field">
                  <label>Metode Midtrans</label>
                  <select class="vr-select" id="bk-method">
                    ${(partner.payment_methods || ['qris']).map((m) => `<option value="${esc(m)}">${esc(payLabels[m] || m.toUpperCase())}</option>`).join('')}
                  </select>
                </div>
              </div>

              <div class="vr-field">
                <label>Nama Lengkap Tamu (Sesuai KTP)</label>
                <input class="vr-input" id="bk-name" value="${esc(STATE.user?.name || '')}" placeholder="Nama sesuai KTP untuk check-in" />
              </div>
              <div class="vr-grid-2">
                <div class="vr-field">
                  <label>Email E-Voucher</label>
                  <input class="vr-input" id="bk-email" type="email" value="${esc(STATE.user?.email || '')}" placeholder="nama@email.com" />
                </div>
                <div class="vr-field">
                  <label>No. WhatsApp</label>
                  <input class="vr-input" id="bk-phone" value="${esc(STATE.user?.phone || '')}" placeholder="0812-xxxx-xxxx" />
                </div>
              </div>

              <div id="bk-summary" class="vr-notice vr-notice-ok" style="margin-bottom:14px;display:none"></div>

              <button type="button" class="vr-btn vr-btn-primary vr-btn-block" id="bk-submit-btn">
                ${ic('wallet', 'white', 'ic-sm')} Kunci Tanggal &amp; Bayar via Midtrans
              </button>
            </aside>
          </div>
        </div>
      </section>
    `;

    // Gallery switch
    root.querySelectorAll('[data-thumb]').forEach((th) => {
      th.onclick = () => {
        document.getElementById('detail-main-img').src = th.getAttribute('data-thumb');
        root.querySelectorAll('.vr-thumb').forEach((x) => x.classList.remove('active'));
        th.classList.add('active');
      };
    });

    function drawCal() {
      const { year, month } = STATE.calMonth;
      const monthNames = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
      document.getElementById('cal-title').textContent = `${monthNames[month]} ${year}`;
      const firstDay = new Date(Date.UTC(year, month, 1)).getUTCDay();
      const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
      const dows = ['Min','Sen','Sel','Rab','Kam','Jum','Sab'];
      let html = dows.map((d) => `<div class="vr-cal-dow">${d}</div>`).join('');
      for (let i = 0; i < firstDay; i++) html += `<div></div>`;
      for (let d = 1; d <= daysInMonth; d++) {
        const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const isBooked = bookedSet.has(iso);
        const isSel = iso === STATE.selCheckIn || iso === STATE.selCheckOut;
        const inRange = STATE.selCheckIn && STATE.selCheckOut && iso > STATE.selCheckIn && iso < STATE.selCheckOut;
        html += `<button type="button" class="vr-cal-day ${isBooked ? 'booked' : ''} ${isSel ? 'selected' : ''} ${inRange ? 'in-range' : ''}" data-iso="${iso}" ${isBooked ? 'disabled' : ''}>${d}</button>`;
      }
      const grid = document.getElementById('cal-grid');
      grid.innerHTML = html;
      grid.querySelectorAll('[data-iso]').forEach((btn) => {
        btn.onclick = () => {
          const iso = btn.getAttribute('data-iso');
          if (!STATE.selCheckIn || (STATE.selCheckIn && STATE.selCheckOut)) {
            STATE.selCheckIn = iso;
            STATE.selCheckOut = null;
          } else if (iso <= STATE.selCheckIn) {
            STATE.selCheckIn = iso;
            STATE.selCheckOut = null;
          } else {
            // Check no booked date inside range
            let cur = new Date(STATE.selCheckIn + 'T00:00:00Z');
            const end = new Date(iso + 'T00:00:00Z');
            let conflict = false;
            while (cur < end) {
              const s = cur.toISOString().slice(0, 10);
              if (bookedSet.has(s)) { conflict = true; break; }
              cur.setUTCDate(cur.getUTCDate() + 1);
            }
            if (conflict) {
              toast('Rentang tanggal melewati tanggal yang sudah dipesan.', 'error');
              return;
            }
            STATE.selCheckOut = iso;
          }
          updateSelectionUI();
          drawCal();
        };
      });
    }

    function updateSelectionUI() {
      document.getElementById('lbl-ci').textContent = STATE.selCheckIn ? fmtDate(STATE.selCheckIn) : 'Pilih tanggal';
      document.getElementById('lbl-co').textContent = STATE.selCheckOut ? fmtDate(STATE.selCheckOut) : 'Pilih tanggal';
      const sum = document.getElementById('bk-summary');
      if (STATE.selCheckIn && STATE.selCheckOut) {
        const nights = Math.round((new Date(STATE.selCheckOut) - new Date(STATE.selCheckIn)) / 86400000);
        const total = nights * villa.price_per_night;
        sum.style.display = 'block';
        sum.innerHTML = `
          <div style="display:flex;justify-content:space-between;margin-bottom:4px">
            <span>${nights} malam x ${rp(villa.price_per_night)}</span>
            <strong class="vr-mono">${rp(total)}</strong>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:12.5px">
            <span>Biaya Layanan Platform</span>
            <strong class="vr-mono">Rp 0 (0% Komisi)</strong>
          </div>
        `;
      } else {
        sum.style.display = 'none';
      }
    }

    document.getElementById('cal-prev').onclick = () => {
      STATE.calMonth.month -= 1;
      if (STATE.calMonth.month < 0) { STATE.calMonth.month = 11; STATE.calMonth.year -= 1; }
      drawCal();
    };
    document.getElementById('cal-next').onclick = () => {
      STATE.calMonth.month += 1;
      if (STATE.calMonth.month > 11) { STATE.calMonth.month = 0; STATE.calMonth.year += 1; }
      drawCal();
    };
    drawCal();

    document.getElementById('bk-submit-btn').onclick = async () => {
      if (!STATE.selCheckIn || !STATE.selCheckOut) {
        toast('Pilih tanggal check-in dan check-out terlebih dahulu pada kalender.', 'error');
        return;
      }
      try {
        const resp = await api('POST', '/api/bookings', {
          villa_id: villa.id,
          check_in: STATE.selCheckIn,
          check_out: STATE.selCheckOut,
          guests_count: Number(document.getElementById('bk-guests').value),
          payment_method: document.getElementById('bk-method').value,
          guest_name: document.getElementById('bk-name').value,
          guest_email: document.getElementById('bk-email').value,
          guest_phone: document.getElementById('bk-phone').value,
        });
        toast('Tanggal dikunci 15 menit. Silakan selesaikan pembayaran Midtrans.');
        openMidtransModal(resp.booking, resp.midtrans, 'booking', () => renderVillaDetail(slug));
      } catch (err) {
        toast(err.message, 'error');
      }
    };
  }

  // ---------------------------------------------------------------------------
  // MIDTRANS SANDBOX CHECKOUT & E-VOUCHER MODALS
  // ---------------------------------------------------------------------------
  function loadSnapJs(snapUrl, clientKey) {
    return new Promise((resolve) => {
      if (window.snap) return resolve(true);
      const s = document.createElement('script');
      s.src = snapUrl;
      s.setAttribute('data-client-key', clientKey);
      s.onload = () => resolve(true);
      s.onerror = () => resolve(false);
      document.head.appendChild(s);
    });
  }

  function openMidtransModal(record, midtrans, kind = 'booking', onDone = null) {
    const orderId = record.midtrans_order_id;
    const amount = record.total_amount;
    const isCoreLive = midtrans && midtrans.mode === 'midtrans_core_live' && midtrans.transaction_id;
    const isSnapLive = midtrans && midtrans.mode === 'midtrans_sandbox_live' && midtrans.token;
    const isLive = Boolean(isCoreLive || isSnapLive);
    const hasVa = Boolean(isCoreLive && midtrans.va_number);
    const qrPayload = isCoreLive && midtrans.qr_string
      ? midtrans.qr_string
      : (isCoreLive && midtrans.va_number
        ? `MIDTRANS-VA:${midtrans.va_bank}:${midtrans.va_number}:${amount}`
        : (isLive && midtrans.redirect_url ? midtrans.redirect_url : `MIDTRANS-SANDBOX:${orderId}:${amount}`));

    openModal('Pembayaran Midtrans Sandbox', `
      <div class="vr-notice ${isLive ? 'vr-notice-ok' : 'vr-notice-warn'}" style="margin-bottom:16px">
        <strong>${isCoreLive ? `Midtrans Sandbox Live Aktif (Core API v2 - Merchant ${esc(midtrans.merchant_id || '')})` : (isSnapLive ? 'Midtrans Sandbox Live Aktif' : 'Mode Pratinjau Midtrans Sandbox')}</strong><br/>
        <span style="font-size:12.5px">
          ${isCoreLive
            ? 'Tagihan dibuat langsung di server Midtrans Sandbox (api.sandbox.midtrans.com/v2/charge). Anda dapat membayar lewat Simulator Resmi Midtrans lalu klik Cek Status Live, atau uji Callback SHA-512.'
            : (isSnapLive
              ? 'Transaksi terhubung langsung ke server Midtrans Sandbox. Anda dapat membuka pop-up Snap resmi di bawah.'
              : 'Kredensial Server Key / Client Key Midtrans Sandbox belum diisi pada .env. Gunakan tombol Callback SHA-512 di bawah untuk menguji alur verifikasi resmi server.')}
        </span>
      </div>

      <div style="display:grid;grid-template-columns:168px 1fr;gap:18px;align-items:center;margin-bottom:16px">
        <div style="border:1px solid var(--line);border-radius:10px;padding:8px;background:#FFFFFF;text-align:center">
          <img src="/api/qr/${encodeURIComponent(qrPayload)}.png" alt="QR Pembayaran Midtrans" style="width:150px;height:150px;display:block;margin:0 auto" />
          <div style="font-size:10.5px;color:var(--muted);margin-top:4px">${isCoreLive && midtrans.qr_string ? 'QRIS Resmi Midtrans' : (hasVa ? `VA ${esc(midtrans.va_bank)}` : 'QR Sandbox')}</div>
        </div>
        <div>
          <div style="font-size:12px;color:var(--muted)">Order ID Midtrans</div>
          <div class="vr-mono" style="font-weight:600;margin-bottom:6px;font-size:12.5px;word-break:break-all">${esc(orderId)}</div>
          ${isCoreLive && midtrans.transaction_id ? `
            <div style="font-size:12px;color:var(--muted)">Transaction ID Midtrans</div>
            <div class="vr-mono" style="font-size:11.5px;margin-bottom:6px;word-break:break-all;color:var(--ink-soft)">${esc(midtrans.transaction_id)}</div>
          ` : ''}
          ${hasVa ? `
            <div style="font-size:12px;color:var(--muted)">Nomor Virtual Account (${esc(midtrans.va_bank)})</div>
            <div class="vr-mono" style="font-size:17px;font-weight:700;color:var(--ink);margin-bottom:6px;letter-spacing:0.04em">${esc(midtrans.va_number)}</div>
          ` : ''}
          <div style="font-size:12px;color:var(--muted)">Total Tagihan</div>
          <div class="vr-mono" style="font-size:21px;font-weight:700;color:var(--brand);margin-bottom:6px">${rp(amount)}</div>
          <div style="font-size:12px;color:var(--accent);font-weight:600" id="pay-countdown">Batas waktu kunci tanggal: 15:00</div>
        </div>
      </div>

      ${isCoreLive && midtrans.qr_url ? `
        <div style="background:var(--surface-warm);border:1px solid var(--line);border-radius:8px;padding:10px 12px;margin-bottom:14px;font-size:12px">
          <div style="color:var(--muted);margin-bottom:4px">QR Code URL untuk Simulator QRIS Midtrans:</div>
          <div class="vr-mono" style="font-size:11px;word-break:break-all;color:var(--ink-soft)">${esc(midtrans.qr_url)}</div>
        </div>
      ` : ''}

      <div style="display:flex;flex-direction:column;gap:9px">
        ${isCoreLive ? `
          <div class="vr-grid-2">
            <a class="vr-btn vr-btn-primary vr-btn-sm" href="${esc(midtrans.simulator_url || 'https://simulator.sandbox.midtrans.com/qris/index')}" target="_blank" rel="noopener">
              Buka Simulator Midtrans
            </a>
            <button type="button" class="vr-btn vr-btn-outline vr-btn-sm" id="btn-sync-live">
              Cek Status Live Midtrans
            </button>
          </div>
        ` : ''}
        ${isSnapLive ? `<button type="button" class="vr-btn vr-btn-primary vr-btn-block" id="btn-open-snap">Buka Midtrans Sandbox Snap Pop-up</button>` : ''}
        <button type="button" class="vr-btn ${isLive ? 'vr-btn-outline' : 'vr-btn-primary'} vr-btn-block" id="btn-sim-paid">
          ${ic('check', isLive ? 'dark' : 'white', 'ic-sm')} Simulasi Callback Resmi Midtrans: LUNAS (SHA-512)
        </button>
        ${kind === 'booking' ? `
          <div class="vr-grid-2">
            <button type="button" class="vr-btn vr-btn-outline vr-btn-sm" id="btn-manual-proof">Uji Upload Bukti Manual (TC-07-01)</button>
            <button type="button" class="vr-btn vr-btn-danger vr-btn-sm" id="btn-sim-expire">Simulasi Kedaluwarsa 15m (TC-05-03)</button>
          </div>
        ` : ''}
      </div>
    `);

    let secs = 15 * 60;
    STATE.activeTimer = setInterval(() => {
      secs = Math.max(0, secs - 1);
      const el = document.getElementById('pay-countdown');
      if (el) el.textContent = `Batas waktu kunci tanggal: ${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
    }, 1000);

    if (isCoreLive) {
      document.getElementById('btn-sync-live').onclick = async () => {
        try {
          const syncRes = await api('POST', `/api/payments/midtrans/sync/${encodeURIComponent(orderId)}`);
          const st = syncRes.midtrans_status && syncRes.midtrans_status.transaction_status;
          if (st === 'settlement' || st === 'capture') {
            toast('Status Midtrans Live terkonfirmasi LUNAS.');
            closeModal();
            if (kind === 'booking') {
              const fresh = await api('GET', `/api/bookings/${encodeURIComponent(record.booking_code)}`);
              openVoucherModal(fresh.booking);
            }
            if (onDone) onDone('paid', syncRes);
          } else {
            toast(`Status live di Midtrans saat ini: ${st || 'pending'}. Selesaikan di Simulator Midtrans atau uji Callback SHA-512.`);
          }
        } catch (err) {
          toast(err.message, 'error');
        }
      };
    }

    if (isSnapLive) {
      document.getElementById('btn-open-snap').onclick = async () => {
        const ok = await loadSnapJs(midtrans.snap_js_url, midtrans.client_key);
        if (ok && window.snap) {
          window.snap.pay(midtrans.token, {
            onSuccess: async () => {
              await api('POST', `/api/payments/midtrans/sync/${encodeURIComponent(orderId)}`);
              toast('Pembayaran Midtrans terkonfirmasi LUNAS.');
              closeModal();
              if (onDone) onDone('paid');
            },
            onPending: () => toast('Menunggu penyelesaian pembayaran di Midtrans.'),
            onError: () => toast('Pembayaran gagal di Midtrans.', 'error'),
          });
        } else if (midtrans.redirect_url) {
          window.open(midtrans.redirect_url, '_blank');
        }
      };
    }

    document.getElementById('btn-sim-paid').onclick = async () => {
      try {
        const r = await api('POST', '/api/payments/midtrans/sandbox-simulate', { order_id: orderId, action: 'settlement' });
        toast('Callback SHA-512 Midtrans terverifikasi. Status berubah menjadi LUNAS.');
        closeModal();
        if (kind === 'booking') {
          const fresh = await api('GET', `/api/bookings/${encodeURIComponent(record.booking_code)}`);
          openVoucherModal(fresh.booking);
          if (onDone) onDone('paid');
        } else {
          if (onDone) onDone('paid', r);
        }
      } catch (err) {
        toast(err.message, 'error');
      }
    };

    if (kind === 'booking') {
      document.getElementById('btn-manual-proof').onclick = async () => {
        try {
          await api('POST', `/api/bookings/${encodeURIComponent(record.booking_code)}/manual-proof`, { file: 'struk.jpg' });
        } catch (err) {
          toast(err.message, 'error');
        }
      };
      document.getElementById('btn-sim-expire').onclick = async () => {
        try {
          await api('POST', '/api/payments/midtrans/sandbox-simulate', { order_id: orderId, action: 'expire' });
          toast('Transaksi kedaluwarsa. Status menjadi Batal dan tanggal dilepas kembali.', 'error');
          closeModal();
          if (onDone) onDone('expired');
        } catch (err) {
          toast(err.message, 'error');
        }
      };
    }
  }

  function openVoucherModal(b) {
    openModal('E-Voucher Resmi Villa Revolution', `
      <div id="voucher-printable" style="border:1px solid var(--line);border-radius:12px;padding:18px;background:var(--surface-warm)">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--line);padding-bottom:12px;margin-bottom:14px">
          <div>
            <div style="font-size:11.5px;color:var(--muted);text-transform:uppercase;letter-spacing:0.06em">${esc(b.brand_name || 'Villa Revolution')}</div>
            <strong style="font-family:var(--serif);font-size:20px">${esc(b.villa_name)}</strong>
          </div>
          <span class="vr-status ${statusClass(b.booking_status)}">${esc(b.booking_status)}</span>
        </div>

        <div style="display:grid;grid-template-columns:150px 1fr;gap:16px;align-items:center;margin-bottom:14px">
          <div style="background:#FFFFFF;border:1px solid var(--line);border-radius:9px;padding:8px;text-align:center">
            <img src="/api/qr/${encodeURIComponent(b.booking_code)}.png" alt="QR E-Voucher" style="width:132px;height:132px;margin:0 auto" />
          </div>
          <div style="font-size:13.5px;display:flex;flex-direction:column;gap:6px">
            <div><span style="color:var(--muted)">Kode Booking (Check-in):</span><br/><strong class="vr-mono" style="font-size:17px">${esc(b.booking_code)}</strong></div>
            <div><span style="color:var(--muted)">Kode Akses Mode Menginap:</span> <strong class="vr-mono" style="color:var(--brand)">${esc(b.access_code)}</strong></div>
            <div><span style="color:var(--muted)">Tamu (Wajib Sesuai KTP):</span> <strong>${esc(b.guest_name)}</strong></div>
            <div><span style="color:var(--muted)">Jadwal:</span> <span class="vr-mono">${fmtDate(b.check_in)} - ${fmtDate(b.check_out)} (${b.nights} malam)</span></div>
            <div><span style="color:var(--muted)">Total Lunas:</span> <strong class="vr-mono">${rp(b.total_amount)}</strong></div>
          </div>
        </div>
        <div class="vr-notice" style="font-size:12px">
          Tunjukkan QR code ini bersama KTP asli saat check-in. Kode booking hanya berlaku 1 kali check-in (FR-07 &amp; FR-09).
        </div>
      </div>
      <div style="display:flex;gap:10px;margin-top:16px">
        <button type="button" class="vr-btn vr-btn-primary" id="btn-print-voucher" style="flex:1">${ic('download', 'white', 'ic-sm')} Cetak / Unduh PDF</button>
        <button type="button" class="vr-btn vr-btn-outline" id="btn-go-instay">Buka Mode Menginap</button>
      </div>
    `);
    document.getElementById('btn-print-voucher').onclick = () => window.print();
    document.getElementById('btn-go-instay').onclick = () => {
      closeModal();
      navigate('/instay');
    };
  }

  // ---------------------------------------------------------------------------
  // VIEW 4: IN-STAY MODE (/instay)
  // ---------------------------------------------------------------------------
  async function renderInStay() {
    const root = document.getElementById('app-root');
    if (!STATE.instaySession) {
      setBrandTheme('#1B4332', 'VR', 'Villa Revolution', 'Layanan Mode Menginap (In-Stay)');
      root.innerHTML = `
        <section class="vr-sec">
          <div class="vr-wrap" style="max-width:560px">
            <div class="vr-panel vr-enter">
              <div class="vr-eyebrow vr-eyebrow-dark">LAYANAN TAMU SELAMA MENGINAP</div>
              <h1 style="font-family:var(--serif);margin:8px 0 10px;font-size:30px">Masuk Mode Menginap (In-Stay)</h1>
              <p style="color:var(--muted);margin:0 0 20px">
                Masukkan 6 karakter kode akses unik dari e-voucher Anda untuk memesan makanan dapur villa, memanggil office boy, melihat password Wi-Fi, atau memantau progres permintaan kamar.
              </p>
              <div class="vr-field">
                <label>Kode Akses E-Voucher</label>
                <input class="vr-input vr-mono" id="instay-code-inp" placeholder="Contoh: LHV7K2" style="font-size:18px;letter-spacing:0.12em;text-transform:uppercase" />
              </div>
              <button type="button" class="vr-btn vr-btn-primary vr-btn-block" id="instay-enter-btn">${ic('key', 'white', 'ic-sm')} Buka Layanan Villa</button>
              <div class="vr-notice" style="margin-top:16px;font-size:13px">
                Kode demo aktif saat ini: <button type="button" class="vr-btn vr-btn-outline vr-btn-sm vr-mono" id="instay-fill-demo">LHV7K2</button>
                (Rina Kusuma - Lembayung Pine Pavilion 4BR)
              </div>
            </div>
          </div>
        </section>
      `;
      document.getElementById('instay-fill-demo').onclick = () => {
        document.getElementById('instay-code-inp').value = 'LHV7K2';
      };
      document.getElementById('instay-enter-btn').onclick = async () => {
        try {
          const code = document.getElementById('instay-code-inp').value.trim();
          const res = await api('POST', '/api/instay/enter', { access_code: code });
          STATE.instaySession = res;
          STATE.instayCart = {};
          renderInStay();
        } catch (err) {
          toast(err.message, 'error');
        }
      };
      return;
    }

    const { booking: b, features: f, menus, requests } = STATE.instaySession;
    setBrandTheme(b.primary_color, 'IN', b.brand_name, `Mode Menginap - ${b.villa_name}`);
    const cartTotal = menus.reduce((s, m) => s + (STATE.instayCart[m.id] || 0) * m.price, 0);
    const cartCount = Object.values(STATE.instayCart).reduce((s, n) => s + n, 0);

    root.innerHTML = `
      <section class="vr-storefront-hero" style="padding:32px 0">
        <div class="vr-wrap" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:14px">
          <div>
            <div class="vr-eyebrow">SESI MENGINAP AKTIF - KODE ${esc(b.access_code)}</div>
            <h1 style="font-family:var(--serif);margin:6px 0 4px;font-size:28px">Halo, ${esc(b.guest_name)}</h1>
            <div style="opacity:0.9;font-size:14px">${esc(b.villa_name)} - Check-out ${fmtDate(b.check_out)}</div>
          </div>
          <button type="button" class="vr-btn vr-btn-outline vr-btn-sm" id="instay-exit-btn">Ganti Kode Akses</button>
        </div>
      </section>

      <section class="vr-sec" style="padding-top:32px">
        <div class="vr-wrap vr-detail-layout">
          <div style="display:flex;flex-direction:column;gap:22px">
            ${f.villa_info !== false ? `
              <div class="vr-panel">
                <h3 style="font-family:var(--serif);margin:0 0 12px">Informasi Villa &amp; Wi-Fi</h3>
                <div class="vr-grid-2" style="margin-bottom:12px">
                  <div class="vr-notice"><small style="display:block;color:var(--muted)">Nama Wi-Fi</small><strong class="vr-mono">${esc(b.wifi_ssid || 'Villa_Guest_5G')}</strong></div>
                  <div class="vr-notice"><small style="display:block;color:var(--muted)">Kata Sandi Wi-Fi</small><strong class="vr-mono">${esc(b.wifi_pass || 'Tanya Pengurus')}</strong></div>
                </div>
                <p style="margin:0;font-size:13.5px;color:var(--ink-2)">${esc(b.house_rules || 'Check-out maksimal pukul 12:00 waktu setempat.')}</p>
              </div>
            ` : ''}

            ${f.food_order !== false ? `
              <div class="vr-panel">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
                  <h3 style="font-family:var(--serif);margin:0">Pesan Makanan &amp; Minuman ke Villa</h3>
                  <span class="vr-mono" style="font-size:13px;font-weight:600;color:var(--brand)">${cartCount} item (${rp(cartTotal)})</span>
                </div>
                <div style="display:flex;flex-direction:column;gap:10px">
                  ${menus.map((m) => `
                    <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;border:1px solid var(--line);border-radius:10px">
                      <div>
                        <strong>${esc(m.name)}</strong>
                        <div style="font-size:12px;color:var(--muted)">${esc(m.category)} - <span class="vr-mono">${rp(m.price)}</span></div>
                      </div>
                      <div style="display:flex;align-items:center;gap:8px">
                        <button type="button" class="vr-btn vr-btn-outline vr-btn-sm" data-cart-dec="${m.id}">-</button>
                        <strong class="vr-mono" style="min-width:20px;text-align:center">${STATE.instayCart[m.id] || 0}</strong>
                        <button type="button" class="vr-btn vr-btn-primary vr-btn-sm" data-cart-inc="${m.id}">+</button>
                      </div>
                    </div>
                  `).join('')}
                </div>
                <button type="button" class="vr-btn vr-btn-primary vr-btn-block" id="instay-order-food" style="margin-top:14px" ${cartCount ? '' : 'disabled'}>
                  ${ic('utensils', 'white', 'ic-sm')} Kirim Pesanan Dapur (${rp(cartTotal)})
                </button>
              </div>
            ` : ''}

            ${f.office_boy !== false ? `
              <div class="vr-panel">
                <h3 style="font-family:var(--serif);margin:0 0 12px">Panggil Office Boy / Layanan Kamar</h3>
                <div class="vr-grid-2">
                  <div class="vr-field">
                    <label>Jenis Permintaan</label>
                    <select class="vr-select" id="ob-type">
                      <option value="office_boy">Panggil Office Boy / Housekeeping</option>
                      <option value="laundry">Jemput &amp; Antar Laundry</option>
                      <option value="extra_rent">Sewa Tambahan (BBQ / Sepeda)</option>
                      <option value="help_report">Keluhan &amp; Bantuan Teknis</option>
                    </select>
                  </div>
                  <div class="vr-field">
                    <label>Kebutuhan</label>
                    <input class="vr-input" id="ob-title" placeholder="Misal: Tambah 2 handuk mandi" />
                  </div>
                </div>
                <div class="vr-field">
                  <label>Catatan Tambahan</label>
                  <input class="vr-input" id="ob-detail" placeholder="Nomor kamar atau waktu pengantaran" />
                </div>
                <button type="button" class="vr-btn vr-btn-primary" id="ob-submit-btn">${ic('bell', 'white', 'ic-sm')} Kirim Permintaan ke Pengurus</button>
              </div>
            ` : ''}
          </div>

          <aside class="vr-panel vr-sticky">
            <h3 style="font-family:var(--serif);margin:0 0 14px">Status Permintaan Anda</h3>
            ${requests.length ? requests.map((r) => `
              <div style="padding:12px;border:1px solid var(--line);border-radius:10px;margin-bottom:10px">
                <div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:4px">
                  <strong style="font-size:13.5px">${esc(r.title)}</strong>
                  <span class="vr-status ${statusClass(r.status)}">${esc(r.status)}</span>
                </div>
                ${r.detail ? `<div style="font-size:12.5px;color:var(--muted)">${esc(r.detail)}</div>` : ''}
                ${r.total_amount > 0 ? `<div class="vr-mono" style="font-size:12px;margin-top:4px;font-weight:600">${rp(r.total_amount)}</div>` : ''}
              </div>
            `).join('') : '<div class="vr-notice">Belum ada permintaan aktif.</div>'}
          </aside>
        </div>
      </section>
    `;

    document.getElementById('instay-exit-btn').onclick = () => {
      STATE.instaySession = null;
      renderInStay();
    };
    root.querySelectorAll('[data-cart-inc]').forEach((btn) => {
      btn.onclick = () => {
        const id = Number(btn.getAttribute('data-cart-inc'));
        STATE.instayCart[id] = (STATE.instayCart[id] || 0) + 1;
        renderInStay();
      };
    });
    root.querySelectorAll('[data-cart-dec]').forEach((btn) => {
      btn.onclick = () => {
        const id = Number(btn.getAttribute('data-cart-dec'));
        STATE.instayCart[id] = Math.max(0, (STATE.instayCart[id] || 0) - 1);
        renderInStay();
      };
    });
    const foodBtn = document.getElementById('instay-order-food');
    if (foodBtn) {
      foodBtn.onclick = async () => {
        const items = menus.filter((m) => (STATE.instayCart[m.id] || 0) > 0);
        if (!items.length) return;
        const title = items.map((m) => `${m.name} x${STATE.instayCart[m.id]}`).join(', ');
        await api('POST', '/api/instay/requests', {
          access_code: b.access_code,
          request_type: 'food_order',
          title,
          detail: 'Diantar ke area makan villa',
          total_amount: cartTotal,
        });
        toast('Pesanan makanan terkirim ke Dashboard Admin Mitra.');
        STATE.instayCart = {};
        STATE.instaySession = await api('POST', '/api/instay/enter', { access_code: b.access_code });
        renderInStay();
      };
    }
    const obBtn = document.getElementById('ob-submit-btn');
    if (obBtn) {
      obBtn.onclick = async () => {
        const title = document.getElementById('ob-title').value.trim();
        if (!title) return toast('Isi kebutuhan terlebih dahulu.', 'error');
        await api('POST', '/api/instay/requests', {
          access_code: b.access_code,
          request_type: document.getElementById('ob-type').value,
          title,
          detail: document.getElementById('ob-detail').value.trim(),
        });
        toast('Permintaan layanan kamar terkirim ke Dashboard Admin.');
        STATE.instaySession = await api('POST', '/api/instay/enter', { access_code: b.access_code });
        renderInStay();
      };
    }
  }

  // ---------------------------------------------------------------------------
  // VIEW 5: LOGIN & REGISTER (/login)
  // ---------------------------------------------------------------------------
  function renderLogin() {
    setBrandTheme('#1B4332', 'VR', 'Villa Revolution', 'Autentikasi Multi-Peran');
    const root = document.getElementById('app-root');
    root.innerHTML = `
      <section class="vr-sec">
        <div class="vr-wrap" style="max-width:960px">
          <div class="vr-grid-2" style="gap:28px;align-items:start">
            <div class="vr-panel vr-enter">
              <div class="vr-eyebrow vr-eyebrow-dark">AKSES SISTEM (FR-01 &amp; NFR-01)</div>
              <h1 style="font-family:var(--serif);margin:8px 0 6px;font-size:28px">Masuk ke Akun Anda</h1>
              <p style="color:var(--muted);font-size:13.5px;margin:0 0 18px">
                Sistem otomatis mengarahkan ke halaman sesuai peran: Tamu, Admin Mitra Villa, Pengurus Check-in, atau Super Admin.
              </p>
              <div class="vr-field">
                <label>Alamat Email</label>
                <input class="vr-input" id="login-email" type="email" placeholder="nama@domain.id" />
              </div>
              <div class="vr-field">
                <label>Kata Sandi</label>
                <input class="vr-input" id="login-pass" type="password" placeholder="Masukkan kata sandi" />
              </div>
              <button type="button" class="vr-btn vr-btn-primary vr-btn-block" id="login-submit-btn">Masuk Sekarang</button>

              <div style="margin-top:20px;padding-top:16px;border-top:1px solid var(--line)">
                <div style="font-size:12px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:0.05em;margin-bottom:10px">
                  Akun Uji Presentasi (Klik untuk Mengisi Otomatis)
                </div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
                  <button type="button" class="vr-btn vr-btn-outline vr-btn-sm" data-fill="rina.tamu@villarevolution.id|Tamu1234!">Tamu (Rina)</button>
                  <button type="button" class="vr-btn vr-btn-outline vr-btn-sm" data-fill="admin@lembayunghill.id|Admin1234!">Admin Mitra (Lembayung)</button>
                  <button type="button" class="vr-btn vr-btn-outline vr-btn-sm" data-fill="pengurus@lembayunghill.id|Staff1234!">Pengurus Check-in</button>
                  <button type="button" class="vr-btn vr-btn-outline vr-btn-sm" data-fill="superadmin@villarevolution.id|Super1234!">Super Admin Platform</button>
                </div>
              </div>
            </div>

            <div class="vr-panel vr-enter" style="animation-delay:80ms">
              <div class="vr-eyebrow vr-eyebrow-dark">TAMU BARU</div>
              <h2 style="font-family:var(--serif);margin:8px 0 6px;font-size:24px">Registrasi Akun Tamu</h2>
              <p style="color:var(--muted);font-size:13.5px;margin:0 0 18px">
                Simpan riwayat pemesanan, unduh ulang e-voucher QR, dan tulis ulasan setelah menginap.
              </p>
              <div class="vr-field"><label>Nama Lengkap</label><input class="vr-input" id="reg-name" placeholder="Nama sesuai KTP" /></div>
              <div class="vr-field"><label>Email</label><input class="vr-input" id="reg-email" type="email" placeholder="tamu@email.com" /></div>
              <div class="vr-field"><label>Nomor WhatsApp</label><input class="vr-input" id="reg-phone" placeholder="0812-xxxx-xxxx" /></div>
              <div class="vr-field"><label>Kata Sandi (min. 6 karakter)</label><input class="vr-input" id="reg-pass" type="password" /></div>
              <button type="button" class="vr-btn vr-btn-outline vr-btn-block" id="reg-submit-btn">Buat Akun Tamu</button>
            </div>
          </div>
        </div>
      </section>
    `;

    root.querySelectorAll('[data-fill]').forEach((btn) => {
      btn.onclick = () => {
        const [em, pw] = btn.getAttribute('data-fill').split('|');
        document.getElementById('login-email').value = em;
        document.getElementById('login-pass').value = pw;
      };
    });

    document.getElementById('login-submit-btn').onclick = async () => {
      try {
        const res = await api('POST', '/api/auth/login', {
          email: document.getElementById('login-email').value,
          password: document.getElementById('login-pass').value,
        });
        STATE.user = res.user;
        STATE.partner = res.partner || null;
        renderNav();
        toast(`Selamat datang, ${res.user.name}.`);
        navigate(rolePortalPath(res.user.role));
      } catch (err) {
        toast(err.message, 'error');
      }
    };

    document.getElementById('reg-submit-btn').onclick = async () => {
      try {
        const res = await api('POST', '/api/auth/register', {
          name: document.getElementById('reg-name').value,
          email: document.getElementById('reg-email').value,
          phone: document.getElementById('reg-phone').value,
          password: document.getElementById('reg-pass').value,
        });
        STATE.user = res.user;
        renderNav();
        toast('Registrasi berhasil. Anda sekarang masuk sebagai Tamu.');
        navigate('/account');
      } catch (err) {
        toast(err.message, 'error');
      }
    };
  }

  // ---------------------------------------------------------------------------
  // VIEW 6: GUEST ACCOUNT & BOOKING HISTORY (/account)
  // ---------------------------------------------------------------------------
  async function renderGuestAccount() {
    if (!STATE.user) return navigate('/login');
    setBrandTheme('#1B4332', 'VR', 'Villa Revolution', 'Riwayat Pesanan & Ulasan Tamu');
    const data = await api('GET', '/api/bookings/mine');
    const bookings = data.bookings || [];
    const root = document.getElementById('app-root');

    root.innerHTML = `
      <section class="vr-sec">
        <div class="vr-wrap">
          <div class="vr-sec-head">
            <div>
              <span class="vr-eyebrow vr-eyebrow-dark">PORTAL TAMU (FR-08 &amp; FR-10)</span>
              <h1 class="vr-h2">Riwayat Transaksi - ${esc(STATE.user.name)}</h1>
            </div>
            <button type="button" class="vr-btn vr-btn-primary" data-nav="/">Cari Villa Baru</button>
          </div>

          ${bookings.length ? bookings.map((b) => `
            <div class="vr-panel" style="margin-bottom:16px">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:14px">
                <div style="display:flex;gap:16px;align-items:center">
                  <img src="${esc(b.hero_image)}" alt="${esc(b.villa_name)}" style="width:110px;height:78px;object-fit:cover;border-radius:9px" />
                  <div>
                    <span class="vr-status ${statusClass(b.booking_status)}">${esc(b.booking_status)}</span>
                    <h3 style="margin:6px 0 4px;font-family:var(--serif);font-size:19px">${esc(b.villa_name)}</h3>
                    <div style="font-size:13px;color:var(--muted)">
                      ${esc(b.brand_name)} - <span class="vr-mono">${fmtDate(b.check_in)} s.d. ${fmtDate(b.check_out)} (${b.nights} malam)</span>
                    </div>
                    <div class="vr-mono" style="font-size:12.5px;margin-top:4px">
                      Kode Booking: <strong>${esc(b.booking_code)}</strong> | Kode In-Stay: <strong>${esc(b.access_code)}</strong>
                    </div>
                  </div>
                </div>
                <div style="text-align:right">
                  <div class="vr-mono" style="font-size:18px;font-weight:700;margin-bottom:8px">${rp(b.total_amount)}</div>
                  <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap">
                    ${b.booking_status === 'Menunggu Pembayaran' ? `<button type="button" class="vr-btn vr-btn-accent vr-btn-sm" data-pay-bk="${esc(b.booking_code)}">Lanjutkan Bayar</button>` : ''}
                    ${['Lunas','Check-in','Selesai'].includes(b.booking_status) ? `<button type="button" class="vr-btn vr-btn-outline vr-btn-sm" data-ev="${esc(b.booking_code)}">Lihat E-Voucher</button>` : ''}
                    ${b.booking_status === 'Selesai' && !b.review_id ? `<button type="button" class="vr-btn vr-btn-primary vr-btn-sm" data-review-id="${b.id}" data-review-villa="${esc(b.villa_name)}">Tulis Ulasan</button>` : ''}
                    ${b.review_id ? `<span class="vr-status st-ok">Sudah Diulas</span>` : ''}
                  </div>
                </div>
              </div>
            </div>
          `).join('') : `<div class="vr-panel">Belum ada riwayat booking. Mulai jelajahi katalog villa mitra resmi kami.</div>`}
        </div>
      </section>
    `;

    root.querySelectorAll('[data-ev]').forEach((btn) => {
      btn.onclick = () => {
        const b = bookings.find((x) => x.booking_code === btn.getAttribute('data-ev'));
        if (b) openVoucherModal(b);
      };
    });
    root.querySelectorAll('[data-pay-bk]').forEach((btn) => {
      btn.onclick = () => {
        const b = bookings.find((x) => x.booking_code === btn.getAttribute('data-pay-bk'));
        if (b) openMidtransModal(b, { mode: 'sandbox_preview' }, 'booking', () => renderGuestAccount());
      };
    });
    root.querySelectorAll('[data-review-id]').forEach((btn) => {
      btn.onclick = () => {
        const bid = Number(btn.getAttribute('data-review-id'));
        const vname = btn.getAttribute('data-review-villa');
        openModal(`Tulis Ulasan - ${vname}`, `
          <div class="vr-field">
            <label>Rating Pengalaman Menginap (1-5)</label>
            <select class="vr-select" id="rev-rating">
              <option value="5">5 - Sangat Memuaskan</option>
              <option value="4">4 - Baik</option>
              <option value="3">3 - Cukup</option>
              <option value="2">2 - Kurang</option>
              <option value="1">1 - Buruk</option>
            </select>
          </div>
          <div class="vr-field">
            <label>Ulasan Anda</label>
            <textarea class="vr-textarea" id="rev-comment" placeholder="Ceritakan pengalaman check-in, kebersihan, dan fasilitas villa..."></textarea>
          </div>
          <button type="button" class="vr-btn vr-btn-primary vr-btn-block" id="rev-save-btn">Kirim Ulasan Terverifikasi</button>
        `);
        document.getElementById('rev-save-btn').onclick = async () => {
          try {
            await api('POST', '/api/reviews', {
              booking_id: bid,
              rating: Number(document.getElementById('rev-rating').value),
              comment: document.getElementById('rev-comment').value,
            });
            toast('Ulasan Anda berhasil diterbitkan di halaman detail villa.');
            closeModal();
            renderGuestAccount();
          } catch (err) {
            toast(err.message, 'error');
          }
        };
      };
    });
  }

  // ---------------------------------------------------------------------------
  // VIEW 7: PARTNER ONBOARDING & TEMPLATE PURCHASE (/partner-join)
  // ---------------------------------------------------------------------------
  async function renderPartnerJoin() {
    setBrandTheme('#1B4332', 'VR', 'Villa Revolution', 'Kemitraan Pemilik Villa & Pembelian Template');
    const data = await api('GET', '/api/plans');
    const plans = data.plans || [];
    const root = document.getElementById('app-root');

    root.innerHTML = `
      <section class="vr-sec vr-sec-white">
        <div class="vr-wrap">
          <div class="vr-sec-head" data-reveal="up">
            <div>
              <span class="vr-eyebrow vr-eyebrow-dark">SAAS WHITE-LABEL + PROMOSI GRATIS MARKETPLACE</span>
              <h1 class="vr-h2">Pilih Paket Template untuk Villa Anda</h1>
            </div>
            <p class="vr-sec-sub">
              Begitu paket template lunas via Midtrans, website booking berbrand Anda, Dashboard Admin, dan listing promosi gratis di aplikasi Villa Revolution langsung aktif otomatis.
            </p>
          </div>

          <div class="vr-grid-3" style="margin-bottom:40px">
            ${plans.map((p) => `
              <div class="vr-plan-card ${p.code === 'pro' ? 'featured' : ''}" data-reveal="up">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
                  <strong style="font-family:var(--serif);font-size:20px">${esc(p.name)}</strong>
                  ${p.code === 'pro' ? '<span class="vr-status st-ok">Paling Diminati</span>' : ''}
                </div>
                <div class="vr-mono" style="font-size:24px;font-weight:700;color:var(--brand)">${rp(p.setup_fee)}</div>
                <div style="font-size:13px;color:var(--muted);margin-bottom:4px">Biaya setup awal + <strong class="vr-mono">${rp(p.monthly_fee)}/bulan</strong></div>
                <ul class="vr-plan-list">
                  ${p.features.map((ft) => `<li>${ic('check', 'forest', 'ic-sm')} <span>${esc(ft)}</span></li>`).join('')}
                </ul>
                <button type="button" class="vr-btn ${p.code === 'pro' ? 'vr-btn-primary' : 'vr-btn-outline'} vr-btn-block" data-pick-plan="${esc(p.code)}" style="margin-top:auto">
                  Pilih ${esc(p.code.toUpperCase())}
                </button>
              </div>
            `).join('')}
          </div>

          <div class="vr-panel" id="onboard-form-card" style="max-width:860px;margin:0 auto">
            <div class="vr-eyebrow vr-eyebrow-dark">REGISTRASI MITRA &amp; CHECKOUT MIDTRANS</div>
            <h2 style="font-family:var(--serif);margin:6px 0 18px;font-size:26px">Aktifkan Brand Villa Anda Sekarang</h2>
            <div class="vr-grid-2">
              <div class="vr-field"><label>Paket Template Dipilih</label>
                <select class="vr-select" id="ob-plan">
                  ${plans.map((p) => `<option value="${esc(p.code)}" ${p.code === 'pro' ? 'selected' : ''}>${esc(p.name)} - Total Awal ${rp(p.setup_fee + p.monthly_fee)}</option>`).join('')}
                </select>
              </div>
              <div class="vr-field"><label>Warna Utama Brand</label>
                <input class="vr-input" id="ob-color" type="color" value="#1B4332" style="height:40px;padding:4px" />
              </div>
              <div class="vr-field"><label>Nama Brand Villa</label><input class="vr-input" id="ob-brand" placeholder="Contoh: Senja Valley Kintamani" /></div>
              <div class="vr-field"><label>Kota / Kawasan Wisata</label><input class="vr-input" id="ob-city" placeholder="Contoh: Kintamani, Bali" /></div>
              <div class="vr-field"><label>Nama Pemilik / Admin</label><input class="vr-input" id="ob-owner" placeholder="Nama lengkap pemilik" /></div>
              <div class="vr-field"><label>No. WhatsApp Resmi Villa</label><input class="vr-input" id="ob-phone" placeholder="0812-xxxx-xxxx" /></div>
              <div class="vr-field"><label>Email Login Admin Mitra</label><input class="vr-input" id="ob-email" type="email" placeholder="owner@villakamu.id" /></div>
              <div class="vr-field"><label>Kata Sandi Dashboard (min. 6 karakter)</label><input class="vr-input" id="ob-pass" type="password" placeholder="Buat kata sandi" /></div>
              <div class="vr-field"><label>Nama Unit Villa Pertama (Otomatis Tayang Gratis)</label><input class="vr-input" id="ob-vname" placeholder="Contoh: Senja Caldera Pool Villa 2BR" /></div>
              <div class="vr-field"><label>Harga per Malam (IDR)</label><input class="vr-input vr-mono" id="ob-vprice" type="number" value="1850000" /></div>
            </div>
            <button type="button" class="vr-btn vr-btn-primary vr-btn-block" id="ob-submit-partner" style="margin-top:6px">
              ${ic('wallet', 'white', 'ic-sm')} Buat Akun Mitra &amp; Bayar Paket via Midtrans Sandbox
            </button>
          </div>
        </div>
      </section>
    `;

    root.querySelectorAll('[data-pick-plan]').forEach((b) => {
      b.onclick = () => {
        document.getElementById('ob-plan').value = b.getAttribute('data-pick-plan');
        document.getElementById('onboard-form-card').scrollIntoView({ behavior: 'smooth' });
      };
    });

    document.getElementById('ob-submit-partner').onclick = async () => {
      try {
        const res = await api('POST', '/api/partner-onboarding', {
          plan_code: document.getElementById('ob-plan').value,
          primary_color: document.getElementById('ob-color').value,
          brand_name: document.getElementById('ob-brand').value,
          city: document.getElementById('ob-city').value,
          owner_name: document.getElementById('ob-owner').value,
          owner_phone: document.getElementById('ob-phone').value,
          owner_email: document.getElementById('ob-email').value,
          password: document.getElementById('ob-pass').value,
          villa_name: document.getElementById('ob-vname').value,
          villa_price: Number(document.getElementById('ob-vprice').value),
        });
        STATE.user = res.user;
        STATE.partner = res.partner;
        renderNav();
        openMidtransModal(res.order, res.midtrans, 'template_order', (outcome) => {
          if (outcome === 'paid') {
            toast('Template aktif! Villa Anda kini otomatis tayang promosi gratis di Marketplace.');
            navigate('/admin');
          }
        });
      } catch (err) {
        toast(err.message, 'error');
      }
    };
    initReveals();
  }

  // ---------------------------------------------------------------------------
  // VIEW 8: PARTNER ADMIN DASHBOARD (/admin)
  // ---------------------------------------------------------------------------
  async function renderPartnerAdmin() {
    if (!STATE.user || !['partner_admin', 'super_admin'].includes(STATE.user.role)) {
      toast('Silakan masuk sebagai Admin Mitra Villa terlebih dahulu.', 'error');
      return navigate('/login');
    }
    const data = await api('GET', '/api/partner/dashboard');
    const { partner, kpi, villas, bookings, menus, requests } = data;
    setBrandTheme(partner.primary_color, partner.monogram, partner.brand_name, 'Dashboard Admin Mitra');

    const root = document.getElementById('app-root');
    const tabs = [
      ['overview', 'Ringkasan & Transaksi', 'chart'],
      ['villas', 'Kelola Unit Villa', 'home'],
      ['instay', `Layanan Menginap (${kpi.pending_instay})`, 'bell'],
      ['template', 'Kustomisasi Template', 'sliders'],
    ];

    let tabHtml = '';
    if (STATE.adminTab === 'overview') {
      tabHtml = `
        <div class="vr-grid-4" style="margin-bottom:22px">
          <div class="vr-kpi-card"><small>Pendapatan Terverifikasi</small><strong>${rp(kpi.total_revenue)}</strong></div>
          <div class="vr-kpi-card"><small>Total Booking</small><strong>${kpi.total_bookings}</strong></div>
          <div class="vr-kpi-card"><small>Estimasi Okupansi</small><strong>${kpi.occupancy_pct}%</strong></div>
          <div class="vr-kpi-card"><small>Unit Aktif di Marketplace</small><strong>${kpi.active_villas} Unit</strong></div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;flex-wrap:wrap;gap:10px">
          <h2 style="font-family:var(--serif);margin:0;font-size:22px">Daftar Transaksi &amp; Booking (FR-11)</h2>
          <div style="display:flex;gap:8px">
            <a href="/v/${esc(partner.slug)}" data-nav="/v/${esc(partner.slug)}" class="vr-btn vr-btn-outline vr-btn-sm">Buka Etalase Brand</a>
            <a href="/api/partner/export.csv" class="vr-btn vr-btn-primary vr-btn-sm">${ic('download', 'white', 'ic-sm')} Export CSV</a>
          </div>
        </div>
        <div class="vr-table-wrap">
          <table class="vr-table">
            <thead><tr><th>Kode</th><th>Tamu</th><th>Unit Villa</th><th>Jadwal</th><th>Total</th><th>Metode</th><th>Status</th></tr></thead>
            <tbody>
              ${bookings.map((b) => `
                <tr>
                  <td class="vr-mono" style="font-weight:600">${esc(b.booking_code)}</td>
                  <td>${esc(b.guest_name)}</td>
                  <td>${esc(b.villa_name)}</td>
                  <td class="vr-mono" style="font-size:12px">${fmtDate(b.check_in)} - ${fmtDate(b.check_out)}</td>
                  <td class="vr-mono" style="font-weight:600">${rp(b.total_amount)}</td>
                  <td class="vr-mono">${esc(b.payment_method.toUpperCase())}</td>
                  <td><span class="vr-status ${statusClass(b.booking_status)}">${esc(b.booking_status)}</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    } else if (STATE.adminTab === 'villas') {
      tabHtml = `
        <div class="vr-panel" style="margin-bottom:20px">
          <h3 style="font-family:var(--serif);margin:0 0 14px">Tambah Unit Villa Baru (FR-02)</h3>
          <div class="vr-grid-3">
            <div class="vr-field"><label>Nama Unit</label><input class="vr-input" id="nv-name" placeholder="Contoh: Garden Pool Suite" /></div>
            <div class="vr-field"><label>Harga / Malam (IDR)</label><input class="vr-input vr-mono" id="nv-price" type="number" value="1650000" /></div>
            <div class="vr-field"><label>Kapasitas Tamu</label><input class="vr-input vr-mono" id="nv-cap" type="number" value="6" /></div>
            <div class="vr-field"><label>Jumlah Kamar</label><input class="vr-input vr-mono" id="nv-rooms" type="number" value="3" /></div>
            <div class="vr-field"><label>Foto Properti</label>
              <select class="vr-select" id="nv-img">
                <option value="/assets/photos/villa-lembayung-1.jpg">Villa Kolam &amp; Taman</option>
                <option value="/assets/photos/villa-teduh-1.jpg">Villa Tropis Sawah</option>
                <option value="/assets/photos/villa-aruna-1.jpg">Villa Minimalis Modern</option>
                <option value="/assets/photos/villa-selaras-1.jpg">Kabin Hutan Pinus</option>
              </select>
            </div>
            <div class="vr-field"><label>Fasilitas (pisahkan koma)</label><input class="vr-input" id="nv-fac" value="Kolam Renang Privat, Wi-Fi Fiber, Dapur Lengkap, Area BBQ" /></div>
          </div>
          <button type="button" class="vr-btn vr-btn-primary" id="nv-add-btn">${ic('plus', 'white', 'ic-sm')} Simpan &amp; Tayangkan Otomatis ke Marketplace</button>
        </div>

        <div class="vr-table-wrap">
          <table class="vr-table">
            <thead><tr><th>Unit Villa</th><th>Harga / Mlm</th><th>Kapasitas</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              ${villas.map((v) => `
                <tr>
                  <td><strong>${esc(v.name)}</strong><div style="font-size:12px;color:var(--muted)">${esc(v.city)}</div></td>
                  <td class="vr-mono">${rp(v.price_per_night)}</td>
                  <td>${v.rooms} kmr / ${v.capacity} tamu</td>
                  <td><span class="vr-status ${v.is_active ? 'st-ok' : 'st-neutral'}">${v.is_active ? 'Aktif & Promosi' : 'Nonaktif'}</span></td>
                  <td style="display:flex;gap:6px">
                    <button type="button" class="vr-btn vr-btn-outline vr-btn-sm" data-toggle-villa="${v.id}" data-active="${v.is_active ? '0' : '1'}">${v.is_active ? 'Nonaktifkan' : 'Aktifkan'}</button>
                    <button type="button" class="vr-btn vr-btn-danger vr-btn-sm" data-del-villa="${v.id}">Hapus</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    } else if (STATE.adminTab === 'instay') {
      tabHtml = `
        <div class="vr-grid-2" style="align-items:start;gap:20px">
          <div class="vr-panel">
            <h3 style="font-family:var(--serif);margin:0 0 14px">Permintaan Tamu Masuk (Real-Time)</h3>
            ${requests.map((r) => `
              <div style="padding:12px;border:1px solid var(--line);border-radius:10px;margin-bottom:10px">
                <div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:4px">
                  <strong>${esc(r.title)}</strong>
                  <span class="vr-status ${statusClass(r.status)}">${esc(r.status)}</span>
                </div>
                <div style="font-size:12.5px;color:var(--muted);margin-bottom:8px">${esc(r.guest_name)} - ${esc(r.villa_name)} ${r.detail ? `(${esc(r.detail)})` : ''}</div>
                <div style="display:flex;gap:6px">
                  <button type="button" class="vr-btn vr-btn-outline vr-btn-sm" data-req-st="${r.id}|Diproses">Proses</button>
                  <button type="button" class="vr-btn vr-btn-primary vr-btn-sm" data-req-st="${r.id}|Selesai">Selesai</button>
                </div>
              </div>
            `).join('') || '<div class="vr-notice">Belum ada permintaan tamu.</div>'}
          </div>

          <div class="vr-panel">
            <h3 style="font-family:var(--serif);margin:0 0 14px">Menu Makanan &amp; Layanan Dapur</h3>
            <div class="vr-grid-2">
              <div class="vr-field"><label>Nama Menu</label><input class="vr-input" id="nm-name" placeholder="Contoh: Pisang Goreng Keju" /></div>
              <div class="vr-field"><label>Harga (IDR)</label><input class="vr-input vr-mono" id="nm-price" type="number" value="35000" /></div>
            </div>
            <button type="button" class="vr-btn vr-btn-primary vr-btn-sm" id="nm-add-btn" style="margin-bottom:16px">Tambah Menu</button>
            <div style="display:flex;flex-direction:column;gap:8px">
              ${menus.map((m) => `
                <div style="display:flex;justify-content:space-between;padding:8px 10px;border:1px solid var(--line);border-radius:8px;font-size:13.5px">
                  <span>${esc(m.name)} <small style="color:var(--muted)">(${esc(m.category)})</small></span>
                  <strong class="vr-mono">${rp(m.price)}</strong>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      `;
    } else if (STATE.adminTab === 'template') {
      const swatches = ['#1B4332', '#8C3B1A', '#1E3A5F', '#365314', '#292524', '#6B3E26'];
      const curMethods = partner.payment_methods || ['qris'];
      tabHtml = `
        <div class="vr-panel">
          <h2 style="font-family:var(--serif);margin:0 0 6px;font-size:24px">Pengaturan Kustomisasi Template (FR-12 &amp; NFR-06)</h2>
          <p style="color:var(--muted);font-size:13.5px;margin:0 0 20px">Perubahan identitas brand, warna tema, kanal notifikasi, dan metode pembayaran langsung berlaku di etalase brand dan aplikasi tamu tanpa mengubah kode.</p>
          <div class="vr-grid-2">
            <div class="vr-field"><label>Nama Brand Villa</label><input class="vr-input" id="st-brand" value="${esc(partner.brand_name)}" /></div>
            <div class="vr-field"><label>Monogram Logo (2-3 Huruf)</label><input class="vr-input vr-mono" id="st-mono" value="${esc(partner.monogram)}" maxlength="3" /></div>
          </div>
          <div class="vr-field"><label>Tagline Brand</label><input class="vr-input" id="st-tagline" value="${esc(partner.tagline)}" /></div>
          <div class="vr-field">
            <label>Warna Utama Brand</label>
            <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
              <div class="vr-swatches">
                ${swatches.map((c) => `<button type="button" class="vr-swatch ${partner.primary_color.toLowerCase() === c.toLowerCase() ? 'active' : ''}" data-sw="${c}" style="background:${c}"></button>`).join('')}
              </div>
              <input class="vr-input vr-mono" id="st-color" value="${esc(partner.primary_color)}" style="max-width:130px" />
            </div>
          </div>
          <div class="vr-grid-2">
            <div class="vr-field">
              <label>Metode Pembayaran Midtrans Aktif (FR-06)</label>
              <div style="display:flex;flex-direction:column;gap:6px;font-size:13.5px">
                <label><input type="checkbox" checked disabled /> QRIS (Metode Bawaan Wajib)</label>
                <label><input type="checkbox" class="st-pm" value="bca_va" ${curMethods.includes('bca_va') ? 'checked' : ''} /> Virtual Account BCA</label>
                <label><input type="checkbox" class="st-pm" value="bni_va" ${curMethods.includes('bni_va') ? 'checked' : ''} /> Virtual Account BNI</label>
                <label><input type="checkbox" class="st-pm" value="bri_va" ${curMethods.includes('bri_va') ? 'checked' : ''} /> Virtual Account BRI</label>
                <label><input type="checkbox" class="st-pm" value="gopay" ${curMethods.includes('gopay') ? 'checked' : ''} /> GoPay</label>
              </div>
            </div>
            <div class="vr-field">
              <label>Kanal Pengiriman E-Voucher (FR-08)</label>
              <div style="display:flex;flex-direction:column;gap:6px;font-size:13.5px">
                <label><input type="checkbox" id="st-wa" ${partner.notify_wa ? 'checked' : ''} /> WhatsApp Business API</label>
                <label><input type="checkbox" id="st-email" ${partner.notify_email ? 'checked' : ''} /> Email Transaksional (SMTP)</label>
              </div>
            </div>
          </div>
          <button type="button" class="vr-btn vr-btn-primary" id="st-save-btn">Simpan &amp; Terapkan Perubahan Template</button>
        </div>
      `;
    }

    root.innerHTML = `
      <div class="vr-wrap vr-dash-layout">
        <aside class="vr-sidebar">
          <div style="padding-bottom:14px;border-bottom:1px solid var(--line);margin-bottom:14px">
            <div style="display:flex;align-items:center;gap:10px">
              <span class="vr-partner-badge" style="background:${esc(partner.primary_color)}">${esc(partner.monogram)}</span>
              <div>
                <strong style="font-size:14px;display:block">${esc(partner.brand_name)}</strong>
                <small style="color:var(--muted);font-size:12px">Paket ${esc(partner.plan_code.toUpperCase())} - Promosi Aktif</small>
              </div>
            </div>
          </div>
          ${tabs.map(([id, label, icon]) => `
            <button type="button" class="vr-side-btn ${STATE.adminTab === id ? 'active' : ''}" data-admtab="${id}">
              ${ic(icon, STATE.adminTab === id ? 'white' : 'dark', 'ic-sm')} ${esc(label)}
            </button>
          `).join('')}
        </aside>
        <div class="vr-enter">${tabHtml}</div>
      </div>
    `;

    root.querySelectorAll('[data-admtab]').forEach((b) => {
      b.onclick = () => { STATE.adminTab = b.getAttribute('data-admtab'); renderPartnerAdmin(); };
    });

    if (STATE.adminTab === 'villas') {
      document.getElementById('nv-add-btn').onclick = async () => {
        try {
          await api('POST', '/api/partner/villas', {
            name: document.getElementById('nv-name').value,
            price_per_night: Number(document.getElementById('nv-price').value),
            capacity: Number(document.getElementById('nv-cap').value),
            rooms: Number(document.getElementById('nv-rooms').value),
            hero_image: document.getElementById('nv-img').value,
            facilities: document.getElementById('nv-fac').value,
          });
          toast('Unit villa ditambahkan dan langsung tayang gratis di Marketplace.');
          renderPartnerAdmin();
        } catch (err) { toast(err.message, 'error'); }
      };
      root.querySelectorAll('[data-toggle-villa]').forEach((b) => {
        b.onclick = async () => {
          await api('PUT', `/api/partner/villas/${b.getAttribute('data-toggle-villa')}`, { is_active: b.getAttribute('data-active') === '1' });
          toast('Status unit villa diperbarui.');
          renderPartnerAdmin();
        };
      });
      root.querySelectorAll('[data-del-villa]').forEach((b) => {
        b.onclick = async () => {
          try {
            await api('DELETE', `/api/partner/villas/${b.getAttribute('data-del-villa')}`);
            toast('Unit villa dihapus.');
            renderPartnerAdmin();
          } catch (err) { toast(err.message, 'error'); }
        };
      });
    }

    if (STATE.adminTab === 'instay') {
      root.querySelectorAll('[data-req-st]').forEach((b) => {
        b.onclick = async () => {
          const [id, st] = b.getAttribute('data-req-st').split('|');
          await api('PUT', `/api/partner/instay-requests/${id}`, { status: st });
          toast(`Permintaan diperbarui ke status ${st}.`);
          renderPartnerAdmin();
        };
      });
      document.getElementById('nm-add-btn').onclick = async () => {
        try {
          await api('POST', '/api/partner/menus', {
            name: document.getElementById('nm-name').value,
            price: Number(document.getElementById('nm-price').value),
          });
          toast('Menu dapur ditambahkan.');
          renderPartnerAdmin();
        } catch (err) { toast(err.message, 'error'); }
      };
    }

    if (STATE.adminTab === 'template') {
      root.querySelectorAll('[data-sw]').forEach((s) => {
        s.onclick = () => {
          document.getElementById('st-color').value = s.getAttribute('data-sw');
          root.querySelectorAll('.vr-swatch').forEach((x) => x.classList.remove('active'));
          s.classList.add('active');
        };
      });
      document.getElementById('st-save-btn').onclick = async () => {
        const methods = ['qris', ...[...root.querySelectorAll('.st-pm:checked')].map((x) => x.value)];
        await api('PUT', '/api/partner/settings', {
          brand_name: document.getElementById('st-brand').value,
          monogram: document.getElementById('st-mono').value,
          tagline: document.getElementById('st-tagline').value,
          primary_color: document.getElementById('st-color').value,
          payment_methods: methods,
          notify_wa: document.getElementById('st-wa').checked,
          notify_email: document.getElementById('st-email').checked,
        });
        toast('Template brand berhasil diperbarui secara real-time.');
        renderPartnerAdmin();
      };
    }
  }

  // ---------------------------------------------------------------------------
  // VIEW 9: STAFF CHECK-IN PORTAL (/staff - FR-09)
  // ---------------------------------------------------------------------------
  async function renderStaffPortal() {
    if (!STATE.user || !['staff', 'partner_admin', 'super_admin'].includes(STATE.user.role)) {
      toast('Silakan masuk sebagai Pengurus atau Admin Villa.', 'error');
      return navigate('/login');
    }
    setBrandTheme('#1C1917', 'CK', 'Portal Check-in Pengurus', 'Verifikasi QR E-Voucher & KTP (FR-09)');
    const qData = await api('GET', '/api/staff/queue');
    const queue = qData.bookings || [];
    const root = document.getElementById('app-root');

    root.innerHTML = `
      <section class="vr-sec">
        <div class="vr-wrap">
          <div class="vr-staff-shell vr-enter">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:22px">
              <div>
                <div class="vr-eyebrow">${ic('qr', 'white', 'ic-sm')} MEJA VERIFIKASI PENGURUS VILLA</div>
                <h1 style="font-family:var(--serif);margin:6px 0 0;font-size:28px;color:#FFFFFF">Pindai QR / Verifikasi Check-in &amp; Check-out</h1>
              </div>
              <span class="vr-mono" style="font-size:12.5px;color:#A8A095">Petugas: ${esc(STATE.user.name)}</span>
            </div>

            <div class="vr-grid-2" style="gap:22px;align-items:start">
              <div class="vr-staff-box">
                <label style="display:block;font-size:12.5px;color:#B8B2A8;margin-bottom:8px">Masukkan atau Pindai Kode Booking E-Voucher</label>
                <div style="display:flex;gap:8px;margin-bottom:14px">
                  <input class="vr-input vr-mono" id="stf-code" placeholder="Contoh: LMB-26X7-Q4K9" style="text-transform:uppercase" />
                  <button type="button" class="vr-btn vr-btn-primary" id="stf-find-btn">Cari</button>
                </div>
                <div id="stf-result">
                  <div style="font-size:13px;color:#A8A095">Pilih kode dari antrean di kanan atau ketik kode booking tamu untuk memeriksa status pembayaran dan verifikasi KTP.</div>
                </div>
              </div>

              <div class="vr-staff-box">
                <strong style="display:block;margin-bottom:12px;font-size:14px">Antrean Booking Properti Anda</strong>
                <div style="display:flex;flex-direction:column;gap:8px">
                  ${queue.map((b) => `
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 12px;border-radius:9px;background:#17191C;border:1px solid #2F343D">
                      <div>
                        <strong class="vr-mono" style="font-size:13.5px;color:#FFFFFF">${esc(b.booking_code)}</strong>
                        <div style="font-size:12px;color:#A8A095">${esc(b.guest_name)} - ${esc(b.villa_name)}</div>
                      </div>
                      <div style="display:flex;align-items:center;gap:8px">
                        <span class="vr-status ${statusClass(b.booking_status)}">${esc(b.booking_status)}</span>
                        <button type="button" class="vr-btn vr-btn-outline vr-btn-sm" data-pick-code="${esc(b.booking_code)}" style="color:#1C1917">Periksa</button>
                      </div>
                    </div>
                  `).join('')}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    `;

    async function lookup(code) {
      document.getElementById('stf-code').value = code;
      const box = document.getElementById('stf-result');
      try {
        const res = await api('GET', `/api/staff/lookup/${encodeURIComponent(code)}`);
        const b = res.booking;
        box.innerHTML = `
          <div style="border-top:1px solid #323740;padding-top:14px;margin-top:8px">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
              <strong class="vr-mono" style="font-size:17px">${esc(b.booking_code)}</strong>
              <span class="vr-status ${statusClass(b.booking_status)}">${esc(b.booking_status)}</span>
            </div>
            <div style="font-size:13.5px;display:flex;flex-direction:column;gap:5px;color:#D6D0C6;margin-bottom:14px">
              <div>Nama Pemesan (Cocokkan KTP): <strong style="color:#FFFFFF">${esc(b.guest_name)}</strong></div>
              <div>Unit Villa: <strong>${esc(b.villa_name)}</strong></div>
              <div>Jadwal: <span class="vr-mono">${fmtDate(b.check_in)} s.d. ${fmtDate(b.check_out)}</span></div>
              <div>Total Lunas: <span class="vr-mono">${rp(b.total_amount)}</span></div>
            </div>
            ${b.booking_status === 'Lunas' ? `
              <label style="display:flex;align-items:center;gap:8px;font-size:13px;margin-bottom:12px;color:#F4F1EA">
                <input type="checkbox" id="stf-ktp" /> KTP asli tamu telah dicocokkan dengan nama pemesan &amp; kartu akses siap diserahkan.
              </label>
              <button type="button" class="vr-btn vr-btn-primary vr-btn-block" id="stf-do-ci">Konfirmasi Check-in &amp; Serahkan Kartu</button>
            ` : ''}
            ${b.booking_status === 'Check-in' ? `
              <button type="button" class="vr-btn vr-btn-accent vr-btn-block" id="stf-do-co">Catat Pengembalian Kartu &amp; Check-out (Selesai)</button>
            ` : ''}
            ${b.booking_status === 'Selesai' ? `<div style="color:#86EFAC;font-size:13px">Booking telah selesai. Kode tidak dapat digunakan ulang (TC-07-03).</div>` : ''}
          </div>
        `;
        const ciBtn = document.getElementById('stf-do-ci');
        if (ciBtn) {
          ciBtn.onclick = async () => {
            try {
              await api('POST', '/api/staff/checkin', {
                booking_code: b.booking_code,
                ktp_verified: document.getElementById('stf-ktp').checked,
                ktp_note: `Diverifikasi oleh ${STATE.user.name}`,
              });
              toast('Check-in berhasil. Status menjadi Check-in dan kode booking hangus.');
              renderStaffPortal();
            } catch (err) { toast(err.message, 'error'); }
          };
        }
        const coBtn = document.getElementById('stf-do-co');
        if (coBtn) {
          coBtn.onclick = async () => {
            await api('POST', '/api/staff/checkout', { booking_code: b.booking_code });
            toast('Check-out tercatat. Status menjadi Selesai dan ulasan tamu terbuka.');
            renderStaffPortal();
          };
        }
      } catch (err) {
        box.innerHTML = `<div style="color:#FCA5A5;font-size:13.5px">${esc(err.message)}</div>`;
      }
    }

    document.getElementById('stf-find-btn').onclick = () => lookup(document.getElementById('stf-code').value.trim());
    root.querySelectorAll('[data-pick-code]').forEach((btn) => {
      btn.onclick = () => lookup(btn.getAttribute('data-pick-code'));
    });
  }

  // ---------------------------------------------------------------------------
  // VIEW 10: SUPER ADMIN & FINANCIAL MODEL TELEMETRY (/superadmin)
  // ---------------------------------------------------------------------------
  async function renderSuperAdmin() {
    if (!STATE.user || STATE.user.role !== 'super_admin') {
      toast('Akses khusus Super Admin platform Villa Revolution.', 'error');
      return navigate('/login');
    }
    setBrandTheme('#1B4332', 'SA', 'Villa Revolution Super Admin', 'Tata Kelola Mitra, SaaS & Analisis Balik Modal');
    const data = await api('GET', '/api/superadmin/overview');
    const { kpi, partners, template_orders: orders, callbacks, financial_model: fm } = data;
    const root = document.getElementById('app-root');

    const tabs = [
      ['overview', 'Mitra & Penjualan Template', 'building'],
      ['finance', 'Analisis Keuangan & Balik Modal', 'chart'],
      ['midtrans', 'Audit Callback Midtrans', 'shield'],
    ];

    let body = '';
    if (STATE.superTab === 'overview') {
      body = `
        <div class="vr-grid-4" style="margin-bottom:22px">
          <div class="vr-kpi-card"><small>Mitra Villa Aktif</small><strong>${kpi.active_partners} / ${kpi.total_partners}</strong></div>
          <div class="vr-kpi-card"><small>Pendapatan Penjualan Template</small><strong>${rp(kpi.total_saas_revenue)}</strong></div>
          <div class="vr-kpi-card"><small>Total GMV Booking Mitra</small><strong>${rp(kpi.total_marketplace_gmv)}</strong></div>
          <div class="vr-kpi-card"><small>Callback Midtrans Tercatat</small><strong>${kpi.midtrans_callbacks}</strong></div>
        </div>

        <h2 style="font-family:var(--serif);margin:0 0 12px;font-size:22px">Daftar Mitra &amp; Status Promosi Gratis Marketplace</h2>
        <div class="vr-table-wrap" style="margin-bottom:24px">
          <table class="vr-table">
            <thead><tr><th>Brand Mitra</th><th>Kota</th><th>Paket</th><th>Unit Aktif</th><th>GMV Booking</th><th>Promosi</th><th>Aksi</th></tr></thead>
            <tbody>
              ${partners.map((p) => `
                <tr>
                  <td><strong>${esc(p.brand_name)}</strong></td>
                  <td>${esc(p.city)}</td>
                  <td class="vr-mono">${esc(p.plan_code.toUpperCase())}</td>
                  <td>${p.active_villas}</td>
                  <td class="vr-mono">${rp(p.gmv)}</td>
                  <td><span class="vr-status ${p.featured_promo ? 'st-ok' : 'st-neutral'}">${p.featured_promo ? 'Featured Gratis' : 'Reguler'}</span></td>
                  <td><button type="button" class="vr-btn vr-btn-outline vr-btn-sm" data-sa-feat="${p.id}|${p.featured_promo ? 0 : 1}">Ubah Promo</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        <h2 style="font-family:var(--serif);margin:0 0 12px;font-size:22px">Buku Besar Penjualan Paket Template (B2B)</h2>
        <div class="vr-table-wrap">
          <table class="vr-table">
            <thead><tr><th>Kode Order</th><th>Brand Klien</th><th>Paket</th><th>Setup</th><th>Langganan Bln-1</th><th>Total</th><th>Status</th></tr></thead>
            <tbody>
              ${orders.map((o) => `
                <tr>
                  <td class="vr-mono">${esc(o.order_code)}</td>
                  <td>${esc(o.brand_name)}</td>
                  <td>${esc(o.plan_name)}</td>
                  <td class="vr-mono">${rp(o.setup_fee)}</td>
                  <td class="vr-mono">${rp(o.monthly_fee)}</td>
                  <td class="vr-mono" style="font-weight:700">${rp(o.total_amount)}</td>
                  <td><span class="vr-status ${statusClass(o.payment_status)}">${esc(o.payment_status)}</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    } else if (STATE.superTab === 'finance') {
      const mod = fm?.scenarios?.moderat;
      body = fm ? `
        <div class="vr-grid-4" style="margin-bottom:22px">
          <div class="vr-kpi-card"><small>Total Modal Awal (CAPEX)</small><strong>${rp(fm.total_capex)}</strong></div>
          <div class="vr-kpi-card"><small>Balik Modal (Target Moderat)</small><strong>${mod.payback_months} Bulan</strong></div>
          <div class="vr-kpi-card"><small>BEP Operasional Rutin</small><strong>${fm.operational_bep_clients} Klien Aktif</strong></div>
          <div class="vr-kpi-card"><small>NPV 3 Tahun (Diskonto 10%)</small><strong>${rp(mod.npv_3y)}</strong></div>
        </div>

        <h2 style="font-family:var(--serif);margin:0 0 12px;font-size:22px">Perbandingan 3 Skenario Balik Modal (3 Tahun)</h2>
        <div class="vr-table-wrap" style="margin-bottom:24px">
          <table class="vr-table">
            <thead><tr><th>Skenario</th><th>Balik Modal</th><th>BEP Rutin</th><th>Klien Aktif Thn 3</th><th>Pendapatan 3 Thn</th><th>Laba Bersih 3 Thn</th><th>ROI 3 Thn</th></tr></thead>
            <tbody>
              ${['konservatif', 'moderat', 'optimis'].map((k) => {
                const s = fm.scenarios[k];
                return `<tr>
                  <td><strong>${esc(s.name)}</strong></td>
                  <td class="vr-mono" style="font-weight:700;color:var(--brand)">Bulan ke-${s.payback_months}</td>
                  <td class="vr-mono">Bulan ke-${s.operational_bep_month}</td>
                  <td class="vr-mono">${s.years[2].end_active_clients} mitra</td>
                  <td class="vr-mono">${rp(s.total_revenue_3y)}</td>
                  <td class="vr-mono">${rp(s.total_net_profit_3y)}</td>
                  <td class="vr-mono">${s.roi_3y_pct}%</td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>

        <h2 style="font-family:var(--serif);margin:0 0 12px;font-size:22px">Arus Kas Bulanan Skenario Moderat (Bulan 1 s.d. 12)</h2>
        <div class="vr-table-wrap">
          <table class="vr-table">
            <thead><tr><th>Bln</th><th>Baru</th><th>Aktif</th><th>Pendapatan</th><th>OPEX + Pajak</th><th>Kas Bersih</th><th>Kumulatif vs Modal</th></tr></thead>
            <tbody>
              ${mod.monthly.slice(0, 12).map((r) => `
                <tr>
                  <td class="vr-mono">B${r.month}</td>
                  <td class="vr-mono">+${r.new_clients}</td>
                  <td class="vr-mono">${r.active_clients}</td>
                  <td class="vr-mono">${rp(r.total_rev)}</td>
                  <td class="vr-mono">${rp(r.total_opex + r.tax_umkm)}</td>
                  <td class="vr-mono" style="color:${r.net_cashflow >= 0 ? 'var(--ok)' : 'var(--bad)'}">${rp(r.net_cashflow)}</td>
                  <td class="vr-mono" style="font-weight:700;color:${r.cum_cashflow >= 0 ? 'var(--brand)' : 'var(--bad)'}">${rp(r.cum_cashflow)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      ` : '<div class="vr-notice">File model keuangan belum dimuat di server.</div>';
    } else if (STATE.superTab === 'midtrans') {
      body = `
        <h2 style="font-family:var(--serif);margin:0 0 12px;font-size:22px">Audit Log Webhook &amp; Callback Midtrans (NFR-05)</h2>
        <div class="vr-table-wrap">
          <table class="vr-table">
            <thead><tr><th>Order ID</th><th>Sumber</th><th>Status</th><th>Nominal</th><th>Signature SHA-512</th><th>Waktu</th></tr></thead>
            <tbody>
              ${callbacks.map((c) => `
                <tr>
                  <td class="vr-mono">${esc(c.order_id)}</td>
                  <td>${esc(c.source)}</td>
                  <td><span class="vr-status ${statusClass(c.transaction_status === 'settlement' ? 'PAID' : 'Batal')}">${esc(c.transaction_status)}</span></td>
                  <td class="vr-mono">${esc(c.gross_amount)}</td>
                  <td><span class="vr-status ${c.signature_valid ? 'st-ok' : 'st-bad'}">${c.signature_valid ? 'Terverifikasi' : 'Ditolak'}</span></td>
                  <td class="vr-mono" style="font-size:12px">${esc(c.created_at)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    root.innerHTML = `
      <div class="vr-wrap vr-dash-layout">
        <aside class="vr-sidebar">
          <div style="padding-bottom:14px;border-bottom:1px solid var(--line);margin-bottom:14px">
            <strong style="font-size:14px;display:block">Konsol Super Admin</strong>
            <small style="color:var(--muted);font-size:12px">Villa Revolution Platform</small>
          </div>
          ${tabs.map(([id, label, icon]) => `
            <button type="button" class="vr-side-btn ${STATE.superTab === id ? 'active' : ''}" data-satab="${id}">
              ${ic(icon, STATE.superTab === id ? 'white' : 'dark', 'ic-sm')} ${esc(label)}
            </button>
          `).join('')}
        </aside>
        <div class="vr-enter">${body}</div>
      </div>
    `;

    root.querySelectorAll('[data-satab]').forEach((b) => {
      b.onclick = () => { STATE.superTab = b.getAttribute('data-satab'); renderSuperAdmin(); };
    });
    root.querySelectorAll('[data-sa-feat]').forEach((b) => {
      b.onclick = async () => {
        const [id, v] = b.getAttribute('data-sa-feat').split('|');
        await api('PUT', `/api/superadmin/partners/${id}`, { featured_promo: v === '1' });
        toast('Status promosi marketplace diperbarui.');
        renderSuperAdmin();
      };
    });
  }

  // ---------------------------------------------------------------------------
  // INTERACTIVE PHONE & PROJECTOR DEMO WORKBENCH (/demo)
  // ---------------------------------------------------------------------------
  function renderPhoneDemo() {
    setBrandTheme('#1B4332', 'VR', 'Villa Revolution', 'Demo Interaktif Aplikasi Android & Proyektor');
    const root = document.getElementById('app-root');
    const isSplit = STATE.demoMode === 'split';
    const apkUrl = `${window.location.origin}/downloads/VillaRevolution.apk`;

    const scenarios = [
      { id: 'home', path: '/', tab: 'home', title: '1. Katalog Marketplace Multi-Mitra', sub: '6 brand mitra resmi, 8 unit villa aktif, filter real-time' },
      { id: 'teduh', path: '/v/teduh-ubud', tab: 'home', title: '2. Etalase White-Label (Teduh Ubud)', sub: 'Tema khusus #8C3B1A tanpa ubah kode program (FR-12)' },
      { id: 'detail', path: '/villa/lembayung-deluxe-3br', tab: 'home', title: '3. Detail Villa & Checkout Midtrans Live', sub: 'Kalender real-time, kunci 15 menit, QRIS Core API v2' },
      { id: 'instay', path: '/instay', tab: 'instay', title: '4. Mode Menginap In-Stay (LHV7K2)', sub: 'Info Wi-Fi, pesan makanan & office boy ke Dashboard Admin' },
      { id: 'staff', path: '/staff', tab: 'portal', title: '5. Portal Check-in Pengurus (FR-09)', sub: 'Validasi kode LMB-26X7-Q4K9 + ceklis KTP wajib' },
      { id: 'partner', path: '/partner-join', tab: 'home', title: '6. Beli Template B2B + Promosi Gratis', sub: 'Paket Starter/Pro/Resort langsung tayang di katalog' },
    ];

    const phoneTabs = [
      { id: 'home', path: '/', label: 'Jelajah', icon: 'home' },
      { id: 'account', path: '/account', label: 'Pesanan', icon: 'calendar' },
      { id: 'instay', path: '/instay', label: 'Menginap', icon: 'key' },
      { id: 'portal', path: '/login', label: 'Portal', icon: 'users' },
    ];

    const webTabs = [
      { path: '/admin', label: 'Admin Mitra' },
      { path: '/staff', label: 'Check-in Pengurus' },
      { path: '/superadmin', label: 'Super Admin & Keuangan' },
      { path: '/', label: 'Web Marketplace' },
    ];

    const phoneSrc = STATE.demoPhonePath.includes('?')
      ? `${STATE.demoPhonePath}&client=android`
      : `${STATE.demoPhonePath}?client=android`;

    const phoneMarkup = `
      <div class="vr-phone-center">
        <div class="vr-phone-bezel">
          <div class="vr-phone-screen">
            <div class="vr-phone-statusbar">
              <span>09:41</span>
              <span class="vr-phone-camera" aria-hidden="true"></span>
              <span>5G 100%</span>
            </div>
            <div class="vr-phone-topbar">
              <div class="vr-phone-topbrand">
                <span class="vr-phone-topmono">VR</span>
                <div>
                  <strong style="display:block;font-size:13px;line-height:1.15">Villa Revolution</strong>
                  <small style="display:block;font-size:10px;opacity:0.82">Aplikasi Android (Live API)</small>
                </div>
              </div>
              <button type="button" class="vr-phone-reload" id="demo-phone-reload">Muat Ulang</button>
            </div>
            <iframe class="vr-phone-iframe" id="demo-phone-frame" src="${esc(phoneSrc)}" title="Simulasi Live Aplikasi Android Villa Revolution"></iframe>
            <div class="vr-phone-bottomnav">
              ${phoneTabs.map((t) => {
                const act = (t.path === STATE.demoPhonePath) || (t.id === 'home' && (STATE.demoPhonePath.startsWith('/v/') || STATE.demoPhonePath.startsWith('/villa/')));
                return `
                  <button type="button" class="vr-phone-tab ${act ? 'active' : ''}" data-phone-nav="${t.path}" data-tab-icon="${t.icon}">
                    ${ic(t.icon, act ? 'forest' : 'muted', 'ic-sm')}
                    <span>${t.label}</span>
                  </button>
                `;
              }).join('')}
            </div>
            <div class="vr-phone-homeind"><span></span></div>
          </div>
        </div>
      </div>
    `;

    const controlsMarkup = `
      <div class="vr-demo-controls">
        <div class="vr-panel" style="padding:18px">
          <div class="vr-eyebrow vr-eyebrow-dark" style="margin-bottom:6px">KONTROL DEMO PRESENTASI</div>
          <h3 style="font-family:var(--serif);margin:0 0 12px;font-size:19px">Skenario 1-Klik pada Layar HP</h3>
          <div style="display:flex;flex-direction:column;gap:8px">
            ${scenarios.map((s) => `
              <button type="button" class="vr-demo-scenario-btn ${STATE.demoPhonePath === s.path ? 'active' : ''}" data-phone-nav="${s.path}">
                <span>
                  ${esc(s.title)}
                  <small>${esc(s.sub)}</small>
                </span>
              </button>
            `).join('')}
          </div>
        </div>

        <div class="vr-panel" style="padding:16px 18px">
          <div class="vr-eyebrow vr-eyebrow-dark" style="margin-bottom:6px">AKUN &amp; KODE DEMO CEPAT</div>
          <div class="vr-cred-row">
            <div><strong>Tamu</strong><br/><span class="vr-mono" style="font-size:11px;color:var(--muted)">rina.tamu@villarevolution.id / Tamu1234!</span></div>
            <button type="button" class="vr-cred-copy" data-copy="rina.tamu@villarevolution.id">Salin Email</button>
          </div>
          <div class="vr-cred-row">
            <div><strong>Admin Mitra</strong><br/><span class="vr-mono" style="font-size:11px;color:var(--muted)">admin@lembayunghill.id / Admin1234!</span></div>
            <button type="button" class="vr-cred-copy" data-copy="admin@lembayunghill.id">Salin Email</button>
          </div>
          <div class="vr-cred-row">
            <div><strong>Pengurus Check-in</strong><br/><span class="vr-mono" style="font-size:11px;color:var(--muted)">pengurus@lembayunghill.id / Staff1234!</span></div>
            <button type="button" class="vr-cred-copy" data-copy="LMB-26X7-Q4K9">Salin Kode</button>
          </div>
          <div class="vr-cred-row">
            <div><strong>Kode Mode Menginap</strong><br/><span class="vr-mono" style="font-size:11.5px;color:var(--brand);font-weight:700">LHV7K2</span></div>
            <button type="button" class="vr-cred-copy" data-copy="LHV7K2">Salin Kode</button>
          </div>
        </div>

        <div class="vr-panel" style="padding:16px 18px;display:grid;grid-template-columns:104px 1fr;gap:14px;align-items:center">
          <div style="border:1px solid var(--line);border-radius:10px;padding:6px;background:#FFFFFF">
            <img src="/api/qr/${encodeURIComponent(apkUrl)}.png" alt="QR Unduh VillaRevolution.apk" style="width:90px;height:90px;display:block" />
          </div>
          <div>
            <strong style="display:block;font-size:13.5px;margin-bottom:4px">Pasang APK Asli di HP</strong>
            <div style="font-size:12px;color:var(--muted);margin-bottom:10px">Scan QR atau unduh langsung file rilis Kotlin (2,89 MB).</div>
            <a class="vr-btn vr-btn-primary vr-btn-sm" href="/downloads/VillaRevolution.apk">
              ${ic('download', 'white', 'ic-sm')} Unduh APK (2,89 MB)
            </a>
          </div>
        </div>
      </div>
    `;

    const webSrc = STATE.demoWebPath.includes('?')
      ? `${STATE.demoWebPath}&embed=web`
      : `${STATE.demoWebPath}?embed=web`;

    const splitWebMarkup = `
      <div class="vr-demo-webframe-shell">
        <div class="vr-demo-webbar">
          <div class="vr-demo-webtabs">
            ${webTabs.map((w) => `
              <button type="button" class="vr-demo-webtab ${STATE.demoWebPath === w.path ? 'active' : ''}" data-web-nav="${w.path}">
                ${esc(w.label)}
              </button>
            `).join('')}
          </div>
          <div style="display:flex;align-items:center;gap:8px">
            <span class="vr-mono" style="font-size:11px;color:#A8A095" id="demo-web-url">villa.dragonsoof.xyz${esc(STATE.demoWebPath)}</span>
            <button type="button" class="vr-phone-reload" id="demo-web-reload">Segarkan Web</button>
          </div>
        </div>
        <iframe class="vr-demo-webiframe" id="demo-web-frame" src="${esc(webSrc)}" title="Portal Web Admin Villa Revolution"></iframe>
      </div>
    `;

    root.innerHTML = `
      <section class="vr-demo-sec" id="demo-stage-root">
        <div class="vr-wrap">
          <div class="vr-demo-head">
            <div>
              <div class="vr-eyebrow vr-eyebrow-dark">LIVE PROJECTOR WORKBENCH (TANPA EMULATOR)</div>
              <h1 style="font-family:var(--serif);font-size:30px;margin:4px 0 4px">Demonstrasi Aplikasi Android di Layar PC</h1>
              <p style="margin:0;color:var(--muted);font-size:14px">
                Seluruh interaksi di dalam bingkai ponsel terhubung langsung ke REST API produksi, basis data SQLite WAL, dan Midtrans Sandbox Core API v2.
              </p>
            </div>
            <div class="vr-demo-toolbar">
              <button type="button" class="vr-btn ${!isSplit ? 'vr-btn-primary' : 'vr-btn-outline'} vr-btn-sm" id="btn-demo-single">
                ${ic('phone', !isSplit ? 'white' : 'dark', 'ic-sm')} Mode HP + Panel Skenario
              </button>
              <button type="button" class="vr-btn ${isSplit ? 'vr-btn-primary' : 'vr-btn-outline'} vr-btn-sm" id="btn-demo-split">
                ${ic('sliders', isSplit ? 'white' : 'dark', 'ic-sm')} Mode Split: HP + Web Admin
              </button>
              <button type="button" class="vr-btn vr-btn-outline vr-btn-sm" id="btn-demo-fullscreen">
                Layar Penuh Proyektor
              </button>
            </div>
          </div>

          <div class="vr-demo-stage ${isSplit ? 'split-mode' : ''}">
            ${isSplit ? `${phoneMarkup}${splitWebMarkup}` : `${controlsMarkup}${phoneMarkup}`}
          </div>
        </div>
      </section>
    `;

    function navigatePhone(targetPath) {
      STATE.demoPhonePath = targetPath;
      const frame = document.getElementById('demo-phone-frame');
      if (frame) {
        try {
          if (frame.contentWindow && typeof frame.contentWindow.vrNavigate === 'function') {
            frame.contentWindow.vrNavigate(targetPath);
          } else {
            frame.src = targetPath.includes('?') ? `${targetPath}&client=android` : `${targetPath}?client=android`;
          }
        } catch {
          frame.src = targetPath.includes('?') ? `${targetPath}&client=android` : `${targetPath}?client=android`;
        }
      }
      root.querySelectorAll('[data-phone-nav]').forEach((b) => {
        const navPath = b.getAttribute('data-phone-nav');
        const isTab = b.classList.contains('vr-phone-tab');
        const act = isTab
          ? (navPath === targetPath || (navPath === '/' && (targetPath.startsWith('/v/') || targetPath.startsWith('/villa/'))))
          : (navPath === targetPath);
        b.classList.toggle('active', act);
        if (isTab) {
          const iconName = b.getAttribute('data-tab-icon');
          const img = b.querySelector('img.ic');
          if (iconName && img) img.src = `/assets/icons/${iconName}-${act ? 'forest' : 'muted'}.png`;
        }
      });
    }

    root.querySelectorAll('[data-phone-nav]').forEach((b) => {
      b.onclick = () => navigatePhone(b.getAttribute('data-phone-nav'));
    });

    const btnReloadPhone = document.getElementById('demo-phone-reload');
    if (btnReloadPhone) {
      btnReloadPhone.onclick = () => {
        const frame = document.getElementById('demo-phone-frame');
        if (frame) frame.src = frame.src;
        toast('Layar aplikasi HP dimuat ulang.');
      };
    }

    root.querySelectorAll('[data-web-nav]').forEach((b) => {
      b.onclick = () => {
        const target = b.getAttribute('data-web-nav');
        STATE.demoWebPath = target;
        const wf = document.getElementById('demo-web-frame');
        if (wf) {
          try {
            if (wf.contentWindow && typeof wf.contentWindow.vrNavigate === 'function') {
              wf.contentWindow.vrNavigate(target);
            } else {
              wf.src = target.includes('?') ? `${target}&embed=web` : `${target}?embed=web`;
            }
          } catch {
            wf.src = target.includes('?') ? `${target}&embed=web` : `${target}?embed=web`;
          }
        }
        const urlEl = document.getElementById('demo-web-url');
        if (urlEl) urlEl.textContent = `villa.dragonsoof.xyz${target}`;
        root.querySelectorAll('[data-web-nav]').forEach((x) => x.classList.toggle('active', x.getAttribute('data-web-nav') === target));
      };
    });

    const btnReloadWeb = document.getElementById('demo-web-reload');
    if (btnReloadWeb) {
      btnReloadWeb.onclick = () => {
        const wf = document.getElementById('demo-web-frame');
        if (wf) wf.src = wf.src;
        toast('Panel Web disegarkan dari database live.');
      };
    }

    document.getElementById('btn-demo-single').onclick = () => { STATE.demoMode = 'phone'; renderPhoneDemo(); };
    document.getElementById('btn-demo-split').onclick = () => { STATE.demoMode = 'split'; renderPhoneDemo(); };
    document.getElementById('btn-demo-fullscreen').onclick = () => {
      const stage = document.getElementById('demo-stage-root');
      if (!document.fullscreenElement) {
        if (stage && stage.requestFullscreen) stage.requestFullscreen().catch(() => {});
      } else if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    };

    root.querySelectorAll('[data-copy]').forEach((b) => {
      b.onclick = () => {
        const val = b.getAttribute('data-copy');
        if (navigator.clipboard) navigator.clipboard.writeText(val).catch(() => {});
        toast(`Tersalin: ${val}`);
      };
    });
  }

  // ---------------------------------------------------------------------------
  // ROUTER & BOOTSTRAP
  // ---------------------------------------------------------------------------
  async function route() {
    const p = window.location.pathname;
    try {
      renderNav();
      if (p === '/' || p === '') return await renderMarketplace();
      if (p === '/demo' || p === '/android') return renderPhoneDemo();
      if (p.startsWith('/v/')) return await renderPartnerStorefront(decodeURIComponent(p.slice(3)));
      if (p.startsWith('/villa/')) return await renderVillaDetail(decodeURIComponent(p.slice(7)));
      if (p === '/instay') return await renderInStay();
      if (p === '/login') return renderLogin();
      if (p === '/account') return await renderGuestAccount();
      if (p === '/partner-join') return await renderPartnerJoin();
      if (p === '/admin') return await renderPartnerAdmin();
      if (p === '/staff') return await renderStaffPortal();
      if (p === '/superadmin') return await renderSuperAdmin();
      return await renderMarketplace();
    } catch (err) {
      document.getElementById('app-root').innerHTML = `
        <section class="vr-sec"><div class="vr-wrap"><div class="vr-panel">
          <h2 style="font-family:var(--serif);margin:0 0 8px">Terjadi Kendala Memuat Halaman</h2>
          <p style="color:var(--muted)">${esc(err.message)}</p>
          <button type="button" class="vr-btn vr-btn-primary" data-nav="/">Kembali ke Beranda</button>
        </div></div></section>
      `;
    }
  }

  async function boot() {
    try {
      const [h, me] = await Promise.all([api('GET', '/api/health'), api('GET', '/api/auth/me')]);
      STATE.health = h;
      STATE.user = me.authenticated ? me.user : null;
      STATE.partner = me.partner || null;
    } catch {}
    await route();
  }

  boot();
})();
