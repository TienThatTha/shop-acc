import React, { useState } from 'react';
import { Eye, EyeOff, Minus, Plus, RefreshCw, AlertCircle, RotateCcw, QrCode, Wallet } from 'lucide-react';
import cayCupPromoImg from '../assets/cay_cup_promo.webp';
import {
  CUP_LOGIN_PLATFORMS,
  CUP_MAX_MAPS_PER_TIER,
  calculateCupBoostOrder,
  resolveCupTiers,
  sanitizeMapCount,
  validateCupOrderInput,
} from '../utils/cupBoostHelpers';
import BoostUrgencySelector from './BoostUrgencySelector';
import { validateBoostUrgency } from '../utils/boostUrgencyHelpers';
import { DirectPaymentMethodSelector } from './DirectQrPaymentUI';
import { PAYOS_MIN_AMOUNT, resolveDirectQrPaymentState } from '../utils/directQrPaymentHelpers';

const formatVnd = (amount) => `${new Intl.NumberFormat('vi-VN').format(Number(amount) || 0)}đ`;

const EMPTY_COUNTS = { easy: 0, normal: 0, hard: 0 };

function parseServiceGameInfo(cupService) {
  const fallback = {
    name: 'Zingspeed Mobile',
    avatar: '/game-icons/zingspeed-mobile.jpg',
  };
  if (!cupService?.game) return fallback;
  try {
    const parsed = JSON.parse(cupService.game);
    return {
      name: parsed?.name || fallback.name,
      avatar: parsed?.avatar || fallback.avatar,
    };
  } catch {
    return {
      name: String(cupService.game) || fallback.name,
      avatar: fallback.avatar,
    };
  }
}

