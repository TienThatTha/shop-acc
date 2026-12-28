import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Clock,
  Copy,
  Download,
  QrCode,
  Smartphone,
  Wallet,
  X,
} from 'lucide-react';
import { supabase } from '../supabaseClient';
import {
  POPULAR_VIETQR_APPS,
  buildVietQrDeeplink,
  buildVietQrImageUrl,
} from '../utils/donatePaymentHelpers';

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

const formatVnd = (amount) => `${new Intl.NumberFormat('vi-VN').format(Number(amount) || 0)}đ`;

const formatTimer = (sec) => {
  const safe = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(safe / 60).toString().padStart(2, '0');
  const s = (safe % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
};

export function DirectPaymentMethodSelector({
  paymentState,
  preferredMethod = 'auto',
  onSelectMethod,
  onGoDeposit,
  payableAmount = 0,
  disabled = false,
  compact = false,
}) {
  if (!paymentState?.showWalletOption) {
    return null;
  }

  const showRemaining =
    paymentState.effectiveMethod === 'wallet' && Number(payableAmount) > 0;
  const isQrSelected = paymentState.effectiveMethod === 'qr';
  const isWalletSelected = paymentState.effectiveMethod === 'wallet';
  const isHybridSelected = paymentState.effectiveMethod === 'hybrid';
  const showHybridMode = Boolean(paymentState.canUseHybrid);

  return (
    <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#4B5563]">Phương thức thanh toán</span>
        {preferredMethod === 'qr' && (paymentState.canUseWallet || showHybridMode) && (
          <span className="text-[11px] text-[#0A58CA] font-medium">Đang chọn QR</span>
        )}
      </div>

      {showHybridMode ? (
        <div className={compact ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-1 sm:grid-cols-2 gap-2.5'}>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onSelectMethod?.('hybrid')}
            className={`min-h-[44px] ${compact ? 'p-2.5' : 'p-3'} rounded-xl border text-left transition-colors duration-150 flex flex-col gap-0.5 ${
              isHybridSelected
                ? 'bg-[#EAF8F2] border-[#0D8A5E] ring-1 ring-[#0D8A5E]/25'
                : 'bg-[#F6F7F9] border-[#E2E6ED] hover:border-[#0D8A5E]/50'
            }`}
          >
            <div className="flex items-center justify-between gap-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0D1117]">
                <Wallet
                  size={14}
                  className={isHybridSelected ? 'text-[#0D8A5E]' : 'text-[#6B7280]'}
                  aria-hidden="true"
                />
                <span>Kết hợp Ví + QR</span>
              </span>
              {isHybridSelected && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#0D8A5E] text-white font-semibold leading-none">
                  Chọn
                </span>
              )}
            </div>
            <span className="text-[11px] tabular-nums font-semibold text-[#065F46]">
              Trừ ví: {formatVnd(paymentState.hybridWalletAmount)}
            </span>
            <span className="text-[10px] tabular-nums text-[#4B5563]">
              Quét QR: {formatVnd(paymentState.hybridQrAmount)}
            </span>
          </button>

          <button
            type="button"
            disabled={disabled}
            onClick={() => onSelectMethod?.('qr')}
            className={`min-h-[44px] ${compact ? 'p-2.5' : 'p-3'} rounded-xl border text-left transition-colors duration-150 flex flex-col gap-0.5 ${
              isQrSelected
                ? 'bg-[#EFF6FF] border-[#0A58CA] ring-1 ring-[#0A58CA]/25'
                : 'bg-[#F6F7F9] border-[#E2E6ED] hover:border-[#0A58CA]/50'
            }`}
          >
            <div className="flex items-center justify-between gap-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0D1117]">
                <QrCode
                  size={14}
                  className={isQrSelected ? 'text-[#0A58CA]' : 'text-[#6B7280]'}
                  aria-hidden="true"
                />
                <span>Chỉ quét mã QR</span>
              </span>
              {isQrSelected && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#0A58CA] text-white font-semibold leading-none">
                  Chọn
                </span>
              )}
            </div>
            <span className="text-[11px] tabular-nums font-semibold text-[#0A58CA]">
              Quét đủ {formatVnd(payableAmount)}
            </span>
            <span className="text-[10px] text-[#4B5563]">Giữ nguyên số dư ví</span>
          </button>
        </div>
      ) : (
        <div className={compact ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-1 sm:grid-cols-2 gap-2.5'}>
          <button
            type="button"
            disabled={!paymentState.canUseWallet || disabled}
            onClick={() => onSelectMethod?.('wallet')}
            className={`min-h-[44px] ${compact ? 'p-2.5' : 'p-3'} rounded-xl border text-left transition-colors duration-150 flex flex-col gap-0.5 ${
              isWalletSelected
                ? 'bg-[#EAF8F2] border-[#0D8A5E] ring-1 ring-[#0D8A5E]/25'
                : paymentState.canUseWallet
                  ? 'bg-[#F6F7F9] border-[#E2E6ED] hover:border-[#0D8A5E]/50'
                  : 'bg-[#F6F7F9] border-[#E2E6ED] opacity-65 cursor-not-allowed'
            }`}
          >
            <div className="flex items-center justify-between gap-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0D1117]">
                <Wallet
                  size={14}
                  className={isWalletSelected ? 'text-[#0D8A5E]' : 'text-[#6B7280]'}
                  aria-hidden="true"
                />
                <span>Ví Shop</span>
              </span>
              {isWalletSelected && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#0D8A5E] text-white font-semibold leading-none">
                  Chọn
                </span>
              )}
            </div>
            <span className="text-[11px] tabular-nums font-semibold text-[#065F46]">
              Dư: {formatVnd(paymentState.walletBalance)}
            </span>
            {paymentState.canUseWallet ? (
              <span className="text-[10px] text-[#4B5563]">Trừ trực tiếp · Không cần QR</span>
            ) : (
              <span className="text-[10px] text-[#C81B3A] font-medium tabular-nums">
                {paymentState.shortfall > 0 ? `Thiếu ${formatVnd(paymentState.shortfall)}` : 'Chưa đủ số dư'}
              </span>
            )}
          </button>

          <button
            type="button"
            disabled={disabled}
            onClick={() => onSelectMethod?.('qr')}
            className={`min-h-[44px] ${compact ? 'p-2.5' : 'p-3'} rounded-xl border text-left transition-colors duration-150 flex flex-col gap-0.5 ${
              isQrSelected
                ? 'bg-[#EFF6FF] border-[#0A58CA] ring-1 ring-[#0A58CA]/25'
                : 'bg-[#F6F7F9] border-[#E2E6ED] hover:border-[#0A58CA]/50'
            }`}
          >
            <div className="flex items-center justify-between gap-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0D1117]">
                <QrCode
                  size={14}
                  className={isQrSelected ? 'text-[#0A58CA]' : 'text-[#6B7280]'}
                  aria-hidden="true"
                />
                <span>Quét mã QR</span>
              </span>
              {isQrSelected && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#0A58CA] text-white font-semibold leading-none">
                  Chọn
                </span>
              )}
            </div>
            <span className="text-[11px] font-semibold text-[#0A58CA]">Ngân hàng / MoMo</span>
            <span className="text-[10px] text-[#4B5563]">Xác nhận tự động 24/7</span>
          </button>
        </div>
      )}

      {isHybridSelected ? (
        <p className="text-[11px] text-[#065F46] font-medium flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 px-1">
          <span className="tabular-nums">
            Trừ {formatVnd(paymentState.hybridWalletAmount)} từ Ví + Quét QR {formatVnd(paymentState.hybridQrAmount)}
          </span>
          <span className="tabular-nums shrink-0 text-[#4B5563]">
            Ví còn lại: <strong className="text-[#065F46]">{formatVnd(paymentState.balanceAfter)}</strong>
          </span>
        </p>
      ) : showRemaining ? (
        <p className="text-[11px] text-[#065F46] font-medium flex items-center justify-between gap-2 px-1">
          <span>Trừ trực tiếp Ví Shop — không cần quét QR</span>
          <span className="tabular-nums shrink-0">Còn lại: {formatVnd(paymentState.balanceAfter)}</span>
        </p>
      ) : !paymentState.canUseWallet && !showHybridMode && paymentState.shortfall > 0 && typeof onGoDeposit === 'function' ? (
        <div className="flex items-center justify-between gap-2 px-1 text-[11px] text-[#6B7280]">
          <span>Số dư ví chưa đủ — hệ thống tự chuyển sang mã QR.</span>
          <button
            type="button"
            onClick={onGoDeposit}
            className="text-[#0A58CA] font-semibold shrink-0 hover:underline"
          >
            Nạp ví
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function DirectQrCheckoutModal({
  qrSession,
  onClose,
  onPaid,
  showToast,
  copyToClipboard,
}) {
  const [localQrPngUrl, setLocalQrPngUrl] = useState('');
  const [timeLeft, setTimeLeft] = useState(600);
  const [isSavingQr, setIsSavingQr] = useState(false);
  const [failedBankLogos, setFailedBankLogos] = useState({});

  const callbacksRef = useRef({});
  callbacksRef.current = { onClose, onPaid, showToast };

  const vietQrImageUrl = useMemo(() => {
    if (!qrSession) return '';
    return buildVietQrImageUrl({
      bin: qrSession.bin,
      accountNumber: qrSession.accountNumber,
      amount: qrSession.amount,
      description: qrSession.description,
      accountName: qrSession.accountName,
    });
  }, [qrSession]);

  useEffect(() => {
    let cancelled = false;
    if (!qrSession?.qrCode) {
      setLocalQrPngUrl('');
      return () => { cancelled = true; };
    }
    QRCode.toDataURL(String(qrSession.qrCode), {
      width: 640,
      margin: 3,
      errorCorrectionLevel: 'M',
      color: { dark: '#0D1117', light: '#FFFFFF' },
    })
      .then((dataUrl) => {
        if (!cancelled) setLocalQrPngUrl(dataUrl);
      })
      .catch(() => {
        if (!cancelled) setLocalQrPngUrl('');
      });
    return () => { cancelled = true; };
  }, [qrSession?.qrCode]);

  useEffect(() => {
    if (!qrSession?.orderCode) return undefined;
    const orderCode = qrSession.orderCode;
    const depOrderId = `PAYOS_${orderCode}`;
    const createdAtMs = Date.now();
    let handled = false;
    setTimeLeft(600);

    const checkOrderStatus = async () => {
      if (handled) return;
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const accessToken = sessionData?.session?.access_token;
        if (qrSession.purpose === 'buy_account' && !accessToken) return;
        const { data } = await supabase.functions.invoke('payos-create-payment', {
          body: { purpose: 'direct_order_status', orderCode },
          ...(accessToken ? { headers: { Authorization: `Bearer ${accessToken}` } } : {}),
        });
        if (!handled && data?.ok && data?.paid) {
          handled = true;
          callbacksRef.current.onPaid?.(data);
        }
      } catch {
        // Ignore transient poll errors
      }
    };

    const timer = setInterval(() => {
      const rem = Math.max(0, 600 - Math.floor((Date.now() - createdAtMs) / 1000));
      setTimeLeft(rem);
      if (rem === 0) {
        clearInterval(timer);
        if (!handled) {
          callbacksRef.current.showToast?.(
            'Mã QR đã hết hạn (10 phút). Vui lòng tạo lại đơn nếu chưa chuyển khoản.',
            'error'
          );
          callbacksRef.current.onClose?.();
        }
      }
    }, 1000);

    let ch = null;
    if (qrSession.isLoggedIn) {
      ch = supabase
        .channel(`direct-qr-order-${orderCode}`)
        .on(
          'postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'deposit_requests', filter: `id=eq.${depOrderId}` },
          (payload) => {
            const nextStatus = payload?.new?.status;
            if (nextStatus === 'Thành công' || nextStatus === 'Đã hoàn ví') {
              checkOrderStatus();
            }
          }
        )
        .subscribe();
    }

    const poll = setInterval(checkOrderStatus, 3500);

    return () => {
      clearInterval(timer);
      clearInterval(poll);
      if (ch) supabase.removeChannel(ch);
    };
  }, [qrSession?.orderCode, qrSession?.isLoggedIn, qrSession?.purpose]);

  if (!qrSession) return null;

  const handleCopy = (value, label = 'thông tin') => {
    if (!value) return;
    if (typeof copyToClipboard === 'function') {
      copyToClipboard(String(value));
      return;
    }
    try {
      navigator.clipboard?.writeText(String(value));
      showToast?.(`Đã sao chép ${label}!`, 'success');
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleSaveQrImage = async () => {
    if ((!localQrPngUrl && !vietQrImageUrl) || isSavingQr) return;
    setIsSavingQr(true);
    try {
      if (localQrPngUrl) {
        const res = await fetch(localQrPngUrl);
        const pngBlob = await res.blob();
        const fileName = `QR-${qrSession.purpose || 'order'}-${qrSession.orderCode || qrSession.amount || 'pay'}.png`;
        const objUrl = URL.createObjectURL(pngBlob);
        const link = document.createElement('a');
        link.href = objUrl;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
        showToast?.('Đã lưu ảnh QR! Mở App Ngân hàng hoặc MoMo chọn Quét QR → Chọn ảnh từ thư viện.', 'success');
        return;
      }
      window.open(vietQrImageUrl, '_blank', 'noopener,noreferrer');
      showToast?.('Nhấn giữ vào ảnh QR vừa mở để lưu về máy nhé!', 'info');
    } catch {
      if (vietQrImageUrl) {
        window.open(vietQrImageUrl, '_blank', 'noopener,noreferrer');
      }
      showToast?.('Nhấn giữ vào ảnh QR vừa mở để lưu về máy nhé!', 'info');
    } finally {
      setIsSavingQr(false);
    }
  };

  const metaRows = Array.isArray(qrSession.metaRows) ? qrSession.metaRows : [];

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center p-2.5 sm:p-4 bg-[#0B0D11]/75">
      <div className="w-full max-w-2xl bg-white border border-[#E2E6ED] rounded-2xl modal-enter overflow-hidden max-h-[92dvh] flex flex-col shadow-2xl text-[#0D1117]">
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#E2E6ED] bg-[#F6F7F9] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <QrCode size={18} className="text-[#0A58CA] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-[#0D1117] truncate">
                {qrSession.title || 'Thanh toán bằng mã QR'}
              </h3>
              {qrSession.subtitle && (
                <p className="text-[11px] text-[#6B7280] truncate">{qrSession.subtitle}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="px-2.5 py-1 rounded-full bg-[#FEF6E6] border border-[#FDE68A] text-[#8A4B00] font-semibold tabular-nums text-xs inline-flex items-center gap-1">
              <Clock size={12} className="text-[#D9820B]" aria-hidden="true" />
              <span>{formatTimer(timeLeft)}</span>
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#EEF1F5] hover:bg-[#E2E6ED] text-[#4B5563] hover:text-[#0D1117] transition-colors duration-150"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto custom-scrollbar space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 items-start">
            <div className="flex flex-col items-center">
              <div className="qr-preserve-light bg-white p-2.5 rounded-2xl border-2 border-[#E2E6ED] shadow-[0_4px_16px_rgba(13,17,23,0.06)] w-[196px] h-[196px] sm:w-[216px] sm:h-[216px] flex items-center justify-center">
                <img
                  src={localQrPngUrl || vietQrImageUrl}
                  alt="Mã QR chuyển khoản thanh toán"
                  width={200}
                  height={200}
                  className="w-full h-full object-contain rounded-lg"
                />
              </div>
              <button
                type="button"
                onClick={handleSaveQrImage}
                disabled={isSavingQr}
                className="mt-3 min-h-[44px] w-full max-w-[220px] px-4 py-2 rounded-xl bg-[#0A58CA] hover:bg-[#0847A6] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-[background-color,transform] duration-150"
              >
                <Download size={16} className="shrink-0" aria-hidden="true" />
                <span>{isSavingQr ? 'Đang lưu ảnh…' : 'Lưu ảnh QR'}</span>
              </button>
              <p className="text-[11px] text-[#6B7280] mt-2 text-center">
                Đang chờ xác nhận chuyển khoản tự động…
              </p>
            </div>

            <div className="space-y-3 text-sm">
              <div className="bg-[#EEF1F5]/70 border border-[#E2E6ED] rounded-xl divide-y divide-[#E2E6ED]">
                <div className="px-3.5 py-2.5 flex justify-between items-center gap-2">
                  <span className="text-[#6B7280] text-xs shrink-0">Ngân hàng</span>
                  <span className="font-medium text-[#0D1117] text-right text-xs sm:text-sm">
                    {BANK_NAMES[qrSession.bin] || qrSession.bin}
                  </span>
                </div>
                <div className="px-3.5 py-2 flex justify-between items-center gap-2">
                  <span className="text-[#6B7280] text-xs shrink-0">Số TK</span>
                  <button
                    type="button"
                    aria-label="Sao chép số tài khoản"
                    onClick={() => handleCopy(qrSession.accountNumber, 'số tài khoản')}
                    className="min-h-[36px] px-2.5 py-1 rounded-lg bg-white border border-[#E2E6ED] hover:border-[#0A58CA]/50 tabular-nums font-semibold text-[#0D8A5E] text-xs sm:text-sm inline-flex items-center gap-1.5 active:scale-[0.97] transition-[border-color,transform] duration-150"
                  >
                    <span>{qrSession.accountNumber}</span>
                    <Copy size={13} className="shrink-0" aria-hidden="true" />
                  </button>
                </div>
                <div className="px-3.5 py-2 flex justify-between items-center gap-2">
                  <span className="text-[#6B7280] text-xs shrink-0">Nội dung</span>
                  <button
                    type="button"
                    aria-label="Sao chép nội dung chuyển khoản"
                    onClick={() => handleCopy(qrSession.description, 'nội dung chuyển khoản')}
                    className="min-h-[36px] max-w-[72%] px-2.5 py-1 rounded-lg bg-white border border-[#E2E6ED] hover:border-[#0A58CA]/50 tabular-nums font-semibold text-[#0D1117] text-xs sm:text-sm inline-flex items-center gap-1.5 active:scale-[0.97] transition-[border-color,transform] duration-150"
                  >
                    <span className="min-w-0 break-all text-left">{qrSession.description}</span>
                    <Copy size={13} className="shrink-0" aria-hidden="true" />
                  </button>
                </div>
                {Number(qrSession.walletAmount) > 0 && (
                  <>
                    <div className="px-3.5 py-2 flex justify-between items-center gap-2">
                      <span className="text-[#6B7280] text-xs">Tổng đơn hàng</span>
                      <span className="tabular-nums font-semibold text-[#0D1117] text-xs sm:text-sm">
                        {formatVnd(qrSession.totalAmount)}
                      </span>
                    </div>
                    <div className="px-3.5 py-2 flex justify-between items-center gap-2">
                      <span className="text-[#065F46] text-xs font-medium">Trừ từ Ví Shop (khi QR xong)</span>
                      <span className="tabular-nums font-semibold text-[#065F46] text-xs sm:text-sm">
                        -{formatVnd(qrSession.walletAmount)}
                      </span>
                    </div>
                  </>
                )}
                <div className="px-3.5 py-2.5 flex justify-between items-center gap-2">
                  <span className="text-[#4B5563] text-xs font-medium">
                    {Number(qrSession.walletAmount) > 0 ? 'Cần chuyển khoản QR' : 'Số tiền'}
                  </span>
                  <span className="tabular-nums font-bold text-[#C83717] text-base">
                    {formatVnd(qrSession.amount)}
                  </span>
                </div>
              </div>

              {metaRows.length > 0 && (
                <div className="bg-[#F6F7F9] border border-[#E2E6ED] rounded-xl px-3.5 py-2.5 text-xs text-[#4B5563] space-y-1">
                  {metaRows.map((row, idx) => (
                    <p key={idx} className="flex justify-between gap-2">
                      <span className="shrink-0 text-[#6B7280]">{row.label}:</span>
                      <strong className={`text-[#0D1117] text-right break-all ${row.mono ? 'font-mono' : ''}`}>
                        {row.value}
                      </strong>
                    </p>
                  ))}
                </div>
              )}

              <p className="text-[11px] text-[#6B7280] leading-relaxed">
                Giữ nguyên màn hình vài giây sau khi chuyển khoản để hệ thống tự động hoàn tất đơn hàng.
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-[#E2E6ED]">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 mb-2">
              <h4 className="text-xs sm:text-sm font-semibold text-[#0D1117] inline-flex items-center gap-1.5">
                <Smartphone size={15} className="text-[#0A58CA] shrink-0" aria-hidden="true" />
                <span>Mở nhanh App Ngân hàng</span>
              </h4>
              <span className="text-[11px] text-[#0D8A5E] font-medium">
                5 ngân hàng đầu tự điền sẵn
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {POPULAR_VIETQR_APPS.map((app) => {
                const deeplink = buildVietQrDeeplink({
                  appId: app.appId,
                  bin: qrSession.bin,
                  accountNumber: qrSession.accountNumber,
                  amount: qrSession.amount,
                  description: qrSession.description,
                  accountName: qrSession.accountName,
                });
                const logoFailed = Boolean(failedBankLogos[app.appId]);
                return (
                  <a
                    key={app.appId}
                    href={deeplink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-[#F6F7F9] border border-[#E2E6ED] hover:border-[#0A58CA]/60 hover:bg-[#EEF1F5]/70 rounded-xl min-h-[48px] px-2 py-1.5 flex items-center gap-2 sm:flex-col sm:items-center sm:justify-center sm:text-center sm:py-2.5 sm:gap-1 active:scale-[0.98] transition-[border-color,background-color,transform] duration-150"
                  >
                    {logoFailed ? (
                      <span
                        className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg shrink-0 shadow-sm flex items-center justify-center text-[10px] font-bold text-white"
                        style={{ backgroundColor: app.dotColor }}
                        aria-hidden="true"
                      >
                        {app.shortCode}
                      </span>
                    ) : (
                      <img
                        src={app.logoUrl}
                        alt={`Logo ${app.label}`}
                        width={32}
                        height={32}
                        loading="lazy"
                        onError={() =>
                          setFailedBankLogos((prev) => ({ ...prev, [app.appId]: true }))
                        }
                        className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg object-cover shrink-0 shadow-sm"
                      />
                    )}
                    <div className="min-w-0 flex-1 sm:flex-none">
                      <div className="text-[11px] font-semibold text-[#0D1117] leading-tight truncate">
                        {app.label}
                      </div>
                      <div
                        className={`text-[10px] leading-tight mt-0.5 truncate ${
                          app.autofill ? 'font-semibold text-[#0D8A5E]' : 'text-[#6B7280]'
                        }`}
                      >
                        {app.autofill ? 'Tự điền sẵn' : 'Mở nhanh'}
                      </div>
                    </div>
                  </a>
                );
              })}
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="btn-surface-secondary rounded-full min-h-[44px] w-full sm:w-auto px-6 text-xs sm:text-sm"
            >
              Đóng &amp; quay lại
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
