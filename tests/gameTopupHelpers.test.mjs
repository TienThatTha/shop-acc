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
  resolveGameTopupPaymentState,
  parseTransactionAccDetails,
  isGameTopupRefundTx,
  isGameTopupPaymentTx,
  isGameTopupOrderForUser,
  isGameTopupTxForUser,
  findMatchingTopupPaymentTx,
  findMatchingTopupRefundTx,
  buildGameTopupHistoryEntries,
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

describe('5. resolveGameTopupPaymentState', () => {
  it('forces QR and hides selector for guests', () => {
    const state = resolveGameTopupPaymentState({ currentUser: null, payableAmount: 95000 });
    assert.deepEqual(state, {
      isLoggedIn: false,
      walletBalance: 0,
      showPaymentSelector: false,
      isWalletEmpty: false,
      canUseWallet: false,
      effectiveMethod: 'qr',
      shortfall: 0,
      balanceAfter: 0,
    });
  });

  it('shows selector and defaults to QR when logged in with empty wallet', () => {
    const state = resolveGameTopupPaymentState({
      currentUser: { id: 'u1', balance: 0 },
      payableAmount: 95000,
    });
    assert.equal(state.isLoggedIn, true);
    assert.equal(state.showPaymentSelector, true);
    assert.equal(state.isWalletEmpty, true);
    assert.equal(state.canUseWallet, false);
    assert.equal(state.effectiveMethod, 'qr');
    assert.equal(state.shortfall, 95000);
    assert.equal(state.balanceAfter, 0);
  });

  it('shows shortfall and falls back to QR when wallet is insufficient', () => {
    const state = resolveGameTopupPaymentState({
      currentUser: { id: 'u1', balance: 40000 },
      payableAmount: 95000,
      preferredMethod: 'wallet',
    });
    assert.equal(state.isWalletEmpty, false);
    assert.equal(state.canUseWallet, false);
    assert.equal(state.effectiveMethod, 'qr');
    assert.equal(state.shortfall, 55000);
    assert.equal(state.balanceAfter, 40000);
  });

  it('selects wallet automatically when balance equals or exceeds payable amount', () => {
    const exact = resolveGameTopupPaymentState({
      currentUser: { id: 'u1', balance: 95000 },
      payableAmount: 95000,
    });
    assert.equal(exact.canUseWallet, true);
    assert.equal(exact.effectiveMethod, 'wallet');
    assert.equal(exact.shortfall, 0);
    assert.equal(exact.balanceAfter, 0);

    const rich = resolveGameTopupPaymentState({
      currentUser: { id: 'u1', balance: 200000 },
      payableAmount: 95000,
    });
    assert.equal(rich.effectiveMethod, 'wallet');
    assert.equal(rich.balanceAfter, 105000);
  });

  it('keeps QR when user explicitly picks QR despite sufficient wallet balance', () => {
    const state = resolveGameTopupPaymentState({
      currentUser: { id: 'u1', balance: 500000 },
      payableAmount: 95000,
      preferredMethod: 'qr',
    });
    assert.equal(state.canUseWallet, true);
    assert.equal(state.effectiveMethod, 'qr');
    assert.equal(state.balanceAfter, 405000);
  });
});

