import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LAST_BANK_DONOR_STORAGE_KEY,
  POPULAR_VIETQR_APPS,
  buildVietQrDeeplink,
  buildVietQrImageUrl,
  extractTikTokUsername,
  filterAndRankDonorSuggestions,
  getVietQrBankCode,
  isBlockedAdminDonor,
  parseSavedBankDonor,
  resolveBankDonorIdentity,
  resolveDonatePaymentState,
  sanitizePostgrestIlikeTerm,
  serializeSavedBankDonor,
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

test('sanitizePostgrestIlikeTerm & filterAndRankDonorSuggestions tìm nhanh, bỏ dấu, ưu tiên đúng ID và lọc rác', () => {
  assert.equal(sanitizePostgrestIlikeTerm('  yu.ntt,(*)"\\  '), 'yu.ntt');

  const pool = [
    { user_id: 'kyone2408', nickname: 'Admin', avatar_url: 'https://example.com/adm.png' },
    { user_id: 'discord_123', nickname: 'Đức DC', avatar_url: '' },
    { user_id: 'an_danh_bi_an', nickname: 'Đức Ẩn Danh', avatar_url: '' },
    { user_id: 'trongduc_24082000', nickname: 'Đức', avatar_url: '', isPastDonor: true },
    { user_id: 'trongduc_24082000', nickname: 'Đức', avatar_url: 'https://example.com/duc.png' },
    { user_id: 'appleuser48696212', nickname: 'Thành bò', avatar_url: 'https://example.com/bo.png', isPastDonor: true },
    { user_id: 'yu.ntt', nickname: 'Yu', avatar_url: 'https://example.com/yu.png', isPastDonor: true },
    { user_id: 'yu_other', nickname: 'Bạn Yu', avatar_url: '' },
    { user_id: 'vxl1sh._', nickname: 'Hwng', avatar_url: 'https://example.com/hwng.png', isPastDonor: true },
  ];

  // 2-character query matches and ranks prefix ID first
  const rYu = filterAndRankDonorSuggestions(pool, 'yu', 6);
  assert.deepEqual(rYu.map((x) => x.user_id), ['yu.ntt', 'yu_other']);

  // Accent-insensitive Vietnamese matching + dedup prefers real avatar
  const rDuc = filterAndRankDonorSuggestions(pool, 'duc', 6);
  assert.equal(rDuc.length, 1);
  assert.equal(rDuc[0].user_id, 'trongduc_24082000');
  assert.equal(rDuc[0].avatar_url, 'https://example.com/duc.png');
  assert.equal(rDuc[0].isPastDonor, true);

  const rThanh = filterAndRankDonorSuggestions(pool, 'thanh bo', 6);
  assert.deepEqual(rThanh.map((x) => x.user_id), ['appleuser48696212']);

  // Dot/underscore IDs match accurately
  assert.deepEqual(filterAndRankDonorSuggestions(pool, 'yu.ntt', 6).map((x) => x.user_id), ['yu.ntt']);
  assert.deepEqual(filterAndRankDonorSuggestions(pool, 'vxl1sh._', 6).map((x) => x.user_id), ['vxl1sh._']);

  // Blocked admin / discord / anonymous never appear
  assert.deepEqual(filterAndRankDonorSuggestions(pool, 'admin', 6), []);
  assert.deepEqual(filterAndRankDonorSuggestions(pool, 'kyone', 6), []);
});

