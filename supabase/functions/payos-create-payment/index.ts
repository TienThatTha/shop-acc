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
const ANONYMOUS_DONOR_UID = 'an_danh';
const ANONYMOUS_DONOR_NICKNAME = 'Ẩn Danh';
const BLOCKED_ADMIN_DONOR_IDS = new Set(['kyone2408']);
const TIKTOK_URL_HANDLE_RE = /(?:https?:\/\/)?(?:(?:www|m|vm|vt)\.)?tiktok\.com\/@([A-Za-z0-9._-]{1,64})/i;
const TIKTOK_SHORT_URL_RE = /(?:https?:\/\/)?(?:vt|vm)\.tiktok\.com\/[A-Za-z0-9_-]+/i;

function isBlockedAdminDonor(userId: unknown, nickname: unknown = ''): boolean {
  const parsed = extractTikTokUsername(userId);
  const uid = parsed.uid || String(userId || '').trim().replace(/^@+/, '').toLowerCase();
  const nick = String(nickname || '').trim().toLowerCase();
  if (uid && BLOCKED_ADMIN_DONOR_IDS.has(uid)) return true;
  if (uid === 'admin' || nick === 'admin') return true;
  return false;
}

function isAnonymousUid(uid: unknown): boolean {
  const clean = String(uid || '').trim().toLowerCase();
  return clean === ANONYMOUS_DONOR_UID || clean.startsWith(`${ANONYMOUS_DONOR_UID}_`);
}

function buildAnonymousUid(displayName: unknown): string {
  const raw = String(displayName || '').trim();
  if (!raw) return ANONYMOUS_DONOR_UID;
  const slug = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return slug ? `${ANONYMOUS_DONOR_UID}_${slug}` : ANONYMOUS_DONOR_UID;
}

function extractTikTokUsername(rawInput: unknown) {
  const raw = String(rawInput || '').trim();
  if (!raw) {
    return { uid: '', display: '', extractedFromUrl: false, isShortUrl: false };
  }
  const urlMatch = raw.match(TIKTOK_URL_HANDLE_RE);
  if (urlMatch && urlMatch[1]) {
    const handle = urlMatch[1].trim();
    return { uid: handle.toLowerCase(), display: handle, extractedFromUrl: true, isShortUrl: false };
  }
  if (TIKTOK_SHORT_URL_RE.test(raw)) {
    return { uid: '', display: '', extractedFromUrl: false, isShortUrl: true };
  }
  const cleanedDisplay = raw.replace(/^@+/, '').trim();
  return { uid: cleanedDisplay.toLowerCase(), display: cleanedDisplay, extractedFromUrl: false, isShortUrl: false };
}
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
const YOUTUBE_SONG_BLOCKED_ERROR = 'Video này đã bị chủ kênh chặn phát trên Live. Vui lòng chọn bài hát khác.';
const YT_VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

const GAME_TOPUP_DISCOUNT_PERCENT = 5;
const GAME_TOPUP_MAX_QUANTITY = 20;
const GAME_TOPUP_MIN_POINTS = 10;
const GAME_TOPUP_MAX_POINTS = 1490;
const GAME_TOPUP_SERVICE_ID = 910001;

const GAME_TOPUP_PACKAGES = [
  { id: 'pack_20', name: '80 Kim Cương', points: 20, faceValue: 20000 },
  { id: 'pack_crown_30', name: 'Vương Miện Chí Tôn', points: 30, faceValue: 30000 },
  { id: 'pack_50', name: '200 Kim Cương', points: 50, faceValue: 50000 },
  { id: 'pack_100', name: '400 Kim Cương', points: 100, faceValue: 100000 },
  { id: 'pack_200', name: '800 Kim Cương', points: 200, faceValue: 200000 },
  { id: 'pack_500', name: '2000 Kim Cương', points: 500, faceValue: 500000 },
  { id: 'pack_1000', name: '4000 Kim Cương', points: 1000, faceValue: 1000000 },
  { id: 'pack_1500', name: '6000 Kim Cương', points: 1500, faceValue: 1500000 },
];

