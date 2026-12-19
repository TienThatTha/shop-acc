import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveDonatePaymentState } from '../src/utils/donatePaymentHelpers.js';

test('khách chưa đăng nhập luôn dùng QR', () => {
  const res = resolveDonatePaymentState({
    currentUser: null,
    amount: 50000,
    isAmountValid: true,
    preferredMethod: 'auto',
  });
  assert.equal(res.isLoggedIn, false);
  assert.equal(res.walletBalance, 0);
  assert.equal(res.canUseWallet, false);
  assert.equal(res.effectiveMethod, 'qr');
  assert.equal(res.shortfall, 0);
  assert.equal(res.balanceAfter, 0);
});

test('đã đăng nhập, ví = 0đ -> dùng QR và báo thiếu đủ số tiền', () => {
  const res = resolveDonatePaymentState({
    currentUser: { id: 'u1', balance: 0 },
    amount: 50000,
    isAmountValid: true,
  });
  assert.equal(res.isLoggedIn, true);
  assert.equal(res.canUseWallet, false);
  assert.equal(res.effectiveMethod, 'qr');
  assert.equal(res.shortfall, 50000);
  assert.equal(res.balanceAfter, 0);
});

test('đã đăng nhập, ví < số tiền -> dùng QR và tính đúng số tiền thiếu', () => {
  const res = resolveDonatePaymentState({
    currentUser: { id: 'u1', balance: 30000 },
    amount: 50000,
    isAmountValid: true,
  });
  assert.equal(res.canUseWallet, false);
  assert.equal(res.effectiveMethod, 'qr');
  assert.equal(res.shortfall, 20000);
  assert.equal(res.balanceAfter, 30000);
});

test('đã đăng nhập, ví == số tiền -> tự chọn ví, số dư sau = 0', () => {
  const res = resolveDonatePaymentState({
    currentUser: { id: 'u1', balance: 50000 },
    amount: 50000,
    isAmountValid: true,
  });
  assert.equal(res.canUseWallet, true);
  assert.equal(res.effectiveMethod, 'wallet');
  assert.equal(res.shortfall, 0);
  assert.equal(res.balanceAfter, 0);
});

test('đã đăng nhập, ví > số tiền -> tự chọn ví, trừ đúng số dư', () => {
  const res = resolveDonatePaymentState({
    currentUser: { id: 'u1', balance: 120000 },
    amount: 50000,
    isAmountValid: true,
  });
  assert.equal(res.canUseWallet, true);
  assert.equal(res.effectiveMethod, 'wallet');
  assert.equal(res.shortfall, 0);
  assert.equal(res.balanceAfter, 70000);
});

test('đã đăng nhập, ví đủ nhưng chủ động chọn QR -> giữ QR', () => {
  const res = resolveDonatePaymentState({
    currentUser: { id: 'u1', balance: 200000 },
    amount: 50000,
    isAmountValid: true,
    preferredMethod: 'qr',
  });
  assert.equal(res.canUseWallet, true);
  assert.equal(res.effectiveMethod, 'qr');
  assert.equal(res.shortfall, 0);
});

test('số tiền không hợp lệ -> không cho dùng ví, về QR', () => {
  const res = resolveDonatePaymentState({
    currentUser: { id: 'u1', balance: 200000 },
    amount: 1000,
    isAmountValid: false,
    preferredMethod: 'wallet',
  });
  assert.equal(res.canUseWallet, false);
  assert.equal(res.effectiveMethod, 'qr');
  assert.equal(res.shortfall, 0);
  assert.equal(res.balanceAfter, 200000);
});
