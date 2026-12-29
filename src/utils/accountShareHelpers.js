export const DEFAULT_SHOP_ORIGIN = 'https://shoptiengaming.com';
export const ACCOUNT_SHARE_PATH_PREFIX = '/acc/';

export function normalizeAccountShareKey(rawKey) {
  if (rawKey === null || rawKey === undefined) return '';
  const str = String(rawKey);
  let decoded = str;
  try {
    decoded = decodeURIComponent(str);
  } catch {
    decoded = str;
  }
  return decoded.trim().replace(/^#+/, '').trim();
}

export function getAccountShareKey(acc) {
  if (!acc) return '';
  const byCode = normalizeAccountShareKey(acc.code);
  if (byCode) return byCode;
  return normalizeAccountShareKey(acc.id);
}

export function isAccountAvailableForSale(acc) {
  return Boolean(acc) && !acc.is_sold && (acc.stock === undefined || acc.stock === null || Number(acc.stock) > 0);
}

export function buildAccountSharePath(acc) {
  const key = getAccountShareKey(acc);
  if (!key) return '/';
  return `${ACCOUNT_SHARE_PATH_PREFIX}${encodeURIComponent(key)}`;
}

export function buildAccountShareUrl(acc, origin) {
  const fallbackOrigin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : DEFAULT_SHOP_ORIGIN;
  const base = String(origin || fallbackOrigin).replace(/\/+$/, '');
  return `${base}${buildAccountSharePath(acc)}`;
}

export function parseAccountDeepLink(pathname, search = '') {
  const rawPath = String(pathname || '').trim();
  const lowerPath = rawPath.toLowerCase();
  if (lowerPath === '/play' || lowerPath.startsWith('/play/')) {
    return null;
  }

  const pathMatch = rawPath.match(/^\/(?:acc|nick)\/([^/]+)\/?$/i);
  if (pathMatch) {
    const key = normalizeAccountShareKey(pathMatch[1]);
    return key || null;
  }

  try {
    const params = new URLSearchParams(search || '');
    const fromQuery = normalizeAccountShareKey(params.get('acc') || params.get('nick') || '');
    return fromQuery || null;
  } catch {
    return null;
  }
}

export function findAccountByShareKey(accounts, shareKey) {
  if (!Array.isArray(accounts) || !shareKey) return null;
  const target = normalizeAccountShareKey(shareKey).toLowerCase();
  if (!target) return null;

  const codeMatches = accounts.filter(
    (a) => normalizeAccountShareKey(a?.code).toLowerCase() === target
  );
  if (codeMatches.length > 0) {
    return codeMatches.find((a) => isAccountAvailableForSale(a)) || codeMatches[0];
  }

  const idMatches = accounts.filter(
    (a) => normalizeAccountShareKey(a?.id).toLowerCase() === target
  );
  if (idMatches.length > 0) {
    return idMatches.find((a) => isAccountAvailableForSale(a)) || idMatches[0];
  }

  return null;
}

export function buildAccountDocumentTitle(acc) {
  const code = normalizeAccountShareKey(acc?.code || acc?.id);
  const rawTitle = String(acc?.title || '').replace(/\s+/g, ' ').trim();
  const cleanTitle = rawTitle.length > 60 ? `${rawTitle.slice(0, 60).trimEnd()}…` : rawTitle;
  return `Acc #${code}${cleanTitle ? ` — ${cleanTitle}` : ''} | Shop Tiến Gaming`;
}

export async function copyTextToClipboard(text) {
  const value = String(text ?? '');
  if (!value) return false;

  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === 'function' &&
      typeof window !== 'undefined' &&
      window.isSecureContext
    ) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // Fallback to execCommand below for WebViews / restricted clipboards
  }

  if (typeof document === 'undefined' || !document.body) {
    return false;
  }

  let textArea = null;
  try {
    textArea = document.createElement('textarea');
    textArea.value = value;
    textArea.setAttribute('readonly', '');
    textArea.style.position = 'fixed';
    textArea.style.left = '-9999px';
    textArea.style.top = '0';
    textArea.style.opacity = '0';
    document.body.appendChild(textArea);
    textArea.select();
    textArea.setSelectionRange(0, value.length);
    return Boolean(document.execCommand('copy'));
  } catch {
    return false;
  } finally {
    if (textArea && textArea.parentNode) {
      textArea.parentNode.removeChild(textArea);
    }
  }
}
