import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_OG_IMAGE,
  NAP_GAME_OG_IMAGE,
  SITE_ORIGIN,
  buildAccountOgImageProxyUrl,
  buildAccountOgMeta,
  computeOgProxyDimensions,
  extractAccountShareKeyFromUrl,
  fetchAccountForOg,
  getRouteOgMeta,
  inferImageMimeFromUrl,
  isAccountInstallmentEnabled,
  normalizeRoutePath,
  onRequest,
  parseAccountGameName,
  probeImageDimensionsFromBytes,
  resolveAccountOgImage,
  shortHashHex,
  shouldSkipOgRewrite,
} from '../functions/_middleware.js';
import {
  buildOptimizedJpegUrl,
  onRequest as onOgAccImageRequest,
  parseOgAccImageSlug,
} from '../functions/og-acc/[slug].js';

test('normalizeRoutePath cleans trailing slashes and casing', () => {
  assert.equal(normalizeRoutePath('/nap-game/'), '/nap-game');
  assert.equal(normalizeRoutePath('/NAP-GAME///'), '/nap-game');
  assert.equal(normalizeRoutePath('/'), '/');
  assert.equal(normalizeRoutePath(''), '/');
});

test('nap-game route aliases resolve to dedicated nap-game OG metadata', () => {
  for (const path of ['/nap-game', '/nap-game/', '/napgame', '/nap-game-gia-re']) {
    const meta = getRouteOgMeta(path);
    assert.ok(meta, `expected metadata for ${path}`);
    assert.equal(meta.canonicalPath, '/nap-game');
    assert.equal(meta.image, NAP_GAME_OG_IMAGE);
    assert.match(meta.title, /Zingspeed Mobile -5%/);
  }
});

test('other public routes resolve to route-specific titles with default shop cover', () => {
  const cases = [
    ['/cay-thue', '/cay-thue', /Cày Thuê/],
    ['/caythue', '/cay-thue', /Cày Thuê/],
    ['/donate', '/donate', /Donate Live/],
    ['/ung-ho', '/donate', /Donate Live/],
    ['/nap-tien', '/nap-tien', /Nạp Tiền/],
    ['/mong-thien-huyen', '/mong-thien-huyen', /Mộng Thiên Huyễn/],
    ['/bossgame', '/mong-thien-huyen', /Mộng Thiên Huyễn/],
    ['/mong-thien-cuu', '/mong-thien-cuu', /Mộng Thiên Cửu/],
    ['/vong-quay', '/vong-quay', /Vòng Quay/],
    ['/phu-thuy', '/phu-thuy', /Phù Thủy/],
    ['/vip', '/vip', /VIP/],
  ];

  for (const [path, canonicalPath, titlePattern] of cases) {
    const meta = getRouteOgMeta(path);
    assert.ok(meta, `expected metadata for ${path}`);
    assert.equal(meta.canonicalPath, canonicalPath);
    assert.equal(meta.image, DEFAULT_OG_IMAGE);
    assert.match(meta.title, titlePattern);
  }
});

test('homepage, API, assets, play, static files, and non-GET requests are skipped', () => {
  assert.equal(getRouteOgMeta('/'), null);
  assert.equal(shouldSkipOgRewrite('/api/upload-r2', 'GET'), true);
  assert.equal(shouldSkipOgRewrite('/assets/index.js', 'GET'), true);
  assert.equal(shouldSkipOgRewrite('/og-acc/1--abcd1234.jpg', 'GET'), true);
  assert.equal(shouldSkipOgRewrite('/og-shop-v2.jpg', 'GET'), true);
  assert.equal(shouldSkipOgRewrite('/og-shop-v3.jpg', 'GET'), true);
  assert.equal(shouldSkipOgRewrite('/play/index.html', 'GET'), true);
  assert.equal(shouldSkipOgRewrite('/game-assets/foo.png', 'GET'), true);
  assert.equal(shouldSkipOgRewrite('/mtc-showcase/bar.webp', 'GET'), true);
  assert.equal(shouldSkipOgRewrite('/download/app.apk', 'GET'), true);
  assert.equal(shouldSkipOgRewrite('/nap-game', 'POST'), true);

  assert.equal(shouldSkipOgRewrite('/nap-game', 'GET'), false);
  assert.equal(shouldSkipOgRewrite('/nap-game', 'HEAD'), false);
  assert.equal(shouldSkipOgRewrite('/acc/VIP01', 'GET'), false);
  assert.equal(shouldSkipOgRewrite('/acc/VIP.01', 'GET'), false);
  assert.equal(shouldSkipOgRewrite('/nick/ZS.88', 'GET'), false);
});

