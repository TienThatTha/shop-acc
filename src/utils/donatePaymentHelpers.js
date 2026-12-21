export function resolveDonatePaymentState({
  currentUser,
  amount,
  isAmountValid,
  preferredMethod = 'auto',
}) {
  const isLoggedIn = Boolean(currentUser?.id);
  const walletBalance = Math.max(0, Math.floor(Number(currentUser?.balance) || 0));
  const showWalletOption = isLoggedIn && walletBalance > 0;
  const parsedAmount = isAmountValid ? Math.max(0, Math.floor(Number(amount) || 0)) : 0;
  const canUseWallet = showWalletOption && Boolean(isAmountValid) && parsedAmount > 0 && walletBalance >= parsedAmount;
  const shortfall =
    showWalletOption && Boolean(isAmountValid) && parsedAmount > walletBalance
      ? parsedAmount - walletBalance
      : 0;

  let effectiveMethod = 'qr';
  if (preferredMethod !== 'qr' && canUseWallet) {
    effectiveMethod = 'wallet';
  }

  const balanceAfter = canUseWallet ? walletBalance - parsedAmount : walletBalance;

  return {
    isLoggedIn,
    walletBalance,
    showWalletOption,
    canUseWallet,
    effectiveMethod,
    shortfall,
    balanceAfter,
  };
}

export const ANONYMOUS_DONOR_UID = 'an_danh';
export const ANONYMOUS_DONOR_NICKNAME = 'Ẩn Danh';
export const BLOCKED_ADMIN_DONOR_IDS = new Set(['kyone2408']);

const TIKTOK_URL_HANDLE_RE =
  /(?:https?:\/\/)?(?:(?:www|m|vm|vt)\.)?tiktok\.com\/@([A-Za-z0-9._-]{1,64})/i;
const TIKTOK_SHORT_URL_RE =
  /(?:https?:\/\/)?(?:vt|vm)\.tiktok\.com\/[A-Za-z0-9_-]+/i;

export function extractTikTokUsername(rawInput) {
  const raw = String(rawInput || '').trim();
  if (!raw) {
    return { uid: '', display: '', extractedFromUrl: false, isShortUrl: false };
  }
  const urlMatch = raw.match(TIKTOK_URL_HANDLE_RE);
  if (urlMatch && urlMatch[1]) {
    const handle = urlMatch[1].trim();
    return {
      uid: handle.toLowerCase(),
      display: handle,
      extractedFromUrl: true,
      isShortUrl: false,
    };
  }
  if (TIKTOK_SHORT_URL_RE.test(raw)) {
    return { uid: '', display: '', extractedFromUrl: false, isShortUrl: true };
  }
  const cleanedDisplay = raw.replace(/^@+/, '').trim();
  return {
    uid: cleanedDisplay.toLowerCase(),
    display: cleanedDisplay,
    extractedFromUrl: false,
    isShortUrl: false,
  };
}

export function isBlockedAdminDonor(userId, nickname = '') {
  const uid = extractTikTokUsername(userId).uid || String(userId || '').trim().replace(/^@+/, '').toLowerCase();
  const nick = String(nickname || '').trim().toLowerCase();
  if (uid && BLOCKED_ADMIN_DONOR_IDS.has(uid)) return true;
  if (uid === 'admin' || nick === 'admin') return true;
  return false;
}

export function isAnonymousUid(uid) {
  const clean = String(uid || '').trim().toLowerCase();
  return clean === ANONYMOUS_DONOR_UID || clean.startsWith(`${ANONYMOUS_DONOR_UID}_`);
}

