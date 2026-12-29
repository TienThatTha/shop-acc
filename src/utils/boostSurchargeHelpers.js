import { findGamePreset } from './gamePresets.js';
import { isValidBoostUrgency, parseBoostRequestInfo } from './boostUrgencyHelpers.js';

export const BOOST_SURCHARGE_TITLE = 'Phụ thu (nếu có)';
export const VEHICLE_QUESTION = 'Acc có xe T hay S- không?';
export const PET_QUESTION = 'Acc có pet không?';

export const VEHICLE_T_MODELS = ['T5', 'T6', 'T7', 'T8', 'T9', 'T-Shumir'];
export const VEHICLE_T_OTHER_LABEL = 'Không có những xe trên';
export const VEHICLE_S_MODELS = ['S12', 'S13', 'S14', 'S15', 'S16', 'S17'];

export const RIDE_PET_OPTIONS = [
  'Gấu Trúc',
  'Rắn',
  'Xích Diệm',
  'Ngự Thiên',
  'Thụy Trạch',
  'Khác',
];

export const SECRET_PET_OPTIONS = ['Ngọc Tì', 'Huyền Hỏa', 'Sương Mù'];

function extractGameName(rawGame) {
  if (!rawGame) return '';
  if (typeof rawGame === 'object' && typeof rawGame.name === 'string') {
    return rawGame.name.trim();
  }
  if (typeof rawGame === 'string') {
    const trimmed = rawGame.trim();
    if (!trimmed) return '';
    if (trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed && typeof parsed === 'object' && typeof parsed.name === 'string') {
          return parsed.name.trim();
        }
      } catch {
        // Fallback to raw string
      }
    }
    return trimmed;
  }
  return '';
}

export function requiresBoostSurcharge(service) {
  if (!service || typeof service !== 'object') return false;
  const serviceType = String(service.type || 'rank').trim().toLowerCase();
  if (serviceType !== 'rank') return false;
  const gameName = extractGameName(service.game);
  if (!gameName) return false;
  const preset = findGamePreset(gameName);
  return preset?.name === 'Zingspeed Mobile';
}

export function createInitialBoostSurchargeState() {
  return {
    step: 1,
    vehicles: {
      hasT: false,
      tModels: [],
      tOther: false,
      hasSMinus: false,
      noVehicle: false,
      sModels: [],
    },
    pets: {
      hasRidePet: false,
      ridePets: [],
      ridePetOther: '',
      hasSecretPet: false,
      secretPets: [],
      noPet: false,
    },
  };
}

function normalizeState(state) {
  const base = createInitialBoostSurchargeState();
  if (!state || typeof state !== 'object') return base;
  const v = state.vehicles && typeof state.vehicles === 'object' ? state.vehicles : {};
  const p = state.pets && typeof state.pets === 'object' ? state.pets : {};
  const tModels = Array.isArray(v.tModels)
    ? [...new Set(v.tModels.filter((m) => VEHICLE_T_MODELS.includes(m)))].sort(
      (a, b) => VEHICLE_T_MODELS.indexOf(a) - VEHICLE_T_MODELS.indexOf(b)
    )
    : [];
  const tOther = tModels.length > 0 ? false : Boolean(v.tOther);
  return {
    step: state.step === 2 ? 2 : 1,
    vehicles: {
      hasT: Boolean(v.hasT),
      tModels,
      tOther,
      hasSMinus: Boolean(v.hasSMinus),
      noVehicle: Boolean(v.noVehicle),
      sModels: Array.isArray(v.sModels)
        ? v.sModels.filter((m) => VEHICLE_S_MODELS.includes(m))
        : [],
    },
    pets: {
      hasRidePet: Boolean(p.hasRidePet),
      ridePets: Array.isArray(p.ridePets)
        ? p.ridePets.filter((o) => RIDE_PET_OPTIONS.includes(o))
        : [],
      ridePetOther: typeof p.ridePetOther === 'string' ? p.ridePetOther : '',
      hasSecretPet: Boolean(p.hasSecretPet),
      secretPets: Array.isArray(p.secretPets)
        ? p.secretPets.filter((o) => SECRET_PET_OPTIONS.includes(o))
        : [],
      noPet: Boolean(p.noPet),
    },
  };
}

export function toggleVehicleT(rawState) {
  const state = normalizeState(rawState);
  const nextHasT = !state.vehicles.hasT;
  return {
    ...state,
    step: nextHasT ? 1 : state.step,
    vehicles: {
      ...state.vehicles,
      hasT: nextHasT,
      tModels: nextHasT ? state.vehicles.tModels : [],
      tOther: nextHasT ? state.vehicles.tOther : false,
      noVehicle: nextHasT ? false : state.vehicles.noVehicle,
    },
  };
}