test('extractAccountShareKeyFromUrl parses /acc, /nick, and root query params', () => {
  assert.equal(extractAccountShareKeyFromUrl(new URL(`${SITE_ORIGIN}/acc/VIP01`)), 'VIP01');
  assert.equal(extractAccountShareKeyFromUrl(new URL(`${SITE_ORIGIN}/nick/VIP01/`)), 'VIP01');
  assert.equal(extractAccountShareKeyFromUrl(new URL(`${SITE_ORIGIN}/?acc=VIP01`)), 'VIP01');
  assert.equal(extractAccountShareKeyFromUrl(new URL(`${SITE_ORIGIN}/mua-nick?nick=%23ZS09`)), 'ZS09');
  assert.equal(extractAccountShareKeyFromUrl(new URL(`${SITE_ORIGIN}/nap-game?acc=VIP01`)), null);
  assert.equal(extractAccountShareKeyFromUrl(new URL(`${SITE_ORIGIN}/`)), null);
});

test('parseAccountGameName and resolveAccountOgImage handle JSON games and invalid covers', () => {
  assert.equal(parseAccountGameName('{"name":"Zingspeed Mobile","isFeatured":true}'), 'Zingspeed Mobile');
  assert.equal(parseAccountGameName('Liên Quân'), 'Liên Quân');
  assert.equal(resolveAccountOgImage('https://cdn.shoptiengaming.com/shop/a.webp'), 'https://cdn.shoptiengaming.com/shop/a.webp');
  assert.equal(resolveAccountOgImage('/hero_vip_accounts.jpg'), `${SITE_ORIGIN}/hero_vip_accounts.jpg`);
  assert.equal(resolveAccountOgImage('data:image/png;base64,abc'), DEFAULT_OG_IMAGE);
  assert.equal(resolveAccountOgImage(''), DEFAULT_OG_IMAGE);
});

test('fetchAccountForOg requests only public columns and returns null without env', async () => {
  assert.equal(await fetchAccountForOg('VIP01', {}), null);

  const requestedUrls = [];
  const mockFetch = async (url) => {
    requestedUrls.push(String(url));
    return new Response(
      JSON.stringify([
        { id: 'sold-1', code: 'VIP01', is_sold: true, stock: 0, title: 'Old' },
        { id: 'live-2', code: 'vip01', is_sold: false, stock: 1, title: 'Live' },
      ]),
      { status: 200, headers: { 'content-type': 'application/json' } }
    );
  };

  const found = await fetchAccountForOg(
    '#VIP01',
    { VITE_SUPABASE_URL: 'https://example.supabase.co', VITE_SUPABASE_ANON_KEY: 'anon-key' },
    mockFetch
  );
  assert.equal(found?.id, 'live-2');
  assert.equal(requestedUrls.length, 1);
  assert.doesNotMatch(requestedUrls[0], /accUsername|accPassword|accEmail|accPhone/);
  assert.match(requestedUrls[0], /select=id,code,title,price/);
});

