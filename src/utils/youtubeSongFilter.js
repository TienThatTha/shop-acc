export const YOUTUBE_SONG_MIN_AMOUNT = 5000;
export const YOUTUBE_SONG_MAX_DURATION_SEC = 420; // 7 phút

const YT_VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

const URL_IN_TITLE_RE =
  /(?:https?:\/\/|www\.|t\.me\/|zalo\.me\/|fb\.com\/|bit\.ly\/|tinyurl\.com\/|\b[a-z0-9-]{2,}\.(?:com|net|org|vn|io|xyz|club|bet|vip|win|info|top|co|me)\b)/i;
const PHONE_IN_TITLE_RE = /(?:\+?84|0)(?:[\s.\-_]*\d){8,10}\b/;

// Từ tục tiếng Việt có dấu (kiểm tra trên chuỗi NFC chữ thường để tránh chặn nhầm "lớn", "dù", "buổi", "các")
const BANNED_ACCENTED_VN_TOKENS = new Set([
  'lồn', 'cặc', 'buồi', 'địt', 'đụ', 'đéo', 'đĩ', 'điếm',
]);

const BANNED_ACCENTED_VN_PHRASES = [
  'vãi lồn', 'địt mẹ', 'đụ má', 'đụ mẹ', 'củ cặc', 'con cặc', 'cái lồn',
  'óc chó', 'mất dạy', 'chó chết', 'mẹ mày', 'bố mày', 'đồ chó', 'con đĩ',
  'làm đĩ', 'ngu ngục', 'chửi thề', 'nhạc chế tục', 'tiếng rên', 'tiếng hét',
  'clip nóng', 'lộ hàng', 'phản động', 'chống phá', 'kích dục', 'bán dâm',
  'ma túy', 'hàng trắng', 'tự tử', 'giết người',
];

// Từ cấm không dấu rõ nghĩa (không gây chặn nhầm từ tiếng Việt có dấu thông thường)
const BANNED_UNAMBIGUOUS_TOKENS = new Set([
  'dm', 'dmm', 'vcl', 'vkl', 'vl', 'clm', 'clmm', 'cc',
  'fuck', 'fucking', 'fucker', 'bitch', 'shit', 'cock', 'pussy',
  'porn', 'pornhub', 'hentai', 'xxx', 'jav', 'nsfw', 'sex',
  'earrape', 'screamer', 'jumpscare', 'moaning',
  'kubet', 'sunwin', 'go88', 'hitclub', '789club', 'f8bet', 'jun88',
  'hi88', 'shbet', 'new88', 'okvip', 'mb66', '8xbet',
]);

// Từ không dấu nhạy cảm: chỉ chặn nếu token gốc KHÔNG có dấu tiếng Việt hợp lệ
// (VD: chặn "lon"/"cac"/"buoi"/"dit", KHÔNG chặn "lớn"/"lợn"/"lộn"/"các"/"buổi"/"bưởi"/"đít")
const BANNED_RAW_UNACCENTED_TOKENS = new Set([
  'lon', 'cac', 'buoi', 'dit',
]);

const BANNED_ASCII_PHRASES = [
  'dit me', 'du ma', 'du me', 'du con me', 'dit con me',
  'con cac', 'cai lon', 'vai lon', 'cu cac',
  'mat day', 'oc cho', 'ngu nguc', 'cho chet', 'me may', 'bo may',
  'nha cai', 'tai xiu', 'ca do', 'ca cuoc', 'no hu', 'xoc dia',
  'ban dam', 'ma tuy', 'hang trang', 'tu tu', 'giet nguoi',
  'ear rape', 'bass boosted 1000', 'tieng ren', 'tieng het',
  'clip nong', 'lo hang', 'phim sex', 'nhac che tuc',
  'phan dong', 'chong pha', '18+', '18 cong', 'kich duc',
];

