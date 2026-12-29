import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  VEHICLE_T_MODELS,
  VEHICLE_T_OTHER_LABEL,
  VEHICLE_S_MODELS,
  RIDE_PET_OPTIONS,
  SECRET_PET_OPTIONS,
  requiresBoostSurcharge,
  createInitialBoostSurchargeState,
  toggleVehicleT,
  toggleVehicleTModel,
  toggleVehicleTOther,
  toggleVehicleSMinus,
  toggleVehicleSModel,
  toggleNoVehicle,
  proceedToPetStep,
  backToVehicleStep,
  toggleRidePet,
  toggleRidePetOption,
  setRidePetOther,
  toggleSecretPet,
  toggleSecretPetOption,
  toggleNoPet,
  evaluateBoostSurcharge,
  applyBoostSurcharge,
  buildBoostSurchargePayload,
  resolveBoostSurcharge,
  isBoostOrderFormComplete,
} from '../src/utils/boostSurchargeHelpers.js';

describe('1. Constants & scope detection', () => {
  it('defines exact models and pet options', () => {
    assert.deepEqual(VEHICLE_T_MODELS, ['T5', 'T6', 'T7', 'T8', 'T9', 'T-Shumir']);
    assert.equal(VEHICLE_T_OTHER_LABEL, 'Không có những xe trên');
    assert.deepEqual(VEHICLE_S_MODELS, ['S12', 'S13', 'S14', 'S15', 'S16', 'S17']);
    assert.deepEqual(RIDE_PET_OPTIONS, [
      'Gấu Trúc',
      'Rắn',
      'Xích Diệm',
      'Ngự Thiên',
      'Thụy Trạch',
      'Khác',
    ]);
    assert.deepEqual(SECRET_PET_OPTIONS, ['Ngọc Tì', 'Huyền Hỏa', 'Sương Mù']);
  });

  it('applies ONLY to Zingspeed Mobile rank services', () => {
    assert.equal(requiresBoostSurcharge({ type: 'rank', game: 'Zingspeed Mobile' }), true);
    assert.equal(requiresBoostSurcharge({ type: 'rank', game: '{"name":"zsm"}' }), true);
    assert.equal(requiresBoostSurcharge({ game: 'ZingSpeed' }), true);
    assert.equal(requiresBoostSurcharge({ type: 'event', game: 'Zingspeed Mobile' }), false);
    assert.equal(requiresBoostSurcharge({ type: 'cup', game: 'Zingspeed Mobile' }), false);
    assert.equal(requiresBoostSurcharge({ type: 'rank', game: 'Liên Quân Mobile' }), false);
    assert.equal(requiresBoostSurcharge({ type: 'rank', game: '' }), false);
    assert.equal(requiresBoostSurcharge(null), false);
  });
});

