export const NON_WALLET_DEPOSIT_TYPES = new Set([
  'live_donate',
  'game_topup',
  'buy_account',
  'cup_boost',
  'boost_service',
]);

export const NON_WALLET_DEPOSIT_FILTER =
  '(live_donate,game_topup,buy_account,cup_boost,boost_service)';

export const PAYOS_MIN_AMOUNT = 2000;

export const GUEST_BOOST_ORDERS_STORAGE_KEY = 'shop_guest_boost_orders';

export function isWalletDepositRecord(record) {
  return Boolean(record) && !NON_WALLET_DEPOSIT_TYPES.has(record.type);
}

export function resolveDirectQrPaymentState({
  currentUser = null,
  payableAmount = 0,
  preferredMethod = 'auto',
} = {}) {
  const isLoggedIn = Boolean(currentUser?.id);
  const walletBalance = Math.max(0, Math.floor(Number(currentUser?.balance) || 0));
  const parsedAmount = Math.max(0, Math.floor(Number(payableAmount) || 0));
  const showWalletOption = isLoggedIn && walletBalance > 0;
  const canUseWallet = showWalletOption && (parsedAmount === 0 || walletBalance >= parsedAmount);
  const isPartialWallet = showWalletOption && parsedAmount > 0 && walletBalance < parsedAmount;
  const maxWalletForHybrid = parsedAmount > PAYOS_MIN_AMOUNT ? parsedAmount - PAYOS_MIN_AMOUNT : 0;
  const hybridWalletAmount = isPartialWallet ? Math.min(walletBalance, maxWalletForHybrid) : 0;
  const hybridQrAmount = isPartialWallet && hybridWalletAmount > 0 ? parsedAmount - hybridWalletAmount : 0;
  const canUseHybrid =
    isPartialWallet && hybridWalletAmount > 0 && hybridQrAmount >= PAYOS_MIN_AMOUNT;
  const shortfall = isPartialWallet ? parsedAmount - walletBalance : 0;

  let effectiveMethod = 'qr';
  if (!showWalletOption) {
    effectiveMethod = 'qr';
  } else if (canUseWallet) {
    effectiveMethod = preferredMethod === 'qr' ? 'qr' : 'wallet';
  } else if (canUseHybrid) {
    effectiveMethod = preferredMethod === 'qr' ? 'qr' : 'hybrid';
  } else {
    effectiveMethod = 'qr';
  }

  const walletAmountToUse =
    effectiveMethod === 'wallet'
      ? parsedAmount
      : effectiveMethod === 'hybrid'
        ? hybridWalletAmount
        : 0;
  const qrAmountToPay =
    effectiveMethod === 'wallet'
      ? 0
      : effectiveMethod === 'hybrid'
        ? hybridQrAmount
        : parsedAmount;
  const balanceAfter = showWalletOption ? Math.max(0, walletBalance - walletAmountToUse) : 0;

  return {
    isLoggedIn,
    walletBalance,
    showWalletOption,
    canUseWallet,
    canUseHybrid,
    hybridWalletAmount,
    hybridQrAmount,
    walletAmountToUse,
    qrAmountToPay,
    effectiveMethod,
    shortfall,
    balanceAfter,
  };
}

export function loadGuestBoostOrders() {
  try {
    const raw = JSON.parse(localStorage.getItem(GUEST_BOOST_ORDERS_STORAGE_KEY) || '[]');
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((o) => o && Number.isFinite(Number(o.orderCode)))
      .slice(0, 15)
      .map((o) => ({
        orderCode: Number(o.orderCode),
        reqId: String(o.reqId || `BST_QR_${o.orderCode}`),
        type: String(o.type || 'boost_service'),
        packageTitle: String(o.packageTitle || ''),
        amount: Number(o.amount) || 0,
        username: String(o.username || ''),
        loginMethod: String(o.loginMethod || ''),
        urgencyLabel: String(o.urgencyLabel || ''),
        surchargeSummary: String(o.surchargeSummary || ''),
        date: String(o.date || ''),
        status: String(o.status || 'Chờ xử lý'),
      }));
  } catch {
    return [];
  }
}

export function saveGuestBoostOrders(orders) {
  try {
    localStorage.setItem(GUEST_BOOST_ORDERS_STORAGE_KEY, JSON.stringify((orders || []).slice(0, 15)));
  } catch {
    // Ignore storage quota errors
  }
}
