import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import PayOS from 'npm:@payos/node@1.0.7'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const supabaseAdmin = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
)

const BANNED_TOKENS = new Set([
  'dm', 'dmm', 'vcl', 'vkl', 'vl', 'clmm', 'clm', 'cc', 'lon', 'cac', 'buoi',
  'dit', 'du', 'fuck', 'bitch', 'shit', 'kubet', 'sunwin', 'go88', 'hitclub',
  '789club', 'f8bet', 'jun88', 'hi88', 'shbet', 'new88', 'okvip', 'mb66', '8xbet'
]);

const BANNED_PHRASES = [
  'dit me', 'du ma', 'du me', 'mat day', 'oc cho', 'ngu nguc', 'cho chet',
  'me may', 'bo may', 'nha cai', 'tai xiu', 'ca do', 'ca cuoc', 'no hu',
  'xoc dia', 'ban dam', 'ma tuy', 'hang trang', 'tu tu', 'giet nguoi'
];

function stripAccents(str: string): string {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

const DONATE_MSG_BASE_MAX_LEN = 150;
const DONATE_MSG_BONUS_STEP_VND = 10000;
const DONATE_MSG_BONUS_CHARS_PER_STEP = 50;
const DONATE_MSG_HARD_CAP = 10000;

const CUSTOM_VOICE_MIN_AMOUNT = 10000;
const ALLOWED_TTS_VOICES = new Set([
  'hoaimy', 'namminh', 'gtts', 'tt_nu_vn', 'tt_nam_vn', 'hoaimy_hd', 'harper_vn', 'grant_vn',
  'grant_cskh', 'grant_narrator',
  'gpt_nova', 'gpt_shimmer', 'gpt_alloy', 'gpt_echo', 'gpt_onyx', 'gpt_fable', 'gpt_ash',
  'tt_jessie', 'tt_ghostface', 'tt_stitch', 'tt_rocket', 'tt_c3po', 'tt_chewbacca', 'tt_grinch',
  'tt_funny', 'tt_wizard', 'tt_opera', 'tt_lobby', 'tt_silly_sing', 'tt_glorious', 'tt_disney',
  'fx_chipmunk', 'fx_megaphone', 'fx_fan', 'fx_robot', 'fx_god', 'fx_demon',
  'davis_funny', 'nancy_funny', 'nancy_shy', 'loli_angry', 'loli_sad', 'phoebe_sad', 'derek_hype',
  'xiaoxiao_poem', 'chibi_cn', 'be_cute', 'tram_ngau', 'xiaoyou_loli', 'rap_nhanh', 'ba_lao',
  'ava_tay', 'andrew_us', 'ada_uk', 'ryan_uk', 'nanami_jp', 'masaru_jp', 'sunhi_kr', 'hyunsu_kr',
  'xiaoxiao_cn', 'yunfan_cn', 'hsiaochen_tw', 'premwadee_th', 'pattara_th',
  'vivienne_fr', 'remy_fr', 'seraphina_de', 'ximena_es', 'arjun_in',
  'hamed_dubai', 'giuseppe_it', 'ahmet_tr', 'perla_hk', 'thalita_br'
]);

function isPermanentAvatar(rawUrl: string): boolean {
  const u = String(rawUrl || '').trim();
  return u.includes('/storage/v1/object/public/tiktok-avatars/') && /^https?:\/\//i.test(u);
}

const YOUTUBE_SONG_MIN_AMOUNT = 5000;
const YOUTUBE_SONG_MAX_DURATION_SEC = 420;
const YT_VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const YT_URL_IN_TITLE_RE =
  /(?:https?:\/\/|www\.|t\.me\/|zalo\.me\/|fb\.com\/|bit\.ly\/|tinyurl\.com\/|\b[a-z0-9-]{2,}\.(?:com|net|org|vn|io|xyz|club|bet|vip|win|info|top|co|me)\b)/i;
const YT_PHONE_IN_TITLE_RE = /(?:\+?84|0)(?:[\s.\-_]*\d){8,10}\b/;

const YT_BANNED_ACCENTED_VN_TOKENS = new Set([
  'lồn', 'cặc', 'buồi', 'địt', 'đụ', 'đéo', 'đĩ', 'điếm',
]);
const YT_BANNED_ACCENTED_VN_PHRASES = [
  'vãi lồn', 'địt mẹ', 'đụ má', 'đụ mẹ', 'củ cặc', 'con cặc', 'cái lồn',
  'óc chó', 'mất dạy', 'chó chết', 'mẹ mày', 'bố mày', 'đồ chó', 'con đĩ',
  'làm đĩ', 'ngu ngục', 'chửi thề', 'nhạc chế tục', 'tiếng rên', 'tiếng hét',
  'clip nóng', 'lộ hàng', 'phản động', 'chống phá', 'kích dục', 'bán dâm',
  'ma túy', 'hàng trắng', 'tự tử', 'giết người',
];
const YT_BANNED_UNAMBIGUOUS_TOKENS = new Set([
  'dm', 'dmm', 'vcl', 'vkl', 'vl', 'clm', 'clmm', 'cc',
  'fuck', 'fucking', 'fucker', 'bitch', 'shit', 'cock', 'pussy',
  'porn', 'pornhub', 'hentai', 'xxx', 'jav', 'nsfw', 'sex',
  'earrape', 'screamer', 'jumpscare', 'moaning',
  'kubet', 'sunwin', 'go88', 'hitclub', '789club', 'f8bet', 'jun88',
  'hi88', 'shbet', 'new88', 'okvip', 'mb66', '8xbet',
]);
const YT_BANNED_RAW_UNACCENTED_TOKENS = new Set(['lon', 'cac', 'buoi', 'dit']);
const YT_BANNED_ASCII_PHRASES = [
  'dit me', 'du ma', 'du me', 'du con me', 'dit con me',
  'con cac', 'cai lon', 'vai lon', 'cu cac',
  'mat day', 'oc cho', 'ngu nguc', 'cho chet', 'me may', 'bo may',
  'nha cai', 'tai xiu', 'ca do', 'ca cuoc', 'no hu', 'xoc dia',
  'ban dam', 'ma tuy', 'hang trang', 'tu tu', 'giet nguoi',
  'ear rape', 'bass boosted 1000', 'tieng ren', 'tieng het',
  'clip nong', 'lo hang', 'phim sex', 'nhac che tuc',
  'phan dong', 'chong pha', '18+', '18 cong', 'kich duc',
];

function extractYouTubeVideoId(rawUrl: string): string {
  const raw = String(rawUrl || '').trim();
  if (!raw) return '';
  let candidate = raw;
  if (!/^https?:\/\//i.test(candidate)) {
    if (/^(?:www\.|m\.|music\.)?(?:youtube\.com|youtu\.be)\//i.test(candidate)) {
      candidate = `https://${candidate}`;
    } else {
      return '';
    }
  }
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return '';
  }
  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  let id = '';
  if (host === 'youtu.be') {
    id = parsed.pathname.split('/').filter(Boolean)[0] || '';
  } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
    const path = parsed.pathname || '';
    if (path === '/watch' || path === '/watch/') {
      id = parsed.searchParams.get('v') || '';
    } else {
      const m = path.match(/^\/(?:shorts|embed|live|v)\/([A-Za-z0-9_-]{11})(?:[/?#]|$)/);
      if (m) id = m[1];
    }
  } else {
    return '';
  }
  return YT_VIDEO_ID_RE.test(id) ? id : '';
}

function formatDurationMMSS(seconds: number): string {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function parseIso8601Duration(iso: string): number {
  const m = String(iso || '').match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i);
  if (!m) return 0;
  return Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0);
}

function extractJsonObjectAfter(text: string, marker: string): any {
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
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{') depth += 1;
    else if (ch === '}') {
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

function validateYouTubeTitleAndChannel(title: string, channelTitle = ''): { ok: boolean; error: string } {
  const cleanTitle = String(title || '').replace(/\s+/g, ' ').trim();
  const cleanChannel = String(channelTitle || '').replace(/\s+/g, ' ').trim();
  if (!cleanTitle) {
    return { ok: false, error: 'Không lấy được tên bài hát từ YouTube.' };
  }
  const combinedRaw = `${cleanTitle} ${cleanChannel}`.trim();
  if (YT_URL_IN_TITLE_RE.test(combinedRaw)) {
    return { ok: false, error: 'Tên bài hát hoặc kênh chứa đường link quảng cáo không phù hợp.' };
  }
  if (YT_PHONE_IN_TITLE_RE.test(combinedRaw)) {
    return { ok: false, error: 'Tên bài hát hoặc kênh chứa số điện thoại không phù hợp.' };
  }
  const nfcLower = combinedRaw.normalize('NFC').toLowerCase();
  const paddedNfc = ` ${nfcLower} `;
  for (const phrase of YT_BANNED_ACCENTED_VN_PHRASES) {
    if (paddedNfc.includes(phrase)) {
      return { ok: false, error: 'Tên bài hát hoặc kênh chứa nội dung không phù hợp trên sóng Live.' };
    }
  }
  const rawTokens = nfcLower.match(/[\p{L}\p{N}]+/gu) || [];
  for (const tok of rawTokens) {
    if (YT_BANNED_ACCENTED_VN_TOKENS.has(tok) || YT_BANNED_RAW_UNACCENTED_TOKENS.has(tok)) {
      return { ok: false, error: 'Tên bài hát hoặc kênh chứa nội dung không phù hợp trên sóng Live.' };
    }
  }
  const asciiNorm = stripAccents(nfcLower);
  const asciiCollapsed = asciiNorm.replace(/\b([a-z])(?:[.\-_*+]\s*([a-z])){1,6}\b/gi, (m) =>
    m.replace(/[.\-_*+\s]+/g, '')
  );
  const paddedAscii = ` ${asciiNorm} `;
  const paddedCollapsed = ` ${asciiCollapsed} `;
  for (const phrase of YT_BANNED_ASCII_PHRASES) {
    if (paddedAscii.includes(phrase) || paddedCollapsed.includes(phrase)) {
      return { ok: false, error: 'Tên bài hát hoặc kênh chứa nội dung không phù hợp trên sóng Live.' };
    }
  }
  const asciiTokens = asciiCollapsed.match(/[a-z0-9+]+/g) || [];
  for (const tok of asciiTokens) {
    if (YT_BANNED_UNAMBIGUOUS_TOKENS.has(tok)) {
      return { ok: false, error: 'Tên bài hát hoặc kênh chứa nội dung không phù hợp trên sóng Live.' };
    }
  }
  return { ok: true, error: '' };
}

function parseYouTubePlayerData(videoId: string, data: any): any {
  if (!data || typeof data !== 'object') return null;
  const vd = data.videoDetails || {};
  const ps = data.playabilityStatus || {};
  const micro = data.microformat?.playerMicroformatRenderer || {};
  const status = String(ps.status || '').toUpperCase();
  const reason = String(ps.reason || '').trim();
  if (status === 'ERROR' || status === 'UNPLAYABLE') {
    return { videoId, playable: false, unplayableReason: reason || 'Video YouTube không tồn tại hoặc không khả dụng.' };
  }
  if (status === 'LOGIN_REQUIRED') {
    const isAge = /age|tuổi|confirm your age/i.test(reason);
    const isBot = /bot|sign in to confirm/i.test(reason);
    if (isBot) return null;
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

async function verifyYouTubeSongServerSide(rawUrl: string): Promise<any> {
  const videoId = extractYouTubeVideoId(rawUrl);
  if (!videoId) {
    return { ok: false, error: 'Link YouTube không hợp lệ. Vui lòng dán link youtube.com hoặc youtu.be.' };
  }

  let meta: any = null;
  const ytApiKey = Deno.env.get('YOUTUBE_API_KEY') ?? '';
  if (ytApiKey) {
    try {
      const apiUrl = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,status&id=${encodeURIComponent(videoId)}&key=${encodeURIComponent(ytApiKey)}`;
      const resp = await fetch(apiUrl, { signal: AbortSignal.timeout(6000) });
      if (resp.ok) {
        const data = await resp.json();
        const item = Array.isArray(data?.items) ? data.items[0] : null;
        if (!item) {
          meta = { videoId, playable: false, unplayableReason: 'Không tìm thấy video YouTube (đã xóa hoặc riêng tư).' };
        } else {
          const snippet = item.snippet || {};
          const details = item.contentDetails || {};
          const st = item.status || {};
          const privacy = String(st.privacyStatus || '').toLowerCase();
          const isAge = details.contentRating?.ytRating === 'ytAgeRestricted';
          meta = {
            videoId,
            playable: privacy === 'public' || privacy === 'unlisted',
            unplayableReason: privacy === 'private' ? 'Video YouTube đang ở chế độ riêng tư.' : '',
            title: String(snippet.title || '').trim(),
            channelTitle: String(snippet.channelTitle || '').trim(),
            durationSeconds: parseIso8601Duration(details.duration),
            isLive: snippet.liveBroadcastContent === 'live' || snippet.liveBroadcastContent === 'upcoming',
            isFamilySafe: !isAge,
            isAgeRestricted: isAge,
            thumbnailUrl: snippet.thumbnails?.medium?.url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          };
        }
      }
    } catch { /* fallback below */ }
  }

  if (!meta) {
    try {
      const resp = await fetch(`https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&hl=vi&bpctr=9999999999`, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          'Accept-Language': 'vi-VN,vi;q=0.9,en;q=0.8',
          Cookie: 'CONSENT=YES+cb.20210328-17-p0.en+FX+667',
        },
        signal: AbortSignal.timeout(6500),
      });
      if (resp.ok) {
        const html = await resp.text();
        const playerData =
          extractJsonObjectAfter(html, 'var ytInitialPlayerResponse =') ||
          extractJsonObjectAfter(html, 'ytInitialPlayerResponse =');
        meta = parseYouTubePlayerData(videoId, playerData);
      }
    } catch { /* fallback below */ }
  }

  if (!meta) {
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
        const parsed = parseYouTubePlayerData(videoId, data);
        if (parsed) {
          meta = parsed;
          break;
        }
      } catch { /* try next */ }
    }
  }

  if (!meta) {
    return { ok: false, error: 'Không thể xác minh thời lượng video YouTube lúc này. Vui lòng thử lại hoặc đổi link khác.' };
  }
  if (meta.playable === false) {
    return { ok: false, error: meta.unplayableReason || 'Video YouTube riêng tư hoặc không khả dụng.' };
  }
  if (meta.isLive === true) {
    return { ok: false, error: 'Không hỗ trợ phát video livestream trực tiếp.' };
  }
  if (meta.isFamilySafe === false || meta.isAgeRestricted === true) {
    return { ok: false, error: 'Video bị giới hạn độ tuổi (18+) nên không được phép phát trên Live.' };
  }
  const dur = Math.floor(Number(meta.durationSeconds) || 0);
  if (dur <= 0) {
    return { ok: false, error: 'Không xác định được thời lượng video YouTube.' };
  }
  if (dur > YOUTUBE_SONG_MAX_DURATION_SEC) {
    return { ok: false, error: `Video dài ${formatDurationMMSS(dur)}, vượt giới hạn tối đa ${Math.floor(YOUTUBE_SONG_MAX_DURATION_SEC / 60)} phút.` };
  }
  const titleCheck = validateYouTubeTitleAndChannel(meta.title, meta.channelTitle);
  if (!titleCheck.ok) {
    return { ok: false, error: titleCheck.error };
  }
  return {
    ok: true,
    videoId,
    url: `https://www.youtube.com/watch?v=${videoId}`,
    title: String(meta.title || '').trim(),
    channelTitle: String(meta.channelTitle || '').trim(),
    durationSeconds: dur,
    durationText: formatDurationMMSS(dur),
    thumbnailUrl: meta.thumbnailUrl || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
  };
}

function getDonateMessageMaxLen(amount: number): number {
  const amt = Math.max(0, Math.floor(Number(amount) || 0));
  const steps = Math.floor(amt / DONATE_MSG_BONUS_STEP_VND);
  return Math.min(DONATE_MSG_HARD_CAP, DONATE_MSG_BASE_MAX_LEN + steps * DONATE_MSG_BONUS_CHARS_PER_STEP);
}

function isUsablePublicAvatar(rawUrl: string): boolean {
  const u = String(rawUrl || '').trim();
  if (!u || !/^https?:\/\//i.test(u)) return false;
  if (u.includes('api.dicebear.com') || u.includes('ui-avatars.com')) return false;
  const m = u.match(/[?&]x-expires=(\d+)/);
  if (m) {
    const exp = Number(m[1]);
    if (Number.isFinite(exp) && Date.now() / 1000 >= exp) return false;
  }
  return true;
}

function validateLiveDonateMessage(raw: string, maxLen = DONATE_MSG_BASE_MAX_LEN): { ok: boolean; cleaned: string; error?: string } {
  const cleaned = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return { ok: true, cleaned: '' };
  if (cleaned.length > maxLen) {
    return {
      ok: false,
      cleaned: '',
      error: `Lời nhắn tối đa ${maxLen} ký tự (mặc định 150 + 50 ký tự mỗi 10.000đ).`,
    };
  }
  if (/(https?:\/\/|www\.|t\.me\/|zalo\.me\/|fb\.com\/|\b[a-z0-9-]{2,}\.(com|net|org|vn|io|xyz|club|bet|vip|win|info|top|co|me)\b)/i.test(cleaned)) {
    return { ok: false, cleaned: '', error: 'Lời nhắn không được chứa liên kết website.' };
  }
  if (/(\+?84|0)(?:[\s.\-_]*\d){8,10}\b/.test(cleaned)) {
    return { ok: false, cleaned: '', error: 'Lời nhắn không được chứa số điện thoại.' };
  }
  if (/(.)\1{5,}/i.test(cleaned)) {
    return { ok: false, cleaned: '', error: 'Lời nhắn chứa ký tự lặp spam.' };
  }
  const norm = stripAccents(cleaned).toLowerCase();
  for (const phrase of BANNED_PHRASES) {
    if (` ${norm} `.includes(phrase)) {
      return { ok: false, cleaned: '', error: 'Lời nhắn chứa từ ngữ không phù hợp trên Live.' };
    }
  }
  const tokens = norm.match(/[a-z0-9]+/g) || [];
  for (const tok of tokens) {
    if (BANNED_TOKENS.has(tok)) {
      return { ok: false, cleaned: '', error: 'Lời nhắn chứa từ ngữ không phù hợp trên Live.' };
    }
  }
  return { ok: true, cleaned };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const body = await req.json()
    const {
      purpose,
      amount,
      userId,
      phone,
      returnUrl,
      cancelUrl,
      bonusAmount,
      voucherSpins,
      voucherCode,
      tiktokUid,
      nickname,
      avatarUrl,
      donateMessage,
      ttsVoice,
      youtubeUrl
    } = body

    if (purpose === 'youtube_preview') {
      const previewRes = await verifyYouTubeSongServerSide(String(youtubeUrl || ''));
      return new Response(JSON.stringify(previewRes), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200
      });
    }

    if (purpose === 'live_donate_wallet') {
      const authHeader = req.headers.get('Authorization') ?? '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      if (!token) {
        return new Response(
          JSON.stringify({ error: 'Vui lòng đăng nhập lại để ủng hộ bằng Ví Shop!' }),
          { status: 401, headers: corsHeaders }
        );
      }

      const { data: authData, error: authErr } = await supabaseAdmin.auth.getUser(token);
      const authUser = authData?.user;
      if (authErr || !authUser?.id) {
        return new Response(
          JSON.stringify({ error: 'Vui lòng đăng nhập lại để ủng hộ bằng Ví Shop!' }),
          { status: 401, headers: corsHeaders }
        );
      }

      const parsedAmount = Math.floor(Number(amount) || 0);
      const cleanUid = String(tiktokUid || '').trim().replace(/^@/, '').toLowerCase();
      const cleanNick = String(nickname || cleanUid).trim().slice(0, 80) || cleanUid;

      if (!cleanUid) {
        return new Response(JSON.stringify({ error: "Vui lòng nhập hoặc chọn @ID TikTok!" }), { status: 400, headers: corsHeaders });
      }
      if (parsedAmount < 5000) {
        return new Response(JSON.stringify({ error: "Số tiền Donate Live tối thiểu là 5.000đ!" }), { status: 400, headers: corsHeaders });
      }

      const maxMsgLen = getDonateMessageMaxLen(parsedAmount);
      const msgCheck = validateLiveDonateMessage(String(donateMessage || ''), maxMsgLen);
      if (!msgCheck.ok) {
        return new Response(JSON.stringify({ error: msgCheck.error || "Lời nhắn không hợp lệ!" }), { status: 400, headers: corsHeaders });
      }

      let verifiedYoutubeSong: any = null;
      const rawYoutubeUrl = String(youtubeUrl || '').trim();
      if (rawYoutubeUrl) {
        if (parsedAmount < YOUTUBE_SONG_MIN_AMOUNT) {
          return new Response(
            JSON.stringify({ error: `Yêu cầu mở nhạc YouTube áp dụng từ ${YOUTUBE_SONG_MIN_AMOUNT.toLocaleString('vi-VN')}đ trở lên!` }),
            { status: 400, headers: corsHeaders }
          );
        }
        const ytCheck = await verifyYouTubeSongServerSide(rawYoutubeUrl);
        if (!ytCheck.ok) {
          return new Response(JSON.stringify({ error: ytCheck.error || "Link YouTube không hợp lệ!" }), { status: 400, headers: corsHeaders });
        }
        verifiedYoutubeSong = {
          video_id: ytCheck.videoId,
          url: ytCheck.url,
          title: ytCheck.title,
          channel_title: ytCheck.channelTitle,
          duration_seconds: ytCheck.durationSeconds,
          thumbnail_url: ytCheck.thumbnailUrl,
        };
      }

      const rawVoice = String(ttsVoice || 'tt_nu_vn').trim().toLowerCase();
      const cleanVoice = (parsedAmount >= CUSTOM_VOICE_MIN_AMOUNT && ALLOWED_TTS_VOICES.has(rawVoice)) ? rawVoice : 'tt_nu_vn';

      let resolvedAvatarUrl = String(avatarUrl || '').trim();
      if (!isUsablePublicAvatar(resolvedAvatarUrl)) {
        resolvedAvatarUrl = '';
        try {
          const { data: gpRow } = await supabaseAdmin
            .from('game_players')
            .select('avatar_url')
            .eq('user_id', cleanUid)
            .maybeSingle();
          const gpAv = String(gpRow?.avatar_url || '').trim();
          if (isUsablePublicAvatar(gpAv)) {
            resolvedAvatarUrl = gpAv;
          }
        } catch (_e) { /* ignore */ }
      }

      const { data: userRow, error: userErr } = await supabaseAdmin
        .from('users')
        .select('*')
        .eq('id', authUser.id)
        .maybeSingle();
      if (userErr || !userRow) {
        return new Response(JSON.stringify({ error: 'Không tìm thấy tài khoản ví người dùng!' }), { status: 404, headers: corsHeaders });
      }

      const walletOrderCode = Number(String(Date.now()).slice(-9));
      const orderId = `WALLET_DNT_${walletOrderCode}`;
      const txId = `TX_WALLET_DNT_${walletOrderCode}`;
      const createdTs = Date.now();
      const now = new Date();
      const nowDateStr =
        now.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) +
        ' ' +
        now.toLocaleTimeString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });

      const userClient = createClient(
        Deno.env.get('SUPABASE_URL') ?? '',
        Deno.env.get('SUPABASE_ANON_KEY') ?? '',
        { global: { headers: { Authorization: `Bearer ${token}` } } }
      );

      const txData = {
        id: txId,
        user: userRow.name || userRow.phone || cleanNick,
        action: `Donate Live [@${cleanUid}]${verifiedYoutubeSong ? ' + Nhạc YT' : ''}`,
        amount: parsedAmount,
        date: nowDateStr,
        status: 'Thành công',
        type: 'live_donate',
        accDetails: {
          orderId,
          tiktokUid: cleanUid,
          nickname: cleanNick,
          message: msgCheck.cleaned,
          songTitle: verifiedYoutubeSong?.title || '',
          balanceAfter: Math.max(0, (Number(userRow.balance) || 0) - parsedAmount),
          fundAfter: Number(userRow.rentFund) || 0,
        },
      };

      const { data: rpcData, error: rpcErr } = await userClient.rpc('rpc_client_spend', {
        p_amount: parsedAmount,
        p_fund_amount: 0,
        p_tx_data: txData,
      });

      if (rpcErr || !rpcData?.success) {
        return new Response(
          JSON.stringify({ error: rpcData?.message || rpcErr?.message || 'Số dư ví không đủ!' }),
          { status: 400, headers: corsHeaders }
        );
      }

      const { error: gameOrderErr } = await supabaseAdmin
        .from('game_orders')
        .upsert([{
          id: orderId,
          user_id: cleanUid,
          nickname: cleanNick,
          web_user: authUser.id,
          package_id: 'live_bank_donate',
          package_name: 'Donate Live (Ví Shop)',
          price: parsedAmount,
          rewards: {
            purpose: 'live_donate',
            payment_method: 'wallet',
            order_code: walletOrderCode,
            transaction_ref: orderId,
            message: msgCheck.cleaned,
            tts_voice: cleanVoice,
            ...(verifiedYoutubeSong ? { youtube_song: verifiedYoutubeSong } : {}),
            avatar_url: resolvedAvatarUrl,
            web_user_id: authUser.id,
            created_ts: createdTs,
          },
          status: 'pending',
          notify: true,
          created_at: new Date().toISOString(),
        }], { onConflict: 'id' });

      if (gameOrderErr) {
        console.error('Lỗi tạo game_orders live_donate_wallet:', gameOrderErr);
        const { data: latestUser } = await supabaseAdmin
          .from('users')
          .select('balance')
          .eq('id', authUser.id)
          .maybeSingle();
        if (latestUser) {
          await supabaseAdmin
            .from('users')
            .update({ balance: (Number(latestUser.balance) || 0) + parsedAmount })
            .eq('id', authUser.id);
        }
        return new Response(
          JSON.stringify({ error: 'Không thể gửi lệnh lên Live, tiền đã được hoàn lại ví!' }),
          { status: 500, headers: corsHeaders }
        );
      }

      // Cập nhật tức thì bảng Top 5 & lịch sử gần nhất trên site_config (hoạt động 24/7 kể cả khi PC tắt)
      try {
        const { data: cfgRow } = await supabaseAdmin
          .from('site_config')
          .select('value')
          .eq('id', 'live_bank_donate_state')
          .maybeSingle();

        const curState = (cfgRow && typeof cfgRow.value === 'object' && cfgRow.value) ? cfgRow.value : {};
        const rawTotalsMap: Record<string, any> = (curState.totals_map && typeof curState.totals_map === 'object') ? { ...curState.totals_map } : {};
        const totalsMap: Record<string, any> = {};
        for (const [k, v] of Object.entries(rawTotalsMap)) {
          if (v && typeof v === 'object') {
            const av = String((v as any).avatar_url || '').trim();
            totalsMap[k] = {
              ...v,
              avatar_url: (isPermanentAvatar(av) || isUsablePublicAvatar(av)) ? av : '',
            };
          }
        }
        const prevEntry = totalsMap[cleanUid] || {};
        const nowTs = Date.now() / 1000;

        let bestAvatar = '';
        const prevAv = String(prevEntry.avatar_url || '').trim();
        if (isPermanentAvatar(prevAv)) {
          bestAvatar = prevAv;
        } else if (isUsablePublicAvatar(resolvedAvatarUrl)) {
          bestAvatar = resolvedAvatarUrl;
        } else if (isUsablePublicAvatar(prevAv)) {
          bestAvatar = prevAv;
        }

        totalsMap[cleanUid] = {
          user_key: cleanUid,
          nickname: prevEntry.nickname || cleanNick,
          avatar_url: bestAvatar,
          amount: (Number(prevEntry.amount) || 0) + parsedAmount,
          count: (Number(prevEntry.count) || 0) + 1,
          first_donate_time: Number(prevEntry.first_donate_time) || nowTs,
        };

        const sortedTop = Object.values(totalsMap)
          .filter((x: any) => Number(x.amount) > 0)
          .sort((a: any, b: any) => (Number(b.amount) - Number(a.amount)) || (Number(a.first_donate_time) - Number(b.first_donate_time)))
          .slice(0, 10)
          .map((x: any, idx: number) => ({ ...x, rank: idx + 1 }));

        const prevRecent = Array.isArray(curState.recent_donations) ? curState.recent_donations : [];
        const normalizedPrevRecent = prevRecent
          .filter((r: any) => r && r.tx_id !== orderId)
          .map((r: any) => {
            const rav = String(r.avatar_url || '').trim();
            return {
              ...r,
              avatar_url: (isPermanentAvatar(rav) || isUsablePublicAvatar(rav)) ? rav : '',
            };
          });
        const nextRecent = [
          {
            tx_id: orderId,
            user_key: cleanUid,
            nickname: totalsMap[cleanUid].nickname,
            avatar_url: totalsMap[cleanUid].avatar_url,
            delta: parsedAmount,
            message: msgCheck.cleaned,
            ...(verifiedYoutubeSong?.title ? { song_title: verifiedYoutubeSong.title } : {}),
            timestamp: nowTs,
            type: 'wallet',
          },
          ...normalizedPrevRecent,
        ].slice(0, 20);

        const { error: cfgUpsertErr } = await supabaseAdmin
          .from('site_config')
          .upsert({
            id: 'live_bank_donate_state',
            value: {
              season_label: curState.season_label || 'TOP DONATE • CHUYỂN KHOẢN',
              top_donators: sortedTop,
              recent_donations: nextRecent,
              totals_map: totalsMap,
              updated_at: new Date().toISOString(),
            },
          }, { onConflict: 'id' });
        if (cfgUpsertErr) {
          console.error('Lỗi upsert live_bank_donate_state (wallet):', cfgUpsertErr);
        }
      } catch (stateErr) {
        console.error('Lỗi cập nhật live_bank_donate_state (wallet):', stateErr);
      }

      const { data: freshUser } = await supabaseAdmin
        .from('users')
        .select('balance')
        .eq('id', authUser.id)
        .maybeSingle();
      const freshBalance = freshUser
        ? Math.max(0, Number(freshUser.balance) || 0)
        : Math.max(0, (Number(userRow.balance) || 0) - parsedAmount);

      return new Response(JSON.stringify({
        success: true,
        mode: 'wallet',
        orderId,
        amount: parsedAmount,
        newBalance: freshBalance,
        nickname: cleanNick,
        message: msgCheck.cleaned,
        songTitle: verifiedYoutubeSong?.title || '',
        txRecord: {
          ...txData,
          accDetails: {
            ...txData.accDetails,
            balanceAfter: freshBalance,
          },
        },
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    const PayOSClass = (PayOS as any).PayOS || (PayOS as any).default || PayOS;
    const payos = new PayOSClass(
      Deno.env.get('PAYOS_CLIENT_ID') ?? '',
      Deno.env.get('PAYOS_API_KEY') ?? '',
      Deno.env.get('PAYOS_CHECKSUM_KEY') ?? ''
    );
    const orderCode = Number(String(Date.now()).slice(-9));

    if (purpose === 'live_donate') {
      const parsedAmount = Math.floor(Number(amount) || 0);
      const cleanUid = String(tiktokUid || '').trim().replace(/^@/, '').toLowerCase();
      const cleanNick = String(nickname || cleanUid).trim().slice(0, 80) || cleanUid;

      if (!cleanUid) {
        return new Response(JSON.stringify({ error: "Vui lòng nhập hoặc chọn @ID TikTok!" }), { status: 400, headers: corsHeaders });
      }
      if (parsedAmount < 5000) {
        return new Response(JSON.stringify({ error: "Số tiền Donate Live tối thiểu là 5.000đ!" }), { status: 400, headers: corsHeaders });
      }

      const maxMsgLen = getDonateMessageMaxLen(parsedAmount);
      const msgCheck = validateLiveDonateMessage(String(donateMessage || ''), maxMsgLen);
      if (!msgCheck.ok) {
        return new Response(JSON.stringify({ error: msgCheck.error || "Lời nhắn không hợp lệ!" }), { status: 400, headers: corsHeaders });
      }

      let verifiedYoutubeSong: any = null;
      const rawYoutubeUrl = String(youtubeUrl || '').trim();
      if (rawYoutubeUrl) {
        if (parsedAmount < YOUTUBE_SONG_MIN_AMOUNT) {
          return new Response(
            JSON.stringify({ error: `Yêu cầu mở nhạc YouTube áp dụng từ ${YOUTUBE_SONG_MIN_AMOUNT.toLocaleString('vi-VN')}đ trở lên!` }),
            { status: 400, headers: corsHeaders }
          );
        }
        const ytCheck = await verifyYouTubeSongServerSide(rawYoutubeUrl);
        if (!ytCheck.ok) {
          return new Response(JSON.stringify({ error: ytCheck.error || "Link YouTube không hợp lệ!" }), { status: 400, headers: corsHeaders });
        }
        verifiedYoutubeSong = {
          video_id: ytCheck.videoId,
          url: ytCheck.url,
          title: ytCheck.title,
          channel_title: ytCheck.channelTitle,
          duration_seconds: ytCheck.durationSeconds,
          thumbnail_url: ytCheck.thumbnailUrl,
        };
      }

      let resolvedAvatarUrl = String(avatarUrl || '').trim();
      if (!isUsablePublicAvatar(resolvedAvatarUrl)) {
        resolvedAvatarUrl = '';
        try {
          const { data: gpRow } = await supabaseAdmin
            .from('game_players')
            .select('avatar_url')
            .eq('user_id', cleanUid)
            .maybeSingle();
          const gpAv = String(gpRow?.avatar_url || '').trim();
          if (isUsablePublicAvatar(gpAv)) {
            resolvedAvatarUrl = gpAv;
          }
        } catch (_e) { /* ignore */ }
      }

      const requestData = {
        orderCode: orderCode,
        amount: parsedAmount,
        description: `DNT ${orderCode}`,
        returnUrl: returnUrl || 'https://shoptiengaming.com',
        cancelUrl: cancelUrl || 'https://shoptiengaming.com',
      };

      const paymentLinkRes = await payos.createPaymentLink(requestData);

      const rawVoice = String(ttsVoice || 'tt_nu_vn').trim().toLowerCase();
      const cleanVoice = (parsedAmount >= CUSTOM_VOICE_MIN_AMOUNT && ALLOWED_TTS_VOICES.has(rawVoice)) ? rawVoice : 'tt_nu_vn';

      await supabaseAdmin.from('deposit_requests').insert([{
        id: `PAYOS_${orderCode}`,
        userId: userId || 'LIVE_DONATE_GUEST',
        user: cleanUid,
        amount: parsedAmount,
        bonusAmount: 0,
        voucherSpins: 0,
        voucherCode: null,
        details: JSON.stringify({
          purpose: 'live_donate',
          tiktok_uid: cleanUid,
          nickname: cleanNick,
          avatar_url: resolvedAvatarUrl,
          message: msgCheck.cleaned,
          tts_voice: cleanVoice,
          ...(verifiedYoutubeSong ? { youtube_song: verifiedYoutubeSong } : {}),
          web_user_id: userId || 'guest',
          created_ts: Date.now()
        }),
        status: 'Chờ duyệt',
        type: 'live_donate',
        created_at: new Date().toISOString()
      }]);

      return new Response(JSON.stringify({
        success: true,
        ...paymentLinkRes,
        orderCode: orderCode
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200
      });
    }

    if (!amount || !userId || !phone) {
      return new Response(JSON.stringify({ error: "Missing required fields" }), { status: 400, headers: corsHeaders })
    }

    const requestData = {
      orderCode: orderCode,
      amount: amount,
      description: `NAP ${orderCode}`,
      returnUrl: returnUrl || 'http://localhost:5173/profile',
      cancelUrl: cancelUrl || 'http://localhost:5173/profile',
    };

    const paymentLinkRes = await payos.createPaymentLink(requestData);

    // Lưu lại orderCode vào deposit_requests để sau này map lại khi Webhook trả về
    await supabaseAdmin.from('deposit_requests').insert([{
      id: `PAYOS_${orderCode}`,
      userId: userId,
      user: phone, // Tạm dùng phone để nhận diện
      amount: amount,
      bonusAmount: bonusAmount || 0,
      voucherSpins: voucherSpins || 0,
      voucherCode: voucherCode || null,
      details: voucherCode ? `Chờ thanh toán (Voucher: ${voucherCode})` : 'Chờ thanh toán tự động',
      status: 'Chờ duyệt',
      type: 'banking',
      created_at: new Date().toISOString()
    }]);

    return new Response(JSON.stringify({ 
      success: true, 
      ...paymentLinkRes,
      orderCode: orderCode
    }), { 
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200 
    })

  } catch (error) {
    console.error("Lỗi tạo link PayOS:", error)
    return new Response(JSON.stringify({ error: error?.message || error || "Unknown Error" }), { status: 400, headers: corsHeaders })
  }
})
