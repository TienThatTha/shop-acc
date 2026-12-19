import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  History,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import napGameIdGuideImg from '../assets/nap_game_id_guide.png';
import pack20Img from '../assets/topup-packs/pack_20.webp';
import packCrown30Img from '../assets/topup-packs/pack_crown_30.webp';
import pack50Img from '../assets/topup-packs/pack_50.webp';
import pack100Img from '../assets/topup-packs/pack_100.webp';
import pack200Img from '../assets/topup-packs/pack_200.webp';
import pack500Img from '../assets/topup-packs/pack_500.webp';
import pack1000Img from '../assets/topup-packs/pack_1000.webp';
import pack1500Img from '../assets/topup-packs/pack_1500.webp';
import { parseBoostRequestInfo } from '../utils/boostUrgencyHelpers';
import {
  DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT,
  GAME_TOPUP_GAMES,
  GAME_TOPUP_MAX_QUANTITY,
  GAME_TOPUP_MAX_STOCKPILE_POINTS,
  GAME_TOPUP_MIN_STOCKPILE_POINTS,
  GAME_TOPUP_PACKAGES,
  GAME_TOPUP_STOCKPILE_PRESETS,
  calculateGameTopupPricing,
  getGameTopupPackage,
  isGameTopupRequest,
  sanitizeStockpilePoints,
  sanitizeTopupQuantity,
  validateGameTopupInput,
} from '../utils/gameTopupHelpers';

const formatVnd = (amount) => `${new Intl.NumberFormat('vi-VN').format(Number(amount) || 0)}đ`;
const formatNumber = (num) => new Intl.NumberFormat('vi-VN').format(Number(num) || 0);

const PACKAGE_IMAGES = {
  pack_20: pack20Img,
  pack_crown_30: packCrown30Img,
  pack_50: pack50Img,
  pack_100: pack100Img,
  pack_200: pack200Img,
  pack_500: pack500Img,
  pack_1000: pack1000Img,
  pack_1500: pack1500Img,
};

const ACTIVE_GAME = GAME_TOPUP_GAMES[0];
const FIXED_LOGIN_METHOD = 'Zing';

