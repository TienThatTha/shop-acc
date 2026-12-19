import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_CUP_MAP_TIERS,
  CUP_LOGIN_PLATFORMS,
  CUP_MAX_MAPS_PER_TIER,
  DEFAULT_CUP_BOOSTING_ID,
  createDefaultCupService,
  formatCupTierInlineSummary,
  sanitizeMapCount,
  resolveCupTiers,
  calculateCupBoostOrder,
  buildCupOrderTitle,
  validateCupOrderInput,
} from '../src/utils/cupBoostHelpers.js';

describe('1. Constants & sanitizeMapCount', () => {
  it('exposes exact default pricing 2k / 4k / 6k and Zing / Facebook platforms', () => {
    assert.deepEqual(
      DEFAULT_CUP_MAP_TIERS.map((t) => [t.key, t.price]),
      [
        ['easy', 2000],
        ['normal', 4000],
        ['hard', 6000],
      ]
    );
    assert.deepEqual(
      CUP_LOGIN_PLATFORMS.map((p) => p.id),
      ['Zing', 'Facebook']
    );
    assert.equal(Number.isInteger(DEFAULT_CUP_BOOSTING_ID), true);
  });

  it('rejects negative, decimal, boolean, empty, and non-numeric inputs and clamps at 999', () => {
    for (const bad of [null, undefined, true, false, '', '   ', -1, '-5', 1.5, '2.5', 'abc', NaN, Infinity]) {
      assert.equal(sanitizeMapCount(bad), 0, `Expected sanitizeMapCount(${JSON.stringify(bad)}) === 0`);
    }

    assert.equal(sanitizeMapCount(0), 0);
    assert.equal(sanitizeMapCount('0'), 0);
    assert.equal(sanitizeMapCount(' 12 '), 12);
    assert.equal(sanitizeMapCount(5), 5);
    assert.equal(sanitizeMapCount(1500), CUP_MAX_MAPS_PER_TIER);
    assert.equal(sanitizeMapCount('2000'), CUP_MAX_MAPS_PER_TIER);
  });
});

describe('2. resolveCupTiers', () => {
  it('falls back to defaults when service or rankOptions is missing or invalid', () => {
    assert.deepEqual(resolveCupTiers(null), DEFAULT_CUP_MAP_TIERS);
    assert.deepEqual(resolveCupTiers({}), DEFAULT_CUP_MAP_TIERS);
    assert.deepEqual(
      resolveCupTiers({ rankOptions: [{ key: 'easy', price: 0 }, { key: 'hard', price: -500 }] }),
      DEFAULT_CUP_MAP_TIERS
    );
  });

  it('overrides matching tier prices from DB rankOptions cleanly', () => {
    const resolved = resolveCupTiers({
      rankOptions: [
        { key: 'easy', label: 'Map Dễ', price: 2500 },
        { key: 'normal', label: 'Map Thường', price: 4500 },
        { key: 'hard', label: 'Map Khó', price: 7000 },
      ],
    });
    assert.deepEqual(
      resolved.map((t) => t.price),
      [2500, 4500, 7000]
    );
  });
});

describe('3. calculateCupBoostOrder & buildCupOrderTitle', () => {
  it('calculates 3 easy + 2 normal + 1 hard = 20.000đ and 6 maps', () => {
    const calc = calculateCupBoostOrder({ easy: 3, normal: 2, hard: 1 });
    assert.equal(calc.totalMaps, 6);
    assert.equal(calc.totalPrice, 20000);
    assert.equal(calc.summaryText, '3 Dễ, 2 Thường, 1 Khó');
    assert.deepEqual(
      calc.items.map((i) => i.subtotal),
      [6000, 8000, 6000]
    );

    assert.equal(
      buildCupOrderTitle({ easy: 3, normal: 2, hard: 1 }),
      'Cày Cup theo map [3 Dễ, 2 Thường, 1 Khó — 6 map]'
    );
  });

  it('handles empty or zero counts without errors', () => {
    const calc = calculateCupBoostOrder({});
    assert.equal(calc.totalMaps, 0);
    assert.equal(calc.totalPrice, 0);
    assert.equal(calc.summaryText, '');
    assert.equal(buildCupOrderTitle({}), 'Cày Cup theo map');
  });
});