export default function CupBoostingSection({
  cupService = null,
  currentUser = null,
  isSubmitting = false,
  onSubmitOrder,
  onSubmitQrOrder,
  onRequireLogin,
  onGoDeposit,
}) {
  const [counts, setCounts] = useState(EMPTY_COUNTS);
  const [loginMethod, setLoginMethod] = useState('Zing');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [urgency, setUrgency] = useState('');
  const [urgencyError, setUrgencyError] = useState('');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');
  const [preferredMethod, setPreferredMethod] = useState('auto');

  const tiers = resolveCupTiers(cupService);
  const calc = calculateCupBoostOrder(counts, tiers);
  const gameInfo = parseServiceGameInfo(cupService);
  const customImage = typeof cupService?.image === 'string'
    ? cupService.image.split(',').map((s) => s.trim()).find(Boolean) || ''
    : '';
  const serviceTitle = cupService?.title?.trim() || 'Cày Cup theo map';
  const serviceDesc = cupService?.desc?.trim()
    || 'Tính tiền theo số lượng map đang thiếu cup trên nick, không tính theo số cup lẻ trong từng map.';

  const activePlatform = CUP_LOGIN_PLATFORMS.find((p) => p.id === loginMethod) || CUP_LOGIN_PLATFORMS[0];
  const paymentState = resolveDirectQrPaymentState({
    currentUser,
    payableAmount: calc.totalPrice,
    preferredMethod,
  });

  const resetCupForm = () => {
    setCounts(EMPTY_COUNTS);
    setUsername('');
    setPassword('');
    setUrgency('');
    setUrgencyError('');
    setNote('');
  };

  const updateTierCount = (key, nextValue) => {
    setFormError('');
    setCounts((prev) => ({
      ...prev,
      [key]: sanitizeMapCount(nextValue),
    }));
  };

  const stepTierCount = (key, delta) => {
    setFormError('');
    setCounts((prev) => {
      const next = Math.max(0, Math.min(CUP_MAX_MAPS_PER_TIER, (prev[key] || 0) + delta));
      return { ...prev, [key]: next };
    });
  };

  const handleResetCounts = () => {
    setFormError('');
    setCounts(EMPTY_COUNTS);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const validation = validateCupOrderInput({
      counts,
      loginMethod,
      username,
      password,
      urgency,
      tiers,
    });
    if (!validation.valid) {
      setFormError(validation.error);
      const urgencyCheck = validateBoostUrgency(urgency);
      if (!urgencyCheck.valid) {
        setUrgencyError(urgencyCheck.error);
      }
      return;
    }

    if (paymentState.effectiveMethod === 'qr' || paymentState.effectiveMethod === 'hybrid') {
      const useWalletBalance = paymentState.effectiveMethod === 'hybrid';
      const requiredQrAmount = useWalletBalance ? paymentState.qrAmountToPay : calc.totalPrice;
      if (requiredQrAmount < PAYOS_MIN_AMOUNT) {
        setFormError(`Thanh toán QR yêu cầu tối thiểu ${formatVnd(PAYOS_MIN_AMOUNT)}.`);
        return;
      }
      if (typeof onSubmitQrOrder !== 'function') return;
      await onSubmitQrOrder({
        counts,
        loginMethod,
        username: username.trim(),
        password,
        urgency,
        note: note.trim(),
        cupService,
        useWalletBalance,
        onSuccessReset: resetCupForm,
      });
      return;
    }

    if (typeof onSubmitOrder !== 'function') return;
    const ok = await onSubmitOrder({
      counts,
      loginMethod,
      username: username.trim(),
      password,
      urgency,
      note: note.trim(),
      cupService,
    });

    if (ok) {
      resetCupForm();
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Cột trái: Ảnh quảng bá dịch vụ & Bảng giá 3 loại map */}
      <aside className="lg:col-span-5 bg-white border border-[#E2E6ED] rounded-2xl p-4 sm:p-5 shadow-[0_2px_10px_rgba(13,17,23,0.04)] space-y-4">
        {customImage ? (
          <div className="rounded-xl overflow-hidden border border-[#E2E6ED] bg-[#0B0D11]">
            <img
              src={customImage}
              alt={serviceTitle}
              className="aspect-[4/3] w-full object-cover"
            />
          </div>
        ) : (
          <div className="rounded-xl overflow-hidden border border-[#E2E6ED] bg-[#191532]">
            <img
              src={cayCupPromoImg}
              alt="Quảng bá dịch vụ Cày Cup"
              className="aspect-[4/3] w-full object-cover select-none"
            />
          </div>
        )}

        <div>
          <div className="flex items-center gap-2 text-xs text-[#6B7280] font-medium">
            {gameInfo.avatar && (
              <img
                src={gameInfo.avatar}
                alt={gameInfo.name}
                width={16}
                height={16}
                className="w-4 h-4 rounded-full object-cover shrink-0 img-outline-light"
              />
            )}
            <span>{gameInfo.name}</span>
          </div>
          <h2 className="text-lg font-bold text-[#0D1117] mt-1.5 text-balance">{serviceTitle}</h2>
          <p className="text-xs sm:text-[13px] text-[#4B5563] mt-1.5 leading-relaxed">
            {serviceDesc}
          </p>
        </div>

        <div className="border border-[#E2E6ED] rounded-xl overflow-hidden bg-[#F6F7F9]">
          <div className="px-3.5 py-2.5 border-b border-[#E2E6ED] flex items-center justify-between">
            <span className="text-xs font-semibold text-[#0D1117]">Bảng giá theo độ khó map</span>
            <span className="text-[11px] text-[#6B7280]">Tính theo mỗi map thiếu cup</span>
          </div>
          <div className="divide-y divide-[#E2E6ED]">
            {tiers.map((tier) => (
              <div key={tier.key} className="px-3.5 py-2.5 flex items-center justify-between text-xs sm:text-sm">
                <span className="font-medium text-[#0D1117]">{tier.label}</span>
                <span className="tabular-nums font-bold text-[#C83717]">
                  {formatVnd(tier.price)} <span className="text-xs font-medium text-[#6B7280]">/ map</span>
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="text-xs text-[#6B7280] space-y-1 leading-relaxed pt-0.5">
          <p>• Hạn chế đăng nhập game khi đơn đang chuyển sang trạng thái Đang cày.</p>
          <p>• Cam kết chỉ cày đủ số map đã đặt, không đụng vào đồ đạc hay vật phẩm trong nick.</p>
        </div>
      </aside>

      {/* Cột phải: Nhập số map thiếu cup + Thông tin tài khoản */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-7 bg-white border border-[#E2E6ED] rounded-2xl p-4 sm:p-5 shadow-[0_2px_10px_rgba(13,17,23,0.04)] space-y-5"
      >
        {/* Phần 1: Nhập số lượng map bị thiếu cup */}
        <section aria-labelledby="cup-map-heading" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 id="cup-map-heading" className="text-sm sm:text-base font-bold text-[#0D1117]">
                Số map còn thiếu cup
              </h3>
              <p className="text-xs text-[#6B7280] mt-0.5">
                Điền số map ở từng mức độ, hệ thống tự cộng thành tiền.
              </p>
            </div>
            {calc.totalMaps > 0 && (
              <button
                type="button"
                onClick={handleResetCounts}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#4B5563] hover:text-[#0D1117] px-2.5 py-1.5 rounded-lg border border-[#E2E6ED] bg-[#F6F7F9] transition-colors duration-150 shrink-0"
              >
                <RotateCcw size={12} aria-hidden="true" />
                <span>Đặt lại</span>
              </button>
            )}
          </div>

          <div className="divide-y divide-[#EEF1F5] border border-[#E2E6ED] rounded-xl bg-[#F6F7F9] overflow-hidden">
            {calc.items.map((item) => (
              <div
                key={item.key}
                className="px-3.5 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <label htmlFor={`cup-count-${item.key}`} className="text-sm font-semibold text-[#0D1117] block">
                    {item.label}
                  </label>
                  <span className="tabular-nums text-xs text-[#6B7280]">
                    {formatVnd(item.unitPrice)} / map
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label={`Giảm số lượng ${item.label}`}
                    onClick={() => stepTierCount(item.key, -1)}
                    disabled={item.count <= 0 || isSubmitting}
                    className="w-10 h-10 sm:w-9 sm:h-9 rounded-lg border border-[#E2E6ED] bg-white text-[#0D1117] flex items-center justify-center hover:bg-[#EEF1F5] disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-150 active:scale-[0.96]"
                  >
                    <Minus size={14} aria-hidden="true" />
                  </button>
                  <input
                    id={`cup-count-${item.key}`}
                    name={`cup_${item.key}`}
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    aria-label={`Số lượng ${item.label}`}
                    value={item.count === 0 ? '' : String(item.count)}
                    placeholder="0"
                    onChange={(e) => {
                      const digitsOnly = e.target.value.replace(/\D/g, '');
                      updateTierCount(item.key, digitsOnly);
                    }}
                    disabled={isSubmitting}
                    className="input-light w-12 sm:w-16 h-10 sm:h-9 text-center tabular-nums font-bold text-sm px-1 sm:px-2"
                  />
                  <button
                    type="button"
                    aria-label={`Tăng số lượng ${item.label}`}
                    onClick={() => stepTierCount(item.key, 1)}
                    disabled={item.count >= CUP_MAX_MAPS_PER_TIER || isSubmitting}
                    className="w-10 h-10 sm:w-9 sm:h-9 rounded-lg border border-[#E2E6ED] bg-white text-[#0D1117] flex items-center justify-center hover:bg-[#EEF1F5] disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-150 active:scale-[0.96]"
                  >
                    <Plus size={14} aria-hidden="true" />
                  </button>
                </div>

                <div className="w-full sm:w-24 text-right tabular-nums">
                  <span className={`text-sm font-semibold ${item.subtotal > 0 ? 'text-[#0D1117]' : 'text-[#6B7280]'}`}>
                    {formatVnd(item.subtotal)}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-[#EEF1F5]/75 border border-[#E2E6ED] rounded-xl px-4 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-semibold text-[#0D1117]">
                Tổng thanh toán (<span className="tabular-nums">{calc.totalMaps}</span> map)
              </p>
              <p className="text-xs text-[#6B7280] mt-0.5 truncate">
                {calc.summaryText || 'Nhập số map thiếu cup ở trên để tính tiền'}
              </p>
            </div>
            <span className="tabular-nums text-lg sm:text-xl font-bold text-[#C83717] shrink-0">
              {formatVnd(calc.totalPrice)}
            </span>
          </div>
        </section>

        {/* Phần 2: Thông tin đăng nhập tài khoản */}
        <section aria-labelledby="cup-account-heading" className="space-y-3.5 pt-1 border-t border-[#EEF1F5]">
          <div>
            <h3 id="cup-account-heading" className="text-sm sm:text-base font-bold text-[#0D1117]">
              Thông tin tài khoản nhận cày
            </h3>
            <p className="text-xs text-[#6B7280] mt-0.5">
              Chọn đúng cổng đăng nhập Zing hoặc Facebook của nick cần cày.
            </p>
          </div>

          <div>
            <span className="text-xs font-semibold text-[#0D1117] block mb-2">Nền tảng đăng nhập</span>
            <div role="radiogroup" aria-label="Nền tảng đăng nhập" className="grid grid-cols-2 gap-2.5">
              {CUP_LOGIN_PLATFORMS.map((platform) => {
                const isSelected = loginMethod === platform.id;
                return (
                  <button
                    key={platform.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => {
                      setLoginMethod(platform.id);
                      setFormError('');
                    }}
                    disabled={isSubmitting}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl text-sm font-semibold border flex items-center justify-center gap-2 transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] ${isSelected
                      ? 'bg-[#0A58CA] text-white border-[#0A58CA] shadow-sm'
                      : 'bg-[#F6F7F9] text-[#4B5563] border-[#E2E6ED] hover:border-[#CBD5E1] hover:text-[#0D1117]'
                      }`}
                  >
                    <span>{platform.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="cup-username" className="text-xs font-semibold text-[#0D1117] block mb-1.5">
                Tài khoản ({activePlatform.label})
              </label>
              <input
                id="cup-username"
                name="cupUsername"
                type="text"
                autoComplete="username"
                spellCheck={false}
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setFormError('');
                }}
                placeholder={activePlatform.accountPlaceholder}
                disabled={isSubmitting}
                className="input-light w-full px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="cup-password" className="text-xs font-semibold text-[#0D1117] block mb-1.5">
                Mật khẩu
              </label>
              <div className="relative">
                <input
                  id="cup-password"
                  name="cupPassword"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  spellCheck={false}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setFormError('');
                  }}
                  placeholder="Nhập mật khẩu nick..."
                  disabled={isSubmitting}
                  className="input-light w-full pl-3 pr-10 py-2.5 text-sm"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-md text-[#6B7280] hover:text-[#0D1117] transition-colors duration-150"
                >
                  {showPassword ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
                </button>
              </div>
            </div>
          </div>

          <BoostUrgencySelector
            idPrefix="cup-urgency"
            value={urgency}
            onChange={(val) => {
              setUrgency(val);
              setUrgencyError('');
              setFormError('');
            }}
            disabled={isSubmitting}
            error={urgencyError}
          />

          <div>
            <label htmlFor="cup-note" className="text-xs font-semibold text-[#0D1117] block mb-1.5">
              Ghi chú (không bắt buộc)
            </label>
            <input
              id="cup-note"
              name="cupNote"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="VD: Tên nhân vật trong game, khung giờ hay online hoặc mã bảo vệ nếu có..."
              disabled={isSubmitting}
              className="input-light w-full px-3 py-2.5 text-sm"
            />
          </div>
        </section>

        {formError && (
          <div
            role="alert"
            className="bg-[#FEF2F2] border border-[#FECACA] text-[#C81B3A] rounded-xl px-3.5 py-2.5 text-xs font-medium flex items-center gap-2"
          >
            <AlertCircle size={15} className="shrink-0" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        )}

        {/* Thanh hành động */}
        <div className="pt-3 border-t border-[#EEF1F5] space-y-3.5">
          {currentUser && (
            <DirectPaymentMethodSelector
              paymentState={paymentState}
              preferredMethod={preferredMethod}
              onSelectMethod={setPreferredMethod}
              onGoDeposit={onGoDeposit}
              payableAmount={calc.totalPrice}
              disabled={isSubmitting}
            />
          )}
          <button
            type="submit"
            disabled={isSubmitting}
            className={
              paymentState.effectiveMethod === 'wallet'
                ? 'btn-mint-success rounded-full w-full min-h-[46px] px-6 py-2.5 text-sm'
                : 'btn-ember-commerce rounded-full w-full min-h-[46px] px-6 py-2.5 text-sm'
            }
          >
            {isSubmitting ? (
              <>
                <RefreshCw size={15} className="animate-spin" aria-hidden="true" />
                <span>{paymentState.effectiveMethod === 'wallet' ? 'Đang tạo đơn…' : 'Đang tạo mã QR…'}</span>
              </>
            ) : paymentState.effectiveMethod === 'wallet' ? (
              <span className="inline-flex flex-wrap items-center justify-center gap-x-1.5">
                <Wallet size={16} aria-hidden="true" />
                <span>Thanh toán bằng Ví Shop</span>
                {calc.totalPrice > 0 && (
                  <span className="tabular-nums whitespace-nowrap">· {formatVnd(calc.totalPrice)}</span>
                )}
              </span>
            ) : paymentState.effectiveMethod === 'hybrid' ? (
              <span className="inline-flex flex-wrap items-center justify-center gap-x-1.5">
                <QrCode size={16} aria-hidden="true" />
                <span className="tabular-nums">
                  Ví {formatVnd(paymentState.walletAmountToUse)} + QR {formatVnd(paymentState.qrAmountToPay)}
                </span>
              </span>
            ) : (
              <span className="inline-flex flex-wrap items-center justify-center gap-x-1.5">
                <QrCode size={16} aria-hidden="true" />
                <span>Thanh toán bằng mã QR</span>
                {calc.totalPrice > 0 && (
                  <span className="tabular-nums whitespace-nowrap">· {formatVnd(calc.totalPrice)}</span>
                )}
              </span>
            )}
          </button>
          {!currentUser && (
            <p className="text-[11px] text-[#6B7280] text-center">
              Không cần đăng nhập — quét mã QR thanh toán trực tiếp, đơn lưu ngay trên thiết bị này.{' '}
              {typeof onRequireLogin === 'function' && (
                <button
                  type="button"
                  onClick={onRequireLogin}
                  className="text-[#0A58CA] font-semibold hover:underline"
                >
                  Đăng nhập
                </button>
              )}
            </p>
          )}
        </div>
      </form>
    </div>
  );
}
