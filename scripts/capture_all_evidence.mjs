/**
 * Zero-dependency Chrome DevTools Protocol (CDP) Live Evidence Capturer & DOM Anti-AI Auditor.
 * Launches real Google Chrome headless against https://villa.dragonsoof.xyz,
 * navigates through ALL 4 roles (Guest, Partner Admin, Staff Check-in, Super Admin) + Android APK mobile view,
 * verifies ZERO <svg>, ZERO emoji, ZERO broken images, ZERO horizontal overflow, ZERO console errors,
 * and saves 14 high-resolution PNG captures into C:\villa-revolution\captures\web\ and captures\apk\.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'https://villa.dragonsoof.xyz';
const CAP_WEB = 'C:\\villa-revolution\\captures\\web';
const CAP_APK = 'C:\\villa-revolution\\captures\\apk';
const AUDIT_OUT = 'C:\\villa-revolution\\docs\\live_dom_audit.json';
fs.mkdirSync(CAP_WEB, { recursive: true });
fs.mkdirSync(CAP_APK, { recursive: true });

const PORT = 9229;
const USER_DATA = path.join(process.env.TEMP || 'C:\\Temp', `vr-chrome-${Date.now()}`);

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.consoleErrors = [];
    this.ready = new Promise((res, rej) => {
      this.ws.onopen = res;
      this.ws.onerror = rej;
    });
    this.ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { res, rej } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message));
        else res(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        this.consoleErrors.push(msg.params?.exceptionDetails?.text || 'Runtime exception');
      }
    };
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((res, rej) => {
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async evalJs(expr) {
    const r = await this.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text || 'JS eval error');
    return r.result?.value;
  }
  close() { this.ws.close(); }
}

async function run() {
  const proc = spawn(CHROME, [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--hide-scrollbars',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${USER_DATA}`,
    'about:blank',
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 30; i++) {
    await sleep(300);
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page?.webSocketDebuggerUrl) { wsUrl = page.webSocketDebuggerUrl; break; }
    } catch {}
  }
  if (!wsUrl) { proc.kill(); throw new Error('Chrome CDP gagal terhubung.'); }

  const cdp = new CDP(wsUrl);
  await cdp.ready;
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Network.enable');

  const audits = [];

  async function setViewport(w, h, mobile = false) {
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: w, height: h, deviceScaleFactor: mobile ? 2 : 1, mobile,
    });
  }

  async function gotoUrl(url, waitMs = 1500) {
    await cdp.send('Page.navigate', { url });
    await sleep(waitMs);
    // Trigger all scroll reveals cleanly for crisp captures
    await cdp.evalJs(`document.querySelectorAll('[data-reveal]').forEach(e => e.classList.add('is-revealed'))`);
    await sleep(350);
  }

  async function auditAndSnap(filePath, label, scrollY = 0) {
    await cdp.evalJs(`window.scrollTo(0, ${scrollY})`);
    await sleep(450);
    const metrics = await cdp.evalJs(`(() => {
      const svgs = document.querySelectorAll('svg').length;
      const imgs = Array.from(document.images);
      const broken = imgs.filter(i => !i.complete || i.naturalWidth === 0).map(i => i.src);
      const overflow = document.documentElement.scrollWidth > window.innerWidth + 2;
      const txt = document.body.innerText || '';
      const emojiRe = /[\\u{1F300}-\\u{1FAFF}\\u{2600}-\\u{27BF}]/u;
      const hasEmoji = emojiRe.test(txt);
      return { svgs, imgCount: imgs.length, broken, overflow, hasEmoji, title: document.title, path: location.pathname };
    })()`);
    const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(filePath, Buffer.from(shot.data, 'base64'));
    const ok = metrics.svgs === 0 && metrics.broken.length === 0 && !metrics.overflow && !metrics.hasEmoji;
    audits.push({ label, file: path.basename(filePath), ok, ...metrics });
    console.log(`${ok ? '[OK]' : '[WARN]'} ${label} -> ${path.basename(filePath)} | svg=${metrics.svgs} broken=${metrics.broken.length} overflow=${metrics.overflow} emoji=${metrics.hasEmoji}`);
  }

  async function loginAs(email, pass) {
    await gotoUrl(`${BASE}/login`, 1200);
    await cdp.evalJs(`(async () => {
      document.getElementById('login-email').value = ${JSON.stringify(email)};
      document.getElementById('login-pass').value = ${JSON.stringify(pass)};
      document.getElementById('login-submit-btn').click();
    })()`);
    await sleep(1600);
    await cdp.evalJs(`document.querySelectorAll('[data-reveal]').forEach(e => e.classList.add('is-revealed'))`);
  }

  try {
    // --- DESKTOP 1440x900 CAPTURES ---
    await setViewport(1440, 900, false);

    // 1. Marketplace Hero & Search Workbench
    await gotoUrl(`${BASE}/`, 2000);
    await auditAndSnap(path.join(CAP_WEB, '01_web_marketplace_hero.png'), 'Marketplace Hero & Search Workbench', 0);

    // 2. Marketplace Partner Strip & Multi-Villa Catalog
    await auditAndSnap(path.join(CAP_WEB, '02_web_marketplace_catalog.png'), 'Marketplace Multi-Partner Catalog', 920);

    // 3. White-Label Partner Storefront (/v/teduh-ubud)
    await gotoUrl(`${BASE}/v/teduh-ubud`, 1500);
    await auditAndSnap(path.join(CAP_WEB, '03_web_whitelabel_teduh.png'), 'White-Label Storefront (Teduh Villa Ubud)', 0);

    // 4. Villa Detail + Live Booking Calendar + Midtrans Sandbox Checkout Modal
    await gotoUrl(`${BASE}/villa/lembayung-hill-deluxe`, 1600);
    await auditAndSnap(path.join(CAP_WEB, '04_web_villa_detail_calendar.png'), 'Villa Detail & Live Availability Calendar', 180);
    await cdp.evalJs(`(() => {
      document.querySelector('[data-iso="2026-12-27"]')?.click();
      document.querySelector('[data-iso="2026-12-29"]')?.click();
      document.getElementById('bk-name').value = 'Rina Kusuma';
      document.getElementById('bk-email').value = 'rina.tamu@villarevolution.id';
      document.getElementById('bk-phone').value = '0812-8899-1024';
      document.getElementById('bk-submit-btn')?.click();
    })()`);
    await sleep(1600);
    await auditAndSnap(path.join(CAP_WEB, '04b_web_midtrans_checkout.png'), 'Midtrans Sandbox Checkout Modal (PNG QR & 15m Timer)', 0);
    // Cleanly expire the temporary demo booking so DB dates stay clean
    await cdp.evalJs(`document.getElementById('btn-sim-expire')?.click()`);
    await sleep(700);

    // 5. Partner Onboarding & Template Pricing (/partner-join)
    await gotoUrl(`${BASE}/partner-join`, 1500);
    await auditAndSnap(path.join(CAP_WEB, '05_web_partner_join_plans.png'), 'B2B Template Pricing & Free Promo Onboarding', 0);

    // 6. Login as Guest -> Account & E-Voucher
    await loginAs('rina.tamu@villarevolution.id', 'Tamu1234!');
    await auditAndSnap(path.join(CAP_WEB, '06_web_guest_account.png'), 'Guest Booking History & Review Portal', 0);
    await cdp.evalJs(`document.querySelector('[data-ev]')?.click()`);
    await sleep(700);
    await auditAndSnap(path.join(CAP_WEB, '07_web_evoucher_qr.png'), 'Official E-Voucher with PNG QR Code', 0);

    // 7. In-Stay Mode Active (LHV7K2)
    await gotoUrl(`${BASE}/instay`, 1300);
    await cdp.evalJs(`document.getElementById('instay-code-inp').value='LHV7K2'; document.getElementById('instay-enter-btn').click();`);
    await sleep(1400);
    await auditAndSnap(path.join(CAP_WEB, '08_web_instay_active.png'), 'Mode Menginap (In-Stay) Active LHV7K2', 0);

    // 8. Partner Admin Dashboard Overview & Live Template Customizer
    await loginAs('admin@lembayunghill.id', 'Admin1234!');
    await auditAndSnap(path.join(CAP_WEB, '09_web_partner_admin_overview.png'), 'Partner Admin Dashboard KPI & Transactions', 0);
    await cdp.evalJs(`document.querySelector('[data-admtab="template"]')?.click()`);
    await sleep(700);
    await auditAndSnap(path.join(CAP_WEB, '10_web_partner_admin_template.png'), 'Partner Admin Live Template Customizer (FR-12)', 0);

    // 9. Staff Check-in Portal (FR-09)
    await loginAs('pengurus@lembayunghill.id', 'Staff1234!');
    await cdp.evalJs(`document.querySelector('[data-pick-code="LMB-26X7-Q4K9"]')?.click()`);
    await sleep(900);
    await auditAndSnap(path.join(CAP_WEB, '11_web_staff_checkin.png'), 'Staff Check-in QR & KTP Verification Portal', 0);

    // 10. Super Admin Dashboard + Financial Model & Payback Period
    await loginAs('superadmin@villarevolution.id', 'Super1234!');
    await auditAndSnap(path.join(CAP_WEB, '12_web_superadmin_partners.png'), 'Super Admin Partners & SaaS Sales Ledger', 0);
    await cdp.evalJs(`document.querySelector('[data-satab="finance"]')?.click()`);
    await sleep(700);
    await auditAndSnap(path.join(CAP_WEB, '13_web_superadmin_finance.png'), 'Super Admin Financial & Payback Period Telemetry', 0);

    // --- MOBILE ANDROID APK VIEW (390x844, ?client=android) ---
    await setViewport(390, 844, true);
    await gotoUrl(`${BASE}/?client=android`, 1700);
    await auditAndSnap(path.join(CAP_APK, 'apk_raw_explore.png'), 'Android Mobile Marketplace (?client=android)', 0);

    await gotoUrl(`${BASE}/instay?client=android`, 1300);
    await cdp.evalJs(`document.getElementById('instay-code-inp').value='LHV7K2'; document.getElementById('instay-enter-btn').click();`);
    await sleep(1300);
    await auditAndSnap(path.join(CAP_APK, 'apk_raw_instay.png'), 'Android Mobile In-Stay Mode (?client=android)', 0);

    await gotoUrl(`${BASE}/villa/teduh-sawah-pool-villa?client=android`, 1500);
    await auditAndSnap(path.join(CAP_APK, 'apk_raw_detail.png'), 'Android Mobile Villa Detail & Calendar', 0);

    const summary = {
      captured_at: new Date().toISOString(),
      base_url: BASE,
      total_pages: audits.length,
      all_passed: audits.every((a) => a.ok) && cdp.consoleErrors.length === 0,
      console_errors: cdp.consoleErrors,
      pages: audits,
    };
    fs.writeFileSync(AUDIT_OUT, JSON.stringify(summary, null, 2));
    console.log(`\nLIVE DOM AUDIT: ${audits.filter((a) => a.ok).length}/${audits.length} CLEAN | Console errors: ${cdp.consoleErrors.length}`);
  } finally {
    cdp.close();
    proc.kill();
    await sleep(300);
    fs.rmSync(USER_DATA, { recursive: true, force: true });
  }
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
