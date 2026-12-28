import { parseBoostRequestInfo } from './boostUrgencyHelpers.js';

export const DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT = 5;
export const DEFAULT_GAME_TOPUP_SERVICE_ID = 910001;
export const GAME_TOPUP_MAX_QUANTITY = 999;
export const GAME_TOPUP_MAX_PAYABLE_AMOUNT = 10_000_000_000;

export const GAME_TOPUP_MIN_STOCKPILE_POINTS = 10;
export const GAME_TOPUP_MAX_STOCKPILE_POINTS = 1490;
export const GAME_TOPUP_STOCKPILE_PRESETS = [100, 500, 1000, 1490];

export const GAME_TOPUP_PACKAGES = [
  { id: 'pack_20', name: '80 Kim Cương', points: 20, faceValue: 20000 },
  { id: 'pack_crown_30', name: 'Vương Miện Chí Tôn', points: 30, faceValue: 30000 },
  { id: 'pack_50', name: '200 Kim Cương', points: 50, faceValue: 50000 },
  { id: 'pack_100', name: '400 Kim Cương', points: 100, faceValue: 100000 },
  { id: 'pack_200', name: '800 Kim Cương', points: 200, faceValue: 200000 },
  { id: 'pack_500', name: '2000 Kim Cương', points: 500, faceValue: 500000 },
  { id: 'pack_1000', name: '4000 Kim Cương', points: 1000, faceValue: 1000000 },
  { id: 'pack_1500', name: '6000 Kim Cương', points: 1500, faceValue: 1500000 },
];

export const GAME_TOPUP_DENOMINATIONS = GAME_TOPUP_PACKAGES.map((p) => p.faceValue);

export const GAME_TOPUP_GAMES = [
  {
    id: 'zingspeed',
    name: 'Zingspeed Mobile',
    avatar: '/game-icons/zingspeed-mobile.jpg',
    loginPlatforms: ['Zing'],
  },
];

export function getGameTopupGame(gameId) {
  return GAME_TOPUP_GAMES.find((g) => g.id === gameId) || GAME_TOPUP_GAMES[0];
}

export function getGameTopupPackage(packageId) {
  return (
    GAME_TOPUP_PACKAGES.find((p) => p.id === packageId) ||
    GAME_TOPUP_PACKAGES.find((p) => p.id === 'pack_100') ||
    GAME_TOPUP_PACKAGES[0]
  );
}

export function sanitizeTopupQuantity(value) {
  if (typeof value === 'boolean' || value === null || value === undefined) return 1;
  const parsed = typeof value === 'string'
    ? (/^\d+$/.test(value.trim()) ? Number(value.trim()) : NaN)
    : Number(value);
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed < 1) return 1;
  return Math.min(GAME_TOPUP_MAX_QUANTITY, parsed);
}

export function sanitizePackageQuantity(value) {
  if (typeof value === 'boolean' || value === null || value === undefined) return 0;
  const parsed = typeof value === 'string'
    ? (/^\d+$/.test(value.trim()) ? Number(value.trim()) : NaN)
    : Number(value);
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed <= 0) return 0;
  return Math.min(GAME_TOPUP_MAX_QUANTITY, parsed);
}

export function normalizeGameTopupSelections(packageQuantities) {
  const countsById = new Map();
  if (Array.isArray(packageQuantities)) {
    for (const entry of packageQuantities) {
      if (!entry || typeof entry !== 'object') continue;
      const pkgId = typeof entry.packageId === 'string' ? entry.packageId.trim() : '';
      if (!pkgId) continue;
      const qty = sanitizePackageQuantity(entry.quantity);
      if (qty > 0) {
        countsById.set(pkgId, Math.min(GAME_TOPUP_MAX_QUANTITY, (countsById.get(pkgId) || 0) + qty));
      }
    }
  } else if (packageQuantities && typeof packageQuantities === 'object') {
    for (const [pkgId, rawQty] of Object.entries(packageQuantities)) {
      const qty = sanitizePackageQuantity(rawQty);
      if (qty > 0) {
        countsById.set(pkgId, Math.min(GAME_TOPUP_MAX_QUANTITY, (countsById.get(pkgId) || 0) + qty));
      }
    }
  }

  const normalized = [];
  for (const pack of GAME_TOPUP_PACKAGES) {
    const qty = countsById.get(pack.id) || 0;
    if (qty > 0) {
      normalized.push({
        packageId: pack.id,
        name: pack.name,
        points: pack.points,
        faceValue: pack.faceValue,
        quantity: qty,
      });
    }
  }
  return normalized;
}