function sanitizeGameTopupQuantity(value: unknown): number {
  if (typeof value === 'boolean' || value === null || value === undefined) return 1;
  const parsed = typeof value === 'string'
    ? (/^\d+$/.test(value.trim()) ? Number(value.trim()) : NaN)
    : Number(value);
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed < 1) return 1;
  return Math.min(GAME_TOPUP_MAX_QUANTITY, parsed);
}

function isValidGameTopupCharacterId(raw: unknown): boolean {
  const cleaned = typeof raw === 'string' ? raw.trim() : '';
  if (cleaned.length < 6 || cleaned.length > 64) return false;
  if (!/^[A-Za-z0-9_-]+$/.test(cleaned)) return false;
  const digitCount = (cleaned.match(/\d/g) || []).length;
  return digitCount >= 6;
}

function validateAndPriceGameTopup(body: Record<string, any>) {
  const topupMode = body.mode === 'point' ? 'point' : 'package';
  const loginMethod = String(body.loginMethod || 'Zing');
  const username = typeof body.username === 'string' ? body.username.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const characterId = typeof body.characterId === 'string' ? body.characterId.trim() : '';
  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 500) : '';

  let selectedPackage: { id: string; name: string; points: number; faceValue: number } | null = null;
  let quantity = 1;
  let totalPoints = 0;

  if (topupMode === 'point') {
    const rawPts = body.stockpilePoints;
    const parsedPts = typeof rawPts === 'string'
      ? (/^\d+$/.test(rawPts.trim()) ? Number(rawPts.trim()) : NaN)
      : Number(rawPts);
    if (
      typeof rawPts === 'boolean' ||
      !Number.isFinite(parsedPts) ||
      !Number.isInteger(parsedPts) ||
      parsedPts < GAME_TOPUP_MIN_POINTS ||
      parsedPts > GAME_TOPUP_MAX_POINTS
    ) {
      return {
        valid: false,
        error: `Số Point nạp phải từ ${GAME_TOPUP_MIN_POINTS} đến tối đa ${new Intl.NumberFormat('vi-VN').format(GAME_TOPUP_MAX_POINTS)} Point.`,
      };
    }
    selectedPackage = {
      id: 'stockpile_point',
      name: 'Nạp Point',
      points: parsedPts,
      faceValue: parsedPts * 1000,
    };
    totalPoints = parsedPts;
  } else {
    const packageId = typeof body.packageId === 'string' ? body.packageId : '';
    const matchedById = packageId ? GAME_TOPUP_PACKAGES.find((p) => p.id === packageId) : null;
    const numericFace = body.faceValue !== undefined && body.faceValue !== null && body.faceValue !== ''
      ? Number(body.faceValue)
      : NaN;
    const matchedByFace = Number.isFinite(numericFace)
      ? GAME_TOPUP_PACKAGES.find((p) => p.faceValue === numericFace)
      : null;
    selectedPackage = matchedById || matchedByFace || null;
    if (!selectedPackage || (Number.isFinite(numericFace) && matchedById && matchedById.faceValue !== numericFace)) {
      return { valid: false, error: 'Vui lòng chọn gói nạp Zingspeed Mobile hợp lệ.' };
    }
    quantity = sanitizeGameTopupQuantity(body.quantity);
    totalPoints = selectedPackage.points * quantity;
  }

  if (loginMethod !== 'Zing') {
    return { valid: false, error: 'Dịch vụ nạp Zingspeed Mobile hiện chỉ hỗ trợ tài khoản Zing.' };
  }
  if (!username) {
    return { valid: false, error: 'Vui lòng nhập tài khoản đăng nhập game.' };
  }
  if (!password.trim()) {
    return { valid: false, error: 'Vui lòng nhập mật khẩu tài khoản game.' };
  }
  if (!isValidGameTopupCharacterId(characterId)) {
    return { valid: false, error: 'Vui lòng nhập đầy đủ dãy số ID nhân vật (VD: 11822382828471216-14926768) như hình hướng dẫn.' };
  }

  const faceValue = selectedPackage.faceValue;
  const totalFaceValue = faceValue * quantity;
  const discountAmount = Math.floor((totalFaceValue * GAME_TOPUP_DISCOUNT_PERCENT) / 100);
  const payableAmount = Math.max(0, totalFaceValue - discountAmount);

  const fmtVnd = (n: number) => `${new Intl.NumberFormat('vi-VN').format(Number(n) || 0)}đ`;
  const fmtNum = (n: number) => new Intl.NumberFormat('vi-VN').format(Number(n) || 0);
  const packageTitle = topupMode === 'point'
    ? `Nạp Zingspeed Mobile -${GAME_TOPUP_DISCOUNT_PERCENT}% · Nạp ${fmtNum(totalPoints)} Point [${fmtVnd(totalFaceValue)} -> ${fmtVnd(payableAmount)}]`
    : `Nạp Zingspeed Mobile -${GAME_TOPUP_DISCOUNT_PERCENT}% · ${selectedPackage.name}${quantity > 1 ? ` x${quantity}` : ''} (${fmtNum(totalPoints)} Point) [${fmtVnd(totalFaceValue)} -> ${fmtVnd(payableAmount)}]`;

  return {
    valid: true,
    topupMode,
    packageId: selectedPackage.id,
    packageName: selectedPackage.name,
    points: totalPoints,
    faceValue,
    quantity,
    totalFaceValue,
    discountPercent: GAME_TOPUP_DISCOUNT_PERCENT,
    discountAmount,
    payableAmount,
    loginMethod: 'Zing',
    username,
    password,
    characterId,
    note,
    packageTitle,
  };
}
const YT_URL_IN_TITLE_RE =
  /(?:https?:\/\/|www\.|t\.me\/|zalo\.me\/|fb\.com\/|bit\.ly\/|tinyurl\.com\/|\b[a-z0-9-]{2,}\.(?:com|net|org|vn|io|xyz|club|bet|vip|win|info|top|co|me)\b)/i;
