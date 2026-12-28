import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  EyeOff,
  History,
  Minus,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { supabase } from '../supabaseClient';
import napGameIdGuideImg from '../assets/nap_game_id_guide.png';
import pack20Img from '../assets/topup-packs/pack_20.webp';
import packCrown30Img from '../assets/topup-packs/pack_crown_30.webp';
import pack50Img from '../assets/topup-packs/pack_50.webp';
import pack100Img from '../assets/topup-packs/pack_100.webp';
import pack200Img from '../assets/topup-packs/pack_200.webp';
import pack500Img from '../assets/topup-packs/pack_500.webp';
import pack1000Img from '../assets/topup-packs/pack_1000.webp';
import pack1500Img from '../assets/topup-packs/pack_1500.webp';
import { getRecordTime } from '../utils/shopHelpers';
import {
  DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT,
  GAME_TOPUP_GAMES,
  GAME_TOPUP_MAX_QUANTITY,
  GAME_TOPUP_MAX_STOCKPILE_POINTS,
  GAME_TOPUP_MIN_STOCKPILE_POINTS,
  GAME_TOPUP_PACKAGES,
  GAME_TOPUP_STOCKPILE_PRESETS,
  buildGameTopupHistoryEntries,
  buildGameTopupOrderTitle,
  calculateGameTopupPricing,
  calculateMultiPackageTopupPricing,
  getGameTopupOrderItems,
  parseTransactionAccDetails,
  resolveGameTopupPaymentState,
  sanitizePackageQuantity,
  sanitizeStockpilePoints,
  validateGameTopupInput,
} from '../utils/gameTopupHelpers';
import {
  VietQrBankAppsSection,
  VietQrSaveButton,
  useLocalVietQrImage,
} from '../components/VietQrQuickActions';

const BANK_NAMES = {
  '970416': 'ACB (Ngân hàng Á Châu)',
  '970452': 'KienlongBank (KLB)',
  '970436': 'Vietcombank',
  '970422': 'MBBank',
  '970415': 'VietinBank',
  '970418': 'BIDV',
  '970407': 'Techcombank',
  '970423': 'TPBank',
  '970432': 'VPBank',
};

const GUEST_ORDERS_STORAGE_KEY = 'shop_guest_game_topup_orders';

const loadGuestOrders = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(GUEST_ORDERS_STORAGE_KEY) || '[]');
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((o) => o && Number.isFinite(Number(o.orderCode)))
      .slice(0, 10)
      .map((o) => ({
        orderCode: Number(o.orderCode),
        reqId: String(o.reqId || `TOPUP_QR_${o.orderCode}`),
        packageTitle: String(o.packageTitle || ''),
        amount: Number(o.amount) || 0,
        characterId: String(o.characterId || ''),
        username: String(o.username || ''),
        date: String(o.date || ''),
        status: String(o.status || 'Chờ xử lý'),
      }));
  } catch {
    return [];
  }
};

const saveGuestOrders = (orders) => {
  try {
    localStorage.setItem(GUEST_ORDERS_STORAGE_KEY, JSON.stringify((orders || []).slice(0, 10)));
  } catch { /* ignore */ }
};