export function calculateMultiPackageTopupPricing(
  packageQuantities,
  discountPercent = DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT
) {
  const normalized = normalizeGameTopupSelections(packageQuantities);
  const rawPct = Number(discountPercent);
  const pct = Number.isFinite(rawPct) ? Math.max(0, Math.min(50, rawPct)) : DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT;

  const items = normalized.map((entry) => {
    const itemFace = entry.faceValue * entry.quantity;
    const itemDiscount = Math.floor((itemFace * pct) / 100);
    return {
      packageId: entry.packageId,
      name: entry.name,
      points: entry.points,
      faceValue: entry.faceValue,
      quantity: entry.quantity,
      totalPoints: entry.points * entry.quantity,
      totalFaceValue: itemFace,
      discountAmount: itemDiscount,
      payableAmount: Math.max(0, itemFace - itemDiscount),
    };
  });

  const totalQuantity = items.reduce((sum, it) => sum + it.quantity, 0);
  const totalPoints = items.reduce((sum, it) => sum + it.totalPoints, 0);
  const totalFaceValue = items.reduce((sum, it) => sum + it.totalFaceValue, 0);
  const discountAmount = Math.floor((totalFaceValue * pct) / 100);
  const payableAmount = Math.max(0, totalFaceValue - discountAmount);
  const summaryParts = items.map((it) => (it.quantity > 1 ? `${it.name} x${it.quantity}` : it.name));

  return {
    items,
    totalQuantity,
    totalPoints,
    faceValue: items.length === 1 ? items[0].faceValue : totalFaceValue,
    quantity: items.length === 1 ? items[0].quantity : totalQuantity,
    discountPercent: pct,
    totalFaceValue,
    discountAmount,
    payableAmount,
    summaryParts,
    summaryText: summaryParts.join(' + '),
  };
}

export function sanitizeStockpilePoints(value) {
  if (typeof value === 'boolean' || value === null || value === undefined) return 0;
  const parsed = typeof value === 'string'
    ? (/^\d+$/.test(value.trim()) ? Number(value.trim()) : NaN)
    : Number(value);
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed <= 0) return 0;
  return Math.min(GAME_TOPUP_MAX_STOCKPILE_POINTS, parsed);
}

export function calculateGameTopupPricing(
  faceValue,
  quantity = 1,
  discountPercent = DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT
) {
  const numericFace = Number(faceValue);
  const safeFace = Number.isFinite(numericFace) && numericFace > 0 ? Math.round(numericFace) : 0;
  const qty = sanitizeTopupQuantity(quantity);
  const rawPct = Number(discountPercent);
  const pct = Number.isFinite(rawPct) ? Math.max(0, Math.min(50, rawPct)) : DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT;

  const totalFaceValue = safeFace * qty;
  const discountAmount = Math.floor((totalFaceValue * pct) / 100);
  const payableAmount = Math.max(0, totalFaceValue - discountAmount);

  return {
    faceValue: safeFace,
    quantity: qty,
    discountPercent: pct,
    totalFaceValue,
    discountAmount,
    payableAmount,
  };
}

export function sanitizeCharacterId(raw) {
  return typeof raw === 'string' ? raw.trim() : '';
}

export function isValidCharacterId(raw) {
  const cleaned = sanitizeCharacterId(raw);
  if (cleaned.length < 6 || cleaned.length > 64) return false;
  if (!/^[A-Za-z0-9_-]+$/.test(cleaned)) return false;
  const digitCount = (cleaned.match(/\d/g) || []).length;
  return digitCount >= 6;
}