export default function GameTopupScreen({
  renderNavbar,
  renderFooter,
  currentUser = null,
  boostingRequests = [],
  isGlobalProcessing = false,
  onSubmitOrder,
  requireAuth,
  onGoDeposit,
}) {
  const [topupMode, setTopupMode] = useState('package'); // 'package' | 'point'
  const [packageId, setPackageId] = useState('pack_100');
  const [quantity, setQuantity] = useState(1);
  const [stockpilePoints, setStockpilePoints] = useState('500');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [characterId, setCharacterId] = useState('');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');

  const selectedPackage = getGameTopupPackage(packageId);
  const safePointsValue = sanitizeStockpilePoints(stockpilePoints);

  const pricing =
    topupMode === 'point'
      ? calculateGameTopupPricing(
          safePointsValue * 1000,
          1,
          DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT
        )
      : calculateGameTopupPricing(
          selectedPackage.faceValue,
          quantity,
          DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT
        );

  const totalPoints =
    topupMode === 'point' ? safePointsValue : selectedPackage.points * pricing.quantity;

  const selectedSummaryLabel =
    topupMode === 'point'
      ? `Nạp ${formatNumber(totalPoints)} Point`
      : `${selectedPackage.name}${pricing.quantity > 1 ? ` x${pricing.quantity}` : ''} · ${formatNumber(totalPoints)} Point`;

  const userBalance = Number(currentUser?.balance) || 0;
  const isInsufficientBalance =
    Boolean(currentUser) && pricing.payableAmount > 0 && userBalance < pricing.payableAmount;

  const currentUserName = currentUser?.name || '';
  const myTopupOrders = useMemo(
    () =>
      (boostingRequests || []).filter(
        (r) => currentUserName && r.user === currentUserName && isGameTopupRequest(r)
      ),
    [boostingRequests, currentUserName]
  );

  const stepQuantity = (delta) => {
    setQuantity((prev) =>
      Math.max(1, Math.min(GAME_TOPUP_MAX_QUANTITY, sanitizeTopupQuantity(prev) + delta))
    );
    setFormError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!currentUser) {
      if (typeof requireAuth === 'function') requireAuth('login');
      return;
    }

    const validation = validateGameTopupInput({
      gameId: ACTIVE_GAME.id,
      mode: topupMode,
      packageId: selectedPackage.id,
      faceValue: topupMode === 'point' ? undefined : selectedPackage.faceValue,
      quantity: topupMode === 'point' ? 1 : quantity,
      stockpilePoints: topupMode === 'point' ? stockpilePoints : 0,
      loginMethod: FIXED_LOGIN_METHOD,
      username,
      password,
      characterId,
      discountPercent: DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT,
    });

    if (!validation.valid) {
      setFormError(validation.error);
      return;
    }

    if (typeof onSubmitOrder !== 'function') return;
    const ok = await onSubmitOrder({
      gameId: ACTIVE_GAME.id,
      mode: validation.mode,
      packageId: validation.selectedPackage.id,
      faceValue: validation.selectedPackage.faceValue,
      quantity: validation.pricing.quantity,
      stockpilePoints: validation.mode === 'point' ? validation.totalPoints : 0,
      loginMethod: FIXED_LOGIN_METHOD,
      username: username.trim(),
      password,
      characterId: validation.characterId,
      note: note.trim(),
      discountPercent: DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT,
    });

    if (ok) {
      setUsername('');
      setPassword('');
      setCharacterId('');
      setNote('');
      setQuantity(1);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#0D1117] font-sans pb-24 md:pb-12">
      {renderNavbar()}

      <main className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
        <header className="border-b border-[#E2E6ED] pb-4 mb-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold tracking-[-0.01em] text-[#0D1117] text-balance">
              Nạp Zingspeed Mobile Giá Rẻ
            </h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FEF2F0] border border-[#FECACA] text-[#C83717] text-xs font-bold tabular-nums">
              <Zap size={12} aria-hidden="true" />
              <span>-{DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT}% chiết khấu</span>
            </span>
          </div>
          <p className="text-sm text-[#4B5563] mt-1">
            Giảm thẳng 5% mọi mệnh giá Zingspeed Mobile. Đây là gói nạp chờ — đơn được xử lý theo thứ tự, không vào ngay tức thì.
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Cột trái: Ảnh hướng dẫn khoanh đỏ ID nhân vật & lưu ý */}
          <aside className="lg:col-span-4 bg-white border border-[#E2E6ED] rounded-2xl p-4 sm:p-5 shadow-[0_2px_10px_rgba(13,17,23,0.04)] space-y-4">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#0D1117]">
                  Hướng dẫn lấy Full ID nhân vật
                </h2>
                <span className="text-[11px] font-semibold text-[#C81B3A] bg-[#FEF2F2] border border-[#FECACA] px-2 py-0.5 rounded-full">
                  Bắt buộc
                </span>
              </div>

              <div className="border border-[#E2E6ED] rounded-xl bg-white p-2 overflow-hidden">
                <img
                  src={napGameIdGuideImg}
                  alt="Ảnh hướng dẫn khoanh đỏ khu vực ID nhân vật gồm cả dãy số dài"
                  className="w-full h-auto rounded-lg object-contain select-none"
                />
              </div>

              <p className="text-xs text-[#4B5563] leading-relaxed">
                Sao chép hoặc nhập <strong className="text-[#0D1117]">đầy đủ cả dãy số ID nhân vật</strong> nằm trong{' '}
                <strong className="text-[#C81B3A]">khung khoanh đỏ</strong> (gồm cả dấu <code className="font-mono text-[#0D1117] bg-[#EEF1F5] px-1 py-0.5 rounded">-</code>, ví dụ:{' '}
                <code className="font-mono text-[#0D1117] bg-[#EEF1F5] px-1.5 py-0.5 rounded break-all">
                  11822382828471216-14926768
                </code>
                ).
              </p>
            </div>

            <div className="border-t border-[#EEF1F5] pt-3.5 space-y-2.5 text-xs text-[#4B5563] leading-relaxed">
              <div className="flex items-start gap-2">
                <Clock size={15} className="text-[#0A58CA] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong className="text-[#0D1117]">Gói nạp chờ:</strong> shop xử lý thủ công theo thứ tự đơn (không cộng ngay tức thì), nạp xong sẽ báo trực tiếp trên web.
                </span>
              </div>
              <div className="flex items-start gap-2">
                <Zap size={15} className="text-[#C83717] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong className="text-[#0D1117]">Nạp Point:</strong> có thể nạp sẵn trong tài khoản tối đa{' '}
                  <strong className="text-[#C83717] tabular-nums">
                    {formatNumber(GAME_TOPUP_MAX_STOCKPILE_POINTS)} Point
                  </strong>{' '}
                  (1 Point = 1.000đ, vẫn giảm thẳng {DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT}%).
                </span>
              </div>
              <div className="flex items-start gap-2">
                <ShieldCheck size={15} className="text-[#0D8A5E] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Chỉ hỗ trợ tài khoản liên kết <strong className="text-[#0D1117]">Zing</strong> (không hỗ trợ Facebook). Cam kết nạp đúng mệnh giá đã đặt.
                </span>
              </div>
              <div className="flex items-start gap-2">
                <RotateCcw size={15} className="text-[#8A4B00] shrink-0 mt-0.5" aria-hidden="true" />
                <span>Hoàn 100% số tiền đã thanh toán vào ví shop nếu đơn bị hủy.</span>
              </div>
            </div>
          </aside>

          {/* Cột phải: Form chọn 8 gói nạp có ảnh / tích sẵn Point + thông tin Zing */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-8 bg-white border border-[#E2E6ED] rounded-2xl p-4 sm:p-5 shadow-[0_2px_10px_rgba(13,17,23,0.04)] space-y-5"
          >
            {/* Dòng nhận diện game duy nhất */}
            <div className="flex items-center justify-between gap-3 bg-[#F6F7F9] border border-[#E2E6ED] rounded-xl px-3.5 py-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={ACTIVE_GAME.avatar}
                  alt={ACTIVE_GAME.name}
                  width={28}
                  height={28}
                  className="w-7 h-7 rounded-lg object-cover shrink-0 img-outline-light"
                />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#0D1117] truncate">{ACTIVE_GAME.name}</p>
                  <p className="text-[11px] text-[#6B7280]">Chỉ hỗ trợ tài khoản Zing · Gói nạp chờ</p>
                </div>
              </div>
              <span className="shrink-0 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#FEF2F0] border border-[#FECACA] text-[#C83717] tabular-nums">
                -{DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT}%
              </span>
            </div>

            {/* 1. Chọn gói nạp hoặc Nạp Point */}
            <section aria-labelledby="topup-amount-heading" className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="topup-amount-heading" className="text-sm sm:text-base font-bold text-[#0D1117]">
                  1. Chọn gói nạp Zingspeed Mobile
                </h2>
                <span className="text-xs text-[#6B7280] tabular-nums">
                  1 Point = 1.000đ · Giảm thẳng {DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT}%
                </span>
              </div>

              {/* Tab chuyển đổi Gói nạp / Tích sẵn Point */}
              <div
                role="tablist"
                aria-label="Hình thức nạp Zingspeed Mobile"
                className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-1 bg-[#F6F7F9] border border-[#E2E6ED] rounded-xl"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={topupMode === 'package'}
                  disabled={isGlobalProcessing}
                  onClick={() => {
                    setTopupMode('package');
                    setFormError('');
                  }}
                  className={`min-h-[42px] px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-[background-color,color,box-shadow] duration-150 ${
                    topupMode === 'package'
                      ? 'bg-white text-[#0D1117] border border-[#E2E6ED] shadow-sm'
                      : 'text-[#6B7280] hover:text-[#0D1117] border border-transparent'
                  }`}
                >
                  Gói Kim Cương &amp; Vương Miện
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={topupMode === 'point'}
                  disabled={isGlobalProcessing}
                  onClick={() => {
                    setTopupMode('point');
                    setFormError('');
                  }}
                  className={`min-h-[42px] px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-[background-color,color,box-shadow] duration-150 ${
                    topupMode === 'point'
                      ? 'bg-white text-[#C83717] border border-[#FECACA] shadow-sm'
                      : 'text-[#6B7280] hover:text-[#0D1117] border border-transparent'
                  }`}
                >
                  Nạp Point (tối đa {formatNumber(GAME_TOPUP_MAX_STOCKPILE_POINTS)})
                </button>
              </div>

              {topupMode === 'package' ? (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {GAME_TOPUP_PACKAGES.map((pack) => {
                      const isSelected = selectedPackage.id === pack.id;
                      const calc = calculateGameTopupPricing(
                        pack.faceValue,
                        1,
                        DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT
                      );
                      const imgSrc = PACKAGE_IMAGES[pack.id];
                      return (
                        <button
                          key={pack.id}
                          type="button"
                          disabled={isGlobalProcessing}
                          onClick={() => {
                            setPackageId(pack.id);
                            setFormError('');
                          }}
                          className={`flex flex-col rounded-xl border overflow-hidden text-left transition-[background-color,border-color,transform,box-shadow] duration-150 active:scale-[0.98] ${
                            isSelected
                              ? 'bg-[#FEF2F0] border-[#C83717] ring-2 ring-[#C83717]/25 shadow-sm'
                              : 'bg-[#F6F7F9] border-[#E2E6ED] hover:border-[#CBD5E1] hover:bg-white'
                          }`}
                        >
                          <div className="w-full aspect-[600/377] bg-[#0B0D11] overflow-hidden shrink-0">
                            <img
                              src={imgSrc}
                              alt={`${pack.name} - ${pack.points} Point`}
                              className="w-full h-full object-cover select-none"
                            />
                          </div>
                          <div className="p-2 flex flex-col gap-1 flex-1">
                            <span className="text-[11.5px] sm:text-xs font-bold text-[#0D1117] leading-tight">
                              {pack.name}
                            </span>
                            <div className="mt-auto flex items-center justify-between gap-1 flex-wrap">
                              <div className="flex items-baseline gap-1 flex-wrap min-w-0">
                                <span className="text-xs sm:text-[13px] font-bold text-[#C83717] tabular-nums">
                                  {formatVnd(calc.payableAmount)}
                                </span>
                                <span className="text-[10px] sm:text-[10.5px] text-[#6B7280] line-through tabular-nums">
                                  {formatVnd(pack.faceValue)}
                                </span>
                              </div>
                              <span className="shrink-0 text-[9.5px] sm:text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#C83717] text-white tabular-nums leading-none">
                                -{DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT}%
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F6F7F9] border border-[#E2E6ED] rounded-xl px-3.5 py-3">
                    <div>
                      <label htmlFor="topup-qty" className="text-xs sm:text-sm font-semibold text-[#0D1117] block">
                        Số lượng gói nạp
                      </label>
                      <span className="text-[11px] text-[#6B7280] tabular-nums">
                        Tối đa {GAME_TOPUP_MAX_QUANTITY} / đơn
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label="Giảm số lượng"
                        disabled={quantity <= 1 || isGlobalProcessing}
                        onClick={() => stepQuantity(-1)}
                        className="w-10 h-10 sm:w-9 sm:h-9 rounded-lg border border-[#E2E6ED] bg-white text-[#0D1117] flex items-center justify-center hover:bg-[#EEF1F5] disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-150 active:scale-[0.96]"
                      >
                        <Minus size={14} aria-hidden="true" />
                      </button>
                      <input
                        id="topup-qty"
                        name="quantity"
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={String(quantity)}
                        disabled={isGlobalProcessing}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, '');
                          setQuantity(digits ? sanitizeTopupQuantity(digits) : 1);
                          setFormError('');
                        }}
                        className="input-light w-14 h-10 sm:h-9 text-center tabular-nums font-bold text-sm px-2"
                      />
                      <button
                        type="button"
                        aria-label="Tăng số lượng"
                        disabled={quantity >= GAME_TOPUP_MAX_QUANTITY || isGlobalProcessing}
                        onClick={() => stepQuantity(1)}
                        className="w-10 h-10 sm:w-9 sm:h-9 rounded-lg border border-[#E2E6ED] bg-white text-[#0D1117] flex items-center justify-center hover:bg-[#EEF1F5] disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-150 active:scale-[0.96]"
                      >
                        <Plus size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="bg-[#F6F7F9] border border-[#E2E6ED] rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label htmlFor="topup-stockpile-points" className="text-xs sm:text-sm font-bold text-[#0D1117]">
                      Nhập số Point muốn nạp
                    </label>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#FEF2F0] border border-[#FECACA] text-[#C83717] tabular-nums">
                      Tối đa {formatNumber(GAME_TOPUP_MAX_STOCKPILE_POINTS)} Point
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      id="topup-stockpile-points"
                      name="stockpilePoints"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={stockpilePoints}
                      disabled={isGlobalProcessing}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, '');
                        if (!digits) {
                          setStockpilePoints('');
                        } else {
                          const clamped = Math.min(GAME_TOPUP_MAX_STOCKPILE_POINTS, Number(digits));
                          setStockpilePoints(String(clamped));
                        }
                        setFormError('');
                      }}
                      placeholder={`VD: 500 (từ ${GAME_TOPUP_MIN_STOCKPILE_POINTS} đến ${formatNumber(GAME_TOPUP_MAX_STOCKPILE_POINTS)})`}
                      className="input-light flex-1 px-3 py-2.5 text-sm font-bold tabular-nums min-h-[44px]"
                    />
                    <span className="text-xs sm:text-sm font-bold text-[#4B5563] shrink-0">Point</span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {GAME_TOPUP_STOCKPILE_PRESETS.map((preset) => {
                      const isActive = safePointsValue === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          disabled={isGlobalProcessing}
                          onClick={() => {
                            setStockpilePoints(String(preset));
                            setFormError('');
                          }}
                          className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold border tabular-nums transition-colors duration-150 ${
                            isActive
                              ? 'bg-[#C83717] text-white border-[#C83717]'
                              : 'bg-white text-[#4B5563] border-[#E2E6ED] hover:border-[#CBD5E1] hover:text-[#0D1117]'
                          }`}
                        >
                          {formatNumber(preset)} Point
                          {preset === GAME_TOPUP_MAX_STOCKPILE_POINTS ? ' (Tối đa)' : ''}
                        </button>
                      );
                    })}
                  </div>

                  <p className="text-xs text-[#4B5563] leading-relaxed">
                    Có thể nạp tối đa <strong className="text-[#0D1117] tabular-nums">{formatNumber(GAME_TOPUP_MAX_STOCKPILE_POINTS)} Point</strong> (1 Point = 1.000đ, tự trừ {DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT}% chiết khấu).
                  </p>
                </div>
              )}

              <div className="bg-[#EEF1F5]/75 border border-[#E2E6ED] rounded-xl px-4 py-3 space-y-1.5 text-xs sm:text-sm">
                <div className="flex items-center justify-between gap-2 text-[#4B5563]">
                  <span>Gói đã chọn</span>
                  <span className="font-semibold text-[#0D1117] text-right">
                    {selectedSummaryLabel}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#4B5563]">
                  <span>Tổng mệnh giá nạp</span>
                  <span className="tabular-nums font-semibold text-[#0D1117]">
                    {formatVnd(pricing.totalFaceValue)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#065F46]">
                  <span>Chiết khấu (-{pricing.discountPercent}%)</span>
                  <span className="tabular-nums font-semibold">
                    -{formatVnd(pricing.discountAmount)}
                  </span>
                </div>
                <div className="pt-2 border-t border-[#CBD5E1]/70 flex items-center justify-between">
                  <span className="font-bold text-[#0D1117]">Thực trả từ ví</span>
                  <span className="tabular-nums text-lg sm:text-xl font-bold text-[#C83717]">
                    {formatVnd(pricing.payableAmount)}
                  </span>
                </div>
              </div>
            </section>

            {/* 2. Thông tin tài khoản Zing & Full ID nhân vật (bắt buộc) */}
            <section aria-labelledby="topup-account-heading" className="space-y-3.5 pt-1 border-t border-[#EEF1F5]">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 id="topup-account-heading" className="text-sm sm:text-base font-bold text-[#0D1117]">
                    2. Thông tin tài khoản Zing &amp; Full ID nhân vật
                  </h2>
                  <p className="text-xs text-[#6B7280] mt-0.5">
                    Bắt buộc điền đúng tài khoản Zing, mật khẩu và toàn bộ dãy số ID nhân vật theo hình hướng dẫn.
                  </p>
                </div>
                <span className="shrink-0 inline-flex items-center px-2.5 py-1 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#0A58CA] text-xs font-semibold">
                  Cổng đăng nhập: Zing
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="topup-username" className="text-xs font-semibold text-[#0D1117] block mb-1.5">
                    Tài khoản Zing <span className="text-[#C81B3A]">*</span>
                  </label>
                  <input
                    id="topup-username"
                    name="topupUsername"
                    type="text"
                    autoComplete="username"
                    spellCheck={false}
                    required
                    value={username}
                    disabled={isGlobalProcessing}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      setFormError('');
                    }}
                    placeholder="Nhập tài khoản Zing..."
                    className="input-light w-full px-3 py-2.5 text-sm min-h-[44px]"
                  />
                </div>

                <div>
                  <label htmlFor="topup-password" className="text-xs font-semibold text-[#0D1117] block mb-1.5">
                    Mật khẩu Zing <span className="text-[#C81B3A]">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="topup-password"
                      name="topupPassword"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      spellCheck={false}
                      required
                      value={password}
                      disabled={isGlobalProcessing}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setFormError('');
                      }}
                      placeholder="Nhập mật khẩu Zing..."
                      className="input-light w-full pl-3 pr-10 py-2.5 text-sm min-h-[44px]"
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

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="topup-character-id" className="text-xs font-semibold text-[#0D1117]">
                    Full dãy số ID nhân vật <span className="text-[#C81B3A]">*</span>
                  </label>
                  <span className="text-[11px] font-medium text-[#C81B3A]">
                    Nhập đúng cả dãy số như khung khoanh đỏ
                  </span>
                </div>
                <input
                  id="topup-character-id"
                  name="characterId"
                  type="text"
                  spellCheck={false}
                  required
                  value={characterId}
                  disabled={isGlobalProcessing}
                  onChange={(e) => {
                    setCharacterId(e.target.value);
                    setFormError('');
                  }}
                  placeholder="VD: 11822382828471216-14926768"
                  className="input-light w-full px-3 py-2.5 text-sm font-mono tabular-nums min-h-[44px]"
                />
                <p className="text-[11px] text-[#6B7280] mt-1">
                  Không nhập tên nhân vật; vui lòng dán full dãy số ID dài gồm cả dấu gạch ngang nếu có.
                </p>
              </div>

              <div>
                <label htmlFor="topup-note" className="text-xs font-semibold text-[#0D1117] block mb-1.5">
                  Ghi chú (không bắt buộc)
                </label>
                <input
                  id="topup-note"
                  name="topupNote"
                  type="text"
                  value={note}
                  disabled={isGlobalProcessing}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="VD: Tên nhân vật để shop đối chiếu, mã bảo vệ nếu có..."
                  className="input-light w-full px-3 py-2.5 text-sm min-h-[44px]"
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

            <div className="pt-3 border-t border-[#EEF1F5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {currentUser ? (
                <div className="text-xs text-[#4B5563] space-y-0.5">
                  <p>
                    Số dư ví:{' '}
                    <strong className="tabular-nums text-[#0D8A5E]">{formatVnd(userBalance)}</strong>
                  </p>
                  {isInsufficientBalance && (
                    <p className="text-[#C81B3A] font-medium">
                      Chưa đủ tiền để thanh toán đơn này.{' '}
                      {typeof onGoDeposit === 'function' && (
                        <button
                          type="button"
                          onClick={onGoDeposit}
                          className="underline font-semibold hover:opacity-80"
                        >
                          Nạp thêm ngay
                        </button>
                      )}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-[#6B7280]">
                  Đăng nhập tài khoản shop để gửi đơn và theo dõi trạng thái nạp.
                </p>
              )}

              {currentUser ? (
                <button
                  type="submit"
                  disabled={isGlobalProcessing}
                  className="btn-ember-commerce rounded-full px-5 sm:px-6 py-2.5 text-[13px] sm:text-sm shrink-0"
                >
                  {isGlobalProcessing ? (
                    <>
                      <RefreshCw size={15} className="animate-spin" aria-hidden="true" />
                      <span>Đang tạo đơn...</span>
                    </>
                  ) : (
                    <span className="inline-flex flex-wrap items-center justify-center gap-x-1">
                      <span>Đặt đơn nạp Zingspeed Mobile</span>
                      <span className="tabular-nums whitespace-nowrap">· {formatVnd(pricing.payableAmount)}</span>
                    </span>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => typeof requireAuth === 'function' && requireAuth('login')}
                  className="btn-ember-commerce rounded-full px-5 sm:px-6 py-2.5 text-[13px] sm:text-sm shrink-0"
                >
                  <span className="inline-flex flex-wrap items-center justify-center gap-x-1">
                    <span>Đăng nhập để nạp Zingspeed Mobile</span>
                    <span className="tabular-nums whitespace-nowrap">· {formatVnd(pricing.payableAmount)}</span>
                  </span>
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Lịch sử đơn nạp Zingspeed Mobile của khách */}
        <section className="mt-10 pt-8 border-t border-[#E2E6ED]">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="text-base sm:text-lg font-semibold text-[#0D1117] flex items-center gap-2">
              <History size={17} className="text-[#0A58CA]" aria-hidden="true" />
              <span>Đơn nạp Zingspeed Mobile của bạn</span>
            </h2>
            <span className="px-3 py-0.5 rounded-full bg-[#EFF6FF] text-[#0A58CA] tabular-nums text-xs font-semibold shrink-0 whitespace-nowrap">
              {myTopupOrders.length} đơn
            </span>
          </div>

          <div className="bg-white border border-[#E2E6ED] rounded-2xl shadow-[0_2px_10px_rgba(13,17,23,0.04)] divide-y divide-[#EEF1F5] overflow-hidden">
            {myTopupOrders.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <p className="text-sm font-semibold text-[#0D1117]">Bạn chưa có đơn nạp Zingspeed Mobile nào.</p>
                <p className="text-xs text-[#6B7280] mt-1">Chọn gói nạp hoặc Nạp Point ở phía trên để hưởng chiết khấu 5%.</p>
              </div>
            ) : (
              myTopupOrders.map((req) => {
                const reqInfo = parseBoostRequestInfo(req.info);
                const isDone = req.status === 'Hoàn thành';
                const isActive = req.status === 'Đang nạp' || req.status === 'Đang cày';
                const isCancelled = req.status === 'Đã hủy';
                return (
                  <div
                    key={req.id}
                    className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F6F7F9] transition-colors duration-150"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-[#0D1117]">{req.boostingTitle}</span>
                        <span className="tabular-nums text-xs text-[#6B7280]">{req.date}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-xs text-[#4B5563]">
                        <span>
                          ID nhân vật:{' '}
                          <span className="font-mono font-semibold text-[#0D1117] break-all">
                            {reqInfo.characterId || '—'}
                          </span>
                        </span>
                        <span>
                          TK Zing: <span className="text-[#0D1117] font-medium">{reqInfo.username || '—'}</span>
                        </span>
                        {reqInfo.amount > 0 && (
                          <span className="tabular-nums">
                            Thực trả: <span className="text-[#C83717] font-semibold">{formatVnd(reqInfo.amount)}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center justify-between sm:justify-end gap-2">
                      {isCancelled && reqInfo.amount > 0 && (
                        <span className="text-xs text-[#0D8A5E] tabular-nums font-medium">
                          Đã hoàn +{formatVnd(reqInfo.amount)}
                        </span>
                      )}
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 ${
                          isDone
                            ? 'bg-[#EAF8F2] text-[#065F46]'
                            : isActive
                              ? 'bg-[#EFF6FF] text-[#0A58CA]'
                              : isCancelled
                                ? 'bg-[#FEF2F2] text-[#C81B3A]'
                                : 'bg-[#FEF6E6] text-[#8A4B00]'
                        }`}
                      >
                        {isDone ? (
                          <CheckCircle2 size={14} aria-hidden="true" />
                        ) : isActive ? (
                          <Zap size={14} aria-hidden="true" />
                        ) : isCancelled ? (
                          <RotateCcw size={14} aria-hidden="true" />
                        ) : (
                          <Clock size={14} aria-hidden="true" />
                        )}
                        <span>{req.status || 'Chờ xử lý'}</span>
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </main>

      {renderFooter()}
    </div>
  );
}