export function toggleVehicleTModel(rawState, model) {
  const state = normalizeState(rawState);
  if (!VEHICLE_T_MODELS.includes(model)) return state;
  const exists = state.vehicles.tModels.includes(model);
  const nextModels = exists
    ? state.vehicles.tModels.filter((m) => m !== model)
    : [...state.vehicles.tModels, model].sort(
      (a, b) => VEHICLE_T_MODELS.indexOf(a) - VEHICLE_T_MODELS.indexOf(b)
    );
  return {
    ...state,
    step: nextModels.length > 0 ? 1 : state.step,
    vehicles: {
      ...state.vehicles,
      hasT: true,
      noVehicle: false,
      tOther: false,
      tModels: nextModels,
    },
  };
}

export function toggleVehicleTOther(rawState) {
  const state = normalizeState(rawState);
  const nextTOther = !state.vehicles.tOther;
  if (nextTOther) {
    return {
      ...state,
      vehicles: {
        ...state.vehicles,
        hasT: true,
        noVehicle: false,
        tModels: [],
        tOther: true,
      },
    };
  }
  return {
    ...state,
    vehicles: {
      ...state.vehicles,
      tOther: false,
    },
  };
}

export function toggleVehicleSMinus(rawState) {
  const state = normalizeState(rawState);
  const nextHasSMinus = !state.vehicles.hasSMinus;
  return {
    ...state,
    vehicles: {
      ...state.vehicles,
      hasSMinus: nextHasSMinus,
      noVehicle: nextHasSMinus ? false : state.vehicles.noVehicle,
      sModels: nextHasSMinus ? state.vehicles.sModels : [],
    },
  };
}

export function toggleVehicleSModel(rawState, model) {
  const state = normalizeState(rawState);
  if (!VEHICLE_S_MODELS.includes(model)) return state;
  const exists = state.vehicles.sModels.includes(model);
  const nextModels = exists
    ? state.vehicles.sModels.filter((m) => m !== model)
    : [...state.vehicles.sModels, model].sort(
      (a, b) => VEHICLE_S_MODELS.indexOf(a) - VEHICLE_S_MODELS.indexOf(b)
    );
  return {
    ...state,
    vehicles: {
      ...state.vehicles,
      hasSMinus: true,
      noVehicle: false,
      sModels: nextModels,
    },
  };
}

export function toggleNoVehicle(rawState) {
  const state = normalizeState(rawState);
  const nextNoVehicle = !state.vehicles.noVehicle;
  if (nextNoVehicle) {
    return {
      ...state,
      step: 2,
      vehicles: {
        hasT: false,
        tModels: [],
        tOther: false,
        hasSMinus: false,
        noVehicle: true,
        sModels: [],
      },
    };
  }
  return {
    ...state,
    step: 1,
    vehicles: {
      ...state.vehicles,
      noVehicle: false,
    },
  };
}

export function proceedToPetStep(rawState) {
  const state = normalizeState(rawState);
  const { hasT, tModels, tOther, hasSMinus, noVehicle, sModels } = state.vehicles;
  const hasQualifyingT = hasT && tModels.length > 0;
  if (hasQualifyingT) return { ...state, step: 1 };
  if (hasT && !tOther) return state;
  if (hasSMinus && sModels.length === 0) return state;
  const canProceed = (hasT && tOther) || (hasSMinus && sModels.length > 0) || noVehicle;
  if (!canProceed) return state;
  return { ...state, step: 2 };
}

export function backToVehicleStep(rawState) {
  const state = normalizeState(rawState);
  return { ...state, step: 1 };
}

export function toggleRidePet(rawState) {
  const state = normalizeState(rawState);
  const nextHasRidePet = !state.pets.hasRidePet;
  return {
    ...state,
    pets: {
      ...state.pets,
      hasRidePet: nextHasRidePet,
      noPet: nextHasRidePet ? false : state.pets.noPet,
      ridePets: nextHasRidePet ? state.pets.ridePets : [],
      ridePetOther: nextHasRidePet ? state.pets.ridePetOther : '',
    },
  };
}

