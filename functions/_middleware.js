/**
 * Cloudflare Pages middleware for per-route Open Graph / Twitter Card metadata.
 * Ensures crawlers (Zalo, Facebook, Messenger, Telegram, Discord) receive
 * crisp route-specific previews even though the app is a Vite SPA.
 */

export const SITE_ORIGIN = 'https://shoptiengaming.com';
export const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/og-shop-v2.jpg`;
export const NAP_GAME_OG_IMAGE = `${SITE_ORIGIN}/og-nap-game-v2.jpg`;

const DEFAULT_IMAGE_ALT = 'Shop Tiến Gaming - Shop Acc VIP và Nạp Game Tự Động Uy Tín';

const NAP_GAME_META = Object.freeze({
  canonicalPath: '/nap-game',
  title: 'Nạp Zingspeed Mobile -5% — Shop Tiến Gaming',
  description:
    'Nạp Zingspeed Mobile chiết khấu 5% mọi gói 20K–1.500K, Vương Miện Chí Tôn 30 ngày & nạp Point tích trữ. Xử lý nhanh, bảo hành 100%.',
  image: NAP_GAME_OG_IMAGE,
  imageAlt: 'Nạp Zingspeed Mobile chiết khấu 5% tại Shop Tiến Gaming',
});

const CAY_THUE_META = Object.freeze({
  canonicalPath: '/cay-thue',
  title: 'Dịch Vụ Cày Thuê Uy Tín — Shop Tiến Gaming',
  description:
    'Nhận cày thuê cúp, rank, nhiệm vụ nhanh gọn, bảo mật tuyệt đối & cập nhật tiến độ trực tiếp tại Shop Tiến Gaming.',
  image: DEFAULT_OG_IMAGE,
  imageAlt: DEFAULT_IMAGE_ALT,
});

const DONATE_META = Object.freeze({
  canonicalPath: '/donate',
  title: 'Donate Live — Shop Tiến Gaming',
  description:
    'Ủng hộ buổi livestream cùng Shop Tiến Gaming, hiện thông báo tự động & gửi bài hát yêu thích trực tiếp.',
  image: DEFAULT_OG_IMAGE,
  imageAlt: DEFAULT_IMAGE_ALT,
});

const NAP_TIEN_META = Object.freeze({
  canonicalPath: '/nap-tien',
  title: 'Nạp Tiền Tự Động 24/7 — Shop Tiến Gaming',
  description:
    'Nạp tiền vào ví Shop Tiến Gaming tự động qua ngân hàng / VietQR nhanh chóng, an toàn, cộng số dư tức thì.',
  image: DEFAULT_OG_IMAGE,
  imageAlt: DEFAULT_IMAGE_ALT,
});

const MONG_THIEN_HUYEN_META = Object.freeze({
  canonicalPath: '/mong-thien-huyen',
  title: 'Nạp Game Mộng Thiên Huyễn — Shop Tiến Gaming',
  description:
    'Gói nạp ưu đãi và vật phẩm sự kiện Mộng Thiên Huyễn xử lý nhanh chóng, an toàn tại Shop Tiến Gaming.',
  image: DEFAULT_OG_IMAGE,
  imageAlt: DEFAULT_IMAGE_ALT,
});

const MONG_THIEN_CUU_META = Object.freeze({
  canonicalPath: '/mong-thien-cuu',
  title: 'Mộng Thiên Cửu — Shop Tiến Gaming',
  description:
    'Khám phá thế giới Mộng Thiên Cửu, sự kiện nổi bật và cộng đồng người chơi tại Shop Tiến Gaming.',
  image: DEFAULT_OG_IMAGE,
  imageAlt: DEFAULT_IMAGE_ALT,
});

const VONG_QUAY_META = Object.freeze({
  canonicalPath: '/vong-quay',
  title: 'Vòng Quay May Mắn — Shop Tiến Gaming',
  description:
    'Tham gia Vòng Quay May Mắn tại Shop Tiến Gaming để săn quà VIP, lượt quay và ưu đãi cực hấp dẫn.',
  image: DEFAULT_OG_IMAGE,
  imageAlt: DEFAULT_IMAGE_ALT,
});

const PHU_THUY_META = Object.freeze({
  canonicalPath: '/phu-thuy',
  title: 'Sự Kiện Phù Thủy — Shop Tiến Gaming',
  description:
    'Mở thẻ bí ẩn trong Sự Kiện Phù Thủy tại Shop Tiến Gaming để nhận phần thưởng độc quyền.',
  image: DEFAULT_OG_IMAGE,
  imageAlt: DEFAULT_IMAGE_ALT,
});

const VIP_META = Object.freeze({
  canonicalPath: '/vip',
  title: 'Đặc Quyền VIP — Shop Tiến Gaming',
  description:
    'Tìm hiểu cấp bậc thành viên VIP và ưu đãi chiết khấu dành riêng cho khách hàng thân thiết tại Shop Tiến Gaming.',
  image: DEFAULT_OG_IMAGE,
  imageAlt: DEFAULT_IMAGE_ALT,
});

export const ROUTE_OG_META = Object.freeze({
  '/nap-game': NAP_GAME_META,
  '/napgame': NAP_GAME_META,
  '/nap-game-gia-re': NAP_GAME_META,
  '/cay-thue': CAY_THUE_META,
  '/caythue': CAY_THUE_META,
  '/donate': DONATE_META,
  '/donate-live': DONATE_META,
  '/ung-ho': DONATE_META,
  '/nap-tien': NAP_TIEN_META,
  '/naptien': NAP_TIEN_META,
  '/mong-thien-huyen': MONG_THIEN_HUYEN_META,
  '/bossgame': MONG_THIEN_HUYEN_META,
  '/boss-game': MONG_THIEN_HUYEN_META,
  '/mong-thien-cuu': MONG_THIEN_CUU_META,
  '/mongthiencuu': MONG_THIEN_CUU_META,
  '/vong-quay': VONG_QUAY_META,
  '/vongquay': VONG_QUAY_META,
  '/phu-thuy': PHU_THUY_META,
  '/wizard': PHU_THUY_META,
  '/vip': VIP_META,
  '/vip-info': VIP_META,
});

const SKIP_PREFIXES = [
  '/api/',
  '/assets/',
  '/play',
  '/game-assets/',
  '/mtc-showcase/',
  '/download/',
  '/tts-previews/',
];

const STATIC_EXT_RE = /\.[a-z0-9]{1,8}$/i;

export function normalizeRoutePath(pathname) {
  const raw = String(pathname || '/').trim().toLowerCase();
  if (!raw) return '/';
  const cleaned = raw.replace(/\/+$/, '');
  return cleaned || '/';
}

export function shouldSkipOgRewrite(pathname, method = 'GET') {
  const upperMethod = String(method || 'GET').toUpperCase();
  if (upperMethod !== 'GET' && upperMethod !== 'HEAD') return true;

  const lowerPath = String(pathname || '/').toLowerCase();
  if (SKIP_PREFIXES.some((prefix) => lowerPath === prefix || lowerPath.startsWith(prefix))) {
    return true;
  }

  if (STATIC_EXT_RE.test(lowerPath) && !lowerPath.endsWith('.html')) {
    return true;
  }

  return false;
}

export function getRouteOgMeta(pathname) {
  const normalized = normalizeRoutePath(pathname);
  return ROUTE_OG_META[normalized] || null;
}

function setAttrHandler(attrName, value) {
  return {
    element(el) {
      el.setAttribute(attrName, value);
    },
  };
}

function setTextHandler(text) {
  return {
    element(el) {
      el.setInnerContent(text);
    },
  };
}

export async function onRequest(context) {
  const { request } = context;
  const url = new URL(request.url);

  if (shouldSkipOgRewrite(url.pathname, request.method)) {
    return context.next();
  }

  const meta = getRouteOgMeta(url.pathname);
  if (!meta) {
    return context.next();
  }

  const response = await context.next();
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('text/html') || typeof HTMLRewriter === 'undefined') {
    return response;
  }

  const canonicalUrl = `${SITE_ORIGIN}${meta.canonicalPath}`;

  try {
    return new HTMLRewriter()
      .on('title', setTextHandler(meta.title))
      .on('link[rel="canonical"]', setAttrHandler('href', canonicalUrl))
      .on('meta[name="description"]', setAttrHandler('content', meta.description))
      .on('meta[property="og:url"]', setAttrHandler('content', canonicalUrl))
      .on('meta[property="og:title"]', setAttrHandler('content', meta.title))
      .on('meta[property="og:description"]', setAttrHandler('content', meta.description))
      .on('meta[property="og:image"]', setAttrHandler('content', meta.image))
      .on('meta[property="og:image:secure_url"]', setAttrHandler('content', meta.image))
      .on('meta[property="og:image:alt"]', setAttrHandler('content', meta.imageAlt))
      .on('meta[name="twitter:title"]', setAttrHandler('content', meta.title))
      .on('meta[name="twitter:description"]', setAttrHandler('content', meta.description))
      .on('meta[name="twitter:image"]', setAttrHandler('content', meta.image))
      .transform(response);
  } catch {
    return response;
  }
}
