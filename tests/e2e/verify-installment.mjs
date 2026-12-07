import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');

async function loadPlaywright() {
  try {
    return await import('playwright');
  } catch {
    const localAppData = process.env.LOCALAPPDATA || '';
    const npxRoot = path.join(localAppData, 'npm-cache', '_npx');
    if (fs.existsSync(npxRoot)) {
      for (const entry of fs.readdirSync(npxRoot)) {
        const candidate = path.join(npxRoot, entry, 'node_modules', 'playwright', 'index.mjs');
        if (fs.existsSync(candidate)) {
          return await import(pathToFileURL(candidate).href);
        }
      }
    }
    throw new Error('Playwright package could not be resolved locally.');
  }
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

async function waitForHttpOk(url, timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timed out waiting for local dev server at ${url}`);
}

function makeMockJwt(user) {
  const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
  const header = b64({ alg: 'HS256', typ: 'JWT' });
  const payload = b64({
    aud: 'authenticated',
    exp: Math.floor(Date.now() / 1000) + 3600,
    sub: user.id,
    email: user.email,
    role: 'authenticated',
  });
  return `${header}.${payload}.mocksignature`;
}

// Minimal 1x1 transparent PNG
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

function createMockDb() {
  return {
    users: [
      {
        id: 'admin-1',
        name: 'Admin Tiến',
        phone: '0900000001',
        email: 'admin@gmail.com',
        password: 'Password123!',
        role: 'admin',
        balance: 50000000,
        rentFund: 0,
        spins: 10,
        is_trusted: true,
        is_cccd_verified: true,
        is_email_verified: true,
        avatar_url: null,
        last_active: new Date().toISOString(),
        is_locked: false,
        cccd_number: null,
        created_at: '2026-01-01T00:00:00Z',
        linked_game_id: null,
        shoes_pity: 0,
      },
      {
        id: 'buyer-1',
        name: 'Khách Trả Góp',
        phone: '0912345678',
        email: 'buyer@gmail.com',
        password: 'Password123!',
        role: 'user',
        balance: 2000000,
        rentFund: 0,
        spins: 0,
        is_trusted: false,
        is_cccd_verified: false,
        is_email_verified: true,
        avatar_url: null,
        last_active: new Date().toISOString(),
        is_locked: false,
        cccd_number: null,
        created_at: '2026-01-02T00:00:00Z',
        linked_game_id: null,
        shoes_pity: 0,
      },
    ],
    accounts: [
      {
        id: 'acc-uuid-101',
        code: 'ACC101',
        stock: 1,
        tier: 'ULVIP',
        game: JSON.stringify({
          name: 'Liên Quân Mobile',
          avatar: '/game-icons/lien-quan-mobile.jpg',
          isFeatured: true,
          allowQuantity: false,
          maxQuantityPerOrder: 0,
          installment: {
            enabled: true,
            downPaymentType: 'vnd',
            downPaymentValue: 5000000,
            maxMonths: 5,
            monthlyInterestRate: 5,
          },
        }),
        title: 'Nick Liên Quân Full Skin (Trả góp VNĐ)',
        tags: ['Rank Chiến Tướng', 'Trắng TT', '150 Skin'],
        price: 10000000,
        oldPrice: 12000000,
        rentPricePerHour: 15000,
        oldRentPrice: null,
        rentDiscountPercent: 0,
        rentOptions: [],
        rentedUntil: null,
        rentStartedAt: null,
        currentRenterId: null,
        coverImage: '/game-icons/lien-quan-mobile.jpg',
        detailImages: [],
        description: 'Tài khoản chuẩn công thức R2 VNĐ.',
        is_sold: false,
        accUsername: 'lq_101',
        accPassword: 'secret',
        accEmail: 'lq101@gmail.com',
        accPhone: '0900000101',
      },
      {
        id: 'acc-uuid-102',
        code: 'ACC102',
        stock: 1,
        tier: 'SVIP',
        game: JSON.stringify({
          name: 'Liên Quân Mobile',
          avatar: '/game-icons/lien-quan-mobile.jpg',
          isFeatured: false,
          allowQuantity: false,
          maxQuantityPerOrder: 0,
          installment: {
            enabled: true,
            downPaymentType: 'percent',
            downPaymentValue: 50,
            maxMonths: 5,
            monthlyInterestRate: 0,
          },
        }),
        title: 'Nick Liên Quân 0% Lãi Suất (Trả góp %)',
        tags: ['0% Lãi', 'Full Tướng'],
        price: 10000000,
        oldPrice: null,
        rentPricePerHour: 0,
        oldRentPrice: null,
        rentDiscountPercent: 0,
        rentOptions: [],
        rentedUntil: null,
        rentStartedAt: null,
        currentRenterId: null,
        coverImage: '/game-icons/lien-quan-mobile.jpg',
        detailImages: [],
        description: 'Tài khoản trả trước 50%, 0% lãi suất.',
        is_sold: false,
        accUsername: 'lq_102',
        accPassword: 'secret',
        accEmail: 'lq102@gmail.com',
        accPhone: '0900000102',
      },
      {
        id: 'acc-uuid-103',
        code: 'ACC103',
        stock: 1,
        tier: 'VIP',
        game: JSON.stringify({
          name: 'Free Fire',
          avatar: '/game-icons/free-fire.jpg',
          isFeatured: false,
          allowQuantity: false,
          maxQuantityPerOrder: 0,
        }),
        title: 'Nick Free Fire Không Trả Góp',
        tags: ['Bán đứt'],
        price: 5000000,
        oldPrice: null,
        rentPricePerHour: 0,
        oldRentPrice: null,
        rentDiscountPercent: 0,
        rentOptions: [],
        rentedUntil: null,
        rentStartedAt: null,
        currentRenterId: null,
        coverImage: '/game-icons/free-fire.jpg',
        detailImages: [],
        description: 'Nick tắt trả góp để kiểm chứng storefront không hiển thị.',
        is_sold: false,
        accUsername: 'ff_103',
        accPassword: 'secret',
        accEmail: 'ff103@gmail.com',
        accPhone: '0900000103',
      },
    ],
    rent_requests: [],
    site_config: [
      {
        id: 'deposit_bonus',
        value: { minAmount: 100000, bonusSpins: 1 },
      },
      {
        id: 'wheel_config',
        value: { status: 'closed' },
      },
      {
        id: 'wizard_event_config',
        value: { status: 'closed' },
      },
      {
        id: 'wizard_card_items',
        value: [],
      },
      {
        id: 'mtc_game_config',
        value: { status: 'hidden', webPlayStatus: 'hidden' },
      },
    ],
    boosting: [],
    wheel_items: [],
    vouchers: [],
    comments: [],
    transactions: [],
    deposit_requests: [],
    boosting_requests: [],
    messages: [],
    site_stats: [{ id: 1, views: 100 }],
    game_orders: [],
  };
}

function parseValueToken(raw) {
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  if (raw === 'null') return null;
  if (raw.startsWith('"') && raw.endsWith('"')) return raw.slice(1, -1);
  return raw;
}

function matchesFilter(row, col, expr) {
  const val = row?.[col];
  if (expr.startsWith('eq.')) {
    const target = parseValueToken(expr.slice(3));
    return String(val ?? '') === String(target ?? '');
  }
  if (expr.startsWith('neq.')) {
    const target = parseValueToken(expr.slice(4));
    return String(val ?? '') !== String(target ?? '');
  }
  if (expr.startsWith('ilike.')) {
    const pattern = parseValueToken(expr.slice(6)).toLowerCase().replace(/%/g, '');
    return String(val ?? '').toLowerCase() === pattern || String(val ?? '').toLowerCase().includes(pattern);
  }
  if (expr.startsWith('in.(') && expr.endsWith(')')) {
    const items = expr
      .slice(4, -1)
      .split(',')
      .map((s) => parseValueToken(s.trim()));
    return items.some((item) => String(item) === String(val));
  }
  return true;
}

function applyPostgrestQuery(rows, searchParams) {
  let result = [...rows];
  for (const [key, value] of searchParams.entries()) {
    if (key === 'select' || key === 'order' || key === 'limit' || key === 'offset' || key === 'on_conflict') {
      continue;
    }
    if (key === 'or') {
      const inner = value.replace(/^\(/, '').replace(/\)$/, '');
      const parts = inner.split(',');
      result = result.filter((row) =>
        parts.some((part) => {
          const dotIdx = part.indexOf('.');
          if (dotIdx === -1) return false;
          const col = part.slice(0, dotIdx);
          const expr = part.slice(dotIdx + 1);
          if (col.includes('->>')) return false;
          return matchesFilter(row, col, expr);
        })
      );
      continue;
    }
    result = result.filter((row) => matchesFilter(row, key, value));
  }

  const orderParam = searchParams.get('order');
  if (orderParam) {
    const [col, dir] = orderParam.split('.');
    const desc = dir === 'desc';
    result.sort((a, b) => {
      const av = a?.[col] ?? '';
      const bv = b?.[col] ?? '';
      if (av === bv) return 0;
      if (av > bv) return desc ? -1 : 1;
      return desc ? 1 : -1;
    });
  }

  const limitParam = searchParams.get('limit');
  if (limitParam) {
    const n = Number(limitParam);
    if (Number.isFinite(n) && n >= 0) {
      result = result.slice(0, n);
    }
  }
  return result;
}

async function attachMockNetwork(context, db, telemetry) {
  let currentAuthUser = null;

  await context.routeWebSocket(/supabase\.co/, (ws) => {
    telemetry.wsMocked += 1;
    ws.onMessage((msg) => {
      try {
        const parsed = JSON.parse(String(msg));
        if (parsed?.event === 'phx_join' || parsed?.event === 'heartbeat') {
          ws.send(
            JSON.stringify({
              topic: parsed.topic,
              event: 'phx_reply',
              payload: { status: 'ok', response: {} },
              ref: parsed.ref ?? null,
            })
          );
        }
      } catch {
        // ignore
      }
    });
  });

  await context.route('**/*', async (route) => {
    const req = route.request();
    const urlStr = req.url();
    const parsedUrl = new URL(urlStr);
    const hostname = parsedUrl.hostname;

    if (hostname === '127.0.0.1' || hostname === 'localhost' || urlStr.startsWith('data:') || urlStr.startsWith('blob:')) {
      return route.continue();
    }

    // Intercept Supabase Auth, REST, RPC, and Edge Functions completely in-memory
    if (hostname.endsWith('.supabase.co')) {
      telemetry.supabaseIntercepted += 1;
      const pathname = parsedUrl.pathname;
      const method = req.method();
      const headers = req.headers();
      const corsHeaders = {
        'access-control-allow-origin': '*',
        'access-control-allow-headers': '*',
        'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
      };

      if (method === 'OPTIONS') {
        return route.fulfill({ status: 204, headers: corsHeaders, body: '' });
      }

      // Auth endpoints
      if (pathname.startsWith('/auth/v1/')) {
        if (pathname === '/auth/v1/token' && method === 'POST') {
          const body = req.postDataJSON() || {};
          const email = String(body.email || '').trim().toLowerCase();
          const password = String(body.password || '');
          const matched = db.users.find(
            (u) => u.email.toLowerCase() === email && u.password === password
          );
          if (!matched) {
            return route.fulfill({
              status: 400,
              headers: { ...corsHeaders, 'content-type': 'application/json' },
              body: JSON.stringify({ error: 'invalid_grant', error_description: 'Invalid login credentials' }),
            });
          }
          currentAuthUser = matched;
          const accessToken = makeMockJwt(matched);
          return route.fulfill({
            status: 200,
            headers: { ...corsHeaders, 'content-type': 'application/json' },
            body: JSON.stringify({
              access_token: accessToken,
              token_type: 'bearer',
              expires_in: 3600,
              refresh_token: 'mock-refresh-token',
              user: {
                id: matched.id,
                aud: 'authenticated',
                role: 'authenticated',
                email: matched.email,
                user_metadata: { name: matched.name },
              },
            }),
          });
        }

        if (pathname === '/auth/v1/user' && method === 'GET') {
          const authHeader = headers.authorization || '';
          const token = authHeader.replace(/^Bearer\s+/i, '').trim();
          let user = currentAuthUser;
          if (!user && token.includes('.')) {
            try {
              const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
              user = db.users.find((u) => u.id === payload.sub) || null;
            } catch {
              user = null;
            }
          }
          if (!user) {
            return route.fulfill({
              status: 401,
              headers: { ...corsHeaders, 'content-type': 'application/json' },
              body: JSON.stringify({ message: 'Invalid JWT' }),
            });
          }
          return route.fulfill({
            status: 200,
            headers: { ...corsHeaders, 'content-type': 'application/json' },
            body: JSON.stringify({
              id: user.id,
              aud: 'authenticated',
              role: 'authenticated',
              email: user.email,
              user_metadata: { name: user.name },
            }),
          });
        }

        if (pathname === '/auth/v1/logout' && method === 'POST') {
          currentAuthUser = null;
          return route.fulfill({ status: 204, headers: corsHeaders, body: '' });
        }

        return route.fulfill({
          status: 200,
          headers: { ...corsHeaders, 'content-type': 'application/json' },
          body: JSON.stringify({}),
        });
      }

      // Edge functions
      if (pathname.startsWith('/functions/v1/')) {
        return route.fulfill({
          status: 200,
          headers: { ...corsHeaders, 'content-type': 'application/json' },
          body: JSON.stringify({ ok: true }),
        });
      }

      // RPC
      if (pathname.startsWith('/rest/v1/rpc/')) {
        return route.fulfill({
          status: 200,
          headers: { ...corsHeaders, 'content-type': 'application/json' },
          body: JSON.stringify({ success: true }),
        });
      }

      // PostgREST tables
      if (pathname.startsWith('/rest/v1/')) {
        const table = pathname.slice('/rest/v1/'.length);
        if (!Object.prototype.hasOwnProperty.call(db, table)) {
          return route.fulfill({
            status: 404,
            headers: { ...corsHeaders, 'content-type': 'application/json' },
            body: JSON.stringify({ message: `Unknown mocked table: ${table}` }),
          });
        }

        const prefer = String(headers.prefer || '');
        const accept = String(headers.accept || '');
        const wantsSingleObject = accept.includes('application/vnd.pgrst.object+json');
        const wantsReturnRep = prefer.includes('return=representation');

        if (method === 'GET' || method === 'HEAD') {
          const rows = applyPostgrestQuery(db[table], parsedUrl.searchParams);
          if (wantsSingleObject) {
            if (rows.length === 0) {
              return route.fulfill({
                status: 406,
                headers: { ...corsHeaders, 'content-type': 'application/json' },
                body: JSON.stringify({
                  code: 'PGRST116',
                  details: 'The result contains 0 rows',
                  hint: null,
                  message: 'JSON object requested, multiple (or no) rows returned',
                }),
              });
            }
            return route.fulfill({
              status: 200,
              headers: { ...corsHeaders, 'content-type': 'application/json' },
              body: method === 'HEAD' ? '' : JSON.stringify(rows[0]),
            });
          }
          return route.fulfill({
            status: 200,
            headers: { ...corsHeaders, 'content-type': 'application/json' },
            body: method === 'HEAD' ? '' : JSON.stringify(rows),
          });
        }

        if (method === 'POST') {
          const rawBody = req.postDataJSON();
          const items = Array.isArray(rawBody) ? rawBody : [rawBody];
          const isUpsert = prefer.includes('resolution=merge-duplicates');
          const inserted = [];
          for (const item of items) {
            const row = {
              created_at: item.created_at || new Date().toISOString(),
              ...item,
            };
            if (isUpsert && row.id !== undefined) {
              const idx = db[table].findIndex((r) => String(r.id) === String(row.id));
              if (idx !== -1) {
                db[table][idx] = { ...db[table][idx], ...row };
                inserted.push(db[table][idx]);
                continue;
              }
            }
            db[table].unshift(row);
            inserted.push(row);
          }

          if (wantsReturnRep) {
            return route.fulfill({
              status: 201,
              headers: { ...corsHeaders, 'content-type': 'application/json' },
              body: JSON.stringify(wantsSingleObject ? inserted[0] : inserted),
            });
          }
          return route.fulfill({ status: 201, headers: corsHeaders, body: '' });
        }

        if (method === 'PATCH') {
          const patchData = req.postDataJSON() || {};
          const matchedRows = applyPostgrestQuery(db[table], parsedUrl.searchParams);
          const matchedIds = new Set(matchedRows.map((r) => r.id));
          const updated = [];
          db[table] = db[table].map((row) => {
            if (matchedIds.has(row.id)) {
              const next = { ...row, ...patchData };
              updated.push(next);
              return next;
            }
            return row;
          });
          if (wantsReturnRep) {
            return route.fulfill({
              status: 200,
              headers: { ...corsHeaders, 'content-type': 'application/json' },
              body: JSON.stringify(wantsSingleObject ? updated[0] : updated),
            });
          }
          return route.fulfill({ status: 204, headers: corsHeaders, body: '' });
        }

        if (method === 'DELETE') {
          const matchedRows = applyPostgrestQuery(db[table], parsedUrl.searchParams);
          const matchedIds = new Set(matchedRows.map((r) => r.id));
          db[table] = db[table].filter((row) => !matchedIds.has(row.id));
          if (wantsReturnRep) {
            return route.fulfill({
              status: 200,
              headers: { ...corsHeaders, 'content-type': 'application/json' },
              body: JSON.stringify(matchedRows),
            });
          }
          return route.fulfill({ status: 204, headers: corsHeaders, body: '' });
        }
      }
    }

    // Mock EmailJS
    if (hostname === 'api.emailjs.com') {
      telemetry.emailjsMocked += 1;
      return route.fulfill({ status: 200, headers: { 'content-type': 'text/plain' }, body: 'OK' });
    }

    // Mock harmless static font/image/audio requests locally so 0 bytes hit external networks
    if (
      hostname === 'fonts.googleapis.com' ||
      hostname === 'fonts.gstatic.com'
    ) {
      telemetry.staticMocked += 1;
      return route.fulfill({ status: 200, headers: { 'content-type': 'text/css' }, body: '' });
    }

    if (
      hostname === 'images.unsplash.com' ||
      hostname === 'ui-avatars.com' ||
      hostname === 'i.ibb.co' ||
      hostname === 'cdn.shoptiengaming.com' ||
      hostname === 'game.shoptiengaming.com'
    ) {
      telemetry.staticMocked += 1;
      return route.fulfill({ status: 200, headers: { 'content-type': 'image/png' }, body: TINY_PNG });
    }

    if (hostname === 'assets.mixkit.co') {
      telemetry.staticMocked += 1;
      return route.fulfill({ status: 200, headers: { 'content-type': 'audio/mpeg' }, body: Buffer.alloc(0) });
    }

    // Any other external request is an unexpected leak
    telemetry.externalLeaks.push(`${method} ${urlStr}`);
    return route.abort();
  });
}

async function loginThroughUi(page, contact, password) {
  await page.getByRole('button', { name: 'Đăng nhập' }).first().click();
  await page.locator('#login-contact').fill(contact);
  await page.locator('#login-password').fill(password);
  await page.locator('form button[type="submit"]', { hasText: 'Đăng nhập' }).click();
}

async function assertNoHorizontalOverflow(page, label) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  assert.ok(
    scrollWidth <= innerWidth,
    `Horizontal overflow detected at [${label}]: scrollWidth=${scrollWidth} > innerWidth=${innerWidth}`
  );
}

async function assertThemeComputedParity(page, expectDark, selector = 'body') {
  const info = await page.evaluate(
    ({ sel }) => {
      const isDark = document.documentElement.classList.contains('dark');
      const el = document.querySelector(sel) || document.body;
      const cs = window.getComputedStyle(el);
      return {
        isDark,
        bg: cs.backgroundColor,
        color: cs.color,
      };
    },
    { sel: selector }
  );
  assert.equal(info.isDark, expectDark, `Expected html.dark=${expectDark}, got ${info.isDark}`);
  assert.notEqual(info.bg, info.color, `Background and text color should contrast (${info.bg} vs ${info.color})`);
}

async function main() {
  const { chromium } = await loadPlaywright();
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const viteBin = path.join(ROOT_DIR, 'node_modules', 'vite', 'bin', 'vite.js');

  const serverProc = spawn(
    process.execPath,
    [viteBin, '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
    { cwd: ROOT_DIR, stdio: 'pipe' }
  );

  let serverLogs = '';
  serverProc.stdout.on('data', (d) => {
    serverLogs += d.toString();
  });
  serverProc.stderr.on('data', (d) => {
    serverLogs += d.toString();
  });

  let browser;
  try {
    await waitForHttpOk(baseUrl);

    try {
      browser = await chromium.launch({ headless: true });
    } catch {
      browser = await chromium.launch({ channel: 'chrome', headless: true });
    }

    const db = createMockDb();
    const telemetry = {
      supabaseIntercepted: 0,
      wsMocked: 0,
      emailjsMocked: 0,
      staticMocked: 0,
      externalLeaks: [],
      consoleErrors: [],
      pageErrors: [],
    };

    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await attachMockNetwork(context, db, telemetry);

    const page = await context.newPage();
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        telemetry.consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      telemetry.pageErrors.push(err.message);
    });

    // 1. Load storefront (Default Dark Mode, Desktop 1440x900)
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.getByTestId('card-installment-ACC101').waitFor({ state: 'visible' });
    await assertThemeComputedParity(page, true);
    await assertNoHorizontalOverflow(page, 'Storefront Dark Desktop');

    // Verify disabled nick ACC103 has NO installment card summary
    assert.equal(await page.getByTestId('card-installment-ACC103').count(), 0);

    // 2. Admin Flow: Login -> Kho Nick -> Create & validate & edit reload
    await loginThroughUi(page, 'admin@gmail.com', 'Password123!');
    await page.getByRole('button', { name: 'Admin' }).first().click();
    await page.getByRole('button', { name: 'Kho Nick' }).click();

    await page.getByRole('button', { name: /Đăng bán Nick mới/i }).click();
    await page.locator('#acc-game').selectOption('Liên Quân Mobile');
    await page.locator('#acc-code').fill('INS201');
    await page.locator('#acc-stock').fill('1');
    await page.locator('#acc-title').fill('Nick Test Trả Góp E2E');
    await page.locator('#acc-tags').fill('VIP, Trắng TT');
    await page.locator('#acc-base-price').fill('10000000');
    await page.locator('#acc-username').fill('user_ins201');
    await page.locator('#acc-password').fill('pass_ins201');
    await page.locator('#acc-desc').fill('Mô tả nick kiểm thử trả góp');

    await page.locator('#acc-installment-enabled').check();

    // 2a. Invalid config guard: VNĐ down payment >= price must reject and NOT save
    await page.getByTestId('installment-unit-vnd').click();
    await page.locator('#acc-installment-down').fill('10000000');
    await page.locator('#acc-installment-max-months').fill('5');
    await page.locator('#acc-installment-rate').fill('5');
    await page.getByRole('alert').waitFor({ state: 'visible' });
    const countBeforeInvalidSave = db.accounts.length;
    await page.getByRole('button', { name: /Hoàn tất lưu/i }).click();
    await page.getByText('Số tiền trả trước phải nhỏ hơn giá bán nick.').first().waitFor({ state: 'visible' });
    assert.equal(db.accounts.length, countBeforeInvalidSave, 'Invalid installment config must abort save');

    // 2b. Switch to % config (50%, 5 months, 5%/month) and save
    await page.getByTestId('installment-unit-percent').click();
    await page.locator('#acc-installment-down').fill('50');
    await page.getByText('Trả trước: 5.000.000đ · Còn lại: 5.000.000đ').waitFor({ state: 'visible' });
    await page.getByText('Ví dụ góp 5 tháng: 1.250.000đ/tháng').waitFor({ state: 'visible' });
    await page.getByRole('button', { name: /Hoàn tất lưu/i }).click();
    await page.getByLabel('Chỉnh sửa INS201').waitFor({ state: 'visible' });

    // 2c. Reopen Edit modal for INS201 & verify saved values reloaded
    await page.getByLabel('Chỉnh sửa INS201').click();
    assert.equal(await page.locator('#acc-installment-enabled').isChecked(), true);
    assert.equal(await page.locator('#acc-installment-down').inputValue(), '50');
    assert.equal(await page.locator('#acc-installment-max-months').inputValue(), '5');
    assert.equal(await page.locator('#acc-installment-rate').inputValue(), '5');

    // 2d. Update INS201 to VNĐ 5,000,000 and verify reload
    await page.getByTestId('installment-unit-vnd').click();
    await page.locator('#acc-installment-down').fill('5000000');
    await page.getByRole('button', { name: /Hoàn tất lưu/i }).click();
    await page.getByText('Đã lưu chỉnh sửa Nick!').first().waitFor({ state: 'visible' });

    await page.getByLabel('Chỉnh sửa INS201').click();
    assert.equal(await page.locator('#acc-installment-down').inputValue(), '5000000');
    await page.locator('h3:has-text("Chỉnh sửa Nick")').locator('..').getByLabel('Đóng').click();

    await assertNoHorizontalOverflow(page, 'Admin Kho Nick Desktop');

    // Admin logout
    await page.getByRole('button', { name: /Admin Tiến/i }).click();
    await page.getByRole('button', { name: 'Đăng xuất' }).click();
    await page.getByRole('button', { name: 'Đồng ý' }).click();
    await page.getByRole('button', { name: 'Đăng nhập' }).first().waitFor({ state: 'visible' });

    // 3. Storefront checks (enabled vs disabled nicks, R2 formula, 0% interest, Light & Dark)
    await page.getByTestId('card-installment-INS201').waitFor({ state: 'visible' });
    assert.equal(await page.getByTestId('card-installment-ACC103').count(), 0);

    // 3a. Open disabled nick ACC103 -> verify NO #installment-panel
    await page.getByText('Nick Free Fire Không Trả Góp').first().click();
    await page.getByRole('heading', { name: 'Nick Free Fire Không Trả Góp', level: 2 }).waitFor({ state: 'visible' });
    assert.equal(await page.locator('#installment-panel').count(), 0);
    await page.getByRole('heading', { name: 'Nick Free Fire Không Trả Góp', level: 2 }).locator('..').locator('..').getByRole('button', { name: 'Đóng' }).click();
    await page.getByRole('heading', { name: 'Nick Free Fire Không Trả Góp', level: 2 }).waitFor({ state: 'hidden' });

    // 3b. Open ACC101 -> verify R2 reference case (M=1..5) in Light Mode
    await page.getByText('Nick Liên Quân Full Skin (Trả góp VNĐ)').first().click();
    await page.locator('#installment-panel').waitFor({ state: 'visible' });
    assert.equal((await page.getByTestId('installment-monthly-payment').textContent()).trim(), '1.250.000đ/tháng');
    assert.equal((await page.getByTestId('installment-total-payable').textContent()).trim(), '11.250.000đ');

    await page.getByTestId('installment-month-pill-1').click();
    assert.equal((await page.getByTestId('installment-monthly-payment').textContent()).trim(), '5.250.000đ/tháng');
    assert.equal((await page.getByTestId('installment-total-payable').textContent()).trim(), '10.250.000đ');

    await page.locator('#installment-months-select').selectOption('5');
    assert.equal((await page.getByTestId('installment-monthly-payment').textContent()).trim(), '1.250.000đ/tháng');
    await assertNoHorizontalOverflow(page, 'Detail Modal Light Desktop');
    await page.getByRole('heading', { name: 'Nick Liên Quân Full Skin (Trả góp VNĐ)', level: 2 }).locator('..').locator('..').getByRole('button', { name: 'Đóng' }).click();
    await page.getByRole('heading', { name: 'Nick Liên Quân Full Skin (Trả góp VNĐ)', level: 2 }).waitFor({ state: 'hidden' });

    // 3c. Open ACC102 -> verify 0% interest & % down payment exact principal split
    await page.getByText('Nick Liên Quân 0% Lãi Suất (Trả góp %)').first().click();
    await page.locator('#installment-panel').waitFor({ state: 'visible' });
    await page.locator('#installment-panel').getByText('0% lãi suất').waitFor({ state: 'visible' });
    assert.equal((await page.getByTestId('installment-monthly-payment').textContent()).trim(), '1.000.000đ/tháng');
    assert.equal((await page.getByTestId('installment-total-payable').textContent()).trim(), '10.000.000đ');
    await page.getByTestId('installment-month-pill-2').click();
    assert.equal((await page.getByTestId('installment-monthly-payment').textContent()).trim(), '2.500.000đ/tháng');
    assert.equal((await page.getByTestId('installment-total-payable').textContent()).trim(), '10.000.000đ');
    await page.getByRole('heading', { name: 'Nick Liên Quân 0% Lãi Suất (Trả góp %)', level: 2 }).locator('..').locator('..').getByRole('button', { name: 'Đóng' }).click();
    await page.getByRole('heading', { name: 'Nick Liên Quân 0% Lãi Suất (Trả góp %)', level: 2 }).waitFor({ state: 'hidden' });

    // 4. Toggle Light Mode on Desktop & verify parity, then switch back to Dark Mode
    await page.getByTestId('theme-toggle').first().click();
    await assertThemeComputedParity(page, false);
    await assertNoHorizontalOverflow(page, 'Storefront Light Desktop');
    await page.getByTestId('theme-toggle').first().click();
    await assertThemeComputedParity(page, true);
    await assertNoHorizontalOverflow(page, 'Storefront Dark Desktop');

    // 5. Buyer Login & Installment Order Submission (in Dark Mode)
    await loginThroughUi(page, 'buyer@gmail.com', 'Password123!');
    await page.getByText('Nick Liên Quân Full Skin (Trả góp VNĐ)').first().click();
    await page.locator('#installment-panel').waitFor({ state: 'visible' });
    await assertThemeComputedParity(page, true, '#installment-panel');
    await page.getByTestId('open-installment-order-btn').click();

    await page.getByRole('heading', { name: 'Xác nhận đăng ký trả góp' }).waitFor({ state: 'visible' });
    await page.locator('#installment-phone').fill('0912345678');
    await page.locator('#installment-contact').fill('https://fb.com/buyer.test');
    await page.locator('#installment-note').fill('Góp 5 tháng theo lịch');
    await page.locator('input[name="confirmInstallment"]').check();
    await assertNoHorizontalOverflow(page, 'Order Confirmation Modal Dark Desktop');

    await page.getByTestId('submit-installment-order-btn').click();
    await page.getByText('Đã gửi yêu cầu mua trả góp thành công!').first().waitFor({ state: 'visible' });

    // Verify redirected to Lich su -> Tra Gop with exact details
    await page.getByRole('heading', { name: 'Lịch sử giao dịch' }).waitFor({ state: 'visible' });
    await page.getByText('#ACC101').first().waitFor({ state: 'visible' });
    await page.getByText('1.250.000đ/tháng').first().waitFor({ state: 'visible' });
    await page.getByText('Chờ xử lý').first().waitFor({ state: 'visible' });
    await assertNoHorizontalOverflow(page, 'History Installment Dark Desktop');

    // 6. Mobile Viewport (390x844) checks in Dark & Light modes
    await page.setViewportSize({ width: 390, height: 844 });
    await assertNoHorizontalOverflow(page, 'History Installment Dark Mobile');

    // Go to dashboard on mobile & open detail modal
    await page.getByRole('button', { name: 'Trang chủ' }).last().click();
    await page.getByTestId('card-installment-ACC101').waitFor({ state: 'visible' });
    await assertNoHorizontalOverflow(page, 'Storefront Dark Mobile');

    await page.getByText('Nick Liên Quân Full Skin (Trả góp VNĐ)').first().click();
    await page.locator('#installment-panel').waitFor({ state: 'visible' });
    await assertNoHorizontalOverflow(page, 'Detail Modal Dark Mobile');
    await page.getByRole('button', { name: 'Quay lại' }).click();

    // Switch back to Light Mode on Mobile via mobile drawer menu
    await page.getByRole('button', { name: 'Mở menu' }).click();
    await page.getByRole('button', { name: /Giao diện sáng/i }).last().click();
    await assertThemeComputedParity(page, false);
    await page.getByRole('button', { name: 'Đóng menu' }).click();
    await assertNoHorizontalOverflow(page, 'Storefront Light Mobile');

    // Back to Desktop viewport for logout & Admin order approval sync check
    await page.setViewportSize({ width: 1440, height: 900 });

    // Buyer logout clears shop_rent_db
    await page.getByRole('button', { name: /Khách Trả Góp/i }).click();
    await page.getByRole('button', { name: 'Đăng xuất' }).click();
    await page.getByRole('button', { name: 'Đồng ý' }).click();
    await page.getByRole('button', { name: 'Đăng nhập' }).first().waitFor({ state: 'visible' });
    const rentCacheAfterLogout = await page.evaluate(() => localStorage.getItem('shop_rent_db'));
    assert.equal(rentCacheAfterLogout, null, 'shop_rent_db must be cleared on logout');

    // 7. Admin verifies order in Trả Góp tab, updates status, and verifies reload persistence
    await loginThroughUi(page, 'admin@gmail.com', 'Password123!');
    await page.getByRole('button', { name: 'Admin' }).first().click();
    await page.getByRole('button', { name: /Trả Góp/i }).first().click();
    await page.getByText('https://fb.com/buyer.test').waitFor({ state: 'visible' });
    await page.getByText('1.250.000đ/tháng').waitFor({ state: 'visible' });

    const createdOrderId = db.rent_requests[0].id;
    await page.getByLabel(`Trạng thái đơn trả góp ${createdOrderId}`).selectOption('Đã duyệt');
    await page.getByText(`Đã cập nhật trạng thái đơn #${createdOrderId} thành "Đã duyệt"!`).first().waitFor({ state: 'visible' });

    // Reload page as Admin and verify persisted status
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Admin' }).first().click();
    await page.getByRole('button', { name: /Trả Góp/i }).first().click();
    assert.equal(await page.getByLabel(`Trạng thái đơn trả góp ${createdOrderId}`).inputValue(), 'Đã duyệt');

    // Admin logout -> Buyer login -> verify synced status in Lịch sử -> Trả Góp
    await page.getByRole('button', { name: /Admin Tiến/i }).click();
    await page.getByRole('button', { name: 'Đăng xuất' }).click();
    await page.getByRole('button', { name: 'Đồng ý' }).click();
    await page.getByRole('button', { name: 'Đăng nhập' }).first().waitFor({ state: 'visible' });

    await loginThroughUi(page, 'buyer@gmail.com', 'Password123!');
    await page.getByRole('button', { name: 'Lịch Sử', exact: true }).click();
    await page.getByRole('tab', { name: /Trả Góp/i }).click();
    await page.getByText('Đã duyệt').first().waitFor({ state: 'visible' });

    // Final buyer logout check
    await page.getByRole('button', { name: /Khách Trả Góp/i }).click();
    await page.getByRole('button', { name: 'Đăng xuất' }).click();
    await page.getByRole('button', { name: 'Đồng ý' }).click();
    await page.getByRole('button', { name: 'Đăng nhập' }).first().waitFor({ state: 'visible' });
    assert.equal(await page.evaluate(() => localStorage.getItem('shop_rent_db')), null);

    // Final telemetry assertions
    assert.equal(
      telemetry.externalLeaks.length,
      0,
      `External network leaks detected: ${telemetry.externalLeaks.join(', ')}`
    );
    assert.equal(
      telemetry.consoleErrors.length,
      0,
      `Console errors detected:\n${telemetry.consoleErrors.join('\n')}`
    );
    assert.equal(
      telemetry.pageErrors.length,
      0,
      `Uncaught page errors detected:\n${telemetry.pageErrors.join('\n')}`
    );
    assert.ok(telemetry.supabaseIntercepted > 0, 'Expected mocked Supabase requests to be intercepted');

    console.log(
      JSON.stringify(
        {
          status: 'PASS',
          supabaseIntercepted: telemetry.supabaseIntercepted,
          wsMocked: telemetry.wsMocked,
          emailjsMocked: telemetry.emailjsMocked,
          staticMocked: telemetry.staticMocked,
          externalLeaks: telemetry.externalLeaks.length,
          consoleErrors: telemetry.consoleErrors.length,
          pageErrors: telemetry.pageErrors.length,
        },
        null,
        2
      )
    );
  } catch (err) {
    console.error('E2E verification failed:', err);
    if (serverLogs) {
      console.error('Vite server output:\n', serverLogs);
    }
    process.exitCode = 1;
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
    if (serverProc && !serverProc.killed) {
      serverProc.kill();
    }
  }
}

await main();
