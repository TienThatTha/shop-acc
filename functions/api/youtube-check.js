/**
 * Cloudflare Pages Function: POST /api/youtube-check
 * Verifies a YouTube video's playability, exact duration (<= 7 min), and title/channel moderation
 * BEFORE creating a PayOS QR code on DonateLiveScreen.
 * Optional env.YOUTUBE_API_KEY uses official YouTube Data API v3 first, with watch-page + InnerTube fallbacks.
 */

import {
  YOUTUBE_SONG_BLOCKED_ERROR,
  extractBlockedVideoIds,
  extractYouTubeVideoId,
  formatDurationMMSS,
  isYouTubeVideoBlocked,
  normalizeYouTubeUrl,
  validateYouTubeSongMetadata,
} from '../../src/utils/youtubeSongFilter.js';

const CORS_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function parseIso8601Duration(iso) {
  const m = String(iso || '').match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i);
  if (!m) return 0;
  const h = Number(m[1] || 0);
  const min = Number(m[2] || 0);
  const sec = Number(m[3] || 0);
  return h * 3600 + min * 60 + sec;
}

function extractJsonObjectAfter(text, marker) {
  const idx = text.indexOf(marker);
  if (idx === -1) return null;
  const start = text.indexOf('{', idx + marker.length);
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        try {
          return JSON.parse(text.slice(start, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

function parsePlayerResponse(videoId, data) {
  if (!data || typeof data !== 'object') return null;
  const vd = data.videoDetails || {};
  const ps = data.playabilityStatus || {};
  const micro = data.microformat?.playerMicroformatRenderer || {};
  const status = String(ps.status || '').toUpperCase();
  const reason = String(ps.reason || '').trim();

  if (status === 'ERROR' || status === 'UNPLAYABLE') {
    return {
      videoId,
      playable: false,
      unplayableReason: reason || 'Video YouTube không tồn tại hoặc không khả dụng.',
    };
  }
  if (status === 'LOGIN_REQUIRED') {
    const isAge = /age|tuổi|confirm your age/i.test(reason);
    const isBot = /bot|sign in to confirm/i.test(reason);
    if (isBot) {
      return null; // Datacenter bot-check -> try next fallback
    }
    return {
      videoId,
      playable: false,
      isAgeRestricted: isAge,
      unplayableReason: isAge
        ? 'Video bị giới hạn độ tuổi (18+) nên không được phép phát trên Live.'
        : 'Video YouTube ở chế độ riêng tư hoặc yêu cầu đăng nhập.',
    };
  }

  const title = String(vd.title || micro.title?.simpleText || '').trim();
  const channelTitle = String(vd.author || micro.ownerChannelName || '').trim();
  const durationSeconds = Number(vd.lengthSeconds || micro.lengthSeconds || 0);
  const isLiveNow =
    vd.isLive === true ||
    micro.liveBroadcastDetails?.isLiveNow === true ||
    (vd.isLiveContent === true && durationSeconds === 0);
  const isFamilySafe = micro.isFamilySafe !== false;

  if (!title && durationSeconds <= 0) return null;

  return {
    videoId,
    playable: status === 'OK' || (!status && durationSeconds > 0),
    title,
    channelTitle,
    durationSeconds,
    isLive: isLiveNow,
    isFamilySafe,
    isAgeRestricted: !isFamilySafe,
    thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
  };
}

async function fetchViaDataApi(videoId, apiKey) {
  if (!apiKey) return null;
  const url = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,status&id=${encodeURIComponent(videoId)}&key=${encodeURIComponent(apiKey)}`;
  const resp = await fetch(url, { signal: AbortSignal.timeout(6000) });
  if (!resp.ok) return null;
  const data = await resp.json();
  const item = Array.isArray(data?.items) ? data.items[0] : null;
  if (!item) {
    return {
      videoId,
      playable: false,
      unplayableReason: 'Không tìm thấy video YouTube (có thể đã bị xóa hoặc đặt riêng tư).',
    };
  }
  const snippet = item.snippet || {};
  const details = item.contentDetails || {};
  const st = item.status || {};
  const privacy = String(st.privacyStatus || '').toLowerCase();
  const isLive = snippet.liveBroadcastContent === 'live' || snippet.liveBroadcastContent === 'upcoming';
  const isAgeRestricted = details.contentRating?.ytRating === 'ytAgeRestricted';
  const durationSeconds = parseIso8601Duration(details.duration);

  return {
    videoId,
    playable: privacy === 'public' || privacy === 'unlisted',
    unplayableReason: privacy === 'private' ? 'Video YouTube đang ở chế độ riêng tư.' : '',
    title: String(snippet.title || '').trim(),
    channelTitle: String(snippet.channelTitle || '').trim(),
    durationSeconds,
    isLive,
    isFamilySafe: !isAgeRestricted,
    isAgeRestricted,
    thumbnailUrl: snippet.thumbnails?.medium?.url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
  };
}

async function fetchViaWatchPage(videoId) {
  const resp = await fetch(`https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&hl=vi&bpctr=9999999999`, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      'Accept-Language': 'vi-VN,vi;q=0.9,en;q=0.8',
      Cookie: 'CONSENT=YES+cb.20210328-17-p0.en+FX+667',
    },
    signal: AbortSignal.timeout(6500),
  });
  if (!resp.ok) return null;
  const html = await resp.text();
  const playerResp =
    extractJsonObjectAfter(html, 'var ytInitialPlayerResponse =') ||
    extractJsonObjectAfter(html, 'ytInitialPlayerResponse =');
  return parsePlayerResponse(videoId, playerResp);
}

async function fetchViaInnerTube(videoId) {
  const clients = [
    { clientName: 'ANDROID_VR', clientVersion: '1.60.19', hl: 'vi', gl: 'VN' },
    { clientName: 'IOS', clientVersion: '19.29.1', deviceModel: 'iPhone16,2', hl: 'vi', gl: 'VN' },
  ];
  for (const client of clients) {
    try {
      const resp = await fetch('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ context: { client }, videoId }),
        signal: AbortSignal.timeout(5500),
      });
      if (!resp.ok) continue;
      const data = await resp.json();
      const parsed = parsePlayerResponse(videoId, data);
      if (parsed) return parsed;
    } catch {
      // try next client
    }
  }
  return null;
}

async function fetchBlockedVideoIds(env) {
  const sbUrl = String(env?.SUPABASE_URL || env?.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const sbKey = String(env?.SUPABASE_ANON_KEY || env?.VITE_SUPABASE_ANON_KEY || '').trim();
  if (!sbUrl || !sbKey) return null;
  try {
    const resp = await fetch(
      `${sbUrl}/rest/v1/site_config?id=eq.youtube_blocked_songs&select=value`,
      {
        headers: {
          apikey: sbKey,
          Authorization: `Bearer ${sbKey}`,
        },
        signal: AbortSignal.timeout(2500),
      }
    );
    if (!resp.ok) return null;
    const rows = await resp.json();
    const val = Array.isArray(rows) ? rows[0]?.value : null;
    return extractBlockedVideoIds(val);
  } catch {
    return null;
  }
}

export async function onRequestOptions() {
  return new Response('ok', { status: 200, headers: CORS_HEADERS });
}

export async function onRequestPost(context) {
  const { request, env } = context;

  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ ok: false, error: 'Dữ liệu JSON không hợp lệ.' }), {
      status: 400,
      headers: CORS_HEADERS,
    });
  }

  const videoId = extractYouTubeVideoId(body?.url);
  if (!videoId) {
    return new Response(
      JSON.stringify({ ok: false, error: 'Link YouTube không hợp lệ. Vui lòng dán link youtube.com hoặc youtu.be.' }),
      { status: 200, headers: CORS_HEADERS }
    );
  }

  const blockedIds = await fetchBlockedVideoIds(env);
  if (isYouTubeVideoBlocked(videoId, blockedIds)) {
    return new Response(
      JSON.stringify({ ok: false, blocked: true, error: YOUTUBE_SONG_BLOCKED_ERROR }),
      { status: 200, headers: CORS_HEADERS }
    );
  }

  let meta = null;
  try {
    meta = await fetchViaDataApi(videoId, env?.YOUTUBE_API_KEY);
  } catch {
    meta = null;
  }
  if (!meta) {
    try {
      meta = await fetchViaWatchPage(videoId);
    } catch {
      meta = null;
    }
  }
  if (!meta) {
    try {
      meta = await fetchViaInnerTube(videoId);
    } catch {
      meta = null;
    }
  }

  if (!meta) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: 'Không thể xác minh thời lượng video YouTube lúc này. Vui lòng thử lại hoặc đổi link khác.',
      }),
      { status: 200, headers: CORS_HEADERS }
    );
  }

  const check = validateYouTubeSongMetadata(meta);
  if (!check.ok) {
    const isTitleBlocked = /tên bài hát|nội dung không phù hợp|đường link|số điện thoại/i.test(check.error || '');
    const durSec = Math.max(0, Math.floor(Number(meta.durationSeconds) || 0));
    const preview = meta.title
      ? {
          videoId,
          title: isTitleBlocked ? 'Video bị chặn do tiêu đề không phù hợp' : String(meta.title || '').trim(),
          channelTitle: isTitleBlocked ? '' : String(meta.channelTitle || '').trim(),
          durationSeconds: durSec,
          durationText: durSec > 0 ? formatDurationMMSS(durSec) : '',
          isLive: meta.isLive === true,
          thumbnailUrl: meta.thumbnailUrl || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        }
      : null;
    return new Response(JSON.stringify({ ok: false, error: check.error, ...(preview ? { preview } : {}) }), {
      status: 200,
      headers: CORS_HEADERS,
    });
  }

  return new Response(
    JSON.stringify({
      ok: true,
      videoId,
      url: normalizeYouTubeUrl(videoId),
      title: meta.title,
      channelTitle: meta.channelTitle || '',
      durationSeconds: Math.floor(Number(meta.durationSeconds)),
      durationText: formatDurationMMSS(meta.durationSeconds),
      thumbnailUrl: meta.thumbnailUrl || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    }),
    { status: 200, headers: CORS_HEADERS }
  );
}
