import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GUEST_BOOST_ORDERS_STORAGE_KEY,
  NON_WALLET_DEPOSIT_FILTER,
  NON_WALLET_DEPOSIT_TYPES,
  PAYOS_MIN_AMOUNT,
  isWalletDepositRecord,
  resolveDirectQrPaymentState,
} from '../src/utils/directQrPaymentHelpers.js';

test('khách chưa đăng nhập luôn dùng QR và ẩn Ví Shop', () => {
  const res = resolveDirectQrPaymentState({
    currentUser: null,
    payableAmount: 100000,
    preferredMethod: 'wallet',
  });
  assert.equal(res.isLoggedIn, false);
  assert.equal(res.walletBalance, 0);
  assert.equal(res.showWalletOption, false);
  assert.equal(res.canUseWallet, false);
  assert.equal(res.canUseHybrid, false);
  assert.equal(res.effectiveMethod, 'qr');
  assert.equal(res.walletAmountToUse, 0);
  assert.equal(res.qrAmountToPay, 100000);
  assert.equal(res.shortfall, 0);
  assert.equal(res.balanceAfter, 0);
});

test('đã đăng nhập nhưng ví = 0đ / âm / null / undefined -> ẩn hẳn Ví Shop, chỉ còn QR', () => {
  for (const balance of [0, -5000, null, undefined, '']) {
    for (const payableAmount of [0, 50000, 250000]) {
      const res = resolveDirectQrPaymentState({
        currentUser: { id: 'u1', balance },
        payableAmount,
        preferredMethod: 'wallet',
      });
      assert.equal(res.isLoggedIn, true);
      assert.equal(res.walletBalance, 0);
      assert.equal(res.showWalletOption, false);
      assert.equal(res.canUseWallet, false);
      assert.equal(res.canUseHybrid, false);
      assert.equal(res.effectiveMethod, 'qr');
      assert.equal(res.walletAmountToUse, 0);
      assert.equal(res.qrAmountToPay, payableAmount);
      assert.equal(res.shortfall, 0);
      assert.equal(res.balanceAfter, 0);
    }
  }
});

test('ví > 0đ nhưng nhỏ hơn tổng tiền -> mặc định kết hợp Ví + QR, tính đúng phần chia', () => {
  const res = resolveDirectQrPaymentState({
    currentUser: { id: 'u1', balance: 30000 },
    payableAmount: 100000,
    preferredMethod: 'auto',
  });
  assert.equal(res.showWalletOption, true);
  assert.equal(res.canUseWallet, false);
  assert.equal(res.canUseHybrid, true);
  assert.equal(res.hybridWalletAmount, 30000);
  assert.equal(res.hybridQrAmount, 70000);
  assert.equal(res.effectiveMethod, 'hybrid');
  assert.equal(res.walletAmountToUse, 30000);
  assert.equal(res.qrAmountToPay, 70000);
  assert.equal(res.shortfall, 70000);
  assert.equal(res.balanceAfter, 0);
});

test('kết hợp sát ngưỡng tối thiểu PayOS (thiếu 1.000đ) -> giữ QR >= 2.000đ và để lại phần dư trong ví', () => {
  const res = resolveDirectQrPaymentState({
    currentUser: { id: 'u1', balance: 49000 },
    payableAmount: 50000,
    preferredMethod: 'auto',
  });
  assert.equal(res.canUseHybrid, true);
  assert.equal(res.hybridWalletAmount, 48000);
  assert.equal(res.hybridQrAmount, 2000);
  assert.equal(res.effectiveMethod, 'hybrid');
  assert.equal(res.walletAmountToUse, 48000);
  assert.equal(res.qrAmountToPay, 2000);
  assert.equal(res.balanceAfter, 1000);
});

test('đơn quá nhỏ không thể tách QR >= 2.000đ -> tự quay về chỉ quét QR toàn bộ', () => {
  const res = resolveDirectQrPaymentState({
    currentUser: { id: 'u1', balance: 1000 },
    payableAmount: 2000,
    preferredMethod: 'auto',
  });
  assert.equal(res.showWalletOption, true);
  assert.equal(res.canUseWallet, false);
  assert.equal(res.canUseHybrid, false);
  assert.equal(res.effectiveMethod, 'qr');
  assert.equal(res.walletAmountToUse, 0);
  assert.equal(res.qrAmountToPay, 2000);
  assert.equal(res.shortfall, 1000);
  assert.equal(res.balanceAfter, 1000);
});

