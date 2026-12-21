import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANONYMOUS_DONOR_NICKNAME,
  ANONYMOUS_DONOR_UID,
  extractTikTokUsername,
  isBlockedAdminDonor,
  resolveBankDonorIdentity,
  resolveDonatePaymentState,
} from '../src/utils/donatePaymentHelpers.js';

test('khách chưa đăng nhập luôn dùng QR và ẩn tùy chọn Ví Shop', () => {
  const res = resolveDonatePaymentState({
    currentUser: null,
    amount: 50000,
    isAmountValid: true,
    preferredMethod: 'auto',
  });
  assert.equal(res.isLoggedIn, false);
  assert.equal(res.walletBalance, 0);
  assert.equal(res.showWalletOption, false);
  assert.equal(res.canUseWallet, false);
  assert.equal(res.effectiveMethod, 'qr');
  assert.equal(res.shortfall, 0);
  assert.equal(res.balanceAfter, 0);
});

test('đã đăng nhập, ví = 0đ (hoặc âm / undefined) -> ẩn Ví Shop, dùng QR', () => {
  for (const balance of [0, -5000, undefined, null]) {
    const res = resolveDonatePaymentState({
      currentUser: { id: 'u1', balance },
      amount: 50000,
      isAmountValid: true,
    });
    assert.equal(res.isLoggedIn, true);
    assert.equal(res.walletBalance, 0);
    assert.equal(res.showWalletOption, false);
    assert.equal(res.canUseWallet, false);
    assert.equal(res.effectiveMethod, 'qr');
    assert.equal(res.shortfall, 0);
    assert.equal(res.balanceAfter, 0);
  }
});

test('đã đăng nhập, ví < số tiền -> hiện Ví Shop, dùng QR và tính đúng số tiền thiếu', () => {
  const res = resolveDonatePaymentState({
    currentUser: { id: 'u1', balance: 30000 },
    amount: 50000,
    isAmountValid: true,
  });
  assert.equal(res.showWalletOption, true);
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
  assert.equal(res.showWalletOption, true);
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
  assert.equal(res.showWalletOption, true);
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
  assert.equal(res.showWalletOption, true);
  assert.equal(res.canUseWallet, true);
  assert.equal(res.effectiveMethod, 'qr');
  assert.equal(res.shortfall, 0);
});

test('số tiền không hợp lệ -> vẫn hiện Ví Shop nếu số dư > 0, không cho dùng ví, về QR', () => {
  const res = resolveDonatePaymentState({
    currentUser: { id: 'u1', balance: 200000 },
    amount: 1000,
    isAmountValid: false,
    preferredMethod: 'wallet',
  });
  assert.equal(res.showWalletOption, true);
  assert.equal(res.canUseWallet, false);
  assert.equal(res.effectiveMethod, 'qr');
  assert.equal(res.shortfall, 0);
  assert.equal(res.balanceAfter, 200000);
});

test('extractTikTokUsername tự tách @xxxx từ mọi dạng link TikTok & cảnh báo link rút gọn', () => {
  assert.deepEqual(
    extractTikTokUsername('https://www.tiktok.com/@tkhoazzzz?is_from_webapp=1&sender_device=pc'),
    { uid: 'tkhoazzzz', display: 'tkhoazzzz', extractedFromUrl: true, isShortUrl: false }
  );
  assert.deepEqual(
    extractTikTokUsername('tiktok.com/@vxl1sh._/video/123456789'),
    { uid: 'vxl1sh._', display: 'vxl1sh._', extractedFromUrl: true, isShortUrl: false }
  );
  assert.deepEqual(
    extractTikTokUsername('https://m.tiktok.com/@User.Name_99/live'),
    { uid: 'user.name_99', display: 'User.Name_99', extractedFromUrl: true, isShortUrl: false }
  );
  assert.deepEqual(
    extractTikTokUsername('Xem hồ sơ này: https://www.tiktok.com/@abc.xyz nhé'),
    { uid: 'abc.xyz', display: 'abc.xyz', extractedFromUrl: true, isShortUrl: false }
  );
  assert.deepEqual(
    extractTikTokUsername('https://vt.tiktok.com/ZSYabc123/'),
    { uid: '', display: '', extractedFromUrl: false, isShortUrl: true }
  );
  assert.deepEqual(
    extractTikTokUsername('https://vm.tiktok.com/ZMY999/'),
    { uid: '', display: '', extractedFromUrl: false, isShortUrl: true }
  );
  assert.deepEqual(
    extractTikTokUsername('@@NguyenVanA'),
    { uid: 'nguyenvana', display: 'NguyenVanA', extractedFromUrl: false, isShortUrl: false }
  );
  assert.deepEqual(
    extractTikTokUsername('Thành bò'),
    { uid: 'thành bò', display: 'Thành bò', extractedFromUrl: false, isShortUrl: false }
  );
  assert.deepEqual(
    extractTikTokUsername('   '),
    { uid: '', display: '', extractedFromUrl: false, isShortUrl: false }
  );
});

