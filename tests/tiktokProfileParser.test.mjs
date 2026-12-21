import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isAllowedTikTokUrl,
  isValidTikTokHandle,
  parseTikTokProfileHtml,
} from '../src/utils/tiktokProfileParser.js';

test('isValidTikTokHandle chấp nhận @ID hợp lệ và chặn Admin / ký tự lạ', () => {
  assert.equal(isValidTikTokHandle('yu.ntt'), true);
  assert.equal(isValidTikTokHandle('@vxl1sh._'), true);
  assert.equal(isValidTikTokHandle('ky69097'), true);
  assert.equal(isValidTikTokHandle('a'), false);
  assert.equal(isValidTikTokHandle('co dau cach'), false);
  assert.equal(isValidTikTokHandle('kyone2408'), false);
  assert.equal(isValidTikTokHandle('admin'), false);
});

test('isAllowedTikTokUrl chỉ cho phép domain TikTok an toàn (chống SSRF)', () => {
  assert.equal(isAllowedTikTokUrl('https://www.tiktok.com/@yu.ntt'), true);
  assert.equal(isAllowedTikTokUrl('https://m.tiktok.com/@yu.ntt/live'), true);
  assert.equal(isAllowedTikTokUrl('https://vt.tiktok.com/ZSYabc123/'), true);
  assert.equal(isAllowedTikTokUrl('https://vm.tiktok.com/ZMY999/'), true);
  assert.equal(isAllowedTikTokUrl('https://evil.com/@yu.ntt'), false);
  assert.equal(isAllowedTikTokUrl('http://127.0.0.1:8000/api/bank-top5'), false);
  assert.equal(isAllowedTikTokUrl('file:///etc/passwd'), false);
});

test('parseTikTokProfileHtml đọc chuẩn __UNIVERSAL_DATA_FOR_REHYDRATION__ và SIGI_STATE', () => {
  const universalJson = JSON.stringify({
    __DEFAULT_SCOPE__: {
      'webapp.user-detail': {
        userInfo: {
          user: {
            uniqueId: 'nguoimoi.99',
            nickname: 'Người Mới 99',
            avatarMedium: 'https://p16-sign.tiktokcdn.com/av/medium.jpeg',
            avatarThumb: 'https://p16-sign.tiktokcdn.com/av/thumb.jpeg',
            verified: true,
          },
        },
      },
    },
  });
  const universalHtml = `<html><head><script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">${universalJson}</script></head></html>`;
  assert.deepEqual(parseTikTokProfileHtml(universalHtml, 'nguoimoi.99'), {
    user_id: 'nguoimoi.99',
    nickname: 'Người Mới 99',
    avatar_url: 'https://p16-sign.tiktokcdn.com/av/medium.jpeg',
    verified: true,
  });

  const sigiJson = JSON.stringify({
    UserModule: {
      users: {
        other: { uniqueId: 'other_user', nickname: 'Other', avatarThumb: 'https://p16-sign.tiktokcdn.com/other.jpeg' },
        target: { uniqueId: 'khach_vip', nickname: 'Khách VIP', avatarLarger: 'https://p16-sign.tiktokcdn.com/vip.jpeg', verified: false },
      },
    },
  });
  const sigiHtml = `<html><body><script id="SIGI_STATE" type="application/json">${sigiJson}</script></body></html>`;
  assert.deepEqual(parseTikTokProfileHtml(sigiHtml, 'khach_vip'), {
    user_id: 'khach_vip',
    nickname: 'Khách VIP',
    avatar_url: 'https://p16-sign.tiktokcdn.com/vip.jpeg',
    verified: false,
  });

  const adminHtml = `<html><script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">${JSON.stringify({
    __DEFAULT_SCOPE__: {
      'webapp.user-detail': {
        userInfo: { user: { uniqueId: 'kyone2408', nickname: 'Admin', avatarMedium: 'https://p16-sign.tiktokcdn.com/adm.jpeg' } },
      },
    },
  })}</script></html>`;
  assert.equal(parseTikTokProfileHtml(adminHtml, 'kyone2408'), null);
  assert.equal(parseTikTokProfileHtml('<html><body>captcha</body></html>', 'someone'), null);
});
