import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Smartphone } from 'lucide-react';
import {
  POPULAR_VIETQR_APPS,
  buildVietQrDeeplink,
  buildVietQrImageUrl,
} from '../utils/donatePaymentHelpers';

// eslint-disable-next-line react-refresh/only-export-components
export function useLocalVietQrImage(paymentData) {
  const [localQrPngUrl, setLocalQrPngUrl] = useState('');
  const [isSavingQr, setIsSavingQr] = useState(false);

  const vietQrImageUrl = useMemo(() => {
    if (!paymentData?.bin || !paymentData?.accountNumber) return '';
    return buildVietQrImageUrl({
      bin: paymentData.bin,
      accountNumber: paymentData.accountNumber,
      amount: paymentData.amount,
      description: paymentData.description,
      accountName: paymentData.accountName,
    });
  }, [paymentData]);

  useEffect(() => {
    let cancelled = false;
    if (!paymentData?.qrCode) {
      setLocalQrPngUrl('');
      return () => {
        cancelled = true;
      };
    }
    QRCode.toDataURL(String(paymentData.qrCode), {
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
    return () => {
      cancelled = true;
    };
  }, [paymentData?.qrCode]);

  const handleSaveQrImage = async ({ filePrefix = 'VietQR', showToast } = {}) => {
    if ((!localQrPngUrl && !vietQrImageUrl) || isSavingQr) return;
    setIsSavingQr(true);
    const fileName = `QR-${filePrefix}-${paymentData?.orderCode || paymentData?.amount || 'pay'}.png`;
    try {
      const sourceUrl = localQrPngUrl || vietQrImageUrl;
      const res = await fetch(sourceUrl);
      if (!res.ok) throw new Error('Failed to fetch QR image');
      const pngBlob = await res.blob();
      const objUrl = URL.createObjectURL(pngBlob);
      const link = document.createElement('a');
      link.href = objUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
      showToast?.(
        'Đã lưu ảnh QR! Mở App Ngân hàng hoặc Ví điện tử (MoMo, ZaloPay...) chọn Quét QR → Chọn ảnh từ thư viện.',
        'success'
      );
    } catch {
      if (vietQrImageUrl) {
        window.open(vietQrImageUrl, '_blank', 'noopener,noreferrer');
      }
      showToast?.('Nhấn giữ vào ảnh QR vừa mở để lưu về máy nhé!', 'info');
    } finally {
      setIsSavingQr(false);
    }
  };

  return {
    qrImageSrc: localQrPngUrl || vietQrImageUrl,
    localQrPngUrl,
    vietQrImageUrl,
    isSavingQr,
    handleSaveQrImage,
  };
}

export function VietQrSaveButton({ onClick, isSaving = false, className = '' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isSaving}
      className={`min-h-[44px] w-full max-w-[230px] px-4 py-2 rounded-xl bg-[#0A58CA] hover:bg-[#0847A6] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-[background-color,transform] duration-150 ${className}`.trim()}
    >
      <Download size={16} className="shrink-0" aria-hidden="true" />
      <span>{isSaving ? 'Đang lưu ảnh…' : 'Lưu ảnh QR'}</span>
    </button>
  );
}

export function VietQrBankAppsSection({
  paymentData,
  compact = false,
  gridClassName = 'grid grid-cols-2 sm:grid-cols-5 gap-2',
  className = '',
}) {
  const [failedBankLogos, setFailedBankLogos] = useState({});

  if (!paymentData?.bin || !paymentData?.accountNumber) return null;

  return (
    <div className={className}>
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 mb-2">
        <h4 className="text-xs sm:text-sm font-semibold text-[#0D1117] inline-flex items-center gap-1.5">
          <Smartphone size={15} className="text-[#0A58CA] shrink-0" aria-hidden="true" />
          <span>Mở nhanh App Ngân hàng</span>
        </h4>
        <span className="text-[11px] text-[#0D8A5E] font-medium">
          5 ngân hàng đầu tự điền sẵn
        </span>
      </div>

      <div className={gridClassName}>
        {POPULAR_VIETQR_APPS.map((app) => {
          const deeplink = buildVietQrDeeplink({
            appId: app.appId,
            bin: paymentData.bin,
            accountNumber: paymentData.accountNumber,
            amount: paymentData.amount,
            description: paymentData.description,
            accountName: paymentData.accountName,
          });
          const logoFailed = Boolean(failedBankLogos[app.appId]);
          return (
            <a
              key={app.appId}
              href={deeplink}
              target="_blank"
              rel="noopener noreferrer"
              className={`bg-[#F6F7F9] border border-[#E2E6ED] hover:border-[#0A58CA]/60 hover:bg-[#EEF1F5]/70 rounded-xl ${
                compact
                  ? 'min-h-[48px] px-2 py-1.5 sm:py-2.5 sm:gap-1'
                  : 'min-h-[50px] sm:min-h-[54px] px-2 py-1.5 sm:py-3 sm:gap-1.5'
              } flex items-center gap-2 sm:flex-col sm:items-center sm:justify-center sm:text-center active:scale-[0.98] transition-[border-color,background-color,transform] duration-150`}
            >
              {logoFailed ? (
                <span
                  className={`${
                    compact ? 'w-7 h-7 sm:w-8 sm:h-8 rounded-lg' : 'w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl'
                  } shrink-0 shadow-sm flex items-center justify-center text-[10px] font-bold text-white`}
                  style={{ backgroundColor: app.dotColor }}
                  aria-hidden="true"
                >
                  {app.shortCode}
                </span>
              ) : (
                <img
                  src={app.logoUrl}
                  alt={`Logo ${app.label}`}
                  width={compact ? 32 : 36}
                  height={compact ? 32 : 36}
                  loading="lazy"
                  onError={() =>
                    setFailedBankLogos((prev) => ({ ...prev, [app.appId]: true }))
                  }
                  className={`${
                    compact ? 'w-7 h-7 sm:w-8 sm:h-8 rounded-lg' : 'w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl'
                  } object-cover shrink-0 shadow-sm`}
                />
              )}
              <div className="min-w-0 flex-1 sm:flex-none">
                <div className={`${compact ? 'text-[11px]' : 'text-xs'} font-semibold text-[#0D1117] leading-tight truncate`}>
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

      <p className="mt-2.5 text-[11px] sm:text-xs text-[#6B7280] leading-relaxed">
        Dùng ví điện tử (MoMo, ZaloPay...) hoặc ngân hàng khác? Bấm{' '}
        <strong className="font-semibold text-[#0D1117]">Lưu ảnh QR</strong> ở trên rồi mở app chọn{' '}
        <strong className="font-semibold text-[#0D1117]">Quét QR → Chọn ảnh từ thư viện</strong> là quét được ngay.
      </p>
    </div>
  );
}