export function validateGameTopupInput({
  gameId = 'zingspeed',
  mode = 'package',
  packageId = 'pack_100',
  packageQuantities,
  faceValue,
  quantity = 1,
  stockpilePoints = 0,
  loginMethod = 'Zing',
  username = '',
  password = '',
  characterId = '',
  discountPercent = DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT,
} = {}) {
  const game = getGameTopupGame(gameId);
  const normalizedMode = mode === 'point' ? 'point' : 'package';

  let selectedPackage = null;
  let selectedItems = [];
  let totalQuantity = 1;
  let pricing = calculateGameTopupPricing(0, 1, discountPercent);
  let totalPoints = 0;

  if (normalizedMode === 'point') {
    const rawNum =
      typeof stockpilePoints === 'string'
        ? (/^\d+$/.test(stockpilePoints.trim()) ? Number(stockpilePoints.trim()) : NaN)
        : Number(stockpilePoints);

    if (
      typeof stockpilePoints === 'boolean' ||
      !Number.isFinite(rawNum) ||
      !Number.isInteger(rawNum) ||
      rawNum < GAME_TOPUP_MIN_STOCKPILE_POINTS ||
      rawNum > GAME_TOPUP_MAX_STOCKPILE_POINTS
    ) {
      return {
        valid: false,
        error: `Số Point nạp phải từ ${GAME_TOPUP_MIN_STOCKPILE_POINTS} đến tối đa ${new Intl.NumberFormat('vi-VN').format(GAME_TOPUP_MAX_STOCKPILE_POINTS)} Point.`,
        game,
        mode: normalizedMode,
        pricing,
      };
    }

    pricing = calculateGameTopupPricing(rawNum * 1000, 1, discountPercent);
    selectedPackage = {
      id: 'stockpile_point',
      name: 'Nạp Point',
      points: rawNum,
      faceValue: rawNum * 1000,
    };
    selectedItems = [];
    totalQuantity = 1;
    totalPoints = rawNum;
  } else if (packageQuantities !== undefined && packageQuantities !== null) {
    const rawEntries = [];
    if (Array.isArray(packageQuantities)) {
      for (const entry of packageQuantities) {
        if (!entry || typeof entry !== 'object') {
          return {
            valid: false,
            error: 'Vui lòng chọn gói nạp Zingspeed Mobile hợp lệ.',
            game,
            mode: normalizedMode,
            pricing,
          };
        }
        rawEntries.push([typeof entry.packageId === 'string' ? entry.packageId.trim() : '', entry.quantity]);
      }
    } else if (typeof packageQuantities === 'object') {
      for (const [pkgId, rawQty] of Object.entries(packageQuantities)) {
        rawEntries.push([pkgId, rawQty]);
      }
    } else {
      return {
        valid: false,
        error: 'Vui lòng chọn gói nạp Zingspeed Mobile hợp lệ.',
        game,
        mode: normalizedMode,
        pricing,
      };
    }

    for (const [pkgId, rawQty] of rawEntries) {
      if (rawQty === undefined || rawQty === null || rawQty === '' || rawQty === 0 || rawQty === '0') {
        continue;
      }
      if (typeof rawQty === 'boolean') {
        return {
          valid: false,
          error: `Số lượng mỗi gói phải là số nguyên từ 1 đến ${GAME_TOPUP_MAX_QUANTITY}.`,
          game,
          mode: normalizedMode,
          pricing,
        };
      }
      const parsedQty = typeof rawQty === 'string'
        ? (/^-?\d+$/.test(rawQty.trim()) ? Number(rawQty.trim()) : NaN)
        : Number(rawQty);
      if (!Number.isFinite(parsedQty) || !Number.isInteger(parsedQty) || parsedQty < 0 || parsedQty > GAME_TOPUP_MAX_QUANTITY) {
        return {
          valid: false,
          error: `Số lượng mỗi gói phải là số nguyên từ 1 đến ${GAME_TOPUP_MAX_QUANTITY}.`,
          game,
          mode: normalizedMode,
          pricing,
        };
      }
      if (parsedQty === 0) continue;
      if (!GAME_TOPUP_PACKAGES.some((p) => p.id === pkgId)) {
        return {
          valid: false,
          error: 'Vui lòng chọn gói nạp Zingspeed Mobile hợp lệ.',
          game,
          mode: normalizedMode,
          pricing,
        };
      }
    }

    const multi = calculateMultiPackageTopupPricing(packageQuantities, discountPercent);
    if (multi.items.length === 0 || multi.totalQuantity <= 0) {
      return {
        valid: false,
        error: 'Vui lòng chọn ít nhất 1 gói nạp Zingspeed Mobile.',
        game,
        mode: normalizedMode,
        pricing: multi,
      };
    }

    if (multi.payableAmount > GAME_TOPUP_MAX_PAYABLE_AMOUNT) {
      return {
        valid: false,
        error: 'Tổng giá trị đơn hàng vượt quá giới hạn tối đa cho 1 lần thanh toán. Vui lòng tách thành nhiều đơn nhỏ hơn.',
        game,
        mode: normalizedMode,
        pricing: multi,
      };
    }

    selectedItems = multi.items;
    totalQuantity = multi.totalQuantity;
    totalPoints = multi.totalPoints;
    pricing = multi;
    selectedPackage = multi.items.length === 1
      ? {
          id: multi.items[0].packageId,
          name: multi.items[0].name,
          points: multi.items[0].points,
          faceValue: multi.items[0].faceValue,
        }
      : {
          id: 'multi_package',
          name: multi.summaryText,
          points: multi.totalPoints,
          faceValue: multi.totalFaceValue,
        };
  } else {
    const matchedById = packageId ? GAME_TOPUP_PACKAGES.find((p) => p.id === packageId) : null;
    const numericFace = faceValue !== undefined && faceValue !== null && faceValue !== '' ? Number(faceValue) : NaN;
    const matchedByFace = Number.isFinite(numericFace)
      ? GAME_TOPUP_PACKAGES.find((p) => p.faceValue === numericFace)
      : null;
    selectedPackage = matchedById || matchedByFace || null;

    if (!selectedPackage || (Number.isFinite(numericFace) && matchedById && matchedById.faceValue !== numericFace)) {
      return {
        valid: false,
        error: 'Vui lòng chọn gói nạp Zingspeed Mobile hợp lệ.',
        game,
        mode: normalizedMode,
        pricing,
      };
    }

    pricing = calculateGameTopupPricing(selectedPackage.faceValue, quantity, discountPercent);
    if (pricing.payableAmount > GAME_TOPUP_MAX_PAYABLE_AMOUNT) {
      return {
        valid: false,
        error: 'Tổng giá trị đơn hàng vượt quá giới hạn tối đa cho 1 lần thanh toán. Vui lòng tách thành nhiều đơn nhỏ hơn.',
        game,
        mode: normalizedMode,
        pricing,
      };
    }

    totalQuantity = pricing.quantity;
    totalPoints = selectedPackage.points * pricing.quantity;
    selectedItems = [{
      packageId: selectedPackage.id,
      name: selectedPackage.name,
      points: selectedPackage.points,
      faceValue: selectedPackage.faceValue,
      quantity: pricing.quantity,
      totalPoints,
      totalFaceValue: pricing.totalFaceValue,
      discountAmount: pricing.discountAmount,
      payableAmount: pricing.payableAmount,
    }];
  }

  if (loginMethod !== 'Zing') {
    return {
      valid: false,
      error: 'Dịch vụ nạp Zingspeed Mobile hiện chỉ hỗ trợ tài khoản Zing.',
      game,
      mode: normalizedMode,
      pricing,
    };
  }

  if (typeof username !== 'string' || !username.trim()) {
    return {
      valid: false,
      error: 'Vui lòng nhập tài khoản đăng nhập game.',
      game,
      mode: normalizedMode,
      pricing,
    };
  }

  if (typeof password !== 'string' || !password.trim()) {
    return {
      valid: false,
      error: 'Vui lòng nhập mật khẩu tài khoản game.',
      game,
      mode: normalizedMode,
      pricing,
    };
  }

  const cleanedCharacterId = sanitizeCharacterId(characterId);
  if (!isValidCharacterId(cleanedCharacterId)) {
    return {
      valid: false,
      error: 'Vui lòng nhập đầy đủ dãy số ID nhân vật (VD: 11822382828471216-14926768) như hình hướng dẫn.',
      game,
      mode: normalizedMode,
      pricing,
    };
  }

  return {
    valid: true,
    error: null,
    game,
    mode: normalizedMode,
    selectedPackage,
    selectedItems,
    totalQuantity,
    totalPoints,
    pricing,
    characterId: cleanedCharacterId,
  };
}