export function toggleRidePetOption(rawState, option) {
  const state = normalizeState(rawState);
  if (!RIDE_PET_OPTIONS.includes(option)) return state;
  const exists = state.pets.ridePets.includes(option);
  const nextOptions = exists
    ? state.pets.ridePets.filter((o) => o !== option)
    : [...state.pets.ridePets, option].sort(
      (a, b) => RIDE_PET_OPTIONS.indexOf(a) - RIDE_PET_OPTIONS.indexOf(b)
    );
  return {
    ...state,
    pets: {
      ...state.pets,
      hasRidePet: true,
      noPet: false,
      ridePets: nextOptions,
      ridePetOther:
        option === 'Khác' && exists ? '' : state.pets.ridePetOther,
    },
  };
}

export function setRidePetOther(rawState, text) {
  const state = normalizeState(rawState);
  return {
    ...state,
    pets: {
      ...state.pets,
      ridePetOther: typeof text === 'string' ? text : '',
    },
  };
}

export function toggleSecretPet(rawState) {
  const state = normalizeState(rawState);
  const nextHasSecretPet = !state.pets.hasSecretPet;
  return {
    ...state,
    pets: {
      ...state.pets,
      hasSecretPet: nextHasSecretPet,
      noPet: nextHasSecretPet ? false : state.pets.noPet,
      secretPets: nextHasSecretPet ? state.pets.secretPets : [],
    },
  };
}

export function toggleSecretPetOption(rawState, option) {
  const state = normalizeState(rawState);
  if (!SECRET_PET_OPTIONS.includes(option)) return state;
  const exists = state.pets.secretPets.includes(option);
  const nextOptions = exists
    ? state.pets.secretPets.filter((o) => o !== option)
    : [...state.pets.secretPets, option].sort(
      (a, b) => SECRET_PET_OPTIONS.indexOf(a) - SECRET_PET_OPTIONS.indexOf(b)
    );
  return {
    ...state,
    pets: {
      ...state.pets,
      hasSecretPet: true,
      noPet: false,
      secretPets: nextOptions,
    },
  };
}

export function toggleNoPet(rawState) {
  const state = normalizeState(rawState);
  const nextNoPet = !state.pets.noPet;
  if (nextNoPet) {
    return {
      ...state,
      pets: {
        hasRidePet: false,
        ridePets: [],
        ridePetOther: '',
        hasSecretPet: false,
        secretPets: [],
        noPet: true,
      },
    };
  }
  return {
    ...state,
    pets: {
      ...state.pets,
      noPet: false,
    },
  };
}

export function formatVehicleSummary(vehicles) {
  const parts = [];
  if (vehicles.hasT) {
    if (Array.isArray(vehicles.tModels) && vehicles.tModels.length > 0) {
      parts.push(`Xe T (${vehicles.tModels.join(', ')})`);
    } else if (vehicles.tOther) {
      parts.push(`Xe T (${VEHICLE_T_OTHER_LABEL})`);
    } else {
      parts.push('Có xe T');
    }
  }
  if (vehicles.hasSMinus) {
    parts.push(
      vehicles.sModels.length > 0
        ? `Xe S- (${vehicles.sModels.join(', ')})`
        : 'Xe S-'
    );
  }
  if (parts.length === 0 && vehicles.noVehicle) {
    return 'Không có xe';
  }
  return parts.join(', ');
}

export function formatPetSummary(pets) {
  const parts = [];
  if (pets.hasRidePet) {
    const rideLabels = pets.ridePets.map((item) => {
      if (item === 'Khác') {
        const cleanOther = pets.ridePetOther.trim();
        return cleanOther ? `Khác: ${cleanOther}` : 'Khác';
      }
      return item;
    });
    parts.push(
      rideLabels.length > 0
        ? `Pet cưỡi (${rideLabels.join(', ')})`
        : 'Pet cưỡi'
    );
  }
  if (pets.hasSecretPet) {
    parts.push(
      pets.secretPets.length > 0
        ? `Pet bí cảnh (${pets.secretPets.join(', ')})`
        : 'Pet bí cảnh'
    );
  }
  if (parts.length === 0 && pets.noPet) {
    return 'Không có pet';
  }
  return parts.join(' + ');
}