describe('4. validateCupOrderInput', () => {
  it('rejects 0 maps, invalid platforms, empty username, empty password, or missing urgency', () => {
    const zeroMaps = validateCupOrderInput({
      counts: { easy: 0, normal: 0, hard: 0 },
      loginMethod: 'Zing',
      username: 'player01',
      password: 'secret',
      urgency: 'urgent',
    });
    assert.equal(zeroMaps.valid, false);
    assert.ok(zeroMaps.error);

    const badPlatform = validateCupOrderInput({
      counts: { easy: 1 },
      loginMethod: 'Garena',
      username: 'player01',
      password: 'secret',
      urgency: 'urgent',
    });
    assert.equal(badPlatform.valid, false);

    const emptyUser = validateCupOrderInput({
      counts: { normal: 2 },
      loginMethod: 'Facebook',
      username: '   ',
      password: 'secret',
      urgency: 'chill',
    });
    assert.equal(emptyUser.valid, false);

    const emptyPass = validateCupOrderInput({
      counts: { hard: 1 },
      loginMethod: 'Zing',
      username: 'player01',
      password: '',
      urgency: 'chill',
    });
    assert.equal(emptyPass.valid, false);

    const missingUrgency = validateCupOrderInput({
      counts: { easy: 1 },
      loginMethod: 'Zing',
      username: 'player01',
      password: 'secret',
      urgency: '',
    });
    assert.equal(missingUrgency.valid, false);
    assert.ok(missingUrgency.error);

    const invalidUrgency = validateCupOrderInput({
      counts: { easy: 1 },
      loginMethod: 'Zing',
      username: 'player01',
      password: 'secret',
      urgency: 'super_fast',
    });
    assert.equal(invalidUrgency.valid, false);
    assert.ok(invalidUrgency.error);
  });

  it('accepts valid Zing and Facebook orders with urgency', () => {
    const cases = [
      { platform: 'Zing', urgency: 'urgent', expectedLabel: 'Gấp (chạy ngầm + lives)' },
      { platform: 'Facebook', urgency: 'chill', expectedLabel: 'Chill đi (chỉ Lives)' },
    ];
    for (const { platform, urgency, expectedLabel } of cases) {
      const res = validateCupOrderInput({
        counts: { easy: 2, hard: 1 },
        loginMethod: platform,
        username: 'khach_hang_01',
        password: 'mat_khau_123',
        urgency,
      });
      assert.equal(res.valid, true);
      assert.equal(res.error, null);
      assert.equal(res.calc.totalMaps, 3);
      assert.equal(res.calc.totalPrice, 10000);
      assert.equal(res.urgencyOption?.id, urgency);
      assert.equal(res.urgencyOption?.fullLabel, expectedLabel);
    }
  });
});

describe('5. createDefaultCupService & formatCupTierInlineSummary', () => {
  it('builds a valid boosting fallback object for Zingspeed Mobile cup boosting', () => {
    const svc = createDefaultCupService();
    assert.equal(svc.id, DEFAULT_CUP_BOOSTING_ID);
    assert.equal(svc.type, 'cup');
    assert.equal(svc.price, 2000);
    assert.equal(svc.priceUnit, 'map');
    assert.equal(svc.__isDefaultCupFallback, true);
    assert.equal(svc.rankOptions.length, 3);
    const gameObj = JSON.parse(svc.game);
    assert.equal(gameObj.name, 'Zingspeed Mobile');
    assert.equal(gameObj.isFeatured, false);

    const saved = createDefaultCupService({ __isDefaultCupFallback: false, title: 'Cày Cup Tùy Chỉnh' });
    assert.equal(saved.__isDefaultCupFallback, false);
    assert.equal(saved.title, 'Cày Cup Tùy Chỉnh');
  });

  it('formats inline tier summary cleanly for cards and Admin', () => {
    assert.equal(formatCupTierInlineSummary(), 'Dễ 2k · Thường 4k · Khó 6k');
    assert.equal(
      formatCupTierInlineSummary([
        { key: 'easy', shortLabel: 'Dễ', price: 2500 },
        { key: 'normal', shortLabel: 'Thường', price: 4000 },
        { key: 'hard', shortLabel: 'Khó', price: 6500 },
      ]),
      'Dễ 2.500đ · Thường 4k · Khó 6.500đ'
    );
  });
});
