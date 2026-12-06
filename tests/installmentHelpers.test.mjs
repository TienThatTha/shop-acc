import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  toFiniteNumber,
  toFiniteInteger,
  normalizeInstallmentConfig,
  getInstallmentConfig,
  resolveDownPaymentAmount,
  validateInstallmentConfig,
  isInstallmentAvailable,
  clampInstallmentMonths,
  clampInstallmentDownPayment,
  calculateInstallmentPlan,
  buildInstallmentSchedule,
  formatVnd,
} from '../src/utils/installmentHelpers.js';

describe('1. toFiniteNumber & toFiniteInteger', () => {
  it('toFiniteNumber rejects null, undefined, booleans, empty/whitespace strings, NaN, and Infinity', () => {
    const invalidInputs = [
      null,
      undefined,
      true,
      false,
      '',
      '   ',
      '\t\n',
      NaN,
      Infinity,
      -Infinity,
      'abc',
      {},
    ];

    for (const val of invalidInputs) {
      assert.equal(
        Number.isNaN(toFiniteNumber(val)),
        true,
        `Expected toFiniteNumber(${JSON.stringify(val)}) to be NaN`
      );
    }
  });

  it('toFiniteNumber parses valid finite numbers and numeric strings', () => {
    assert.equal(toFiniteNumber(0), 0);
    assert.equal(toFiniteNumber('0'), 0);
    assert.equal(toFiniteNumber(5), 5);
    assert.equal(toFiniteNumber('5.5'), 5.5);
    assert.equal(toFiniteNumber(' 42.25 '), 42.25);
    assert.equal(toFiniteNumber(-10), -10);
  });

  it('toFiniteInteger rejects null, undefined, booleans, empty/whitespace strings, NaN, Infinity, and decimals', () => {
    const invalidIntegers = [
      null,
      undefined,
      true,
      false,
      '',
      '   ',
      '\t',
      NaN,
      Infinity,
      -Infinity,
      '5.5',
      5.5,
      0.1,
      'abc',
    ];

    for (const val of invalidIntegers) {
      assert.equal(
        Number.isNaN(toFiniteInteger(val)),
        true,
        `Expected toFiniteInteger(${JSON.stringify(val)}) to be NaN`
      );
    }
  });

  it('toFiniteInteger accepts finite integer values and integer strings', () => {
    assert.equal(toFiniteInteger(0), 0);
    assert.equal(toFiniteInteger('0'), 0);
    assert.equal(toFiniteInteger(1), 1);
    assert.equal(toFiniteInteger('5'), 5);
    assert.equal(toFiniteInteger(' 12 '), 12);
    assert.equal(toFiniteInteger(-3), -3);
    assert.equal(toFiniteInteger(60), 60);
  });
});