function stripAccents(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

function normalizeCollapsedPunct(str) {
  // Bắt kiểu lách chèn dấu chấm/gạch giữa chữ đơn: "s.e.x", "d.m", "v.c.l"
  return String(str || '').replace(/\b([a-z])(?:[.\-_*+]\s*([a-z])){1,6}\b/gi, (m) =>
    m.replace(/[.\-_*+\s]+/g, '')
  );
}

export function extractYouTubeVideoId(rawUrl) {
  const raw = String(rawUrl || '').trim();
  if (!raw) return '';

  // Chỉ chấp nhận đường dẫn URL YouTube hợp lệ (không nhận chuỗi chữ ngẫu nhiên 11 ký tự)
  let candidate = raw;
  if (!/^https?:\/\//i.test(candidate)) {
    if (/^(?:www\.|m\.|music\.)?(?:youtube\.com|youtu\.be)\//i.test(candidate)) {
      candidate = `https://${candidate}`;
    } else {
      return '';
    }
  }

  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    return '';
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  let id = '';

  if (host === 'youtu.be') {
    const seg = parsed.pathname.split('/').filter(Boolean)[0] || '';
    id = seg;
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

export function normalizeYouTubeUrl(videoId) {
  const id = String(videoId || '').trim();
  if (!YT_VIDEO_ID_RE.test(id)) return '';
  return `https://www.youtube.com/watch?v=${id}`;
}

export function formatDurationMMSS(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function validateYouTubeSongTitle(title, channelTitle = '') {
  const cleanTitle = String(title || '').replace(/\s+/g, ' ').trim();
  const cleanChannel = String(channelTitle || '').replace(/\s+/g, ' ').trim();

  if (!cleanTitle) {
    return { ok: false, error: 'Không lấy được tên bài hát từ YouTube.' };
  }

  const combinedRaw = `${cleanTitle} ${cleanChannel}`.trim();
  if (URL_IN_TITLE_RE.test(combinedRaw)) {
    return { ok: false, error: 'Tên bài hát hoặc kênh chứa đường link quảng cáo không phù hợp.' };
  }
  if (PHONE_IN_TITLE_RE.test(combinedRaw)) {
    return { ok: false, error: 'Tên bài hát hoặc kênh chứa số điện thoại không phù hợp.' };
  }

  const nfcLower = combinedRaw.normalize('NFC').toLowerCase();
  const paddedNfc = ` ${nfcLower} `;

  for (const phrase of BANNED_ACCENTED_VN_PHRASES) {
    if (paddedNfc.includes(phrase)) {
      return { ok: false, error: 'Tên bài hát hoặc kênh chứa nội dung không phù hợp trên sóng Live.' };
    }
  }

  const rawTokens = nfcLower.match(/[\p{L}\p{N}]+/gu) || [];
  for (const tok of rawTokens) {
    if (BANNED_ACCENTED_VN_TOKENS.has(tok) || BANNED_RAW_UNACCENTED_TOKENS.has(tok)) {
      return { ok: false, error: 'Tên bài hát hoặc kênh chứa nội dung không phù hợp trên sóng Live.' };
    }
  }

  const asciiNorm = stripAccents(nfcLower);
  const asciiCollapsed = normalizeCollapsedPunct(asciiNorm);
  const paddedAscii = ` ${asciiNorm} `;
  const paddedCollapsed = ` ${asciiCollapsed} `;

  for (const phrase of BANNED_ASCII_PHRASES) {
    if (paddedAscii.includes(phrase) || paddedCollapsed.includes(phrase)) {
      return { ok: false, error: 'Tên bài hát hoặc kênh chứa nội dung không phù hợp trên sóng Live.' };
    }
  }

  const asciiTokens = asciiCollapsed.match(/[a-z0-9+]+/g) || [];
  for (const tok of asciiTokens) {
    if (BANNED_UNAMBIGUOUS_TOKENS.has(tok)) {
      return { ok: false, error: 'Tên bài hát hoặc kênh chứa nội dung không phù hợp trên sóng Live.' };
    }
  }

  return { ok: true, error: '' };
}

export function validateYouTubeSongMetadata(meta) {
  if (!meta || typeof meta !== 'object') {
    return { ok: false, error: 'Không thể kiểm tra thông tin video YouTube.' };
  }

  const videoId = String(meta.videoId || '').trim();
  if (!YT_VIDEO_ID_RE.test(videoId)) {
    return { ok: false, error: 'Link YouTube không hợp lệ.' };
  }

  if (meta.playable === false) {
    return { ok: false, error: meta.unplayableReason || 'Video YouTube riêng tư, bị hạn chế hoặc không khả dụng.' };
  }

  if (meta.isLive === true) {
    return { ok: false, error: 'Không hỗ trợ phát video livestream trực tiếp.' };
  }

  if (meta.isFamilySafe === false || meta.isAgeRestricted === true) {
    return { ok: false, error: 'Video bị giới hạn độ tuổi (18+) nên không được phép phát trên Live.' };
  }

  const dur = Number(meta.durationSeconds);
  if (!Number.isFinite(dur) || dur <= 0) {
    return { ok: false, error: 'Không xác định được thời lượng video YouTube.' };
  }

  if (dur > YOUTUBE_SONG_MAX_DURATION_SEC) {
    return {
      ok: false,
      error: `Video dài ${formatDurationMMSS(dur)}, vượt giới hạn tối đa ${Math.floor(YOUTUBE_SONG_MAX_DURATION_SEC / 60)} phút.`,
    };
  }

  const titleCheck = validateYouTubeSongTitle(meta.title, meta.channelTitle);
  if (!titleCheck.ok) {
    return titleCheck;
  }

  return { ok: true, error: '' };
}
