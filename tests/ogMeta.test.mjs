import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_OG_IMAGE,
  NAP_GAME_OG_IMAGE,
  SITE_ORIGIN,
  getRouteOgMeta,
  normalizeRoutePath,
  onRequest,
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