describe('2. getInstallmentConfig & normalizeInstallmentConfig', () => {
  it('normalizeInstallmentConfig returns null for falsy, non-object, or disabled configs', () => {
    assert.equal(normalizeInstallmentConfig(null), null);
    assert.equal(normalizeInstallmentConfig(undefined), null);
    assert.equal(normalizeInstallmentConfig('invalid'), null);
    assert.equal(normalizeInstallmentConfig({}), null);
    assert.equal(
      normalizeInstallmentConfig({
        enabled: false,
        downPaymentType: 'percent',
        downPaymentValue: 50,
        maxMonths: 5,
        monthlyInterestRate: 5,
      }),
      null
    );
  });

  it('normalizeInstallmentConfig normalizes enabled config fields cleanly', () => {
    assert.deepEqual(
      normalizeInstallmentConfig({
        enabled: true,
        downPaymentType: 'percent',
        downPaymentValue: '50',
        maxMonths: '5',
        monthlyInterestRate: '5',
      }),
      {
        enabled: true,
        downPaymentType: 'percent',
        downPaymentValue: 50,
        maxMonths: 5,
        monthlyInterestRate: 5,
      }
    );

    const normalizedVnd = normalizeInstallmentConfig({
      enabled: true,
      downPaymentType: 'vnd',
      downPaymentValue: 5_000_000,
      maxMonths: 6,
      monthlyInterestRate: 0,
    });
    assert.deepEqual(normalizedVnd, {
      enabled: true,
      downPaymentType: 'vnd',
      downPaymentValue: 5_000_000,
      maxMonths: 6,
      monthlyInterestRate: 0,
    });
  });

  it('getInstallmentConfig handles legacy string, invalid JSON, JSON without installment, and disabled JSON', () => {
    assert.equal(getInstallmentConfig(null), null);
    assert.equal(getInstallmentConfig(undefined), null);
    assert.equal(getInstallmentConfig({ game: 'Liên Quân' }), null);
    assert.equal(getInstallmentConfig({ game: '{invalid-json' }), null);
    assert.equal(
      getInstallmentConfig({
        game: JSON.stringify({
          name: 'Liên Quân Mobile',
          avatar: '/game-icons/lien-quan-mobile.jpg',
          isFeatured: false,
        }),
      }),
      null
    );
    assert.equal(
      getInstallmentConfig({
        game: JSON.stringify({
          name: 'Liên Quân Mobile',
          installment: {
            enabled: false,
            downPaymentType: 'percent',
            downPaymentValue: 30,
            maxMonths: 6,
            monthlyInterestRate: 0,
          },
        }),
      }),
      null
    );
  });

  it('getInstallmentConfig parses enabled config from JSON game string, acc.installment, and acc.installmentConfig', () => {
    const expected = {
      enabled: true,
      downPaymentType: 'percent',
      downPaymentValue: 50,
      maxMonths: 5,
      monthlyInterestRate: 5,
    };

    assert.deepEqual(
      getInstallmentConfig({
        game: JSON.stringify({
          name: 'Liên Quân Mobile',
          installment: {
            enabled: true,
            downPaymentType: 'percent',
            downPaymentValue: 50,
            maxMonths: 5,
            monthlyInterestRate: 5,
          },
        }),
      }),
      expected
    );

    assert.deepEqual(
      getInstallmentConfig({
        game: 'Liên Quân',
        installment: {
          enabled: true,
          downPaymentType: 'vnd',
          downPaymentValue: 3_000_000,
          maxMonths: 4,
          monthlyInterestRate: 2.5,
        },
      }),
      {
        enabled: true,
        downPaymentType: 'vnd',
        downPaymentValue: 3_000_000,
        maxMonths: 4,
        monthlyInterestRate: 2.5,
      }
    );

    assert.deepEqual(
      getInstallmentConfig({
        game: 'Liên Quân',
        installmentConfig: {
          enabled: true,
          downPaymentType: 'percent',
          downPaymentValue: 40,
          maxMonths: 12,
          monthlyInterestRate: 0,
        },
      }),
      {
        enabled: true,
        downPaymentType: 'percent',
        downPaymentValue: 40,
        maxMonths: 12,
        monthlyInterestRate: 0,
      }
    );
  });
});