export function evaluateBoostSurcharge(rawState) {
  const state = normalizeState(rawState);
  const { vehicles, pets } = state;

  const hasQualifyingT = vehicles.hasT && vehicles.tModels.length > 0;
  const hasOtherT = vehicles.hasT && !hasQualifyingT && vehicles.tOther;

  // Rule 1: Any qualifying Xe T (T5-T9, T-Shumir) => 0% surcharge and skip Ô 2
  if (hasQualifyingT) {
    const vehicleSummary = formatVehicleSummary(vehicles);
    const petSummary = 'Bỏ qua (có xe T)';
    return {
      completed: true,
      valid: true,
      skippedStep2: true,
      percent: 0,
      error: null,
      reason: 'Có xe T (T5–T9, T-Shumir) — miễn phụ thu (0%), bỏ qua bước chọn Pet.',
      vehicleSummary,
      petSummary,
      summary: `${vehicleSummary} · ${petSummary} (0%)`,
    };
  }

  // Validate Câu hỏi 1
  if (!vehicles.hasT && !vehicles.hasSMinus && !vehicles.noVehicle) {
    return {
      completed: false,
      valid: false,
      skippedStep2: false,
      percent: 0,
      error: 'Vui lòng trả lời Câu hỏi 1 về xe của tài khoản.',
      reason: null,
      vehicleSummary: '',
      petSummary: '',
      summary: '',
    };
  }

  if (vehicles.hasT && !hasOtherT) {
    return {
      completed: false,
      valid: false,
      skippedStep2: false,
      percent: 0,
      error: 'Vui lòng chọn ít nhất 1 dòng xe T (T5 – T9, T-Shumir) hoặc chọn "Không có những xe trên".',
      reason: null,
      vehicleSummary: formatVehicleSummary(vehicles),
      petSummary: '',
      summary: '',
    };
  }

  if (vehicles.hasSMinus && vehicles.sModels.length === 0) {
    return {
      completed: false,
      valid: false,
      skippedStep2: false,
      percent: 0,
      error: 'Vui lòng trả lời Câu hỏi 1.2: chọn ít nhất 1 dòng xe S- (S12 – S17).',
      reason: null,
      vehicleSummary: formatVehicleSummary(vehicles),
      petSummary: '',
      summary: '',
    };
  }

  const vehicleSummary = formatVehicleSummary(vehicles);

  // Check if user has actually moved to Câu hỏi 2
  if (state.step !== 2) {
    return {
      completed: false,
      valid: false,
      skippedStep2: false,
      percent: 0,
      error: 'Vui lòng bấm "Tiếp tục" để chuyển sang Câu hỏi 2.',
      reason: null,
      vehicleSummary,
      petSummary: '',
      summary: '',
    };
  }

  // Validate Câu hỏi 2
  if (!pets.hasRidePet && !pets.hasSecretPet && !pets.noPet) {
    return {
      completed: false,
      valid: false,
      skippedStep2: false,
      percent: 0,
      error: 'Vui lòng trả lời Câu hỏi 2 về pet của tài khoản.',
      reason: null,
      vehicleSummary,
      petSummary: '',
      summary: '',
    };
  }

  if (pets.hasRidePet && pets.ridePets.length === 0) {
    return {
      completed: false,
      valid: false,
      skippedStep2: false,
      percent: 0,
      error: 'Vui lòng trả lời Câu hỏi 2.1: chọn ít nhất 1 pet cưỡi.',
      reason: null,
      vehicleSummary,
      petSummary: '',
      summary: '',
    };
  }

  if (
    pets.hasRidePet &&
    pets.ridePets.includes('Khác') &&
    !pets.ridePetOther.trim()
  ) {
    return {
      completed: false,
      valid: false,
      skippedStep2: false,
      percent: 0,
      error: 'Vui lòng ghi rõ tên pet cưỡi khác.',
      reason: null,
      vehicleSummary,
      petSummary: '',
      summary: '',
    };
  }

  if (pets.hasSecretPet && pets.secretPets.length === 0) {
    return {
      completed: false,
      valid: false,
      skippedStep2: false,
      percent: 0,
      error: 'Vui lòng trả lời Câu hỏi 2.2: chọn ít nhất 1 pet bí cảnh.',
      reason: null,
      vehicleSummary,
      petSummary: '',
      summary: '',
    };
  }

  const petSummary = formatPetSummary(pets);

  // Rule: Any ride pet => 0% surcharge (even with noVehicle or combined with secret pets)
  if (pets.hasRidePet) {
    return {
      completed: true,
      valid: true,
      skippedStep2: false,
      percent: 0,
      error: null,
      reason: 'Có pet cưỡi — miễn phụ thu (0%).',
      vehicleSummary,
      petSummary,
      summary: `${vehicleSummary} · ${petSummary} (0%)`,
    };
  }

  // Rule: No pet => +30% surcharge
  if (pets.noPet) {
    return {
      completed: true,
      valid: true,
      skippedStep2: false,
      percent: 30,
      error: null,
      reason: 'Không có pet nào — phụ thu +30%.',
      vehicleSummary,
      petSummary,
      summary: `${vehicleSummary} · ${petSummary} (+30%)`,
    };
  }

  // Rule: Secret pets only
  const secretCount = pets.secretPets.length;
  const hasSMinusWithModel = vehicles.hasSMinus && vehicles.sModels.length > 0;
  const hasSMinusEquivalent = hasSMinusWithModel || hasOtherT;
  let percent = 30;
  let reason = '';

  if (hasSMinusEquivalent) {
    const vehicleDesc = hasSMinusWithModel && hasOtherT
      ? 'Có xe T (khác) & S-'
      : hasSMinusWithModel
        ? 'Có xe S-'
        : 'Có xe T (khác)';
    if (secretCount >= 2) {
      percent = 15;
      reason = `${vehicleDesc} và ${secretCount} pet bí cảnh — phụ thu +15%.`;
    } else {
      percent = 20;
      reason = `${vehicleDesc} nhưng chỉ có ${secretCount} pet bí cảnh — phụ thu +20%.`;
    }
  } else {
    if (secretCount >= 2) {
      percent = 20;
      reason = `Không có xe nhưng có ${secretCount} pet bí cảnh — phụ thu +20%.`;
    } else {
      percent = 30;
      reason = `Không có xe và chỉ có ${secretCount} pet bí cảnh — phụ thu +30%.`;
    }
  }

  return {
    completed: true,
    valid: true,
    skippedStep2: false,
    percent,
    error: null,
    reason,
    vehicleSummary,
    petSummary,
    summary: `${vehicleSummary} · ${petSummary} (+${percent}%)`,
  };
}

