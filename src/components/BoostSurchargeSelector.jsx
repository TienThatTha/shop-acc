import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
} from 'lucide-react';
import {
  BOOST_SURCHARGE_TITLE,
  VEHICLE_QUESTION,
  PET_QUESTION,
  VEHICLE_T_MODELS,
  VEHICLE_T_OTHER_LABEL,
  VEHICLE_S_MODELS,
  RIDE_PET_OPTIONS,
  SECRET_PET_OPTIONS,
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
} from '../utils/boostSurchargeHelpers';

function CheckboxBox({ checked }) {
  return (
    <span
      aria-hidden="true"
      className={`w-4 h-4 rounded-[5px] border-2 flex items-center justify-center shrink-0 transition-colors duration-150 ${checked
        ? 'bg-[#0A58CA] border-[#0A58CA] text-white'
        : 'bg-white border-[#CBD5E1]'
        }`}
    >
      {checked && <Check size={11} strokeWidth={3} />}
    </span>
  );
}

export default function BoostSurchargeSelector({
  value,
  onChange,
  disabled = false,
  error = '',
  idPrefix = 'boost-surcharge',
}) {
  const [stepError, setStepError] = useState('');
  const state = value || createInitialBoostSurchargeState();
  const { vehicles, pets } = state;
  const evalRes = evaluateBoostSurcharge(state);

  const update = (nextState) => {
    setStepError('');
    if (typeof onChange === 'function') onChange(nextState);
  };

  const hasQualifyingT = vehicles.hasT && vehicles.tModels.length > 0;
  const showStep1 = state.step !== 2 || hasQualifyingT;
  const showStep2 = state.step === 2 && !hasQualifyingT;

  const stepBadgeLabel = evalRes.valid
    ? 'Đã xong'
    : showStep2
      ? 'Câu hỏi 2'
      : 'Câu hỏi 1';

  const stepBadgeCls =
    'bg-[#EFF6FF] text-[#0A58CA] border-[#BFDBFE]';

  const handleProceedToStep2 = () => {
    if (vehicles.hasT && vehicles.tModels.length === 0 && !vehicles.tOther) {
      setStepError('Vui lòng chọn ít nhất 1 dòng xe T hoặc "Không có những xe trên" trước khi tiếp tục.');
      return;
    }
    if (vehicles.hasSMinus && vehicles.sModels.length === 0) {
      setStepError('Vui lòng chọn ít nhất 1 dòng xe S- trước khi tiếp tục.');
      return;
    }
    update(proceedToPetStep(state));
  };

  const displayError = error || stepError;

  return (
    <div
      className={`mt-3.5 bg-white border rounded-xl p-3.5 space-y-3 transition-colors duration-150 ${displayError ? 'border-[#FECACA]' : 'border-[#E2E6ED]'
        }`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          id={`${idPrefix}-label`}
          className="text-xs font-bold text-[#0D1117] inline-flex items-center gap-1"
        >
          <span>{BOOST_SURCHARGE_TITLE}</span>
          <span className="text-[#C81B3A]" aria-hidden="true">*</span>
        </span>
        <div className="flex items-center gap-1.5">
          <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border leading-none ${stepBadgeCls}`}>
            {stepBadgeLabel}
          </span>
          <span className="text-[11px] font-semibold text-[#C81B3A] bg-[#FEF2F2] border border-[#FECACA] px-2 py-0.5 rounded-full leading-none">
            Bắt buộc
          </span>
        </div>
      </div>

      {/* Câu hỏi 1: Xe T / Xe S- */}
      {showStep1 && (
        <div className="space-y-2" role="group" aria-labelledby={`${idPrefix}-step1-title`}>
          <p id={`${idPrefix}-step1-title`} className="text-xs font-semibold text-[#0D1117]">
            Câu hỏi 1: {VEHICLE_QUESTION}
          </p>

          {/* Lựa chọn 1: Có xe T */}
          <div
            className={`rounded-xl border transition-colors duration-150 overflow-hidden ${vehicles.hasT
              ? 'bg-[#EFF6FF]/60 border-[#0A58CA]'
              : 'bg-[#F6F7F9] border-[#E2E6ED]'
              }`}
          >
            <button
              id={`${idPrefix}-has-t`}
              type="button"
              disabled={disabled}
              aria-pressed={vehicles.hasT}
              onClick={() => update(toggleVehicleT(state))}
              className="w-full min-h-[44px] px-3 py-2.5 text-left flex items-center gap-2.5 disabled:opacity-50 hover:bg-[#EFF6FF]/50 transition-colors duration-150"
            >
              <CheckboxBox checked={vehicles.hasT} />
              <span className={`text-xs sm:text-sm font-semibold leading-tight ${vehicles.hasT ? 'text-[#0A58CA]' : 'text-[#0D1117]'}`}>
                Có xe T
              </span>
            </button>

            {vehicles.hasT && (
              <div className="px-3 pb-3 pt-2 border-t border-[#BFDBFE]/70 space-y-2.5 bg-white">
                <p className="text-[11px] font-semibold text-[#4B5563]">
                  Câu hỏi 1.1: Chọn dòng xe T đang có (chọn nhiều được)
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {VEHICLE_T_MODELS.map((model) => {
                    const selected = vehicles.tModels.includes(model);
                    return (
                      <button
                        key={model}
                        id={`${idPrefix}-t-model-${model}`}
                        type="button"
                        disabled={disabled}
                        aria-pressed={selected}
                        onClick={() => update(toggleVehicleTModel(state, model))}
                        className={`min-h-[38px] px-0.5 sm:px-2 py-1.5 rounded-lg border text-[10.5px] sm:text-xs font-bold tabular-nums whitespace-nowrap transition-colors duration-150 ${selected
                          ? 'bg-[#0A58CA] text-white border-[#0A58CA]'
                          : 'bg-[#F6F7F9] text-[#4B5563] border-[#E2E6ED] hover:border-[#0A58CA] hover:text-[#0A58CA]'
                          }`}
                      >
                        {model}
                      </button>
                    );
                  })}
                </div>
                <button
                  id={`${idPrefix}-t-other`}
                  type="button"
                  disabled={disabled}
                  aria-pressed={vehicles.tOther}
                  onClick={() => update(toggleVehicleTOther(state))}
                  className={`w-full min-h-[40px] px-3 py-2 rounded-lg border text-left flex items-center gap-2.5 transition-colors duration-150 disabled:opacity-50 ${vehicles.tOther
                    ? 'bg-[#EFF6FF] border-[#0A58CA] text-[#0A58CA]'
                    : 'bg-[#F6F7F9] border-[#E2E6ED] text-[#4B5563] hover:border-[#0A58CA] hover:text-[#0A58CA]'
                    }`}
                >
                  <CheckboxBox checked={vehicles.tOther} />
                  <span className="text-xs font-semibold leading-tight">{VEHICLE_T_OTHER_LABEL}</span>
                </button>
                {vehicles.tOther && !hasQualifyingT && (
                  <button
                    id={`${idPrefix}-t-to-step2`}
                    type="button"
                    disabled={disabled}
                    onClick={handleProceedToStep2}
                    className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-[#0A58CA] hover:bg-[#0847A6] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors duration-150 disabled:opacity-50"
                  >
                    <span>Tiếp tục</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Lựa chọn 2: Có xe S- */}
          <div
            className={`rounded-xl border transition-colors duration-150 overflow-hidden ${vehicles.hasSMinus
              ? 'bg-[#EFF6FF]/60 border-[#0A58CA]'
              : 'bg-[#F6F7F9] border-[#E2E6ED]'
              }`}
          >
            <button
              id={`${idPrefix}-has-s`}
              type="button"
              disabled={disabled}
              aria-pressed={vehicles.hasSMinus}
              onClick={() => update(toggleVehicleSMinus(state))}
              className="w-full min-h-[44px] px-3 py-2.5 text-left flex items-center gap-2.5 disabled:opacity-50 hover:bg-[#EFF6FF]/50 transition-colors duration-150"
            >
              <CheckboxBox checked={vehicles.hasSMinus} />
              <span className={`text-xs sm:text-sm font-semibold leading-tight ${vehicles.hasSMinus ? 'text-[#0A58CA]' : 'text-[#0D1117]'}`}>
                Có xe S-
              </span>
            </button>

            {vehicles.hasSMinus && !hasQualifyingT && (
              <div className="px-3 pb-3 pt-2 border-t border-[#BFDBFE]/70 space-y-2.5 bg-white">
                <p className="text-[11px] font-semibold text-[#4B5563]">
                  Câu hỏi 1.2: Chọn dòng xe S- đang có (chọn nhiều được)
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {VEHICLE_S_MODELS.map((model) => {
                    const selected = vehicles.sModels.includes(model);
                    return (
                      <button
                        key={model}
                        id={`${idPrefix}-s-model-${model}`}
                        type="button"
                        disabled={disabled}
                        aria-pressed={selected}
                        onClick={() => update(toggleVehicleSModel(state, model))}
                        className={`min-h-[38px] px-0.5 sm:px-2 py-1.5 rounded-lg border text-[10.5px] sm:text-xs font-bold tabular-nums whitespace-nowrap transition-colors duration-150 ${selected
                          ? 'bg-[#0A58CA] text-white border-[#0A58CA]'
                          : 'bg-[#F6F7F9] text-[#4B5563] border-[#E2E6ED] hover:border-[#0A58CA] hover:text-[#0A58CA]'
                          }`}
                      >
                        {model}
                      </button>
                    );
                  })}
                </div>
                <button
                  id={`${idPrefix}-to-step2`}
                  type="button"
                  disabled={disabled}
                  onClick={handleProceedToStep2}
                  className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-[#0A58CA] hover:bg-[#0847A6] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors duration-150 disabled:opacity-50"
                >
                  <span>Tiếp tục</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          {/* Lựa chọn 3: Không có xe nào cả */}
          <button
            id={`${idPrefix}-no-vehicle`}
            type="button"
            disabled={disabled}
            aria-pressed={vehicles.noVehicle}
            onClick={() => update(toggleNoVehicle(state))}
            className={`w-full min-h-[44px] px-3 py-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-colors duration-150 disabled:opacity-50 ${vehicles.noVehicle
              ? 'bg-[#EFF6FF] border-[#0A58CA] text-[#0A58CA]'
              : 'bg-[#F6F7F9] border-[#E2E6ED] text-[#0D1117] hover:border-[#0A58CA]'
              }`}
          >
            <CheckboxBox checked={vehicles.noVehicle} />
            <span className="text-xs sm:text-sm font-semibold leading-tight">Không có xe nào cả</span>
          </button>

          {hasQualifyingT && (
            <div className="rounded-lg bg-[#F6F7F9] border border-[#E2E6ED] px-3 py-2 text-xs text-[#4B5563] font-medium flex items-center gap-2">
              <CheckCircle2 size={14} className="shrink-0 text-[#0A58CA]" aria-hidden="true" />
              <span>Đã hoàn tất phần thông tin bổ sung.</span>
            </div>
          )}
        </div>
      )}

      {/* Câu hỏi 2: Pet */}
      {showStep2 && (
        <div className="space-y-2.5" role="group" aria-labelledby={`${idPrefix}-step2-title`}>
          {/* Tóm tắt Câu hỏi 1 + nút Đổi lại */}
          <div className="flex items-center justify-between gap-2 bg-[#F6F7F9] border border-[#E2E6ED] rounded-lg px-2.5 py-1.5 text-[11px]">
            <span className="text-[#4B5563] min-w-0 leading-snug">
              Câu hỏi 1: <strong className="text-[#0D1117]">{evalRes.vehicleSummary}</strong>
            </span>
            <button
              id={`${idPrefix}-back-step1`}
              type="button"
              disabled={disabled}
              onClick={() => update(backToVehicleStep(state))}
              className="shrink-0 inline-flex items-center gap-0.5 text-[#0A58CA] hover:underline font-semibold"
            >
              <ChevronLeft size={13} aria-hidden="true" />
              <span>Đổi lại</span>
            </button>
          </div>

          <p id={`${idPrefix}-step2-title`} className="text-xs font-semibold text-[#0D1117]">
            Câu hỏi 2: {PET_QUESTION}
          </p>

          {/* Lựa chọn 1: Có pet cưỡi */}
          <div
            className={`rounded-xl border transition-colors duration-150 overflow-hidden ${pets.hasRidePet
              ? 'bg-[#EFF6FF]/60 border-[#0A58CA]'
              : 'bg-[#F6F7F9] border-[#E2E6ED]'
              }`}
          >
            <button
              id={`${idPrefix}-has-ride-pet`}
              type="button"
              disabled={disabled}
              aria-pressed={pets.hasRidePet}
              onClick={() => update(toggleRidePet(state))}
              className="w-full min-h-[44px] px-3 py-2.5 text-left flex items-center gap-2.5 disabled:opacity-50 hover:bg-[#EFF6FF]/50 transition-colors duration-150"
            >
              <CheckboxBox checked={pets.hasRidePet} />
              <span className={`text-xs sm:text-sm font-semibold leading-tight ${pets.hasRidePet ? 'text-[#0A58CA]' : 'text-[#0D1117]'}`}>
                Có pet cưỡi
              </span>
            </button>

            {pets.hasRidePet && (
              <div className="px-3 pb-3 pt-2 border-t border-[#BFDBFE]/70 space-y-2 bg-white">
                <p className="text-[11px] font-semibold text-[#4B5563]">
                  Câu hỏi 2.1: Chọn pet cưỡi đang có (chọn nhiều được)
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {RIDE_PET_OPTIONS.map((option) => {
                    const selected = pets.ridePets.includes(option);
                    return (
                      <button
                        key={option}
                        id={`${idPrefix}-ride-${option}`}
                        type="button"
                        disabled={disabled}
                        aria-pressed={selected}
                        onClick={() => update(toggleRidePetOption(state, option))}
                        className={`min-h-[38px] px-2.5 py-1.5 rounded-lg border text-xs font-semibold text-left flex items-center gap-2 transition-colors duration-150 ${selected
                          ? 'bg-[#EFF6FF] text-[#0A58CA] border-[#0A58CA]'
                          : 'bg-[#F6F7F9] text-[#4B5563] border-[#E2E6ED] hover:border-[#0A58CA]'
                          }`}
                      >
                        <CheckboxBox checked={selected} />
                        <span className="truncate">{option === 'Khác' ? 'Khác (ghi ra)' : option}</span>
                      </button>
                    );
                  })}
                </div>
                {pets.ridePets.includes('Khác') && (
                  <div className="pt-1">
                    <label htmlFor={`${idPrefix}-ride-other`} className="sr-only">
                      Ghi tên pet cưỡi khác
                    </label>
                    <input
                      id={`${idPrefix}-ride-other`}
                      type="text"
                      disabled={disabled}
                      value={pets.ridePetOther}
                      onChange={(e) => update(setRidePetOther(state, e.target.value))}
                      placeholder="Ghi tên pet cưỡi khác…"
                      className="input-light w-full px-3 py-2 text-xs"
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Lựa chọn 2: Có pet bí cảnh */}
          <div
            className={`rounded-xl border transition-colors duration-150 overflow-hidden ${pets.hasSecretPet
              ? 'bg-[#EFF6FF]/60 border-[#0A58CA]'
              : 'bg-[#F6F7F9] border-[#E2E6ED]'
              }`}
          >
            <button
              id={`${idPrefix}-has-secret-pet`}
              type="button"
              disabled={disabled}
              aria-pressed={pets.hasSecretPet}
              onClick={() => update(toggleSecretPet(state))}
              className="w-full min-h-[44px] px-3 py-2.5 text-left flex items-center gap-2.5 disabled:opacity-50 hover:bg-[#EFF6FF]/50 transition-colors duration-150"
            >
              <CheckboxBox checked={pets.hasSecretPet} />
              <span className={`text-xs sm:text-sm font-semibold leading-tight ${pets.hasSecretPet ? 'text-[#0A58CA]' : 'text-[#0D1117]'}`}>
                Có pet bí cảnh
              </span>
            </button>

            {pets.hasSecretPet && (
              <div className="px-3 pb-3 pt-2 border-t border-[#BFDBFE]/70 space-y-2 bg-white">
                <p className="text-[11px] font-semibold text-[#4B5563]">
                  Câu hỏi 2.2: Chọn pet bí cảnh đang có (chọn nhiều được)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                  {SECRET_PET_OPTIONS.map((option) => {
                    const selected = pets.secretPets.includes(option);
                    return (
                      <button
                        key={option}
                        id={`${idPrefix}-secret-${option}`}
                        type="button"
                        disabled={disabled}
                        aria-pressed={selected}
                        onClick={() => update(toggleSecretPetOption(state, option))}
                        className={`min-h-[38px] px-2.5 py-1.5 rounded-lg border text-xs font-semibold text-left flex items-center gap-2 transition-colors duration-150 ${selected
                          ? 'bg-[#EFF6FF] text-[#0A58CA] border-[#0A58CA]'
                          : 'bg-[#F6F7F9] text-[#4B5563] border-[#E2E6ED] hover:border-[#0A58CA]'
                          }`}
                      >
                        <CheckboxBox checked={selected} />
                        <span className="truncate">{option}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Lựa chọn 3: Không có pet nào cả */}
          <button
            id={`${idPrefix}-no-pet`}
            type="button"
            disabled={disabled}
            aria-pressed={pets.noPet}
            onClick={() => update(toggleNoPet(state))}
            className={`w-full min-h-[44px] px-3 py-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-colors duration-150 disabled:opacity-50 ${pets.noPet
              ? 'bg-[#EFF6FF] border-[#0A58CA] text-[#0A58CA]'
              : 'bg-[#F6F7F9] border-[#E2E6ED] text-[#0D1117] hover:border-[#0A58CA]'
              }`}
          >
            <CheckboxBox checked={pets.noPet} />
            <span className="text-xs sm:text-sm font-semibold leading-tight">Không có pet nào cả</span>
          </button>
        </div>
      )}

      {/* Error alert */}
      {displayError && (
        <p role="alert" className="text-xs font-medium text-[#C81B3A] flex items-center gap-1.5">
          <AlertCircle size={13} className="shrink-0" aria-hidden="true" />
          <span>{displayError}</span>
        </p>
      )}
    </div>
  );
}
