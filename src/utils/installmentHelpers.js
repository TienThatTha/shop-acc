export function toFiniteNumber(val) {
  if (
    val === null ||
    val === undefined ||
    typeof val === 'boolean' ||
    (typeof val === 'string' && val.trim() === '')
  ) {
    return NaN;
  }
  const n = Number(val);
  return Number.isFinite(n) ? n : NaN;
}

export function toFiniteInteger(val) {
  const n = toFiniteNumber(val);
  return Number.isInteger(n) ? n : NaN;
}

export function normalizeInstallmentConfig(raw) {
  if (!raw || typeof raw !== 'object' || !raw.enabled) {
    return null;
  }
  return {
    enabled: true,
    downPaymentType: raw.downPaymentType === 'percent' ? 'percent' : 'vnd',
    downPaymentValue: toFiniteNumber(raw.downPaymentValue),
    maxMonths: toFiniteInteger(raw.maxMonths),
    monthlyInterestRate: toFiniteNumber(raw.monthlyInterestRate),
  };
}

export function getInstallmentConfig(acc) {
  if (!acc || typeof acc !== 'object') return null;

  let raw = acc.installmentConfig ?? acc.installment ?? null;
  if (raw === null && typeof acc.game === 'string') {
    const trimmed = acc.game.trim();
    if (trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed && typeof parsed === 'object') {
          raw = parsed.installment ?? null;
        }
      } catch {
        raw = null;
      }
    }
  } else if (raw === null && acc.game && typeof acc.game === 'object') {
    raw = acc.game.installment ?? null;
  }

  return normalizeInstallmentConfig(raw);
}

export function resolveDownPaymentAmount(price, downPaymentType, downPaymentValue) {
  const p = toFiniteNumber(price);
  const v = toFiniteNumber(downPaymentValue);
  if (downPaymentType === 'percent') {
    return Number.isFinite(p) && Number.isFinite(v) ? Math.round((p * v) / 100) : NaN;
  }
  if (downPaymentType === 'vnd') {
    return Number.isFinite(v) ? Math.round(v) : NaN;
  }
  return NaN;
}

export function validateInstallmentConfig(config, accountPrice) {
  if (!config || typeof config !== 'object' || !config.enabled) {
    return { valid: true, error: null, resolvedDownPayment: 0 };
  }

  const price = toFiniteNumber(accountPrice);
  const downPaymentType = config.downPaymentType;
  const downPaymentValue = toFiniteNumber(config.downPaymentValue);
  const maxMonths = toFiniteInteger(config.maxMonths);
  const monthlyInterestRate = toFiniteNumber(config.monthlyInterestRate);

  const rawResolved = resolveDownPaymentAmount(price, downPaymentType, downPaymentValue);
  const resolvedDownPayment = Number.isFinite(rawResolved) ? rawResolved : 0;

  if (!Number.isFinite(price) || price <= 0) {
    return {
      valid: false,
      error: 'Giá bán nick phải lớn hơn 0đ để cấu hình trả góp.',
      resolvedDownPayment,
    };
  }

  if (downPaymentType !== 'vnd' && downPaymentType !== 'percent') {
    return {
      valid: false,
      error: 'Đơn vị trả trước không hợp lệ.',
      resolvedDownPayment: 0,
    };
  }

  if (!Number.isFinite(downPaymentValue) || downPaymentValue < 0) {
    return {
      valid: false,
      error: 'Mức trả trước không được âm hoặc bỏ trống.',
      resolvedDownPayment: 0,
    };
  }

  if (downPaymentType === 'percent' && downPaymentValue >= 100) {
    return {
      valid: false,
      error: 'Tỷ lệ trả trước (%) phải nhỏ hơn 100%.',
      resolvedDownPayment,
    };
  }

  if (!Number.isFinite(rawResolved) || rawResolved >= price) {
    return {
      valid: false,
      error: 'Số tiền trả trước phải nhỏ hơn giá bán nick.',
      resolvedDownPayment,
    };
  }

  if (!Number.isInteger(maxMonths) || maxMonths < 1 || maxMonths > 60) {
    return {
      valid: false,
      error: 'Số tháng góp tối đa phải là số nguyên từ 1 đến 60 tháng.',
      resolvedDownPayment,
    };
  }

  if (!Number.isFinite(monthlyInterestRate) || monthlyInterestRate < 0 || monthlyInterestRate > 100) {
    return {
      valid: false,
      error: 'Lãi suất hàng tháng phải từ 0% đến 100%.',
      resolvedDownPayment,
    };
  }

  return {
    valid: true,
    error: null,
    resolvedDownPayment,
  };
}

export function isInstallmentAvailable(acc) {
  if (!acc || typeof acc !== 'object') return false;
  if (acc.is_sold === true) return false;
  if (acc.stock !== undefined && acc.stock !== null && Number(acc.stock) <= 0) return false;

  const cfg = getInstallmentConfig(acc);
  return Boolean(cfg?.enabled && validateInstallmentConfig(cfg, toFiniteNumber(acc.price)).valid);
}