describe('2. Ô 1 — Vehicle logic & step transitions', () => {
  it('starts incomplete at step 1', () => {
    const s = createInitialBoostSurchargeState();
    assert.equal(s.step, 1);
    const res = evaluateBoostSurcharge(s);
    assert.equal(res.completed, false);
    assert.equal(res.valid, false);
  });

  it('requires selecting at least 1 T model or ô 7 when Có xe T is checked', () => {
    let s = createInitialBoostSurchargeState();
    s = toggleVehicleT(s);
    assert.equal(s.step, 1);
    assert.equal(s.vehicles.hasT, true);
    assert.equal(evaluateBoostSurcharge(s).valid, false);
    assert.equal(proceedToPetStep(s).step, 1);

    s = toggleVehicleTModel(s, 'T-Shumir');
    s = toggleVehicleTModel(s, 'T5');
    assert.deepEqual(s.vehicles.tModels, ['T5', 'T-Shumir']);
    assert.equal(s.step, 1);
    const res = evaluateBoostSurcharge(s);
    assert.equal(res.completed, true);
    assert.equal(res.valid, true);
    assert.equal(res.skippedStep2, true);
    assert.equal(res.percent, 0);
    assert.match(res.vehicleSummary, /T5, T-Shumir/);

    // Unchecking all T models returns to invalid state
    s = toggleVehicleTModel(s, 'T5');
    s = toggleVehicleTModel(s, 'T-Shumir');
    assert.deepEqual(s.vehicles.tModels, []);
    assert.equal(evaluateBoostSurcharge(s).valid, false);
  });

  it('immediately skips Ô 2 with 0% when a qualifying xe T (T5–T9, T-Shumir) is selected (even with xe S-)', () => {
    let s = createInitialBoostSurchargeState();
    s = toggleVehicleSMinus(s);
    s = toggleVehicleSModel(s, 'S15');
    s = toggleVehicleTModel(s, 'T7');
    assert.equal(s.step, 1);
    const res = evaluateBoostSurcharge(s);
    assert.equal(res.completed, true);
    assert.equal(res.valid, true);
    assert.equal(res.skippedStep2, true);
    assert.equal(res.percent, 0);
    assert.match(res.vehicleSummary, /T7/);
    assert.match(res.vehicleSummary, /S15/);
  });

  it('overrides stale Ô 2 pet selections when user goes back and picks a qualifying xe T', () => {
    let s = createInitialBoostSurchargeState();
    s = toggleNoVehicle(s);
    assert.equal(s.step, 2);
    s = toggleNoPet(s);
    assert.equal(evaluateBoostSurcharge(s).percent, 30);

    s = backToVehicleStep(s);
    s = toggleVehicleTModel(s, 'T8');
    assert.equal(s.step, 1);
    assert.equal(s.vehicles.noVehicle, false);
    const res = evaluateBoostSurcharge(s);
    assert.equal(res.valid, true);
    assert.equal(res.skippedStep2, true);
    assert.equal(res.percent, 0);
  });

  it('treats ô 7 (Không có những xe trên) mutually exclusive with T models and like xe S-', () => {
    let s = createInitialBoostSurchargeState();
    s = toggleVehicleTModel(s, 'T6');
    s = toggleVehicleTOther(s);
    assert.equal(s.vehicles.hasT, true);
    assert.equal(s.vehicles.tOther, true);
    assert.deepEqual(s.vehicles.tModels, []);
    assert.equal(s.step, 1);
    assert.equal(evaluateBoostSurcharge(s).valid, false);

    s = proceedToPetStep(s);
    assert.equal(s.step, 2);
    assert.equal(evaluateBoostSurcharge(s).valid, false);

    // 1 secret pet => +20% (same as S-)
    s = toggleSecretPetOption(s, 'Ngọc Tì');
    assert.equal(evaluateBoostSurcharge(s).percent, 20);

    // 2 secret pets => +15% (same as S-)
    s = toggleSecretPetOption(s, 'Huyền Hỏa');
    assert.equal(evaluateBoostSurcharge(s).percent, 15);

    // No pet => +30% (same as S-)
    s = toggleNoPet(s);
    assert.equal(evaluateBoostSurcharge(s).percent, 30);

    // Ride pet => 0% (same as S-)
    s = toggleRidePetOption(s, 'Gấu Trúc');
    assert.equal(evaluateBoostSurcharge(s).percent, 0);

    // Selecting a qualifying T model after ô 7 clears tOther and skips back to step 1 at 0%
    s = backToVehicleStep(s);
    s = toggleVehicleTModel(s, 'T9');
    assert.equal(s.vehicles.tOther, false);
    assert.deepEqual(s.vehicles.tModels, ['T9']);
    assert.equal(s.step, 1);
    const res = evaluateBoostSurcharge(s);
    assert.equal(res.valid, true);
    assert.equal(res.skippedStep2, true);
    assert.equal(res.percent, 0);
  });

  it('clears T selections when toggling Có xe T off or selecting Không có xe nào cả', () => {
    let s = toggleVehicleTModel(createInitialBoostSurchargeState(), 'T5');
    s = toggleVehicleT(s);
    assert.equal(s.vehicles.hasT, false);
    assert.deepEqual(s.vehicles.tModels, []);
    assert.equal(s.vehicles.tOther, false);

    s = toggleVehicleTOther(s);
    s = toggleNoVehicle(s);
    assert.equal(s.step, 2);
    assert.equal(s.vehicles.hasT, false);
    assert.equal(s.vehicles.tOther, false);
    assert.deepEqual(s.vehicles.tModels, []);
    assert.equal(s.vehicles.noVehicle, true);
  });

  it('requires >= 1 S- model before advancing to Ô 2', () => {
    let s = createInitialBoostSurchargeState();
    s = toggleVehicleSMinus(s);
    const blocked = proceedToPetStep(s);
    assert.equal(blocked.step, 1);
    assert.equal(evaluateBoostSurcharge(s).valid, false);

    s = toggleVehicleSModel(s, 'S12');
    s = toggleVehicleSModel(s, 'S17');
    assert.equal(s.step, 1);
    assert.equal(evaluateBoostSurcharge(s).valid, false);

    s = proceedToPetStep(s);
    assert.equal(s.step, 2);
    assert.equal(evaluateBoostSurcharge(s).valid, false);
  });

  it('advances straight to Ô 2 when Không có xe nào cả is selected', () => {
    let s = createInitialBoostSurchargeState();
    s = toggleVehicleSMinus(s);
    s = toggleVehicleSModel(s, 'S14');
    s = toggleNoVehicle(s);
    assert.equal(s.step, 2);
    assert.equal(s.vehicles.noVehicle, true);
    assert.equal(s.vehicles.hasSMinus, false);
    assert.deepEqual(s.vehicles.sModels, []);
  });
});

