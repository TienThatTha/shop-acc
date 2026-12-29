/**
 * Cloudflare Pages middleware for per-route Open Graph / Twitter Card metadata.
 * Ensures crawlers (Zalo, Facebook, Messenger, Telegram, Discord) receive
 * crisp route-specific previews even though the app is a Vite SPA.
 */

export const SITE_ORIGIN = 'https://shoptiengaming.com';
export const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/og-shop-v3.jpg`;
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
  '/og-acc/',
  '/play',
  '/game-assets/',
  '/mtc-showcase/',
  '/download/',
  '/tts-previews/',
];

const STATIC_EXT_RE = /\.[a-z0-9]{1,8}$/i;

const PUBLIC_ACCOUNT_SELECT =
  'id,code,title,price,oldPrice,rentPricePerHour,game,tier,coverImage,description,is_sold,stock';
const ACCOUNT_OG_FETCH_TIMEOUT_MS = 2500;
const OG_IMAGE_PROBE_BYTES = 65536;
const OG_IMAGE_PROBE_TIMEOUT_MS = 1500;
const OG_PROXY_MAX_WIDTH = 1200;
const CDN_ORIGIN = 'https://cdn.shoptiengaming.com/';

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

  // Allow account codes containing dots (e.g., /acc/VIP.01) before static extension check
  if (lowerPath.startsWith('/acc/') || lowerPath.startsWith('/nick/')) {
    return false;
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

function normalizeOgShareKey(rawKey) {
  if (rawKey === null || rawKey === undefined) return '';
  let decoded = String(rawKey);
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    decoded = String(rawKey);
  }
  return decoded.trim().replace(/^#+/, '').trim();
}

export function extractAccountShareKeyFromUrl(url) {
  if (!url) return null;
  const pathname = String(url.pathname || '/');
  const pathMatch = pathname.match(/^\/(?:acc|nick)\/([^/]+)\/?$/i);
  if (pathMatch) {
    const key = normalizeOgShareKey(pathMatch[1]);
    return key || null;
  }

  const normalized = normalizeRoutePath(pathname);
  if (normalized === '/' || normalized === '/mua-nick') {
    const rawQuery = url.searchParams?.get('acc') || url.searchParams?.get('nick') || '';
    const key = normalizeOgShareKey(rawQuery);
    return key || null;
  }

  return null;
}

export function parseAccountGameName(rawGame) {
  if (!rawGame) return '';
  const str = String(rawGame).trim();
  if (!str) return '';
  try {
    const parsed = JSON.parse(str);
    if (parsed && typeof parsed === 'object' && parsed.name) {
      return String(parsed.name).trim();
    }
  } catch {
    // Plain text game name
  }
  return str;
}

export function resolveAccountOgImage(rawCover, siteOrigin = SITE_ORIGIN) {
  const cover = String(rawCover || '').trim();
  if (!cover || /^data:/i.test(cover)) return DEFAULT_OG_IMAGE;
  if (/^https?:\/\//i.test(cover)) return cover;
  if (cover.startsWith('/')) return `${siteOrigin}${cover}`;
  return DEFAULT_OG_IMAGE;
}

function formatVndPrice(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return '';
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(num))}đ`;
}

