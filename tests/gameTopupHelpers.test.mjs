import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT,
  GAME_TOPUP_DENOMINATIONS,
  GAME_TOPUP_GAMES,
  GAME_TOPUP_MAX_QUANTITY,
  GAME_TOPUP_MIN_STOCKPILE_POINTS,
  GAME_TOPUP_MAX_STOCKPILE_POINTS,
  GAME_TOPUP_PACKAGES,
  getGameTopupGame,
  getGameTopupPackage,
  sanitizeStockpilePoints,
  sanitizeTopupQuantity,
  calculateGameTopupPricing,
  isValidCharacterId,
  validateGameTopupInput,
  buildGameTopupOrderTitle,
  isGameTopupRequest,
} from '../src/utils/gameTopupHelpers.js';

describe('1. Constants, 8 packages & pricing calculation (5% discount)', () => {
  it('exposes exactly 8 packages matching user images and only Zingspeed Mobile with Zing login', () => {
    assert.equal(DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT, 5);
    assert.equal(GAME_TOPUP_MIN_STOCKPILE_POINTS, 10);
    assert.equal(GAME_TOPUP_MAX_STOCKPILE_POINTS, 1490);
    assert.equal(GAME_TOPUP_PACKAGES.length, 8);
    assert.deepEqual(
      GAME_TOPUP_PACKAGES.map((p) => [p.id, p.points, p.faceValue]),
      [
        ['pack_20', 20, 20000],
        ['pack_crown_30', 30, 30000],
        ['pack_50', 50, 50000],
        ['pack_100', 100, 100000],
        ['pack_200', 200, 200000],
        ['pack_500', 500, 500000],
        ['pack_1000', 1000, 1000000],
        ['pack_1500', 1500, 1500000],
      ]
    );
    assert.deepEqual(GAME_TOPUP_DENOMINATIONS, [20000, 30000, 50000, 100000, 200000, 500000, 1000000, 1500000]);
    assert.equal(getGameTopupPackage('pack_crown_30').name, 'Vương Miện Chí Tôn');
    assert.equal(GAME_TOPUP_GAMES.length, 1);
    assert.equal(GAME_TOPUP_GAMES[0].name, 'Zingspeed Mobile');
    assert.deepEqual(GAME_TOPUP_GAMES[0].loginPlatforms, ['Zing']);
    assert.equal(getGameTopupGame('unknown_id').id, 'zingspeed');
  });

  it('sanitizes quantity [1..20] and stockpile points [0..1490]', () => {
    assert.equal(sanitizeTopupQuantity(0), 1);
    assert.equal(sanitizeTopupQuantity(-3), 1);
    assert.equal(sanitizeTopupQuantity('abc'), 1);
    assert.equal(sanitizeTopupQuantity(null), 1);
    assert.equal(sanitizeTopupQuantity(true), 1);
    assert.equal(sanitizeTopupQuantity('3'), 3);
    assert.equal(sanitizeTopupQuantity(99), GAME_TOPUP_MAX_QUANTITY);

    assert.equal(sanitizeStockpilePoints(''), 0);
    assert.equal(sanitizeStockpilePoints(-5), 0);
    assert.equal(sanitizeStockpilePoints('500'), 500);
    assert.equal(sanitizeStockpilePoints(1490), 1490);
    assert.equal(sanitizeStockpilePoints(2000), 1490);
  });

  it('computes 5% discount accurately across packages and stockpile points', () => {
    const crown = calculateGameTopupPricing(30000, 1);
    assert.equal(crown.payableAmount, 28500);

    const pack1500 = calculateGameTopupPricing(1500000, 1);
    assert.equal(pack1500.payableAmount, 1425000);

    const maxPoint = calculateGameTopupPricing(1490 * 1000, 1);
    assert.equal(maxPoint.totalFaceValue, 1490000);
    assert.equal(maxPoint.discountAmount, 74500);
    assert.equal(maxPoint.payableAmount, 1415500);
  });
});

describe('2. Character ID validation', () => {
  it('accepts full numeric-hyphen character ID like the guide screenshot', () => {
    assert.equal(isValidCharacterId('11822382828471216-14926768'), true);
    assert.equal(isValidCharacterId('  11822382828471216-14926768  '), true);
    assert.equal(isValidCharacterId('987654321'), true);
  });

  it('rejects empty, character name, spaces inside, or too few digits', () => {
    for (const bad of ['', '   ', 'RF Kyo', '12345', '118223 149267', 'abcdefghi', '12-34', null, undefined]) {
      assert.equal(isValidCharacterId(bad), false, `Expected isValidCharacterId(${JSON.stringify(bad)}) === false`);
    }
  });
});