describe('3. Ô 2 — Pet surcharge rules matrix', () => {
  it('S- + 2 secret pets => +15%; S- + 1 secret pet => +20%', () => {
    let s = createInitialBoostSurchargeState();
    s = toggleVehicleSModel(s, 'S13');
    s = proceedToPetStep(s);

    s = toggleSecretPetOption(s, 'Ngọc Tì');
    let res = evaluateBoostSurcharge(s);
    assert.equal(res.valid, true);
    assert.equal(res.percent, 20);

    s = toggleSecretPetOption(s, 'Huyền Hỏa');
    res = evaluateBoostSurcharge(s);
    assert.equal(res.valid, true);
    assert.equal(res.percent, 15);
  });

  it('No vehicle + 2 secret pets => +20%; No vehicle + 1 secret pet => +30%', () => {
    let s = createInitialBoostSurchargeState();
    s = toggleNoVehicle(s);

    s = toggleSecretPetOption(s, 'Sương Mù');
    let res = evaluateBoostSurcharge(s);
    assert.equal(res.valid, true);
    assert.equal(res.percent, 30);

    s = toggleSecretPetOption(s, 'Ngọc Tì');
    res = evaluateBoostSurcharge(s);
    assert.equal(res.valid, true);
    assert.equal(res.percent, 20);
  });

  it('No pet => +30% regardless of whether Ô 1 was S- or No vehicle', () => {
    let s1 = proceedToPetStep(toggleVehicleSModel(createInitialBoostSurchargeState(), 'S16'));
    s1 = toggleNoPet(s1);
    assert.equal(evaluateBoostSurcharge(s1).percent, 30);

    let s2 = toggleNoVehicle(createInitialBoostSurchargeState());
    s2 = toggleNoPet(s2);
    assert.equal(evaluateBoostSurcharge(s2).percent, 30);
  });

  it('Ride pet => 0% surcharge even with No vehicle or combined with secret pets', () => {
    let s = toggleNoVehicle(createInitialBoostSurchargeState());
    s = toggleSecretPetOption(s, 'Huyền Hỏa');
    assert.equal(evaluateBoostSurcharge(s).percent, 30);

    s = toggleRidePetOption(s, 'Gấu Trúc');
    const res = evaluateBoostSurcharge(s);
    assert.equal(res.valid, true);
    assert.equal(res.percent, 0);
  });

  it('requires text when ride pet Khác is checked and clears when unchecked', () => {
    let s = toggleNoVehicle(createInitialBoostSurchargeState());
    s = toggleRidePetOption(s, 'Khác');
    assert.equal(evaluateBoostSurcharge(s).valid, false);

    s = setRidePetOther(s, '   ');
    assert.equal(evaluateBoostSurcharge(s).valid, false);

    s = setRidePetOther(s, 'Tiểu Bạch');
    const res = evaluateBoostSurcharge(s);
    assert.equal(res.valid, true);
    assert.equal(res.percent, 0);
    assert.match(res.petSummary, /Khác: Tiểu Bạch/);

    s = toggleRidePetOption(s, 'Khác');
    assert.equal(s.pets.ridePetOther, '');
  });

  it('rejects empty expanded pet categories and clears them when toggled off', () => {
    let s = toggleNoVehicle(createInitialBoostSurchargeState());
    s = toggleRidePet(s);
    assert.equal(evaluateBoostSurcharge(s).valid, false);
    s = toggleRidePet(s);

    s = toggleSecretPet(s);
    assert.equal(evaluateBoostSurcharge(s).valid, false);
  });
});