export function buildAnonymousUid(displayName) {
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

export function resolveBankDonorIdentity({
  isAnonymous = false,
  selectedDonor = null,
  matchedDonor = null,
  customNick = '',
  anonymousName = '',
  typedName = '',
} = {}) {
  const resolveAnon = (preferredName) => {
    const cleanName = String(preferredName || '').trim().slice(0, 80);
    if (!cleanName || cleanName.toLowerCase() === ANONYMOUS_DONOR_UID) {
      return {
        uid: '',
        nickname: '',
        avatarUrl: '',
        isAnonymous: true,
        missingName: true,
      };
    }
    return {
      uid: buildAnonymousUid(cleanName),
      nickname: cleanName,
      avatarUrl: '',
      isAnonymous: true,
      missingName: false,
    };
  };

  if (isAnonymous) {
    return resolveAnon(anonymousName || customNick);
  }
  const donor = selectedDonor || matchedDonor;
  if (donor && donor.user_id && !isBlockedAdminDonor(donor.user_id, donor.nickname)) {
    const cleanUid = extractTikTokUsername(donor.user_id).uid || String(donor.user_id).trim().toLowerCase();
    const cleanNick = String(customNick || '').trim().slice(0, 80) || String(donor.nickname || '').trim() || cleanUid;
    return {
      uid: cleanUid,
      nickname: cleanNick,
      avatarUrl: String(donor.avatar_url || '').trim(),
      isAnonymous: false,
      missingName: false,
    };
  }
  const parsedTyped = extractTikTokUsername(typedName);
  const fallbackTyped = parsedTyped.isShortUrl ? '' : parsedTyped.display;
  return resolveAnon(String(customNick || '').trim() || fallbackTyped);
}

export function normalizeSearchText(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

export function sanitizePostgrestIlikeTerm(raw) {
  return String(raw || '')
    .replace(/["\\*%,()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function filterAndRankDonorSuggestions(candidates, query, limit = 6) {
  const qLower = String(query || '').trim().replace(/^@+/, '').toLowerCase();
  const qNorm = normalizeSearchText(qLower);
  if (!qLower || !qNorm) return [];

  const byUid = new Map();
  for (const item of Array.isArray(candidates) ? candidates : []) {
    if (!item || typeof item !== 'object') continue;
    const rawUid = String(item.user_id || item.user_key || '').trim().replace(/^@+/, '');
    const uidLower = rawUid.toLowerCase();
    if (!uidLower || uidLower.startsWith('discord_')) continue;
    if (isAnonymousUid(uidLower)) continue;
    const rawNick = String(item.nickname || rawUid).trim() || rawUid;
    if (isBlockedAdminDonor(uidLower, rawNick)) continue;

    const rawAv = String(item.avatar_url || '').trim();
    const isRealAv = Boolean(
      rawAv &&
      /^https?:\/\//i.test(rawAv) &&
      !rawAv.includes('api.dicebear.com') &&
      !rawAv.includes('ui-avatars.com') &&
      !rawAv.endsWith('/default.png')
    );
    const isPastDonor = Boolean(item.isPastDonor);
    const fromTikTok = Boolean(item.fromTikTok);

    const existing = byUid.get(uidLower);
    if (!existing) {
      byUid.set(uidLower, {
        user_id: rawUid,
        nickname: rawNick,
        avatar_url: isRealAv ? rawAv : '',
        isPastDonor,
        fromTikTok,
        _hasRealAv: isRealAv,
      });
    } else {
      if (isPastDonor) existing.isPastDonor = true;
      if (fromTikTok) existing.fromTikTok = true;
      if (!existing._hasRealAv && isRealAv) {
        existing.avatar_url = rawAv;
        existing._hasRealAv = true;
      }
      if (existing.nickname === existing.user_id && rawNick !== uidLower) {
        existing.nickname = rawNick;
      }
    }
  }

  const matched = [];
  for (const entry of byUid.values()) {
    const uidLower = entry.user_id.toLowerCase();
    const uidNorm = normalizeSearchText(uidLower);
    const nickNorm = normalizeSearchText(entry.nickname);

    const uidExact = uidLower === qLower;
    const uidPrefix = uidLower.startsWith(qLower) || uidNorm.startsWith(qNorm);
    const nickExact = nickNorm === qNorm;
    const nickPrefix = nickNorm.startsWith(qNorm);
    const subMatch = uidLower.includes(qLower) || uidNorm.includes(qNorm) || nickNorm.includes(qNorm);
    if (!subMatch) continue;

    let tier = 3;
    if (uidExact) tier = 0;
    else if (uidPrefix || nickExact) tier = 1;
    else if (nickPrefix) tier = 2;

    matched.push({ entry, tier });
  }

  matched.sort((a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier;
    if (a.entry._hasRealAv !== b.entry._hasRealAv) return a.entry._hasRealAv ? -1 : 1;
    if (a.entry.isPastDonor !== b.entry.isPastDonor) return a.entry.isPastDonor ? -1 : 1;
    return a.entry.user_id.length - b.entry.user_id.length;
  });

  return matched.slice(0, Math.max(1, limit)).map(({ entry }) => ({
    user_id: entry.user_id,
    nickname: entry.nickname,
    avatar_url: entry.avatar_url,
    isPastDonor: entry.isPastDonor,
    ...(entry.fromTikTok ? { fromTikTok: true } : {}),
  }));
}

export const LAST_BANK_DONOR_STORAGE_KEY = 'shop_last_bank_donor_v1';

export function serializeSavedBankDonor(donor) {
  if (!donor || typeof donor !== 'object') return null;
  if (donor.mode === 'anonymous') {
    const anonymousName = String(donor.anonymousName || '').trim().slice(0, 60);
    if (!anonymousName || anonymousName.toLowerCase() === ANONYMOUS_DONOR_UID) return null;
    if (isBlockedAdminDonor('', anonymousName)) return null;
    return JSON.stringify({ mode: 'anonymous', anonymousName });
  }
  if (donor.mode === 'tiktok') {
    const userId = String(donor.user_id || '').trim().replace(/^@+/, '');
    if (!userId || userId.toLowerCase().startsWith('discord_') || isAnonymousUid(userId)) return null;
    const nickname = String(donor.nickname || userId).trim().slice(0, 80) || userId;
    if (isBlockedAdminDonor(userId, nickname)) return null;
    const avatarUrl = String(donor.avatar_url || '').trim();
    const safeAv = /^https?:\/\//i.test(avatarUrl) && !avatarUrl.includes('api.dicebear.com') && !avatarUrl.includes('ui-avatars.com')
      ? avatarUrl
      : '';
    return JSON.stringify({ mode: 'tiktok', user_id: userId, nickname, avatar_url: safeAv });
  }
  return null;
}

export function parseSavedBankDonor(rawJson) {
  if (!rawJson || typeof rawJson !== 'string') return null;
  let obj = null;
  try {
    obj = JSON.parse(rawJson);
  } catch {
    return null;
  }
  if (!obj || typeof obj !== 'object') return null;
  if (obj.mode === 'anonymous') {
    const anonymousName = String(obj.anonymousName || '').trim().slice(0, 60);
    if (!anonymousName || anonymousName.toLowerCase() === ANONYMOUS_DONOR_UID) return null;
    if (isBlockedAdminDonor('', anonymousName)) return null;
    return { mode: 'anonymous', anonymousName };
  }
  if (obj.mode === 'tiktok') {
    const userId = String(obj.user_id || '').trim().replace(/^@+/, '');
    if (!userId || userId.toLowerCase().startsWith('discord_') || isAnonymousUid(userId)) return null;
    const nickname = String(obj.nickname || userId).trim().slice(0, 80) || userId;
    if (isBlockedAdminDonor(userId, nickname)) return null;
    const avatarUrl = String(obj.avatar_url || '').trim();
    const safeAv = /^https?:\/\//i.test(avatarUrl) && !avatarUrl.includes('api.dicebear.com') && !avatarUrl.includes('ui-avatars.com')
      ? avatarUrl
      : '';
    return { mode: 'tiktok', user_id: userId, nickname, avatar_url: safeAv };
  }
  return null;
}

export const VIETQR_BIN_TO_CODE = {
  '970416': 'acb',
  '970452': 'klb',
  '970436': 'vcb',
  '970422': 'mb',
  '970415': 'icb',
  '970418': 'bidv',
  '970407': 'tcb',
  '970423': 'tpb',
  '970432': 'vpb',
  '970448': 'ocb',
  '970405': 'vba',
  '970443': 'shb',
  '970437': 'hdb',
  '970441': 'vib',
  '970426': 'msb',
  '970403': 'stb',
};

export const POPULAR_VIETQR_APPS = [
  { appId: 'mb', label: 'MBBank', shortCode: 'MB', logoUrl: 'https://cdn.vietqr.io/bank-app-icon/mb-ios.webp', autofill: true, dotColor: '#141ED2' },
  { appId: 'icb', label: 'VietinBank', shortCode: 'ICB', logoUrl: 'https://cdn.vietqr.io/bank-app-icon/icb-ios.webp', autofill: true, dotColor: '#005BAA' },
  { appId: 'bidv', label: 'BIDV', shortCode: 'BIDV', logoUrl: 'https://cdn.vietqr.io/bank-app-icon/bidv-ios.webp', autofill: true, dotColor: '#006B68' },
  { appId: 'acb', label: 'ACB', shortCode: 'ACB', logoUrl: 'https://cdn.vietqr.io/bank-app-icon/acb-ios.webp', autofill: true, dotColor: '#0066B3' },
  { appId: 'ocb', label: 'OCB', shortCode: 'OCB', logoUrl: 'https://cdn.vietqr.io/bank-app-icon/ocb-ios.webp', autofill: true, dotColor: '#008B45' },
  { appId: 'vcb', label: 'Vietcombank', shortCode: 'VCB', logoUrl: 'https://cdn.vietqr.io/bank-app-icon/vcb-ios.webp', autofill: false, dotColor: '#006E3C' },
  { appId: 'tcb', label: 'Techcombank', shortCode: 'TCB', logoUrl: 'https://cdn.vietqr.io/bank-app-icon/tcb-ios.webp', autofill: false, dotColor: '#D91E2A' },
  { appId: 'vpb', label: 'VPBank', shortCode: 'VPB', logoUrl: 'https://cdn.vietqr.io/bank-app-icon/vpb-ios.webp', autofill: false, dotColor: '#008641' },
  { appId: 'tpb', label: 'TPBank', shortCode: 'TPB', logoUrl: 'https://cdn.vietqr.io/bank-app-icon/tpb-ios.webp', autofill: false, dotColor: '#6D28D9' },
  { appId: 'vba', label: 'Agribank', shortCode: 'VBA', logoUrl: 'https://cdn.vietqr.io/bank-app-icon/vba-ios.webp', autofill: false, dotColor: '#991B1B' },
];

export function getVietQrBankCode(bin) {
  const clean = String(bin || '').trim();
  if (!clean) return '';
  return VIETQR_BIN_TO_CODE[clean] || clean.toLowerCase();
}

export function buildVietQrImageUrl({
  bin,
  accountNumber,
  amount,
  description,
  accountName,
} = {}) {
  const cleanBin = String(bin || '').trim();
  const cleanAcct = String(accountNumber || '').trim();
  if (!cleanBin || !cleanAcct) return '';

  const params = [];
  const amt = Math.floor(Number(amount) || 0);
  if (amt > 0) params.push(`amount=${encodeURIComponent(String(amt))}`);
  const desc = String(description || '').trim();
  if (desc) params.push(`addInfo=${encodeURIComponent(desc)}`);
  const name = String(accountName || '').trim();
  if (name) params.push(`accountName=${encodeURIComponent(name)}`);

  const base = `https://img.vietqr.io/image/${encodeURIComponent(cleanBin)}-${encodeURIComponent(cleanAcct)}-qr_only.png`;
  return params.length ? `${base}?${params.join('&')}` : base;
}

export function buildVietQrDeeplink({
  appId,
  bin,
  accountNumber,
  amount,
  description,
  accountName,
} = {}) {
  const cleanApp = String(appId || '').trim().toLowerCase();
  const cleanAcct = String(accountNumber || '').trim();
  const bankCode = getVietQrBankCode(bin);
  if (!cleanApp || !cleanAcct || !bankCode) return '';

  const params = [
    `app=${encodeURIComponent(cleanApp)}`,
    `ba=${encodeURIComponent(cleanAcct)}@${encodeURIComponent(bankCode)}`,
  ];
  const amt = Math.floor(Number(amount) || 0);
  if (amt > 0) params.push(`am=${encodeURIComponent(String(amt))}`);
  const desc = String(description || '').trim();
  if (desc) params.push(`tn=${encodeURIComponent(desc)}`);
  const name = String(accountName || '').trim();
  if (name) params.push(`bn=${encodeURIComponent(name)}`);

  return `https://dl.vietqr.io/pay?${params.join('&')}`;
}
