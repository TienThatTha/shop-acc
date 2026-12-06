import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  toFiniteNumber,
  toFiniteInteger,
  normalizeInstallmentConfig,
  getInstallmentConfig,
  resolveDownPaymentAmount,
  validateInstallmentConfig,
  isInstallmentAvailable,
  clampInstallmentMonths,
  calculateInstallmentPlan,
  formatVnd,
} from '../src/utils/installmentHelpers.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

function oracleResolveDownPayment(price, type, value) {
  if (type === 'percent') return Math.round((price * value) / 100);
  if (type === 'vnd') return Math.round(value);
  return NaN;
}

function oraclePlan(price, type, value, selectedMonths, maxMonths, monthlyInterestRate) {
  const downPayment = oracleResolveDownPayment(price, type, value);
  const remainingPrincipal = Math.max(0, price - downPayment);
  const months = Math.min(Math.max(1, Math.trunc(selectedMonths ?? maxMonths)), maxMonths);
  const monthlyPrincipal = remainingPrincipal / months;
  const monthlyInterest = (remainingPrincipal * monthlyInterestRate) / 100;
  const monthlyPaymentRaw = monthlyPrincipal + monthlyInterest;
  const monthlyPayment = Math.round(monthlyPaymentRaw);
  const totalInterest = Math.round(monthlyInterest * months);
  const totalInstallmentAmount = Math.round(monthlyPaymentRaw * months);
  const totalPayable = downPayment + totalInstallmentAmount;
  return {
    downPayment,
    remainingPrincipal,
    months,
    monthlyPayment,
    totalInterest,
    totalInstallmentAmount,
    totalPayable,
  };
}

describe('Challenger 1. Differential Reference Oracle (R2 across P, D, M=1..maxMonths, R=0..100%)', () => {
  it('matches independent oracle across percentage and VNĐ down payments, M=1..60, R=0..100%', () => {
    const prices = [1, 100, 333_333, 999_999, 1_000_000, 10_000_000, 50_000_000, 1_000_000_000];
    const percents = [0, 0.5, 10, 25.5, 33.33, 50, 75, 99, 99.9];
    const rates = [0, 0.1, 1.5, 2.5, 5, 10, 50, 100];
    const maxMonthsList = [1, 3, 5, 12, 24, 60];

    let checks = 0;

    for (const P of prices) {
      for (const pct of percents) {
        const expectedD = oracleResolveDownPayment(P, 'percent', pct);
        if (expectedD >= P) continue;

        for (const maxM of maxMonthsList) {
          for (const R of rates) {
            for (const selM of [1, Math.ceil(maxM / 2), maxM]) {
              const accPct = {
                price: P,
                game: JSON.stringify({
                  name: 'OracleTest',
                  installment: {
                    enabled: true,
                    downPaymentType: 'percent',
                    downPaymentValue: pct,
                    maxMonths: maxM,
                    monthlyInterestRate: R,
                  },
                }),
              };
              const gotPct = calculateInstallmentPlan(accPct, selM);
              const expPct = oraclePlan(P, 'percent', pct, selM, maxM, R);

              assert.equal(gotPct.valid, true);
              assert.equal(gotPct.downPayment, expPct.downPayment);
              assert.equal(gotPct.remainingPrincipal, expPct.remainingPrincipal);
              assert.equal(gotPct.months, expPct.months);
              assert.equal(gotPct.monthlyPayment, expPct.monthlyPayment);
              assert.equal(gotPct.totalInterest, expPct.totalInterest);
              assert.equal(gotPct.totalInstallmentAmount, expPct.totalInstallmentAmount);
              assert.equal(gotPct.totalPayable, expPct.totalPayable);

              if (R === 0) {
                assert.equal(gotPct.totalInterest, 0);
                assert.equal(gotPct.totalPayable, P);
              }
              checks++;
            }
          }
        }
      }

      const vndValues = [0, 1, Math.floor(P / 3), Math.floor(P / 2), P - 1];
      for (const v of vndValues) {
        if (v < 0 || v >= P) continue;
        for (const maxM of [1, 5, 12, 60]) {
          for (const R of [0, 2.5, 5, 100]) {
            const accVnd = {
              price: P,
              installment: {
                enabled: true,
                downPaymentType: 'vnd',
                downPaymentValue: v,
                maxMonths: maxM,
                monthlyInterestRate: R,
              },
            };
            const gotVnd = calculateInstallmentPlan(accVnd, maxM);
            const expVnd = oraclePlan(P, 'vnd', v, maxM, maxM, R);
            assert.equal(gotVnd.valid, true);
            assert.equal(gotVnd.downPayment, expVnd.downPayment);
            assert.equal(gotVnd.remainingPrincipal, expVnd.remainingPrincipal);
            assert.equal(gotVnd.monthlyPayment, expVnd.monthlyPayment);
            assert.equal(gotVnd.totalInterest, expVnd.totalInterest);
            assert.equal(gotVnd.totalPayable, expVnd.totalPayable);
            checks++;
          }
        }
      }
    }

    assert.ok(checks > 5000, `Expected >5000 differential checks, ran ${checks}`);
  });

  it('produces identical plans for equivalent VNĐ and % down payments across all M=1..5', () => {
    for (let m = 1; m <= 5; m++) {
      const planVnd = calculateInstallmentPlan(
        {
          price: 10_000_000,
          installment: {
            enabled: true,
            downPaymentType: 'vnd',
            downPaymentValue: 5_000_000,
            maxMonths: 5,
            monthlyInterestRate: 5,
          },
        },
        m
      );
      const planPct = calculateInstallmentPlan(
        {
          price: 10_000_000,
          installment: {
            enabled: true,
            downPaymentType: 'percent',
            downPaymentValue: 50,
            maxMonths: 5,
            monthlyInterestRate: 5,
          },
        },
        m
      );
      assert.equal(planVnd.downPaymentType, 'vnd');
      assert.equal(planPct.downPaymentType, 'percent');
      const { downPaymentType: _t1, downPaymentValue: _v1, ...vndAmounts } = planVnd;
      const { downPaymentType: _t2, downPaymentValue: _v2, ...pctAmounts } = planPct;
      assert.deepEqual(vndAmounts, pctAmounts);
    }
  });
});