describe('3. resolveDownPaymentAmount & validateInstallmentConfig', () => {
  it('resolveDownPaymentAmount converts VNĐ and percent with rounding', () => {
    assert.equal(resolveDownPaymentAmount(10_000_000, 'vnd', 5_000_000), 5_000_000);
    assert.equal(resolveDownPaymentAmount(10_000_000, 'percent', 50), 5_000_000);
    assert.equal(resolveDownPaymentAmount(333_333, 'percent', 10), 33_333);
    assert.equal(resolveDownPaymentAmount(10_000_000, 'vnd', 0), 0);
    assert.equal(resolveDownPaymentAmount(10_000_000, 'percent', 0), 0);
  });

  it('accepts disabled config regardless of price', () => {
    assert.deepEqual(validateInstallmentConfig(null, 0), {
      valid: true,
      error: null,
      resolvedDownPayment: 0,
    });
    assert.deepEqual(
      validateInstallmentConfig(
        {
          enabled: false,
          downPaymentType: 'vnd',
          downPaymentValue: -100,
          maxMonths: 0,
          monthlyInterestRate: -5,
        },
        0
      ),
      {
        valid: true,
        error: null,
        resolvedDownPayment: 0,
      }
    );
  });

  it('accepts valid VNĐ, %, 0% interest, 0 down payment, and boundary months/interest', () => {
    const vndRes = validateInstallmentConfig(
      {
        enabled: true,
        downPaymentType: 'vnd',
        downPaymentValue: 5_000_000,
        maxMonths: 5,
        monthlyInterestRate: 5,
      },
      10_000_000
    );
    assert.equal(vndRes.valid, true);
    assert.equal(vndRes.error, null);
    assert.equal(vndRes.resolvedDownPayment, 5_000_000);

    const pctRes = validateInstallmentConfig(
      {
        enabled: true,
        downPaymentType: 'percent',
        downPaymentValue: 50,
        maxMonths: 5,
        monthlyInterestRate: 5,
      },
      10_000_000
    );
    assert.equal(pctRes.valid, true);
    assert.equal(pctRes.error, null);
    assert.equal(pctRes.resolvedDownPayment, 5_000_000);

    const zeroInterestAndDown = validateInstallmentConfig(
      {
        enabled: true,
        downPaymentType: 'vnd',
        downPaymentValue: 0,
        maxMonths: 1,
        monthlyInterestRate: 0,
      },
      2_000_000
    );
    assert.equal(zeroInterestAndDown.valid, true);
    assert.equal(zeroInterestAndDown.resolvedDownPayment, 0);

    const upperBounds = validateInstallmentConfig(
      {
        enabled: true,
        downPaymentType: 'percent',
        downPaymentValue: 99,
        maxMonths: 60,
        monthlyInterestRate: 100,
      },
      1_000_000
    );
    assert.equal(upperBounds.valid, true);
  });

  it('rejects price <= 0, invalid unit, negative/empty down payment, percent >= 100, resolvedDownPayment >= price, invalid maxMonths, and invalid interest rate', () => {
    const baseValid = {
      enabled: true,
      downPaymentType: 'vnd',
      downPaymentValue: 1_000_000,
      maxMonths: 6,
      monthlyInterestRate: 2,
    };

    // price <= 0
    for (const badPrice of [0, -500_000, NaN]) {
      const res = validateInstallmentConfig(baseValid, badPrice);
      assert.equal(res.valid, false);
      assert.ok(res.error);
    }

    // invalid downPaymentType
    {
      const res = validateInstallmentConfig(
        { ...baseValid, downPaymentType: 'usd' },
        5_000_000
      );
      assert.equal(res.valid, false);
      assert.ok(res.error);
    }

    // negative, empty, or whitespace downPaymentValue
    for (const badDown of [-1, -500_000, '', '   ', null, undefined, NaN]) {
      const res = validateInstallmentConfig(
        { ...baseValid, downPaymentValue: badDown },
        5_000_000
      );
      assert.equal(res.valid, false, `Expected downPayment=${JSON.stringify(badDown)} to fail`);
      assert.ok(res.error);
    }

    // percent >= 100
    for (const badPct of [100, 120]) {
      const res = validateInstallmentConfig(
        { ...baseValid, downPaymentType: 'percent', downPaymentValue: badPct },
        5_000_000
      );
      assert.equal(res.valid, false);
      assert.ok(res.error);
    }

    // resolvedDownPayment >= price (VNĐ equal or greater, or percent rounding to price)
    for (const tooHighVnd of [5_000_000, 6_000_000]) {
      const res = validateInstallmentConfig(
        { ...baseValid, downPaymentType: 'vnd', downPaymentValue: tooHighVnd },
        5_000_000
      );
      assert.equal(res.valid, false);
      assert.ok(res.error);
    }
    {
      const res = validateInstallmentConfig(
        { ...baseValid, downPaymentType: 'percent', downPaymentValue: 99.999 },
        1_000
      );
      assert.equal(res.valid, false);
      assert.ok(res.error);
    }

    // non-integer, < 1, or > 60 maxMonths
    for (const badMonths of [5.5, '5.5', 0, -1, 61, 100, '', '   ', null]) {
      const res = validateInstallmentConfig(
        { ...baseValid, maxMonths: badMonths },
        5_000_000
      );
      assert.equal(res.valid, false, `Expected maxMonths=${JSON.stringify(badMonths)} to fail`);
      assert.ok(res.error);
    }

    // monthlyInterestRate < 0, > 100, or empty/whitespace
    for (const badRate of [-0.1, -5, 100.1, 150, '', '   ', null]) {
      const res = validateInstallmentConfig(
        { ...baseValid, monthlyInterestRate: badRate },
        5_000_000
      );
      assert.equal(res.valid, false, `Expected rate=${JSON.stringify(badRate)} to fail`);
      assert.ok(res.error);
    }
  });
});

