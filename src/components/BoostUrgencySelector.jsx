import React from 'react';
import { Zap, Radio, AlertCircle } from 'lucide-react';
import {
  BOOST_URGENCY_QUESTION,
  BOOST_URGENCY_OPTIONS,
} from '../utils/boostUrgencyHelpers';

export default function BoostUrgencySelector({
  value = '',
  onChange,
  disabled = false,
  error = '',
  idPrefix = 'boost-urgency',
}) {
  const hasError = Boolean(error);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          id={`${idPrefix}-label`}
          className="text-xs font-semibold text-[#0D1117] inline-flex items-center gap-1"
        >
          <span>{BOOST_URGENCY_QUESTION}</span>
          <span className="text-[#C81B3A]" aria-hidden="true">*</span>
        </span>
        <span className="text-[11px] font-semibold text-[#C81B3A] bg-[#FEF2F2] border border-[#FECACA] px-2 py-0.5 rounded-full leading-none">
          Bắt buộc
        </span>
      </div>

      <div
        role="radiogroup"
        aria-labelledby={`${idPrefix}-label`}
        aria-required="true"
        aria-invalid={hasError}
        className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
      >
        {BOOST_URGENCY_OPTIONS.map((option) => {
          const isSelected = value === option.id;
          const isUrgent = option.id === 'urgent';
          const Icon = isUrgent ? Zap : Radio;

          const stateCls = isSelected
            ? isUrgent
              ? 'bg-[#FEF2F0] border-[#C83717] text-[#A62C12] ring-1 ring-[#C83717]/20'
              : 'bg-[#EFF6FF] border-[#0A58CA] text-[#0A58CA] ring-1 ring-[#0A58CA]/20'
            : hasError
              ? 'bg-white border-[#FECACA] text-[#4B5563] hover:border-[#C81B3A] hover:text-[#0D1117]'
              : 'bg-white border-[#E2E6ED] text-[#4B5563] hover:border-[#CBD5E1] hover:text-[#0D1117]';

          const iconWrapCls = isSelected
            ? isUrgent
              ? 'bg-[#C83717] text-white'
              : 'bg-[#0A58CA] text-white'
            : 'bg-[#EEF1F5] text-[#4B5563]';

          const radioDotOuterCls = isSelected
            ? isUrgent
              ? 'border-[#C83717]'
              : 'border-[#0A58CA]'
            : hasError
              ? 'border-[#FECACA]'
              : 'border-[#CBD5E1]';

          const radioDotInnerCls = isUrgent ? 'bg-[#C83717]' : 'bg-[#0A58CA]';

          return (
            <button
              key={option.id}
              id={`${idPrefix}-${option.id}`}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={disabled}
              onClick={() => typeof onChange === 'function' && onChange(option.id)}
              className={`min-h-[44px] w-full px-3 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2.5 transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed ${stateCls}`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${iconWrapCls}`}>
                  <Icon size={14} aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className={`block text-xs sm:text-sm font-bold leading-tight ${isSelected ? '' : 'text-[#0D1117]'}`}>
                    {option.title}
                  </span>
                  <span className={`block text-[11px] leading-tight mt-0.5 ${isSelected ? 'opacity-90' : 'text-[#6B7280]'}`}>
                    ({option.subtitle})
                  </span>
                </span>
              </span>
              <span
                aria-hidden="true"
                className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 bg-white ${radioDotOuterCls}`}
              >
                {isSelected && <span className={`w-2 h-2 rounded-full ${radioDotInnerCls}`} />}
              </span>
            </button>
          );
        })}
      </div>

      {hasError && (
        <p role="alert" className="text-xs font-medium text-[#C81B3A] flex items-center gap-1.5 mt-1.5">
          <AlertCircle size={13} className="shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