test('buildAccountOgMeta handles available, sold, data-url cover, and missing accounts', () => {
  const liveMeta = buildAccountOgMeta({
    code: 'VIP01',
    title: 'Acc Full Xe S',
    price: 1500000,
    rentPricePerHour: 25000,
    game: '{"name":"Zingspeed Mobile"}',
    coverImage: 'https://cdn.shoptiengaming.com/shop/acc1.webp',
    description: 'Full đồ, trắng thông tin',
    is_sold: false,
    stock: 1,
  }, 'VIP01');
  assert.equal(liveMeta.canonicalPath, '/acc/VIP01');
  assert.equal(liveMeta.title, 'Acc #VIP01 (1.500.000đ) - Thuê: 25.000đ/Giờ');
  assert.equal(liveMeta.description, 'Full đồ, trắng thông tin');
  assert.equal(liveMeta.isCustomImage, true);

  const buyOnlyMeta = buildAccountOgMeta({
    code: 'VIP03',
    title: 'Acc Mua Đứt',
    price: 900000,
    rentPricePerHour: 0,
    coverImage: 'https://cdn.shoptiengaming.com/shop/acc3.jpg',
    description: '',
    is_sold: false,
    stock: 1,
  }, 'VIP03');
  assert.equal(buyOnlyMeta.title, 'Acc #VIP03 (900.000đ)');
  assert.equal(buyOnlyMeta.description, 'Acc Mua Đứt');

  const soldMeta = buildAccountOgMeta({
    code: 'VIP02',
    title: 'Nick Cũ',
    price: 500000,
    coverImage: 'data:image/jpeg;base64,xyz',
    is_sold: true,
    stock: 0,
  }, 'VIP02');
  assert.equal(soldMeta.title, '[Đã bán] Acc #VIP02 (500.000đ)');
  assert.equal(soldMeta.image, DEFAULT_OG_IMAGE);
  assert.equal(soldMeta.isCustomImage, false);

  const missingMeta = buildAccountOgMeta(null, 'XYZ9');
  assert.equal(missingMeta.image, DEFAULT_OG_IMAGE);
  assert.equal(missingMeta.isCustomImage, false);
  assert.match(missingMeta.title, /#XYZ9/);

  const validInstallmentJson = JSON.stringify({
    name: 'Zingspeed Mobile',
    installment: {
      enabled: true,
      downPaymentType: 'percent',
      downPaymentValue: 30,
      maxMonths: 6,
      monthlyInterestRate: 0,
    },
  });
  assert.equal(
    isAccountInstallmentEnabled({ price: 20000000, game: validInstallmentJson, is_sold: false, stock: 1 }),
    true
  );
  assert.equal(
    isAccountInstallmentEnabled({ price: 20000000, game: validInstallmentJson, is_sold: true, stock: 0 }),
    false
  );
  assert.equal(
    isAccountInstallmentEnabled({
      price: 500000,
      game: JSON.stringify({
        name: 'Zingspeed Mobile',
        installment: { enabled: true, downPaymentType: 'vnd', downPaymentValue: 600000, maxMonths: 6, monthlyInterestRate: 0 },
      }),
      is_sold: false,
      stock: 1,
    }),
    false
  );

  const insRentMeta = buildAccountOgMeta({
    code: 'VIP04',
    title: 'Acc Trả Góp Có Thuê',
    price: 20000000,
    rentPricePerHour: 20000,
    game: validInstallmentJson,
    coverImage: 'https://cdn.shoptiengaming.com/shop/acc4.jpg',
    description: 'Full xe T',
    is_sold: false,
    stock: 1,
  }, 'VIP04');
  assert.equal(insRentMeta.title, 'Acc #VIP04 (20.000.000đ) - Thuê: 20.000đ/Giờ • Hỗ trợ trả góp');

  const insBuyOnlyMeta = buildAccountOgMeta({
    code: 'VIP05',
    title: 'Acc Trả Góp Không Thuê',
    price: 10000000,
    rentPricePerHour: 0,
    game: validInstallmentJson,
    coverImage: 'https://cdn.shoptiengaming.com/shop/acc5.jpg',
    description: 'Trắng thông tin',
    is_sold: false,
    stock: 1,
  }, 'VIP05');
  assert.equal(insBuyOnlyMeta.title, 'Acc #VIP05 (10.000.000đ) • Hỗ trợ trả góp');

  const insSoldMeta = buildAccountOgMeta({
    code: 'VIP02',
    title: 'Nick Cũ',
    price: 500000,
    game: validInstallmentJson,
    is_sold: true,
    stock: 0,
  }, 'VIP02');
  assert.equal(insSoldMeta.title, '[Đã bán] Acc #VIP02 (500.000đ)');
});

test('inferImageMimeFromUrl and probeImageDimensionsFromBytes read PNG, JPEG, and WebP headers', () => {
  assert.equal(inferImageMimeFromUrl('https://cdn.shoptiengaming.com/a.webp?v=1'), 'image/webp');
  assert.equal(inferImageMimeFromUrl('https://cdn.shoptiengaming.com/a.PNG'), 'image/png');
  assert.equal(inferImageMimeFromUrl('https://cdn.shoptiengaming.com/a.jpg'), 'image/jpeg');

  // PNG 1280x720
  const png = new Uint8Array(24);
  png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  const pngView = new DataView(png.buffer);
  pngView.setUint32(16, 1280, false);
  pngView.setUint32(20, 720, false);
  assert.deepEqual(probeImageDimensionsFromBytes(png), {
    width: 1280,
    height: 720,
    mimeType: 'image/png',
  });

  // JPEG SOF0 1920x1323
  const jpeg = new Uint8Array([
    0xff, 0xd8,
    0xff, 0xc0, 0x00, 0x11, 0x08,
    0x05, 0x2b, // height = 1323
    0x07, 0x80, // width = 1920
    0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01,
  ]);
  assert.deepEqual(probeImageDimensionsFromBytes(jpeg), {
    width: 1920,
    height: 1323,
    mimeType: 'image/jpeg',
  });

  // WebP VP8X 1080x810
  const webp = new Uint8Array(30);
  webp.set([0x52, 0x49, 0x46, 0x46], 0); // RIFF
  webp.set([0x57, 0x45, 0x42, 0x50], 8); // WEBP
  webp.set([0x56, 0x50, 0x38, 0x58], 12); // VP8X
  const wMinus1 = 1080 - 1;
  const hMinus1 = 810 - 1;
  webp[24] = wMinus1 & 0xff;
  webp[25] = (wMinus1 >> 8) & 0xff;
  webp[26] = (wMinus1 >> 16) & 0xff;
  webp[27] = hMinus1 & 0xff;
  webp[28] = (hMinus1 >> 8) & 0xff;
  webp[29] = (hMinus1 >> 16) & 0xff;
  assert.deepEqual(probeImageDimensionsFromBytes(webp), {
    width: 1080,
    height: 810,
    mimeType: 'image/webp',
  });

  assert.equal(probeImageDimensionsFromBytes(new Uint8Array([1, 2, 3, 4])), null);
});

test('onRequest rewrites OG tags for /acc/:code and emits real image type and dimensions from R2', async () => {
  const registered = [];
  const removed = [];
  const originalHTMLRewriter = globalThis.HTMLRewriter;
  const originalFetch = globalThis.fetch;

  const sampleJpeg = new Uint8Array([
    0xff, 0xd8,
    0xff, 0xc0, 0x00, 0x11, 0x08,
    0x05, 0x2b, // height = 1323
    0x07, 0x80, // width = 1920
    0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01,
  ]);

  globalThis.fetch = async () =>
    new Response(
      JSON.stringify([
        {
          id: 'a1',
          code: 'VIP01',
          title: 'Acc Zingspeed Full S',
          price: 2000000,
          rentPricePerHour: 30000,
          game: '{"name":"Zingspeed Mobile"}',
          coverImage: 'https://cdn.shoptiengaming.com/shop-uploads/vip01.jpg',
          description: 'Giao tự động 1 giây',
          is_sold: false,
          stock: 1,
        },
      ]),
      { status: 200, headers: { 'content-type': 'application/json' } }
    );

  globalThis.HTMLRewriter = class MockHTMLRewriter {
    on(selector, handler) {
      registered.push({ selector, handler });
      return this;
    }
    transform(res) {
      return new Response('rewritten-acc', {
        status: res.status,
        headers: res.headers,
      });
    }
  };

  try {
    const htmlRes = new Response('<html><head></head></html>', {
      headers: { 'content-type': 'text/html; charset=utf-8' },
    });
    const out = await onRequest({
      request: new Request(`${SITE_ORIGIN}/acc/VIP01`),
      env: {
        SUPABASE_URL: 'https://example.supabase.co',
        SUPABASE_ANON_KEY: 'anon',
        MTC_CDN: {
          async get(key) {
            assert.equal(key, 'shop-uploads/vip01.jpg');
            return {
              async arrayBuffer() {
                return sampleJpeg.buffer;
              },
            };
          },
        },
      },
      next: async () => htmlRes,
    });
    assert.equal(await out.text(), 'rewritten-acc');

    const captured = {};
    for (const { selector, handler } of registered) {
      handler.element({
        setAttribute(name, val) {
          captured[selector] = { [name]: val };
        },
        setInnerContent(val) {
          captured[selector] = { text: val };
        },
        remove() {
          removed.push(selector);
        },
      });
    }

    const expectedProxyUrl = buildAccountOgImageProxyUrl(
      'VIP01',
      'https://cdn.shoptiengaming.com/shop-uploads/vip01.jpg',
      'image/jpeg',
      SITE_ORIGIN
    );
    assert.match(expectedProxyUrl, /^https:\/\/shoptiengaming\.com\/og-acc\/VIP01--j2-[0-9a-f]{8}\.jpg$/);
    assert.deepEqual(computeOgProxyDimensions(1920, 1323), { width: 1200, height: 827 });
    assert.deepEqual(computeOgProxyDimensions(800, 600), { width: 800, height: 600 });
    assert.equal(captured['title'].text, 'Acc #VIP01 (2.000.000đ) - Thuê: 30.000đ/Giờ');
    assert.deepEqual(captured['meta[property="og:description"]'], {
      content: 'Giao tự động 1 giây',
    });
    assert.deepEqual(captured['link[rel="canonical"]'], { href: `${SITE_ORIGIN}/acc/VIP01` });
    assert.deepEqual(captured['meta[property="og:image"]'], {
      content: expectedProxyUrl,
    });
    assert.deepEqual(captured['meta[name="twitter:image"]'], {
      content: expectedProxyUrl,
    });
    assert.deepEqual(captured['meta[property="og:image:type"]'], { content: 'image/jpeg' });
    assert.deepEqual(captured['meta[property="og:image:width"]'], { content: '1200' });
    assert.deepEqual(captured['meta[property="og:image:height"]'], { content: '827' });
    assert.deepEqual(removed, []);
  } finally {
    globalThis.HTMLRewriter = originalHTMLRewriter;
    globalThis.fetch = originalFetch;
  }
});

test('parseOgAccImageSlug parses cache-busted account image slugs safely', () => {
  assert.equal(parseOgAccImageSlug('1--j2-abcd1234.jpg'), '1');
  assert.equal(parseOgAccImageSlug('VIP-01--deadbeef.webp'), 'VIP-01');
  assert.equal(parseOgAccImageSlug('VIP.01--12345678.png'), 'VIP.01');
  assert.equal(parseOgAccImageSlug('1.jpg'), '1');
  assert.equal(parseOgAccImageSlug(''), null);

  assert.equal(
    buildAccountOgImageProxyUrl('1', 'https://cdn.shoptiengaming.com/a.webp', 'image/webp', SITE_ORIGIN),
    `${SITE_ORIGIN}/og-acc/1--j2-${shortHashHex('https://cdn.shoptiengaming.com/a.webp')}.jpg`
  );
  assert.match(
    buildOptimizedJpegUrl('https://cdn.shoptiengaming.com/a.jpg', 1200, 75),
    /^https:\/\/wsrv\.nl\/\?url=.*&w=1200&we&q=75&output=jpg&il$/
  );
});

test('og-acc proxy serves compact R2 JPEG directly, optimizes oversized images into og-cache, and hits cache', async () => {
  const originalFetch = globalThis.fetch;
  const smallJpeg = new Uint8Array(1024);
  smallJpeg.set([0xff, 0xd8, 0xff, 0xe0], 0);
  const optimizedJpeg = new Uint8Array(120 * 1024);
  optimizedJpeg.set([0xff, 0xd8, 0xff, 0xe0], 0);

  // Case 1: Original R2 JPEG <= 280 KB -> served directly without hitting wsrv.nl
  let wsrvCalls = 0;
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.startsWith('https://wsrv.nl/')) {
      wsrvCalls += 1;
      return new Response(optimizedJpeg, { status: 200, headers: { 'content-type': 'image/jpeg' } });
    }
    return new Response(
      JSON.stringify([
        {
          id: 'acc-1',
          code: '1',
          coverImage: 'https://cdn.shoptiengaming.com/shop-uploads/accounts/small.jpg',
          is_sold: false,
          stock: 1,
        },
      ]),
      { status: 200, headers: { 'content-type': 'application/json' } }
    );
  };

  const r2Store = new Map([
    [
      'shop-uploads/accounts/small.jpg',
      { body: smallJpeg, size: smallJpeg.byteLength, httpEtag: '"etag-s"', httpMetadata: { contentType: 'image/jpeg' } },
    ],
    [
      'shop-uploads/accounts/big.jpg',
      { body: new Uint8Array(702617), size: 702617, httpEtag: '"etag-b"', httpMetadata: { contentType: 'image/jpeg' } },
    ],
  ]);

  const env = {
    SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_ANON_KEY: 'anon',
    MTC_CDN: {
      async get(key) {
        return r2Store.get(key) || null;
      },
      async head(key) {
        const entry = r2Store.get(key);
        if (!entry) return null;
        return { size: entry.size, httpEtag: entry.httpEtag, httpMetadata: entry.httpMetadata };
      },
      async put(key, data, opts) {
        const arr = data instanceof Uint8Array ? data : new Uint8Array(data);
        r2Store.set(key, { body: arr, size: arr.byteLength, httpEtag: '"cached"', httpMetadata: opts?.httpMetadata || {} });
      },
    },
  };

  try {
    const smallRes = await onOgAccImageRequest({
      request: new Request(`${SITE_ORIGIN}/og-acc/1--j2-small.jpg`, { method: 'GET' }),
      env,
      params: { slug: '1--j2-small.jpg' },
    });
    assert.equal(smallRes.status, 200);
    assert.equal(smallRes.headers.get('content-type'), 'image/jpeg');
    assert.equal(smallRes.headers.get('content-length'), String(smallJpeg.byteLength));
    assert.equal(wsrvCalls, 0);

    // Case 2: Oversized R2 JPEG (702 KB) -> optimizes via wsrv.nl, caches into og-cache/j2-<hash>.jpg, returns compact length on HEAD & GET
    const bigCoverUrl = 'https://cdn.shoptiengaming.com/shop-uploads/accounts/big.jpg';
    const bigCacheKey = `og-cache/j2-${shortHashHex(bigCoverUrl)}.jpg`;
    globalThis.fetch = async (url) => {
      const u = String(url);
      if (u.startsWith('https://wsrv.nl/')) {
        wsrvCalls += 1;
        return new Response(optimizedJpeg, { status: 200, headers: { 'content-type': 'image/jpeg' } });
      }
      return new Response(
        JSON.stringify([{ id: 'acc-2', code: '2', coverImage: bigCoverUrl, is_sold: false, stock: 1 }]),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    };

    const headBigRes = await onOgAccImageRequest({
      request: new Request(`${SITE_ORIGIN}/og-acc/2--j2-big.jpg`, { method: 'HEAD' }),
      env,
      params: { slug: '2--j2-big.jpg' },
    });
    assert.equal(headBigRes.status, 200);
    assert.equal(headBigRes.headers.get('content-type'), 'image/jpeg');
    assert.equal(headBigRes.headers.get('content-length'), String(optimizedJpeg.byteLength));
    assert.equal(headBigRes.headers.get('cache-control'), 'public, max-age=31536000, immutable');
    assert.equal(await headBigRes.text(), '');
    assert.equal(wsrvCalls, 1);
    assert.ok(r2Store.has(bigCacheKey), 'expected optimized image to be stored in R2 og-cache/');

    // Case 3: Subsequent GET hits R2 cache directly (no extra wsrv.nl call)
    const getCachedRes = await onOgAccImageRequest({
      request: new Request(`${SITE_ORIGIN}/og-acc/2--j2-big.jpg`, { method: 'GET' }),
      env,
      params: { slug: '2--j2-big.jpg' },
    });
    assert.equal(getCachedRes.status, 200);
    assert.equal(getCachedRes.headers.get('content-length'), String(optimizedJpeg.byteLength));
    assert.equal(wsrvCalls, 1);
    assert.deepEqual(new Uint8Array(await getCachedRes.arrayBuffer()), optimizedJpeg);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('onRequest rewrites HTML tags using HTMLRewriter for matched routes', async () => {
  const registered = [];
  const originalHTMLRewriter = globalThis.HTMLRewriter;
  globalThis.HTMLRewriter = class MockHTMLRewriter {
    on(selector, handler) {
      registered.push({ selector, handler });
      return this;
    }
    transform(res) {
      return new Response('rewritten', {
        status: res.status,
        headers: res.headers,
      });
    }
  };

  try {
    const htmlRes = new Response('<html><head></head></html>', {
      headers: { 'content-type': 'text/html; charset=utf-8' },
    });
    const out = await onRequest({
      request: new Request(`${SITE_ORIGIN}/nap-game`),
      next: async () => htmlRes,
    });
    assert.equal(await out.text(), 'rewritten');

    const captured = {};
    for (const { selector, handler } of registered) {
      handler.element({
        setAttribute(name, val) {
          captured[selector] = { [name]: val };
        },
        setInnerContent(val) {
          captured[selector] = { text: val };
        },
      });
    }

    assert.equal(captured['title'].text, 'Nạp Zingspeed Mobile -5% — Shop Tiến Gaming');
    assert.deepEqual(captured['link[rel="canonical"]'], { href: `${SITE_ORIGIN}/nap-game` });
    assert.deepEqual(captured['meta[property="og:url"]'], { content: `${SITE_ORIGIN}/nap-game` });
    assert.deepEqual(captured['meta[property="og:image"]'], { content: NAP_GAME_OG_IMAGE });
    assert.deepEqual(captured['meta[property="og:image:secure_url"]'], { content: NAP_GAME_OG_IMAGE });
    assert.deepEqual(captured['meta[name="twitter:image"]'], { content: NAP_GAME_OG_IMAGE });
  } finally {
    globalThis.HTMLRewriter = originalHTMLRewriter;
  }
});

test('onRequest leaves non-HTML and unmatched responses untouched', async () => {
  const jsonRes = new Response('{"ok":true}', {
    headers: { 'content-type': 'application/json' },
  });
  const res1 = await onRequest({
    request: new Request(`${SITE_ORIGIN}/nap-game`),
    next: async () => jsonRes,
  });
  assert.equal(res1, jsonRes);

  const homeRes = new Response('<html></html>', {
    headers: { 'content-type': 'text/html' },
  });
  const res2 = await onRequest({
    request: new Request(`${SITE_ORIGIN}/`),
    next: async () => homeRes,
  });
  assert.equal(res2, homeRes);
});
