import { isBlockedAdminDonor } from './donatePaymentHelpers.js';

const TIKTOK_HANDLE_RE = /^[A-Za-z0-9._-]{2,64}$/;
const ALLOWED_TIKTOK_HOSTS = new Set([
  'tiktok.com',
  'www.tiktok.com',
  'm.tiktok.com',
  'vt.tiktok.com',
  'vm.tiktok.com',
]);

export function isValidTikTokHandle(rawHandle) {
  const handle = String(rawHandle || '').trim().replace(/^@+/, '');
  if (!TIKTOK_HANDLE_RE.test(handle)) return false;
  if (isBlockedAdminDonor(handle)) return false;
  return true;
}

export function isAllowedTikTokUrl(rawUrl) {
  const raw = String(rawUrl || '').trim();
  if (!raw) return false;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    return ALLOWED_TIKTOK_HOSTS.has(u.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function extractScriptJsonById(html, scriptId) {
  const source = String(html || '');
  const re = new RegExp(
    `<script[^>]*id=["']${scriptId}["'][^>]*>([\\s\\S]*?)<\\/script>`,
    'i'
  );
  const match = source.match(re);
  if (!match || !match[1]) return null;
  try {
    return JSON.parse(match[1].trim());
  } catch {
    return null;
  }
}

function formatParsedUser(userObj) {
  if (!userObj || typeof userObj !== 'object') return null;
  const uniqueId = String(userObj.uniqueId || userObj.unique_id || '').trim().replace(/^@+/, '');
  if (!uniqueId || !TIKTOK_HANDLE_RE.test(uniqueId)) return null;
  const nickname = String(userObj.nickname || uniqueId).trim().slice(0, 80) || uniqueId;
  if (isBlockedAdminDonor(uniqueId, nickname)) return null;
  const avatarUrl = String(
    userObj.avatarMedium || userObj.avatarLarger || userObj.avatarThumb || ''
  ).trim();
  return {
    user_id: uniqueId,
    nickname,
    avatar_url: /^https?:\/\//i.test(avatarUrl) ? avatarUrl : '',
    verified: Boolean(userObj.verified),
  };
}

export function parseTikTokProfileHtml(html, requestedHandle = '') {
  const source = String(html || '');
  if (!source) return null;

  const universalData = extractScriptJsonById(source, '__UNIVERSAL_DATA_FOR_REHYDRATION__');
  const universalUser =
    universalData?.__DEFAULT_SCOPE__?.['webapp.user-detail']?.userInfo?.user;
  const fromUniversal = formatParsedUser(universalUser);
  if (fromUniversal) return fromUniversal;

  const sigiData = extractScriptJsonById(source, 'SIGI_STATE');
  const usersMap = sigiData?.UserModule?.users;
  if (usersMap && typeof usersMap === 'object') {
    const reqLower = String(requestedHandle || '').trim().replace(/^@+/, '').toLowerCase();
    let matchedUser = null;
    if (reqLower) {
      for (const [k, u] of Object.entries(usersMap)) {
        const uid = String((u && u.uniqueId) || k || '').trim().toLowerCase();
        if (uid === reqLower) {
          matchedUser = u;
          break;
        }
      }
    }
    if (!matchedUser) {
      matchedUser = Object.values(usersMap)[0] || null;
    }
    const fromSigi = formatParsedUser(matchedUser);
    if (fromSigi) return fromSigi;
  }

  return null;
}
