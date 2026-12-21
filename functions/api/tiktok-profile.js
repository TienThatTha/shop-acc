/**
 * Cloudflare Pages Function: GET/POST /api/tiktok-profile
 * Fetches public TikTok profile metadata (nickname + avatar) for an exact @handle or TikTok URL,
 * and safely resolves vt.tiktok.com / vm.tiktok.com short links without storing anything in Supabase.
 * Fails softly with { ok: true, found: false } whenever TikTok does not return public profile data.
 */

import { extractTikTokUsername } from '../../src/utils/donatePaymentHelpers.js';
import {
  isAllowedTikTokUrl,
  isValidTikTokHandle,
  parseTikTokProfileHtml,
} from '../../src/utils/tiktokProfileParser.js';

const BASE_CORS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

const FETCH_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7',
};

function jsonResponse(payload, cacheControl = 'no-store') {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: {
      ...BASE_CORS,
      'Cache-Control': cacheControl,
    },
  });
}

async function fetchWithTimeout(url, timeoutMs = 4500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      headers: FETCH_HEADERS,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function resolveProfileByHandle(handle) {
  if (!isValidTikTokHandle(handle)) return null;
  const targetUrl = `https://www.tiktok.com/@${encodeURIComponent(handle)}`;
  if (!isAllowedTikTokUrl(targetUrl)) return null;
  const resp = await fetchWithTimeout(targetUrl, 4500);
  if (!resp || !resp.ok) return null;
  const html = await resp.text();
  if (!html) return null;
  return parseTikTokProfileHtml(html, handle);
}

async function handleLookup(rawInput) {
  const input = String(rawInput || '').trim();
  if (!input) {
    return jsonResponse({ ok: false, found: false });
  }

  const parsed = extractTikTokUsername(input);
  try {
    if (parsed.isShortUrl) {
      const normalizedShort = /^https?:\/\//i.test(input) ? input : `https://${input}`;
      if (!isAllowedTikTokUrl(normalizedShort)) {
        return jsonResponse({ ok: false, found: false });
      }
      const shortResp = await fetchWithTimeout(normalizedShort, 4000);
      if (!shortResp || !shortResp.ok) {
        return jsonResponse({ ok: true, found: false });
      }
      const finalUrl = String(shortResp.url || '');
      if (!isAllowedTikTokUrl(finalUrl)) {
        return jsonResponse({ ok: true, found: false });
      }
      const resolved = extractTikTokUsername(finalUrl);
      if (!resolved.uid || !isValidTikTokHandle(resolved.display)) {
        return jsonResponse({ ok: true, found: false });
      }
      const shortHtml = await shortResp.text();
      let profile = parseTikTokProfileHtml(shortHtml, resolved.display);
      if (!profile) {
        profile = await resolveProfileByHandle(resolved.display);
      }
      if (!profile) {
        return jsonResponse({ ok: true, found: false });
      }
      return jsonResponse({ ok: true, found: true, profile }, 'public, max-age=300');
    }

    const handle = parsed.display;
    if (!isValidTikTokHandle(handle)) {
      return jsonResponse({ ok: false, found: false });
    }
    const profile = await resolveProfileByHandle(handle);
    if (!profile) {
      return jsonResponse({ ok: true, found: false });
    }
    return jsonResponse({ ok: true, found: true, profile }, 'public, max-age=300');
  } catch {
    return jsonResponse({ ok: true, found: false });
  }
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: BASE_CORS });
}

export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  return handleLookup(url.searchParams.get('u') || '');
}

export async function onRequestPost({ request }) {
  let body = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  return handleLookup(body?.input || body?.handle || body?.url || '');
}
