import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_SHOP_ORIGIN,
  buildAccountDocumentTitle,
  buildAccountSharePath,
  buildAccountShareUrl,
  findAccountByShareKey,
  getAccountShareKey,
  isAccountAvailableForSale,
  normalizeAccountShareKey,
  parseAccountDeepLink,
} from '../src/utils/accountShareHelpers.js';

test('normalizeAccountShareKey trims, decodes, and strips leading hashes', () => {
  assert.equal(normalizeAccountShareKey('#VIP01'), 'VIP01');
  assert.equal(normalizeAccountShareKey('  ##abc 123  '), 'abc 123');
  assert.equal(normalizeAccountShareKey('%23VIP.01'), 'VIP.01');
  assert.equal(normalizeAccountShareKey('%E0%A4%A'), '%E0%A4%A');
  assert.equal(normalizeAccountShareKey(null), '');
  assert.equal(normalizeAccountShareKey(undefined), '');
});

test('getAccountShareKey prefers code and falls back to id', () => {
  assert.equal(getAccountShareKey({ code: '#ZS01', id: 'id-1' }), 'ZS01');
  assert.equal(getAccountShareKey({ code: '  ', id: 'acc-99' }), 'acc-99');
  assert.equal(getAccountShareKey(null), '');
});

test('isAccountAvailableForSale matches dashboard availability rules', () => {
  assert.equal(isAccountAvailableForSale({ id: '1', is_sold: false, stock: 1 }), true);
  assert.equal(isAccountAvailableForSale({ id: '2', is_sold: false }), true);
  assert.equal(isAccountAvailableForSale({ id: '3', is_sold: false, stock: null }), true);
  assert.equal(isAccountAvailableForSale({ id: '4', is_sold: true, stock: 1 }), false);
  assert.equal(isAccountAvailableForSale({ id: '5', is_sold: false, stock: 0 }), false);
  assert.equal(isAccountAvailableForSale(null), false);
});

test('buildAccountSharePath and buildAccountShareUrl encode keys safely', () => {
  assert.equal(buildAccountSharePath({ code: 'VIP01' }), '/acc/VIP01');
  assert.equal(buildAccountSharePath({ code: '#VIP 01' }), '/acc/VIP%2001');
  assert.equal(buildAccountSharePath({ id: 'id-42' }), '/acc/id-42');
  assert.equal(buildAccountSharePath({}), '/');

  assert.equal(
    buildAccountShareUrl({ code: 'VIP01' }, 'https://shoptiengaming.com/'),
    'https://shoptiengaming.com/acc/VIP01'
  );
  assert.equal(
    buildAccountShareUrl({ code: 'VIP01' }),
    `${DEFAULT_SHOP_ORIGIN}/acc/VIP01`
  );
});

test('parseAccountDeepLink handles path and query variants and skips non-account paths', () => {
  assert.equal(parseAccountDeepLink('/acc/VIP01'), 'VIP01');
  assert.equal(parseAccountDeepLink('/acc/VIP01/'), 'VIP01');
  assert.equal(parseAccountDeepLink('/nick/vip01'), 'vip01');
  assert.equal(parseAccountDeepLink('/acc/VIP.01'), 'VIP.01');
  assert.equal(parseAccountDeepLink('/', '?acc=VIP01'), 'VIP01');
  assert.equal(parseAccountDeepLink('/mua-nick', '?acc=%23VIP01'), 'VIP01');
  assert.equal(parseAccountDeepLink('/', '?nick=zs88'), 'zs88');

  assert.equal(parseAccountDeepLink('/'), null);
  assert.equal(parseAccountDeepLink('/nap-game'), null);
  assert.equal(parseAccountDeepLink('/play/'), null);
  assert.equal(parseAccountDeepLink('/play', '?acc=VIP01'), null);
  assert.equal(parseAccountDeepLink('/acc/a/b'), null);
  assert.equal(parseAccountDeepLink('/acc/'), null);
});

test('findAccountByShareKey matches case-insensitively, prioritizes available, and falls back to id', () => {
  const accounts = [
    { id: 'old-1', code: 'VIP01', is_sold: true, stock: 0 },
    { id: 'new-2', code: 'vip01', is_sold: false, stock: 2 },
    { id: 'only-id', code: 'ZS09', is_sold: false, stock: 1 },
  ];

  assert.equal(findAccountByShareKey(accounts, '#VIP01')?.id, 'new-2');
  assert.equal(findAccountByShareKey(accounts, 'only-id')?.id, 'only-id');
  assert.equal(findAccountByShareKey([{ id: 's1', code: 'SOLD1', is_sold: true, stock: 0 }], 'sold1')?.id, 's1');
  assert.equal(findAccountByShareKey(accounts, 'MISSING'), null);
  assert.equal(findAccountByShareKey(null, 'VIP01'), null);
});

test('buildAccountDocumentTitle normalizes whitespace and truncates long titles', () => {
  assert.equal(
    buildAccountDocumentTitle({ code: 'ZS01', title: 'Acc VIP\n  Full Xe S' }),
    'Acc #ZS01 — Acc VIP Full Xe S | Shop Tiến Gaming'
  );
  const longTitle = 'A'.repeat(80);
  const formatted = buildAccountDocumentTitle({ code: 'ZS02', title: longTitle });
  assert.ok(formatted.startsWith('Acc #ZS02 — '));
  assert.ok(formatted.includes('… | Shop Tiến Gaming'));
});