const formatTimer = (sec) => {
  const safe = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(safe / 60).toString().padStart(2, '0');
  const s = (safe % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
};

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
  transactionsDb = [],
  isGlobalProcessing = false,
  onSubmitOrder,
  requireAuth,
  onGoDeposit,
  showToast,
  copyToClipboard,
  sendAdminAlert,
  onQrTopupSuccess,
  onOpenHistory,
}) {
  const [topupMode, setTopupMode] = useState('package'); // 'package' | 'point'
  const [packageQuantities, setPackageQuantities] = useState({});
  const [stockpilePoints, setStockpilePoints] = useState('500');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [characterId, setCharacterId] = useState('');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');
  const [preferredMethod, setPreferredMethod] = useState('auto'); // 'auto' | 'wallet' | 'qr'
  const [isCreatingQr, setIsCreatingQr] = useState(false);
  const [payosData, setPayosData] = useState(null);
  const [payosTimeLeft, setPayosTimeLeft] = useState(600);
  const [qrSuccessData, setQrSuccessData] = useState(null);
  const [guestOrders, setGuestOrders] = useState(() => loadGuestOrders());
  const {
    qrImageSrc: topupQrImageSrc,
    isSavingQr: isSavingTopupQr,
    handleSaveQrImage: handleSaveTopupQrImage,
  } = useLocalVietQrImage(payosData);

  const safePointsValue = sanitizeStockpilePoints(stockpilePoints);

  const multiPricing = useMemo(
    () => calculateMultiPackageTopupPricing(packageQuantities, DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT),
    [packageQuantities]
  );

  const pricing =
    topupMode === 'point'
      ? calculateGameTopupPricing(
          safePointsValue * 1000,
          1,
          DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT
        )
      : multiPricing;

  const totalPoints =
    topupMode === 'point' ? safePointsValue : multiPricing.totalPoints;

  const selectedItems = topupMode === 'package' ? multiPricing.items : [];

  const selectedSummaryLabel =
    topupMode === 'point'
      ? `Nạp ${formatNumber(totalPoints)} Point`
      : multiPricing.totalQuantity > 0
        ? `${multiPricing.summaryText} · ${formatNumber(totalPoints)} Point`
        : 'Chưa chọn gói nạp nào';

  const paymentState = resolveGameTopupPaymentState({
    currentUser,
    payableAmount: pricing.payableAmount,
    preferredMethod,
  });

  const isBusy = isGlobalProcessing || isCreatingQr;

  const myHistoryEntries = useMemo(() => {
    if (!currentUser) return [];
    const entries = buildGameTopupHistoryEntries({
      boostingRequests,
      transactions: transactionsDb,
      currentUser,
    });
    return [...entries].sort((a, b) => getRecordTime(b) - getRecordTime(a));
  }, [boostingRequests, transactionsDb, currentUser]);

  const confirmCtxRef = useRef({});
  confirmCtxRef.current = {
    currentUser,
    payosData,
    showToast,
    sendAdminAlert,
    onQrTopupSuccess,
  };

  const resetFormAfterOrder = () => {
    setUsername('');
    setPassword('');
    setCharacterId('');
    setNote('');
    setPackageQuantities({});
  };

  // Kiểm tra trạng thái đơn khách vãng lai (chỉ 1 lượt khi mở trang)
  useEffect(() => {
    if (currentUser?.id || guestOrders.length === 0) return undefined;
    const codes = guestOrders.map((o) => o.orderCode).slice(0, 10);
    let cancelled = false;
    (async () => {
      try {
        const { data } = await supabase.functions.invoke('payos-create-payment', {
          body: { purpose: 'game_topup_status', orderCodes: codes },
        });
        if (cancelled || !data?.ok || !Array.isArray(data.items)) return;
        const mapByCode = new Map(data.items.map((it) => [Number(it.orderCode), it]));
        setGuestOrders((prev) => {
          const next = prev.map((o) => {
            const match = mapByCode.get(Number(o.orderCode));
            if (!match) return o;
            return {
              ...o,
              status: match.orderStatus || (match.paid ? 'Chờ xử lý' : o.status),
              packageTitle: match.packageTitle || o.packageTitle,
              date: match.date || o.date,
            };
          });
          saveGuestOrders(next);
          return next;
        });
      } catch { /* ignore */ }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id]);

  // Cuộn lên đầu trang khi mở mã QR PayOS để khách điện thoại thấy mã ngay
  useEffect(() => {
    if (payosData?.orderCode) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [payosData?.orderCode]);

  // Đếm ngược & tự động xác nhận thanh toán mã QR PayOS
  useEffect(() => {
    if (!payosData?.orderCode) return undefined;
    const orderCode = payosData.orderCode;
    const depOrderId = `PAYOS_${orderCode}`;
    const createdAtMs = Date.now();
    let handled = false;

    const timer = setInterval(() => {
      const rem = Math.max(0, 600 - Math.floor((Date.now() - createdAtMs) / 1000));
      setPayosTimeLeft(rem);
      if (rem === 0) {
        clearInterval(timer);
        setPayosData(null);
        confirmCtxRef.current.showToast?.('Mã QR đã hết hạn (10 phút). Vui lòng tạo lại đơn nếu chưa chuyển khoản.', 'error');
      }
    }, 1000);

    const markPaid = (statusInfo = {}) => {
      if (handled) return;
      handled = true;
      const ctx = confirmCtxRef.current;
      const pData = ctx.payosData || {};
      const paidAmount = Number(statusInfo.amount || pData.amount || 0);
      const reqId = String(statusInfo.reqId || pData.topupReqId || `TOPUP_QR_${orderCode}`);
      const pkgTitle = String(statusInfo.packageTitle || pData.packageTitle || pData.summaryLabel || '');
      const dateStr =
        String(statusInfo.date || '') ||
        new Date().toLocaleDateString('vi-VN') + ' ' + new Date().toLocaleTimeString('vi-VN');

      setQrSuccessData({
        orderCode,
        reqId,
        amount: paidAmount,
        packageTitle: pkgTitle,
        characterId: pData.characterId || '',
        username: pData.username || '',
        isLoggedIn: Boolean(ctx.currentUser?.id),
      });
      setPayosData(null);
      resetFormAfterOrder();

      if (ctx.currentUser?.id) {
        ctx.onQrTopupSuccess?.();
        ctx.showToast?.('Thanh toán QR thành công! Đơn đã được ghi vào lịch sử.', 'success');
      } else {
        setGuestOrders((prev) => {
          const filtered = prev.filter((o) => Number(o.orderCode) !== Number(orderCode));
          const next = [
            {
              orderCode: Number(orderCode),
              reqId,
              packageTitle: pkgTitle,
              amount: paidAmount,
              characterId: pData.characterId || '',
              username: pData.username || '',
              date: dateStr,
              status: statusInfo.orderStatus || 'Chờ xử lý',
            },
            ...filtered,
          ].slice(0, 10);
          saveGuestOrders(next);
          return next;
        });
        ctx.showToast?.('Thanh toán QR thành công! Shop đã nhận đơn và sẽ xử lý sớm nhất.', 'success');
      }

      ctx.sendAdminAlert?.(
        'NẠP ZINGSPEED MOBILE -5% (MÃ QR)',
        `${ctx.currentUser?.name ? `Khách ${ctx.currentUser.name}` : `Khách vãng lai (QR)`} đã thanh toán ${formatVnd(paidAmount)} · ${pkgTitle} · ID: ${pData.characterId || '—'}.`
      );
    };

    let ch = null;
    if (confirmCtxRef.current.currentUser?.id) {
      ch = supabase
        .channel(`game-topup-order-${orderCode}`)
        .on(
          'postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'deposit_requests', filter: `id=eq.${depOrderId}` },
          (payload) => {
            if (payload?.new?.status === 'Thành công') {
              markPaid({ amount: payload.new.amount });
            }
          }
        )
        .subscribe();
    }

    const poll = setInterval(async () => {
      try {
        const { data } = await supabase.functions.invoke('payos-create-payment', {
          body: { purpose: 'game_topup_status', orderCode },
        });
        if (data?.ok && data?.paid) {
          markPaid(data);
        }
      } catch { /* ignore */ }
    }, 4000);

    return () => {
      clearInterval(timer);
      clearInterval(poll);
      if (ch) supabase.removeChannel(ch);
    };
  }, [payosData?.orderCode]);

  const setPackageQty = (packId, rawValue) => {
    setPackageQuantities((prev) => {
      const next = { ...prev };
      const qty = sanitizePackageQuantity(rawValue);
      if (qty <= 0) {
        delete next[packId];
      } else {
        next[packId] = qty;
      }
      return next;
    });
    setFormError('');
  };

  const stepPackageQty = (packId, delta) => {
    setPackageQuantities((prev) => {
      const next = { ...prev };
      const current = sanitizePackageQuantity(prev[packId]);
      const updated = Math.max(0, Math.min(GAME_TOPUP_MAX_QUANTITY, current + delta));
      if (updated <= 0) {
        delete next[packId];
      } else {
        next[packId] = updated;
      }
      return next;
    });
    setFormError('');
  };

  const resetPackageSelections = () => {
    setPackageQuantities({});
    setFormError('');
  };

  const handleCopy = (value, label = 'thông tin') => {
    if (!value) return;
    if (typeof copyToClipboard === 'function') {
      copyToClipboard(String(value));
      return;
    }
    try {
      navigator.clipboard?.writeText(String(value));
      showToast?.(`Đã sao chép ${label}!`, 'success');
    } catch { /* ignore */ }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const validation = validateGameTopupInput({
      gameId: ACTIVE_GAME.id,
      mode: topupMode,
      packageQuantities: topupMode === 'package' ? packageQuantities : undefined,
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

    const activeQuantitiesMap =
      validation.mode === 'package'
        ? Object.fromEntries(validation.selectedItems.map((it) => [it.packageId, it.quantity]))
        : undefined;

    if (paymentState.effectiveMethod === 'wallet') {
      if (typeof onSubmitOrder !== 'function') return;
      const ok = await onSubmitOrder({
        gameId: ACTIVE_GAME.id,
        mode: validation.mode,
        packageQuantities: activeQuantitiesMap,
        packageId: validation.selectedPackage.id,
        faceValue: validation.selectedPackage.faceValue,
        quantity: validation.totalQuantity,
        stockpilePoints: validation.mode === 'point' ? validation.totalPoints : 0,
        loginMethod: FIXED_LOGIN_METHOD,
        username: username.trim(),
        password,
        characterId: validation.characterId,
        note: note.trim(),
        discountPercent: DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT,
      });

      if (ok) {
        resetFormAfterOrder();
      }
      return;
    }

    if (isBusy) return;
    setIsCreatingQr(true);
    setQrSuccessData(null);
    try {
      let headers;
      if (currentUser?.id) {
        const { data: sessionData } = await supabase.auth.getSession();
        const accessToken = sessionData?.session?.access_token;
        if (accessToken) {
          headers = { Authorization: `Bearer ${accessToken}` };
        }
      }

      const packageTitle = buildGameTopupOrderTitle({
        mode: validation.mode,
        packageName: validation.selectedPackage.name,
        items: validation.selectedItems,
        totalPoints: validation.totalPoints,
        totalFaceValue: validation.pricing.totalFaceValue,
        payableAmount: validation.pricing.payableAmount,
        discountPercent: validation.pricing.discountPercent,
        quantity: validation.totalQuantity,
      });

      const singleLegacyPayload =
        validation.mode === 'package' && validation.selectedItems.length === 1
          ? {
              packageId: validation.selectedItems[0].packageId,
              faceValue: validation.selectedItems[0].faceValue,
              quantity: validation.selectedItems[0].quantity,
            }
          : {};

      const { data, error } = await supabase.functions.invoke('payos-create-payment', {
        body: {
          purpose: 'game_topup',
          gameId: ACTIVE_GAME.id,
          mode: validation.mode,
          ...(validation.mode === 'package' ? { packageQuantities: activeQuantitiesMap } : {}),
          ...singleLegacyPayload,
          stockpilePoints: validation.mode === 'point' ? validation.totalPoints : 0,
          loginMethod: FIXED_LOGIN_METHOD,
          username: username.trim(),
          password,
          characterId: validation.characterId,
          note: note.trim(),
          returnUrl: `${window.location.origin}/nap-game`,
          cancelUrl: `${window.location.origin}/nap-game`,
        },
        ...(headers ? { headers } : {}),
      });

      if (error) {
        let errMsg = error.message;
        try {
          const errBody = await error.context?.json?.();
          if (errBody?.error) errMsg = errBody.error;
        } catch { /* ignore */ }
        if (typeof errMsg === 'string' && errMsg.includes('Missing required fields')) {
          errMsg = 'Chức năng thanh toán QR nạp game chưa được kích hoạt trên máy chủ. Vui lòng thử lại sau ít phút hoặc nạp qua Ví Shop.';
        }
        throw new Error(errMsg);
      }

      if (data?.error) {
        throw new Error(
          String(data.error).includes('Missing required fields')
            ? 'Chức năng thanh toán QR nạp game chưa được kích hoạt trên máy chủ. Vui lòng thử lại sau ít phút hoặc nạp qua Ví Shop.'
            : data.error
        );
      }

      if (!data?.orderCode || !data?.accountNumber || !data?.bin) {
        throw new Error('Không thể khởi tạo mã QR thanh toán. Vui lòng thử lại!');
      }

      if (Number(data.amount) !== validation.pricing.payableAmount) {
        throw new Error(
          'Số tiền QR máy chủ trả về chưa khớp (máy chủ PayOS cần cập nhật phiên bản mới). Vui lòng báo Admin hoặc thanh toán qua Ví Shop.'
        );
      }

      setPayosData({
        ...data,
        amount: Number(data.amount),
        packageTitle: String(data.packageTitle || packageTitle),
        summaryLabel: selectedSummaryLabel,
        username: username.trim(),
        characterId: validation.characterId,
      });
      setPayosTimeLeft(600);
      showToast?.('Đã tạo mã QR! Dùng App Ngân hàng hoặc MoMo quét để hoàn tất.', 'success');
    } catch (err) {
      const msg = err?.message || 'Lỗi tạo mã QR thanh toán, vui lòng thử lại!';
      setFormError(msg);
      showToast?.(msg, 'error');
    } finally {
      setIsCreatingQr(false);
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
          <aside className="order-2 lg:order-1 lg:col-span-4 bg-white border border-[#E2E6ED] rounded-2xl p-4 sm:p-5 shadow-[0_2px_10px_rgba(13,17,23,0.04)] space-y-4">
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
                <span>Hoàn 100% vào Ví Shop nếu đơn bị hủy (đối với khách đã đăng nhập); đơn QR khách vãng lai được shop hỗ trợ hoàn trực tiếp.</span>
              </div>
            </div>
          </aside>

          {/* Cột phải: Khung QR PayOS hoặc Form chọn 8 gói nạp / tích sẵn Point + thanh toán Ví / QR */}
          <div className="order-1 lg:order-2 lg:col-span-8 bg-white border border-[#E2E6ED] rounded-2xl p-4 sm:p-5 shadow-[0_2px_10px_rgba(13,17,23,0.04)] space-y-5">
            {qrSuccessData && (
              <div
                role="status"
                aria-live="polite"
                className="p-4 rounded-xl bg-[#EAF8F2] border border-[#A7F3D0] flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <CheckCircle2 size={18} className="text-[#0D8A5E] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-bold text-[#0D1117]">
                      Thanh toán QR thành công{' '}
                      <span className="tabular-nums text-[#0D8A5E]">{formatVnd(qrSuccessData.amount)}</span>
                    </p>
                    <p className="text-xs text-[#4B5563] leading-relaxed">
                      {qrSuccessData.packageTitle} · ID:{' '}
                      <strong className="font-mono text-[#0D1117] break-all">{qrSuccessData.characterId || '—'}</strong>. Shop đã nhận đơn và sẽ xử lý sớm nhất.
                    </p>
                    {qrSuccessData.isLoggedIn && typeof onOpenHistory === 'function' && (
                      <button
                        type="button"
                        onClick={onOpenHistory}
                        className="text-xs font-semibold text-[#0A58CA] hover:underline pt-0.5 inline-flex items-center gap-1"
                      >
                        <History size={13} aria-hidden="true" />
                        <span>Xem trong lịch sử giao dịch</span>
                      </button>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Đóng thông báo"
                  onClick={() => setQrSuccessData(null)}
                  className="w-7 h-7 flex items-center justify-center rounded-lg text-[#6B7280] hover:text-[#0D1117] hover:bg-white transition-colors shrink-0"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </div>
            )}

            {payosData ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 items-start py-2">
                <div className="order-1 flex flex-col items-center">
                  <div className="qr-preserve-light bg-white p-3 rounded-2xl border-2 border-[#E2E6ED] shadow-[0_4px_16px_rgba(13,17,23,0.06)] w-[212px] h-[212px] flex items-center justify-center">
                    <img
                      src={topupQrImageSrc}
                      alt="Mã QR chuyển khoản thanh toán nạp Zingspeed Mobile"
                      width={192}
                      height={192}
                      className="w-full h-full object-contain rounded-lg"
                    />
                  </div>
                  <div className="mt-3 px-3.5 py-1.5 rounded-full bg-[#FEF6E6] border border-[#FDE68A] text-[#8A4B00] font-semibold tabular-nums text-sm sm:text-base inline-flex items-center gap-2">
                    <Clock size={14} className="text-[#D9820B]" aria-hidden="true" />
                    <span>{formatTimer(payosTimeLeft)}</span>
                  </div>
                  <VietQrSaveButton
                    onClick={() => handleSaveTopupQrImage({ filePrefix: 'NapZing', showToast })}
                    isSaving={isSavingTopupQr}
                    className="mt-3"
                  />
                  <p className="text-[11px] text-[#6B7280] mt-2 text-center">
                    Đang chờ xác nhận chuyển khoản tự động…
                  </p>
                </div>

                <VietQrBankAppsSection
                  paymentData={payosData}
                  compact
                  className="order-2 md:order-3 md:col-span-2 pt-3 border-t border-[#E2E6ED]"
                />

                <div className="order-3 md:order-2 space-y-3 text-sm">
                  <h2 className="text-base font-semibold text-[#0D1117] flex items-center gap-2">
                    <QrCode size={18} className="text-[#0A58CA]" aria-hidden="true" />
                    <span>Quét mã QR để hoàn tất đơn</span>
                  </h2>
                  <div className="bg-[#EEF1F5]/70 border border-[#E2E6ED] rounded-xl divide-y divide-[#E2E6ED]">
                    <div className="px-3.5 py-2.5 flex justify-between gap-2">
                      <span className="text-[#6B7280] text-xs">Ngân hàng</span>
                      <span className="font-medium text-[#0D1117] text-right text-xs sm:text-sm">
                        {BANK_NAMES[payosData.bin] || payosData.bin}
                      </span>
                    </div>
                    <div className="px-3.5 py-2 flex justify-between items-center gap-2">
                      <span className="text-[#6B7280] text-xs shrink-0">Số TK</span>
                      <button
                        type="button"
                        aria-label="Sao chép số tài khoản"
                        onClick={() => handleCopy(payosData.accountNumber, 'số tài khoản')}
                        className="min-h-[36px] px-2.5 py-1 rounded-lg bg-white border border-[#E2E6ED] hover:border-[#0A58CA]/50 tabular-nums font-semibold text-[#0D8A5E] text-xs sm:text-sm inline-flex items-center gap-1.5 active:scale-[0.96] transition-[border-color,color,transform] duration-150"
                      >
                        <span>{payosData.accountNumber}</span>
                        <Copy size={13} className="shrink-0" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="px-3.5 py-2 flex justify-between items-center gap-2">
                      <span className="text-[#6B7280] text-xs shrink-0">Nội dung</span>
                      <button
                        type="button"
                        aria-label="Sao chép nội dung chuyển khoản"
                        onClick={() => handleCopy(payosData.description, 'nội dung chuyển khoản')}
                        className="min-h-[36px] max-w-[72%] px-2.5 py-1 rounded-lg bg-white border border-[#E2E6ED] hover:border-[#0A58CA]/50 tabular-nums font-semibold text-[#0D1117] text-xs sm:text-sm inline-flex items-center gap-1.5 active:scale-[0.96] transition-[border-color,color,transform] duration-150"
                      >
                        <span className="min-w-0 break-all text-left">{payosData.description}</span>
                        <Copy size={13} className="shrink-0" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="px-3.5 py-2.5 flex justify-between items-center gap-2">
                      <span className="text-[#4B5563] text-xs font-medium">Số tiền</span>
                      <span className="tabular-nums font-bold text-[#C83717] text-base">
                        {formatVnd(payosData.amount)}
                      </span>
                    </div>
                  </div>

                  <div className="bg-[#F6F7F9] border border-[#E2E6ED] rounded-xl px-3.5 py-2.5 text-xs text-[#4B5563] space-y-1">
                    <p>
                      Gói nạp: <strong className="text-[#0D1117]">{payosData.summaryLabel || payosData.packageTitle}</strong>
                    </p>
                    <p>
                      TK Zing: <strong className="text-[#0D1117] font-mono">{payosData.username}</strong>
                    </p>
                    <p>
                      ID nhân vật: <strong className="text-[#0D1117] font-mono break-all">{payosData.characterId}</strong>
                    </p>
                  </div>

                  <p className="text-xs text-[#4B5563] leading-relaxed">
                    Mở App Ngân hàng hoặc Ví MoMo quét mã để thanh toán. Giữ nguyên màn hình vài giây để hệ thống tự ghi nhận đơn nạp.
                  </p>
                  <button
                    type="button"
                    onClick={() => setPayosData(null)}
                    className="btn-surface-secondary rounded-full w-full text-xs"
                  >
                    Quay lại chỉnh sửa
                  </button>
                </div>
              </div>
            ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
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
                  disabled={isBusy}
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
                  disabled={isBusy}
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
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B7280]">
                    <span>
                      Bấm vào gói hoặc nhập số lượng ngay trên từng gói (tối đa{' '}
                      <strong className="text-[#0D1117] tabular-nums">{GAME_TOPUP_MAX_QUANTITY}</strong> / gói · chọn được nhiều gói).
                    </span>
                    {multiPricing.totalQuantity > 0 && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={resetPackageSelections}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#4B5563] hover:text-[#0D1117] px-2.5 py-1 rounded-lg border border-[#E2E6ED] bg-[#F6F7F9] transition-colors duration-150 shrink-0 disabled:opacity-50"
                      >
                        <RotateCcw size={12} aria-hidden="true" />
                        <span>Đặt lại</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {GAME_TOPUP_PACKAGES.map((pack) => {
                      const qty = sanitizePackageQuantity(packageQuantities[pack.id]);
                      const isSelected = qty > 0;
                      const unitCalc = calculateGameTopupPricing(
                        pack.faceValue,
                        1,
                        DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT
                      );
                      const imgSrc = PACKAGE_IMAGES[pack.id];
                      return (
                        <div
                          key={pack.id}
                          className={`flex flex-col rounded-xl border overflow-hidden transition-[background-color,border-color,box-shadow] duration-150 ${
                            isSelected
                              ? 'bg-[#FEF2F0] border-[#C83717] ring-2 ring-[#C83717]/25 shadow-sm'
                              : 'bg-[#F6F7F9] border-[#E2E6ED] hover:border-[#CBD5E1] hover:bg-white'
                          }`}
                        >
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => stepPackageQty(pack.id, 1)}
                            className="flex flex-col text-left w-full active:scale-[0.99] transition-transform duration-150 disabled:cursor-not-allowed"
                          >
                            <div className="relative w-full aspect-[600/377] bg-[#0B0D11] overflow-hidden shrink-0">
                              <img
                                src={imgSrc}
                                alt={`${pack.name} - ${pack.points} Point`}
                                className="w-full h-full object-cover select-none"
                              />
                              <span className="absolute top-1.5 right-1.5 text-[9.5px] sm:text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#C83717] text-white tabular-nums leading-none shadow-sm">
                                -{DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT}%
                              </span>
                            </div>
                            <div className="px-1.5 sm:px-2 pt-2 pb-1">
                              <span className="text-[11.5px] sm:text-xs font-bold text-[#0D1117] leading-tight block">
                                {pack.name}
                              </span>
                            </div>
                          </button>

                          <div className="px-1.5 sm:px-2 pb-2 pt-1 mt-auto flex items-center justify-between gap-1">
                            <div className="min-w-0 flex flex-col items-start gap-0.5 leading-tight">
                              <span className="text-[11px] sm:text-xs font-bold text-[#C83717] tabular-nums leading-tight truncate max-w-full">
                                {formatVnd(unitCalc.payableAmount)}
                              </span>
                              <span className="text-[9.5px] sm:text-[10px] text-[#6B7280] line-through tabular-nums leading-tight truncate max-w-full">
                                {formatVnd(pack.faceValue)}
                              </span>
                            </div>

                            <div className="shrink-0 flex items-center gap-0.5">
                              <button
                                type="button"
                                aria-label={`Giảm số lượng ${pack.name}`}
                                disabled={qty <= 0 || isBusy}
                                onClick={() => stepPackageQty(pack.id, -1)}
                                className="w-[22px] h-[22px] sm:w-6 sm:h-6 rounded-md border border-[#E2E6ED] bg-white text-[#0D1117] flex items-center justify-center hover:bg-[#EEF1F5] disabled:opacity-35 disabled:cursor-not-allowed transition-colors duration-150 active:scale-[0.95]"
                              >
                                <Minus size={11} aria-hidden="true" />
                              </button>
                              <input
                                id={`topup-qty-${pack.id}`}
                                name={`qty_${pack.id}`}
                                type="text"
                                inputMode="numeric"
                                pattern="[0-9]*"
                                maxLength={3}
                                aria-label={`Số lượng ${pack.name}`}
                                placeholder="0"
                                value={qty === 0 ? '' : String(qty)}
                                disabled={isBusy}
                                onFocus={(e) => e.target.select()}
                                onChange={(e) => {
                                  const digits = e.target.value.replace(/\D/g, '');
                                  setPackageQty(pack.id, digits);
                                }}
                                className={`w-[22px] sm:w-[26px] h-[22px] sm:h-6 bg-transparent border-0 p-0 text-center tabular-nums font-bold text-[11px] sm:text-xs rounded focus:outline-none focus:ring-1 focus:ring-[#C83717]/40 ${
                                  isSelected ? 'text-[#0D1117]' : 'text-[#6B7280]'
                                }`}
                              />
                              <button
                                type="button"
                                aria-label={`Tăng số lượng ${pack.name}`}
                                disabled={qty >= GAME_TOPUP_MAX_QUANTITY || isBusy}
                                onClick={() => stepPackageQty(pack.id, 1)}
                                className="w-[22px] h-[22px] sm:w-6 sm:h-6 rounded-md border border-[#E2E6ED] bg-white text-[#0D1117] flex items-center justify-center hover:bg-[#EEF1F5] disabled:opacity-35 disabled:cursor-not-allowed transition-colors duration-150 active:scale-[0.95]"
                              >
                                <Plus size={11} aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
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
                      disabled={isBusy}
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
                          disabled={isBusy}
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

              <div className="bg-[#EEF1F5]/75 border border-[#E2E6ED] rounded-xl px-4 py-3 space-y-2 text-xs sm:text-sm">
                <div className="flex items-center justify-between gap-2 text-[#4B5563]">
                  <span>Gói đã chọn</span>
                  <span className="font-semibold text-[#0D1117] text-right">
                    {selectedSummaryLabel}
                  </span>
                </div>
                {topupMode === 'package' && selectedItems.length > 0 && (
                  <div className="divide-y divide-[#CBD5E1]/60 border border-[#E2E6ED] rounded-lg bg-white overflow-hidden">
                    {selectedItems.map((it) => (
                      <div
                        key={it.packageId}
                        className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-[#0D1117]">{it.name}</span>{' '}
                          <span className="font-bold text-[#C83717] tabular-nums">× {it.quantity}</span>{' '}
                          <span className="text-[#6B7280] tabular-nums">({formatNumber(it.totalPoints)} Point)</span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={it.quantity >= GAME_TOPUP_MAX_QUANTITY || isBusy}
                            onClick={() => stepPackageQty(it.packageId, 10)}
                            className="px-1.5 py-0.5 rounded border border-[#E2E6ED] bg-[#F6F7F9] text-[11px] font-semibold text-[#0D1117] hover:bg-[#EEF1F5] tabular-nums disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            +10
                          </button>
                          <button
                            type="button"
                            disabled={it.quantity >= GAME_TOPUP_MAX_QUANTITY || isBusy}
                            onClick={() => stepPackageQty(it.packageId, 50)}
                            className="px-1.5 py-0.5 rounded border border-[#E2E6ED] bg-[#F6F7F9] text-[11px] font-semibold text-[#0D1117] hover:bg-[#EEF1F5] tabular-nums disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            +50
                          </button>
                          <span className="font-semibold text-[#0D1117] tabular-nums min-w-[74px] text-right">
                            {formatVnd(it.payableAmount)}
                          </span>
                          <button
                            type="button"
                            disabled={isBusy}
                            aria-label={`Bỏ chọn ${it.name}`}
                            onClick={() => setPackageQty(it.packageId, 0)}
                            className="w-6 h-6 rounded flex items-center justify-center text-[#6B7280] hover:text-[#C81B3A] hover:bg-[#FEF2F2] transition-colors duration-150"
                          >
                            <X size={13} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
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
                  <span className="font-bold text-[#0D1117]">
                    {paymentState.effectiveMethod === 'wallet' ? 'Thực trả từ Ví Shop' : 'Thực trả qua mã QR'}
                  </span>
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

            {/* 3. Chọn phương thức thanh toán & CTA */}
            <section aria-labelledby="topup-payment-heading" className="pt-3 border-t border-[#EEF1F5] space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="topup-payment-heading" className="text-sm sm:text-base font-bold text-[#0D1117]">
                  3. Phương thức thanh toán
                </h2>
                {paymentState.effectiveMethod === 'wallet' && (
                  <span className="text-xs text-[#065F46] font-medium tabular-nums">
                    Ví còn lại sau thanh toán: <strong>{formatVnd(paymentState.balanceAfter)}</strong>
                  </span>
                )}
              </div>

              {paymentState.showPaymentSelector ? (
                <div className="space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={!paymentState.canUseWallet || isBusy}
                      onClick={() => setPreferredMethod('wallet')}
                      className={`p-3 rounded-xl border text-left transition-colors duration-150 flex flex-col gap-1 ${
                        paymentState.effectiveMethod === 'wallet'
                          ? 'bg-[#EAF8F2] border-[#0D8A5E] ring-1 ring-[#0D8A5E]/25'
                          : paymentState.canUseWallet
                            ? 'bg-[#F6F7F9] border-[#E2E6ED] hover:border-[#0D8A5E]/50'
                            : 'bg-[#F6F7F9] border-[#E2E6ED] opacity-70 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#0D1117]">
                          <Wallet
                            size={15}
                            className={paymentState.effectiveMethod === 'wallet' ? 'text-[#0D8A5E]' : 'text-[#6B7280]'}
                            aria-hidden="true"
                          />
                          <span>Ví Shop</span>
                        </span>
                        {paymentState.effectiveMethod === 'wallet' && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#0D8A5E] text-white font-semibold leading-none">
                            Chọn
                          </span>
                        )}
                      </div>
                      <span className="text-xs tabular-nums font-semibold text-[#065F46]">
                        Dư: {formatVnd(paymentState.walletBalance)}
                      </span>
                      {paymentState.canUseWallet ? (
                        <span className="text-[11px] text-[#4B5563]">Trừ trực tiếp · Không cần quét QR</span>
                      ) : paymentState.isWalletEmpty ? (
                        <span className="text-[11px] text-[#C81B3A] font-medium">
                          Ví chưa có tiền · Dùng QR ngay
                        </span>
                      ) : (
                        <span className="text-[11px] text-[#C81B3A] font-medium tabular-nums">
                          Thiếu {formatVnd(paymentState.shortfall)} · Dùng QR ngay
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setPreferredMethod('qr')}
                      className={`p-3 rounded-xl border text-left transition-colors duration-150 flex flex-col gap-1 ${
                        paymentState.effectiveMethod === 'qr'
                          ? 'bg-[#EFF6FF] border-[#0A58CA] ring-1 ring-[#0A58CA]/25'
                          : 'bg-[#F6F7F9] border-[#E2E6ED] hover:border-[#0A58CA]/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#0D1117]">
                          <QrCode
                            size={15}
                            className={paymentState.effectiveMethod === 'qr' ? 'text-[#0A58CA]' : 'text-[#6B7280]'}
                            aria-hidden="true"
                          />
                          <span>Quét mã QR</span>
                        </span>
                        {paymentState.effectiveMethod === 'qr' && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#0A58CA] text-white font-semibold leading-none">
                            Chọn
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-semibold text-[#0A58CA]">Ngân hàng / MoMo</span>
                      <span className="text-[11px] text-[#4B5563]">Xác nhận tự động 24/7</span>
                    </button>
                  </div>

                  {!paymentState.canUseWallet && typeof onGoDeposit === 'function' && (
                    <div className="flex items-center justify-between gap-2 text-xs text-[#6B7280] px-1">
                      <span>
                        {paymentState.isWalletEmpty
                          ? 'Ví chưa có tiền — bạn vẫn thanh toán thẳng bằng mã QR ngay.'
                          : 'Số dư ví chưa đủ — hệ thống tự chuyển sang mã QR.'}
                      </span>
                      <button
                        type="button"
                        onClick={onGoDeposit}
                        className="text-[#0A58CA] font-semibold shrink-0 hover:underline"
                      >
                        Nạp thêm vào ví
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl px-3.5 py-2.5 text-xs text-[#0D1117]">
                  <div className="flex items-center gap-2 min-w-0">
                    <QrCode size={16} className="text-[#0A58CA] shrink-0" aria-hidden="true" />
                    <span>
                      Thanh toán trực tiếp bằng <strong className="font-semibold">mã QR (Ngân hàng / MoMo)</strong> — không cần đăng nhập.
                    </span>
                  </div>
                  {typeof requireAuth === 'function' && (
                    <button
                      type="button"
                      onClick={() => requireAuth('login')}
                      className="text-[#0A58CA] font-semibold hover:underline shrink-0"
                    >
                      Đăng nhập để dùng Ví Shop
                    </button>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={isBusy}
                className={
                  paymentState.effectiveMethod === 'wallet'
                    ? 'btn-mint-success rounded-full w-full min-h-[46px] px-5 sm:px-6 py-2.5 text-[13px] sm:text-sm'
                    : 'btn-ember-commerce rounded-full w-full min-h-[46px] px-5 sm:px-6 py-2.5 text-[13px] sm:text-sm'
                }
              >
                {isBusy ? (
                  <>
                    <RefreshCw size={16} className="animate-spin" aria-hidden="true" />
                    <span>
                      {paymentState.effectiveMethod === 'wallet' ? 'Đang thanh toán bằng Ví Shop...' : 'Đang tạo mã QR...'}
                    </span>
                  </>
                ) : pricing.payableAmount <= 0 ? (
                  <span className="inline-flex flex-wrap items-center justify-center gap-x-1.5">
                    <span>Chọn gói nạp để thanh toán</span>
                  </span>
                ) : paymentState.effectiveMethod === 'wallet' ? (
                  <span className="inline-flex flex-wrap items-center justify-center gap-x-1.5">
                    <Wallet size={16} aria-hidden="true" />
                    <span>Thanh toán bằng Ví Shop</span>
                    <span className="tabular-nums whitespace-nowrap">· {formatVnd(pricing.payableAmount)}</span>
                  </span>
                ) : (
                  <span className="inline-flex flex-wrap items-center justify-center gap-x-1.5">
                    <QrCode size={16} aria-hidden="true" />
                    <span>Thanh toán bằng mã QR</span>
                    <span className="tabular-nums whitespace-nowrap">· {formatVnd(pricing.payableAmount)}</span>
                  </span>
                )}
              </button>
            </section>
          </form>
            )}
          </div>
        </div>

        {/* Lịch sử đơn nạp Zingspeed Mobile của khách */}
        <section className="mt-10 pt-8 border-t border-[#E2E6ED]">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="text-base sm:text-lg font-semibold text-[#0D1117] flex items-center gap-2">
              <History size={17} className="text-[#0A58CA]" aria-hidden="true" />
              <span>Đơn nạp Zingspeed Mobile của bạn</span>
            </h2>
            <div className="flex items-center gap-2">
              <span className="px-3 py-0.5 rounded-full bg-[#EFF6FF] text-[#0A58CA] tabular-nums text-xs font-semibold shrink-0 whitespace-nowrap">
                {currentUser ? myHistoryEntries.length : guestOrders.length} {currentUser ? 'mục' : 'đơn'}
              </span>
              {currentUser && typeof onOpenHistory === 'function' && (
                <button
                  type="button"
                  onClick={onOpenHistory}
                  className="text-xs font-semibold text-[#0A58CA] hover:underline whitespace-nowrap"
                >
                  Xem lịch sử giao dịch
                </button>
              )}
            </div>
          </div>

          <div className="bg-white border border-[#E2E6ED] rounded-2xl shadow-[0_2px_10px_rgba(13,17,23,0.04)] divide-y divide-[#EEF1F5] overflow-hidden">
            {currentUser ? (
              myHistoryEntries.length === 0 ? (
                <div className="px-4 py-10 text-center">
                  <p className="text-sm font-semibold text-[#0D1117]">Bạn chưa có đơn nạp Zingspeed Mobile nào.</p>
                  <p className="text-xs text-[#6B7280] mt-1">Chọn gói nạp hoặc Nạp Point ở phía trên để hưởng chiết khấu 5%.</p>
                </div>
              ) : (
                myHistoryEntries.map((entry) => {
                  if (entry.kind === 'refund') {
                    const tx = entry.tx;
                    return (
                      <div
                        key={`refund-${entry.id}`}
                        className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#EAF8F2]/40 hover:bg-[#EAF8F2]/70 transition-colors duration-150"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-medium text-[#0D1117]">{tx.action}</span>
                            <span className="px-2 py-0.5 rounded-full bg-[#EAF8F2] border border-[#A7F3D0] text-[#065F46] text-[11px] font-semibold">
                              Hoàn tiền về ví
                            </span>
                          </div>
                          <p className="tabular-nums text-xs text-[#6B7280] mt-1">{tx.date}</p>
                        </div>
                        <div className="shrink-0 flex sm:flex-col items-center sm:items-end justify-between gap-1.5">
                          <span className="tabular-nums text-sm font-semibold text-[#0D8A5E]">
                            +{formatVnd(entry.amount)}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full bg-[#EAF8F2] text-[#065F46] text-xs font-semibold inline-flex items-center gap-1.5">
                            <RotateCcw size={13} aria-hidden="true" />
                            <span>{tx.status || 'Thành công'}</span>
                          </span>
                          {entry.balanceAfter !== undefined && (
                            <span className="text-xs text-[#6B7280]">
                              Ví: <span className="tabular-nums font-medium text-[#0D8A5E]">{formatVnd(entry.balanceAfter)}</span>
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  }

                  if (entry.kind === 'payment_only') {
                    const tx = entry.tx;
                    const payDetails = entry.accDetails || {};
                    const isQr = payDetails.paymentMethod === 'qr';
                    const isDone = tx.status === 'Hoàn thành' || tx.status === 'Thành công';
                    const isActive = tx.status === 'Đang nạp' || tx.status === 'Đang cày';
                    const isCancelled = tx.status === 'Đã hủy';
                    return (
                      <div
                        key={`pay-${entry.id}`}
                        className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F6F7F9] transition-colors duration-150"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-medium text-[#0D1117]">{tx.action}</span>
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${isQr ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#0A58CA]' : 'bg-[#EAF8F2] border-[#A7F3D0] text-[#065F46]'}`}>
                              {isQr ? 'Mã QR' : 'Ví Shop'}
                            </span>
                          </div>
                          <p className="tabular-nums text-xs text-[#6B7280] mt-1">{tx.date}</p>
                        </div>
                        <div className="shrink-0 flex sm:flex-col items-center sm:items-end justify-between gap-1.5">
                          <span className="tabular-nums text-sm font-semibold text-[#C83717]">
                            -{formatVnd(Math.abs(Number(tx.amount) || 0))}
                          </span>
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
                            <span>{tx.status || 'Chờ xử lý'}</span>
                          </span>
                        </div>
                      </div>
                    );
                  }

                  const req = entry.req;
                  const reqInfo = entry.info || {};
                  const orderItems = getGameTopupOrderItems(reqInfo);
                  const payDetails = parseTransactionAccDetails(entry.paymentTx?.accDetails);
                  const isQr = entry.paymentMethod === 'qr';
                  const isDone = req.status === 'Hoàn thành';
                  const isActive = req.status === 'Đang nạp' || req.status === 'Đang cày';
                  const isCancelled = req.status === 'Đã hủy';
                  const refundAmount = entry.refundTx
                    ? Math.abs(Number(entry.refundTx.amount) || 0)
                    : (Number(reqInfo.amount) || 0);
                  return (
                    <div
                      key={req.id}
                      className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F6F7F9] transition-colors duration-150"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-[#0D1117]">{req.boostingTitle}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${isQr ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#0A58CA]' : 'bg-[#EAF8F2] border-[#A7F3D0] text-[#065F46]'}`}>
                            {isQr ? 'Mã QR' : 'Ví Shop'}
                          </span>
                          <span className="tabular-nums text-xs text-[#6B7280]">{req.date}</span>
                        </div>
                        {orderItems.length > 1 && (
                          <div className="flex flex-wrap gap-1.5 mt-1.5">
                            {orderItems.map((it) => (
                              <span
                                key={it.packageId || it.name}
                                className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#EEF1F5] border border-[#E2E6ED] text-[11px] font-medium text-[#0D1117] tabular-nums"
                              >
                                {it.name} × {it.quantity}
                              </span>
                            ))}
                          </div>
                        )}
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
                        </div>
                      </div>

                      <div className="shrink-0 flex sm:flex-col items-center sm:items-end justify-between gap-1.5">
                        {Number(reqInfo.amount) > 0 && (
                          <span className="tabular-nums text-sm font-semibold text-[#C83717]">
                            -{formatVnd(reqInfo.amount)}
                          </span>
                        )}
                        {isCancelled && (entry.refundTx || refundAmount > 0) && (
                          <span className="text-xs text-[#0D8A5E] tabular-nums font-medium">
                            Đã hoàn +{formatVnd(refundAmount)} về ví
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
                        {payDetails.balanceAfter !== undefined && (
                          <span className="text-xs text-[#6B7280]">
                            Ví: <span className="tabular-nums font-medium text-[#0D8A5E]">{formatVnd(payDetails.balanceAfter)}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )
            ) : guestOrders.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <p className="text-sm font-semibold text-[#0D1117]">Bạn chưa có đơn nạp QR nào trên thiết bị này.</p>
                <p className="text-xs text-[#6B7280] mt-1">
                  Bạn có thể thanh toán trực tiếp bằng mã QR không cần đăng nhập; đơn đã thanh toán sẽ lưu tạm ngay tại đây để tiện theo dõi.
                </p>
              </div>
            ) : (
              guestOrders.map((o) => {
                const isDone = o.status === 'Hoàn thành';
                const isActive = o.status === 'Đang nạp' || o.status === 'Đang cày';
                const isCancelled = o.status === 'Đã hủy';
                return (
                  <div
                    key={o.orderCode}
                    className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F6F7F9] transition-colors duration-150"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-[#0D1117]">{o.packageTitle}</span>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold border bg-[#EFF6FF] border-[#BFDBFE] text-[#0A58CA]">
                          Mã QR
                        </span>
                        <span className="tabular-nums text-xs text-[#6B7280]">{o.date}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-xs text-[#4B5563]">
                        <span>
                          ID nhân vật:{' '}
                          <span className="font-mono font-semibold text-[#0D1117] break-all">
                            {o.characterId || '—'}
                          </span>
                        </span>
                        <span>
                          TK Zing: <span className="text-[#0D1117] font-medium">{o.username || '—'}</span>
                        </span>
                      </div>
                    </div>
                    <div className="shrink-0 flex sm:flex-col items-center sm:items-end justify-between gap-1.5">
                      {o.amount > 0 && (
                        <span className="tabular-nums text-sm font-semibold text-[#C83717]">
                          -{formatVnd(o.amount)}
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
                        <span>{o.status || 'Chờ xử lý'}</span>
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
