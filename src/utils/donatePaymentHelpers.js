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