function truncateText(text, maxLen) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen).trimEnd()}…`;
}

export function inferImageMimeFromUrl(url) {
  const clean = String(url || '').split(/[?#]/)[0].toLowerCase();
  if (clean.endsWith('.png')) return 'image/png';
  if (clean.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

export function shortHashHex(input) {
  const str = String(input || '');
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function computeOgProxyDimensions(width, height, maxWidth = OG_PROXY_MAX_WIDTH) {
  const w = Number(width);
  const h = Number(height);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
    return { width: 1200, height: 900 };
  }
  if (w <= maxWidth) {
    return { width: Math.round(w), height: Math.round(h) };
  }
  return {
    width: maxWidth,
    height: Math.max(1, Math.round((h * maxWidth) / w)),
  };
}

export function buildAccountOgImageProxyUrl(shareKey, coverUrl, _mimeType, siteOrigin = SITE_ORIGIN) {
  if (!coverUrl || coverUrl === DEFAULT_OG_IMAGE) {
    return DEFAULT_OG_IMAGE;
  }
  const cleanKey = normalizeOgShareKey(shareKey);
  if (!cleanKey) return DEFAULT_OG_IMAGE;
  const base = String(siteOrigin || SITE_ORIGIN).replace(/\/+$/, '');
  return `${base}/og-acc/${encodeURIComponent(cleanKey)}--j2-${shortHashHex(coverUrl)}.jpg`;
}

export function probeImageDimensionsFromBytes(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A, IHDR width/height at offsets 16..23 (big-endian)
  if (
    bytes.length >= 24 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const width = view.getUint32(16, false);
    const height = view.getUint32(20, false);
    if (width > 0 && height > 0) {
      return { width, height, mimeType: 'image/png' };
    }
    return null;
  }

  // WebP: RIFF....WEBP
  if (
    bytes.length >= 30 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    const chunk = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
    if (chunk === 'VP8X' && bytes.length >= 30) {
      const width = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
      const height = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
      if (width > 0 && height > 0) return { width, height, mimeType: 'image/webp' };
      return null;
    }
    if (chunk === 'VP8 ' && bytes.length >= 30) {
      if (bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
        const width = (bytes[26] | (bytes[27] << 8)) & 0x3fff;
        const height = (bytes[28] | (bytes[29] << 8)) & 0x3fff;
        if (width > 0 && height > 0) return { width, height, mimeType: 'image/webp' };
      }
      return null;
    }
    if (chunk === 'VP8L' && bytes.length >= 25 && bytes[20] === 0x2f) {
      const b1 = bytes[21];
      const b2 = bytes[22];
      const b3 = bytes[23];
      const b4 = bytes[24];
      const width = 1 + (((b2 & 0x3f) << 8) | b1);
      const height = 1 + (((b4 & 0x0f) << 10) | (b3 << 2) | ((b2 & 0xc0) >> 6));
      if (width > 0 && height > 0) return { width, height, mimeType: 'image/webp' };
      return null;
    }
    return null;
  }

  // JPEG: FF D8 ... SOF marker (C0..CF excluding C4, C8, CC)
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let offset = 2;
    while (offset + 8 < bytes.length) {
      if (bytes[offset] !== 0xff) {
        offset += 1;
        continue;
      }
      while (offset < bytes.length && bytes[offset] === 0xff) {
        offset += 1;
      }
      if (offset >= bytes.length) break;
      const marker = bytes[offset];
      offset += 1;
      if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) {
        continue;
      }
      if (offset + 1 >= bytes.length) break;
      const segLen = (bytes[offset] << 8) | bytes[offset + 1];
      if (segLen < 2) break;
      const isSof =
        marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (isSof && offset + 6 < bytes.length) {
        const height = (bytes[offset + 3] << 8) | bytes[offset + 4];
        const width = (bytes[offset + 5] << 8) | bytes[offset + 6];
        if (width > 0 && height > 0) {
          return { width, height, mimeType: 'image/jpeg' };
        }
        return null;
      }
      offset += segLen;
    }
  }

  return null;
}

export async function probeAccountOgImageMeta(imageUrl, env, fetchImpl = fetch) {
  if (!imageUrl || imageUrl === DEFAULT_OG_IMAGE) {
    return { imageType: 'image/jpeg', imageWidth: 1200, imageHeight: 630 };
  }

  const fallback = {
    imageType: inferImageMimeFromUrl(imageUrl),
    imageWidth: 1200,
    imageHeight: 900,
  };

  try {
    let bytes = null;

    if (imageUrl.startsWith(CDN_ORIGIN) && typeof env?.MTC_CDN?.get === 'function') {
      const r2Key = decodeURIComponent(imageUrl.slice(CDN_ORIGIN.length).split(/[?#]/)[0]);
      if (r2Key) {
        const obj = await env.MTC_CDN.get(r2Key, {
          range: { offset: 0, length: OG_IMAGE_PROBE_BYTES },
        });
        if (obj && typeof obj.arrayBuffer === 'function') {
          bytes = new Uint8Array(await obj.arrayBuffer());
        }
      }
    } else if (/^https?:\/\//i.test(imageUrl)) {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timeoutId = controller
        ? setTimeout(() => controller.abort(), OG_IMAGE_PROBE_TIMEOUT_MS)
        : null;
      try {
        const res = await fetchImpl(imageUrl, {
          headers: { Range: `bytes=0-${OG_IMAGE_PROBE_BYTES - 1}` },
          ...(controller ? { signal: controller.signal } : {}),
        });
        if (res.ok && typeof res.arrayBuffer === 'function') {
          const buf = await res.arrayBuffer();
          bytes = new Uint8Array(buf.byteLength > OG_IMAGE_PROBE_BYTES ? buf.slice(0, OG_IMAGE_PROBE_BYTES) : buf);
        }
      } finally {
        if (timeoutId !== null) clearTimeout(timeoutId);
      }
    }

    if (bytes) {
      const probed = probeImageDimensionsFromBytes(bytes);
      if (probed) {
        return {
          imageType: probed.mimeType,
          imageWidth: probed.width,
          imageHeight: probed.height,
        };
      }
    }
  } catch {
    // Keep fallback metadata
  }

  return fallback;
}

export function isAccountInstallmentEnabled(acc) {
  if (!acc || typeof acc !== 'object') return false;
  if (acc.is_sold) return false;
  if (acc.stock !== undefined && acc.stock !== null && Number(acc.stock) <= 0) return false;

  const price = Number(acc.price);
  if (!Number.isFinite(price) || price <= 0) return false;

  let cfg = acc.installmentConfig ?? acc.installment ?? null;
  if (cfg === null && typeof acc.game === 'string') {
    const trimmed = acc.game.trim();
    if (trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed && typeof parsed === 'object') {
          cfg = parsed.installment ?? null;
        }
      } catch {
        cfg = null;
      }
    }
  } else if (cfg === null && acc.game && typeof acc.game === 'object') {
    cfg = acc.game.installment ?? null;
  }

  if (!cfg || typeof cfg !== 'object' || !cfg.enabled) return false;

  const downType = cfg.downPaymentType === 'percent' ? 'percent' : cfg.downPaymentType === 'vnd' ? 'vnd' : null;
  if (!downType) return false;

  const downVal = Number(cfg.downPaymentValue);
  const maxMonths = Number(cfg.maxMonths);
  const interestRate = Number(cfg.monthlyInterestRate);

  if (cfg.downPaymentValue === null || cfg.downPaymentValue === undefined || cfg.downPaymentValue === '' || typeof cfg.downPaymentValue === 'boolean') return false;
  if (!Number.isFinite(downVal) || downVal < 0) return false;
  if (downType === 'percent' && downVal >= 100) return false;

  const resolvedDown = downType === 'percent' ? Math.round((price * downVal) / 100) : Math.round(downVal);
  if (!Number.isFinite(resolvedDown) || resolvedDown >= price) return false;

  if (!Number.isInteger(maxMonths) || maxMonths < 1 || maxMonths > 60) return false;
  if (cfg.monthlyInterestRate === null || cfg.monthlyInterestRate === undefined || cfg.monthlyInterestRate === '' || typeof cfg.monthlyInterestRate === 'boolean') return false;
  if (!Number.isFinite(interestRate) || interestRate < 0 || interestRate > 100) return false;

  return true;
}

export function buildAccountOgMeta(acc, rawKey, siteOrigin = SITE_ORIGIN, imageMeta = null) {
  const key = normalizeOgShareKey(acc?.code || rawKey);
  const canonicalPath = `/acc/${encodeURIComponent(key)}`;

  if (!acc) {
    return {
      canonicalPath,
      title: `Chi tiết tài khoản #${key} — Shop Tiến Gaming`,
      description: `Xem chi tiết hình ảnh, giá mua đứt và gói thuê tài khoản #${key} tại Shop Tiến Gaming.`,
      image: DEFAULT_OG_IMAGE,
      imageAlt: `Tài khoản #${key} — Shop Tiến Gaming`,
      imageType: 'image/jpeg',
      imageWidth: 1200,
      imageHeight: 630,
      isCustomImage: false,
    };
  }

  const isSold =
    Boolean(acc.is_sold) ||
    (acc.stock !== undefined && acc.stock !== null && Number(acc.stock) <= 0);
  const priceStr = formatVndPrice(acc.price);
  const rentStr = formatVndPrice(acc.rentPricePerHour);
  const cleanTitle = truncateText(acc.title || '', 55);
  const installmentSuffix = !isSold && isAccountInstallmentEnabled(acc) ? ' • Hỗ trợ trả góp' : '';

  const baseTitle = `Acc #${key}${priceStr ? ` (${priceStr})` : ''}`;
  const title = isSold
    ? `[Đã bán] ${baseTitle}`
    : rentStr
      ? `${baseTitle} - Thuê: ${rentStr}/Giờ${installmentSuffix}`
      : `${baseTitle}${installmentSuffix}`;

  const rawDesc = String(acc.description || '').replace(/\s+/g, ' ').trim();
  const fallbackDesc = String(acc.title || '').replace(/\s+/g, ' ').trim();
  const description = truncateText(
    rawDesc || fallbackDesc || `Xem chi tiết tài khoản #${key} tại Shop Tiến Gaming.`,
    190
  );
  const resolvedCover = resolveAccountOgImage(acc.coverImage, siteOrigin);
  const isCustomImage = resolvedCover !== DEFAULT_OG_IMAGE;
  const scaledDims = isCustomImage
    ? computeOgProxyDimensions(imageMeta?.imageWidth || 1200, imageMeta?.imageHeight || 900)
    : { width: 1200, height: 630 };
  const imageType = 'image/jpeg';
  const image = isCustomImage
    ? buildAccountOgImageProxyUrl(key, resolvedCover, 'image/jpeg', siteOrigin)
    : DEFAULT_OG_IMAGE;

  return {
    canonicalPath,
    title,
    description,
    image,
    imageAlt: cleanTitle ? `Acc #${key} — ${cleanTitle}` : `Tài khoản #${key} — Shop Tiến Gaming`,
    imageType,
    imageWidth: scaledDims.width,
    imageHeight: scaledDims.height,
    isCustomImage,
  };
}