export function applyBoostSurcharge(basePrice, percent) {
  const safeBase = Math.max(0, Number(basePrice) || 0);
  const safePct = Math.max(0, Number(percent) || 0);
  const surchargeAmount =
    safeBase > 0 && safePct > 0 ? Math.round(safeBase * (safePct / 100)) : 0;
  return {
    basePrice: safeBase,
    surchargePercent: safePct,
    surchargeAmount,
    finalPrice: safeBase + surchargeAmount,
  };
}

export function buildBoostSurchargePayload(rawState, basePrice) {
  const state = normalizeState(rawState);
  const evalRes = evaluateBoostSurcharge(state);
  if (!evalRes.valid) return {};
  const pricing = applyBoostSurcharge(basePrice, evalRes.percent);
  return {
    surcharge: {
      percent: pricing.surchargePercent,
      amount: pricing.surchargeAmount,
      basePrice: pricing.basePrice,
      vehicleSummary: evalRes.vehicleSummary,
      petSummary: evalRes.petSummary,
      summary: evalRes.summary,
      reason: evalRes.reason,
      vehicles: state.vehicles,
      pets: evalRes.skippedStep2 ? null : state.pets,
    },
    surchargePercent: pricing.surchargePercent,
    surchargeAmount: pricing.surchargeAmount,
    surchargeSummary: evalRes.summary,
  };
}

export function resolveBoostSurcharge(infoOrRaw) {
  const info = parseBoostRequestInfo(infoOrRaw);
  const raw = info.surcharge && typeof info.surcharge === 'object' ? info.surcharge : null;
  const summary =
    (typeof raw?.summary === 'string' && raw.summary.trim()) ||
    (typeof info.surchargeSummary === 'string' && info.surchargeSummary.trim()) ||
    '';

  if (!raw && !summary) return null;

  const percent = Math.max(
    0,
    Number(raw?.percent ?? info.surchargePercent ?? 0) || 0
  );
  const amount = Math.max(
    0,
    Number(raw?.amount ?? info.surchargeAmount ?? 0) || 0
  );
  const basePrice = Math.max(0, Number(raw?.basePrice ?? 0) || 0);
  const vehicleSummary =
    typeof raw?.vehicleSummary === 'string' ? raw.vehicleSummary : '';
  const petSummary = typeof raw?.petSummary === 'string' ? raw.petSummary : '';

  return {
    percent,
    amount,
    basePrice,
    vehicleSummary,
    petSummary,
    summary,
  };
}

export function isBoostOrderFormComplete({
  activePrice = 0,
  pointsError = '',
  needsSurcharge = false,
  surchargeValid = true,
  requireLogin = true,
  username = '',
  password = '',
  eventCode = '',
  urgency = '',
} = {}) {
  if (pointsError) return false;
  if (!(Number(activePrice) > 0)) return false;
  if (needsSurcharge && !surchargeValid) return false;
  if (!isValidBoostUrgency(urgency)) return false;
  if (requireLogin) {
    if (typeof username !== 'string' || !username.trim()) return false;
    if (typeof password !== 'string' || !password.trim()) return false;
  } else if (typeof eventCode !== 'string' || !eventCode.trim()) {
    return false;
  }
  return true;
}
