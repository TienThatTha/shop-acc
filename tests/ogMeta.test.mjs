import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_OG_IMAGE,
  NAP_GAME_OG_IMAGE,
  SITE_ORIGIN,
  buildAccountOgImageProxyUrl,
  buildAccountOgMeta,
  extractAccountShareKeyFromUrl,
  fetchAccountForOg,
  getRouteOgMeta,
  inferImageMimeFromUrl,
  normalizeRoutePath,
  onRequest,
  parseAccountGameName,
  probeImageDimensionsFromBytes,
  resolveAccountOgImage,
  shortHashHex,
  shouldSkipOgRewrite,
} from '../functions/_middleware.js';
import {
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
  assert.match(liveMeta.title, /^Acc #VIP01 \(1\.500\.000đ\)/);
  assert.match(liveMeta.description, /Zingspeed Mobile/);
  assert.match(liveMeta.description, /Mua đứt: 1\.500\.000đ/);
  assert.match(liveMeta.description, /Thuê: 25\.000đ\/giờ/);
  assert.equal(liveMeta.isCustomImage, true);

  const soldMeta = buildAccountOgMeta({
    code: 'VIP02',
    title: 'Nick Cũ',
    price: 500000,
    coverImage: 'data:image/jpeg;base64,xyz',
    is_sold: true,
    stock: 0,
  }, 'VIP02');
  assert.match(soldMeta.title, /^\[Đã bán\] Acc #VIP02/);
  assert.equal(soldMeta.image, DEFAULT_OG_IMAGE);
  assert.equal(soldMeta.isCustomImage, false);

  const missingMeta = buildAccountOgMeta(null, 'XYZ9');
  assert.equal(missingMeta.image, DEFAULT_OG_IMAGE);
  assert.equal(missingMeta.isCustomImage, false);
  assert.match(missingMeta.title, /#XYZ9/);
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
    assert.match(expectedProxyUrl, /^https:\/\/shoptiengaming\.com\/og-acc\/VIP01--[0-9a-f]{8}\.jpg$/);
    assert.match(captured['title'].text, /Acc #VIP01 \(2\.000\.000đ\)/);
    assert.deepEqual(captured['link[rel="canonical"]'], { href: `${SITE_ORIGIN}/acc/VIP01` });
    assert.deepEqual(captured['meta[property="og:image"]'], {
      content: expectedProxyUrl,
    });
    assert.deepEqual(captured['meta[name="twitter:image"]'], {
      content: expectedProxyUrl,
    });
    assert.deepEqual(captured['meta[property="og:image:type"]'], { content: 'image/jpeg' });
    assert.deepEqual(captured['meta[property="og:image:width"]'], { content: '1920' });
    assert.deepEqual(captured['meta[property="og:image:height"]'], { content: '1323' });
    assert.deepEqual(removed, []);
  } finally {
    globalThis.HTMLRewriter = originalHTMLRewriter;
    globalThis.fetch = originalFetch;
  }
});

test('parseOgAccImageSlug parses cache-busted account image slugs safely', () => {
  assert.equal(parseOgAccImageSlug('1--abcd1234.jpg'), '1');
  assert.equal(parseOgAccImageSlug('VIP-01--deadbeef.webp'), 'VIP-01');
  assert.equal(parseOgAccImageSlug('VIP.01--12345678.png'), 'VIP.01');
  assert.equal(parseOgAccImageSlug('1.jpg'), '1');
  assert.equal(parseOgAccImageSlug(''), null);

  assert.equal(
    buildAccountOgImageProxyUrl('1', 'https://cdn.shoptiengaming.com/a.webp', 'image/webp', SITE_ORIGIN),
    `${SITE_ORIGIN}/og-acc/1--${shortHashHex('https://cdn.shoptiengaming.com/a.webp')}.webp`
  );
});

test('og-acc proxy function serves R2 image bytes directly on GET and metadata on HEAD', async () => {
  const originalFetch = globalThis.fetch;
  const imgBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);

  globalThis.fetch = async () =>
    new Response(
      JSON.stringify([
        {
          id: 'acc-1',
          code: '1',
          coverImage: 'https://cdn.shoptiengaming.com/shop-uploads/accounts/acc1.jpg',
          is_sold: false,
          stock: 1,
        },
      ]),
      { status: 200, headers: { 'content-type': 'application/json' } }
    );

  const env = {
    SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_ANON_KEY: 'anon',
    MTC_CDN: {
      async get(key) {
        assert.equal(key, 'shop-uploads/accounts/acc1.jpg');
        return {
          body: imgBytes,
          size: imgBytes.byteLength,
          httpEtag: '"etag-1"',
          httpMetadata: { contentType: 'image/jpeg' },
        };
      },
      async head(key) {
        assert.equal(key, 'shop-uploads/accounts/acc1.jpg');
        return {
          size: imgBytes.byteLength,
          httpEtag: '"etag-1"',
          httpMetadata: { contentType: 'image/jpeg' },
        };
      },
    },
  };

  try {
    const getRes = await onOgAccImageRequest({
      request: new Request(`${SITE_ORIGIN}/og-acc/1--abcd1234.jpg`, { method: 'GET' }),
      env,
      params: { slug: '1--abcd1234.jpg' },
    });
    assert.equal(getRes.status, 200);
    assert.equal(getRes.headers.get('content-type'), 'image/jpeg');
    assert.equal(getRes.headers.get('content-length'), String(imgBytes.byteLength));
    assert.equal(getRes.headers.get('cache-control'), 'public, max-age=86400');
    assert.deepEqual(new Uint8Array(await getRes.arrayBuffer()), imgBytes);

    const headRes = await onOgAccImageRequest({
      request: new Request(`${SITE_ORIGIN}/og-acc/1--abcd1234.jpg`, { method: 'HEAD' }),
      env,
      params: { slug: '1--abcd1234.jpg' },
    });
    assert.equal(headRes.status, 200);
    assert.equal(headRes.headers.get('content-type'), 'image/jpeg');
    assert.equal(headRes.headers.get('content-length'), String(imgBytes.byteLength));
    assert.equal(await headRes.text(), '');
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
