import { validateBoostUrgency } from './boostUrgencyHelpers.js';

export const DEFAULT_CUP_MAP_TIERS = [
  { key: 'easy', label: 'Map Dễ', shortLabel: 'Dễ', price: 2000 },
  { key: 'normal', label: 'Map Thường', shortLabel: 'Thường', price: 4000 },
  { key: 'hard', label: 'Map Khó', shortLabel: 'Khó', price: 6000 },
];

export const CUP_LOGIN_PLATFORMS = [
  { id: 'Zing', label: 'Zing', accountPlaceholder: 'Tên đăng nhập Zing...' },
  { id: 'Facebook', label: 'Facebook', accountPlaceholder: 'Email hoặc SĐT Facebook...' },
];

export const CUP_MAX_MAPS_PER_TIER = 999;
export const DEFAULT_CUP_BOOSTING_ID = 900001;

export function createDefaultCupService(overrides = {}) {
  const safeOverrides = overrides && typeof overrides === 'object' ? overrides : {};
  const rankOptions = Array.isArray(safeOverrides.rankOptions) && safeOverrides.rankOptions.length > 0
    ? safeOverrides.rankOptions
    : DEFAULT_CUP_MAP_TIERS.map(({ key, label, price }) => ({ key, label, price }));

  const base = {
    id: DEFAULT_CUP_BOOSTING_ID,
    type: 'cup',
    require_login: true,
    allow_quantity: false,
    price: Math.min(...DEFAULT_CUP_MAP_TIERS.map((t) => t.price)),
    oldPrice: null,
    discountPercent: 0,
    priceUnit: 'map',
    rankOptions,
    image: '',
    game: JSON.stringify({
      name: 'Zingspeed Mobile',
      avatar: '/game-icons/zingspeed-mobile.jpg',
      isFeatured: false,
      maxQuantityPerOrder: 0,
    }),
    title: 'Cày Cup theo map',
    desc: 'Tính tiền theo số lượng map đang thiếu cup trên nick, không tính theo số cup lẻ trong từng map.',
  };

  return {
    ...base,
    ...safeOverrides,
    __isDefaultCupFallback: safeOverrides.__isDefaultCupFallback ?? true,
  };
}

export function formatCupTierInlineSummary(tiers = DEFAULT_CUP_MAP_TIERS) {
  const activeTiers = Array.isArray(tiers) && tiers.length > 0 ? tiers : DEFAULT_CUP_MAP_TIERS;
  return activeTiers
    .map((tier) => {
      const shortName = tier.shortLabel || tier.label || tier.key;
      const price = Math.max(0, Math.round(Number(tier.price) || 0));
      const priceLabel = price > 0 && price % 1000 === 0
        ? `${price / 1000}k`
        : `${new Intl.NumberFormat('vi-VN').format(price)}đ`;
      return `${shortName} ${priceLabel}`;
    })
    .join(' · ');
}

export function sanitizeMapCount(value) {
  if (typeof value === 'boolean' || value === null || value === undefined) return 0;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed || !/^\d+$/.test(trimmed)) return 0;
    const parsed = Number(trimmed);
    if (!Number.isSafeInteger(parsed)) return 0;
    return Math.min(CUP_MAX_MAPS_PER_TIER, Math.max(0, parsed));
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || !Number.isInteger(value) || value <= 0) return 0;
    return Math.min(CUP_MAX_MAPS_PER_TIER, value);
  }
  return 0;
}

export function resolveCupTiers(cupService) {
  const options = Array.isArray(cupService?.rankOptions) ? cupService.rankOptions : [];
  if (options.length === 0) return DEFAULT_CUP_MAP_TIERS;

  return DEFAULT_CUP_MAP_TIERS.map((tier) => {
    const matched = options.find((opt) => opt && opt.key === tier.key);
    const customPrice = Number(matched?.price);
    if (Number.isFinite(customPrice) && customPrice > 0) {
      return {
        ...tier,
        label: typeof matched?.label === 'string' && matched.label.trim() ? matched.label.trim() : tier.label,
        price: Math.round(customPrice),
      };
    }
    return tier;
  });
}

export function calculateCupBoostOrder(counts = {}, tiers = DEFAULT_CUP_MAP_TIERS) {
  const safeCounts = counts && typeof counts === 'object' ? counts : {};
  const activeTiers = Array.isArray(tiers) && tiers.length > 0 ? tiers : DEFAULT_CUP_MAP_TIERS;

  const items = activeTiers.map((tier) => {
    const count = sanitizeMapCount(safeCounts[tier.key]);
    const unitPrice = Math.max(0, Math.round(Number(tier.price) || 0));
    const subtotal = count * unitPrice;
    return {
      key: tier.key,
      label: tier.label,
      shortLabel: tier.shortLabel || tier.label,
      unitPrice,
      count,
      subtotal,
    };
  });

  const totalMaps = items.reduce((sum, item) => sum + item.count, 0);
  const totalPrice = items.reduce((sum, item) => sum + item.subtotal, 0);
  const summaryParts = items
    .filter((item) => item.count > 0)
    .map((item) => `${item.count} ${item.shortLabel}`);

  return {
    items,
    totalMaps,
    totalPrice,
    summaryParts,
    summaryText: summaryParts.join(', '),
  };
}

export function buildCupOrderTitle(counts = {}, tiers = DEFAULT_CUP_MAP_TIERS, baseTitle = 'Cày Cup theo map') {
  const calc = calculateCupBoostOrder(counts, tiers);
  const titlePrefix = typeof baseTitle === 'string' && baseTitle.trim() ? baseTitle.trim() : 'Cày Cup theo map';
  if (calc.totalMaps <= 0) return titlePrefix;
  return `${titlePrefix} [${calc.summaryText} — ${calc.totalMaps} map]`;
}

export function validateCupOrderInput({
  counts = {},
  loginMethod = '',
  username = '',
  password = '',
  urgency = '',
  tiers = DEFAULT_CUP_MAP_TIERS,
} = {}) {
  const calc = calculateCupBoostOrder(counts, tiers);
  if (calc.totalMaps <= 0 || calc.totalPrice <= 0) {
    return {
      valid: false,
      error: 'Vui lòng nhập ít nhất 1 map bị thiếu cup cần cày.',
      calc,
    };
  }

  const allowedPlatforms = CUP_LOGIN_PLATFORMS.map((p) => p.id);
  if (!allowedPlatforms.includes(loginMethod)) {
    return {
      valid: false,
      error: 'Vui lòng chọn nền tảng đăng nhập Zing hoặc Facebook.',
      calc,
    };
  }

  if (typeof username !== 'string' || !username.trim()) {
    return {
      valid: false,
      error: 'Vui lòng nhập tài khoản đăng nhập.',
      calc,
    };
  }

  if (typeof password !== 'string' || !password.trim()) {
    return {
      valid: false,
      error: 'Vui lòng nhập mật khẩu tài khoản.',
      calc,
    };
  }

  const urgencyCheck = validateBoostUrgency(urgency);
  if (!urgencyCheck.valid) {
    return {
      valid: false,
      error: urgencyCheck.error,
      calc,
    };
  }

  return {
    valid: true,
    error: null,
    calc,
    urgencyOption: urgencyCheck.option,
  };
}