function escapeIlikeExact(value) {
  return String(value).replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export async function fetchAccountForOg(shareKey, env, fetchImpl = fetch) {
  const cleanKey = normalizeOgShareKey(shareKey);
  if (!cleanKey) return null;

  const supaUrl = String(env?.SUPABASE_URL || env?.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const supaAnon = String(env?.SUPABASE_ANON_KEY || env?.VITE_SUPABASE_ANON_KEY || '').trim();
  if (!supaUrl || !supaAnon) return null;

  const headers = {
    apikey: supaAnon,
    Authorization: `Bearer ${supaAnon}`,
    Accept: 'application/json',
  };

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller
    ? setTimeout(() => controller.abort(), ACCOUNT_OG_FETCH_TIMEOUT_MS)
    : null;

  const pickMatch = (rows, field) => {
    if (!Array.isArray(rows) || rows.length === 0) return null;
    const lowerTarget = cleanKey.toLowerCase();
    const exact = rows.filter(
      (r) => normalizeOgShareKey(r?.[field]).toLowerCase() === lowerTarget
    );
    if (exact.length === 0) return null;
    return (
      exact.find(
        (r) => !r.is_sold && (r.stock === undefined || r.stock === null || Number(r.stock) > 0)
      ) || exact[0]
    );
  };

  try {
    const escaped = escapeIlikeExact(cleanKey);
    const codeUrl = `${supaUrl}/rest/v1/accounts?select=${PUBLIC_ACCOUNT_SELECT}&code=ilike.${encodeURIComponent(escaped)}&limit=5`;
    const codeRes = await fetchImpl(codeUrl, {
      headers,
      ...(controller ? { signal: controller.signal } : {}),
    });
    if (codeRes.ok) {
      const codeRows = await codeRes.json();
      const matchedByCode = pickMatch(codeRows, 'code');
      if (matchedByCode) return matchedByCode;
    }

    const idUrl = `${supaUrl}/rest/v1/accounts?select=${PUBLIC_ACCOUNT_SELECT}&id=eq.${encodeURIComponent(cleanKey)}&limit=1`;
    const idRes = await fetchImpl(idUrl, {
      headers,
      ...(controller ? { signal: controller.signal } : {}),
    });
    if (idRes.ok) {
      const idRows = await idRes.json();
      return pickMatch(idRows, 'id');
    }

    return null;
  } catch {
    return null;
  } finally {
    if (timeoutId !== null) clearTimeout(timeoutId);
  }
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

  let meta = getRouteOgMeta(url.pathname);
  if (!meta) {
    const accountShareKey = extractAccountShareKeyFromUrl(url);
    if (accountShareKey) {
      const acc = await fetchAccountForOg(accountShareKey, context.env);
      const resolvedImage = acc ? resolveAccountOgImage(acc.coverImage, SITE_ORIGIN) : DEFAULT_OG_IMAGE;
      const imageMeta =
        acc && resolvedImage !== DEFAULT_OG_IMAGE
          ? await probeAccountOgImageMeta(resolvedImage, context.env)
          : null;
      meta = buildAccountOgMeta(acc, accountShareKey, SITE_ORIGIN, imageMeta);
    }
  }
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
    let rewriter = new HTMLRewriter()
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
      .on('meta[name="twitter:image"]', setAttrHandler('content', meta.image));

    if (meta.imageType) {
      rewriter = rewriter.on('meta[property="og:image:type"]', setAttrHandler('content', meta.imageType));
    }
    if (meta.imageWidth) {
      rewriter = rewriter.on('meta[property="og:image:width"]', setAttrHandler('content', String(meta.imageWidth)));
    }
    if (meta.imageHeight) {
      rewriter = rewriter.on('meta[property="og:image:height"]', setAttrHandler('content', String(meta.imageHeight)));
    }

    return rewriter.transform(response);
  } catch {
    return response;
  }
}
