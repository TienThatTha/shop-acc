/**
 * Cloudflare Pages Function: GET/HEAD /og-acc/:slug
 * Serves account cover images from the primary origin (`shoptiengaming.com`)
 * directly via R2 binding (`MTC_CDN`) or upstream proxy, ensuring social link
 * crawlers (Messenger, Facebook, Zalo, Telegram, Discord) reliably fetch previews.
 */

import {
  DEFAULT_OG_IMAGE,
  SITE_ORIGIN,
  fetchAccountForOg,
  inferImageMimeFromUrl,
  resolveAccountOgImage,
} from '../_middleware.js';

const CDN_ORIGIN = 'https://cdn.shoptiengaming.com/';
const UPSTREAM_FETCH_TIMEOUT_MS = 5000;

export function parseOgAccImageSlug(rawSlug) {
  if (rawSlug === null || rawSlug === undefined) return null;
  let str = String(rawSlug).trim();
  if (!str) return null;

  // Strip image extension at the end
  str = str.replace(/\.(?:jpe?g|png|webp)$/i, '');
  if (!str) return null;

  // Strip cache-busting --<hash> suffix (use lastIndexOf so account codes may contain "--")
  const hashSepIdx = str.lastIndexOf('--');
  if (hashSepIdx > 0) {
    str = str.slice(0, hashSepIdx);
  }

  let decoded = str;
  try {
    decoded = decodeURIComponent(str);
  } catch {
    decoded = str;
  }

  const cleaned = decoded.trim().replace(/^#+/, '').trim();
  return cleaned || null;
}

function buildImageHeaders({ contentType, contentLength, etag }) {
  const headers = new Headers({
    'Content-Type': contentType || 'image/jpeg',
    'Cache-Control': 'public, max-age=86400',
    'Access-Control-Allow-Origin': '*',
    'X-Content-Type-Options': 'nosniff',
    'Accept-Ranges': 'bytes',
  });
  if (contentLength !== null && contentLength !== undefined && Number.isFinite(Number(contentLength))) {
    headers.set('Content-Length', String(contentLength));
  }
  if (etag) {
    headers.set('ETag', etag);
  }
  return headers;
}

async function serveFallbackImage(env, isHead) {
  if (env?.ASSETS && typeof env.ASSETS.fetch === 'function') {
    try {
      const assetRes = await env.ASSETS.fetch(new Request(DEFAULT_OG_IMAGE, { method: isHead ? 'HEAD' : 'GET' }));
      if (assetRes.ok) {
        const headers = buildImageHeaders({
          contentType: assetRes.headers.get('content-type') || 'image/jpeg',
          contentLength: assetRes.headers.get('content-length'),
          etag: assetRes.headers.get('etag'),
        });
        return new Response(isHead ? null : assetRes.body, { status: 200, headers });
      }
    } catch {
      // Fall through to redirect
    }
  }
  return Response.redirect(DEFAULT_OG_IMAGE, 302);
}

export async function onRequest(context) {
  const { request, env, params } = context;
  const method = String(request.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    return new Response('Method Not Allowed', { status: 405 });
  }
  const isHead = method === 'HEAD';

  const shareKey = parseOgAccImageSlug(params?.slug);
  if (!shareKey) {
    return serveFallbackImage(env, isHead);
  }

  try {
    const acc = await fetchAccountForOg(shareKey, env);
    const coverUrl = acc ? resolveAccountOgImage(acc.coverImage, SITE_ORIGIN) : DEFAULT_OG_IMAGE;

    if (!acc || coverUrl === DEFAULT_OG_IMAGE) {
      return serveFallbackImage(env, isHead);
    }

    // Branch 1: Read directly from bound Cloudflare R2 bucket (zero sub-domain hop)
    if (coverUrl.startsWith(CDN_ORIGIN) && env?.MTC_CDN) {
      const rawR2Key = coverUrl.slice(CDN_ORIGIN.length).split(/[?#]/)[0];
      let r2Key = rawR2Key;
      try {
        r2Key = decodeURIComponent(rawR2Key);
      } catch {
        r2Key = rawR2Key;
      }

      if (r2Key) {
        const obj =
          isHead && typeof env.MTC_CDN.head === 'function'
            ? await env.MTC_CDN.head(r2Key)
            : typeof env.MTC_CDN.get === 'function'
              ? await env.MTC_CDN.get(r2Key)
              : null;

        if (obj) {
          const headers = buildImageHeaders({
            contentType: obj.httpMetadata?.contentType || inferImageMimeFromUrl(coverUrl),
            contentLength: obj.size,
            etag: obj.httpEtag,
          });
          return new Response(isHead ? null : obj.body, { status: 200, headers });
        }
      }
    }

    // Branch 2: Proxy external cover image (e.g. i.ibb.co) through primary origin
    if (/^https?:\/\//i.test(coverUrl)) {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timeoutId = controller
        ? setTimeout(() => controller.abort(), UPSTREAM_FETCH_TIMEOUT_MS)
        : null;
      try {
        const upstreamRes = await fetch(coverUrl, {
          method: 'GET',
          ...(controller ? { signal: controller.signal } : {}),
        });
        if (upstreamRes.ok) {
          const headers = buildImageHeaders({
            contentType: upstreamRes.headers.get('content-type') || inferImageMimeFromUrl(coverUrl),
            contentLength: upstreamRes.headers.get('content-length'),
            etag: upstreamRes.headers.get('etag'),
          });
          if (isHead && upstreamRes.body && typeof upstreamRes.body.cancel === 'function') {
            try { await upstreamRes.body.cancel(); } catch { /* ignore */ }
          }
          return new Response(isHead ? null : upstreamRes.body, { status: 200, headers });
        }
      } finally {
        if (timeoutId !== null) clearTimeout(timeoutId);
      }
    }
  } catch {
    // Never return 500 to link preview crawlers
  }

  return serveFallbackImage(env, isHead);
}