describe('4. isInstallmentAvailable', () => {
  const validGameJson = JSON.stringify({
    name: 'Liên Quân Mobile',
    installment: {
      enabled: true,
      downPaymentType: 'percent',
      downPaymentValue: 50,
      maxMonths: 5,
      monthlyInterestRate: 5,
    },
  });

  it('returns false for missing account, sold account, out-of-stock, disabled, missing, or corrupted config', () => {
    assert.equal(isInstallmentAvailable(null), false);
    assert.equal(isInstallmentAvailable(undefined), false);

    // is_sold: true
    assert.equal(
      isInstallmentAvailable({
        price: 10_000_000,
        is_sold: true,
        stock: 1,
        game: validGameJson,
      }),
      false
    );

    // stock: 0 or negative
    assert.equal(
      isInstallmentAvailable({
        price: 10_000_000,
        is_sold: false,
        stock: 0,
        game: validGameJson,
      }),
      false
    );
    assert.equal(
      isInstallmentAvailable({
        price: 10_000_000,
        is_sold: false,
        stock: -1,
        game: validGameJson,
      }),
      false
    );

    // disabled
    assert.equal(
      isInstallmentAvailable({
        price: 10_000_000,
        is_sold: false,
        game: JSON.stringify({
          name: 'Liên Quân Mobile',
          installment: {
            enabled: false,
            downPaymentType: 'percent',
            downPaymentValue: 50,
            maxMonths: 5,
            monthlyInterestRate: 5,
          },
        }),
      }),
      false
    );

    // missing config / legacy string
    assert.equal(
      isInstallmentAvailable({
        price: 10_000_000,
        is_sold: false,
        game: 'Liên Quân',
      }),
      false
    );
    assert.equal(
      isInstallmentAvailable({
        price: 10_000_000,
        is_sold: false,
        game: JSON.stringify({ name: 'Liên Quân Mobile' }),
      }),
      false
    );

    // corrupted config where downPayment >= price
    assert.equal(
      isInstallmentAvailable({
        price: 4_000_000,
        is_sold: false,
        game: JSON.stringify({
          name: 'Liên Quân Mobile',
          installment: {
            enabled: true,
            downPaymentType: 'vnd',
            downPaymentValue: 5_000_000,
            maxMonths: 5,
            monthlyInterestRate: 5,
          },
        }),
      }),
      false
    );
    assert.equal(
      isInstallmentAvailable({
        price: 4_000_000,
        is_sold: false,
        installment: {
          enabled: true,
          downPaymentType: 'vnd',
          downPaymentValue: 4_000_000,
          maxMonths: 5,
          monthlyInterestRate: 0,
        },
      }),
      false
    );
  });

  it('returns true for valid enabled nick (with undefined or positive stock)', () => {
    assert.equal(
      isInstallmentAvailable({
        price: 10_000_000,
        is_sold: false,
        game: validGameJson,
      }),
      true
    );

    assert.equal(
      isInstallmentAvailable({
        price: 10_000_000,
        is_sold: false,
        stock: 1,
        installment: {
          enabled: true,
          downPaymentType: 'vnd',
          downPaymentValue: 5_000_000,
          maxMonths: 5,
          monthlyInterestRate: 5,
        },
      }),
      true
    );
  });
});