test('thiếu tiền nhưng khách chủ động chọn Chỉ quét mã QR -> giữ nguyên ví', () => {
  const res = resolveDirectQrPaymentState({
    currentUser: { id: 'u1', balance: 30000 },
    payableAmount: 100000,
    preferredMethod: 'qr',
  });
  assert.equal(res.canUseHybrid, true);
  assert.equal(res.effectiveMethod, 'qr');
  assert.equal(res.walletAmountToUse, 0);
  assert.equal(res.qrAmountToPay, 100000);
  assert.equal(res.balanceAfter, 30000);
});

test('ví bằng đúng tổng tiền -> mặc định Ví Shop, số dư sau = 0', () => {
  const res = resolveDirectQrPaymentState({
    currentUser: { id: 'u1', balance: 100000 },
    payableAmount: 100000,
    preferredMethod: 'auto',
  });
  assert.equal(res.showWalletOption, true);
  assert.equal(res.canUseWallet, true);
  assert.equal(res.canUseHybrid, false);
  assert.equal(res.effectiveMethod, 'wallet');
  assert.equal(res.walletAmountToUse, 100000);
  assert.equal(res.qrAmountToPay, 0);
  assert.equal(res.shortfall, 0);
  assert.equal(res.balanceAfter, 0);
});

test('ví lớn hơn tổng tiền -> mặc định Ví Shop, trừ đúng số dư', () => {
  const res = resolveDirectQrPaymentState({
    currentUser: { id: 'u1', balance: 250000 },
    payableAmount: 100000,
    preferredMethod: 'auto',
  });
  assert.equal(res.showWalletOption, true);
  assert.equal(res.canUseWallet, true);
  assert.equal(res.effectiveMethod, 'wallet');
  assert.equal(res.walletAmountToUse, 100000);
  assert.equal(res.qrAmountToPay, 0);
  assert.equal(res.shortfall, 0);
  assert.equal(res.balanceAfter, 150000);
});

test('ví đủ tiền nhưng khách chủ động chọn QR -> giữ QR', () => {
  const res = resolveDirectQrPaymentState({
    currentUser: { id: 'u1', balance: 250000 },
    payableAmount: 100000,
    preferredMethod: 'qr',
  });
  assert.equal(res.showWalletOption, true);
  assert.equal(res.canUseWallet, true);
  assert.equal(res.effectiveMethod, 'qr');
  assert.equal(res.walletAmountToUse, 0);
  assert.equal(res.qrAmountToPay, 100000);
  assert.equal(res.balanceAfter, 250000);
});

test('chưa nhập giá (payableAmount = 0) nhưng ví > 0đ -> vẫn hiện Ví Shop và sẵn sàng dùng Ví', () => {
  const res = resolveDirectQrPaymentState({
    currentUser: { id: 'u1', balance: 50000 },
    payableAmount: 0,
    preferredMethod: 'auto',
  });
  assert.equal(res.showWalletOption, true);
  assert.equal(res.canUseWallet, true);
  assert.equal(res.effectiveMethod, 'wallet');
  assert.equal(res.shortfall, 0);
  assert.equal(res.balanceAfter, 50000);
});

test('isWalletDepositRecord loại trừ đủ 5 loại QR trực tiếp và giữ banking/card', () => {
  assert.equal(PAYOS_MIN_AMOUNT, 2000);
  assert.equal(GUEST_BOOST_ORDERS_STORAGE_KEY, 'shop_guest_boost_orders');
  for (const t of ['live_donate', 'game_topup', 'buy_account', 'cup_boost', 'boost_service']) {
    assert.equal(NON_WALLET_DEPOSIT_TYPES.has(t), true);
    assert.ok(NON_WALLET_DEPOSIT_FILTER.includes(t));
    assert.equal(isWalletDepositRecord({ id: '1', type: t }), false);
  }
  assert.equal(isWalletDepositRecord({ id: '2', type: 'banking' }), true);
  assert.equal(isWalletDepositRecord({ id: '3', type: 'card' }), true);
  assert.equal(isWalletDepositRecord({ id: '4', type: 'payos' }), true);
  assert.equal(isWalletDepositRecord(null), false);
});