describe('Challenger 2. Extreme Numbers, Whitespace/Decimal/Negative Strings & Rounding Boundaries', () => {
  it('handles extreme large VNĐ prices cleanly without NaN or overflow', () => {
    const acc = {
      price: 1_000_000_000_000, // 1 trillion VNĐ
      installment: {
        enabled: true,
        downPaymentType: 'percent',
        downPaymentValue: 25,
        maxMonths: 60,
        monthlyInterestRate: 1.5,
      },
    };
    const plan = calculateInstallmentPlan(acc, 60);
    assert.equal(plan.valid, true);
    assert.equal(plan.downPayment, 250_000_000_000);
    assert.equal(plan.remainingPrincipal, 750_000_000_000);
    assert.equal(plan.monthlyPayment, 23_750_000_000);
    assert.equal(plan.totalInterest, 675_000_000_000);
    assert.equal(plan.totalPayable, 1_675_000_000_000);
  });

  it('parses whitespace-padded numeric strings and rejects whitespace-only/non-finite strings', () => {
    assert.equal(toFiniteNumber(' 10000000 '), 10_000_000);
    assert.equal(toFiniteNumber('\t2.5\n'), 2.5);
    assert.equal(toFiniteInteger(' 5 '), 5);
    assert.equal(toFiniteInteger('5.0'), 5);
    assert.equal(Number.isNaN(toFiniteInteger('5.01')), true);
    assert.equal(Number.isNaN(toFiniteNumber('Infinity')), true);
    assert.equal(Number.isNaN(toFiniteNumber('-Infinity')), true);
    assert.equal(Number.isNaN(toFiniteNumber('NaN')), true);

    const acc = {
      price: ' 10000000 ',
      game: JSON.stringify({
        name: 'LQ',
        installment: {
          enabled: true,
          downPaymentType: 'percent',
          downPaymentValue: ' 50 ',
          maxMonths: ' 5 ',
          monthlyInterestRate: ' 5 ',
        },
      }),
    };
    assert.equal(isInstallmentAvailable(acc), true);
    const plan = calculateInstallmentPlan(acc, ' 5 ');
    assert.equal(plan.valid, true);
    assert.equal(plan.monthlyPayment, 1_250_000);
  });

  it('handles decimal rounding boundaries where rounded downPayment hits accountPrice', () => {
    // P=1, D=0.9 VNĐ -> rounds to 1 >= 1 -> rejected
    const tinyReject = validateInstallmentConfig(
      {
        enabled: true,
        downPaymentType: 'vnd',
        downPaymentValue: 0.9,
        maxMonths: 1,
        monthlyInterestRate: 0,
      },
      1
    );
    assert.equal(tinyReject.valid, false);

    // P=1, D=0.4 VNĐ -> rounds to 0 < 1 -> accepted
    const tinyAccept = validateInstallmentConfig(
      {
        enabled: true,
        downPaymentType: 'vnd',
        downPaymentValue: 0.4,
        maxMonths: 1,
        monthlyInterestRate: 0,
      },
      1
    );
    assert.equal(tinyAccept.valid, true);
    assert.equal(tinyAccept.resolvedDownPayment, 0);

    // P=1000, D=99.999% -> rounds to 1000 >= 1000 -> rejected
    assert.equal(
      validateInstallmentConfig(
        {
          enabled: true,
          downPaymentType: 'percent',
          downPaymentValue: 99.999,
          maxMonths: 1,
          monthlyInterestRate: 0,
        },
        1000
      ).valid,
      false
    );

    // P=1_000_000, D=99.999% -> rounds to 999_990 < 1_000_000 -> accepted
    const highPctValid = validateInstallmentConfig(
      {
        enabled: true,
        downPaymentType: 'percent',
        downPaymentValue: 99.999,
        maxMonths: 1,
        monthlyInterestRate: 0,
      },
      1_000_000
    );
    assert.equal(highPctValid.valid, true);
    assert.equal(highPctValid.resolvedDownPayment, 999_990);
  });

  it('rejects negative string inputs for price, downPayment, maxMonths, and interest rate', () => {
    assert.equal(
      isInstallmentAvailable({
        price: '-1000000',
        installment: {
          enabled: true,
          downPaymentType: 'percent',
          downPaymentValue: 50,
          maxMonths: 5,
          monthlyInterestRate: 5,
        },
      }),
      false
    );

    assert.equal(
      validateInstallmentConfig(
        {
          enabled: true,
          downPaymentType: 'vnd',
          downPaymentValue: '-0.01',
          maxMonths: 5,
          monthlyInterestRate: 0,
        },
        10_000_000
      ).valid,
      false
    );

    assert.equal(
      validateInstallmentConfig(
        {
          enabled: true,
          downPaymentType: 'vnd',
          downPaymentValue: 1_000_000,
          maxMonths: '-3',
          monthlyInterestRate: 0,
        },
        10_000_000
      ).valid,
      false
    );

    assert.equal(
      validateInstallmentConfig(
        {
          enabled: true,
          downPaymentType: 'vnd',
          downPaymentValue: 1_000_000,
          maxMonths: 5,
          monthlyInterestRate: '-0.01',
        },
        10_000_000
      ).valid,
      false
    );
  });

  it('clampInstallmentMonths handles non-numeric, boolean, Infinity, and bad maxMonths safely', () => {
    assert.equal(clampInstallmentMonths('', 5), 1);
    assert.equal(clampInstallmentMonths(null, 5), 1);
    assert.equal(clampInstallmentMonths(Infinity, 5), 1);
    assert.equal(clampInstallmentMonths(-Infinity, 5), 1);
    assert.equal(clampInstallmentMonths(3.9, 5), 3);
    assert.equal(clampInstallmentMonths(10, 0), 1);
    assert.equal(clampInstallmentMonths(10, -5), 1);
    assert.equal(clampInstallmentMonths(10, NaN), 1);
  });
});

