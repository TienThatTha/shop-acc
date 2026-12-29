import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_OG_IMAGE,
  NAP_GAME_OG_IMAGE,
  SITE_ORIGIN,
  buildAccountOgMeta,
  extractAccountShareKeyFromUrl,
  fetchAccountForOg,
  getRouteOgMeta,
  normalizeRoutePath,
  onRequest,
  parseAccountGameName,
  resolveAccountOgImage,
  shouldSkipOgRewrite,
} from '../functions/_middleware.js';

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

test('onRequest rewrites OG tags for /acc/:code and removes static image dimension tags on custom cover', async () => {
  const registered = [];
  const removed = [];
  const originalHTMLRewriter = globalThis.HTMLRewriter;
  const originalFetch = globalThis.fetch;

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
          coverImage: 'https://cdn.shoptiengaming.com/shop/vip01.webp',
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
      env: { SUPABASE_URL: 'https://example.supabase.co', SUPABASE_ANON_KEY: 'anon' },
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

    assert.match(captured['title'].text, /Acc #VIP01 \(2\.000\.000đ\)/);
    assert.deepEqual(captured['link[rel="canonical"]'], { href: `${SITE_ORIGIN}/acc/VIP01` });
    assert.deepEqual(captured['meta[property="og:image"]'], {
      content: 'https://cdn.shoptiengaming.com/shop/vip01.webp',
    });
    assert.deepEqual(captured['meta[name="twitter:image"]'], {
      content: 'https://cdn.shoptiengaming.com/shop/vip01.webp',
    });
    assert.deepEqual(removed, [
      'meta[property="og:image:type"]',
      'meta[property="og:image:width"]',
      'meta[property="og:image:height"]',
    ]);
  } finally {
    globalThis.HTMLRewriter = originalHTMLRewriter;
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
