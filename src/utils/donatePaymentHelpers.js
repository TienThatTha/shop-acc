export function resolveDonatePaymentState({
  currentUser,
  amount,
  isAmountValid,
  preferredMethod = 'auto',
}) {
  const isLoggedIn = Boolean(currentUser?.id);
  const walletBalance = Math.max(0, Math.floor(Number(currentUser?.balance) || 0));
  const parsedAmount = isAmountValid ? Math.max(0, Math.floor(Number(amount) || 0)) : 0;
  const canUseWallet = isLoggedIn && Boolean(isAmountValid) && parsedAmount > 0 && walletBalance >= parsedAmount;
  const shortfall =
    isLoggedIn && Boolean(isAmountValid) && parsedAmount > walletBalance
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
    canUseWallet,
    effectiveMethod,
    shortfall,
    balanceAfter,
  };
}