describe('Challenger 3. Corrupted JSON in acc.game, Precedence & Price-Drop-Below-DownPayment', () => {
  it('survives corrupted/malformed JSON and unexpected shapes in acc.game without throwing', () => {
    const corruptedGames = [
      '',
      '   ',
      '{',
      '{"name": "Game", "installment": ',
      '{"installment": "corrupt"}',
      '{"installment": []}',
      '{"installment": 123}',
      '{"installment": null}',
      '[1, 2, 3]',
      '"just a string"',
      'null',
      'undefined',
      '   {"name":"Game","installment":{"enabled":false}}   ',
    ];

    for (const game of corruptedGames) {
      assert.equal(getInstallmentConfig({ price: 10_000_000, game }), null);
      assert.equal(isInstallmentAvailable({ price: 10_000_000, game }), false);
      assert.equal(calculateInstallmentPlan({ price: 10_000_000, game }, 3).valid, false);
    }

    // Leading/trailing whitespace around valid JSON should still parse cleanly
    const paddedValid =
      '  \n {"name":"LQ","installment":{"enabled":true,"downPaymentType":"percent","downPaymentValue":50,"maxMonths":5,"monthlyInterestRate":5}} \t ';
    assert.equal(isInstallmentAvailable({ price: 10_000_000, game: paddedValid }), true);
    assert.equal(calculateInstallmentPlan({ price: 10_000_000, game: paddedValid }, 5).monthlyPayment, 1_250_000);
  });

  it('respects config precedence (installmentConfig > installment > game) including explicit disable', () => {
    const enabledGame = JSON.stringify({
      name: 'LQ',
      installment: {
        enabled: true,
        downPaymentType: 'percent',
        downPaymentValue: 50,
        maxMonths: 5,
        monthlyInterestRate: 5,
      },
    });

    assert.equal(
      getInstallmentConfig({
        installmentConfig: { enabled: false },
        game: enabledGame,
      }),
      null
    );
    assert.equal(
      getInstallmentConfig({
        installment: { enabled: false },
        game: enabledGame,
      }),
      null
    );
  });

  it('disables storefront installment when price drops to/below fixed VNĐ down payment or becomes 0/"0"', () => {
    const fixedDownGame = JSON.stringify({
      name: 'LQ',
      installment: {
        enabled: true,
        downPaymentType: 'vnd',
        downPaymentValue: 5_000_000,
        maxMonths: 5,
        monthlyInterestRate: 5,
      },
    });

    // Price dropped below down payment
    assert.equal(isInstallmentAvailable({ price: 4_000_000, is_sold: false, game: fixedDownGame }), false);
    assert.equal(calculateInstallmentPlan({ price: 4_000_000, game: fixedDownGame }, 5).valid, false);

    // Price dropped equal to down payment
    assert.equal(isInstallmentAvailable({ price: 5_000_000, is_sold: false, game: fixedDownGame }), false);

    // Price is "0" or 0
    assert.equal(isInstallmentAvailable({ price: '0', is_sold: false, game: fixedDownGame }), false);
    assert.equal(isInstallmentAvailable({ price: 0, is_sold: false, game: fixedDownGame }), false);

    // Stock string edge cases
    assert.equal(isInstallmentAvailable({ price: 10_000_000, stock: '0', game: fixedDownGame }), false);
    assert.equal(isInstallmentAvailable({ price: 10_000_000, stock: '', game: fixedDownGame }), false);
    assert.equal(isInstallmentAvailable({ price: 10_000_000, stock: '2', game: fixedDownGame }), true);
  });

  it('formatVnd handles zero, negative, decimals, and non-numeric inputs safely', () => {
    assert.equal(formatVnd(0), '0đ');
    assert.equal(formatVnd(-500), '-500đ');
    assert.equal(formatVnd(1_250_000.6), '1.250.001đ');
    assert.equal(formatVnd(undefined), '0đ');
    assert.equal(formatVnd(NaN), '0đ');
  });
});