export function buildGameTopupOrderTitle({
  mode = 'package',
  packageName = '',
  items,
  totalPoints = 0,
  totalFaceValue = 0,
  payableAmount = 0,
  discountPercent = DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT,
  quantity = 1,
} = {}) {
  const fmtVnd = (n) => `${new Intl.NumberFormat('vi-VN').format(Number(n) || 0)}đ`;
  const fmtNum = (n) => new Intl.NumberFormat('vi-VN').format(Number(n) || 0);
  if (mode === 'point') {
    return `Nạp Zingspeed Mobile -${discountPercent}% · Nạp ${fmtNum(totalPoints)} Point [${fmtVnd(totalFaceValue)} -> ${fmtVnd(payableAmount)}]`;
  }
  if (Array.isArray(items) && items.length > 0) {
    if (items.length === 1) {
      const it = items[0];
      const qty = sanitizeTopupQuantity(it.quantity);
      const qtyPart = qty > 1 ? ` x${qty}` : '';
      const nameLabel = typeof it.name === 'string' && it.name.trim() ? it.name.trim() : (typeof packageName === 'string' ? packageName.trim() : '');
      const pkgLabel = nameLabel ? ` · ${nameLabel}${qtyPart}` : qtyPart;
      const ptsPart = totalPoints > 0 ? ` (${fmtNum(totalPoints)} Point)` : '';
      return `Nạp Zingspeed Mobile -${discountPercent}%${pkgLabel}${ptsPart} [${fmtVnd(totalFaceValue)} -> ${fmtVnd(payableAmount)}]`;
    }
    const itemsLabel = items
      .map((it) => `${String(it.name || '').trim() || it.packageId} x${sanitizeTopupQuantity(it.quantity)}`)
      .join(' + ');
    const ptsPart = totalPoints > 0 ? ` (${fmtNum(totalPoints)} Point)` : '';
    return `Nạp Zingspeed Mobile -${discountPercent}% · ${itemsLabel}${ptsPart} [${fmtVnd(totalFaceValue)} -> ${fmtVnd(payableAmount)}]`;
  }
  const qty = sanitizeTopupQuantity(quantity);
  const qtyPart = qty > 1 ? ` x${qty}` : '';
  const pkgLabel = typeof packageName === 'string' && packageName.trim() ? ` · ${packageName.trim()}${qtyPart}` : qtyPart;
  const ptsPart = totalPoints > 0 ? ` (${fmtNum(totalPoints)} Point)` : '';
  return `Nạp Zingspeed Mobile -${discountPercent}%${pkgLabel}${ptsPart} [${fmtVnd(totalFaceValue)} -> ${fmtVnd(payableAmount)}]`;
}