describe('3. validateGameTopupInput & buildGameTopupOrderTitle', () => {
  it('validates package mode and rejects bad inputs', () => {
    const base = {
      gameId: 'zingspeed',
      mode: 'package',
      packageId: 'pack_100',
      faceValue: 100000,
      quantity: 1,
      loginMethod: 'Zing',
      username: 'user01',
      password: 'secret',
      characterId: '11822382828471216-14926768',
    };

    assert.equal(validateGameTopupInput({ ...base, packageId: 'missing', faceValue: 15000 }).valid, false);
    assert.equal(validateGameTopupInput({ ...base, loginMethod: 'Garena' }).valid, false);
    assert.equal(validateGameTopupInput({ ...base, loginMethod: 'Facebook' }).valid, false);
    assert.equal(validateGameTopupInput({ ...base, username: '  ' }).valid, false);
    assert.equal(validateGameTopupInput({ ...base, password: '' }).valid, false);
    assert.equal(validateGameTopupInput({ ...base, characterId: 'RF Kyo' }).valid, false);

    const validPkg = validateGameTopupInput({
      ...base,
      packageId: 'pack_crown_30',
      faceValue: 30000,
      quantity: 2,
    });
    assert.equal(validPkg.valid, true);
    assert.equal(validPkg.totalPoints, 60);
    assert.equal(validPkg.pricing.payableAmount, 57000);
    assert.equal(
      buildGameTopupOrderTitle({
        mode: validPkg.mode,
        packageName: validPkg.selectedPackage.name,
        totalPoints: validPkg.totalPoints,
        totalFaceValue: validPkg.pricing.totalFaceValue,
        payableAmount: validPkg.pricing.payableAmount,
        discountPercent: validPkg.pricing.discountPercent,
        quantity: validPkg.pricing.quantity,
      }),
      'Nạp Zingspeed Mobile -5% · Vương Miện Chí Tôn x2 (60 Point) [60.000đ -> 57.000đ]'
    );
  });

  it('validates stockpile point mode capped strictly at 1490 points', () => {
    const base = {
      gameId: 'zingspeed',
      mode: 'point',
      loginMethod: 'Zing',
      username: 'user01',
      password: 'secret',
      characterId: '11822382828471216-14926768',
    };

    assert.equal(validateGameTopupInput({ ...base, stockpilePoints: 9 }).valid, false);
    assert.equal(validateGameTopupInput({ ...base, stockpilePoints: 1491 }).valid, false);
    assert.equal(validateGameTopupInput({ ...base, stockpilePoints: 2000 }).valid, false);
    assert.equal(validateGameTopupInput({ ...base, stockpilePoints: 'abc' }).valid, false);

    const okMax = validateGameTopupInput({ ...base, stockpilePoints: 1490 });
    assert.equal(okMax.valid, true);
    assert.equal(okMax.totalPoints, 1490);
    assert.equal(okMax.pricing.totalFaceValue, 1490000);
    assert.equal(okMax.pricing.payableAmount, 1415500);
    assert.equal(
      buildGameTopupOrderTitle({
        mode: okMax.mode,
        totalPoints: okMax.totalPoints,
        totalFaceValue: okMax.pricing.totalFaceValue,
        payableAmount: okMax.pricing.payableAmount,
        discountPercent: okMax.pricing.discountPercent,
      }),
      'Nạp Zingspeed Mobile -5% · Nạp 1.490 Point [1.490.000đ -> 1.415.500đ]'
    );
  });
});

describe('4. isGameTopupRequest separation', () => {
  it('separates game_topup requests from boosting requests safely', () => {
    assert.equal(isGameTopupRequest({ info: { orderType: 'game_topup' } }), true);
    assert.equal(isGameTopupRequest({ info: '{"orderType":"game_topup","characterId":"11822382828471216-14926768"}' }), true);
    assert.equal(isGameTopupRequest({ info: { serviceType: 'cup' } }), false);
    assert.equal(isGameTopupRequest({ info: '{"serviceType":"rank","urgency":"urgent"}' }), false);
    assert.equal(isGameTopupRequest({ info: null }), false);
    assert.equal(isGameTopupRequest(null), false);
  });
});