export function clampInstallmentMonths(months, maxMonths) {
  const max = Math.max(1, Math.trunc(Number(maxMonths)) || 1);
  const m = Math.trunc(Number(months));
  if (!Number.isFinite(m) || m < 1) return 1;
  if (m > max) return max;
  return m;
}

export function clampInstallmentDownPayment(customDownPayment, minDownPayment, price) {
  const minD = Math.max(0, Math.round(toFiniteNumber(minDownPayment) || 0));
  const maxD = Math.max(minD, Math.floor(toFiniteNumber(price) || 0) - 1);
  if (customDownPayment === null || customDownPayment === undefined || customDownPayment === '') {
    return minD;
  }
  const n = Math.round(toFiniteNumber(customDownPayment));
  if (!Number.isFinite(n)) return minD;
  return Math.max(minD, Math.min(maxD, n));
}

export function calculateInstallmentPlan(acc, selectedMonths, customDownPayment = null) {
  const cfg = getInstallmentConfig(acc);
  if (!cfg || !cfg.enabled) {
    return { valid: false, error: 'Tài khoản không hỗ trợ mua trả góp.' };
  }

  const P = toFiniteNumber(acc?.price);
  const validation = validateInstallmentConfig(cfg, P);
  if (!validation.valid) {
    return { valid: false, error: validation.error };
  }

  const M = clampInstallmentMonths(selectedMonths ?? cfg.maxMonths, cfg.maxMonths);
  const minDownPayment = validation.resolvedDownPayment;
  const D = (customDownPayment === null || customDownPayment === undefined || customDownPayment === '')
    ? minDownPayment
    : clampInstallmentDownPayment(customDownPayment, minDownPayment, P);
  const isCustomDownPayment = D > minDownPayment;
  const downPaymentPercent = P > 0 ? Math.round((D / P) * 1000) / 10 : 0;
  const remainingPrincipal = Math.max(0, P - D);
  const monthlyPrincipal = remainingPrincipal / M;
  const monthlyInterest = (remainingPrincipal * cfg.monthlyInterestRate) / 100;
  const monthlyPaymentRaw = monthlyPrincipal + monthlyInterest;
  const monthlyPayment = Math.round(monthlyPaymentRaw);
  const totalInterest = Math.round(monthlyInterest * M);
  const totalInstallmentAmount = Math.round(monthlyPaymentRaw * M);
  const totalPayable = D + totalInstallmentAmount;

  return {
    valid: true,
    price: P,
    minDownPayment,
    downPayment: D,
    isCustomDownPayment,
    downPaymentPercent,
    downPaymentType: cfg.downPaymentType,
    downPaymentValue: cfg.downPaymentValue,
    remainingPrincipal,
    months: M,
    maxMonths: cfg.maxMonths,
    monthlyInterestRate: cfg.monthlyInterestRate,
    monthlyPrincipal,
    monthlyInterest,
    monthlyPaymentRaw,
    monthlyPayment,
    totalInterest,
    totalInstallmentAmount,
    totalPayable,
  };
}

export function buildInstallmentSchedule(plan, startDate = new Date()) {
  if (!plan?.valid) return [];
  const M = Math.max(1, Math.trunc(Number(plan.months) || 1));
  const baseDate = startDate instanceof Date && !Number.isNaN(startDate.getTime())
    ? startDate
    : new Date();
  const rows = [];
  let sumPrincipal = 0;
  let sumInterest = 0;

  for (let period = 1; period <= M; period += 1) {
    const targetYear = baseDate.getFullYear();
    const targetMonthIndex = baseDate.getMonth() + period;
    const lastDayOfTargetMonth = new Date(targetYear, targetMonthIndex + 1, 0).getDate();
    const dueDay = Math.min(baseDate.getDate(), lastDayOfTargetMonth);
    const dueDate = new Date(targetYear, targetMonthIndex, dueDay);
    const dd = String(dueDate.getDate()).padStart(2, '0');
    const mm = String(dueDate.getMonth() + 1).padStart(2, '0');
    const yyyy = dueDate.getFullYear();
    const dueDateLabel = `${dd}/${mm}/${yyyy}`;

    const isLast = period === M;
    const principal = isLast
      ? Math.max(0, plan.remainingPrincipal - sumPrincipal)
      : Math.round(plan.monthlyPrincipal);
    const interest = isLast
      ? Math.max(0, plan.totalInterest - sumInterest)
      : Math.round(plan.monthlyInterest);

    sumPrincipal += principal;
    sumInterest += interest;
    const remainingBalance = isLast ? 0 : Math.max(0, plan.remainingPrincipal - sumPrincipal);

    rows.push({
      period,
      dueDateLabel,
      principal,
      interest,
      total: principal + interest,
      remainingBalance,
    });
  }

  return rows;
}

export function formatVnd(amount) {
  return new Intl.NumberFormat('vi-VN').format(Math.round(Number(amount) || 0)) + 'đ';
}