export function getGameTopupOrderItems(reqInfo) {
  if (!reqInfo || reqInfo.topupMode === 'point') return [];
  if (Array.isArray(reqInfo.items) && reqInfo.items.length > 0) {
    return reqInfo.items
      .filter((it) => it && typeof it === 'object')
      .map((it) => {
        const qty = sanitizePackageQuantity(it.quantity) || 1;
        const unitFace = Number(it.faceValue) || 0;
        const unitPoints = Number(it.points) || 0;
        const itemFace = Number(it.totalFaceValue) || unitFace * qty;
        const itemPoints = Number(it.totalPoints) || unitPoints * qty;
        const itemDiscount = Number(it.discountAmount);
        const itemPayable = Number(it.payableAmount);
        return {
          packageId: String(it.packageId || ''),
          name: String(it.name || it.packageName || ''),
          points: unitPoints,
          faceValue: unitFace,
          quantity: qty,
          totalPoints: itemPoints,
          totalFaceValue: itemFace,
          payableAmount: Number.isFinite(itemPayable)
            ? itemPayable
            : Math.max(0, itemFace - (Number.isFinite(itemDiscount) ? itemDiscount : Math.floor((itemFace * (Number(reqInfo.discountPercent) || DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT)) / 100))),
        };
      });
  }
  if (reqInfo.packageName || reqInfo.packageId) {
    const qty = sanitizePackageQuantity(reqInfo.quantity) || 1;
    const totalFace = Number(reqInfo.totalFaceValue) || (Number(reqInfo.faceValue) || 0) * qty;
    const totalPts = Number(reqInfo.points) || 0;
    const unitFace = Number(reqInfo.faceValue) || (qty > 0 ? Math.round(totalFace / qty) : 0);
    const unitPoints = qty > 0 ? Math.round(totalPts / qty) : totalPts;
    return [{
      packageId: String(reqInfo.packageId || ''),
      name: String(reqInfo.packageName || 'Gói nạp'),
      points: unitPoints,
      faceValue: unitFace,
      quantity: qty,
      totalPoints: totalPts,
      totalFaceValue: totalFace,
      payableAmount: Number(reqInfo.amount) || 0,
    }];
  }
  return [];
}