describe('Challenger 4. Cross-Module Consistency, Prop Wiring & DESIGN.md Guardrails', () => {
  const appSrc = fs.readFileSync(path.join(REPO_ROOT, 'src', 'App.jsx'), 'utf8');
  const adminSrc = fs.readFileSync(path.join(REPO_ROOT, 'src', 'pages', 'AdminScreen.jsx'), 'utf8');
  const accountSrc = fs.readFileSync(path.join(REPO_ROOT, 'src', 'pages', 'AccountScreens.jsx'), 'utf8');
  const indexCss = fs.readFileSync(path.join(REPO_ROOT, 'src', 'index.css'), 'utf8');

  it('wires rentRequests and setRentRequests cleanly between App, AdminScreen, LichsuScreen, and SecurityScreen', () => {
    // App -> SecurityScreen
    assert.match(appSrc, /<SecurityScreen[\s\S]*?setRentRequests=\{setRentRequests\}/);
    // App -> AdminScreen
    assert.match(appSrc, /<AdminScreen[\s\S]*?rentRequests=\{rentRequests\}[\s\S]*?setRentRequests=\{setRentRequests\}/);
    // App -> LichsuScreen
    assert.match(appSrc, /<LichsuScreen[\s\S]*?rentRequests=\{rentRequests\}/);

    // AccountScreens consumes props & cleans up on logout
    assert.match(accountSrc, /export const SecurityScreen = \(\{[\s\S]*?setRentRequests/);
    assert.match(accountSrc, /localStorage\.removeItem\('shop_rent_db'\);\s*setRentRequests\?\.\(\[\]\);/);
    assert.match(accountSrc, /export const LichsuScreen = \(\{[\s\S]*?rentRequests = \[\]/);
    assert.match(accountSrc, /id:\s*'installment',\s*name:\s*'Trả Góp'/);
  });

  it('isolates installment orders from regular rent sessions and handles discountedPrice "0" safely in AdminScreen', () => {
    assert.match(appSrc, /orderType !== 'installment'/);
    assert.match(adminSrc, /orderType !== 'installment'/);
    assert.match(adminSrc, /orderType === 'installment'/);
    assert.match(adminSrc, /id:\s*'installments',\s*label:\s*'Trả Góp'/);

    // AdminScreen resolveSalePriceDetails rejects discountedPrice <= 0 so "0" falls back to basePrice
    assert.match(
      adminSrc,
      /const hasDiscount = discStr !== '' && Number\.isFinite\(discNum\) && discNum > 0;/
    );
    // Abort Admin save BEFORE image uploads if installment validation fails
    const validatePos = adminSrc.indexOf('validateInstallmentConfig(adminInstallment, activePrice)');
    const uploadPos = adminSrc.indexOf("uploadToImgBB(finalCoverImage, 'accounts')");
    assert.ok(validatePos > -1 && uploadPos > -1 && validatePos < uploadPos);
  });

  it('has html.dark CSS overrides in src/index.css for all semantic tokens used in installment UI', () => {
    const requiredDarkSelectors = [
      'html.dark .bg-\\[\\#F6F7F9\\]',
      'html.dark .bg-white:not(.qr-preserve-light)',
      'html.dark .bg-\\[\\#EEF1F5\\]',
      'html.dark .bg-\\[\\#EFF6FF\\]',
      'html.dark .bg-\\[\\#EFF6FF\\]\\/60',
      'html.dark .border-\\[\\#BFDBFE\\]',
      'html.dark .bg-\\[\\#EAF8F2\\]',
      'html.dark .text-\\[\\#065F46\\]',
      'html.dark .border-\\[\\#A7F3D0\\]',
      'html.dark .bg-\\[\\#FEF6E6\\]',
      'html.dark .text-\\[\\#8A4B00\\]',
      'html.dark .border-\\[\\#FDE68A\\]',
      'html.dark .bg-\\[\\#FEF2F2\\]',
      'html.dark .border-\\[\\#FECACA\\]',
      'html.dark .border-\\[\\#E2E6ED\\]',
      'html.dark .divide-\\[\\#EEF1F5\\]',
      'html.dark .text-\\[\\#0A58CA\\]',
      'html.dark .text-\\[\\#4B5563\\]',
      'html.dark .text-\\[\\#6B7280\\]',
      'html.dark .text-\\[\\#0D8A5E\\]',
      'html.dark .text-\\[\\#C81B3A\\]',
    ];

    for (const sel of requiredDarkSelectors) {
      assert.ok(indexCss.includes(sel), `Missing dark mode override in src/index.css: ${sel}`);
    }
  });

  it('does not use banned DESIGN.md patterns (window.confirm, transition-all, animate-pulse, backdrop-blur-sm) in installment UI', () => {
    const adminInstallmentSection = adminSrc.slice(
      adminSrc.indexOf('TAB TRẢ GÓP'),
      adminSrc.indexOf('TAB CÀY THUÊ')
    );
    const adminConfigSection = adminSrc.slice(
      adminSrc.indexOf('CẤU HÌNH MUA TRẢ GÓP'),
      adminSrc.indexOf('Tài khoản &amp; mật khẩu Game')
    );
    const appDetailInstallment = appSrc.slice(
      appSrc.indexOf('id="installment-panel"'),
      appSrc.indexOf('Nút Mua Đứt Tự Động Dock Vào Cuối Content')
    );
    const appModalInstallment = appSrc.slice(
      appSrc.indexOf('MODAL XÁC NHẬN ĐĂNG KÝ MUA TRẢ GÓP'),
      appSrc.indexOf('Modal Khách Đặt Cày Thuê')
    );

    const blocks = [
      ['AdminScreen Trả Góp tab', adminInstallmentSection],
      ['AdminScreen installment config', adminConfigSection],
      ['App detail installment panel', appDetailInstallment],
      ['App installment order modal', appModalInstallment],
    ];

    for (const [name, block] of blocks) {
      assert.ok(block.length > 100, `Expected non-empty block for ${name}`);
      assert.equal(/\bwindow\.confirm\b/.test(block), false, `${name} must not use window.confirm`);
      assert.equal(/\btransition-all\b/.test(block), false, `${name} must not use transition-all`);
      assert.equal(/\banimate-pulse\b/.test(block), false, `${name} must not use animate-pulse`);
      assert.equal(/\banimate-ping\b/.test(block), false, `${name} must not use animate-ping`);
      assert.equal(/\bbackdrop-blur-sm\b/.test(block), false, `${name} must not use backdrop-blur-sm`);
      assert.equal(/\bfont-mono\b/.test(block), false, `${name} must not use font-mono`);
    }
  });
});