describe('5. calculateInstallmentPlan & clampInstallmentMonths', () => {
  it('clampInstallmentMonths clamps out-of-range and invalid inputs to 1..maxMonths', () => {
    assert.equal(clampInstallmentMonths(0, 5), 1);
    assert.equal(clampInstallmentMonths(-3, 5), 1);
    assert.equal(clampInstallmentMonths(99, 5), 5);
    assert.equal(clampInstallmentMonths(1, 5), 1);
    assert.equal(clampInstallmentMonths(3, 5), 3);
    assert.equal(clampInstallmentMonths(5, 5), 5);
    assert.equal(clampInstallmentMonths('4', 5), 4);
    assert.equal(clampInstallmentMonths(NaN, 5), 1);
    assert.equal(clampInstallmentMonths(undefined, 5), 1);
  });

  it('matches R2 reference case with VNĐ down payment (P=10,000,000, D=5,000,000, M=5, R=5%)', () => {
    const acc = {
      price: 10_000_000,
      game: JSON.stringify({
        name: 'Liên Quân Mobile',
        installment: {
          enabled: true,
          downPaymentType: 'vnd',
          downPaymentValue: 5_000_000,
          maxMonths: 5,
          monthlyInterestRate: 5,
        },
      }),
    };

    const plan = calculateInstallmentPlan(acc, 5);
    assert.equal(plan.valid, true);
    assert.equal(plan.price, 10_000_000);
    assert.equal(plan.downPayment, 5_000_000);
    assert.equal(plan.remainingPrincipal, 5_000_000);
    assert.equal(plan.months, 5);
    assert.equal(plan.maxMonths, 5);
    assert.equal(plan.monthlyInterestRate, 5);
    assert.equal(plan.monthlyPayment, 1_250_000);
    assert.equal(plan.totalInterest, 1_250_000);
    assert.equal(plan.totalInstallmentAmount, 6_250_000);
    assert.equal(plan.totalPayable, 11_250_000);
  });

  it('matches R2 reference case with % down payment (P=10,000,000, D=50%, M=5, R=5%) identically', () => {
    const acc = {
      price: 10_000_000,
      game: JSON.stringify({
        name: 'Liên Quân Mobile',
        installment: {
          enabled: true,
          downPaymentType: 'percent',
          downPaymentValue: 50,
          maxMonths: 5,
          monthlyInterestRate: 5,
        },
      }),
    };

    const plan = calculateInstallmentPlan(acc, 5);
    assert.equal(plan.valid, true);
    assert.equal(plan.price, 10_000_000);
    assert.equal(plan.downPayment, 5_000_000);
    assert.equal(plan.remainingPrincipal, 5_000_000);
    assert.equal(plan.months, 5);
    assert.equal(plan.maxMonths, 5);
    assert.equal(plan.monthlyInterestRate, 5);
    assert.equal(plan.monthlyPayment, 1_250_000);
    assert.equal(plan.totalInterest, 1_250_000);
    assert.equal(plan.totalInstallmentAmount, 6_250_000);
    assert.equal(plan.totalPayable, 11_250_000);
  });

  it('handles R = 0% boundary across M = 1..maxMonths', () => {
    const acc = {
      price: 12_000_000,
      installment: {
        enabled: true,
        downPaymentType: 'vnd',
        downPaymentValue: 3_000_000,
        maxMonths: 6,
        monthlyInterestRate: 0,
      },
    };

    for (let m = 1; m <= 6; m += 1) {
      const plan = calculateInstallmentPlan(acc, m);
      assert.equal(plan.valid, true);
      assert.equal(plan.months, m);
      assert.equal(plan.downPayment, 3_000_000);
      assert.equal(plan.remainingPrincipal, 9_000_000);
      assert.equal(plan.monthlyInterest, 0);
      assert.equal(plan.totalInterest, 0);
      assert.equal(plan.monthlyPayment, Math.round(9_000_000 / m));
      assert.equal(plan.totalInstallmentAmount, 9_000_000);
      assert.equal(plan.totalPayable, 12_000_000);
    }

    // Even when remainingPrincipal is not divisible by M, R = 0% yields totalInterest = 0 and totalPayable = P
    const unevenAcc = {
      price: 10_000_000,
      installment: {
        enabled: true,
        downPaymentType: 'vnd',
        downPaymentValue: 0,
        maxMonths: 3,
        monthlyInterestRate: 0,
      },
    };
    const unevenPlan = calculateInstallmentPlan(unevenAcc, 3);
    assert.equal(unevenPlan.valid, true);
    assert.equal(unevenPlan.totalInterest, 0);
    assert.equal(unevenPlan.monthlyPayment, Math.round(10_000_000 / 3));
    assert.equal(unevenPlan.totalPayable, 10_000_000);
  });

  it('clamps selectedMonths (0, -3, 99) and defaults omitted selectedMonths to maxMonths', () => {
    const acc = {
      price: 10_000_000,
      installment: {
        enabled: true,
        downPaymentType: 'vnd',
        downPaymentValue: 5_000_000,
        maxMonths: 5,
        monthlyInterestRate: 5,
      },
    };

    const planZero = calculateInstallmentPlan(acc, 0);
    assert.equal(planZero.valid, true);
    assert.equal(planZero.months, 1);
    assert.equal(planZero.monthlyPayment, 5_250_000);
    assert.equal(planZero.totalInterest, 250_000);
    assert.equal(planZero.totalPayable, 10_250_000);

    const planNeg = calculateInstallmentPlan(acc, -3);
    assert.equal(planNeg.valid, true);
    assert.equal(planNeg.months, 1);

    const planOver = calculateInstallmentPlan(acc, 99);
    assert.equal(planOver.valid, true);
    assert.equal(planOver.months, 5);
    assert.equal(planOver.monthlyPayment, 1_250_000);

    const planDefault = calculateInstallmentPlan(acc);
    assert.equal(planDefault.valid, true);
    assert.equal(planDefault.months, 5);
    assert.equal(planDefault.monthlyPayment, 1_250_000);
  });

  it('returns { valid: false } for disabled or invalid accounts', () => {
    const disabledPlan = calculateInstallmentPlan({
      price: 10_000_000,
      game: 'Liên Quân',
    });
    assert.equal(disabledPlan.valid, false);

    const corruptPlan = calculateInstallmentPlan({
      price: 2_000_000,
      installment: {
        enabled: true,
        downPaymentType: 'vnd',
        downPaymentValue: 2_000_000,
        maxMonths: 5,
        monthlyInterestRate: 5,
      },
    });
    assert.equal(corruptPlan.valid, false);
  });
});

