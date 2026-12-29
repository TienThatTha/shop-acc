/**
 * Cloudflare Pages Function: GET/HEAD /og-acc/:slug
 * Serves account cover images from the primary origin (`shoptiengaming.com`)
 * as compact progressive JPEGs (<= 280 KB target), cached permanently in R2
 * under `og-cache/`, so Messenger E2EE, WhatsApp, Zalo, Facebook, and Discord
 * reliably render rich preview thumbnails on every share.
 */

import {
  DEFAULT_OG_IMAGE,
  SITE_ORIGIN,
  fetchAccountForOg,
  inferImageMimeFromUrl,
  resolveAccountOgImage,
  shortHashHex,
} from '../_middleware.js';

const CDN_ORIGIN = 'https://cdn.shoptiengaming.com/';
const UPSTREAM_FETCH_TIMEOUT_MS = 5000;
const OPTIMIZER_PRIMARY_TIMEOUT_MS = 4500;
const OPTIMIZER_RETRY_TIMEOUT_MS = 3500;
export const MAX_OG_IMAGE_BYTES = 280 * 1024; // Safe ceiling for Messenger E2EE / WhatsApp / Zalo
const IMMUTABLE_CACHE_CONTROL = 'public, max-age=31536000, immutable';
const FALLBACK_CACHE_CONTROL = 'public, max-age=86400';

export function parseOgAccImageSlug(rawSlug) {
  if (rawSlug === null || rawSlug === undefined) return null;
  let str = String(rawSlug).trim();
  if (!str) return null;

  // Strip image extension at the end
  str = str.replace(/\.(?:jpe?g|png|webp)$/i, '');
  if (!str) return null;

  // Strip cache-busting --<hash> or --j2-<hash> suffix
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

export function buildOptimizedJpegUrl(sourceUrl, width = 1200, quality = 75) {
  return `https://wsrv.nl/?url=${encodeURIComponent(sourceUrl)}&w=${width}&we&q=${quality}&output=jpg&il`;
}

function isValidJpegBytes(bytes) {
  return (
    bytes instanceof Uint8Array &&
    bytes.byteLength >= 512 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8
  );
}

async function fetchUrlBytesWithTimeout(url, timeoutMs, fetchImpl = fetch) {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetchImpl(url, {
      method: 'GET',
      ...(controller ? { signal: controller.signal } : {}),
    });
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    return new Uint8Array(buf);
  } catch {
    return null;
  } finally {
    if (timeoutId !== null) clearTimeout(timeoutId);
  }
}

export async function fetchOptimizedJpegBytes(sourceUrl, fetchImpl = fetch) {
  const primaryBytes = await fetchUrlBytesWithTimeout(
    buildOptimizedJpegUrl(sourceUrl, 1200, 75),
    OPTIMIZER_PRIMARY_TIMEOUT_MS,
    fetchImpl
  );
  if (!isValidJpegBytes(primaryBytes)) return null;
  if (primaryBytes.byteLength <= MAX_OG_IMAGE_BYTES) return primaryBytes;

  const retryBytes = await fetchUrlBytesWithTimeout(
    buildOptimizedJpegUrl(sourceUrl, 960, 66),
    OPTIMIZER_RETRY_TIMEOUT_MS,
    fetchImpl
  );
  if (isValidJpegBytes(retryBytes) && retryBytes.byteLength < primaryBytes.byteLength) {
    return retryBytes;
  }
  return primaryBytes;
}

function buildImageHeaders({ contentType, contentLength, etag, cacheControl = FALLBACK_CACHE_CONTROL }) {
  const headers = new Headers({
    'Content-Type': contentType || 'image/jpeg',
    'Cache-Control': cacheControl,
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
      const assetRes = await env.ASSETS.fetch(
        new Request(DEFAULT_OG_IMAGE, { method: isHead ? 'HEAD' : 'GET' })
      );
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

    const cacheKey = `og-cache/j2-${shortHashHex(coverUrl)}.jpg`;

    // Tier 1: Serve pre-optimized compact JPEG straight from R2 cache (~15 ms)
    if (env?.MTC_CDN) {
      try {
        const cachedObj =
          isHead && typeof env.MTC_CDN.head === 'function'
            ? await env.MTC_CDN.head(cacheKey)
            : typeof env.MTC_CDN.get === 'function'
              ? await env.MTC_CDN.get(cacheKey)
              : null;
        if (cachedObj) {
          const headers = buildImageHeaders({
            contentType: cachedObj.httpMetadata?.contentType || 'image/jpeg',
            contentLength: cachedObj.size,
            etag: cachedObj.httpEtag,
            cacheControl: IMMUTABLE_CACHE_CONTROL,
          });
          return new Response(isHead ? null : cachedObj.body, { status: 200, headers });
        }
      } catch {
        // Proceed to source / optimizer
      }
    }

    // Tier 2: Check original R2 object — serve directly if already a compact JPEG <= 280 KB
    let origR2Obj = null;
    if (coverUrl.startsWith(CDN_ORIGIN) && env?.MTC_CDN) {
      const rawR2Key = coverUrl.slice(CDN_ORIGIN.length).split(/[?#]/)[0];
      let r2Key = rawR2Key;
      try {
        r2Key = decodeURIComponent(rawR2Key);
      } catch {
        r2Key = rawR2Key;
      }

      if (r2Key) {
        try {
          origR2Obj =
            isHead && typeof env.MTC_CDN.head === 'function'
              ? await env.MTC_CDN.head(r2Key)
              : typeof env.MTC_CDN.get === 'function'
                ? await env.MTC_CDN.get(r2Key)
                : null;
          if (origR2Obj) {
            const origType = String(origR2Obj.httpMetadata?.contentType || inferImageMimeFromUrl(coverUrl)).toLowerCase();
            if (origType === 'image/jpeg' && Number(origR2Obj.size) > 0 && Number(origR2Obj.size) <= MAX_OG_IMAGE_BYTES) {
              const headers = buildImageHeaders({
                contentType: 'image/jpeg',
                contentLength: origR2Obj.size,
                etag: origR2Obj.httpEtag,
                cacheControl: IMMUTABLE_CACHE_CONTROL,
              });
              return new Response(isHead ? null : origR2Obj.body, { status: 200, headers });
            }
          }
        } catch {
          origR2Obj = null;
        }
      }
    }

    // Tier 3: Optimize to compact progressive JPEG (<= 280 KB target) & cache in R2 `og-cache/`
    const optimizedBytes = await fetchOptimizedJpegBytes(coverUrl);
    if (optimizedBytes) {
      if (typeof env?.MTC_CDN?.put === 'function') {
        try {
          await env.MTC_CDN.put(cacheKey, optimizedBytes, {
            httpMetadata: {
              contentType: 'image/jpeg',
              cacheControl: IMMUTABLE_CACHE_CONTROL,
            },
          });
        } catch {
          // Non-fatal if cache write fails
        }
      }
      const headers = buildImageHeaders({
        contentType: 'image/jpeg',
        contentLength: optimizedBytes.byteLength,
        cacheControl: IMMUTABLE_CACHE_CONTROL,
      });
      return new Response(isHead ? null : optimizedBytes, { status: 200, headers });
    }

    // Tier 4: Fallback to original R2 object or upstream proxy
    if (origR2Obj) {
      const headers = buildImageHeaders({
        contentType: origR2Obj.httpMetadata?.contentType || inferImageMimeFromUrl(coverUrl),
        contentLength: origR2Obj.size,
        etag: origR2Obj.httpEtag,
      });
      return new Response(isHead ? null : origR2Obj.body, { status: 200, headers });
    }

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