export function isGameTopupRequest(req) {
  return parseBoostRequestInfo(req?.info)?.orderType === 'game_topup';
}

export function resolveGameTopupPaymentState({
  currentUser = null,
  payableAmount = 0,
  preferredMethod = 'auto',
} = {}) {
  const isLoggedIn = Boolean(currentUser?.id);
  const walletBalance = Math.max(0, Math.floor(Number(currentUser?.balance) || 0));
  const parsedAmount = Math.max(0, Math.floor(Number(payableAmount) || 0));
  const showPaymentSelector = isLoggedIn;
  const isWalletEmpty = isLoggedIn && walletBalance <= 0;
  const canUseWallet = isLoggedIn && parsedAmount > 0 && walletBalance >= parsedAmount;
  const shortfall =
    isLoggedIn && parsedAmount > walletBalance ? parsedAmount - walletBalance : 0;

  let effectiveMethod = 'qr';
  if (preferredMethod !== 'qr' && canUseWallet) {
    effectiveMethod = 'wallet';
  }

  const balanceAfter = canUseWallet ? walletBalance - parsedAmount : walletBalance;

  return {
    isLoggedIn,
    walletBalance,
    showPaymentSelector,
    isWalletEmpty,
    canUseWallet,
    effectiveMethod,
    shortfall,
    balanceAfter,
  };
}

export function parseTransactionAccDetails(raw) {
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw;
  }
  return {};
}

export function isGameTopupRefundTx(tx) {
  if (!tx) return false;
  if (tx.type === 'game_topup_refund') return true;
  if (tx.type !== 'game_topup') return false;
  const accDetails = parseTransactionAccDetails(tx.accDetails);
  if (accDetails.isRefund) return true;
  if (Number(tx.amount) < 0) return true;
  return /hoàn tiền/i.test(String(tx.action || ''));
}

export function isGameTopupPaymentTx(tx) {
  if (!tx || tx.type !== 'game_topup') return false;
  return !isGameTopupRefundTx(tx);
}

export function isGameTopupOrderForUser(req, currentUser) {
  if (!currentUser || !isGameTopupRequest(req)) return false;
  const info = parseBoostRequestInfo(req.info);
  if (currentUser.id && info.userId === currentUser.id) return true;
  return Boolean(currentUser.name && req.user === currentUser.name);
}

export function isGameTopupTxForUser(tx, currentUser) {
  if (!currentUser || !tx) return false;
  if (tx.type !== 'game_topup' && tx.type !== 'game_topup_refund') return false;
  const accDetails = parseTransactionAccDetails(tx.accDetails);
  if (currentUser.id && accDetails.userId === currentUser.id) return true;
  return Boolean(currentUser.name && tx.user === currentUser.name);
}