describe('6. formatVnd', () => {
  it('formats VNĐ integers with vi-VN dot separators and đ suffix', () => {
    assert.equal(formatVnd(1250000), '1.250.000đ');
    assert.equal(formatVnd(0), '0đ');
    assert.equal(formatVnd(10000000), '10.000.000đ');
    assert.equal(formatVnd(1250000.4), '1.250.000đ');
    assert.equal(formatVnd(null), '0đ');
  });
});

describe('7. clampInstallmentDownPayment, custom down payment & buildInstallmentSchedule', () => {
  it('clampInstallmentDownPayment clamps below min and >= price cleanly', () => {
    assert.equal(clampInstallmentDownPayment(null, 5_000_000, 10_000_000), 5_000_000);
    assert.equal(clampInstallmentDownPayment('', 5_000_000, 10_000_000), 5_000_000);
    assert.equal(clampInstallmentDownPayment(2_000_000, 5_000_000, 10_000_000), 5_000_000);
    assert.equal(clampInstallmentDownPayment(7_000_000, 5_000_000, 10_000_000), 7_000_000);
    assert.equal(clampInstallmentDownPayment(10_000_000, 5_000_000, 10_000_000), 9_999_999);
  });

  it('calculateInstallmentPlan computes exact monthly payment and savings with custom higher down payment', () => {
    const acc = {
      price: 10_000_000,
      installment: {
        enabled: true,
        downPaymentType: 'vnd',
        downPaymentValue: 5_000_000,
        maxMonths: 5,
        monthlyInterestRate: 5,
      },
    };
    const plan = calculateInstallmentPlan(acc, 5, 7_000_000);
    assert.equal(plan.valid, true);
    assert.equal(plan.minDownPayment, 5_000_000);
    assert.equal(plan.downPayment, 7_000_000);
    assert.equal(plan.isCustomDownPayment, true);
    assert.equal(plan.downPaymentPercent, 70);
    assert.equal(plan.remainingPrincipal, 3_000_000);
    assert.equal(plan.monthlyPayment, 750_000);
    assert.equal(plan.totalInterest, 750_000);
    assert.equal(plan.totalPayable, 10_750_000);

    const clampedPlan = calculateInstallmentPlan(acc, 5, 1_000_000);
    assert.equal(clampedPlan.downPayment, 5_000_000);
    assert.equal(clampedPlan.isCustomDownPayment, false);
  });

  it('buildInstallmentSchedule generates exact rows, due dates, sums, and 0 ending balance', () => {
    const acc = {
      price: 10_000_000,
      installment: {
        enabled: true,
        downPaymentType: 'vnd',
        downPaymentValue: 5_000_000,
        maxMonths: 5,
        monthlyInterestRate: 5,
      },
    };
    const plan = calculateInstallmentPlan(acc, 5, 7_000_000);
    const schedule = buildInstallmentSchedule(plan, new Date(2026, 0, 31));
    assert.equal(schedule.length, 5);
    assert.equal(schedule[0].period, 1);
    assert.equal(schedule[0].dueDateLabel, '28/02/2026');
    assert.equal(schedule[4].period, 5);
    assert.equal(schedule[4].remainingBalance, 0);

    const sumPrincipal = schedule.reduce((s, r) => s + r.principal, 0);
    const sumInterest = schedule.reduce((s, r) => s + r.interest, 0);
    assert.equal(sumPrincipal, plan.remainingPrincipal);
    assert.equal(sumInterest, plan.totalInterest);
    assert.deepEqual(buildInstallmentSchedule({ valid: false }), []);
  });
});