test('serializeSavedBankDonor & parseSavedBankDonor lưu nhớ an toàn và từ chối dữ liệu bẩn/admin', () => {
  assert.equal(LAST_BANK_DONOR_STORAGE_KEY, 'shop_last_bank_donor_v1');
  const ttRaw = serializeSavedBankDonor({
    mode: 'tiktok',
    user_id: '@yu.ntt',
    nickname: 'Yu',
    avatar_url: 'https://example.com/yu.png',
  });
  assert.deepEqual(parseSavedBankDonor(ttRaw), {
    mode: 'tiktok',
    user_id: 'yu.ntt',
    nickname: 'Yu',
    avatar_url: 'https://example.com/yu.png',
  });

  const anonRaw = serializeSavedBankDonor({ mode: 'anonymous', anonymousName: 'Mạnh Thường Quân' });
  assert.deepEqual(parseSavedBankDonor(anonRaw), {
    mode: 'anonymous',
    anonymousName: 'Mạnh Thường Quân',
  });

  assert.equal(serializeSavedBankDonor({ mode: 'tiktok', user_id: 'kyone2408', nickname: 'Admin' }), null);
  assert.equal(serializeSavedBankDonor({ mode: 'tiktok', user_id: 'discord_123', nickname: 'DC' }), null);
  assert.equal(serializeSavedBankDonor({ mode: 'tiktok', user_id: 'an_danh_abc', nickname: 'ABC' }), null);
  assert.equal(serializeSavedBankDonor({ mode: 'anonymous', anonymousName: 'Admin' }), null);
  assert.equal(serializeSavedBankDonor({ mode: 'anonymous', anonymousName: '   ' }), null);
  assert.equal(parseSavedBankDonor('{bad json'), null);
});

test('getVietQrBankCode và POPULAR_VIETQR_APPS chuẩn xác với cả iOS & Android', () => {
  assert.equal(getVietQrBankCode('970416'), 'acb');
  assert.equal(getVietQrBankCode('970452'), 'klb');
  assert.equal(getVietQrBankCode('970422'), 'mb');
  assert.equal(getVietQrBankCode(' 970499 '), '970499');
  assert.equal(getVietQrBankCode(''), '');

  assert.equal(POPULAR_VIETQR_APPS.length, 10);
  assert.equal(POPULAR_VIETQR_APPS.some((app) => app.appId === 'momo'), false);
  assert.deepEqual(
    POPULAR_VIETQR_APPS.filter((app) => app.autofill).map((app) => app.appId),
    ['mb', 'icb', 'bidv', 'acb', 'ocb']
  );
  for (const app of POPULAR_VIETQR_APPS) {
    assert.match(app.logoUrl, /^https:\/\/cdn\.vietqr\.io\/bank-app-icon\/[a-z0-9-]+-ios\.webp$/);
    assert.ok(app.shortCode && app.shortCode.trim().length > 0);
  }
});

test('buildVietQrDeeplink & buildVietQrImageUrl tạo đúng URL và giữ nguyên dấu @ trong ba', () => {
  assert.equal(
    buildVietQrDeeplink({
      appId: 'MB',
      bin: '970416',
      accountNumber: '12345678',
      amount: 50000,
      description: 'DNT 12345',
      accountName: 'NGUYEN VAN A',
    }),
    'https://dl.vietqr.io/pay?app=mb&ba=12345678@acb&am=50000&tn=DNT%2012345&bn=NGUYEN%20VAN%20A'
  );
  assert.equal(buildVietQrDeeplink({ appId: '', bin: '970416', accountNumber: '12345678' }), '');
  assert.equal(buildVietQrDeeplink({ appId: 'mb', bin: '970416', accountNumber: '' }), '');
  assert.equal(buildVietQrDeeplink({ appId: 'mb', bin: '', accountNumber: '12345678' }), '');

  assert.equal(
    buildVietQrImageUrl({
      bin: '970416',
      accountNumber: '12345678',
      amount: 50000,
      description: 'DNT 12345',
      accountName: 'NGUYEN VAN A',
    }),
    'https://img.vietqr.io/image/970416-12345678-qr_only.png?amount=50000&addInfo=DNT%2012345&accountName=NGUYEN%20VAN%20A'
  );
  assert.equal(buildVietQrImageUrl({ bin: '', accountNumber: '12345678' }), '');
  assert.equal(buildVietQrImageUrl({ bin: '970416', accountNumber: '' }), '');
});