test('resolveBankDonorIdentity bắt điền tên khi ẩn danh & giữ đúng tên đã điền khi không tìm thấy tài khoản', () => {
  const realDonor = { user_id: 'yu.ntt', nickname: 'Yu', avatar_url: 'https://example.com/yu.png' };

  assert.deepEqual(
    resolveBankDonorIdentity({ isAnonymous: true, selectedDonor: realDonor }),
    { uid: '', nickname: '', avatarUrl: '', isAnonymous: true, missingName: true }
  );

  assert.deepEqual(
    resolveBankDonorIdentity({ isAnonymous: true, selectedDonor: realDonor, anonymousName: 'Mạnh Thường Quân' }),
    { uid: 'an_danh_manh_thuong_quan', nickname: 'Mạnh Thường Quân', avatarUrl: '', isAnonymous: true, missingName: false }
  );

  assert.deepEqual(
    resolveBankDonorIdentity({ isAnonymous: false, selectedDonor: null, matchedDonor: null, typedName: 'mrbeast' }),
    { uid: 'an_danh_mrbeast', nickname: 'mrbeast', avatarUrl: '', isAnonymous: true, missingName: false }
  );

  assert.deepEqual(
    resolveBankDonorIdentity({ isAnonymous: false, selectedDonor: null, matchedDonor: null, typedName: 'https://www.tiktok.com/@nguoimoi123' }),
    { uid: 'an_danh_nguoimoi123', nickname: 'nguoimoi123', avatarUrl: '', isAnonymous: true, missingName: false }
  );

  assert.deepEqual(
    resolveBankDonorIdentity({ isAnonymous: false, selectedDonor: null, matchedDonor: null }),
    { uid: '', nickname: '', avatarUrl: '', isAnonymous: true, missingName: true }
  );

  assert.deepEqual(
    resolveBankDonorIdentity({ isAnonymous: false, selectedDonor: null, matchedDonor: null, customNick: 'Người Lạ Đẹp Trai' }),
    { uid: 'an_danh_nguoi_la_dep_trai', nickname: 'Người Lạ Đẹp Trai', avatarUrl: '', isAnonymous: true, missingName: false }
  );

  assert.deepEqual(
    resolveBankDonorIdentity({ isAnonymous: false, selectedDonor: realDonor }),
    { uid: 'yu.ntt', nickname: 'Yu', avatarUrl: 'https://example.com/yu.png', isAnonymous: false, missingName: false }
  );

  assert.deepEqual(
    resolveBankDonorIdentity({ isAnonymous: false, matchedDonor: realDonor, customNick: 'Đại Gia Yu' }),
    { uid: 'yu.ntt', nickname: 'Đại Gia Yu', avatarUrl: 'https://example.com/yu.png', isAnonymous: false, missingName: false }
  );
});

test('isBlockedAdminDonor chặn chọn tài khoản Admin kênh nhưng cho phép người dùng thường', () => {
  assert.equal(isBlockedAdminDonor('kyone2408'), true);
  assert.equal(isBlockedAdminDonor('@KYONE2408'), true);
  assert.equal(isBlockedAdminDonor('https://www.tiktok.com/@kyone2408?is_from_webapp=1'), true);
  assert.equal(isBlockedAdminDonor('admin'), true);
  assert.equal(isBlockedAdminDonor('random_id', 'Admin'), true);
  assert.equal(isBlockedAdminDonor('yu.ntt', 'Yu'), false);

  assert.deepEqual(
    resolveBankDonorIdentity({
      isAnonymous: false,
      selectedDonor: { user_id: 'kyone2408', nickname: 'Admin', avatar_url: 'https://example.com/admin.png' },
    }),
    { uid: '', nickname: '', avatarUrl: '', isAnonymous: true, missingName: true }
  );
});