describe('4. Pricing math, payload builder & order parser', () => {
  it('computes rounded surcharge amounts accurately', () => {
    assert.deepEqual(applyBoostSurcharge(100000, 15), {
      basePrice: 100000,
      surchargePercent: 15,
      surchargeAmount: 15000,
      finalPrice: 115000,
    });
    assert.deepEqual(applyBoostSurcharge(33333, 20), {
      basePrice: 33333,
      surchargePercent: 20,
      surchargeAmount: 6667,
      finalPrice: 40000,
    });
    assert.deepEqual(applyBoostSurcharge(100000, 0), {
      basePrice: 100000,
      surchargePercent: 0,
      surchargeAmount: 0,
      finalPrice: 100000,
    });
  });

  it('builds and resolves surcharge payload safely and returns null for legacy orders', () => {
    let s = toggleVehicleSModel(createInitialBoostSurchargeState(), 'S15');
    s = proceedToPetStep(s);
    s = toggleSecretPetOption(s, 'Ngọc Tì');
    s = toggleSecretPetOption(s, 'Sương Mù');

    const payload = buildBoostSurchargePayload(s, 200000);
    assert.equal(payload.surchargePercent, 15);
    assert.equal(payload.surchargeAmount, 30000);
    assert.equal(payload.surcharge.basePrice, 200000);

    const resolvedFromJson = resolveBoostSurcharge(JSON.stringify(payload));
    assert.equal(resolvedFromJson?.percent, 15);
    assert.equal(resolvedFromJson?.amount, 30000);
    assert.match(resolvedFromJson?.summary || '', /S15/);

    assert.equal(resolveBoostSurcharge({ loginMethod: 'Garena', username: 'legacy' }), null);
    assert.deepEqual(buildBoostSurchargePayload(createInitialBoostSurchargeState(), 100000), {});
  });

  it('builds and resolves surcharge payload for qualifying T models and ô 7 (tOther)', () => {
    let st = toggleVehicleTModel(createInitialBoostSurchargeState(), 'T5');
    st = toggleVehicleTModel(st, 'T-Shumir');
    const payloadT = buildBoostSurchargePayload(st, 200000);
    assert.equal(payloadT.surchargePercent, 0);
    assert.equal(payloadT.surchargeAmount, 0);
    assert.deepEqual(payloadT.surcharge.vehicles.tModels, ['T5', 'T-Shumir']);
    assert.equal(payloadT.surcharge.pets, null);
    const resolvedT = resolveBoostSurcharge(JSON.stringify(payloadT));
    assert.equal(resolvedT?.percent, 0);
    assert.match(resolvedT?.summary || '', /T5, T-Shumir/);

    let so = proceedToPetStep(toggleVehicleTOther(createInitialBoostSurchargeState()));
    so = toggleSecretPetOption(so, 'Ngọc Tì');
    const payloadOther = buildBoostSurchargePayload(so, 200000);
    assert.equal(payloadOther.surchargePercent, 20);
    assert.equal(payloadOther.surchargeAmount, 40000);
    assert.equal(payloadOther.surcharge.vehicles.tOther, true);
    const resolvedOther = resolveBoostSurcharge(JSON.stringify(payloadOther));
    assert.equal(resolvedOther?.percent, 20);
    assert.equal(resolvedOther?.amount, 40000);
    assert.match(resolvedOther?.summary || '', /Không có những xe trên/);
  });
});

describe('5. Boost modal payment readiness (isBoostOrderFormComplete)', () => {
  const validBase = {
    activePrice: 40000,
    pointsError: '',
    needsSurcharge: true,
    surchargeValid: true,
    requireLogin: true,
    username: 'player01',
    password: 'secret',
    eventCode: '',
    urgency: 'urgent',
  };

  it('returns false when activePrice <= 0 or pointsError is non-empty', () => {
    assert.equal(isBoostOrderFormComplete({ ...validBase, activePrice: 0 }), false);
    assert.equal(isBoostOrderFormComplete({ ...validBase, activePrice: -1000 }), false);
    assert.equal(isBoostOrderFormComplete({ ...validBase, pointsError: 'Rank không hợp lệ' }), false);
  });

  it('returns false when needsSurcharge is true and surchargeValid is false', () => {
    assert.equal(isBoostOrderFormComplete({ ...validBase, surchargeValid: false }), false);
  });

  it('returns false when urgency is empty or invalid', () => {
    assert.equal(isBoostOrderFormComplete({ ...validBase, urgency: '' }), false);
    assert.equal(isBoostOrderFormComplete({ ...validBase, urgency: 'fast' }), false);
  });

  it('returns false when requireLogin is true and username/password are blank or whitespace', () => {
    assert.equal(isBoostOrderFormComplete({ ...validBase, username: '' }), false);
    assert.equal(isBoostOrderFormComplete({ ...validBase, username: '   ' }), false);
    assert.equal(isBoostOrderFormComplete({ ...validBase, password: '' }), false);
    assert.equal(isBoostOrderFormComplete({ ...validBase, password: '   ' }), false);
  });

  it('returns false when requireLogin is false and eventCode is blank or whitespace', () => {
    assert.equal(
      isBoostOrderFormComplete({ ...validBase, requireLogin: false, username: '', password: '', eventCode: '' }),
      false
    );
    assert.equal(
      isBoostOrderFormComplete({ ...validBase, requireLogin: false, username: '', password: '', eventCode: '   ' }),
      false
    );
  });

  it('returns true when all required fields are valid for all service types', () => {
    assert.equal(isBoostOrderFormComplete(validBase), true);
    assert.equal(
      isBoostOrderFormComplete({ ...validBase, needsSurcharge: false, surchargeValid: false, urgency: 'chill' }),
      true
    );
    assert.equal(
      isBoostOrderFormComplete({
        ...validBase,
        needsSurcharge: false,
        requireLogin: false,
        username: '',
        password: '',
        eventCode: 'EVT-12345',
        urgency: 'chill',
      }),
      true
    );
  });
});