export function findMatchingTopupPaymentTx(transactions = [], req = null) {
  if (!req || !Array.isArray(transactions)) return null;
  const reqId = req.id;
  if (reqId) {
    const byReqCol = transactions.find((tx) => tx?.reqId && tx.reqId === reqId && !isGameTopupRefundTx(tx));
    if (byReqCol) return byReqCol;
    const byDetailsReqId = transactions.find(
      (tx) => isGameTopupPaymentTx(tx) && parseTransactionAccDetails(tx.accDetails).reqId === reqId
    );
    if (byDetailsReqId) return byDetailsReqId;
  }
  const title = String(req.boostingTitle || '');
  if (!title) return null;
  return (
    transactions.find(
      (tx) =>
        isGameTopupPaymentTx(tx) &&
        tx.user === req.user &&
        (tx.action === title || String(tx.action || '').startsWith(title)) &&
        tx.date === req.date
    ) || null
  );
}

export function findMatchingTopupRefundTx(transactions = [], req = null) {
  if (!req || !Array.isArray(transactions)) return null;
  const reqId = req.id;
  if (reqId) {
    const byReqCol = transactions.find((tx) => isGameTopupRefundTx(tx) && tx?.reqId && tx.reqId === reqId);
    if (byReqCol) return byReqCol;
    const byDetailsReqId = transactions.find(
      (tx) => isGameTopupRefundTx(tx) && parseTransactionAccDetails(tx.accDetails).reqId === reqId
    );
    if (byDetailsReqId) return byDetailsReqId;
  }
  const title = String(req.boostingTitle || '');
  if (!title) return null;
  return (
    transactions.find(
      (tx) =>
        isGameTopupRefundTx(tx) &&
        tx.user === req.user &&
        String(tx.action || '').includes(title)
    ) || null
  );
}

export function buildGameTopupHistoryEntries({
  boostingRequests = [],
  transactions = [],
  currentUser = null,
} = {}) {
  if (!currentUser) return [];
  const safeReqs = Array.isArray(boostingRequests) ? boostingRequests : [];
  const safeTxs = Array.isArray(transactions) ? transactions : [];

  const userOrders = safeReqs.filter((req) => isGameTopupOrderForUser(req, currentUser));
  const userTxs = safeTxs.filter((tx) => isGameTopupTxForUser(tx, currentUser));
  const orderIds = new Set(userOrders.map((r) => r.id).filter(Boolean));
  const matchedPaymentTxIds = new Set();

  const entries = userOrders.map((req) => {
    const info = parseBoostRequestInfo(req.info);
    const paymentTx = findMatchingTopupPaymentTx(userTxs, req);
    if (paymentTx?.id) matchedPaymentTxIds.add(paymentTx.id);
    const refundTx = findMatchingTopupRefundTx(userTxs, req);
    const paymentMethod =
      info.paymentMethod || parseTransactionAccDetails(paymentTx?.accDetails).paymentMethod || 'wallet';

    return {
      kind: 'order',
      id: req.id,
      req,
      info,
      paymentMethod,
      paymentTx,
      refundTx,
      created_at: req.created_at,
      date: req.date,
    };
  });

  for (const tx of userTxs) {
    const accDetails = parseTransactionAccDetails(tx.accDetails);
    if (isGameTopupRefundTx(tx)) {
      entries.push({
        kind: 'refund',
        id: tx.id,
        tx,
        accDetails,
        amount: Math.abs(Number(tx.amount) || 0),
        balanceAfter: accDetails.balanceAfter,
        created_at: tx.created_at,
        date: tx.date,
      });
      continue;
    }

    if (isGameTopupPaymentTx(tx)) {
      const linkedReqId = tx.reqId || accDetails.reqId;
      if (matchedPaymentTxIds.has(tx.id) || (linkedReqId && orderIds.has(linkedReqId))) {
        continue;
      }
      entries.push({
        kind: 'payment_only',
        id: tx.id,
        tx,
        accDetails,
        created_at: tx.created_at,
        date: tx.date,
      });
    }
  }

  return entries;
}