const YT_PHONE_IN_TITLE_RE = /(?:\+?84|0)(?:[\s.\-_]*\d){8,10}\b/;

const YT_MASKED_PROFANITY_RE =
  /(?:^|[^\p{L}\p{N}])(?:c[*_.\-]+c|l[*_.\-]+[nz]|[dđ][*_.\-]+t|[dđ][*_.\-]+m|v[*_.\-]+l|c[*_.\-]+t|f[*_.\-]+(?:u[*_.\-]*)?ck|b[*_.\-]+tch)(?=$|[^\p{L}\p{N}])/iu;

const YT_BANNED_ACCENTED_VN_TOKENS = new Set([
  'lồn', 'cặc', 'buồi', 'địt', 'đụ', 'đéo', 'đĩ', 'điếm',
  'cứt', 'đcm', 'đmm', 'đm', 'loz', 'lòn', 'kặc', 'cặk', 'đjt', 'phò',
]);
const YT_BANNED_ACCENTED_VN_PHRASES = [
  'vãi lồn', 'địt mẹ', 'đụ má', 'đụ mẹ', 'củ cặc', 'con cặc', 'cái lồn',
  'óc chó', 'mất dạy', 'chó chết', 'mẹ mày', 'bố mày', 'đồ chó', 'con đĩ',
  'làm đĩ', 'ngu ngục', 'chửi thề', 'nhạc chế tục', 'tiếng rên', 'tiếng hét',
  'clip nóng', 'lộ hàng', 'phản động', 'chống phá', 'kích dục', 'bán dâm',
  'ma túy', 'hàng trắng', 'tự tử', 'giết người',
  'chết mẹ', 'đậu má', 'đậu mẹ', 'mẹ kiếp', 'con mẹ mày', 'con mẹ nó',
  'chó đẻ', 'súc vật', 'súc sinh', 'khốn nạn', 'ăn cứt', 'mặt lồn', 'mặt cặc',
  'bú cu', 'bú cặc', 'bú lồn', 'vãi cặc', 'vãi cứt', 'cái đéo', 'nhạc chửi', 'rap chửi',
];
const YT_BANNED_UNAMBIGUOUS_TOKENS = new Set([
  'dm', 'dmm', 'vcl', 'vkl', 'vl', 'clm', 'clmm', 'cc',
  'dcm', 'dcmm', 'dkm', 'dkmm', 'loz', 'ccmm', 'cmm', 'djt', 'djtme', 'ditme', 'duma', 'dume', 'vlon', 'vlin',
  'fuck', 'fucking', 'fucker', 'bitch', 'shit', 'cock', 'pussy', 'cunt', 'motherfucker', 'whore', 'slut',
  'porn', 'pornhub', 'hentai', 'xxx', 'jav', 'nsfw', 'sex',
  'earrape', 'screamer', 'jumpscare', 'moaning', 'asmr',
  'kubet', 'sunwin', 'go88', 'hitclub', '789club', 'f8bet', 'jun88',
  'hi88', 'shbet', 'new88', 'okvip', 'mb66', '8xbet',
]);
const YT_BANNED_RAW_UNACCENTED_TOKENS = new Set(['lon', 'cac', 'buoi', 'dit']);
const YT_BANNED_ASCII_PHRASES = [
  'dit me', 'du ma', 'du me', 'du con me', 'dit con me',
  'con cac', 'cai lon', 'vai lon', 'cu cac',
  'mat day', 'oc cho', 'ngu nguc', 'cho chet', 'me may', 'bo may',
  'chet me', 'dau ma', 'dau me', 'me kiep', 'con me may', 'con me no',
  'cho de', 'suc vat', 'suc sinh', 'khon nan', 'an cut', 'mat lon', 'mat cac',
  'bu cu', 'bu cac', 'bu lon', 'vai cac', 'vai cut', 'nhac chui', 'rap chui',
  'nha cai', 'tai xiu', 'ca do', 'ca cuoc', 'no hu', 'xoc dia',
  'ban dam', 'ma tuy', 'hang trang', 'tu tu', 'giet nguoi',
  'ear rape', 'bass boosted 1000', 'tieng ren', 'tieng het', 'asmr', 'a s m r',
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
  if (YT_MASKED_PROFANITY_RE.test(nfcLower)) {
    return { ok: false, error: 'Tên bài hát hoặc kênh chứa nội dung không phù hợp trên sóng Live.' };
  }
  const paddedNfc = ` ${nfcLower} `;
  for (const phrase of YT_BANNED_ACCENTED_VN_PHRASES) {
    if (paddedNfc.includes(phrase)) {
      return { ok: false, error: 'Tên bài hát hoặc kênh chứa nội dung không phù hợp trên sóng Live.' };
    }
  }
  const rawTokens = nfcLower.match(/[\p{L}\p{N}]+/gu) || [];
  for (const tok of rawTokens) {
    const dedupTok = tok.replace(/(.)\1+/g, '$1');
    if (
      YT_BANNED_ACCENTED_VN_TOKENS.has(tok) ||
      YT_BANNED_ACCENTED_VN_TOKENS.has(dedupTok) ||
      YT_BANNED_RAW_UNACCENTED_TOKENS.has(tok)
    ) {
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
    const dedupTok = tok.replace(/(.)\1+/g, '$1');
    if (YT_BANNED_UNAMBIGUOUS_TOKENS.has(tok) || YT_BANNED_UNAMBIGUOUS_TOKENS.has(dedupTok)) {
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

async function fetchBlockedYouTubeVideoIds(): Promise<Set<string>> {
  const result = new Set<string>();
  try {
    const { data } = await supabaseAdmin
      .from('site_config')
      .select('value')
      .eq('id', 'youtube_blocked_songs')
      .maybeSingle();
    const val = data?.value;
    if (!val || typeof val !== 'object') return result;

    const add = (cand: unknown) => {
      if (cand && typeof cand === 'object') {
        const obj = cand as Record<string, unknown>;
        const vid = String(obj.video_id || obj.videoId || '').trim();
        if (YT_VIDEO_ID_RE.test(vid)) result.add(vid);
        return;
      }
      const vid = String(cand || '').trim();
      if (YT_VIDEO_ID_RE.test(vid)) result.add(vid);
    };

    if (Array.isArray((val as any).video_ids)) {
      for (const vid of (val as any).video_ids) add(vid);
    }
    if (Array.isArray((val as any).items)) {
      for (const item of (val as any).items) add(item);
    }
    const bv = (val as any).blocked_videos;
    if (bv && typeof bv === 'object') {
      if (Array.isArray(bv)) {
        for (const item of bv) add(item);
      } else {
        for (const [k, v] of Object.entries(bv)) {
          add(k);
          if (v && typeof v === 'object') add(v);
        }
      }
    }
  } catch { /* fail-open on transient DB error */ }
  return result;
}

async function verifyYouTubeSongServerSide(rawUrl: string): Promise<any> {
  const videoId = extractYouTubeVideoId(rawUrl);
  if (!videoId) {
    return { ok: false, error: 'Link YouTube không hợp lệ. Vui lòng dán link youtube.com hoặc youtu.be.' };
  }

  const blockedIds = await fetchBlockedYouTubeVideoIds();
  if (blockedIds.has(videoId)) {
    return { ok: false, blocked: true, error: YOUTUBE_SONG_BLOCKED_ERROR };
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
      isAnonymous,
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

    if (purpose === 'game_topup_status') {
      const rawCodes: unknown[] = Array.isArray(body.orderCodes)
        ? body.orderCodes
        : (body.orderCode !== undefined && body.orderCode !== null ? [body.orderCode] : []);
      const codes = rawCodes
        .map((c) => Number(c))
        .filter((n) => Number.isFinite(n) && Number.isInteger(n) && n > 0)
        .slice(0, 10);

      if (codes.length === 0) {
        return new Response(JSON.stringify({ ok: false, error: 'Thiếu mã đơn orderCode hợp lệ.' }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 400,
        });
      }

      const depIds = codes.map((c) => `PAYOS_${c}`);
      const reqIds = codes.map((c) => `TOPUP_QR_${c}`);

      const [{ data: depRows }, { data: boostRows }] = await Promise.all([
        supabaseAdmin
          .from('deposit_requests')
          .select('id, status, amount, details, created_at')
          .in('id', depIds)
          .eq('type', 'game_topup'),
        supabaseAdmin
          .from('boosting_requests')
          .select('id, status, date, boostingTitle, created_at')
          .in('id', reqIds),
      ]);

      const depMap = new Map((depRows || []).map((r: any) => [r.id, r]));
      const boostMap = new Map((boostRows || []).map((r: any) => [r.id, r]));

      const items = codes.map((code) => {
        const dep = depMap.get(`PAYOS_${code}`);
        const reqId = `TOPUP_QR_${code}`;
        const boost = boostMap.get(reqId);
        let meta: Record<string, any> = {};
        if (dep?.details && typeof dep.details === 'string') {
          try { meta = JSON.parse(dep.details) || {}; } catch { meta = {}; }
        }
        const depositStatus = dep?.status || null;
        return {
          orderCode: code,
          reqId,
          paid: depositStatus === 'Thành công',
          depositStatus,
          orderStatus: boost?.status || null,
          amount: Number(dep?.amount || meta.amount || 0),
          packageTitle: String(boost?.boostingTitle || meta.packageTitle || ''),
          date: String(boost?.date || ''),
          characterId: String(meta.characterId || ''),
          username: String(meta.username || ''),
        };
      });

      const isSingle = !Array.isArray(body.orderCodes) && items.length === 1;
      const single = isSingle ? items[0] : null;

      return new Response(
        JSON.stringify({
          ok: true,
          items,
          ...(single
            ? {
                paid: single.paid,
                orderStatus: single.orderStatus,
                reqId: single.reqId,
                amount: single.amount,
                packageTitle: single.packageTitle,
                date: single.date,
              }
            : {}),
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        }
      );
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
      const parsedUid = extractTikTokUsername(tiktokUid);
      const anonymousMode = Boolean(isAnonymous) || !parsedUid.uid || isAnonymousUid(parsedUid.uid) || parsedUid.isShortUrl;
      const parsedNickUrl = extractTikTokUsername(nickname);
      const rawCustomNick = String(nickname || '').trim().slice(0, 80);
      const cleanNick = anonymousMode
        ? ((!rawCustomNick || rawCustomNick.toLowerCase() === ANONYMOUS_DONOR_UID || parsedNickUrl.extractedFromUrl || parsedNickUrl.isShortUrl)
            ? ANONYMOUS_DONOR_NICKNAME
            : rawCustomNick)
        : (parsedNickUrl.extractedFromUrl
            ? parsedNickUrl.display
            : (rawCustomNick || parsedUid.display || parsedUid.uid));
      const cleanUid = anonymousMode
        ? (cleanNick === ANONYMOUS_DONOR_NICKNAME
            ? ANONYMOUS_DONOR_UID
            : (isAnonymousUid(parsedUid.uid) ? parsedUid.uid : buildAnonymousUid(cleanNick)))
        : parsedUid.uid;

      if (!anonymousMode && isBlockedAdminDonor(parsedUid.uid)) {
        return new Response(
          JSON.stringify({ error: "Không thể chọn tài khoản Admin của kênh! Vui lòng nhập @ID TikTok của bạn hoặc chọn Donate ẩn danh." }),
          { status: 400, headers: corsHeaders }
        );
      }
      if (anonymousMode && cleanNick === ANONYMOUS_DONOR_NICKNAME) {
        return new Response(
          JSON.stringify({ error: "Vui lòng nhập tên hiển thị khi Donate ẩn danh để tránh bị trùng tên!" }),
          { status: 400, headers: corsHeaders }
        );
      }
      if (isBlockedAdminDonor('', cleanNick)) {
        return new Response(
          JSON.stringify({ error: "Không thể dùng tên Admin của kênh! Vui lòng nhập tên hiển thị khác." }),
          { status: 400, headers: corsHeaders }
        );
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

      let resolvedAvatarUrl = anonymousMode ? '' : String(avatarUrl || '').trim();
      if (!anonymousMode && !isUsablePublicAvatar(resolvedAvatarUrl)) {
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
        action: `Donate Live [${anonymousMode ? cleanNick : '@' + cleanUid}]${verifiedYoutubeSong ? ' + Nhạc YT' : ''}`,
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
            is_anonymous: anonymousMode,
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

    if (purpose === 'game_topup') {
      const validated = validateAndPriceGameTopup(body);
      if (!validated.valid) {
        return new Response(
          JSON.stringify({ error: validated.error }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      let resolvedUserId: string | null = null;
      let resolvedUserName = `Khách QR (${validated.username.slice(0, 24)})`;

      const authHeader = req.headers.get('Authorization') ?? '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      if (token) {
        try {
          const { data: authData, error: authErr } = await supabaseAdmin.auth.getUser(token);
          if (!authErr && authData?.user?.id) {
            const { data: userRow } = await supabaseAdmin
              .from('users')
              .select('id, name, phone')
              .eq('id', authData.user.id)
              .maybeSingle();
            if (userRow?.id) {
              resolvedUserId = userRow.id;
              resolvedUserName = String(userRow.name || userRow.phone || resolvedUserName);
            }
          }
        } catch { /* fallback guest */ }
      }

      const topupReqId = `TOPUP_QR_${orderCode}`;
      const requestData = {
        orderCode,
        amount: validated.payableAmount,
        description: `NAPZING ${orderCode}`,
        returnUrl: returnUrl || 'https://shoptiengaming.com/nap-game',
        cancelUrl: cancelUrl || 'https://shoptiengaming.com/nap-game',
      };

      const paymentLinkRes = await payos.createPaymentLink(requestData);

      const { error: insertDepErr } = await supabaseAdmin.from('deposit_requests').insert([{
        id: `PAYOS_${orderCode}`,
        userId: resolvedUserId || 'GAME_TOPUP_GUEST',
        user: resolvedUserName,
        amount: validated.payableAmount,
        bonusAmount: 0,
        voucherSpins: 0,
        voucherCode: null,
        details: JSON.stringify({
          purpose: 'game_topup',
          orderCode,
          topupReqId,
          paymentMethod: 'qr',
          userId: resolvedUserId,
          userName: resolvedUserName,
          isGuest: !resolvedUserId,
          gameId: 'zingspeed',
          gameName: 'Zingspeed Mobile',
          serviceId: GAME_TOPUP_SERVICE_ID,
          topupMode: validated.topupMode,
          packageId: validated.packageId,
          packageName: validated.packageName,
          points: validated.points,
          faceValue: validated.faceValue,
          quantity: validated.quantity,
          totalFaceValue: validated.totalFaceValue,
          discountPercent: validated.discountPercent,
          discountAmount: validated.discountAmount,
          amount: validated.payableAmount,
          loginMethod: validated.loginMethod,
          username: validated.username,
          password: validated.password,
          characterId: validated.characterId,
          note: validated.note,
          packageTitle: validated.packageTitle,
          created_ts: Date.now(),
        }),
        status: 'Chờ duyệt',
        type: 'game_topup',
        created_at: new Date().toISOString(),
      }]);

      if (insertDepErr) {
        return new Response(
          JSON.stringify({ error: 'Không thể lưu yêu cầu thanh toán QR: ' + insertDepErr.message }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      return new Response(JSON.stringify({
        success: true,
        ...paymentLinkRes,
        orderCode,
        topupReqId,
        amount: validated.payableAmount,
        packageTitle: validated.packageTitle,
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    if (purpose === 'live_donate') {
      const parsedAmount = Math.floor(Number(amount) || 0);
      const parsedUid = extractTikTokUsername(tiktokUid);
      const anonymousMode = Boolean(isAnonymous) || !parsedUid.uid || isAnonymousUid(parsedUid.uid) || parsedUid.isShortUrl;
      const parsedNickUrl = extractTikTokUsername(nickname);
      const rawCustomNick = String(nickname || '').trim().slice(0, 80);
      const cleanNick = anonymousMode
        ? ((!rawCustomNick || rawCustomNick.toLowerCase() === ANONYMOUS_DONOR_UID || parsedNickUrl.extractedFromUrl || parsedNickUrl.isShortUrl)
            ? ANONYMOUS_DONOR_NICKNAME
            : rawCustomNick)
        : (parsedNickUrl.extractedFromUrl
            ? parsedNickUrl.display
            : (rawCustomNick || parsedUid.display || parsedUid.uid));
      const cleanUid = anonymousMode
        ? (cleanNick === ANONYMOUS_DONOR_NICKNAME
            ? ANONYMOUS_DONOR_UID
            : (isAnonymousUid(parsedUid.uid) ? parsedUid.uid : buildAnonymousUid(cleanNick)))
        : parsedUid.uid;

      if (!anonymousMode && isBlockedAdminDonor(parsedUid.uid)) {
        return new Response(
          JSON.stringify({ error: "Không thể chọn tài khoản Admin của kênh! Vui lòng nhập @ID TikTok của bạn hoặc chọn Donate ẩn danh." }),
          { status: 400, headers: corsHeaders }
        );
      }
      if (anonymousMode && cleanNick === ANONYMOUS_DONOR_NICKNAME) {
        return new Response(
          JSON.stringify({ error: "Vui lòng nhập tên hiển thị khi Donate ẩn danh để tránh bị trùng tên!" }),
          { status: 400, headers: corsHeaders }
        );
      }
      if (isBlockedAdminDonor('', cleanNick)) {
        return new Response(
          JSON.stringify({ error: "Không thể dùng tên Admin của kênh! Vui lòng nhập tên hiển thị khác." }),
          { status: 400, headers: corsHeaders }
        );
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

      let resolvedAvatarUrl = anonymousMode ? '' : String(avatarUrl || '').trim();
      if (!anonymousMode && !isUsablePublicAvatar(resolvedAvatarUrl)) {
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
          is_anonymous: anonymousMode,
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