describe('6. Topup transaction matching and history entries', () => {
  const user = { id: 'u1', name: 'Nguyen Van A' };

  it('parses accDetails and classifies refund vs payment transactions (new and legacy)', () => {
    assert.deepEqual(parseTransactionAccDetails('{"reqId":"R1","balanceAfter":5000}'), { reqId: 'R1', balanceAfter: 5000 });
    assert.deepEqual(parseTransactionAccDetails('bad-json'), {});
    assert.deepEqual(parseTransactionAccDetails(null), {});

    const newRefund = { id: 'RF1', type: 'game_topup_refund', amount: -95000, action: 'Hoàn tiền hủy đơn: Gói A' };
    const legacyRefundPos = { id: 'RF2', type: 'game_topup', amount: 95000, action: 'Hoàn tiền hủy đơn: Gói A' };
    const flaggedRefund = { id: 'RF3', type: 'game_topup', amount: 10000, action: 'Hủy', accDetails: JSON.stringify({ isRefund: true }) };
    const payment = { id: 'TX1', type: 'game_topup', amount: 95000, action: 'Nạp Zingspeed Mobile -5% · 400 Kim Cương' };

    assert.equal(isGameTopupRefundTx(newRefund), true);
    assert.equal(isGameTopupRefundTx(legacyRefundPos), true);
    assert.equal(isGameTopupRefundTx(flaggedRefund), true);
    assert.equal(isGameTopupRefundTx(payment), false);

    assert.equal(isGameTopupPaymentTx(payment), true);
    assert.equal(isGameTopupPaymentTx(newRefund), false);
    assert.equal(isGameTopupPaymentTx(legacyRefundPos), false);
  });

  it('matches orders and transactions by userId and reqId with legacy fallbacks', () => {
    const reqByUid = {
      id: 'TOPUP_QR_123',
      user: 'Old Name',
      boostingTitle: 'Nạp Zingspeed Mobile -5% · 400 Kim Cương (100 Point) [100.000đ -> 95.000đ]',
      date: '20/12/2026 10:00:00',
      info: { orderType: 'game_topup', userId: 'u1', paymentMethod: 'qr', amount: 95000 },
    };
    const reqLegacy = {
      id: 'TOPUP_LEGACY',
      user: 'Nguyen Van A',
      boostingTitle: 'Nạp Zingspeed Mobile -5% · 200 Kim Cương (50 Point) [50.000đ -> 47.500đ]',
      date: '19/12/2026 09:00:00',
      info: { orderType: 'game_topup', amount: 47500 },
    };
    const otherReq = {
      id: 'TOPUP_OTHER',
      user: 'Other User',
      boostingTitle: 'Nạp Zingspeed Mobile -5% · 200 Kim Cương',
      date: '19/12/2026 09:00:00',
      info: { orderType: 'game_topup', userId: 'u2', amount: 47500 },
    };

    assert.equal(isGameTopupOrderForUser(reqByUid, user), true);
    assert.equal(isGameTopupOrderForUser(reqLegacy, user), true);
    assert.equal(isGameTopupOrderForUser(otherReq, user), false);

    const txQrPay = {
      id: 'TX_TOPUP_QR_123',
      user: 'Old Name',
      type: 'game_topup',
      amount: 95000,
      action: `${reqByUid.boostingTitle} (Quét mã QR)`,
      date: '20/12/2026 10:00:00',
      status: 'Đã hủy',
      accDetails: { reqId: 'TOPUP_QR_123', userId: 'u1', paymentMethod: 'qr' },
    };
    const txLegacyPay = {
      id: 'TX_LEGACY',
      user: 'Nguyen Van A',
      type: 'game_topup',
      amount: 47500,
      action: reqLegacy.boostingTitle,
      date: '19/12/2026 09:00:00',
      status: 'Thành công',
      accDetails: { balanceAfter: 52500 },
    };
    const txLegacyRefund = {
      id: 'RF_LEGACY',
      user: 'Nguyen Van A',
      type: 'game_topup',
      amount: 47500,
      action: `Hoàn tiền hủy đơn: ${reqLegacy.boostingTitle}`,
      date: '19/12/2026 10:00:00',
      status: 'Thành công',
    };
    const txNewRefund = {
      id: 'RF_QR',
      user: 'Old Name',
      type: 'game_topup_refund',
      reqId: 'TOPUP_QR_123',
      amount: -95000,
      action: `Hoàn tiền hủy đơn: ${reqByUid.boostingTitle}`,
      date: '20/12/2026 11:00:00',
      status: 'Thành công',
      accDetails: { reqId: 'TOPUP_QR_123', userId: 'u1', balanceAfter: 147500, isRefund: true },
    };
    const txOrphan = {
      id: 'TX_ORPHAN',
      user: 'Nguyen Van A',
      type: 'game_topup',
      reqId: 'TOPUP_DELETED',
      amount: 19000,
      action: 'Nạp Zingspeed Mobile -5% · 80 Kim Cương',
      date: '18/12/2026 08:00:00',
      status: 'Hoàn thành',
      accDetails: { reqId: 'TOPUP_DELETED', userId: 'u1', balanceAfter: 100000 },
    };

    assert.equal(isGameTopupTxForUser(txQrPay, user), true);
    assert.equal(isGameTopupTxForUser(txNewRefund, user), true);
    assert.equal(findMatchingTopupPaymentTx([txQrPay, txLegacyPay], reqByUid)?.id, 'TX_TOPUP_QR_123');
    assert.equal(findMatchingTopupPaymentTx([txQrPay, txLegacyPay], reqLegacy)?.id, 'TX_LEGACY');
    assert.equal(findMatchingTopupRefundTx([txNewRefund, txLegacyRefund], reqByUid)?.id, 'RF_QR');
    assert.equal(findMatchingTopupRefundTx([txNewRefund, txLegacyRefund], reqLegacy)?.id, 'RF_LEGACY');

    const entries = buildGameTopupHistoryEntries({
      boostingRequests: [reqByUid, reqLegacy, otherReq],
      transactions: [txQrPay, txLegacyPay, txLegacyRefund, txNewRefund, txOrphan],
      currentUser: user,
    });

    assert.equal(entries.filter((e) => e.kind === 'order').length, 2);
    assert.equal(entries.filter((e) => e.kind === 'refund').length, 2);
    assert.equal(entries.filter((e) => e.kind === 'payment_only').length, 1);

    const qrOrder = entries.find((e) => e.kind === 'order' && e.id === 'TOPUP_QR_123');
    assert.equal(qrOrder.paymentMethod, 'qr');
    assert.equal(qrOrder.paymentTx?.id, 'TX_TOPUP_QR_123');
    assert.equal(qrOrder.refundTx?.id, 'RF_QR');

    const legacyRefundEntry = entries.find((e) => e.kind === 'refund' && e.id === 'RF_LEGACY');
    assert.equal(legacyRefundEntry.amount, 47500);

    const newRefundEntry = entries.find((e) => e.kind === 'refund' && e.id === 'RF_QR');
    assert.equal(newRefundEntry.amount, 95000);
    assert.equal(newRefundEntry.balanceAfter, 147500);

    const orphanEntry = entries.find((e) => e.kind === 'payment_only');
    assert.equal(orphanEntry.id, 'TX_ORPHAN');
  });
});
