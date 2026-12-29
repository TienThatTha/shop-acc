import React, { useState, useEffect, useRef, useMemo, useCallback, lazy, Suspense } from 'react';
import {
  User, Lock, Phone, Mail, ShieldCheck, ArrowRight, CheckCircle2,
  LogOut, Key, Wallet, Search, Gamepad2, X, Menu, Clock, Flame,
  Settings, Edit, Trash2, PlusCircle, Image as ImageIcon,
  History, Target, Gift, Save, Upload, Plus, Unlock, QrCode,
  Copy, Check, AlertCircle, RefreshCw, ChevronDown, ChevronUp, ZoomIn, ChevronLeft, ChevronRight,
  Sparkles, TrendingUp, Users, Ticket, Settings2, MessageCircle, Send, Eye, EyeOff,
  ArrowLeftRight, MoreVertical, AlertTriangle, ArrowLeft, Loader2, Swords, Crown, Zap, Shield, Package, Link, BarChart2,
  ShoppingCart, Bell, BellOff, Globe, Sun, Moon, Calendar, Camera, Share2
} from 'lucide-react';
import { supabase } from './supabaseClient';
import emailjs from '@emailjs/browser';
import { LEGENDARY_SHOES_IMG, getShoesImage } from './shoesAsset';
import TurnstileWidget from './components/TurnstileWidget';
import cayCupPromoImg from './assets/cay_cup_promo.webp';
import { isTurnstileConfigured } from './utils/turnstileConfig';
import { APK_CDN_URL } from './utils/cdnAsset';
import { DISCORD_INVITE_URL, DiscordIcon } from './components/DiscordIcon';
import {
  buildAccountDocumentTitle,
  buildAccountSharePath,
  buildAccountShareUrl,
  copyTextToClipboard,
  findAccountByShareKey,
  getAccountShareKey,
  isAccountAvailableForSale,
  parseAccountDeepLink
} from './utils/accountShareHelpers';
import {
  compressImageFile,
  getWheelNotifyFallback,
  getActiveStatus,
  uploadToImgBB,
  uploadRentKycPhotosToTelegram
} from './utils/shopHelpers';
import {
  getInstallmentConfig,
  isInstallmentAvailable,
  calculateInstallmentPlan,
  clampInstallmentMonths,
  clampInstallmentDownPayment,
  buildInstallmentSchedule,
  formatVnd
} from './utils/installmentHelpers';
import {
  DEFAULT_CUP_BOOSTING_ID,
  resolveCupTiers,
  buildCupOrderTitle,
  validateCupOrderInput,
  formatCupTierInlineSummary
} from './utils/cupBoostHelpers';
import BoostUrgencySelector from './components/BoostUrgencySelector';
import BoostSurchargeSelector from './components/BoostSurchargeSelector';
import {
  buildBoostUrgencyPayload,
  parseBoostRequestInfo,
  validateBoostUrgency
} from './utils/boostUrgencyHelpers';
import {
  requiresBoostSurcharge,
  createInitialBoostSurchargeState,
  evaluateBoostSurcharge,
  applyBoostSurcharge,
  buildBoostSurchargePayload,
  isBoostOrderFormComplete
} from './utils/boostSurchargeHelpers';
import {
  DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT,
  DEFAULT_GAME_TOPUP_SERVICE_ID,
  buildGameTopupOrderTitle,
  parseTransactionAccDetails,
  validateGameTopupInput
} from './utils/gameTopupHelpers';
import {
  NON_WALLET_DEPOSIT_FILTER,
  PAYOS_MIN_AMOUNT,
  isWalletDepositRecord,
  loadGuestBoostOrders,
  resolveDirectQrPaymentState,
  saveGuestBoostOrders
} from './utils/directQrPaymentHelpers';
import {
  DirectPaymentMethodSelector,
  DirectQrCheckoutModal
} from './components/DirectQrPaymentUI';
import { findGamePreset } from './utils/gamePresets';
import {
  extractOnlineUserIdsFromPresence,
  getChatSoundEnabled,
  getClearedChatTime,
  getMessagePreviewText,
  playChatNotificationSound,
  setChatSoundEnabled
} from './utils/chatInboxHelpers';

const WizardCardFlip = lazy(() => import('./components/WizardCardFlip'));
const MongThienCuuShowcase = lazy(() => import('./components/MongThienCuuShowcase'));
const AdminScreen = lazy(() => import('./pages/AdminScreen'));
const BossGameScreen = lazy(() => import('./pages/BossGameScreen'));
const VongQuayScreen = lazy(() => import('./pages/VongQuayScreen'));
const DonateLiveScreen = lazy(() => import('./pages/DonateLiveScreen'));
const NaptienScreen = lazy(() => import('./pages/AccountScreens').then((m) => ({ default: m.NaptienScreen })));
const LichsuScreen = lazy(() => import('./pages/AccountScreens').then((m) => ({ default: m.LichsuScreen })));
const CayThueScreen = lazy(() => import('./pages/AccountScreens').then((m) => ({ default: m.CayThueScreen })));
const SecurityScreen = lazy(() => import('./pages/AccountScreens').then((m) => ({ default: m.SecurityScreen })));
const GameTopupScreen = lazy(() => import('./pages/GameTopupScreen'));

const VALID_VIEWS = new Set([
  'dashboard', 'login', 'register', 'forgot-password', 'security', 'admin',
  'naptien', 'napgame', 'lichsu', 'caythue', 'vongquay', 'wizard', 'bossgame',
  'mongthiencuu', 'vip_info', 'donate'
]);

const VIEW_TO_PATH = {
  dashboard: '/',
  donate: '/donate',
  naptien: '/nap-tien',
  napgame: '/nap-game',
  bossgame: '/mong-thien-huyen',
  caythue: '/cay-thue',
  lichsu: '/lich-su',
  vongquay: '/vong-quay',
  wizard: '/phu-thuy',
  mongthiencuu: '/mong-thien-cuu',
  security: '/tai-khoan',
  vip_info: '/vip',
  admin: '/admin',
  login: '/dang-nhap',
  register: '/dang-ky',
  'forgot-password': '/quen-mat-khau'
};

const VIEW_TO_TITLE = {
  dashboard: 'SHOP TIẾN GAMING - SHOP ACC TỰ ĐỘNG UY TÍN',
  donate: 'Donate Live - Shop Tiến Gaming',
  naptien: 'Nạp Tiền - Shop Tiến Gaming',
  napgame: 'Nạp Zingspeed Mobile -5% - Shop Tiến Gaming',
  bossgame: 'Nạp Game Mộng Thiên Huyễn - Shop Tiến Gaming',
  caythue: 'Cày Thuê - Shop Tiến Gaming',
  lichsu: 'Lịch Sử Giao Dịch - Shop Tiến Gaming',
  vongquay: 'Vòng Quay May Mắn - Shop Tiến Gaming',
  wizard: 'Sự Kiện Phù Thủy - Shop Tiến Gaming',
  mongthiencuu: 'Mộng Thiên Cửu - Shop Tiến Gaming',
  security: 'Tài Khoản & Bảo Mật - Shop Tiến Gaming',
  vip_info: 'Đặc Quyền VIP - Shop Tiến Gaming',
  admin: 'Quản Trị - Shop Tiến Gaming',
  login: 'Đăng Nhập - Shop Tiến Gaming',
  register: 'Đăng Ký - Shop Tiến Gaming',
  'forgot-password': 'Quên Mật Khẩu - Shop Tiến Gaming'
};

const PATH_TO_VIEW = {
  '/': 'dashboard',
  '/mua-nick': 'dashboard',
  '/donate': 'donate',
  '/donate-live': 'donate',
  '/ung-ho': 'donate',
  '/nap-tien': 'naptien',
  '/naptien': 'naptien',
  '/nap-game': 'napgame',
  '/napgame': 'napgame',
  '/nap-game-gia-re': 'napgame',
  '/mong-thien-huyen': 'bossgame',
  '/bossgame': 'bossgame',
  '/boss-game': 'bossgame',
  '/cay-thue': 'caythue',
  '/caythue': 'caythue',
  '/lich-su': 'lichsu',
  '/lichsu': 'lichsu',
  '/vong-quay': 'vongquay',
  '/vongquay': 'vongquay',
  '/phu-thuy': 'wizard',
  '/wizard': 'wizard',
  '/mong-thien-cuu': 'mongthiencuu',
  '/mongthiencuu': 'mongthiencuu',
  '/tai-khoan': 'security',
  '/security': 'security',
  '/profile': 'security',
  '/vip': 'vip_info',
  '/vip-info': 'vip_info',
  '/admin': 'admin',
  '/dang-nhap': 'login',
  '/login': 'login',
  '/dang-ky': 'register',
  '/register': 'register',
  '/quen-mat-khau': 'forgot-password',
  '/forgot-password': 'forgot-password'
};

const AUTH_REQUIRED_VIEWS = new Set(['naptien', 'bossgame', 'lichsu', 'security', 'admin']);

const normalizePathname = (rawPath) => {
  const cleaned = String(rawPath || '').trim().toLowerCase().replace(/\/+$/, '');
  return cleaned || '/';
};

const resolveViewFromLocation = () => {
  if (typeof window === 'undefined') return 'dashboard';
  const pathname = normalizePathname(window.location.pathname);
  if (pathname.startsWith('/play')) return 'dashboard';
  if (parseAccountDeepLink(window.location.pathname, window.location.search)) {
    return 'dashboard';
  }
  if (pathname !== '/' && PATH_TO_VIEW[pathname]) {
    return PATH_TO_VIEW[pathname];
  }
  try {
    const viewParam = (new URLSearchParams(window.location.search).get('view') || '').trim().toLowerCase();
    if (VALID_VIEWS.has(viewParam)) {
      return viewParam;
    }
  } catch { /* ignore */ }
  return 'dashboard';
};
const getRankByPoints = (points, rankTiers = []) => {
  if (!rankTiers || rankTiers.length === 0) return 'Chưa xếp hạng';
  if (points == null || points < rankTiers[0].points) return 'Chưa xếp hạng';
  let currentRank = rankTiers[0].name;
  for (let i = 0; i < rankTiers.length; i++) {
    if (points >= rankTiers[i].points) {
      currentRank = rankTiers[i].name;
    } else {
      break;
    }
  }
  return currentRank;
};

const MTC_DEFAULT_SHOWCASE_NOTICE =
  'Siêu phẩm Tiên Hiệp Huyền Huyễn Hòa Phong — Tứ Đại Hệ Phái tranh bá, săn Đại Yêu Man Hoang, đồng hành cùng Cửu Vĩ Huyền Hồ.';

const LEGACY_MTC_NOTICE_TERMS = [
  'ch play',
  'app store',
  'appstore',
  'nạp ví game',
  'nạp tự động',
  'ip tunnel',
  'cổng tải cố định',
  'link tải apk cố định',
  'web h5'
];

const sanitizeMtcShowcaseNotice = (rawNotice) => {
  if (typeof rawNotice !== 'string') return MTC_DEFAULT_SHOWCASE_NOTICE;
  const trimmed = rawNotice.trim();
  if (!trimmed) return MTC_DEFAULT_SHOWCASE_NOTICE;
  const lower = trimmed.toLowerCase();
  if (LEGACY_MTC_NOTICE_TERMS.some((term) => lower.includes(term))) {
    return MTC_DEFAULT_SHOWCASE_NOTICE;
  }
  return trimmed;
};

const calculateBoostPrice = (currentPoints, targetPoints, rankTiers = []) => {
  if (!rankTiers || rankTiers.length === 0) return 0;
  if (currentPoints == null || targetPoints == null || currentPoints >= targetPoints) return 0;

  let totalCost = 0;
  let remainingPoints = currentPoints;

  for (let i = 0; i < rankTiers.length; i++) {
    const tier = rankTiers[i];
    const nextTier = rankTiers[i + 1];

    if (remainingPoints >= tier.points && (!nextTier || remainingPoints < nextTier.points)) {
      const priceForTier = tier.price || 0;

      if (!nextTier || targetPoints <= nextTier.points) {
        totalCost += (targetPoints - remainingPoints) * priceForTier;
        break;
      } else {
        totalCost += (nextTier.points - remainingPoints) * priceForTier;
        remainingPoints = nextTier.points;
      }
    }
  }
  return totalCost;
};
// --- COMPONENT LOGO TÙY CHỈNH ---
const CustomLogo = ({ className = "", imgClassName = "h-14 w-auto object-contain" }) => (
  <div className={`shrink-0 ${className} cursor-pointer`}>
    <img
      src="/Tiengaming.png"
      alt="Shop Tiến Gaming"
      className={imgClassName}
    />
  </div>
);
// --- COMPONENT NÚT LIÊN HỆ NỔI (COLLAPSIBLE FAB DESKTOP & MOBILE) ---
const FloatingContact = ({ currentUser, unreadCount, onOpenInbox, isAdminOnline }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-6 right-4 md:right-6 z-50 flex flex-col items-end gap-2.5">
      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} aria-hidden="true"></div>
          <div className="relative z-50 w-64 bg-white border border-[#E2E6ED] rounded-2xl p-2.5 shadow-[0_16px_36px_-6px_rgba(13,17,23,0.2)] flex flex-col gap-1.5 modal-enter text-[#0D1117]">
            <div className="px-2.5 py-1.5 flex items-center justify-between border-b border-[#E2E6ED] mb-0.5">
              <span className="text-xs font-bold text-[#0D1117]">Kênh hỗ trợ nhanh</span>
              <span className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${isAdminOnline ? 'text-[#065F46]' : 'text-[#6B7280]'}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${isAdminOnline ? 'bg-[#10B981]' : 'bg-[#94A3B8]'}`}></span>
                {isAdminOnline ? 'Trực tuyến' : '8h00 – 23h00'}
              </span>
            </div>

            {currentUser && (
              <button
                type="button"
                onClick={() => { setIsOpen(false); onOpenInbox(); }}
                className="w-full min-h-[42px] px-2.5 py-2 rounded-xl hover:bg-[#EEF1F5] flex items-center gap-3 text-left transition-colors duration-150"
              >
                <div className="w-8 h-8 rounded-lg bg-[#EAF8F2] border border-[#A7F3D0] flex items-center justify-center text-[#0D8A5E] shrink-0">
                  <MessageCircle size={16} aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[#0D1117] truncate">Hộp thư hỗ trợ</p>
                  <p className="text-[11px] text-[#6B7280] truncate">{isAdminOnline ? 'Admin đang trực tuyến' : 'Nhắn tin trực tiếp'}</p>
                </div>
                {unreadCount > 0 && (
                  <span className="bg-[#C81B3A] text-white tabular-nums text-[10px] font-bold min-w-[20px] h-5 px-1.5 flex items-center justify-center rounded-full shrink-0">
                    {unreadCount}
                  </span>
                )}
              </button>
            )}

            <a
              href={DISCORD_INVITE_URL}
              target="_blank"
              rel="noreferrer"
              onClick={() => setIsOpen(false)}
              className="w-full min-h-[42px] px-2.5 py-2 rounded-xl hover:bg-[#EEF1F5] flex items-center gap-3 transition-colors duration-150"
            >
              <div className="w-8 h-8 rounded-lg bg-[#5865F2] flex items-center justify-center text-white shrink-0">
                <DiscordIcon className="w-4 h-4 text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#0D1117] truncate">Discord Chơi Game</p>
                <p className="text-[11px] text-[#6B7280] truncate">Cộng đồng &amp; Săn Boss 24/7</p>
              </div>
            </a>

            <a
              href="https://zalo.me/0938240332"
              target="_blank"
              rel="noreferrer"
              onClick={() => setIsOpen(false)}
              className="w-full min-h-[42px] px-2.5 py-2 rounded-xl hover:bg-[#EEF1F5] flex items-center gap-3 transition-colors duration-150"
            >
              <div className="w-8 h-8 rounded-lg bg-[#0068FF] flex items-center justify-center text-white shrink-0">
                <span className="font-bold text-[10px]">Zalo</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#0D1117] truncate">Chat Zalo Admin</p>
                <p className="tabular-nums text-[11px] text-[#6B7280] truncate">0938.240.332</p>
              </div>
            </a>

            <a
              href="https://www.facebook.com/profile.php?id=61557620017819"
              target="_blank"
              rel="noreferrer"
              onClick={() => setIsOpen(false)}
              className="w-full min-h-[42px] px-2.5 py-2 rounded-xl hover:bg-[#EEF1F5] flex items-center gap-3 transition-colors duration-150"
            >
              <div className="w-8 h-8 rounded-lg bg-[#1877F2] flex items-center justify-center text-white shrink-0">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="white" aria-hidden="true"><path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z" /></svg>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#0D1117] truncate">Facebook Admin</p>
                <p className="text-[11px] text-[#6B7280] truncate">Nhâm Gia Tiến</p>
              </div>
            </a>
          </div>
        </>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label={isOpen ? 'Đóng menu liên hệ' : 'Mở kênh hỗ trợ & liên hệ'}
        className="relative z-50 w-12 h-12 bg-[#0B0D11] hover:bg-[#1B202C] dark:bg-[#1B202C] dark:hover:bg-[#252C3B] border border-white/15 dark:border-white/25 rounded-2xl flex items-center justify-center text-white transition-colors duration-150 active:scale-[0.96] shadow-[0_10px_24px_rgba(11,13,17,0.32)]"
      >
        {isOpen ? (
          <X size={20} className="text-white" aria-hidden="true" />
        ) : (
          <MessageCircle size={20} className="text-[#38BDF8]" aria-hidden="true" />
        )}
        {!isOpen && unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 bg-[#C81B3A] text-white tabular-nums text-[10px] font-bold min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full border-2 border-white">
            {unreadCount}
          </span>
        )}
        {!isOpen && isAdminOnline && (
          <span className="absolute bottom-1 right-1 w-2.5 h-2.5 bg-[#10B981] rounded-full ring-2 ring-[#0B0D11]" title="Admin đang trực tuyến"></span>
        )}
      </button>
    </div>
  );
};
// HÀM XỬ LÝ SĐT (BẮT BUỘC BẮT ĐẦU BẰNG SỐ 0, TỐI ĐA 11 SỐ)
const enforcePhoneZeroInput = (e) => {
  let digits = e.target.value.replace(/[^0-9]/g, '');
  const zeroIdx = digits.indexOf('0');
  digits = zeroIdx === -1 ? '' : digits.slice(zeroIdx, zeroIdx + 11);
  e.target.value = digits;
};
const isValidVnPhone = (val) => /^0\d{9,10}$/.test(String(val || '').trim());
const isValidGmail = (val) => /^[a-zA-Z0-9._%+-]+@gmail\.com$/i.test(String(val || '').trim());
const normalizeRentRequestRow = (r) => {
  if (!r || typeof r !== 'object') return r;
  let parsedInfo = r.info;
  if (typeof parsedInfo === 'string') {
    try {
      parsedInfo = JSON.parse(parsedInfo);
    } catch {
      parsedInfo = {};
    }
  }
  return {
    ...r,
    accCode: r.accCode || r.acccode || '',
    userId: r.userId || r.userid || '',
    info: parsedInfo && typeof parsedInfo === 'object' ? parsedInfo : {}
  };
};
const ImageCarousel = ({ images, title, setFullScreenImage, index }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [failedUrls, setFailedUrls] = useState({});

  useEffect(() => {
    if (!images || images.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % images.length);
    }, 3000);
    return () => clearInterval(interval);
  }, [images?.length]);

  if (!images || images.length === 0) return null;
  const safeIndex = currentIndex % images.length;
  const currentImage = images[safeIndex] || images[0];
  const isFailed = Boolean(failedUrls[currentImage]);

  return (
    <div
      className={`relative aspect-[4/3] w-full rounded-xl overflow-hidden img-outline-dark bg-[#0B0D11] group/img ${isFailed ? '' : 'cursor-zoom-in'}`}
      onClick={() => {
        if (!isFailed) {
          setFullScreenImage({ images, index: safeIndex, title });
        }
      }}
      title={isFailed ? title : 'Bấm để phóng to ảnh'}
    >
      {isFailed ? (
        <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-[#94A3B8] select-none px-3 text-center">
          <ImageIcon size={24} aria-hidden="true" />
          <span className="text-[11px] font-medium">Ảnh không khả dụng</span>
        </div>
      ) : (
        <>
          <img
            src={currentImage}
            loading={index < 8 ? "eager" : "lazy"}
            fetchPriority={index < 4 ? "high" : "auto"}
            decoding="async"
            className="w-full h-full object-contain p-1.5"
            alt={title}
            onError={() => {
              setFailedUrls((prev) => (prev[currentImage] ? prev : { ...prev, [currentImage]: true }));
            }}
          />

          <div className="absolute inset-0 bg-[#0D1117]/25 opacity-0 group-hover/img:opacity-100 flex items-center justify-center transition-opacity duration-150">
            <div className="bg-white border border-[#E2E6ED] px-3 py-1.5 rounded-full text-[#0D1117] flex items-center gap-1.5 text-xs font-semibold shadow-sm">
              <ZoomIn size={13} className="text-[#0A58CA]" aria-hidden="true" /> Phóng to
            </div>
          </div>
        </>
      )}
    </div>
  );
};

const parseMtcQueryRedirect = () => {
  if (typeof window === 'undefined') return { shouldRedirectPlay: false, viewMtc: false };
  try {
    const params = new URLSearchParams(window.location.search);
    const playParam = (params.get('play') || '').trim().toLowerCase();
    const gameParam = (params.get('game') || '').trim().toLowerCase();
    const viewParam = (params.get('view') || '').trim().toLowerCase();
    return {
      shouldRedirectPlay: playParam === 'mtc' || gameParam === 'mtc',
      viewMtc: viewParam === 'mongthiencuu'
    };
  } catch {
    return { shouldRedirectPlay: false, viewMtc: false };
  }
};

const parseDepositDeepLink = () => {
  if (typeof window === 'undefined') return { isDepositDeepLink: false, method: null, hasQuery: false };
  try {
    const params = new URLSearchParams(window.location.search);
    const viewParam = (params.get('view') || '').trim().toLowerCase();
    const depositParam = (params.get('deposit') || '').trim().toLowerCase();
    const methodParam = (params.get('method') || '').trim().toLowerCase();
    const normPath = normalizePathname(window.location.pathname);
    const isDepositPath = normPath === '/nap-tien' || normPath === '/naptien';
    const isDepositDeepLink = viewParam === 'naptien' || depositParam === '1' || depositParam === 'true' || (isDepositPath && Boolean(methodParam));
    let method = null;
    if (methodParam === 'card') method = 'card';
    else if (methodParam === 'banking' || methodParam === 'qr') method = 'banking';
    return {
      isDepositDeepLink,
      method,
      hasQuery: isDepositDeepLink || Boolean(method)
    };
  } catch {
    return { isDepositDeepLink: false, method: null, hasQuery: false };
  }
};

const hasCachedAuthUser = () => {
  try {
    const raw = localStorage.getItem('shop_cached_user');
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return Boolean(parsed && parsed.id);
  } catch {
    return false;
  }
};

const App = () => {
  const initialDeepLinkRef = useRef(null);
  if (initialDeepLinkRef.current === null) {
    initialDeepLinkRef.current = parseDepositDeepLink();
  }
  const initialShareAccRef = useRef(null);
  if (initialShareAccRef.current === null) {
    initialShareAccRef.current = typeof window !== 'undefined'
      ? parseAccountDeepLink(window.location.pathname, window.location.search)
      : null;
  }
  const initialMtcQueryRef = useRef(null);
  if (initialMtcQueryRef.current === null) {
    initialMtcQueryRef.current = parseMtcQueryRedirect();
  }
  const isProcessingActionRef = useRef(false);
  const isFirstRouteSyncRef = useRef(true);
  const replaceNextRouteSyncRef = useRef(false);
  const isPopStateNavRef = useRef(false);
  // --- BỘ ĐÀM GỬI EMAIL & TELEGRAM BÁO CHO ADMIN ---
  const sendAdminAlert = (actionName, detailMessage) => {
    const templateParams = {
      action: actionName,
      details: detailMessage,
    };

    // 1. Gửi qua EmailJS (Mặc định)
    emailjs.send(
      'service_f2gzbuj',
      'template_465wjp8',
      templateParams,
      'PpccbGTjm_SrgZAwu'
    ).then((response) => {
      console.log('Đã báo Email cho Admin!', response.status);
    }).catch((err) => {
      console.error('Lỗi gửi Email:', err);
    });

    // 2. Gửi qua Telegram Bot
    supabase.functions.invoke('telegram-bot', {
      body: { type: 'admin_alert', actionName, detailMessage }
    }).catch(err => console.error('Lỗi gửi Telegram:', err));
  };

  // --- HÀM GỬI MAIL THÔNG BÁO CHO KHÁCH KHI NẠP TIỀN THÀNH CÔNG ---
  const sendDepositSuccessEmail = async (userEmail, userName, amount) => {
    if (!userEmail) return; // Nếu khách chưa cập nhật email thì bỏ qua không gửi

    try {
      await emailjs.send(
        'service_f2gzbuj',    // Dán Service ID của bạn vào đây
        'template_vf13qjh',   // Dán Template ID báo nạp tiền
        {
          to_email: userEmail,
          to_name: userName || 'Khách hàng',
          amount: new Intl.NumberFormat('vi-VN').format(amount) + ' VNĐ',
          date: new Date().toLocaleString('vi-VN')
        },
        'PpccbGTjm_SrgZAwu'     // Dán Public Key của bạn vào đây
      );
      console.log("Đã tự động gửi mail báo nạp tiền cho khách!");
    } catch (error) {
      console.error("Lỗi gửi mail nạp tiền cho khách:", error);
    }
  };


  const [bossTargetId, setBossTargetId] = useState('');
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('shop_theme_v2') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const isDarkMode = theme === 'dark';
  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem('shop_theme_v2', next);
        localStorage.setItem('shop_theme', next);
      } catch { /* ignore */ }
      return next;
    });
  };

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', isDarkMode);
      document.documentElement.dataset.theme = theme;
    }
  }, [theme, isDarkMode]);
  const [bossPlayerSummary, setBossPlayerSummary] = useState(null);
  const [, setBossPlayerNotFound] = useState(false);
  const [, setBossNotFoundQuery] = useState('');
  const [showBossProfileModal, setShowBossProfileModal] = useState(false);
  const [showBossStatModal, setShowBossStatModal] = useState(false);
  const [, setIsCheckingBossPlayer] = useState(false);
  const [selectedBossPackage, setSelectedBossPackage] = useState(null);
  const [isBuyingBossPackage, setIsBuyingBossPackage] = useState(false);
  const [bossSuccessModal, setBossSuccessModal] = useState(null);

  // --- STATE LIÊN KẾT OTP & TÚI ĐỒ (INVENTORY) ---
  const [showLinkOtpModal, setShowLinkOtpModal] = useState(false);
  const [linkOtpCode, setLinkOtpCode] = useState('');
  const [, setLinkOtpExpiresAt] = useState(null);
  const [linkOtpCountdown, setLinkOtpCountdown] = useState(120);
  const [, setIsWaitingOtp] = useState(false);
  const [isGeneratingOtp, setIsGeneratingOtp] = useState(false);
  const [userLinkedPlatforms, setUserLinkedPlatforms] = useState({ discord: false, tiktok: false });
  const [linkOtpTarget, setLinkOtpTarget] = useState('all');

  // Tự động nhận diện nền tảng đã liên kết của tài khoản
  const isDiscordLinked = Boolean(
    bossPlayerSummary?.linked_discord ||
    userLinkedPlatforms.discord ||
    (bossPlayerSummary?.user_id && String(bossPlayerSummary.user_id).toLowerCase().startsWith('discord_'))
  );

  const isTikTokLinked = Boolean(
    bossPlayerSummary?.linked_tiktok ||
    userLinkedPlatforms.tiktok ||
    (bossPlayerSummary?.user_id && !String(bossPlayerSummary.user_id).toLowerCase().startsWith('discord_'))
  );
  const [showBagModal, setShowBagModal] = useState(false);
  const [activeBagCategory, setActiveBagCategory] = useState('all');
  const [bagVisibleCount, setBagVisibleCount] = useState(30);
  const [isPerformingBagAction, setIsPerformingBagAction] = useState(false);
  const [bagActionLoadingItem, setBagActionLoadingItem] = useState(null);
  // --- STATE SÀN ĐẤU GIÁ (AUCTION MARKET) ---
  const [showAuctionModal, setShowAuctionModal] = useState(false);
  const [auctionMarketData, setAuctionMarketData] = useState({ active_listings: [], recent_sold: [] });
  const [auctionActiveTab, setAuctionActiveTab] = useState('market'); // 'market', 'my_listings', 'history'
  const [auctionCategoryFilter, setAuctionCategoryFilter] = useState('all');
  const [auctionSearchTerm, setAuctionSearchTerm] = useState('');
  const [showListItemModal, setShowListItemModal] = useState(false);
  const [selectedItemToList, setSelectedItemToList] = useState(null);
  const [listingPrice, setListingPrice] = useState(100);
  const [listingSellQuantity, setListingSellQuantity] = useState(1);
  const [listingPassword, setListingPassword] = useState('');
  const [buyingLockedListing, setBuyingLockedListing] = useState(null);
  const [buyPasscodePrompt, setBuyPasscodePrompt] = useState('');

  // --- STATE XƯỞNG RÈN LONG TỘC (FORGE LEVEL TRANSFER) ---
  const [showForgeModal, setShowForgeModal] = useState(false);
  const [selectedForgeItemA, setSelectedForgeItemA] = useState(null);
  const [selectedForgeItemB, setSelectedForgeItemB] = useState(null);
  const [showForgeSelectModal, setShowForgeSelectModal] = useState(null); // 'A' | 'B' | null
  const [forgeFilterCategory, setForgeFilterCategory] = useState('all');
  const [forgeFilterLocation, setForgeFilterLocation] = useState('all'); // 'all' | 'equipped' | 'inventory'
  const [forgeSearchQuery, setForgeSearchQuery] = useState('');
  const [isHammerStriking, setIsHammerStriking] = useState(false);
  const [isPerformingForgeAction, setIsPerformingForgeAction] = useState(false);
  const [forgeSuccessModal, setForgeSuccessModal] = useState(null);
  const lastSpinWinsFetchRef = useRef(0);
  const lastLinkedSyncRef = useRef({ uid: null, ts: 0 });

  useEffect(() => {
    if (bossTargetId) {
      localStorage.setItem('shop_boss_target_id', bossTargetId);
    }
  }, [bossTargetId]);

  const [usersDb, setUsersDb] = useState(() => { try { const saved = localStorage.getItem('shop_users_db'); return saved ? JSON.parse(saved) : []; } catch { return []; } });
  const [visitorCount, setVisitorCount] = useState(0);
  const [accountsDb, setAccountsDb] = useState(() => {
    const saved = localStorage.getItem('shop_accounts_db');
    return saved ? JSON.parse(saved) : [];
  });
  // Tự động nhận diện đường dẫn URL (/donate, /nap-tien, ...) và hỗ trợ link cũ ?view=<screen>
  const [currentView, setCurrentView] = useState(() => {
    const deepLink = initialDeepLinkRef.current;
    if (deepLink?.isDepositDeepLink) {
      if (hasCachedAuthUser()) return 'naptien';
      try {
        sessionStorage.setItem('post_login_view', 'naptien');
        if (deepLink.method) {
          sessionStorage.setItem('post_login_deposit_method', deepLink.method);
        }
      } catch { /* ignore */ }
      return 'login';
    }
    if (initialMtcQueryRef.current?.viewMtc) {
      return 'mongthiencuu';
    }
    const routeView = resolveViewFromLocation();
    if (AUTH_REQUIRED_VIEWS.has(routeView) && !hasCachedAuthUser()) {
      try {
        sessionStorage.setItem('post_login_view', routeView);
        if (routeView === 'naptien' && deepLink?.method) {
          sessionStorage.setItem('post_login_deposit_method', deepLink.method);
        }
      } catch { /* ignore */ }
      return 'login';
    }
    return routeView;
  });

  const [viewingAcc, setViewingAcc] = useState(null);
  const [pendingShareAccKey, setPendingShareAccKey] = useState(() => initialShareAccRef.current);

  useEffect(() => {
    localStorage.setItem('shop_current_view', currentView);
    if (currentView !== 'dashboard') {
      setViewingAcc(null);
      setPendingShareAccKey(null);
    }
  }, [currentView]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.title =
        currentView === 'dashboard' && viewingAcc
          ? buildAccountDocumentTitle(viewingAcc)
          : VIEW_TO_TITLE[currentView] || VIEW_TO_TITLE.dashboard;
    }
    if (typeof window === 'undefined') return;
    if (window.location.pathname.startsWith('/play')) return;
    if (initialMtcQueryRef.current?.shouldRedirectPlay) return;
    if (isPopStateNavRef.current) {
      isPopStateNavRef.current = false;
      return;
    }
    try {
      const targetPath =
        currentView === 'dashboard'
          ? viewingAcc
            ? buildAccountSharePath(viewingAcc)
            : pendingShareAccKey
              ? `/acc/${encodeURIComponent(pendingShareAccKey)}`
              : '/'
          : VIEW_TO_PATH[currentView] || '/';
      const url = new URL(window.location.href);
      url.searchParams.delete('view');
      url.searchParams.delete('acc');
      url.searchParams.delete('nick');
      const queryStr = url.searchParams.toString();
      const nextUrl = `${targetPath}${queryStr ? `?${queryStr}` : ''}${url.hash}`;
      const currentFull = `${url.pathname}${window.location.search}${url.hash}`;
      if (isFirstRouteSyncRef.current) {
        isFirstRouteSyncRef.current = false;
        if (currentFull !== nextUrl) {
          window.history.replaceState({ view: currentView }, document.title, nextUrl);
        }
      } else if (replaceNextRouteSyncRef.current) {
        replaceNextRouteSyncRef.current = false;
        if (currentFull !== nextUrl) {
          window.history.replaceState({ view: currentView }, document.title, nextUrl);
        }
      } else if (currentFull !== nextUrl) {
        window.history.pushState({ view: currentView }, document.title, nextUrl);
      }
    } catch { /* ignore */ }
  }, [currentView, viewingAcc, pendingShareAccKey]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handlePopState = () => {
      if (window.location.pathname.startsWith('/play')) return;
      const nextAccKey = parseAccountDeepLink(window.location.pathname, window.location.search);
      if (nextAccKey) {
        isPopStateNavRef.current = true;
        setCurrentView('dashboard');
        setPendingShareAccKey(nextAccKey);
        return;
      }
      const nextView = resolveViewFromLocation();
      setPendingShareAccKey(null);
      setViewingAcc(null);
      if (AUTH_REQUIRED_VIEWS.has(nextView) && !currentUserRef.current) {
        try { sessionStorage.setItem('post_login_view', nextView); } catch { /* ignore */ }
        setCurrentView('login');
      } else {
        isPopStateNavRef.current = true;
        setCurrentView(nextView);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);
  // Lấy data tạm từ RAM lên ngay lập tức lúc F5 để web không bị trống
  const [currentUser, setCurrentUser] = useState(() => {
    const savedUser = localStorage.getItem('shop_cached_user');
    return savedUser ? JSON.parse(savedUser) : null;
  });
  // REF: Theo dõi currentUser cho realtime handlers (tránh closure cũ)
  const currentUserRef = useRef(currentUser);
  useEffect(() => { currentUserRef.current = currentUser; }, [currentUser]);
  const [accountsLoadedFromServer, setAccountsLoadedFromServer] = useState(false);
  const [copiedShareAccKey, setCopiedShareAccKey] = useState('');
  const copiedShareTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (copiedShareTimerRef.current) clearTimeout(copiedShareTimerRef.current);
    };
  }, []);

  const openAccountDetail = useCallback((acc) => {
    if (!acc) return;
    setPendingShareAccKey(null);
    setViewingAcc(acc);
    setSelectedImageIndex(0);
  }, []);

  const closeAccountDetail = useCallback(() => {
    setPendingShareAccKey(null);
    setViewingAcc(null);
  }, []);

  const handleShareAccount = useCallback(async (acc, e) => {
    if (e?.stopPropagation) e.stopPropagation();
    const shareKey = getAccountShareKey(acc);
    if (!shareKey) return;
    const shareUrl = buildAccountShareUrl(acc);
    const ok = await copyTextToClipboard(shareUrl);
    if (ok) {
      if (copiedShareTimerRef.current) clearTimeout(copiedShareTimerRef.current);
      setCopiedShareAccKey(shareKey);
      copiedShareTimerRef.current = setTimeout(() => setCopiedShareAccKey(''), 2000);
      showToastRef.current?.(`Đã chép link acc #${acc.code || shareKey} — gửi trực tiếp cho khách xem!`, 'success');
    } else {
      showToastRef.current?.('Không thể sao chép link, vui lòng thử lại!', 'error');
    }
  }, []);

  useEffect(() => {
    if (currentView !== 'dashboard' || !pendingShareAccKey) return;
    const matched = findAccountByShareKey(accountsDb, pendingShareAccKey);
    if (matched && isAccountAvailableForSale(matched)) {
      setViewingAcc(matched);
      setSelectedImageIndex(0);
      setPendingShareAccKey(null);
      return;
    }
    if (!accountsLoadedFromServer) return;
    replaceNextRouteSyncRef.current = true;
    setPendingShareAccKey(null);
    if (matched) {
      showToastRef.current?.(`Tài khoản #${matched.code || pendingShareAccKey} đã bán hoặc hết hàng.`, 'warning');
    } else {
      showToastRef.current?.(`Không tìm thấy tài khoản #${pendingShareAccKey} trên shop.`, 'error');
    }
  }, [currentView, pendingShareAccKey, accountsDb, accountsLoadedFromServer]);

  useEffect(() => {
    if (!viewingAcc) return;
    const live = accountsDb.find((a) => a.id === viewingAcc.id);
    if (live && live !== viewingAcc) {
      setViewingAcc(live);
    }
  }, [accountsDb, viewingAcc]);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [selectedInstallmentMonths, setSelectedInstallmentMonths] = useState(1);
  const [customInstallmentDownPayment, setCustomInstallmentDownPayment] = useState(null);
  const [downPaymentDraft, setDownPaymentDraft] = useState(null);
  const [showInstallmentSchedule, setShowInstallmentSchedule] = useState(false);
  const [installmentModalData, setInstallmentModalData] = useState(null);
  const viewingAccDefaultMonths = getInstallmentConfig(viewingAcc)?.maxMonths || 1;
  useEffect(() => {
    setSelectedInstallmentMonths(viewingAccDefaultMonths);
    setCustomInstallmentDownPayment(null);
    setDownPaymentDraft(null);
    setShowInstallmentSchedule(false);
  }, [viewingAcc?.id, viewingAccDefaultMonths]);
  const [activeTab, setActiveTab] = useState('Tất cả');
  const [dashboardSearch, setDashboardSearch] = useState('');
  const [dashboardSort, setDashboardSort] = useState('default');
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);
  useEffect(() => {
    if (currentView !== 'dashboard') return undefined;
    const timer = setInterval(() => {
      setHeroSlideIdx((prev) => prev + 1);
    }, 6000);
    return () => clearInterval(timer);
  }, [currentView]);
  const [activeBoostingTab, setActiveBoostingTab] = useState(() => {
    if (typeof window === 'undefined') return 'rank';
    try {
      const tab = (new URLSearchParams(window.location.search).get('tab') || '').trim().toLowerCase();
      return ['rank', 'event', 'cup'].includes(tab) ? tab : 'rank';
    } catch {
      return 'rank';
    }
  });
  const [activeBoostingGameClient, setActiveBoostingGameClient] = useState('Tất cả');
  const [adminBoostingCategoryFilter, setAdminBoostingCategoryFilter] = useState('rank');
  const [adminBoostingGameFilter, setAdminBoostingGameFilter] = useState('Tất cả');
  const [showPassword, setShowPassword] = useState(false);
  const [showOldPass, setShowOldPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  // STATE: Đồng hồ đếm ngược gửi OTP
  const [verifyCooldown, setVerifyCooldown] = useState(0);
  useEffect(() => {
    if (verifyCooldown > 0) {
      const timer = setTimeout(() => setVerifyCooldown(verifyCooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [verifyCooldown]);

  // Đồng hồ đếm ngược mã OTP liên kết tài khoản game
  useEffect(() => {
    if (!showLinkOtpModal || linkOtpCountdown <= 0) return;
    const timer = setInterval(() => {
      setLinkOtpCountdown(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          setIsWaitingOtp(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [showLinkOtpModal, linkOtpCountdown]);
  const [showSpinNotice, setShowSpinNotice] = useState(false);
  // --- HỆ THỐNG THÔNG BÁO & GIAO DIỆN RESPONSIVE ---
  const [toast, setToast] = useState(null);
  const [confirmDialog, setConfirmDialog] = useState(null);
  const [fullScreenImage, setFullScreenImage] = useState(null);

  // Chuẩn hóa dữ liệu ảnh cho bộ phóng to ảnh (Hỗ trợ cả chuỗi đơn lẻ lẫn danh sách ảnh kèm vị trí)
  const activeFullScreenData = useMemo(() => {
    if (!fullScreenImage) return null;
    if (typeof fullScreenImage === 'string') {
      return { images: [fullScreenImage], index: 0, title: '' };
    }
    if (Array.isArray(fullScreenImage)) {
      const valid = fullScreenImage.filter(Boolean);
      return { images: valid, index: 0, title: '' };
    }
    const imgs = Array.isArray(fullScreenImage.images)
      ? fullScreenImage.images.filter(Boolean)
      : (fullScreenImage.url ? [fullScreenImage.url] : []);
    const idx = typeof fullScreenImage.index === 'number' && fullScreenImage.index >= 0 && fullScreenImage.index < imgs.length
      ? fullScreenImage.index
      : 0;
    return {
      images: imgs,
      index: idx,
      title: fullScreenImage.title || ''
    };
  }, [fullScreenImage]);

  const handlePrevFullScreenImage = (e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    if (!activeFullScreenData || activeFullScreenData.images.length <= 1) return;
    const newIndex = (activeFullScreenData.index - 1 + activeFullScreenData.images.length) % activeFullScreenData.images.length;
    setFullScreenImage(prev => ({
      ...(typeof prev === 'object' && prev !== null ? prev : {}),
      images: activeFullScreenData.images,
      index: newIndex,
      title: activeFullScreenData.title
    }));
    setSelectedImageIndex(newIndex);
  };

  const handleNextFullScreenImage = (e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    if (!activeFullScreenData || activeFullScreenData.images.length <= 1) return;
    const newIndex = (activeFullScreenData.index + 1) % activeFullScreenData.images.length;
    setFullScreenImage(prev => ({
      ...(typeof prev === 'object' && prev !== null ? prev : {}),
      images: activeFullScreenData.images,
      index: newIndex,
      title: activeFullScreenData.title
    }));
    setSelectedImageIndex(newIndex);
  };

  // Điều khiển bằng phím mũi tên Trái / Phải & Phím Esc để thoát
  useEffect(() => {
    if (!fullScreenImage) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setFullScreenImage(null);
      } else if (e.key === 'ArrowLeft' && activeFullScreenData && activeFullScreenData.images.length > 1) {
        e.preventDefault();
        handlePrevFullScreenImage();
      } else if (e.key === 'ArrowRight' && activeFullScreenData && activeFullScreenData.images.length > 1) {
        e.preventDefault();
        handleNextFullScreenImage();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [fullScreenImage, activeFullScreenData]);

  // Hỗ trợ vuốt tay chuyển ảnh trên màn hình cảm ứng điện thoại (Fullscreen Viewer)
  const fsTouchStartXRef = useRef(0);
  const fsTouchStartYRef = useRef(0);
  const handleFullScreenTouchStart = (e) => {
    if (!e.touches || e.touches.length === 0) return;
    fsTouchStartXRef.current = e.touches[0].clientX;
    fsTouchStartYRef.current = e.touches[0].clientY;
  };
  const handleFullScreenTouchEnd = (e) => {
    if (!e.changedTouches || e.changedTouches.length === 0) return;
    const diffX = e.changedTouches[0].clientX - fsTouchStartXRef.current;
    const diffY = e.changedTouches[0].clientY - fsTouchStartYRef.current;
    if (Math.abs(diffX) > Math.abs(diffY) && Math.abs(diffX) > 40) {
      if (diffX > 0) {
        handlePrevFullScreenImage();
      } else {
        handleNextFullScreenImage();
      }
    }
  };

  // Hỗ trợ vuốt tay chuyển ảnh trên màn hình cảm ứng điện thoại trong modal chi tiết acc
  const modalTouchStartXRef = useRef(0);
  const modalTouchStartYRef = useRef(0);
  const handleModalTouchStart = (e) => {
    if (!e.touches || e.touches.length === 0) return;
    modalTouchStartXRef.current = e.touches[0].clientX;
    modalTouchStartYRef.current = e.touches[0].clientY;
  };
  const handleModalTouchEnd = (e, total) => {
    if (!e.changedTouches || e.changedTouches.length === 0 || !total || total <= 1) return;
    const diffX = e.changedTouches[0].clientX - modalTouchStartXRef.current;
    const diffY = e.changedTouches[0].clientY - modalTouchStartYRef.current;
    if (Math.abs(diffX) > Math.abs(diffY) && Math.abs(diffX) > 40) {
      if (diffX > 0) {
        setSelectedImageIndex(prev => (prev - 1 + total) % total);
      } else {
        setSelectedImageIndex(prev => (prev + 1) % total);
      }
    }
  };
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false); // State quản lý menu trên điện thoại
  const [showUserDropdown, setShowUserDropdown] = useState(false); // State dropdown menu user

  // --- STATE MODALS ---
  const [buyModalData, setBuyModalData] = useState(null);
  const [buyQuantity, setBuyQuantity] = useState(1);
  const [buyPreferredMethod, setBuyPreferredMethod] = useState('auto');
  const [boostPreferredMethod, setBoostPreferredMethod] = useState('auto');
  const [directQrSession, setDirectQrSession] = useState(null);
  const [guestBoostOrders, setGuestBoostOrders] = useState(() => loadGuestBoostOrders());
  const directQrResetCallbackRef = useRef(null);
  const [rentModalData, setRentModalData] = useState(null);
  const [rentFacePhoto, setRentFacePhoto] = useState(null);
  const [rentCccdPhoto, setRentCccdPhoto] = useState(null);
  const [isSubmittingRent, setIsSubmittingRent] = useState(false);

  const resetRentKycPhotos = () => {
    setRentFacePhoto((prev) => {
      if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return null;
    });
    setRentCccdPhoto((prev) => {
      if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return null;
    });
  };

  const handleSelectRentKycFile = (file, kind) => {
    if (!file) return;
    if (!String(file.type || '').startsWith('image/')) {
      return showToast('Vui lòng chọn tệp hình ảnh hợp lệ!', 'error');
    }
    if (file.size > 10 * 1024 * 1024) {
      return showToast('Ảnh tối đa 10MB!', 'error');
    }
    const previewUrl = URL.createObjectURL(file);
    const setter = kind === 'face' ? setRentFacePhoto : setRentCccdPhoto;
    setter((prev) => {
      if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return { file, previewUrl };
    });
  };
  // STATE MỚI CHO BẢNG QUY ĐỊNH THUÊ NICK
  const [showRentRules, setShowRentRules] = useState(null);
  const [isRulesAccepted, setIsRulesAccepted] = useState(false);
  const [successTxData, setSuccessTxData] = useState(null);
  const [boostingModalData, setBoostingModalData] = useState(null);
  const [copiedText, setCopiedText] = useState('');
  // State cho Hộp quà vòng quay x1 & x10
  const [giftModalData, setGiftModalData] = useState(null);
  const [isGiftOpened, setIsGiftOpened] = useState(false);
  const [spin10ModalData, setSpin10ModalData] = useState(null);
  const [isSpin10Opened, setIsSpin10Opened] = useState(false);
  const [spinActionType, setSpinActionType] = useState('x1'); // 'x1' hoặc 'x10'

  // --- CÁC STATE CỦA VÒNG QUAY ---
  const [isSpinning, setIsSpinning] = useState(false);
  const isSpinningRef = useRef(false);
  useEffect(() => {
    isSpinningRef.current = isSpinning;
  }, [isSpinning]);
  const [rotation, setRotation] = useState(0);
  const [playMode, setPlayMode] = useState('money');

  // --- CẤU HÌNH ---
  const [depositBonusConfig, setDepositBonusConfig] = useState(() => {
    try {
      const saved = localStorage.getItem('shop_deposit_config');
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          minAmount: parsed.minAmount || 50000,
          bonusSpins: parsed.bonusSpins !== undefined ? parsed.bonusSpins : 1
        };
      }
    } catch { /* ignore */ }
    return {
      minAmount: 50000,
      bonusSpins: 1
    };
  });
  const [vouchersDb, setVouchersDb] = useState([]);
  const [adminSearchUser, setAdminSearchUser] = useState('');
  const [adminMessageSearch, setAdminMessageSearch] = useState('');
  const [historyTab, setHistoryTab] = useState(() => localStorage.getItem('shop_history_tab') || 'buy'); // Quản lý Tab đang mở
  useEffect(() => { localStorage.setItem('shop_history_tab', historyTab); }, [historyTab]);
  const [visibleHistoryCount, setVisibleHistoryCount] = useState(5); // Số lượng hiển thị mỗi lần cuộn
  const [visibleUsersCount, setVisibleUsersCount] = useState(8); // Ban đầu chỉ hiện 10 user
  const [visibleDepsClient, setVisibleDepsClient] = useState(5); // Nạp tiền (Khách)
  const [visibleDepsAdmin, setVisibleDepsAdmin] = useState(5);   // Nạp tiền (Admin)
  const [visibleRentsAdmin, setVisibleRentsAdmin] = useState(5); // Thuê nick (Admin)
  const [visibleSpinsClient, setVisibleSpinsClient] = useState(6); // Vòng quay (Khách)
  const [visibleSpinsAdmin, setVisibleSpinsAdmin] = useState(5);   // Vòng quay (Admin)
  const [wheelConfig, setWheelConfig] = useState(() => {
    try {
      const saved = localStorage.getItem('shop_wheel_config');
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          moneyCost: parsed.moneyCost || 20000,
          spinCost: parsed.spinCost || 1,
          ticketPrice: parsed.ticketPrice || 20000,
          ticketSaleEnabled: parsed.ticketSaleEnabled !== false,
          status: parsed.status || 'closed',
          startTime: parsed.startTime || '2026-10-15T00:00:00+07:00',
          endTime: parsed.endTime || '2026-10-31T23:59:59+07:00',
          pityTarget: parsed.pityTarget !== undefined ? Number(parsed.pityTarget) : 120
        };
      }
    } catch { /* ignore */ }
    return {
      moneyCost: 20000,
      spinCost: 1,
      ticketPrice: 20000,
      ticketSaleEnabled: true,
      status: 'closed',
      startTime: '2026-10-15T00:00:00+07:00',
      endTime: '2026-10-31T23:59:59+07:00',
      pityTarget: 120
    };
  });
  const [wheelConfigLoaded, setWheelConfigLoaded] = useState(false);



  const [transactionsDb, setTransactionsDb] = useState(() => { const saved = localStorage.getItem('shop_tx_db'); return saved ? JSON.parse(saved) : []; });
  const [depositRequests, setDepositRequests] = useState(() => { const saved = localStorage.getItem('shop_dep_db'); return saved ? JSON.parse(saved) : []; });
  const [rentRequests, setRentRequests] = useState(() => {
    try {
      const saved = localStorage.getItem('shop_rent_db');
      return saved ? JSON.parse(saved).map(normalizeRentRequestRow) : [];
    } catch {
      return [];
    }
  });
  const [boostingRequests, setBoostingRequests] = useState(() => { const saved = localStorage.getItem('shop_boost_db'); return saved ? JSON.parse(saved) : []; });
  const [approveDepositModal, setApproveDepositModal] = useState(null);

  const [messagesDb, setMessagesDb] = useState(() => { try { const saved = localStorage.getItem('shop_msg_db'); return saved ? JSON.parse(saved) : [{ id: 1, senderId: 2, receiverId: 1, content: 'Chào bạn, chúc bạn mua sắm vui vẻ tại hệ thống!', timestamp: Date.now() - 3600000, isRead: false }]; } catch { return [{ id: 1, senderId: 2, receiverId: 1, content: 'Chào bạn, chúc bạn mua sắm vui vẻ tại hệ thống!', timestamp: Date.now() - 3600000, isRead: false }]; } });

  const [boostingDb, setBoostingDb] = useState(() => {
    const saved = localStorage.getItem('shop_boosting_db');
    return saved ? JSON.parse(saved) : [];
  });

  const [wheelItemsMoneyDb, setWheelItemsMoneyDb] = useState(() => { try { const saved = localStorage.getItem('shop_wheel_money'); return saved ? JSON.parse(saved).sort((a, b) => String(a.id).localeCompare(String(b.id))) : []; } catch { return []; } });
  const [wheelItemsSpinDb, setWheelItemsSpinDb] = useState(() => { try { const saved = localStorage.getItem('shop_wheel_spin'); return saved ? JSON.parse(saved).sort((a, b) => String(a.id).localeCompare(String(b.id))) : []; } catch { return []; } });

  // --- CẤU HÌNH & DỮ LIỆU SỰ KIỆN "LẬT THẺ BÀI PHÙ THỦY" ---
  const [wizardEventConfig, setWizardEventConfig] = useState(() => {
    try {
      const saved = localStorage.getItem('shop_wizard_event_config');
      if (saved) return JSON.parse(saved);
    } catch { /* ignore */ }
    return {
      status: 'hidden', // 'hidden' (Mặc định ẩn ngoài sảnh, Admin tự bật trong Admin Panel)
      startTime: '2026-10-17T05:00:00+07:00',
      pityTarget: 120,
      flipCost: 1,
      bannerTitle: 'Sự Kiện Phù Thủy - Lật Thẻ Ma Thuật',
      bannerSubtitle: 'Lật bài săn Nón Huyền Thoại Phù Thủy - Chắc chắn trúng ở mốc 120 thẻ!'
    };
  });
  const [wizardConfigLoaded, setWizardConfigLoaded] = useState(false);

  // --- CẤU HÌNH & STATE TRANG SHOWCASE MỘNG THIÊN CỬU ---
  const [mtcGameConfig, setMtcGameConfig] = useState(() => {
    const defaults = {
      status: 'public', // 'hidden' (Chỉ Admin thấy) | 'public' (Hiển thị công khai)
      webPlayStatus: 'hidden', // 'hidden' (Ẩn chơi trên web khỏi khách thường, chỉ Admin nội bộ dùng) | 'public' (Hiện công khai)
      apkUrl: '/download/MongThienCuu_s0_beta_online.apk',
      webPlayUrl: 'https://shoptiengaming.com/play/',
      version: '2.6.0-s0-beta',
      notice: MTC_DEFAULT_SHOWCASE_NOTICE
    };
    try {
      const saved = localStorage.getItem('shop_mtc_game_config');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          const normalizedWebUrl =
            !parsed.webPlayUrl || String(parsed.webPlayUrl).includes('.trycloudflare.com')
              ? defaults.webPlayUrl
              : parsed.webPlayUrl;
          const normalizedWebPlayStatus = parsed.webPlayStatus === 'public' ? 'public' : 'hidden';
          return {
            ...defaults,
            ...parsed,
            webPlayUrl: normalizedWebUrl,
            webPlayStatus: normalizedWebPlayStatus
          };
        }
      }
    } catch { /* ignore */ }
    return defaults;
  });
  const [mtcConfigLoaded, setMtcConfigLoaded] = useState(false);
  const [mtcAuthChecked, setMtcAuthChecked] = useState(false);
  const [mtcServerRegistry, setMtcServerRegistry] = useState(null);
  const [registerTurnstileToken, setRegisterTurnstileToken] = useState('');
  const [registerTurnstileReset, setRegisterTurnstileReset] = useState(0);
  const lastRegisterAttemptRef = useRef(0);

  const [wizardCardItems, setWizardCardItems] = useState(() => {
    try {
      const saved = localStorage.getItem('shop_wizard_card_items');
      if (saved) return JSON.parse(saved);
    } catch { /* ignore */ }
    return [
      {
        id: 'hat_wizard_legendary',
        name: 'Nón Phù Thủy Tối Thượng (Huyền Thoại)',
        category: 'Trang bị Nón',
        type: 'hat',
        value: 1,
        rate: 0.5,
        color: '#f59e0b',
        image: '/game-assets/hat_wizard_legendary.png',
        isLegendary: true,
        desc: 'Mũ Phù Thủy Huyền Thoại (+450 Phép & +250 Kháng Phép). Áp dụng bảo hiểm 120 lượt chắc chắn nhận!'
      },
      {
        id: 'item_the_reroll_sieucap',
        name: 'Thẻ Reroll Siêu Cấp',
        category: 'Vật phẩm tiêu hao',
        type: 'consumable',
        value: 1,
        rate: 4.5,
        color: '#ec4899',
        image: '/game-assets/item_the_reroll_sieucap.png',
        isLegendary: false,
        desc: 'Tẩy toàn bộ chỉ số trang bị và đảm bảo ít nhất 2 dòng Cam/Đỏ tối thượng!'
      },
      {
        id: 'item_the_dotpha_giay',
        name: 'Thẻ Đột Phá Giày Thần Tốc',
        category: 'Vật phẩm tiêu hao',
        type: 'consumable',
        value: 1,
        rate: 8.0,
        color: '#a855f7',
        image: '/game-assets/item_the_dotpha_giay.png',
        isLegendary: false,
        desc: 'Đột phá tăng bậc và mở khóa hiệu ứng ẩn cho Giày Thần Tốc.'
      },
      {
        id: 'item_spin_ticket_5',
        name: '5 Thẻ may mắn',
        category: 'Thẻ sự kiện',
        type: 'ticket',
        value: 5,
        rate: 12.0,
        color: '#3b82f6',
        image: '/game-assets/item_spin_ticket_5.png',
        isLegendary: false,
        desc: 'Nhận ngay +5 Thẻ may mắn (Lượt chơi chung Vòng Quay & Lật Thẻ Phù Thủy).'
      },
      {
        id: 'item_attack_turn',
        name: '+3 Lượt Đánh Boss',
        category: 'Vật phẩm tiêu hao',
        type: 'consumable',
        value: 3,
        rate: 15.0,
        color: '#10b981',
        image: '/game-assets/item_attack_turn.png',
        isLegendary: false,
        desc: 'Tăng ngay 3 lượt khiêu chiến Boss Thế Giới để săn trang bị quý hiếm.'
      },
      {
        id: 'gem_ruby',
        name: '500 Hồng Thạch (Ruby)',
        category: 'Tiền tệ',
        type: 'ruby',
        value: 500,
        rate: 18.0,
        color: '#f43f5e',
        image: '/game-assets/gem_ruby.png',
        isLegendary: false,
        desc: '500 Hồng ngọc quý hiếm dùng để mua vật phẩm cao cấp.'
      },
      {
        id: 'currency_coins',
        name: '50.000 Xu Nâng Cấp',
        category: 'Tiền tệ',
        type: 'coins',
        value: 50000,
        rate: 22.0,
        color: '#eab308',
        image: '/game-assets/currency_coins.png',
        isLegendary: false,
        desc: '50.000 Xu dùng để cường hóa trang bị và nâng cấp kỹ năng.'
      },
      {
        id: 'item_the_reroll',
        name: 'Thẻ Tẩy Luyện Thường',
        category: 'Vật phẩm tiêu hao',
        type: 'consumable',
        value: 2,
        rate: 20.0,
        color: '#06b6d4',
        image: '/game-assets/item_the_reroll.png',
        isLegendary: false,
        desc: 'Tẩy lại 1 dòng chỉ số bất kỳ của trang bị.'
      }
    ];
  });
  const [shoesPity, setShoesPity] = useState(() => {
    try {
      const savedUser = localStorage.getItem('shop_cached_user');
      const u = savedUser ? JSON.parse(savedUser) : null;
      if (u?.id) {
        const local = localStorage.getItem(`shop_shoes_pity_${u.id}`);
        if (local !== null) return parseInt(local) || 0;
        if (u.shoes_pity !== undefined) return parseInt(u.shoes_pity) || 0;
      }
      return 0;
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    if (currentUser?.id) {
      const local = localStorage.getItem(`shop_shoes_pity_${currentUser.id}`);
      if (currentUser.shoes_pity !== undefined && currentUser.shoes_pity !== null) {
        const dbPity = parseInt(currentUser.shoes_pity) || 0;
        setShoesPity(dbPity);
        try { localStorage.setItem(`shop_shoes_pity_${currentUser.id}`, dbPity.toString()); } catch { /* ignore */ }
      } else if (local !== null) {
        setShoesPity(parseInt(local) || 0);
      }
    } else {
      setShoesPity(0);
    }
  }, [currentUser?.id, currentUser?.shoes_pity]);

  // --- BỘ ĐẾM BẢO HIỂM SỰ KIỆN "LẬT THẺ BÀI PHÙ THỦY" (120 LƯỢT) ---
  const [wizardPity, setWizardPity] = useState(() => {
    try {
      const savedUser = localStorage.getItem('shop_cached_user');
      const u = savedUser ? JSON.parse(savedUser) : null;
      if (u?.id) {
        const local = localStorage.getItem(`shop_wizard_pity_${u.id}`);
        if (local !== null) return parseInt(local) || 0;
        if (u.wizard_pity !== undefined) return parseInt(u.wizard_pity) || 0;
      }
      return 0;
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    if (currentUser?.id) {
      const local = localStorage.getItem(`shop_wizard_pity_${currentUser.id}`);
      if (currentUser.wizard_pity !== undefined && currentUser.wizard_pity !== null) {
        const dbPity = parseInt(currentUser.wizard_pity) || 0;
        setWizardPity(dbPity);
        try { localStorage.setItem(`shop_wizard_pity_${currentUser.id}`, dbPity.toString()); } catch { /* ignore */ }
      } else if (local !== null) {
        setWizardPity(parseInt(local) || 0);
      }
    } else {
      setWizardPity(0);
    }
  }, [currentUser?.id, currentUser?.wizard_pity]);

  // --- ĐẾM NGƯỢC & QUẢN LÝ TRẠNG THÁI SỰ KIỆN VÒNG QUAY MAY MẮN (VQMM) ---
  const WHEEL_EVENT_START_TIME = useMemo(() => {
    if (wheelConfig?.startTime) {
      const ms = new Date(wheelConfig.startTime).getTime();
      if (!isNaN(ms)) return ms;
    }
    return new Date('2026-10-15T00:00:00+07:00').getTime();
  }, [wheelConfig?.startTime]);

  const WHEEL_EVENT_END_TIME = useMemo(() => {
    if (wheelConfig?.endTime) {
      const ms = new Date(wheelConfig.endTime).getTime();
      if (!isNaN(ms)) return ms;
    }
    return new Date('2026-10-31T23:59:59+07:00').getTime();
  }, [wheelConfig?.endTime]);

  const [currentEventNow, setCurrentEventNow] = useState(() => {
    if (typeof window !== 'undefined' && window.__MOCK_TIME__) {
      return new Date(window.__MOCK_TIME__).getTime();
    }
    return Date.now();
  });

  useEffect(() => {
    const timer = setInterval(() => {
      const nowMs = (typeof window !== 'undefined' && window.__MOCK_TIME__)
        ? new Date(window.__MOCK_TIME__).getTime()
        : Date.now();
      setCurrentEventNow(nowMs);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Chỉ true khi đã tải xong wheel_config từ DB và sự kiện thực sự đang mở công khai cho khách
  const isWheelEventPublicOpen = useMemo(() => {
    if (!wheelConfigLoaded) return false;
    const status = wheelConfig?.status || 'closed';
    if (status === 'hidden' || status === 'closed') return false;
    if (status === 'auto') {
      return currentEventNow >= WHEEL_EVENT_START_TIME && currentEventNow < WHEEL_EVENT_END_TIME;
    }
    // status === 'active': chỉ mở khi chưa quá hạn endTime
    return currentEventNow < WHEEL_EVENT_END_TIME;
  }, [wheelConfigLoaded, currentEventNow, WHEEL_EVENT_START_TIME, WHEEL_EVENT_END_TIME, wheelConfig?.status]);

  // Chỉ cho Admin xem trước (kèm badge "Ẩn") khi đặt chế độ "hidden" hoặc "auto" chưa tới giờ mở.
  // Khi đặt "closed" (Đóng Sự Kiện) hoặc đã quá hạn -> ẩn hoàn toàn cho cả Admin lẫn khách.
  const isWheelAdminPreview = useMemo(() => {
    if (!wheelConfigLoaded) return false;
    const isAdmin = currentUser?.role?.toLowerCase() === 'admin';
    if (!isAdmin || isWheelEventPublicOpen) return false;
    const status = wheelConfig?.status || 'closed';
    if (status === 'hidden') return true;
    if (status === 'auto' && currentEventNow < WHEEL_EVENT_START_TIME) return true;
    return false;
  }, [wheelConfigLoaded, currentUser?.role, isWheelEventPublicOpen, wheelConfig?.status, currentEventNow, WHEEL_EVENT_START_TIME]);

  const isWheelEventExpired = useMemo(() => {
    return !(isWheelEventPublicOpen || isWheelAdminPreview);
  }, [isWheelEventPublicOpen, isWheelAdminPreview]);

  const wheelCountdown = useMemo(() => {
    const isUpcoming = currentEventNow < WHEEL_EVENT_START_TIME;
    const targetMs = isUpcoming ? WHEEL_EVENT_START_TIME : WHEEL_EVENT_END_TIME;
    const diff = Math.max(0, targetMs - currentEventNow);
    const totalSeconds = Math.floor(diff / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return {
      days: String(days).padStart(2, '0'),
      hours: String(hours).padStart(2, '0'),
      minutes: String(minutes).padStart(2, '0'),
      seconds: String(seconds).padStart(2, '0'),
      isExpired: currentEventNow >= WHEEL_EVENT_END_TIME,
      isUpcoming,
      totalSeconds
    };
  }, [currentEventNow, WHEEL_EVENT_START_TIME, WHEEL_EVENT_END_TIME]);

  // Tự động kiểm tra xem Vòng Quay có phần thưởng khả dụng nào không
  const hasActiveWheelRewards = useMemo(() => {
    const allItems = [...(wheelItemsMoneyDb || []), ...(wheelItemsSpinDb || [])];
    return allItems.length > 0 && allItems.some(item => item && (item.quantity === undefined || item.quantity === null || item.quantity > 0));
  }, [wheelItemsMoneyDb, wheelItemsSpinDb]);

  useEffect(() => {
    if (!wheelConfigLoaded) return;
    if (currentView === 'vongquay' && (!hasActiveWheelRewards || isWheelEventExpired)) {
      if (isWheelEventExpired && typeof showToast === 'function') {
        const status = wheelConfig?.status || 'closed';
        if (status === 'hidden') {
          showToast("Sự kiện Vòng Quay May Mắn hiện đang tạm ẩn để bảo trì!", "info");
        } else if (status === 'closed') {
          showToast("Sự kiện Vòng Quay May Mắn hiện đã đóng!", "info");
        } else if (currentEventNow < WHEEL_EVENT_START_TIME) {
          showToast("Sự kiện Vòng Quay May Mắn chưa đến thời gian mở!", "info");
        } else {
          showToast("Sự kiện Vòng Quay May Mắn đã chính thức kết thúc!", "info");
        }
      }
      setCurrentView('dashboard');
    }
  }, [wheelConfigLoaded, currentView, hasActiveWheelRewards, isWheelEventExpired, wheelConfig?.status, currentEventNow, WHEEL_EVENT_START_TIME]);

  // --- LOGIC ẨN / HIỆN & PHÂN QUYỀN SỰ KIỆN PHÙ THỦY ---
  const isWizardEventOpen = useMemo(() => {
    if (!wizardConfigLoaded) return false;
    const status = wizardEventConfig?.status || 'hidden';
    if (status === 'hidden' || status === 'closed') return false;
    if (status === 'public') return true;
    const targetMs = new Date(wizardEventConfig?.startTime || wizardEventConfig?.start_time || '2026-10-17T05:00:00+07:00').getTime();
    // Chế độ 'auto': tự động mở khi đến/qua giờ hẹn startTime
    if (status === 'auto' && !isNaN(targetMs) && currentEventNow >= targetMs) return true;
    return false;
  }, [wizardConfigLoaded, wizardEventConfig, currentEventNow]);

  const isWizardEventVisible = useMemo(() => {
    if (!wizardConfigLoaded) return false;
    const status = wizardEventConfig?.status || 'hidden';
    if (status === 'closed') return false; // Đóng hẳn toàn web (ẩn cả Admin trên menu)
    if (currentUser?.role?.toLowerCase() === 'admin') return true; // Admin thấy kèm nhãn "Admin"/"Admin Test" khi hidden/auto
    return isWizardEventOpen;
  }, [wizardConfigLoaded, wizardEventConfig?.status, currentUser?.role, isWizardEventOpen]);

  const isWizardEventAccessible = useMemo(() => {
    if (!wizardConfigLoaded) return false;
    const status = wizardEventConfig?.status || 'hidden';
    if (status === 'closed') return false;
    if (currentUser?.role?.toLowerCase() === 'admin') return true;
    return isWizardEventOpen;
  }, [wizardConfigLoaded, wizardEventConfig?.status, currentUser?.role, isWizardEventOpen]);

  useEffect(() => {
    if (!wizardConfigLoaded) return;
    if (currentView === 'wizard' && !isWizardEventAccessible) {
      if (typeof showToast === 'function') {
        showToast('Sự kiện Lật Thẻ Bài Phù Thủy chưa mở hoặc đang tạm ẩn!', 'warning');
      }
      setCurrentView('dashboard');
    }
  }, [wizardConfigLoaded, currentView, isWizardEventAccessible]);

  // --- LOGIC ẨN / HIỆN CỔNG GAME MỘNG THIÊN CỬU H5 ---
  const isMtcGameOpen = useMemo(() => mtcGameConfig?.status === 'public', [mtcGameConfig?.status]);
  const isMtcGameVisible = useMemo(() => {
    if (currentUser?.role?.toLowerCase() === 'admin') return true;
    return isMtcGameOpen;
  }, [currentUser?.role, isMtcGameOpen]);
  const isMtcGameAccessible = isMtcGameVisible;
  const isMtcWebPlayPublic = useMemo(() => mtcGameConfig?.webPlayStatus === 'public', [mtcGameConfig?.webPlayStatus]);
  const canUseMtcWebPlay = useMemo(() => currentUser?.role?.toLowerCase() === 'admin' || isMtcWebPlayPublic, [currentUser?.role, isMtcWebPlayPublic]);

  useEffect(() => {
    if (!initialMtcQueryRef.current?.shouldRedirectPlay) return;
    if (!mtcConfigLoaded) return;
    if (!isMtcWebPlayPublic && !mtcAuthChecked) return;

    if (canUseMtcWebPlay) {
      if (typeof window !== 'undefined') {
        window.location.replace('/play/');
      }
      return;
    }

    initialMtcQueryRef.current = { ...initialMtcQueryRef.current, shouldRedirectPlay: false };
    setCurrentView('mongthiencuu');
    if (typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        let changed = false;
        ['play', 'game'].forEach((param) => {
          if (url.searchParams.has(param)) {
            url.searchParams.delete(param);
            changed = true;
          }
        });
        if (changed) {
          const cleanUrl = `${url.pathname}${url.searchParams.toString() ? `?${url.searchParams.toString()}` : ''}${url.hash}`;
          window.history.replaceState({}, document.title, cleanUrl);
        }
      } catch { /* ignore */ }
    }
  }, [mtcConfigLoaded, mtcAuthChecked, isMtcWebPlayPublic, canUseMtcWebPlay]);

  useEffect(() => {
    if (currentView === 'mongthiencuu' && !isMtcGameAccessible) {
      if (typeof showToast === 'function') {
        showToast('Cổng Mộng Thiên Cửu H5 hiện đang tạm ẩn để bảo trì!', 'warning');
      }
      setCurrentView('dashboard');
    }
  }, [currentView, isMtcGameAccessible]);

  // Tự động tải các giao dịch quay thưởng mới nhất từ cộng đồng để hiển thị lên thanh vinh danh (chống spam query khi đổi tab)
  useEffect(() => {
    if (currentView !== 'dashboard' && currentView !== 'vongquay') return undefined;
    const nowMs = Date.now();
    if (nowMs - lastSpinWinsFetchRef.current < 120000) return undefined;
    lastSpinWinsFetchRef.current = nowMs;

    let isSubscribed = true;
    const fetchPublicSpinWins = async () => {
      try {
        const { data: publicWins } = await supabase
          .from('transactions')
          .select('*')
          .eq('type', 'spin_win')
          .order('created_at', { ascending: false })
          .limit(30);

        if (publicWins && isSubscribed) {
          setTransactionsDb(prev => {
            const existingIds = new Set(prev.map(p => p.id));
            const newItems = publicWins.filter(w => !existingIds.has(w.id));
            if (newItems.length === 0) return prev;
            return [...newItems, ...prev];
          });
        }
      } catch { /* ignore */ }
    };

    fetchPublicSpinWins();
    return () => { isSubscribed = false; };
  }, [currentView]);

  // --- LIFTED STATES TỪ CÁC TAB ĐỂ TRÁNH MẤT FOCUS KHI COMPONENT RENDER LẠI ---
  const [profileTab, setProfileTab] = useState('info');
  const messagesEndRef = useRef(null);

  const [isDepositing, setIsDepositing] = useState(false);
  const [depositMethod, setDepositMethod] = useState(() => {
    const deepLink = initialDeepLinkRef.current;
    if (deepLink?.method) return deepLink.method;
    const savedPostLoginMethod = sessionStorage.getItem('post_login_deposit_method');
    if (savedPostLoginMethod === 'card' || savedPostLoginMethod === 'banking') {
      return savedPostLoginMethod;
    }
    return 'banking';
  });

  // Xử lý deep-link nạp tiền từ game (?view=naptien&method=banking|card hoặc ?deposit=1)
  useEffect(() => {
    const deepLink = parseDepositDeepLink();
    if (!deepLink.hasQuery) return;

    const isAuth = hasCachedAuthUser();
    if (deepLink.method) {
      setDepositMethod(deepLink.method);
    }

    if (deepLink.isDepositDeepLink) {
      if (isAuth) {
        setCurrentView('naptien');
      } else {
        sessionStorage.setItem('post_login_view', 'naptien');
        if (deepLink.method) {
          sessionStorage.setItem('post_login_deposit_method', deepLink.method);
        }
        setCurrentView('login');
      }
    } else if (deepLink.method && !isAuth) {
      sessionStorage.setItem('post_login_deposit_method', deepLink.method);
    }

    try {
      const url = new URL(window.location.href);
      let changed = false;
      ['deposit', 'method'].forEach((param) => {
        if (url.searchParams.has(param)) {
          url.searchParams.delete(param);
          changed = true;
        }
      });
      if (changed) {
        const cleanUrl = `${url.pathname}${url.searchParams.toString() ? `?${url.searchParams.toString()}` : ''}${url.hash}`;
        window.history.replaceState({}, document.title, cleanUrl);
      }
    } catch { /* ignore */ }
  }, []);
  const [depositAmount, setDepositAmount] = useState('');
  const [voucherInput, setVoucherInput] = useState('');
  const [payosPaymentData, setPayosPaymentData] = useState(null);
  const [payosSuccess, setPayosSuccess] = useState(false);
  const [payosTimeLeft, setPayosTimeLeft] = useState(600);
  const [liveCardError, setLiveCardError] = useState(null);
  const [cardTelco, setCardTelco] = useState('VIETTEL');
  const [cardAmount, setCardAmount] = useState('');
  const [cardCode, setCardCode] = useState('');
  const [cardSerial, setCardSerial] = useState('');

  const handleCancelDepositClient = async (id) => {
    setConfirmDialog({
      title: 'Hủy đơn nạp',
      message: 'Bạn có chắc chắn muốn hủy đơn nạp tiền này không?',
      onConfirm: async () => {
        const { error } = await supabase.from('deposit_requests').update({ status: 'Đã hủy' }).eq('id', id);
        if (error) {
          showToast("Lỗi khi hủy đơn: " + error.message, 'error');
        } else {
          setDepositRequests(prev => prev.map(req => req.id === id ? { ...req, status: 'Đã hủy' } : req));
          setPayosPaymentData(null);
          showToast("Đã hủy đơn nạp thành công!", 'success');

          // Xóa tin nhắn Telegram
          supabase.functions.invoke('telegram-bot', {
            body: { type: 'delete_request', requestId: id }
          }).catch(err => console.error("Lỗi xóa tin nhắn Telegram:", err));
        }
      }
    });
  };

  const [expandedTx, setExpandedTx] = useState(null);

  const [adminTab, setAdminTab] = useState(() => localStorage.getItem('shop_admin_tab') || 'users');
  useEffect(() => { localStorage.setItem('shop_admin_tab', adminTab); }, [adminTab]);
  useEffect(() => {
    if (currentUser?.role?.toLowerCase() === 'admin' && currentView === 'admin' && adminTab === 'mtc' && !mtcServerRegistry) {
      handleRefreshMtcTunnel(true);
    }
  }, [currentUser?.role, currentView, adminTab, mtcServerRegistry]);
  const [adminWheelType, setAdminWheelType] = useState('money');
  const [showAccModal, setShowAccModal] = useState(false);
  const [editingAccount, setEditingAccount] = useState(null);
  const [adminCoverImage, setAdminCoverImage] = useState(null);
  const [adminDetailImages, setAdminDetailImages] = useState([]);
  const [adminRentOptions, setAdminRentOptions] = useState([{ time: '', price: '' }]);
  const [showUserModal, setShowUserModal] = useState(false);
  const [isGlobalProcessing, setIsGlobalProcessing] = useState(false);
  const [globalProgressText, setGlobalProgressText] = useState('');
  const [isConfirmProcessing, setIsConfirmProcessing] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [viewUserHistory, setViewUserHistory] = useState(null);
  const [showBoostingModal, setShowBoostingModal] = useState(false);
  const [editingBoosting, setEditingBoosting] = useState(null);
  const [adminBoostType, setAdminBoostType] = useState('rank');
  const [isEventMultiPackage, setIsEventMultiPackage] = useState(false);
  const [adminRankOptions, setAdminRankOptions] = useState([{ rank: '', price: '', comboPrice: '', inputType: 'bac', maxPoints: '', basePoints: '', tierCount: 1 }]);
  const [adminGame, setAdminGame] = useState('');
  const [crossfireText, setCrossfireText] = useState('');
  const [adminConfigType, setAdminConfigType] = useState('rank_price');
  const [selectedBoostRank, setSelectedBoostRank] = useState(0);
  const [boostSubTier, setBoostSubTier] = useState('');

  // Helper: số → La Mã (1-10)
  const toRoman = (n) => ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][n - 1] || n.toString();
  const [boostCurrentPoints, setBoostCurrentPoints] = useState('');
  const [boostTargetPoints, setBoostTargetPoints] = useState('');
  const [boostTargetRank, setBoostTargetRank] = useState('');
  const [boostQuantity, setBoostQuantity] = useState(1);
  const [boostUrgency, setBoostUrgency] = useState('');
  const [boostUrgencyError, setBoostUrgencyError] = useState('');
  const [boostSurcharge, setBoostSurcharge] = useState(createInitialBoostSurchargeState);
  const [boostSurchargeError, setBoostSurchargeError] = useState('');
  const [boostUsername, setBoostUsername] = useState('');
  const [boostPassword, setBoostPassword] = useState('');
  const [boostEventCode, setBoostEventCode] = useState('');
  const [adminBoostingImage, setAdminBoostingImage] = useState([]);
  const [adminGameAvatar, setAdminGameAvatar] = useState(null);
  const [adminAccGameAvatar, setAdminAccGameAvatar] = useState(null);

  const getGameInfo = (gameStr) => {
    if (!gameStr) return { name: '', avatar: null, isFeatured: false, allowQuantity: false, maxQuantityPerOrder: 0, installment: null, rentDeposit: 1000000 };
    try {
      const parsed = JSON.parse(gameStr);
      if (parsed && typeof parsed === 'object') {
        const resolvedName = parsed.name || gameStr;
        const parsedRentDeposit = Number(parsed.rentDeposit);
        return {
          name: resolvedName,
          avatar: parsed.avatar || findGamePreset(resolvedName)?.avatar || null,
          isFeatured: parsed.isFeatured || false,
          allowQuantity: parsed.allowQuantity || false,
          maxQuantityPerOrder: parsed.maxQuantityPerOrder || 0,
          installment: parsed.installment || null,
          rentDeposit: Number.isFinite(parsedRentDeposit) && parsedRentDeposit >= 1000000 ? parsedRentDeposit : 1000000
        };
      }
    } catch { /* ignore */ }
    return {
      name: gameStr,
      avatar: findGamePreset(gameStr)?.avatar || null,
      isFeatured: false,
      allowQuantity: false,
      maxQuantityPerOrder: 0,
      installment: null,
      rentDeposit: 1000000
    };
  };
  const [adminBoostingPriceUnit, setAdminBoostingPriceUnit] = useState('');
  const [showWheelModal, setShowWheelModal] = useState(false);
  const [editingWheel, setEditingWheel] = useState(null);
  const [adminWheelImage, setAdminWheelImage] = useState(null);
  const [adminWheelRewardType, setAdminWheelRewardType] = useState('game_attacks');
  const [adminWheelNotify, setAdminWheelNotify] = useState(false);
  const [showVoucherModal, setShowVoucherModal] = useState(false);
  const [editingVoucher, setEditingVoucher] = useState(null);
  const [editRentModal, setEditRentModal] = useState(null);
  const [activeChatUser, setActiveChatUser] = useState(null);
  const chatMessagesEndRef = useRef(null);
  const [onlineUserIds, setOnlineUserIds] = useState(() => new Set());
  const [typingUsers, setTypingUsers] = useState({});
  const [chatSoundEnabled, setChatSoundEnabledState] = useState(() => getChatSoundEnabled());
  const publicChannelRef = useRef(null);
  const publicChannelReadyRef = useRef(false);
  const typingTimersRef = useRef({});
  const lastTypingSentRef = useRef({});
  const currentViewRef = useRef(currentView);
  const adminTabRef = useRef(adminTab);
  const profileTabRef = useRef(profileTab);
  const activeChatUserRef = useRef(activeChatUser);
  const usersDbRef = useRef(usersDb);
  const chatSoundEnabledRef = useRef(chatSoundEnabled);
  const showToastRef = useRef(null);

  useEffect(() => { currentViewRef.current = currentView; }, [currentView]);
  useEffect(() => { adminTabRef.current = adminTab; }, [adminTab]);
  useEffect(() => { profileTabRef.current = profileTab; }, [profileTab]);
  useEffect(() => { activeChatUserRef.current = activeChatUser; }, [activeChatUser]);
  useEffect(() => { usersDbRef.current = usersDb; }, [usersDb]);
  useEffect(() => { chatSoundEnabledRef.current = chatSoundEnabled; }, [chatSoundEnabled]);

  const handleToggleChatSound = useCallback(() => {
    setChatSoundEnabledState((prev) => {
      const next = !prev;
      setChatSoundEnabled(next);
      if (next) {
        playChatNotificationSound();
        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
          Notification.requestPermission().catch(() => { });
        }
        showToastRef.current?.('Đã bật âm báo & thông báo tin nhắn mới!', 'success');
      } else {
        showToastRef.current?.('Đã tắt âm báo tin nhắn mới.', 'info');
      }
      return next;
    });
  }, []);

  const sendChatTyping = useCallback((toUserId, isTyping = true) => {
    if (!publicChannelReadyRef.current || !publicChannelRef.current) return;
    const fromId = currentUserRef.current?.id;
    if (!fromId || !toUserId) return;
    const nowMs = Date.now();
    if (isTyping) {
      const lastSent = lastTypingSentRef.current[toUserId] || 0;
      if (nowMs - lastSent < 2500) return;
      lastTypingSentRef.current[toUserId] = nowMs;
    } else {
      delete lastTypingSentRef.current[toUserId];
    }
    publicChannelRef.current.send({
      type: 'broadcast',
      event: 'chat_typing',
      payload: { fromId, toId: toUserId, isTyping: Boolean(isTyping) },
    });
  }, []);
  // --- ĐOẠN NÀY ĐỂ HÚT DỮ LIỆU TỪ MÁY CHỦ SUPABASE ---
  // Tự động kiểm tra mỗi khi khách chuyển trang
  // STATE: Ghi nhớ việc khách bấm "Không hiển thị lại" (Lưu trên RAM, F5 là tự reset về false)
  const [dismissNotice, setDismissNotice] = useState(() => Boolean(initialShareAccRef.current));
  const [showSpinRules, setShowSpinRules] = useState(false);
  const [dismissSpinRules, setDismissSpinRules] = useState(false);
  const [commentsDb, setCommentsDb] = useState(() => { const saved = localStorage.getItem('shop_comments_db'); return saved ? JSON.parse(saved) : []; });
  const [showReportedCommentsModal, setShowReportedCommentsModal] = useState(false);
  const [showEditHistoryId, setShowEditHistoryId] = useState(null);

  // 1. Kích hoạt bảng Trang Chủ (Sảnh chính)
  useEffect(() => {
    if (currentView === 'dashboard' && !dismissNotice && !viewingAcc && !pendingShareAccKey && hasActiveWheelRewards && isWheelEventPublicOpen) {
      // Đợi 0.3s cho web load xong giao diện rồi mới nảy bảng lên (Tránh bị React nuốt lệnh)
      const timer = setTimeout(() => setShowSpinNotice(true), 300);
      return () => clearTimeout(timer);
    } else {
      setShowSpinNotice(false); // Chuyển sang tab khác hoặc khi sự kiện ẩn/đóng là tự động tắt bảng
    }
  }, [currentView, dismissNotice, viewingAcc, pendingShareAccKey, hasActiveWheelRewards, isWheelEventPublicOpen]);

  // 2. Kích hoạt bảng Vòng Quay
  useEffect(() => {
    if (currentView === 'vongquay' && !dismissSpinRules) {
      const timer = setTimeout(() => setShowSpinRules(true), 300);
      return () => clearTimeout(timer);
    } else {
      setShowSpinRules(false);
    }
  }, [currentView, dismissSpinRules]); useEffect(() => {
    const fetchInitialData = async () => {

      // 1. TẢI CÁC DỮ LIỆU CÔNG KHAI NGAY LẬP TỨC

      // 1. CHẠY SONG SONG CÁC TIẾN TRÌNH ĐỂ GIẢM ĐỘ TRỄ & TIẾT KIỆM EGRESS SUPABASE
      const publicDataPromise = Promise.all([
        supabase.from('accounts').select('*'),
        supabase.from('boosting').select('*').order('id', { ascending: false }),
        supabase.from('wheel_items').select('*').order('id', { ascending: true }),
        supabase.from('vouchers').select('*'),
        supabase.from('comments').select('*, users(name, avatar_url, role)').order('is_pinned', { ascending: false }).order('created_at', { ascending: false }).limit(200)
      ]).then(([accRes, boostRes, wheelRes, voucherRes, commentsRes]) => {
        if (accRes.data) {
          const fixedAccounts = accRes.data.map(acc => {
            let fixedRentOptions = acc.rentOptions;
            if (typeof fixedRentOptions === 'string') {
              try { fixedRentOptions = JSON.parse(fixedRentOptions); } catch { fixedRentOptions = []; }
            }
            if (!Array.isArray(fixedRentOptions)) fixedRentOptions = [];

            let fixedDetailImages = acc.detailImages;
            if (typeof fixedDetailImages === 'string') {
              try { fixedDetailImages = JSON.parse(fixedDetailImages); } catch { fixedDetailImages = []; }
            }
            if (!Array.isArray(fixedDetailImages)) fixedDetailImages = [];

            let fixedTags = acc.tags;
            if (typeof fixedTags === 'string') {
              try {
                let parsed = JSON.parse(fixedTags);
                fixedTags = Array.isArray(parsed) ? parsed : fixedTags.split(',').map(t => t.trim());
              } catch {
                fixedTags = fixedTags.split(',').map(t => t.trim());
              }
            }
            if (!Array.isArray(fixedTags)) fixedTags = [];

            return {
              ...acc,
              rentOptions: fixedRentOptions,
              detailImages: fixedDetailImages,
              tags: fixedTags,
              rentedUntil: acc.rentedUntil || acc.renteduntil || null,
              rentStartedAt: acc.rentStartedAt || acc.rentstartedat || null,
              currentRenterId: acc.currentRenterId || acc.currentrenterid || null
            };
          });
          setAccountsDb(fixedAccounts);
          localStorage.setItem('shop_accounts_db', JSON.stringify(fixedAccounts));
        }
        if (boostRes.data) {
          setBoostingDb(boostRes.data);
          localStorage.setItem('shop_boosting_db', JSON.stringify(boostRes.data));
        }
        if (wheelRes.data) {
          const sortedWheelRes = [...wheelRes.data].sort((a, b) => String(a.id).localeCompare(String(b.id)));
          const moneyItems = sortedWheelRes.filter(w => w.wheel_type === 'money').map(w => ({
            ...w,
            notify_on_win: w.notify_on_win !== undefined && w.notify_on_win !== null ? Boolean(w.notify_on_win) : getWheelNotifyFallback(w.id)
          }));
          const spinItems = sortedWheelRes.filter(w => w.wheel_type === 'spin').map(w => {
            const n = String(w.name || '').toLowerCase();
            const t = String(w.type || '').toLowerCase();
            let img = w.image;
            if (t === 'game_shoes_legendary' || n.includes('giày')) {
              img = getShoesImage(img) || LEGENDARY_SHOES_IMG;
            } else if (!img) {
              if (t === 'game_coins' || n.includes('xu')) img = '/game-assets/gold_coin.png';
              else if (t === 'game_attacks' || n.includes('lượt đánh') || n.includes('đánh boss')) img = '/game-assets/weapon_song_dao.png';
              else if (t === 'game_boss_chests' || n.includes('hòm boss')) img = '/game-assets/mystery_box_closed.png';
              else if (t === 'game_royal_chests' || n.includes('hoàng kim')) img = '/game-assets/royal_chest.png';
              else if (t === 'game_essence_stone' || n.includes('tinh hoa')) img = '/game-assets/da_tinh_hoa.png';
              else if (t === 'game_ring_crystal' || n.includes('tinh thể')) img = '/game-assets/ring_crystal.png';
            }

            const itemNotify = w.notify_on_win !== undefined && w.notify_on_win !== null ? Boolean(w.notify_on_win) : getWheelNotifyFallback(w.id);

            if (n.includes('xu') && (w.type === 'other' || w.type === 'game_coins' || w.id === 'WHEEL_GAME_COINS')) {
              return {
                ...w,
                image: img,
                type: 'game_coins',
                name: (w.name && w.name.includes('50,000')) ? '+20 Xu Nâng Cấp' : (w.name || '+20 Xu Nâng Cấp'),
                value: (w.value === 50000 || !w.value) ? 20 : Number(w.value),
                rate: (w.rate === '25%' && (w.value === 20 || w.value === 50000)) ? '5%' : w.rate,
                notify_on_win: itemNotify
              };
            }
            if (w.id === 'WHEEL_GAME_NONE' && w.rate === '24.5%') {
              return { ...w, image: img, rate: '44.5%', notify_on_win: itemNotify };
            }
            return { ...w, image: img, notify_on_win: itemNotify };
          });
          setWheelItemsMoneyDb(moneyItems);
          setWheelItemsSpinDb(spinItems);
          try { localStorage.setItem('shop_wheel_money', JSON.stringify(moneyItems)); } catch { /* ignore */ }
          try { localStorage.setItem('shop_wheel_spin', JSON.stringify(spinItems)); } catch { /* ignore */ }
        }
        if (voucherRes.data) setVouchersDb(voucherRes.data);
        if (commentsRes && commentsRes.data) {
          setCommentsDb(commentsRes.data);
          localStorage.setItem('shop_comments_db', JSON.stringify(commentsRes.data));
        }
      }).finally(() => {
        setAccountsLoadedFromServer(true);
      });

      // GỘP 5 TRUY VẤN site_config THÀNH 1 REQUEST DUY NHẤT (tránh tải game_auction_market ~103KB)
      const configPromise = (async () => {
        try {
          const { data: cfgRows } = await supabase
            .from('site_config')
            .select('id, value')
            .in('id', ['deposit_bonus', 'wheel_config', 'wizard_event_config', 'wizard_card_items', 'mtc_game_config']);

          const cfgMap = new Map((cfgRows || []).map((row) => [row.id, row.value]));

          const depositVal = cfgMap.get('deposit_bonus');
          if (depositVal) {
            setDepositBonusConfig(depositVal);
            localStorage.setItem('shop_deposit_config', JSON.stringify(depositVal));
          } else {
            const savedDepositConfig = localStorage.getItem('shop_deposit_config');
            if (savedDepositConfig) {
              try { setDepositBonusConfig(JSON.parse(savedDepositConfig)); } catch { /* ignore */ }
            }
          }

          const wheelVal = cfgMap.get('wheel_config');
          if (wheelVal) {
            setWheelConfig(prev => {
              const merged = { ...prev, ...wheelVal };
              try { localStorage.setItem('shop_wheel_config', JSON.stringify(merged)); } catch { /* ignore */ }
              return merged;
            });
          }

          const wzCfgVal = cfgMap.get('wizard_event_config');
          if (wzCfgVal) {
            setWizardEventConfig(prev => ({ ...prev, ...wzCfgVal }));
            localStorage.setItem('shop_wizard_event_config', JSON.stringify(wzCfgVal));
          }

          const wzItemsVal = cfgMap.get('wizard_card_items');
          if (Array.isArray(wzItemsVal) && wzItemsVal.length > 0) {
            setWizardCardItems(wzItemsVal);
            localStorage.setItem('shop_wizard_card_items', JSON.stringify(wzItemsVal));
          }

          const mtcVal = cfgMap.get('mtc_game_config');
          if (mtcVal) {
            setMtcGameConfig(prev => {
              const merged = {
                ...prev,
                ...mtcVal,
                webPlayStatus: mtcVal.webPlayStatus === 'public' ? 'public' : 'hidden'
              };
              try { localStorage.setItem('shop_mtc_game_config', JSON.stringify(merged)); } catch { /* ignore */ }
              return merged;
            });
          }
        } catch {
          const savedDepositConfig = localStorage.getItem('shop_deposit_config');
          if (savedDepositConfig) {
            try { setDepositBonusConfig(JSON.parse(savedDepositConfig)); } catch { /* ignore */ }
          }
        } finally {
          setWheelConfigLoaded(true);
          setWizardConfigLoaded(true);
          setMtcConfigLoaded(true);
        }
      })();

      // 2. KIỂM TRA ĐĂNG NHẬP NGẦM & TẢI DỮ LIỆU THEO CHỨC VỤ (CHẠY SONG SONG VỚI PUBLIC DATA)
      const userDataPromise = (async () => {
        try {
          const { data: { session } } = await supabase.auth.getSession();

          if (session) {
            // Tìm xem ai đang đăng nhập
            const { data: user } = await supabase.from('users').select('id, name, phone, email, balance, spins, rentFund, role, is_trusted, is_cccd_verified, is_email_verified, avatar_url, last_active, is_locked, cccd_number, created_at, linked_game_id, shoes_pity').eq('id', session.user.id).single();

            if (user && !user.is_locked) {
              // Tra cứu linked_game_id từ Supabase game_orders (OTP completed) - ưu tiên server để tránh cache sai lệch giữa các tài khoản
              let linkedGameId = null;
              try {
                const { data: completedOtp } = await supabase
                  .from('game_orders')
                  .select('result, user_id')
                  .eq('package_id', 'account_link_otp')
                  .eq('status', 'completed')
                  .or(`web_user.eq."${user.id}",rewards->>web_user_id.eq."${user.id}"`)
                  .order('completed_at', { ascending: false })
                  .limit(1)
                  .maybeSingle();
                if (completedOtp) {
                  linkedGameId = completedOtp.result?.game_user_id || completedOtp.user_id;
                }
              } catch (e) {
                console.log("OTP link lookup:", e);
              }

              if (!linkedGameId && user.linked_game_id) {
                linkedGameId = user.linked_game_id;
              }
              if (!linkedGameId) {
                linkedGameId = localStorage.getItem(`shop_linked_game_id_${user.id}`);
              }

              if (linkedGameId) {
                localStorage.setItem(`shop_linked_game_id_${user.id}`, linkedGameId);
                if (!user.linked_game_id) {
                  supabase.from('users').update({ linked_game_id: linkedGameId }).eq('id', user.id).then(() => { });
                }
              } else {
                localStorage.removeItem(`shop_linked_game_id_${user.id}`);
              }
              const enrichedUser = linkedGameId ? { ...user, linked_game_id: linkedGameId } : user;

              // TỰ ĐỘNG CỘNG LƯỢT QUAY KHI MUA VÉ VÒNG QUAY TỪ GAME
              try {
                let spinFilter = `web_user.eq."${user.id}"`;
                if (linkedGameId) {
                  const cleanL = linkedGameId.toLowerCase().replace(/^@/, '');
                  spinFilter += `,user_id.eq."${cleanL}",user_id.eq."@${cleanL}"`;
                }
                const { data: pendingSpinOrders } = await supabase
                  .from('game_orders')
                  .select('id, rewards')
                  .eq('package_id', 'add_spin_tickets')
                  .eq('status', 'pending')
                  .or(spinFilter);

                if (pendingSpinOrders && pendingSpinOrders.length > 0) {
                  const pendingIds = pendingSpinOrders.map(spo => spo.id).filter(Boolean);
                  if (pendingIds.length > 0) {
                    const { data: claimRes, error: claimErr } = await supabase.rpc('rpc_claim_spin_tickets', {
                      p_order_ids: pendingIds
                    });
                    if (!claimErr && claimRes?.success && claimRes.claimed_spins > 0) {
                      enrichedUser.spins = claimRes.new_spins;
                      setTimeout(() => {
                        showToast(`🎉 Bạn vừa nhận được +${claimRes.claimed_spins} Lượt Quay Vòng Quay từ nhân vật game!`, 'success');
                      }, 1200);
                    }
                  }
                }
              } catch (e_spin) {
                console.warn("Lỗi đồng bộ vé quay từ game:", e_spin);
              }

              setCurrentUser(enrichedUser);
              localStorage.setItem('shop_cached_user', JSON.stringify(enrichedUser));
              const pendingView = initialDeepLinkRef.current?.isDepositDeepLink
                ? 'naptien'
                : sessionStorage.getItem('post_login_view');
              const pendingMethod = initialDeepLinkRef.current?.method
                || sessionStorage.getItem('post_login_deposit_method');
              const pendingAcc = sessionStorage.getItem('post_login_acc');
              initialDeepLinkRef.current = { isDepositDeepLink: false, method: null, hasQuery: false };
              sessionStorage.removeItem('post_login_view');
              sessionStorage.removeItem('post_login_deposit_method');
              sessionStorage.removeItem('post_login_acc');
              if (pendingMethod === 'card' || pendingMethod === 'banking') {
                setDepositMethod(pendingMethod);
              }
              if (pendingAcc && (!pendingView || pendingView === 'dashboard')) {
                setCurrentView('dashboard');
                setPendingShareAccKey(pendingAcc);
              } else if (pendingView) {
                setCurrentView(pendingView);
              }

              // GIẢI QUYẾT LỖI MẤT QUYỀN ADMIN (Chữ Hoa/Thường)
              const role = (user.role || 'user').toLowerCase();

              if (role === 'admin') {
                // QUYỀN ADMIN: TẢI TOÀN BỘ DATABASE VỀ PANEL
                const [usersRes, txRes, depRes, rentRes, msgRes, boostReqRes] = await Promise.all([
                  supabase.from('users').select('id, name, phone, email, balance, spins, rentFund, role, is_trusted, is_cccd_verified, is_email_verified, avatar_url, last_active, is_locked, cccd_number, created_at, linked_game_id, shoes_pity').order('id', { ascending: false }),
                  supabase.from('transactions').select('*').order('created_at', { ascending: false }).limit(300),
                  supabase.from('deposit_requests').select('*').not('type', 'in', NON_WALLET_DEPOSIT_FILTER).order('created_at', { ascending: false }).limit(300),
                  supabase.from('rent_requests').select('*').order('created_at', { ascending: false }).limit(200),
                  supabase.from('messages').select('*').order('timestamp', { ascending: false }).limit(1000),
                  supabase.from('boosting_requests').select('*').order('created_at', { ascending: false }).limit(200)
                ]);

                if (usersRes.data) { setUsersDb(usersRes.data); try { localStorage.setItem('shop_users_db', JSON.stringify(usersRes.data)); } catch { /* ignore */ } }
                if (txRes.data) { setTransactionsDb(txRes.data); try { localStorage.setItem('shop_tx_db', JSON.stringify(txRes.data)); } catch { /* ignore */ } }
                if (depRes.data) { setDepositRequests(depRes.data); try { localStorage.setItem('shop_dep_db', JSON.stringify(depRes.data)); } catch { /* ignore */ } }
                if (msgRes.data) { const orderedMsgs = [...msgRes.data].reverse(); setMessagesDb(orderedMsgs); try { localStorage.setItem('shop_msg_db', JSON.stringify(orderedMsgs)); } catch { /* ignore */ } }
                if (boostReqRes.data) {
                  const fixedBoostReqs = boostReqRes.data.map(r => {
                    let parsedInfo = r.info;
                    if (typeof parsedInfo === 'string') {
                      try { parsedInfo = JSON.parse(parsedInfo); } catch { parsedInfo = {}; }
                    }
                    return {
                      ...r,
                      info: parsedInfo || {},
                      boostingTitle: r.boostingTitle || r.boostingtitle || '',
                      boostingId: r.boostingId || r.boostingid || ''
                    };
                  });
                  setBoostingRequests(fixedBoostReqs);
                  try { localStorage.setItem('shop_boost_db', JSON.stringify(fixedBoostReqs)); } catch { /* ignore */ }
                }
                if (rentRes.data) {
                  const fixedRentReqs = rentRes.data.map(normalizeRentRequestRow);
                  setRentRequests(fixedRentReqs);
                  try { localStorage.setItem('shop_rent_db', JSON.stringify(fixedRentReqs)); } catch { /* ignore */ }
                }
              } else {
                // QUYỀN KHÁCH: CHỈ TẢI CỦA KHÁCH
                const [myTx, myDep, myRent, myMsg, myBoostReq, adminRes] = await Promise.all([
                  supabase.from('transactions').select('*').eq('user', user.name).order('created_at', { ascending: false }).limit(100),
                  supabase.from('deposit_requests').select('*').eq('userId', session.user.id).not('type', 'in', NON_WALLET_DEPOSIT_FILTER).order('created_at', { ascending: false }).limit(100),
                  supabase.from('rent_requests').select('*').eq('userId', session.user.id).order('created_at', { ascending: false }).limit(100),
                  supabase.from('messages').select('*').or(`senderId.eq.${session.user.id},receiverId.eq.${session.user.id}`).order('timestamp', { ascending: false }).limit(500),
                  supabase.from('boosting_requests').select('*').eq('user', user.name).order('created_at', { ascending: false }).limit(100), // <--- Đã thêm lệnh lấy Cày Thuê
                  supabase.from('users').select('id, name, phone, email, balance, spins, rentFund, role, is_trusted, is_cccd_verified, is_email_verified, avatar_url, last_active, is_locked, cccd_number, created_at, linked_game_id, shoes_pity').eq('role', 'admin').limit(1).maybeSingle()
                ]);

                if (myTx.data) { setTransactionsDb(myTx.data); try { localStorage.setItem('shop_tx_db', JSON.stringify(myTx.data)); } catch { /* ignore */ } }
                if (myDep.data) { setDepositRequests(myDep.data); try { localStorage.setItem('shop_dep_db', JSON.stringify(myDep.data)); } catch { /* ignore */ } }
                if (myMsg.data) { const orderedMyMsgs = [...myMsg.data].reverse(); setMessagesDb(orderedMyMsgs); try { localStorage.setItem('shop_msg_db', JSON.stringify(orderedMyMsgs)); } catch { /* ignore */ } }
                if (adminRes.data) { setUsersDb([adminRes.data]); try { localStorage.setItem('shop_users_db', JSON.stringify([adminRes.data])); } catch { /* ignore */ } }
                if (myRent.data) {
                  const fixedRentReqs = myRent.data.map(normalizeRentRequestRow);
                  setRentRequests(fixedRentReqs);
                  try { localStorage.setItem('shop_rent_db', JSON.stringify(fixedRentReqs)); } catch { /* ignore */ }
                }
                // Lọc và hiển thị Cày Thuê cho khách
                if (myBoostReq.data) {
                  const fixedBoostReqs = myBoostReq.data.map(r => {
                    let parsedInfo = r.info;
                    if (typeof parsedInfo === 'string') {
                      try { parsedInfo = JSON.parse(parsedInfo); } catch { parsedInfo = {}; }
                    }
                    return {
                      ...r,
                      info: parsedInfo || {},
                      boostingTitle: r.boostingTitle || r.boostingtitle || '',
                      boostingId: r.boostingId || r.boostingid || ''
                    };
                  });
                  setBoostingRequests(fixedBoostReqs);
                  try { localStorage.setItem('shop_boost_db', JSON.stringify(fixedBoostReqs)); } catch { /* ignore */ }
                }
              }
            }
          } else {
            if (localStorage.getItem('shop_cached_user')) {
              localStorage.removeItem('shop_cached_user');
              localStorage.removeItem('shop_tx_db');
              localStorage.removeItem('shop_dep_db');
              localStorage.removeItem('shop_rent_db');
              localStorage.removeItem('shop_boost_db');
              localStorage.removeItem('shop_users_db');
              localStorage.removeItem('shop_msg_db');
              localStorage.removeItem('shop_comments_db');
              setRentRequests([]);
              setCurrentUser(null);
              if (initialDeepLinkRef.current?.isDepositDeepLink) {
                sessionStorage.setItem('post_login_view', 'naptien');
                if (initialDeepLinkRef.current.method) {
                  sessionStorage.setItem('post_login_deposit_method', initialDeepLinkRef.current.method);
                }
              } else if (initialDeepLinkRef.current?.method) {
                sessionStorage.setItem('post_login_deposit_method', initialDeepLinkRef.current.method);
              }
              setCurrentView('login');
              showToast("Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại!", "error");
            }
          }
        } finally {
          setMtcAuthChecked(true);
        }
      })();

      // ĐỢI CẢ 3 TIẾN TRÌNH HOÀN THÀNH (Tiết kiệm được ít nhất 2 vòng chờ mạng)
      await Promise.all([publicDataPromise, configPromise, userDataPromise]);
    };

    fetchInitialData();

    // --- HỆ THỐNG ĐẾM LƯỢT TRUY CẬP ---
    const trackVisitor = async () => {
      const { data } = await supabase.from('site_stats').select('views').eq('id', 1).maybeSingle();
      let currentViews = data ? data.views : 0;

      // Dùng sessionStorage để khách F5 không bị cộng dồn ảo (Chỉ tính 1 lượt/1 phiên mở web)
      if (!sessionStorage.getItem('has_visited')) {
        currentViews += 1;
        if (data) {
          await supabase.from('site_stats').update({ views: currentViews }).eq('id', 1);
        } else {
          await supabase.from('site_stats').insert([{ id: 1, views: currentViews }]);
        }
        sessionStorage.setItem('has_visited', 'true');
      }
      setVisitorCount(currentViews);
    };

    trackVisitor();
  }, []);
  // Global Time State
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);
  // --- HỆ THỐNG LẮNG NGHE DỮ LIỆU REALTIME (GOM KÊNH ĐỂ TIẾT KIỆM FREE TIER SUPABASE) ---
  // Kênh 1: Dữ liệu công khai chung (1 kênh duy nhất cho wheel_items, comments, accounts, boosting)
  useEffect(() => {
    const publicChannel = supabase.channel('realtime-public', {
      config: { broadcast: { self: false } },
    })
      .on('presence', { event: 'sync' }, () => {
        const nextIds = extractOnlineUserIdsFromPresence(publicChannel.presenceState());
        setOnlineUserIds((prev) => {
          if (prev.size === nextIds.size) {
            let identical = true;
            for (const id of nextIds) {
              if (!prev.has(id)) {
                identical = false;
                break;
              }
            }
            if (identical) return prev;
          }
          return nextIds;
        });
      })
      .on('broadcast', { event: 'chat_typing' }, ({ payload }) => {
        const meId = currentUserRef.current?.id;
        if (!meId || !payload?.fromId || payload?.toId !== meId) return;
        const fromId = payload.fromId;
        if (typingTimersRef.current[fromId]) {
          clearTimeout(typingTimersRef.current[fromId]);
          delete typingTimersRef.current[fromId];
        }
        if (payload.isTyping === false) {
          setTypingUsers((prev) => {
            if (!prev[fromId]) return prev;
            const next = { ...prev };
            delete next[fromId];
            return next;
          });
          return;
        }
        setTypingUsers((prev) => ({ ...prev, [fromId]: Date.now() + 4000 }));
        typingTimersRef.current[fromId] = setTimeout(() => {
          delete typingTimersRef.current[fromId];
          setTypingUsers((prev) => {
            if (!prev[fromId]) return prev;
            const next = { ...prev };
            delete next[fromId];
            return next;
          });
        }, 4000);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'wheel_items' }, async () => {
        try {
          if (isSpinningRef.current) return;
          const { data } = await supabase.from('wheel_items').select('*').order('id', { ascending: true });
          if (data) {
            const sortedData = [...data].sort((a, b) => String(a.id).localeCompare(String(b.id)));
            const moneyItems = sortedData.filter(w => w.wheel_type === 'money').map(w => ({
              ...w,
              notify_on_win: w.notify_on_win !== undefined && w.notify_on_win !== null ? Boolean(w.notify_on_win) : getWheelNotifyFallback(w.id)
            }));
            const spinItems = sortedData.filter(w => w.wheel_type === 'spin').map(w => {
              const n = String(w.name || '').toLowerCase();
              const t = String(w.type || '').toLowerCase();
              let img = w.image;
              if (t === 'game_shoes_legendary' || n.includes('giày')) {
                img = getShoesImage(img) || LEGENDARY_SHOES_IMG;
              } else if (!img) {
                if (t === 'game_coins' || n.includes('xu')) img = '/game-assets/gold_coin.png';
                else if (t === 'game_attacks' || n.includes('lượt đánh') || n.includes('đánh boss')) img = '/game-assets/weapon_song_dao.png';
                else if (t === 'game_boss_chests' || n.includes('hòm boss')) img = '/game-assets/mystery_box_closed.png';
                else if (t === 'game_royal_chests' || n.includes('hoàng kim')) img = '/game-assets/royal_chest.png';
                else if (t === 'game_essence_stone' || n.includes('tinh hoa')) img = '/game-assets/da_tinh_hoa.png';
                else if (t === 'game_ring_crystal' || n.includes('tinh thể')) img = '/game-assets/ring_crystal.png';
              }
              const itemNotify = w.notify_on_win !== undefined && w.notify_on_win !== null ? Boolean(w.notify_on_win) : getWheelNotifyFallback(w.id);
              if (n.includes('xu') && (w.type === 'other' || w.type === 'game_coins' || w.id === 'WHEEL_GAME_COINS')) {
                return {
                  ...w,
                  image: img,
                  type: 'game_coins',
                  name: (w.name && w.name.includes('50,000')) ? '+20 Xu Nâng Cấp' : (w.name || '+20 Xu Nâng Cấp'),
                  value: (w.value === 50000 || !w.value) ? 20 : Number(w.value),
                  rate: (w.rate === '25%' && (w.value === 20 || w.value === 50000)) ? '5%' : w.rate,
                  notify_on_win: itemNotify
                };
              }
              if (w.id === 'WHEEL_GAME_NONE' && w.rate === '24.5%') {
                return { ...w, image: img, rate: '44.5%', notify_on_win: itemNotify };
              }
              return { ...w, image: img, notify_on_win: itemNotify };
            });
            setWheelItemsMoneyDb(moneyItems);
            setWheelItemsSpinDb(spinItems);
            try { localStorage.setItem('shop_wheel_money', JSON.stringify(moneyItems)); } catch { /* ignore */ }
            try { localStorage.setItem('shop_wheel_spin', JSON.stringify(spinItems)); } catch { /* ignore */ }
          }
        } catch (e) {
          console.warn("Lỗi sync realtime wheel_items:", e);
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'comments' }, async () => {
        const { data } = await supabase.from('comments').select('*, users(name, avatar_url, role)').order('is_pinned', { ascending: false }).order('created_at', { ascending: false }).limit(200);
        if (data) setCommentsDb(data);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'accounts' }, (payload) => {
        if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
          const acc = payload.new;
          let fixedRentOptions = acc.rentOptions;
          if (typeof fixedRentOptions === 'string') {
            try { fixedRentOptions = JSON.parse(fixedRentOptions); } catch { fixedRentOptions = []; }
          }
          if (!Array.isArray(fixedRentOptions)) fixedRentOptions = [];

          let fixedDetailImages = acc.detailImages;
          if (typeof fixedDetailImages === 'string') {
            try { fixedDetailImages = JSON.parse(fixedDetailImages); } catch { fixedDetailImages = []; }
          }
          if (!Array.isArray(fixedDetailImages)) fixedDetailImages = [];

          let fixedTags = acc.tags;
          if (typeof fixedTags === 'string') {
            try {
              let parsed = JSON.parse(fixedTags);
              fixedTags = Array.isArray(parsed) ? parsed : fixedTags.split(',').map(t => t.trim());
            } catch {
              fixedTags = fixedTags.split(',').map(t => t.trim());
            }
          }
          if (!Array.isArray(fixedTags)) fixedTags = [];

          const formattedAcc = {
            ...acc,
            rentOptions: fixedRentOptions,
            detailImages: fixedDetailImages,
            tags: fixedTags,
            rentedUntil: acc.rentedUntil || acc.renteduntil || null,
            rentStartedAt: acc.rentStartedAt || acc.rentstartedat || null,
            currentRenterId: acc.currentRenterId || acc.currentrenterid || null
          };

          setAccountsDb(prev => {
            const exists = prev.some(a => a.id === formattedAcc.id);
            if (exists) {
              return prev.map(a => a.id === formattedAcc.id ? formattedAcc : a);
            }
            return [formattedAcc, ...prev];
          });
        } else if (payload.eventType === 'DELETE') {
          setAccountsDb(prev => prev.filter(a => a.id !== payload.old.id));
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'boosting' }, (payload) => {
        if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
          setBoostingDb(prev => {
            const exists = prev.some(b => b.id === payload.new.id);
            if (exists) {
              return prev.map(b => b.id === payload.new.id ? payload.new : b);
            }
            return [payload.new, ...prev];
          });
        } else if (payload.eventType === 'DELETE') {
          setBoostingDb(prev => prev.filter(b => b.id !== payload.old.id));
        }
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          publicChannelReadyRef.current = true;
          const me = currentUserRef.current;
          if (me?.id) {
            try {
              await publicChannel.track({ userId: me.id, role: me.role || 'user' });
            } catch { /* ignore presence errors */ }
          }
        }
      });

    publicChannelRef.current = publicChannel;
    const typingTimersSnapshot = typingTimersRef.current;

    return () => {
      Object.values(typingTimersSnapshot).forEach((t) => clearTimeout(t));
      publicChannelReadyRef.current = false;
      publicChannelRef.current = null;
      supabase.removeChannel(publicChannel);
    };
  }, []);

  // Cập nhật Presence khi đăng nhập / đăng xuất (không track khách ẩn danh để bảo vệ Free Tier)
  useEffect(() => {
    if (!publicChannelReadyRef.current || !publicChannelRef.current) return;
    if (currentUser?.id) {
      publicChannelRef.current.track({ userId: currentUser.id, role: currentUser.role || 'user' }).catch(() => { });
    } else {
      publicChannelRef.current.untrack().catch(() => { });
    }
  }, [currentUser?.id, currentUser?.role]);

  // Kênh 2: Dữ liệu riêng tư (CHỈ mở khi đã đăng nhập, khách lọc users theo đúng ID mình)
  useEffect(() => {
    if (!currentUser?.id) return undefined;
    const isAdminRole = currentUser?.role?.toLowerCase() === 'admin';
    const userWatchFilter = isAdminRole
      ? { event: '*', schema: 'public', table: 'users' }
      : { event: 'UPDATE', schema: 'public', table: 'users', filter: `id=eq.${currentUser.id}` };

    const privateChannel = supabase.channel(`realtime-user-${currentUser.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
        const msg = payload.new;
        setMessagesDb(prev => {
          if (prev.find(m => m.id === msg.id)) return prev;
          return [...prev, msg];
        });

        if (msg?.senderId) {
          if (typingTimersRef.current[msg.senderId]) {
            clearTimeout(typingTimersRef.current[msg.senderId]);
            delete typingTimersRef.current[msg.senderId];
          }
          setTypingUsers((prev) => {
            if (!prev[msg.senderId]) return prev;
            const next = { ...prev };
            delete next[msg.senderId];
            return next;
          });
        }

        const me = currentUserRef.current;
        if (me?.id && msg?.receiverId === me.id && msg?.senderId !== me.id) {
          const isAdmin = String(me.role || '').toLowerCase() === 'admin';
          const senderObj = usersDbRef.current.find((u) => u.id === msg.senderId);
          if (isAdmin) {
            if (senderObj && String(senderObj.role || '').toLowerCase() === 'admin') return;
            if (Number(msg.timestamp || 0) <= getClearedChatTime(msg.senderId)) return;
          }

          const isTabHidden = typeof document !== 'undefined' && document.hidden;
          const isViewingThread = !isTabHidden && (
            isAdmin
              ? (currentViewRef.current === 'admin' && adminTabRef.current === 'messages' && activeChatUserRef.current?.id === msg.senderId)
              : (currentViewRef.current === 'security' && profileTabRef.current === 'inbox')
          );

          if (!isViewingThread) {
            if (chatSoundEnabledRef.current) {
              playChatNotificationSound();
            }
            const senderName = senderObj?.name || (isAdmin ? 'Khách hàng' : 'Admin Shop');
            const preview = getMessagePreviewText(msg, me.id);
            if (!isTabHidden) {
              showToastRef.current?.(`Tin nhắn mới từ ${senderName}: ${preview.text.slice(0, 60)}`, 'info');
            } else if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
              try {
                const notif = new Notification(`Tin nhắn mới từ ${senderName}`, {
                  body: preview.text.slice(0, 120),
                  tag: `chat-${msg.senderId}`,
                });
                notif.onclick = () => {
                  window.focus();
                  notif.close();
                };
              } catch { /* ignore notification errors */ }
            }
          }
        }
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages' }, (payload) => {
        setMessagesDb(prev => prev.map(m => m.id === payload.new.id ? { ...m, ...payload.new } : m));
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'deposit_requests' }, (payload) => {
        if (!isWalletDepositRecord(payload.new)) return;
        const me = currentUserRef.current;
        const isAdmin = me?.role?.toLowerCase() === 'admin';
        const payloadUserId = payload.new.userId || payload.new.userid;
        if (!isAdmin && payloadUserId !== me?.id) return;
        setDepositRequests(prev => {
          if (prev.find(d => d.id === payload.new.id)) return prev;
          return [payload.new, ...prev];
        });
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'deposit_requests' }, (payload) => {
        if (!isWalletDepositRecord(payload.new)) return;
        const me = currentUserRef.current;
        const isAdmin = me?.role?.toLowerCase() === 'admin';
        setDepositRequests(prev => {
          const exists = prev.some(req => req.id === payload.new.id);
          if (exists || isAdmin) {
            return prev.map(req => req.id === payload.new.id ? { ...req, ...payload.new } : req);
          }
          return prev;
        });

        if (!isAdmin && payload.new.type === 'card' && payload.new.status === 'Thất bại') {
          setDepositRequests(prev => {
            const matched = prev.find(req => req.id === payload.new.id);
            if (matched && matched.userId === me?.id) {
              setLiveCardError(payload.new.details);
            }
            return prev;
          });
        }
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'rent_requests' }, (payload) => {
        const me = currentUserRef.current;
        const isAdmin = me?.role?.toLowerCase() === 'admin';
        const normalized = normalizeRentRequestRow(payload.new);
        if (!isAdmin && normalized.userId !== me?.id) return;
        setRentRequests(prev => {
          if (prev.find(r => r.id === normalized.id)) return prev;
          const next = [normalized, ...prev];
          try { localStorage.setItem('shop_rent_db', JSON.stringify(next)); } catch { /* ignore */ }
          return next;
        });
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rent_requests' }, (payload) => {
        const me = currentUserRef.current;
        const isAdmin = me?.role?.toLowerCase() === 'admin';
        const normalized = normalizeRentRequestRow(payload.new);
        if (!isAdmin && normalized.userId !== me?.id) return;
        setRentRequests(prev => {
          const exists = prev.some(req => req.id === normalized.id);
          const next = exists
            ? prev.map(req => (req.id === normalized.id ? { ...req, ...normalized } : req))
            : [normalized, ...prev];
          try { localStorage.setItem('shop_rent_db', JSON.stringify(next)); } catch { /* ignore */ }
          return next;
        });
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'boosting_requests' }, (payload) => {
        const me = currentUserRef.current;
        const isAdmin = me?.role?.toLowerCase() === 'admin';
        let parsedInfo = payload.new.info;
        if (typeof parsedInfo === 'string') {
          try { parsedInfo = JSON.parse(parsedInfo); } catch { parsedInfo = {}; }
        }
        parsedInfo = parsedInfo || {};
        if (!isAdmin && payload.new.user !== me?.name && parsedInfo?.userId !== me?.id) return;
        const fixedPayload = {
          ...payload.new,
          info: parsedInfo,
          boostingTitle: payload.new.boostingTitle || payload.new.boostingtitle || '',
          boostingId: payload.new.boostingId || payload.new.boostingid || ''
        };
        setBoostingRequests(prev => {
          if (prev.find(r => r.id === fixedPayload.id)) return prev;
          const next = [fixedPayload, ...prev];
          try { localStorage.setItem('shop_boost_db', JSON.stringify(next)); } catch { /* ignore */ }
          return next;
        });
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'boosting_requests' }, (payload) => {
        const me = currentUserRef.current;
        const isAdmin = me?.role?.toLowerCase() === 'admin';
        let parsedInfo = payload.new.info;
        if (typeof parsedInfo === 'string') {
          try { parsedInfo = JSON.parse(parsedInfo); } catch { parsedInfo = {}; }
        }
        parsedInfo = parsedInfo || {};
        if (!isAdmin && payload.new.user !== me?.name && parsedInfo?.userId !== me?.id) return;
        const fixedPayload = {
          ...payload.new,
          info: parsedInfo,
          boostingTitle: payload.new.boostingTitle || payload.new.boostingtitle || '',
          boostingId: payload.new.boostingId || payload.new.boostingid || ''
        };
        setBoostingRequests(prev => {
          const exists = prev.some(r => r.id === fixedPayload.id);
          const next = exists
            ? prev.map(r => r.id === fixedPayload.id ? fixedPayload : r)
            : [fixedPayload, ...prev];
          try { localStorage.setItem('shop_boost_db', JSON.stringify(next)); } catch { /* ignore */ }
          return next;
        });
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'boosting_requests' }, (payload) => {
        const deletedId = payload.old?.id;
        if (!deletedId) return;
        setBoostingRequests(prev => {
          const next = prev.filter(r => r.id !== deletedId);
          try { localStorage.setItem('shop_boost_db', JSON.stringify(next)); } catch { /* ignore */ }
          return next;
        });
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'transactions' }, (payload) => {
        const me = currentUserRef.current;
        const isAdmin = me?.role?.toLowerCase() === 'admin';
        const myIdentifier = me?.name || me?.phone || 'Khách Vô Danh';
        const txDetails = parseTransactionAccDetails(payload.new.accDetails);

        if (payload.new.type === 'deposit_auto' && payload.new.user === myIdentifier) {
          setPayosPaymentData(null);
          setPayosSuccess(true);
          setDepositAmount('');
          setVoucherInput('');
          showToast("Thanh toán tự động thành công!", "success");
          setTimeout(() => setPayosSuccess(false), 5000);
          setDepositRequests(prev => prev.map(req => {
            if (req.type === 'banking' && req.status !== 'Thành công' && req.status !== 'Đã hủy') {
              return { ...req, status: 'Thành công' };
            }
            return req;
          }));
        }

        if (!isAdmin && payload.new.user !== myIdentifier && txDetails?.userId !== me?.id) return;
        setTransactionsDb(prev => {
          if (prev.find(t => t.id === payload.new.id)) return prev;
          const next = [payload.new, ...prev];
          try { localStorage.setItem('shop_tx_db', JSON.stringify(next)); } catch { /* ignore */ }
          return next;
        });
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'transactions' }, (payload) => {
        const me = currentUserRef.current;
        const isAdmin = me?.role?.toLowerCase() === 'admin';
        const myIdentifier = me?.name || me?.phone || 'Khách Vô Danh';
        const txDetails = parseTransactionAccDetails(payload.new.accDetails);
        if (!isAdmin && payload.new.user !== myIdentifier && txDetails?.userId !== me?.id) return;
        setTransactionsDb(prev => {
          const exists = prev.some(t => t.id === payload.new.id);
          const next = exists
            ? prev.map(t => t.id === payload.new.id ? { ...t, ...payload.new } : t)
            : [payload.new, ...prev];
          try { localStorage.setItem('shop_tx_db', JSON.stringify(next)); } catch { /* ignore */ }
          return next;
        });
      })
      .on('postgres_changes', userWatchFilter, (payload) => {
        const me = currentUserRef.current;
        const isAdmin = me?.role?.toLowerCase() === 'admin';
        if (payload.eventType === 'INSERT') {
          if (!isAdmin) return;
          setUsersDb(prev => {
            if (prev.find(u => u.id === payload.new.id)) return prev;
            return [payload.new, ...prev];
          });
          return;
        }
        if (isAdmin) {
          setUsersDb(prev => prev.map(u => u.id === payload.new.id ? payload.new : u));
        } else if (payload.new.role?.toLowerCase() === 'admin') {
          setUsersDb(prev => {
            if (prev.find(u => u.id === payload.new.id)) {
              return prev.map(u => u.id === payload.new.id ? payload.new : u);
            }
            return [...prev, payload.new];
          });
        }
        if (payload.new.id === me?.id) {
          const preservedLinked = payload.new.linked_game_id || me?.linked_game_id || localStorage.getItem(`shop_linked_game_id_${me?.id}`);
          const mergedMe = { ...payload.new, linked_game_id: preservedLinked };
          setCurrentUser(mergedMe);
          localStorage.setItem('shop_cached_user', JSON.stringify(mergedMe));
        }
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'game_orders' }, async (payload) => {
        const ord = payload.new;
        if (ord && ord.package_id === 'add_spin_tickets') {
          const me = currentUserRef.current;
          if (!me) return;
          const cleanLinked = (me.linked_game_id || '').toLowerCase().replace(/^@/, '');
          const ordUser = (ord.user_id || '').toLowerCase().replace(/^@/, '');
          const isMatch = (ord.web_user && ord.web_user === me.id) || (cleanLinked && ordUser === cleanLinked);
          if (isMatch) {
            const addedSpins = parseInt(ord.rewards?.spins || ord.rewards?.tickets || 0, 10);
            if (addedSpins > 0) {
              if (ord.status === 'pending') {
                const { data: claimRes, error: claimErr } = await supabase.rpc('rpc_claim_spin_tickets', {
                  p_order_ids: [ord.id]
                });
                if (!claimErr && claimRes?.success && claimRes.claimed_spins > 0) {
                  setCurrentUser(prev => prev ? ({ ...prev, spins: claimRes.new_spins }) : prev);
                  showToast(`🎉 Nhận thành công +${claimRes.claimed_spins} Lượt Quay Vòng Quay từ nhân vật game!`, 'success');
                }
              } else {
                showToast(`🎉 Nhận thành công +${addedSpins} Lượt Quay Vòng Quay từ nhân vật game!`, 'success');
              }
            }
          }
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(privateChannel);
    };
  }, [currentUser?.id, currentUser?.role]);
  // Tự động chuyển vòng quay nếu bị trống (Chống lỗi F5)
  useEffect(() => {
    if (playMode === 'money' && wheelItemsMoneyDb.length === 0 && wheelItemsSpinDb.length > 0) {
      setPlayMode('spin');
    } else if (playMode === 'spin' && wheelItemsSpinDb.length === 0 && wheelItemsMoneyDb.length > 0) {
      setPlayMode('money');
    }
  }, [wheelItemsMoneyDb.length, wheelItemsSpinDb.length, playMode]);

  // Lấy đơn nạp tự động hiện tại để đếm ngược
  const activePendingBankingReq = depositRequests.find(d => d.userId === currentUser?.id && (d.status === 'Chờ duyệt' || d.status === 'Chờ thanh toán') && d.type !== 'card' && isWalletDepositRecord(d));

  // Đếm ngược 10 phút tự hủy lệnh nạp
  useEffect(() => {
    let timer;
    const pendingReq = activePendingBankingReq || (payosPaymentData ? { created_at: new Date().toISOString(), id: `PAYOS_${payosPaymentData.orderCode}` } : null);

    if (pendingReq) {
      const createdAtTime = new Date(pendingReq.created_at || Date.now()).getTime();
      timer = setInterval(() => {
        const now = Date.now();
        const diff = Math.max(0, 600 - Math.floor((now - createdAtTime) / 1000));
        setPayosTimeLeft(diff);
        if (diff === 0) {
          clearInterval(timer);
          supabase.from('deposit_requests').update({ status: 'Đã hủy' }).eq('id', pendingReq.id).then(() => {
            setPayosPaymentData(null);
            showToast("Lệnh nạp tự động hủy do quá thời gian chờ (10 phút)!", "error");
          });
        }
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [activePendingBankingReq, payosPaymentData]);

  const formatPayosTime = (seconds) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  // Lắng nghe lệnh PayOS để tắt QR khi thanh toán thành công
  useEffect(() => {
    if (payosPaymentData) {
      const matchedReq = depositRequests.find(d => d.id === `PAYOS_${payosPaymentData.orderCode}`);
      if (matchedReq) {
        if (matchedReq.status === 'Thành công' || matchedReq.status === 'Đã duyệt') {
          setPayosPaymentData(null);
          setPayosSuccess(true);
          setDepositAmount('');
          setVoucherInput('');
          showToast("Thanh toán tự động thành công!", "success");
          setTimeout(() => setPayosSuccess(false), 5000);
        } else if (matchedReq.status === 'Đã hủy' || matchedReq.status === 'Thất bại') {
          setPayosPaymentData(null);
        }
      }
    }
  }, [depositRequests, payosPaymentData]);

  // POLLING DỰ PHÒNG: Trong trường hợp Supabase Realtime bị lỗi/mất kết nối
  useEffect(() => {
    let pollTimer;
    if (payosPaymentData) {
      pollTimer = setInterval(async () => {
        try {
          const { data } = await supabase
            .from('deposit_requests')
            .select('status, details')
            .eq('id', `PAYOS_${payosPaymentData.orderCode}`)
            .single();

          if (data) {
            if (data.status === 'Thành công' || data.status === 'Đã duyệt') {
              setPayosPaymentData(null);
              setPayosSuccess(true);
              setDepositAmount('');
              setVoucherInput('');
              showToast("Thanh toán tự động thành công!", "success");
              setTimeout(() => setPayosSuccess(false), 5000);
              // Ép cập nhật local state để UI đồng bộ ngay lập tức
              setDepositRequests(prev => prev.map(r =>
                r.id === `PAYOS_${payosPaymentData.orderCode}` ? { ...r, status: data.status, details: data.details } : r
              ));
            } else if (data.status === 'Thất bại' || data.status === 'Đã hủy') {
              setPayosPaymentData(null);
              setDepositRequests(prev => prev.map(r =>
                r.id === `PAYOS_${payosPaymentData.orderCode}` ? { ...r, status: data.status, details: data.details } : r
              ));
            }
          }
        } catch (e) {
          console.error("Polling lỗi:", e);
        }
      }, 3000); // Check mỗi 3 giây
    }
    return () => clearInterval(pollTimer);
  }, [payosPaymentData]);

  // =====================================================================
  // ĐÃ XÓA POLLING TOÀN DIỆN DỰ PHÒNG: Gây tốn quá nhiều băng thông (Egress)
  // Hệ thống Realtime (supabase.channel) ở trên đã đủ để cập nhật dữ liệu
  // =====================================================================


  // Xử lý Check In Hộp Thư Tự Động (Lọc để tránh loop)
  useEffect(() => {
    if (currentView === 'security' && profileTab === 'inbox') {
      const hasUnread = messagesDb.some(m => m.receiverId === currentUser?.id && !m.isRead);
      if (hasUnread) {
        const updatedMsgs = messagesDb.map(m => m.receiverId === currentUser?.id ? { ...m, isRead: true } : m);
        setMessagesDb(updatedMsgs);
        supabase.from('messages').update({ isRead: true }).eq('receiverId', currentUser.id).then();
      }
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [currentView, profileTab, messagesDb, currentUser]);

  // Cập nhật trạng thái "Đang hoạt động" cho currentUser (Ping mỗi 5 phút khi tab đang mở để bảo vệ Free Tier)
  useEffect(() => {
    if (!currentUser) return;
    const updateLastActive = async () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      try {
        await supabase.from('users').update({ last_active: new Date().toISOString() }).eq('id', currentUser.id);
      } catch { /* ignore */ }
    };
    updateLastActive(); // Cập nhật ngay khi load
    const interval = setInterval(updateLastActive, 300000);
    return () => clearInterval(interval);
  }, [currentUser?.id]);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };
  showToastRef.current = showToast;

  const handleChangeAvatar = async (e) => {
    if (!currentUser) return;
    const file = e.target.files[0];
    if (!file) return;

    // Check size
    if (file.size > 5 * 1024 * 1024) return showToast("Ảnh tối đa 5MB", "error");

    try {
      setIsGlobalProcessing(true);
      let fileToUpload = file;
      try {
        fileToUpload = await compressImageFile(file, {
          maxSizeMB: 0.2,
          maxWidthOrHeight: 512,
          useWebWorker: true,
          fileType: "image/webp",
          initialQuality: 0.85,
        });
      } catch (compErr) {
        console.warn("Bỏ qua nén avatar, dùng file gốc:", compErr);
      }
      const reader = new FileReader();
      reader.onloadend = async () => {
        try {
          const imgUrl = await uploadToImgBB(reader.result, 'avatar');
          const { error } = await supabase.from('users').update({ avatar_url: imgUrl }).eq('id', currentUser.id);
          if (error) throw error;
          setCurrentUser({ ...currentUser, avatar_url: imgUrl });
          localStorage.setItem('shop_cached_user', JSON.stringify({ ...currentUser, avatar_url: imgUrl }));
          showToast("Đã cập nhật ảnh đại diện!");
        } catch (err) {
          console.error(err);
          showToast("Lỗi khi tải ảnh lên!", "error");
        } finally {
          setIsGlobalProcessing(false);
        }
      };
      reader.readAsDataURL(fileToUpload);
    } catch (err) {
      console.error(err);
      setIsGlobalProcessing(false);
    }
  };

  const handleRemoveAvatar = async () => {
    if (!currentUser) return;
    try {
      setIsGlobalProcessing(true);
      const { error } = await supabase.from('users').update({ avatar_url: null }).eq('id', currentUser.id);
      if (error) throw error;
      const updatedUser = { ...currentUser, avatar_url: null };
      setCurrentUser(updatedUser);
      localStorage.setItem('shop_cached_user', JSON.stringify(updatedUser));
      showToast("Đã gỡ ảnh đại diện!");
    } catch (err) {
      console.error(err);
      showToast("Lỗi khi gỡ ảnh!", "error");
    } finally {
      setIsGlobalProcessing(false);
    }
  };

  const handleResolveReport = async (commentId, action) => {
    try {
      if (action === 'delete') {
        await supabase.from('comments').delete().eq('id', commentId);
        showToast("Đã xóa bình luận vi phạm!");
      } else {
        await supabase.from('comments').update({ reported_by: [] }).eq('id', commentId);
        showToast("Đã bỏ qua báo cáo!");
      }
    } catch (err) {
      console.error(err);
      showToast("Có lỗi xảy ra", "error");
    }
  };

  // --- HÀM XỬ LÝ LÕI ---
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isRecovering, setIsRecovering] = useState(false);
  const [forgotPasswordStep, setForgotPasswordStep] = useState(1);
  const [recoveryEmail, setRecoveryEmail] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    if (isLoggingIn) return;
    setIsLoggingIn(true);

    try {
      const contact = e.target.contact.value.trim();
      const password = e.target.password.value;

      if (!contact) {
        return showToast("Vui lòng nhập Số điện thoại (0...) hoặc Email (@gmail.com)!", 'error');
      }

      let loginEmails = [];

      // Chỉ cho phép đăng nhập theo đúng Email (@gmail.com) hoặc SĐT (bắt đầu bằng số 0, 10-11 số)
      if (contact.includes('@')) {
        if (!isValidGmail(contact)) {
          return showToast("Email đăng nhập phải đúng định dạng @gmail.com!", 'error');
        }
        const { data: candidates } = await supabase
          .from('users')
          .select('email, balance')
          .ilike('email', contact)
          .limit(25);

        const matchedUsers = (candidates || []).filter(
          (u) => (u.email || '').trim().toLowerCase() === contact.toLowerCase()
        );
        matchedUsers.sort((a, b) => Number(b.balance || 0) - Number(a.balance || 0));

        const seenEmails = new Set();
        for (const u of matchedUsers) {
          const em = (u.email || '').trim();
          const emKey = em.toLowerCase();
          if (em && !seenEmails.has(emKey)) {
            seenEmails.add(emKey);
            loginEmails.push(em);
          }
        }

        if (loginEmails.length === 0) {
          return showToast("Email này chưa được đăng ký!", 'error');
        }
      } else {
        if (!isValidVnPhone(contact)) {
          return showToast("Vui lòng đăng nhập bằng Số điện thoại (bắt đầu bằng số 0, 10-11 số) hoặc Email (@gmail.com)!", 'error');
        }
        const { data: candidates } = await supabase
          .from('users')
          .select('email, phone, balance')
          .eq('phone', contact)
          .limit(25);

        const matchedUsers = (candidates || []).filter(
          (u) => (u.phone || '').trim() === contact
        );
        matchedUsers.sort((a, b) => Number(b.balance || 0) - Number(a.balance || 0));

        const seenEmails = new Set();
        for (const u of matchedUsers) {
          const em = (u.email || '').trim();
          const emKey = em.toLowerCase();
          if (em && !seenEmails.has(emKey)) {
            seenEmails.add(emKey);
            loginEmails.push(em);
          }
        }

        if (loginEmails.length === 0) {
          return showToast("Số điện thoại này chưa được đăng ký!", 'error');
        }
      }

      // Đăng nhập bằng Email liên kết khớp chính xác SĐT/Email đã nhập
      let authData = null;
      let authError = null;
      for (const candidateEmail of loginEmails) {
        const res = await supabase.auth.signInWithPassword({
          email: candidateEmail,
          password,
        });
        if (!res.error && res.data?.user) {
          authData = res.data;
          authError = null;
          break;
        }
        authError = res.error;
      }

      if (authError || !authData?.user) return showToast("Sai tài khoản hoặc mật khẩu!", 'error');

      // ... (Giữ nguyên toàn bộ phần code lấy thông tin userData ở bên dưới của bạn) ...

      // Lấy thông tin user để hiển thị lên web
      const { data: userData } = await supabase
        .from('users')
        .select('id, name, phone, email, balance, spins, rentFund, role, is_trusted, is_cccd_verified, is_email_verified, avatar_url, last_active, is_locked, cccd_number, created_at')
        .eq('id', authData.user.id)
        .single();

      if (userData) {
        if (userData.is_locked) {
          await supabase.auth.signOut();
          localStorage.removeItem('shop_cached_user');
          return showToast("Tài khoản của bạn đã bị khóa!", 'error');
        }
        setBossPlayerSummary(null);
        setBossTargetId('');
        setCurrentUser(userData);
        localStorage.setItem('shop_cached_user', JSON.stringify(userData));

        // XÚC DỮ LIỆU ADMIN NGAY KHI ĐĂNG NHẬP ĐỂ KHÔNG BỊ TRỐNG PANEL
        const role = (userData.role || 'user').toLowerCase();
        if (role === 'admin') {
          const [usersRes, txRes, depRes, rentRes, msgRes, boostReqRes] = await Promise.all([
            supabase.from('users').select('id, name, phone, email, balance, spins, rentFund, role, is_trusted, is_cccd_verified, is_email_verified, avatar_url, last_active, is_locked, cccd_number, created_at').order('id', { ascending: false }),
            supabase.from('transactions').select('*').order('created_at', { ascending: false }).limit(300),
            supabase.from('deposit_requests').select('*').not('type', 'in', NON_WALLET_DEPOSIT_FILTER).order('created_at', { ascending: false }).limit(300),
            supabase.from('rent_requests').select('*').order('created_at', { ascending: false }).limit(200),
            supabase.from('messages').select('*').order('timestamp', { ascending: false }).limit(1000),
            supabase.from('boosting_requests').select('*').order('created_at', { ascending: false }).limit(200)
          ]);
          if (usersRes.data) { setUsersDb(usersRes.data); try { localStorage.setItem('shop_users_db', JSON.stringify(usersRes.data)); } catch { /* ignore */ } }
          if (txRes.data) { setTransactionsDb(txRes.data); try { localStorage.setItem('shop_tx_db', JSON.stringify(txRes.data)); } catch { /* ignore */ } }
          if (depRes.data) { setDepositRequests(depRes.data); try { localStorage.setItem('shop_dep_db', JSON.stringify(depRes.data)); } catch { /* ignore */ } }
          if (rentRes.data) {
            // Nhớ lọc chữ hoa/thường cho bảng Thuê Nick & parse info trả góp
            const fixedRentReqs = rentRes.data.map(normalizeRentRequestRow);
            setRentRequests(fixedRentReqs);
            try { localStorage.setItem('shop_rent_db', JSON.stringify(fixedRentReqs)); } catch { /* ignore */ }
          }
          if (msgRes.data) { const orderedMsgs = [...msgRes.data].reverse(); setMessagesDb(orderedMsgs); try { localStorage.setItem('shop_msg_db', JSON.stringify(orderedMsgs)); } catch { /* ignore */ } }
          if (boostReqRes.data) {
            const fixedBoostReqs = boostReqRes.data.map(r => ({
              ...r,
              info: parseBoostRequestInfo(r.info),
              boostingTitle: r.boostingTitle || r.boostingtitle || '',
              boostingId: r.boostingId || r.boostingid || ''
            }));
            setBoostingRequests(fixedBoostReqs);
            try { localStorage.setItem('shop_boost_db', JSON.stringify(fixedBoostReqs)); } catch { /* ignore */ }
          }
        } else {
          const [myTx, myDep, myRent, myMsg, myBoostReq, adminRes] = await Promise.all([
            supabase.from('transactions').select('*').eq('user', userData.name).order('created_at', { ascending: false }).limit(100),
            supabase.from('deposit_requests').select('*').eq('userId', userData.id).not('type', 'in', NON_WALLET_DEPOSIT_FILTER).order('created_at', { ascending: false }).limit(100),
            supabase.from('rent_requests').select('*').eq('userId', userData.id).order('created_at', { ascending: false }).limit(100),
            supabase.from('messages').select('*').or(`senderId.eq.${userData.id},receiverId.eq.${userData.id}`).order('timestamp', { ascending: false }).limit(500),
            supabase.from('boosting_requests').select('*').eq('user', userData.name).order('created_at', { ascending: false }).limit(100),
            supabase.from('users').select('id, name, phone, email, balance, spins, rentFund, role, is_trusted, is_cccd_verified, is_email_verified, avatar_url, last_active, is_locked, cccd_number, created_at, linked_game_id, shoes_pity').eq('role', 'admin').limit(1).maybeSingle()
          ]);
          if (myTx.data) { setTransactionsDb(myTx.data); try { localStorage.setItem('shop_tx_db', JSON.stringify(myTx.data)); } catch { /* ignore */ } }
          if (myDep.data) { setDepositRequests(myDep.data); try { localStorage.setItem('shop_dep_db', JSON.stringify(myDep.data)); } catch { /* ignore */ } }
          if (myMsg.data) { const orderedMyMsgs = [...myMsg.data].reverse(); setMessagesDb(orderedMyMsgs); try { localStorage.setItem('shop_msg_db', JSON.stringify(orderedMyMsgs)); } catch { /* ignore */ } }
          if (adminRes.data) { setUsersDb([adminRes.data]); try { localStorage.setItem('shop_users_db', JSON.stringify([adminRes.data])); } catch { /* ignore */ } }
          if (myRent.data) {
            const fixedRentReqs = myRent.data.map(normalizeRentRequestRow);
            setRentRequests(fixedRentReqs);
            try { localStorage.setItem('shop_rent_db', JSON.stringify(fixedRentReqs)); } catch { /* ignore */ }
          }
          if (myBoostReq.data) {
            const fixedBoostReqs = myBoostReq.data.map(r => ({
              ...r,
              info: parseBoostRequestInfo(r.info),
              boostingTitle: r.boostingTitle || r.boostingtitle || '',
              boostingId: r.boostingId || r.boostingid || ''
            }));
            setBoostingRequests(fixedBoostReqs);
            try { localStorage.setItem('shop_boost_db', JSON.stringify(fixedBoostReqs)); } catch { /* ignore */ }
          }
        }

        const postLoginView = sessionStorage.getItem('post_login_view');
        const postLoginDepositMethod = sessionStorage.getItem('post_login_deposit_method');
        const postLoginAcc = sessionStorage.getItem('post_login_acc');
        sessionStorage.removeItem('post_login_view');
        sessionStorage.removeItem('post_login_deposit_method');
        sessionStorage.removeItem('post_login_acc');
        if (postLoginDepositMethod === 'card' || postLoginDepositMethod === 'banking') {
          setDepositMethod(postLoginDepositMethod);
        }
        if (postLoginAcc && (!postLoginView || postLoginView === 'dashboard')) {
          setCurrentView('dashboard');
          setPendingShareAccKey(postLoginAcc);
        } else {
          setCurrentView(postLoginView || 'dashboard');
        }
        showToast(`Chào mừng ${userData.name} quay trở lại!`, 'success');
      } else {
        showToast("Lỗi: Tài khoản Auth tồn tại nhưng không tìm thấy Data trong bảng Users!", 'error');
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    // Honeypot chống bot điền form tự động
    if (e.target.company_website?.value?.trim()) {
      return showToast("Yêu cầu đăng ký không hợp lệ!", "error");
    }

    const email = e.target.email.value.trim().toLowerCase();
    const password = e.target.password.value;
    const name = e.target.name.value.trim();
    const phone = e.target.phone.value.trim();

    if (name.length < 3) {
      return showToast("Họ và tên phải có ít nhất 3 ký tự!", "error");
    }
    if (!isValidVnPhone(phone)) {
      return showToast("Số điện thoại phải bắt đầu bằng số 0 và gồm 10-11 chữ số!", "error");
    }
    if (!isValidGmail(email)) {
      return showToast("Email phải đúng định dạng @gmail.com (ví dụ: tenban@gmail.com)!", "error");
    }
    if (password.length < 6) {
      return showToast("Mật khẩu phải có ít nhất 6 ký tự!", "error");
    }

    const nowMs = Date.now();
    const waitMs = 15000 - (nowMs - lastRegisterAttemptRef.current);
    if (waitMs > 0) {
      return showToast(`Vui lòng đợi ${Math.ceil(waitMs / 1000)} giây trước khi gửi đăng ký tiếp!`, "warning");
    }

    if (isTurnstileConfigured) {
      if (!registerTurnstileToken) {
        return showToast("Vui lòng hoàn thành xác minh chống bot (Cloudflare Turnstile)!", "error");
      }
      try {
        const tsRes = await fetch('/api/verify-turnstile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: registerTurnstileToken }),
        });
        const tsJson = await tsRes.json().catch(() => null);
        if (!tsRes.ok || !tsJson?.ok) {
          setRegisterTurnstileToken('');
          setRegisterTurnstileReset((prev) => prev + 1);
          return showToast(tsJson?.error || "Xác minh chống bot thất bại, vui lòng thử lại!", "error");
        }
      } catch {
        setRegisterTurnstileToken('');
        setRegisterTurnstileReset((prev) => prev + 1);
        return showToast("Không thể xác minh chống bot lúc này!", "error");
      }
    }

    const resetTurnstileIfActive = () => {
      if (isTurnstileConfigured) {
        setRegisterTurnstileToken('');
        setRegisterTurnstileReset((prev) => prev + 1);
      }
    };

    lastRegisterAttemptRef.current = nowMs;

    // KIỂM TRA TRÙNG LẶP SĐT HOẶC EMAIL TRONG DATABASE TRƯỚC (2 truy vấn độc lập)
    const [{ data: dupPhones }, { data: dupEmails }] = await Promise.all([
      supabase.from('users').select('id, phone').eq('phone', phone).limit(1),
      supabase.from('users').select('id, email').ilike('email', email).limit(1),
    ]);

    if (dupPhones && dupPhones.length > 0) {
      resetTurnstileIfActive();
      return showToast("Số điện thoại này đã được đăng ký! Không được tạo thêm tài khoản trùng SĐT.", "error");
    }
    if (dupEmails && dupEmails.length > 0) {
      resetTurnstileIfActive();
      return showToast("Email này đã được đăng ký! Không được tạo thêm tài khoản trùng Email.", "error");
    }

    // 1. Tạo tài khoản bảo mật trong Supabase Auth
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
    });

    if (authError) {
      resetTurnstileIfActive();
      return showToast("Lỗi đăng ký: " + authError.message, 'error');
    }

    if (authData.user) {
      // 2. Tạo hồ sơ người dùng trong bảng 'users' (Dùng chung ID với Auth)
      const newUser = {
        id: authData.user.id,
        name,
        phone,
        email,
        balance: 0,
        spins: 0,
        role: 'user'
      };

      const { error: dbError } = await supabase.from('users').insert([newUser]);

      if (dbError) {
        resetTurnstileIfActive();
        showToast("Lỗi tạo hồ sơ: " + dbError.message, 'error');
      } else {
        resetTurnstileIfActive();
        showToast("Đăng ký thành công! Hãy đăng nhập nhé.", 'success');
        setCurrentView('login');
      }
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    if (isRecovering) return;
    const email = e.target.email.value.trim().toLowerCase();
    if (!isValidGmail(email)) {
      return showToast("Email khôi phục phải đúng định dạng @gmail.com!", 'error');
    }
    setIsRecovering(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    setIsRecovering(false);
    if (error) return showToast("Lỗi: " + error.message, 'error');
    setRecoveryEmail(email);
    setForgotPasswordStep(2);
    showToast("Đã gửi mã xác thực vào Email của bạn!", 'success');
  };

  const handleVerifyRecoveryOtp = async (e) => {
    e.preventDefault();
    if (isRecovering) return;
    setIsRecovering(true);
    const token = e.target.otp.value.trim();
    const { error } = await supabase.auth.verifyOtp({
      email: recoveryEmail,
      token,
      type: 'recovery'
    });
    setIsRecovering(false);
    if (error) return showToast("Mã xác thực không hợp lệ hoặc đã hết hạn!", 'error');
    showToast("Xác thực thành công! Vui lòng đặt mật khẩu mới.", 'success');
    setForgotPasswordStep(3);
  };

  const handleSetNewPassword = async (e) => {
    e.preventDefault();
    if (isRecovering) return;
    const newPassword = e.target.newPassword.value;
    const confirmPassword = e.target.confirmPassword.value;
    if (newPassword !== confirmPassword) {
      return showToast("Mật khẩu xác nhận không khớp!", 'error');
    }
    setIsRecovering(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setIsRecovering(false);
    if (error) return showToast("Lỗi cập nhật mật khẩu: " + error.message, 'error');
    showToast("Đổi mật khẩu thành công! Bạn có thể đăng nhập ngay bây giờ.", 'success');
    setForgotPasswordStep(1);
    setCurrentView('login');
    await supabase.auth.signOut();
  };
  // HÀM TÍNH TỔNG TIỀN KHÁCH ĐÃ TIÊU & KIỂM TRA VIP (Tiêu trên 3tr)
  // Sửa hàm nạp tiền
  const calculateTotalRecharged = (userId) => {
    if (!userId) return 0; // Nếu không có ID thì trả về 0 luôn, không chạy tiếp
    return depositRequests
      .filter(d => d.userId === userId && d.status === 'Thành công' && isWalletDepositRecord(d))
      .reduce((sum, d) => sum + d.amount, 0);
  };

  const requireAuth = (viewName) => {
    if (!currentUser) {
      if (viewName && viewName !== 'login' && viewName !== 'register' && viewName !== 'forgot-password') {
        try { sessionStorage.setItem('post_login_view', viewName); } catch { /* ignore */ }
      } else if (viewName === 'login' && viewingAcc) {
        const shareKey = getAccountShareKey(viewingAcc);
        if (shareKey) {
          try { sessionStorage.setItem('post_login_acc', shareKey); } catch { /* ignore */ }
        }
      }
      showToast("Tính năng này yêu cầu đăng nhập!", 'error');
      setCurrentView('login');
      return false;
    }
    setCurrentView(viewName);
    return true;
  };

  const copyToClipboard = (text) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text);
      } else {
        const textArea = document.createElement("textarea");
        textArea.value = text;
        textArea.style.position = "absolute";
        textArea.style.left = "-999999px";
        document.body.prepend(textArea);
        textArea.select();
        document.execCommand('copy');
        textArea.remove();
      }
      setCopiedText(text);
      setTimeout(() => setCopiedText(''), 2000);
    } catch {
      showToast("Lỗi khi copy", 'error');
    }
  };

  const handleBuyAccount = (acc) => {
    if (!currentUser) return requireAuth('login');

    setBuyQuantity(1);
    setBuyPreferredMethod('auto');
    setBuyModalData(acc);
  };

  const invokeDirectQrEdge = async (bodyPayload, { requireAuthToken = true } = {}) => {
    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData?.session?.access_token;
    if (requireAuthToken && !accessToken) {
      throw new Error('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại!');
    }
    const { data, error } = await supabase.functions.invoke('payos-create-payment', {
      body: bodyPayload,
      ...(accessToken ? { headers: { Authorization: `Bearer ${accessToken}` } } : {}),
    });
    if (error) {
      let errMsg = error.message;
      try {
        const errBody = await error.context?.json?.();
        if (errBody?.error) errMsg = errBody.error;
      } catch { /* ignore */ }
      if (typeof errMsg === 'string' && errMsg.includes('Missing required fields')) {
        errMsg = 'Chức năng thanh toán QR trực tiếp chưa được kích hoạt trên máy chủ. Vui lòng thử lại sau ít phút.';
      }
      throw new Error(errMsg);
    }
    if (data?.error) {
      throw new Error(
        String(data.error).includes('Missing required fields')
          ? 'Chức năng thanh toán QR trực tiếp chưa được kích hoạt trên máy chủ. Vui lòng thử lại sau ít phút.'
          : data.error
      );
    }
    if (!data?.orderCode || !data?.accountNumber || !data?.bin) {
      throw new Error('Không thể khởi tạo mã QR thanh toán. Vui lòng thử lại!');
    }
    return data;
  };

  useEffect(() => {
    if (currentUser?.id || currentView !== 'caythue' || guestBoostOrders.length === 0) return undefined;
    const codes = guestBoostOrders.map((o) => o.orderCode).slice(0, 15);
    let cancelled = false;
    (async () => {
      try {
        const { data } = await supabase.functions.invoke('payos-create-payment', {
          body: { purpose: 'direct_order_status', orderCodes: codes },
        });
        if (cancelled || !data?.ok || !Array.isArray(data.items)) return;
        const mapByCode = new Map(data.items.map((it) => [Number(it.orderCode), it]));
        setGuestBoostOrders((prev) => {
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
          saveGuestBoostOrders(next);
          return next;
        });
      } catch { /* ignore */ }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id, currentView]);

  const handleCreateBuyAccountQr = async (acc, quantity, { useWalletBalance = false } = {}) => {
    if (!currentUser) return requireAuth('login');
    if (!currentUser.is_email_verified) {
      return showToast('Vui lòng vào mục Cá nhân để xác thực Email trước khi thanh toán!', 'error');
    }
    const totalPrice = (Number(acc?.price) || 0) * quantity;
    if (totalPrice < PAYOS_MIN_AMOUNT) {
      return showToast(`Thanh toán QR yêu cầu tối thiểu ${new Intl.NumberFormat('vi-VN').format(PAYOS_MIN_AMOUNT)}đ.`, 'error');
    }
    if (isGlobalProcessing) return;
    setIsGlobalProcessing(true);
    try {
      const data = await invokeDirectQrEdge({
        purpose: 'buy_account',
        accountId: acc.id,
        quantity,
        useWalletBalance: Boolean(useWalletBalance),
        returnUrl: `${window.location.origin}/`,
        cancelUrl: `${window.location.origin}/`,
      }, { requireAuthToken: true });
      directQrResetCallbackRef.current = null;
      setBuyModalData(null);
      const qrAmt = Number(data.amount || totalPrice);
      const walletAmt = Number(data.walletAmount) || 0;
      const fullAmt = Number(data.totalAmount || totalPrice);
      setDirectQrSession({
        purpose: 'buy_account',
        isLoggedIn: true,
        orderCode: data.orderCode,
        amount: qrAmt,
        totalAmount: fullAmt,
        walletAmount: walletAmt,
        bin: data.bin,
        accountNumber: data.accountNumber,
        accountName: data.accountName,
        description: data.description,
        qrCode: data.qrCode,
        title: walletAmt > 0
          ? `Kết hợp Ví + QR mua nick #${data.accountCode || acc.code}`
          : `Thanh toán mua nick #${data.accountCode || acc.code}`,
        subtitle: quantity > 1 ? `Số lượng: x${quantity}` : (acc.title || 'Mua đứt tài khoản game'),
        accountId: acc.id,
        quantity,
        metaRows: [
          { label: 'Mã nick', value: `#${data.accountCode || acc.code}`, mono: true },
          ...(quantity > 1 ? [{ label: 'Số lượng', value: `x${quantity}` }] : []),
        ],
      });
      showToast(
        walletAmt > 0
          ? `Đã tạo mã QR ${new Intl.NumberFormat('vi-VN').format(qrAmt)}đ (kết hợp Ví ${new Intl.NumberFormat('vi-VN').format(walletAmt)}đ).`
          : 'Đã tạo mã QR! Quét bằng App Ngân hàng hoặc MoMo để nhận acc ngay.',
        'success'
      );
    } catch (err) {
      showToast(err?.message || 'Lỗi tạo mã QR thanh toán!', 'error');
    } finally {
      setIsGlobalProcessing(false);
    }
  };

  const handleCreateCupBoostingQr = async ({ counts, loginMethod, username, password, urgency, note, cupService, useWalletBalance = false, onSuccessReset }) => {
    if (currentUser && !currentUser.is_email_verified) {
      showToast('Vui lòng vào mục Cá nhân để xác thực Email trước khi thanh toán!', 'error');
      return false;
    }
    if (isGlobalProcessing) return false;

    const tiers = resolveCupTiers(cupService);
    const validation = validateCupOrderInput({ counts, loginMethod, username, password, urgency, tiers });
    if (!validation.valid) {
      showToast(validation.error, 'error');
      return false;
    }
    if (validation.calc.totalPrice < PAYOS_MIN_AMOUNT) {
      showToast(`Thanh toán QR yêu cầu tối thiểu ${new Intl.NumberFormat('vi-VN').format(PAYOS_MIN_AMOUNT)}đ.`, 'error');
      return false;
    }

    setIsGlobalProcessing(true);
    try {
      const data = await invokeDirectQrEdge({
        purpose: 'cup_boost',
        cupServiceId: cupService?.__isDefaultCupFallback ? null : cupService?.id,
        counts,
        loginMethod,
        username,
        password,
        urgency,
        note: note || '',
        useWalletBalance: Boolean(currentUser && useWalletBalance),
        returnUrl: `${window.location.origin}/cay-thue`,
        cancelUrl: `${window.location.origin}/cay-thue`,
      }, { requireAuthToken: false });
      directQrResetCallbackRef.current = typeof onSuccessReset === 'function' ? onSuccessReset : null;
      const qrAmt = Number(data.amount || validation.calc.totalPrice);
      const walletAmt = Number(data.walletAmount) || 0;
      const fullAmt = Number(data.totalAmount || validation.calc.totalPrice);
      setDirectQrSession({
        purpose: 'cup_boost',
        isLoggedIn: Boolean(currentUser?.id),
        orderCode: data.orderCode,
        reqId: data.reqId,
        amount: qrAmt,
        totalAmount: fullAmt,
        walletAmount: walletAmt,
        bin: data.bin,
        accountNumber: data.accountNumber,
        accountName: data.accountName,
        description: data.description,
        qrCode: data.qrCode,
        title: walletAmt > 0 ? 'Kết hợp Ví + QR Cày Cup' : 'Thanh toán đơn Cày Cup',
        subtitle: data.packageTitle || buildCupOrderTitle(counts, tiers, cupService?.title || 'Cày Cup theo map'),
        username,
        loginMethod,
        urgencyLabel: validation.urgencyOption.fullLabel,
        metaRows: [
          { label: 'Gói cày', value: data.packageTitle || validation.calc.summaryText },
          { label: 'Nền tảng', value: loginMethod },
          { label: 'Tài khoản', value: username, mono: true },
          { label: 'Tiến độ', value: validation.urgencyOption.fullLabel },
        ],
      });
      showToast(
        walletAmt > 0
          ? `Đã tạo mã QR ${new Intl.NumberFormat('vi-VN').format(qrAmt)}đ (kết hợp Ví ${new Intl.NumberFormat('vi-VN').format(walletAmt)}đ).`
          : 'Đã tạo mã QR! Quét mã để hoàn tất đặt đơn Cày Cup.',
        'success'
      );
      return true;
    } catch (err) {
      showToast(err?.message || 'Lỗi tạo mã QR thanh toán cày cup!', 'error');
      return false;
    } finally {
      setIsGlobalProcessing(false);
    }
  };

  const handleCreateBoostServiceQr = async ({ targetModal, payload, packageTitle, activePrice, urgencyOption, surchargeAlertText, useWalletBalance = false }) => {
    if (currentUser && !currentUser.is_email_verified) {
      showToast('Vui lòng vào mục Cá nhân để xác thực Email trước khi thanh toán!', 'error');
      return false;
    }
    if (activePrice < PAYOS_MIN_AMOUNT) {
      showToast(`Thanh toán QR yêu cầu tối thiểu ${new Intl.NumberFormat('vi-VN').format(PAYOS_MIN_AMOUNT)}đ.`, 'error');
      return false;
    }
    if (isGlobalProcessing) return false;
    setIsGlobalProcessing(true);
    try {
      const data = await invokeDirectQrEdge({
        purpose: 'boost_service',
        boostingId: targetModal.id,
        ...payload,
        useWalletBalance: Boolean(currentUser && useWalletBalance),
        returnUrl: `${window.location.origin}/cay-thue`,
        cancelUrl: `${window.location.origin}/cay-thue`,
      }, { requireAuthToken: false });
      directQrResetCallbackRef.current = null;
      setBoostingModalData(null);
      setBoostUrgency('');
      setBoostUrgencyError('');
      setBoostSurcharge(createInitialBoostSurchargeState());
      setBoostSurchargeError('');
      setBoostUsername('');
      setBoostPassword('');
      setBoostEventCode('');
      const qrAmt = Number(data.amount || activePrice);
      const walletAmt = Number(data.walletAmount) || 0;
      const fullAmt = Number(data.totalAmount || activePrice);
      setDirectQrSession({
        purpose: 'boost_service',
        isLoggedIn: Boolean(currentUser?.id),
        orderCode: data.orderCode,
        reqId: data.reqId,
        amount: qrAmt,
        totalAmount: fullAmt,
        walletAmount: walletAmt,
        bin: data.bin,
        accountNumber: data.accountNumber,
        accountName: data.accountName,
        description: data.description,
        qrCode: data.qrCode,
        title: walletAmt > 0 ? 'Kết hợp Ví + QR Cày Thuê' : 'Thanh toán đơn Cày Thuê',
        subtitle: data.packageTitle || packageTitle,
        username: payload.username || payload.eventCode || '',
        loginMethod: payload.loginMethod || 'Không Cần',
        urgencyLabel: urgencyOption.fullLabel,
        surchargeSummary: surchargeAlertText ? surchargeAlertText.replace(/^\s*·\s*Phụ thu:\s*/, '') : '',
        metaRows: [
          { label: 'Dịch vụ', value: data.packageTitle || packageTitle },
          { label: 'Tiến độ', value: urgencyOption.fullLabel },
          ...(surchargeAlertText ? [{ label: 'Phụ thu', value: surchargeAlertText.replace(/^\s*·\s*Phụ thu:\s*/, '') }] : []),
        ],
      });
      showToast(
        walletAmt > 0
          ? `Đã tạo mã QR ${new Intl.NumberFormat('vi-VN').format(qrAmt)}đ (kết hợp Ví ${new Intl.NumberFormat('vi-VN').format(walletAmt)}đ).`
          : 'Đã tạo mã QR! Quét mã để hoàn tất đặt đơn cày thuê.',
        'success'
      );
      return true;
    } catch (err) {
      showToast(err?.message || 'Lỗi tạo mã QR thanh toán cày thuê!', 'error');
      return false;
    } finally {
      setIsGlobalProcessing(false);
    }
  };

  const handleDirectQrPaid = async (statusData) => {
    const prevSession = directQrSession;
    setDirectQrSession(null);
    const resetCb = directQrResetCallbackRef.current;
    directQrResetCallbackRef.current = null;

    if (
      statusData?.outcome === 'refunded_out_of_stock' ||
      statusData?.outcome === 'refunded_insufficient_wallet'
    ) {
      const nextBalance = Number(statusData.newBalance);
      if (Number.isFinite(nextBalance)) {
        setCurrentUser((prev) => {
          if (!prev) return prev;
          const updated = { ...prev, balance: nextBalance };
          try { localStorage.setItem('shop_cached_user', JSON.stringify(updated)); } catch { /* ignore */ }
          return updated;
        });
      }
      setBuyModalData(null);
      refreshTopupAndTransactions(true);
      showToast(
        `${statusData.refundReason || 'Không thể hoàn tất đơn hàng'}! Đã hoàn ${new Intl.NumberFormat('vi-VN').format(statusData.qrAmount || statusData.amount || 0)}đ vào Ví Shop của bạn.`,
        'error'
      );
      return;
    }

    if (Number(statusData?.walletAmount) > 0 && Number.isFinite(Number(statusData?.newBalance))) {
      const nextBal = Number(statusData.newBalance);
      setCurrentUser((prev) => {
        if (!prev) return prev;
        const updated = { ...prev, balance: nextBal };
        try { localStorage.setItem('shop_cached_user', JSON.stringify(updated)); } catch { /* ignore */ }
        return updated;
      });
    }

    if (statusData?.type === 'buy_account') {
      const boughtAcc = statusData.accountData || {};
      const qty = Math.max(1, Number(statusData.quantity || prevSession?.quantity) || 1);
      setAccountsDb((prev) =>
        prev.map((a) => {
          if (a.id === boughtAcc.id || a.id === prevSession?.accountId) {
            const currentStock = a.stock !== undefined ? a.stock : 1;
            const newStock = Math.max(0, currentStock - qty);
            return newStock <= 0 ? { ...a, stock: 0, is_sold: true } : { ...a, stock: newStock };
          }
          return a;
        })
      );
      setViewingAcc(null);
      setBuyModalData(null);
      setSuccessTxData({ type: 'buy', title: 'Mua Thành Công!', acc: boughtAcc, quantity: qty });
      refreshTopupAndTransactions(true);
      const isHybrid = Number(statusData.walletAmount) > 0;
      showToast(
        isHybrid
          ? `Thanh toán Ví + QR thành công! Đã nhận ${qty} tài khoản #${boughtAcc.code || ''}.`
          : `Thanh toán QR thành công! Đã nhận ${qty} tài khoản #${boughtAcc.code || ''}.`,
        'success'
      );
      sendAdminAlert(
        isHybrid ? 'MUA ACC (VÍ + QR)' : 'MUA ACC (MÃ QR)',
        `Khách ${currentUserRef.current?.name || 'Khách'} đã mua nick #${boughtAcc.code || ''} (x${qty}) · ${new Intl.NumberFormat('vi-VN').format(statusData.totalAmount || statusData.amount || 0)}đ.`
      );
      return;
    }

    if (typeof resetCb === 'function') {
      resetCb();
    }
    const isCup = statusData?.type === 'cup_boost';
    const isHybrid = Number(statusData?.walletAmount) > 0;
    const isLoggedInNow = Boolean(currentUserRef.current?.id);

    if (!isLoggedInNow) {
      const dateStr =
        String(statusData?.date || '') ||
        new Date().toLocaleDateString('vi-VN') + ' ' + new Date().toLocaleTimeString('vi-VN');
      const orderEntry = {
        orderCode: Number(statusData?.orderCode || prevSession?.orderCode),
        reqId: String(statusData?.reqId || prevSession?.reqId || ''),
        type: String(statusData?.type || prevSession?.purpose || 'boost_service'),
        packageTitle: String(statusData?.packageTitle || prevSession?.subtitle || ''),
        amount: Number(statusData?.totalAmount || statusData?.amount || prevSession?.totalAmount || prevSession?.amount || 0),
        username: String(statusData?.username || prevSession?.username || ''),
        loginMethod: String(statusData?.loginMethod || prevSession?.loginMethod || ''),
        urgencyLabel: String(statusData?.urgencyLabel || prevSession?.urgencyLabel || ''),
        surchargeSummary: String(statusData?.surchargeSummary || prevSession?.surchargeSummary || ''),
        date: dateStr,
        status: statusData?.orderStatus || 'Chờ xử lý',
      };
      setGuestBoostOrders((prev) => {
        const filtered = prev.filter((o) => Number(o.orderCode) !== Number(orderEntry.orderCode));
        const next = [orderEntry, ...filtered].slice(0, 15);
        saveGuestBoostOrders(next);
        return next;
      });
      showToast(
        isCup
          ? 'Thanh toán QR thành công! Đơn cày cup đã được lưu tại mục Đơn cày thuê của bạn.'
          : 'Thanh toán QR thành công! Đơn cày thuê đã được lưu tại mục Đơn cày thuê của bạn.',
        'success'
      );
      sendAdminAlert(
        isCup ? 'ĐẶT CÀY CUP (KHÁCH QR)' : 'ĐẶT CÀY THUÊ (KHÁCH QR)',
        `Khách vãng lai (QR) vừa đặt đơn: ${orderEntry.packageTitle} · ${new Intl.NumberFormat('vi-VN').format(orderEntry.amount)}đ.`
      );
      setCurrentView('caythue');
      return;
    }

    refreshTopupAndTransactions(true);
    showToast(
      isHybrid
        ? (isCup ? 'Thanh toán Ví + QR thành công! Đơn cày cup đã gửi Admin.' : 'Thanh toán Ví + QR thành công! Đơn cày thuê đã gửi Admin.')
        : (isCup ? 'Thanh toán QR thành công! Đơn cày cup đã được gửi cho Admin xử lý.' : 'Thanh toán QR thành công! Đơn cày thuê đã được gửi cho Admin xử lý.'),
      'success'
    );
    sendAdminAlert(
      isCup
        ? (isHybrid ? 'ĐẶT CÀY CUP (VÍ + QR)' : 'ĐẶT CÀY CUP (MÃ QR)')
        : (isHybrid ? 'ĐẶT CÀY THUÊ (VÍ + QR)' : 'ĐẶT CÀY THUÊ (MÃ QR)'),
      `Khách ${currentUserRef.current?.name || 'Khách'} vừa thanh toán đơn: ${statusData?.packageTitle || ''} · ${new Intl.NumberFormat('vi-VN').format(statusData?.totalAmount || statusData?.amount || 0)}đ.`
    );
    setHistoryTab('boost');
    setCurrentView('lichsu');
  };

  const executeBuyAccount = async (acc, quantity) => {
    if (!currentUser.is_email_verified) return showToast("Vui lòng vào mục Cá nhân để xác thực Email trước khi thanh toán!", "error");
    if (isGlobalProcessing) return;
    setIsGlobalProcessing(true);

    // GỌI HÀM BẢO MẬT TRÊN SERVER (RPC)
    // Cập nhật RPC của bạn để hỗ trợ tham số soluong nhé. Nếu chưa có, hãy tạo mới hàm m_buy_acc_v2
    const { data, error } = await supabase.rpc('m_buy_acc_v2', {
      nick_id: acc.id,
      khach_id: currentUser.id,
      soluong: quantity
    });

    setIsGlobalProcessing(false);

    if (error) {
      return showToast(error.message || "Giao dịch thất bại!", 'error');
    }

    if (data && data.success) {
      const newBalance = currentUser.balance - (acc.price * quantity);
      const updatedUser = { ...currentUser, balance: newBalance };
      setCurrentUser(updatedUser);
      localStorage.setItem('shop_cached_user', JSON.stringify(updatedUser));

      // Cập nhật stock ở client
      setAccountsDb(accountsDb.map(a => {
        if (a.id === acc.id) {
          const currentStock = a.stock !== undefined ? a.stock : 1;
          const newStock = currentStock - quantity;
          if (newStock <= 0) return { ...a, stock: 0, is_sold: true };
          return { ...a, stock: newStock };
        }
        return a;
      }));
      setViewingAcc(null);
      setBuyModalData(null);
      setSuccessTxData({ type: 'buy', title: 'Mua Thành Công!', acc: acc, quantity: quantity });
      showToast(`Mua thành công ${quantity} tài khoản!`);
    } else {
      showToast(data?.message || "Giao dịch không thành công!", "error");
    }
  };

  const initiateRent = (acc, opt) => {
    if (!currentUser) return requireAuth('login');

    // MỞ BẢNG QUY ĐỊNH THUÊ NICK TRƯỚC KHI THANH TOÁN
    setIsRulesAccepted(false);
    setShowRentRules({ acc, opt });
  };
  const handleSendVerification = async () => {
    if (verifyCooldown > 0) return; // Đang đếm ngược thì cấm bấm

    setVerifyCooldown(60); // 1. Khóa nút 60s ngay lập tức
    setShowOtpModal(true); // 2. BẬT BẢNG NHẬP MÃ LÊN NGAY TỨC THÌ
    showToast("Đang gửi mã xác thực về Email...", 'success');

    // 3. Cho hệ thống gửi mail ngầm ở phía sau
    const { error } = await supabase.auth.signInWithOtp({
      email: currentUser.email,
      options: { shouldCreateUser: false }
    });

    if (error) {
      // Mở khóa nút đếm ngược
      setVerifyCooldown(0);

      if (error.status === 429) {
        // Lỗi đẩy mail quá nhanh (Spam OTP) -> Không tắt bảng, để nguyên cho khách xài lại mã cũ ở hòm thư
        return showToast("Hệ thống mail đang bảo vệ an ninh! Vui lòng mở hòm thư lấy Mã để nhập tiếp.", 'error');
      } else {
        // Lỗi khác nghiêm trọng -> Tắt bảng
        setShowOtpModal(false);
        return showToast("Lỗi gửi mã: " + error.message, 'error');
      }
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();

    // Đối chiếu mã OTP khách nhập với máy chủ Supabase
    const { error } = await supabase.auth.verifyOtp({
      email: currentUser.email,
      token: otpCode,
      type: 'email' // Khai báo loại xác thực bằng mã 6 số
    });

    if (error) return showToast("Mã xác thực không hợp lệ hoặc đã hết hạn!", 'error');

    // Nếu mã đúng, hệ thống cấp quyền và cập nhật DB
    await supabase.from('users').update({ is_email_verified: true }).eq('id', currentUser.id);
    const updatedUser = { ...currentUser, is_email_verified: true };
    setCurrentUser(updatedUser);
    localStorage.setItem('shop_cached_user', JSON.stringify(updatedUser));
    setShowOtpModal(false);
    setOtpCode('');
    showToast("Xác thực Email thành công!", 'success');
  };
  const handleUndoTransaction = async (tx, userObj) => {
    if (tx.status.includes('Hoàn tác') || tx.status.includes('Từ chối')) {
      return showToast("Giao dịch này đã bị hủy/hoàn tác từ trước rồi!", "error");
    }

    setConfirmDialog({
      title: 'Xác nhận Hoàn Tác',
      message: `Hoàn tác giao dịch "${tx.action}"? Hệ thống sẽ cộng/trừ ngược lại ${tx.isSpinCost ? 'Lượt quay' : 'Tiền'} vào tài khoản khách. (Lưu ý: Bạn tự chủ động thu hồi Acc/Dịch vụ nếu có).`,
      onConfirm: async () => {
        // 1. Lấy Data sống từ Database trước khi hoàn tác
        const { data: liveUser } = await supabase.from('users').select('id, name, phone, email, balance, spins, rentFund, role, is_trusted, is_cccd_verified, is_email_verified, avatar_url, last_active, is_locked, cccd_number, created_at').eq('id', userObj.id).single();
        if (!liveUser) return showToast("Lỗi: Không tìm thấy khách hàng!", "error");

        const reverseAmount = tx.amount;
        let newBalance = liveUser.balance;
        let newSpins = liveUser.spins || 0;

        if (tx.isSpinCost) {
          newSpins += reverseAmount;
        } else {
          newBalance += reverseAmount;
        }

        // 2. Lưu vĩnh viễn vào Supabase
        const { error: userErr } = await supabase.from('users').update({ balance: newBalance, spins: newSpins }).eq('id', userObj.id);
        if (userErr) return showToast("Lỗi hoàn tiền: " + userErr.message, "error");

        await supabase.from('transactions').update({ status: 'Đã hoàn tác' }).eq('id', tx.id);

        // 3. Cập nhật giao diện RAM để web nhảy số liền
        const updatedUser = { ...userObj, balance: newBalance, spins: newSpins };

        setUsersDb(usersDb.map(u => u.id === userObj.id ? updatedUser : u));
        if (currentUser?.id === userObj.id) setCurrentUser(updatedUser);
        localStorage.setItem('shop_cached_user', JSON.stringify(updatedUser));

        setTransactionsDb(transactionsDb.map(t => t.id === tx.id ? { ...t, status: 'Đã hoàn tác' } : t));

        // Cập nhật luôn màn hình Lịch sử đang mở để Admin thấy tiền khách nhảy ngay lập tức
        setViewUserHistory(updatedUser);

        showToast("Hoàn tác thành công! Đã xử lý xong tài sản của khách.");
      }
    });
  };
  const unreadCount = currentUser ? messagesDb.filter(m => m.receiverId === currentUser?.id && m.senderId !== currentUser?.id && !m.isRead).length : 0;

  // --- CÁC HÀM RENDER COMPONENTS ---

  // 1. Mobile Sidebar (Drawer)
  const renderMobileSidebar = () => {
    if (!isMobileMenuOpen) return null;
    return (
      <div className="fixed inset-0 z-[100] lg:hidden flex p-0">
        <div className="absolute inset-0 bg-[#0B0D11]/65 animate-fade-in" onClick={() => setIsMobileMenuOpen(false)}></div>
        <div className="w-[80vw] max-w-[320px] bg-white text-[#0D1117] h-full flex flex-col relative z-10 animate-slide-in-left border-r border-[#E2E6ED] shadow-2xl">

          {/* Header Drawer */}
          <div className="px-4 py-3 border-b border-[#E2E6ED] flex justify-between items-center bg-white">
            <CustomLogo imgClassName="h-12 w-auto object-contain" />
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isDarkMode ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
                title={isDarkMode ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
                className="w-9 h-9 flex items-center justify-center bg-[#F6F7F9] hover:bg-[#EEF1F5] border border-[#E2E6ED] rounded-lg text-[#0D1117] transition-colors duration-150"
              >
                {isDarkMode ? <Sun size={16} className="text-[#F5A623]" aria-hidden="true" /> : <Moon size={16} className="text-[#0A58CA]" aria-hidden="true" />}
              </button>
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(false)}
                aria-label="Đóng menu"
                className="w-9 h-9 flex items-center justify-center bg-[#EEF1F5] hover:bg-[#E2E6ED] rounded-lg text-[#0D1117] transition-colors duration-150"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Thông tin đăng nhập trên Mobile */}
          <div className="p-3.5 border-b border-[#E2E6ED] bg-[#F6F7F9]">
            {currentUser ? (
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-white border border-[#E2E6ED] rounded-full flex items-center justify-center text-[#4B5563] shrink-0 overflow-hidden">
                    {currentUser.avatar_url ? (
                      <img src={currentUser.avatar_url} alt={currentUser.name} className="w-full h-full rounded-full object-cover" />
                    ) : (
                      <User size={18} aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-[#0D1117] text-sm truncate">{currentUser.name}</p>
                    <p className="tabular-nums text-xs text-[#065F46] font-semibold mt-0.5">
                      {new Intl.NumberFormat('vi-VN').format(currentUser.balance)}đ
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-white border border-[#E2E6ED] rounded-xl px-2.5 py-2 flex flex-col items-center justify-center">
                    <span className="text-[11px] text-[#6B7280] font-medium">Thẻ may mắn</span>
                    <span className="tabular-nums text-[#8A4B00] font-semibold text-sm">{currentUser.spins || 0}</span>
                  </div>
                  <button type="button" onClick={() => { setIsMobileMenuOpen(false); setCurrentView('security'); setProfileTab('inbox'); }} className="min-h-[42px] bg-white border border-[#E2E6ED] hover:border-[#0A58CA]/40 text-[#0D1117] rounded-xl px-2.5 py-2 flex flex-col items-center justify-center transition-colors duration-150 relative">
                    <MessageCircle size={15} className="text-[#0D8A5E] mb-0.5" aria-hidden="true" />
                    <span className="text-[11px] font-medium text-[#4B5563]">Hỗ trợ</span>
                    {unreadCount > 0 && <span className="absolute top-1.5 right-2.5 w-2 h-2 bg-[#C81B3A] rounded-full ring-2 ring-white"></span>}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                <p className="text-xs text-[#4B5563] text-center">Đăng nhập để giao dịch và nạp game</p>
                <div className="flex gap-2">
                  <button type="button" onClick={() => { setIsMobileMenuOpen(false); setCurrentView('login'); }} className="flex-1 btn-surface-secondary text-sm min-h-[40px]">Đăng nhập</button>
                  <button type="button" onClick={() => { setIsMobileMenuOpen(false); setCurrentView('register'); }} className="flex-1 btn-royal-primary text-sm min-h-[40px]">Đăng ký</button>
                </div>
              </div>
            )}
          </div>

          {/* Menu Links — Đồng bộ gọn gàng với Header PC */}
          <div className="p-3 flex flex-col gap-1 flex-1 overflow-y-auto custom-scrollbar">
            {[
              { name: 'Mua Nick', view: 'dashboard', auth: false, icon: <Gamepad2 size={17} aria-hidden="true" /> },
              { name: 'Nạp Tiền', view: 'naptien', auth: true, icon: <Wallet size={17} aria-hidden="true" /> },
              { name: 'Nạp ZingSpeed', view: 'napgame', auth: false, icon: <Zap size={17} aria-hidden="true" />, badge: `-${DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT}%`, badgeType: 'discount' },
              { name: 'Cày Thuê', view: 'caythue', auth: false, icon: <Target size={17} aria-hidden="true" /> },
              { name: 'Donate Live', view: 'donate', auth: false, icon: <Sparkles size={17} aria-hidden="true" />, isDonateLive: true },
              ...(hasActiveWheelRewards && !isWheelEventExpired ? [{
                name: 'Vòng Quay',
                view: 'vongquay',
                auth: false,
                icon: <Gift size={17} aria-hidden="true" />,
                ...(isWheelAdminPreview ? { badge: 'Ẩn', badgeType: 'hidden' } : {})
              }] : []),
              ...(isWizardEventVisible ? [{
                name: 'Phù Thủy',
                view: 'wizard',
                auth: false,
                icon: <Sparkles size={17} aria-hidden="true" />,
                ...(!isWizardEventOpen && currentUser?.role?.toLowerCase() === 'admin' ? { badge: 'Admin', badgeType: 'admin' } : {})
              }] : []),
              ...(isMtcGameVisible ? [{
                name: 'Mộng Thiên Cửu',
                view: 'mongthiencuu',
                auth: false,
                icon: <Flame size={17} aria-hidden="true" />,
                ...(!isMtcGameOpen && currentUser?.role?.toLowerCase() === 'admin' ? { badge: 'Ẩn', badgeType: 'hidden' } : {})
              }] : []),
              { name: 'Lịch Sử', view: 'lichsu', auth: true, icon: <History size={17} aria-hidden="true" /> },
              ...(currentUser?.role === 'admin' ? [{
                name: 'Quản trị hệ thống',
                view: 'admin',
                auth: true,
                icon: <Settings size={17} aria-hidden="true" />,
                adminOnly: true,
                countBadge: unreadCount > 0 ? unreadCount : 0
              }] : [])
            ].map((item, idx) => (
              <button
                type="button"
                key={idx}
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  if (item.auth) {
                    requireAuth(item.view);
                  } else {
                    setCurrentView(item.view);
                  }
                }}
                className={`min-h-[44px] px-3 py-2 rounded-xl text-sm flex items-center gap-3 transition-colors duration-150 text-left border ${currentView === item.view
                  ? 'bg-[#EFF6FF] text-[#0A58CA] border-[#BFDBFE] font-semibold'
                  : item.adminOnly
                    ? 'text-[#C81B3A] bg-[#FEF2F2] border-[#FECACA] hover:bg-[#FEE2E2] font-semibold'
                    : 'bg-transparent border-transparent text-[#4B5563] hover:bg-[#EEF1F5] hover:text-[#0D1117] font-medium'
                  }`}
              >
                <span className={currentView === item.view ? 'text-[#0A58CA]' : item.adminOnly ? 'text-[#C81B3A]' : 'text-[#6B7280]'}>{item.icon}</span>
                <span className="truncate flex items-center gap-1.5">
                  {item.isDonateLive && <span className="w-1.5 h-1.5 rounded-full bg-[#F43F5E] shrink-0" aria-hidden="true"></span>}
                  <span>{item.name}</span>
                </span>
                {item.badge && (
                  <span className={`ml-auto text-[10px] px-1.5 py-0.5 rounded-md font-semibold border shrink-0 tabular-nums ${item.badgeType === 'admin'
                    ? 'bg-[#FEF6E6] text-[#8A4B00] border-[#FDE68A]'
                    : item.badgeType === 'discount'
                      ? 'bg-[#FEF2F0] text-[#C83717] border-[#FECACA]'
                      : 'bg-[#FEF2F2] text-[#C81B3A] border-[#FECACA]'
                    }`}>
                    {item.badge}
                  </span>
                )}
                {item.countBadge > 0 && (
                  <span className="ml-auto tabular-nums text-[10px] min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-[#C81B3A] text-white font-bold shrink-0">
                    {item.countBadge}
                  </span>
                )}
                {currentView === item.view && !item.badge && !item.countBadge && <ChevronRight size={15} className="text-[#0A58CA] shrink-0 ml-auto" aria-hidden="true" />}
              </button>
            ))}
          </div>

          {/* Logout */}
          {currentUser && (
            <div className="p-3.5 border-t border-[#E2E6ED] bg-[#F6F7F9] pb-safe">
              <button type="button" onClick={() => {
                setIsMobileMenuOpen(false);
                setConfirmDialog({
                  title: 'Xác nhận Đăng xuất', message: 'Bạn có chắc chắn muốn đăng xuất khỏi hệ thống không?',
                  onConfirm: async () => {
                    await supabase.auth.signOut();
                    localStorage.removeItem('shop_cached_user');
                    localStorage.removeItem('shop_user_id');
                    localStorage.removeItem('shop_rent_db');
                    localStorage.removeItem('shop_boss_target_id');
                    localStorage.removeItem('shop_linked_game_player');
                    sessionStorage.removeItem('post_login_view');
                    sessionStorage.removeItem('post_login_deposit_method');
                    setRentRequests([]);
                    setBossPlayerSummary(null);
                    setBossTargetId('');
                    setCurrentUser(null);
                    setCurrentView('dashboard');
                    showToast("Đã đăng xuất an toàn!");
                  }
                });
              }} className="w-full btn-crimson-danger min-h-[42px] py-2 text-sm"><LogOut size={16} aria-hidden="true" /> Thoát tài khoản</button>
            </div>
          )}
        </div>
      </div>
    )
  };

  // 2. Mobile Bottom Navigation Bar (6 Core Tabs incl. Donate Live)
  const renderMobileBottomNav = () => {
    const isCinemaView = ['bossgame', 'vongquay', 'wizard', 'mongthiencuu'].includes(currentView) || isDarkMode;
    return (
      <div className={`md:hidden fixed bottom-0 left-0 right-0 border-t z-[45] grid grid-cols-6 items-center min-h-[60px] pb-[env(safe-area-inset-bottom)] px-0.5 ${isCinemaView
        ? 'bg-[#0B0D11]/95 border-white/[0.09] shadow-[0_-4px_20px_rgba(0,0,0,0.45)]'
        : 'bg-white/95 border-[#E2E6ED] shadow-[0_-4px_16px_rgba(13,17,23,0.06)]'
        }`}>
        {[
          { id: 'dashboard', name: 'Trang chủ', icon: <Gamepad2 size={17} aria-hidden="true" />, auth: false },
          { id: 'napgame', name: 'Nạp Zing', icon: <Zap size={17} aria-hidden="true" />, auth: false, isDiscountTag: true },
          { id: 'caythue', name: 'Cày thuê', icon: <Target size={17} aria-hidden="true" />, auth: false },
          { id: 'donate', name: 'Donate', icon: <Sparkles size={17} aria-hidden="true" />, auth: false, isDonateLive: true },
          { id: 'naptien', name: 'Nạp tiền', icon: <Wallet size={17} aria-hidden="true" />, auth: true },
          { id: 'security', name: 'Cá nhân', icon: <User size={17} aria-hidden="true" />, auth: true }
        ].map(item => {
          const isActive = currentView === item.id;
          return (
            <button
              type="button"
              key={item.id}
              onClick={() => {
                if (item.auth) requireAuth(item.id);
                else setCurrentView(item.id);
              }}
              className={`flex flex-col items-center justify-center min-w-0 min-h-[48px] h-[60px] px-0.5 transition-colors duration-150 relative ${isCinemaView
                ? (isActive ? 'text-[#38BDF8]' : 'text-[#94A3B8] hover:text-[#F8FAFC]')
                : (isActive ? 'text-[#0A58CA]' : 'text-[#6B7280] hover:text-[#0D1117]')
                }`}
            >
              {isActive && <div className={`absolute top-0 w-7 h-0.5 rounded-full ${isCinemaView ? 'bg-[#38BDF8]' : 'bg-[#0A58CA]'}`}></div>}
              <div className="relative z-10">
                {item.icon}
                {item.isDiscountTag && (
                  <span className="absolute -top-1.5 -right-2 px-1 py-px rounded bg-[#C83717] text-white text-[8px] font-bold leading-none tabular-nums">
                    -{DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT}%
                  </span>
                )}
                {item.isDonateLive && (
                  <span className={`absolute -top-0.5 -right-1 w-1.5 h-1.5 bg-[#F43F5E] rounded-full ring-2 ${isCinemaView ? 'ring-[#0B0D11]' : 'ring-white'}`}></span>
                )}
                {item.id === 'security' && unreadCount > 0 && (
                  <span className={`absolute -top-1 -right-1 w-2 h-2 bg-[#C81B3A] rounded-full ring-2 ${isCinemaView ? 'ring-[#0B0D11]' : 'ring-white'}`}></span>
                )}
              </div>
              <span className="text-[9.5px] sm:text-[10px] leading-tight mt-1 whitespace-nowrap truncate max-w-full font-medium" style={isActive ? { fontWeight: 600 } : undefined}>{item.name}</span>
            </button>
          );
        })}
      </div>
    );
  };

  const renderNavbar = () => {
    const isCinemaView = ['bossgame', 'vongquay', 'wizard', 'mongthiencuu'].includes(currentView) || isDarkMode;
    return (
      <header className={`h-[68px] sm:h-[78px] border-b sticky top-0 z-30 transition-colors duration-150 ${isCinemaView
        ? 'bg-[#0B0D11]/95 border-white/[0.09] text-[#F8FAFC]'
        : 'bg-white/95 border-[#E2E6ED] text-[#0D1117]'
        }`}>
        <div className="w-full max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-5 xl:px-6 2xl:px-8 h-full flex items-center justify-between gap-2 sm:gap-2.5">
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              className={`lg:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg transition-colors duration-150 ${isCinemaView
                ? 'bg-[#1B202C] hover:bg-[#252B3B] text-[#F8FAFC] border border-white/[0.1]'
                : 'bg-[#EEF1F5] hover:bg-[#E2E6ED] text-[#0D1117]'
                }`}
              aria-label="Mở menu"
            >
              <Menu size={20} aria-hidden="true" />
            </button>
            <button type="button" onClick={() => setCurrentView('dashboard')} className="shrink-0 flex items-center cursor-pointer py-1" aria-label="Về trang chủ">
              <img
                src="/Tiengaming.png"
                alt="Shop Tiến Gaming"
                className={`h-[42px] sm:h-[56px] xl:h-[64px] w-auto object-contain transition-[filter] duration-150 ${isCinemaView
                  ? 'drop-shadow-[0_2px_10px_rgba(245,166,35,0.28)]'
                  : 'drop-shadow-[0_1px_2px_rgba(13,17,23,0.18)]'
                  }`}
              />
            </button>
          </div>

          <nav className="hidden lg:flex items-center gap-0.5 2xl:gap-1 h-full min-w-0 flex-1 overflow-x-auto scrollbar-hide justify-start">
            {[
              { name: 'Mua Nick', view: 'dashboard', auth: false },
              { name: 'Nạp Tiền', view: 'naptien', auth: true },
              { name: 'Nạp ZingSpeed', view: 'napgame', auth: false, isGameTopup: true },
              { name: 'Cày Thuê', view: 'caythue', auth: false },
              { name: 'Donate Live', view: 'donate', auth: false, isDonateLive: true },
              ...(hasActiveWheelRewards && !isWheelEventExpired ? [{ name: 'Vòng Quay', view: 'vongquay', auth: false, isWheel: true }] : []),
              ...(isWizardEventVisible ? [{ name: 'Phù Thủy', view: 'wizard', auth: false, isWizard: true }] : []),
              ...(isMtcGameVisible ? [{ name: 'Mộng Thiên Cửu', view: 'mongthiencuu', auth: false, isMtcGame: true }] : []),
              { name: 'Lịch Sử', view: 'lichsu', auth: true }
            ].map((item, idx) => (
              <button
                type="button"
                key={idx}
                onClick={() => {
                  if (item.action) {
                    item.action();
                  } else if (item.auth) {
                    requireAuth(item.view);
                  } else {
                    setCurrentView(item.view);
                  }
                }}
                className={`text-[12.5px] xl:text-[13px] 2xl:text-[13.5px] whitespace-nowrap px-1.5 xl:px-2 2xl:px-2.5 h-full flex items-center gap-1 xl:gap-1.5 border-b-2 transition-colors duration-150 shrink-0 ${currentView === item.view
                  ? (isCinemaView ? 'border-[#38BDF8] text-[#FFFFFF] font-semibold' : 'border-[#0A58CA] text-[#0A58CA] font-semibold')
                  : (isCinemaView ? 'border-transparent text-[#CBD5E1] hover:text-[#FFFFFF] font-medium' : 'border-transparent text-[#4B5563] hover:text-[#0A58CA] font-medium')
                  }`}
              >
                {item.isDonateLive && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isCinemaView ? 'bg-[#F43F5E]' : 'bg-[#C81B3A]'}`} aria-hidden="true"></span>}
                <span>{item.name}</span>
                {item.isGameTopup && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-md border font-bold tabular-nums leading-none ${isCinemaView
                    ? 'bg-[#C83717]/25 text-[#FDA4AF] border-[#F43F5E]/40'
                    : 'bg-[#FEF2F0] text-[#C83717] border-[#FECACA]'
                    }`}>-{DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT}%</span>
                )}
                {item.isWizard && !isWizardEventOpen && currentUser?.role?.toLowerCase() === 'admin' && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-md border font-semibold ${isCinemaView ? 'bg-[#F5A623]/15 text-[#F5A623] border-[#F5A623]/35' : 'bg-[#FEF6E6] text-[#8A4B00] border-[#FDE68A]'
                    }`}>Admin</span>
                )}
                {item.isMtcGame && !isMtcGameOpen && currentUser?.role?.toLowerCase() === 'admin' && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-md border font-semibold ${isCinemaView ? 'bg-[#C81B3A]/20 text-[#FDA4AF] border-[#F43F5E]/40' : 'bg-[#FEF2F2] text-[#C81B3A] border-[#FECACA]'
                    }`}>Ẩn</span>
                )}
                {item.isWheel && isWheelAdminPreview && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-md border font-semibold ${isCinemaView ? 'bg-[#C81B3A]/20 text-[#FDA4AF] border-[#F43F5E]/40' : 'bg-[#FEF2F2] text-[#C81B3A] border-[#FECACA]'
                    }`}>Ẩn</span>
                )}
              </button>
            ))}
          </nav>

          <div className="shrink-0 flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              data-testid="theme-toggle"
              aria-label={isDarkMode ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
              title={isDarkMode ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
              className={`hidden sm:inline-flex min-w-[40px] min-h-[40px] w-10 h-10 items-center justify-center rounded-full border transition-colors duration-150 active:scale-[0.96] shrink-0 ${isCinemaView
                ? 'bg-[#131720] hover:bg-[#1B202C] border-white/[0.14] text-[#F8FAFC]'
                : 'bg-[#F6F7F9] hover:bg-[#EEF1F5] border-[#E2E6ED] text-[#0D1117]'
                }`}
            >
              {isDarkMode ? (
                <Sun size={17} className="text-[#F5A623]" aria-hidden="true" />
              ) : (
                <Moon size={17} aria-hidden="true" />
              )}
            </button>
            {currentUser?.role === 'admin' && (
              <button
                type="button"
                onClick={() => setCurrentView('admin')}
                className={`hidden lg:inline-flex items-center gap-1.5 rounded-full px-2.5 xl:px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors duration-150 shrink-0 border ${currentView === 'admin'
                  ? 'bg-[#C81B3A] text-white border-[#C81B3A]'
                  : isCinemaView
                    ? 'bg-[#C81B3A]/20 text-[#FDA4AF] border-[#F43F5E]/40 hover:bg-[#C81B3A]/30'
                    : 'bg-[#FEF2F2] text-[#C81B3A] border-[#FECACA] hover:bg-[#FEE2E2]'
                  }`}
              >
                <Settings size={13} className="shrink-0" aria-hidden="true" />
                <span>Admin</span>
                {unreadCount > 0 && (
                  <span className={`tabular-nums text-[10px] min-w-[16px] h-4 px-1 flex items-center justify-center rounded-full ${currentView === 'admin' ? 'bg-white text-[#C81B3A]' : 'bg-[#C81B3A] text-white'
                    }`}>{unreadCount}</span>
                )}
              </button>
            )}
            {currentUser ? (
              <>
                <div className="flex items-center gap-1.5 shrink-0">
                  {/* Số Dư Ví */}
                  <button
                    type="button"
                    onClick={() => requireAuth('naptien')}
                    className={`inline-flex items-center gap-1.5 min-h-[40px] border rounded-full px-2 sm:px-2.5 xl:px-3 py-1.5 tabular-nums text-xs xl:text-[13px] font-semibold transition-colors duration-150 shrink-0 ${isCinemaView
                      ? 'bg-[#10B981]/15 hover:bg-[#10B981]/25 border-[#10B981]/35 text-[#34D399]'
                      : 'bg-[#EAF8F2] hover:bg-[#D1FAE5] border-[#A7F3D0] text-[#065F46]'
                      }`}
                    title="Số dư ví"
                  >
                    <Wallet className={`w-3.5 h-3.5 shrink-0 ${isCinemaView ? 'text-[#34D399]' : 'text-[#0D8A5E]'}`} aria-hidden="true" />
                    <span className="tabular-nums whitespace-nowrap">
                      {new Intl.NumberFormat('vi-VN').format(currentUser.balance)}đ
                    </span>
                  </button>

                  {/* Lượt chơi (hiển thị khi > 0) */}
                  {(currentUser.spins || 0) > 0 && ((hasActiveWheelRewards && !isWheelEventExpired) || isWizardEventVisible) && (
                    <button
                      type="button"
                      onClick={() => setCurrentView(isWizardEventVisible ? 'wizard' : 'vongquay')}
                      className={`hidden sm:inline-flex items-center gap-1.5 min-h-[40px] border rounded-full px-3 py-1.5 tabular-nums text-[13px] font-semibold transition-colors duration-150 shrink-0 ${isCinemaView
                        ? 'bg-[#F5A623]/15 hover:bg-[#F5A623]/25 border-[#F5A623]/35 text-[#F5A623]'
                        : 'bg-[#FEF6E6] hover:bg-[#FEF3C7] border-[#FDE68A] text-[#8A4B00]'
                        }`}
                      title="Thẻ may mắn (Lượt chơi chung Vòng Quay & Sự Kiện Phù Thủy)"
                    >
                      <Ticket className={`w-3.5 h-3.5 shrink-0 ${isCinemaView ? 'text-[#F5A623]' : 'text-[#D9820B]'}`} aria-hidden="true" />
                      <span className="tabular-nums whitespace-nowrap">
                        {currentUser.spins} <span className="text-[11px] font-medium">lượt</span>
                      </span>
                    </button>
                  )}
                </div>

                {/* User Dropdown */}
                <div className="relative hidden sm:block">
                  <button
                    type="button"
                    onClick={() => setShowUserDropdown(!showUserDropdown)}
                    className={`flex items-center gap-1.5 rounded-full px-2.5 py-1.5 border transition-colors duration-150 relative ${isCinemaView
                      ? 'text-[#F8FAFC] bg-[#131720] hover:bg-[#1B202C] border-white/[0.12]'
                      : 'text-[#0D1117] bg-[#F6F7F9] hover:bg-[#EEF1F5] border-[#E2E6ED]'
                      }`}
                  >
                    {currentUser.avatar_url ? (
                      <img src={currentUser.avatar_url} alt="Avatar" className="w-5 h-5 rounded-full object-cover" />
                    ) : (
                      <User size={15} className={isCinemaView ? 'text-[#CBD5E1]' : 'text-[#4B5563]'} aria-hidden="true" />
                    )}
                    <div className="flex items-center gap-1.5">
                      <span className="text-[13px] font-semibold max-w-[84px] xl:max-w-[100px] truncate">{currentUser.name}</span>
                      {calculateTotalRecharged(currentUser?.id) >= 3000000 && (
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold border ${isCinemaView
                          ? 'bg-[#F5A623]/15 text-[#F5A623] border-[#F5A623]/35'
                          : 'bg-[#FEF6E6] text-[#8A4B00] border-[#FDE68A]'
                          }`}>VIP</span>
                      )}
                    </div>
                    <ChevronDown size={13} className={`${isCinemaView ? 'text-[#94A3B8]' : 'text-[#6B7280]'} transition-transform duration-150 ${showUserDropdown ? 'rotate-180' : ''}`} aria-hidden="true" />
                    {currentUser.role !== 'admin' && unreadCount > 0 && (
                      <span className={`absolute -top-1.5 -right-1.5 bg-[#C81B3A] text-white tabular-nums text-[10px] min-w-[16px] h-4 px-1 flex items-center justify-center rounded-full border ${isCinemaView ? 'border-[#0B0D11]' : 'border-white'
                        }`}>{unreadCount}</span>
                    )}
                  </button>

                  {showUserDropdown && (
                    <>
                      <div className="fixed inset-0 z-[29]" onClick={() => setShowUserDropdown(false)}></div>
                      <div className={`absolute right-0 top-full mt-2 w-60 border shadow-xl rounded-2xl dropdown-enter z-[30] py-1.5 overflow-hidden ${isCinemaView
                        ? 'bg-[#131720] border-white/[0.12] text-[#F8FAFC]'
                        : 'bg-white border-[#E2E6ED] text-[#0D1117]'
                        }`}>
                        <div className={`p-4 border-b flex flex-col items-center justify-center gap-2 ${isCinemaView ? 'border-white/[0.09] bg-[#1B202C]/60' : 'border-[#E2E6ED] bg-[#F6F7F9]'
                          }`}>
                          <div className="relative group cursor-pointer">
                            <img src={currentUser.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(currentUser.name)}&background=EFF6FF&color=0A58CA`} alt="Avatar" className={`w-12 h-12 rounded-full object-cover border group-hover:opacity-60 transition-opacity duration-150 ${isCinemaView ? 'border-white/15' : 'border-[#E2E6ED]'}`} />
                            <label className="absolute inset-0 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-150 cursor-pointer">
                              <span className="text-[10px] font-semibold text-white bg-[#0B0D11]/90 px-2 py-0.5 rounded-full">Đổi</span>
                              <input type="file" className="hidden" accept="image/*" onChange={(e) => { setShowUserDropdown(false); handleChangeAvatar(e); }} />
                            </label>
                          </div>
                          {currentUser.avatar_url && (
                            <button type="button" onClick={() => { setShowUserDropdown(false); handleRemoveAvatar(); }} className={`text-xs hover:underline font-medium ${isCinemaView ? 'text-[#FDA4AF]' : 'text-[#C81B3A]'}`}>
                              Gỡ avatar
                            </button>
                          )}
                        </div>
                        <button type="button" onClick={() => { setShowUserDropdown(false); setCurrentView('security'); setProfileTab('info'); }} className={`w-full px-3.5 py-2 text-left text-[13px] font-medium transition-colors duration-150 flex items-center gap-2.5 ${isCinemaView ? 'text-[#F8FAFC] hover:bg-[#1B202C]' : 'text-[#0D1117] hover:bg-[#EEF1F5]'}`}>
                          <User size={15} className={isCinemaView ? 'text-[#94A3B8]' : 'text-[#4B5563]'} aria-hidden="true" /> Quản lý chung
                        </button>
                        <button type="button" onClick={() => { setShowUserDropdown(false); setCurrentView('security'); setProfileTab('transfer'); }} className={`w-full px-3.5 py-2 text-left text-[13px] font-medium transition-colors duration-150 flex items-center gap-2.5 ${isCinemaView ? 'text-[#F8FAFC] hover:bg-[#1B202C]' : 'text-[#0D1117] hover:bg-[#EEF1F5]'}`}>
                          <ArrowLeftRight size={15} className={isCinemaView ? 'text-[#34D399]' : 'text-[#0D8A5E]'} aria-hidden="true" /> Chuyển tiền
                        </button>
                        <button type="button" onClick={() => { setShowUserDropdown(false); setCurrentView('security'); setProfileTab('vip'); }} className={`w-full px-3.5 py-2 text-left text-[13px] font-medium transition-colors duration-150 flex items-center gap-2.5 ${isCinemaView ? 'text-[#F8FAFC] hover:bg-[#1B202C]' : 'text-[#0D1117] hover:bg-[#EEF1F5]'}`}>
                          <Crown size={15} className={isCinemaView ? 'text-[#F5A623]' : 'text-[#D9820B]'} aria-hidden="true" /> Đặc quyền VIP
                        </button>

                        <div className={`border-t my-1 ${isCinemaView ? 'border-white/[0.09]' : 'border-[#E2E6ED]'}`}></div>
                        <button
                          type="button"
                          onClick={() => {
                            setShowUserDropdown(false);
                            if (!requireAuth('bossgame')) return;
                            if (!bossPlayerSummary) handleGenerateLinkOtp();
                          }}
                          className={`w-full px-3.5 py-2 text-left text-xs font-medium transition-colors duration-150 flex items-center gap-2.5 ${isCinemaView ? 'text-[#F8FAFC] hover:bg-[#1B202C]' : 'text-[#0D1117] hover:bg-[#EEF1F5]'}`}
                        >
                          <Link size={14} className={isCinemaView ? 'text-[#38BDF8] shrink-0' : 'text-[#0A58CA] shrink-0'} aria-hidden="true" />
                          <span className="truncate">{bossPlayerSummary ? `Game: @${bossPlayerSummary.user_id}` : 'Lấy mã OTP Game'}</span>
                        </button>
                        {bossPlayerSummary && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setShowUserDropdown(false);
                                if (!requireAuth('bossgame')) return;
                                setShowBagModal(true);
                              }}
                              className={`w-full px-3.5 py-2 text-left text-xs font-medium transition-colors duration-150 flex items-center gap-2.5 ${isCinemaView ? 'text-[#CBD5E1] hover:text-white hover:bg-[#1B202C]' : 'text-[#4B5563] hover:text-[#0D1117] hover:bg-[#EEF1F5]'}`}
                            >
                              <Package size={14} className={isCinemaView ? 'text-[#38BDF8] shrink-0' : 'text-[#0A58CA] shrink-0'} aria-hidden="true" /> Túi đồ &amp; Trang bị
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setShowUserDropdown(false);
                                if (!requireAuth('bossgame')) return;
                                fetchAuctionMarketData();
                                setShowAuctionModal(true);
                              }}
                              className={`w-full px-3.5 py-2 text-left text-xs font-medium transition-colors duration-150 flex items-center gap-2.5 ${isCinemaView ? 'text-[#CBD5E1] hover:text-white hover:bg-[#1B202C]' : 'text-[#4B5563] hover:text-[#0D1117] hover:bg-[#EEF1F5]'}`}
                            >
                              <Sparkles size={14} className={isCinemaView ? 'text-[#F5A623] shrink-0' : 'text-[#D9820B] shrink-0'} aria-hidden="true" /> Sàn đấu giá (Chợ Xu)
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setShowUserDropdown(false);
                                if (!requireAuth('bossgame')) return;
                                setShowBossStatModal(true);
                              }}
                              className={`w-full px-3.5 py-2 text-left text-xs font-medium transition-colors duration-150 flex items-center gap-2.5 ${isCinemaView ? 'text-[#CBD5E1] hover:text-white hover:bg-[#1B202C]' : 'text-[#4B5563] hover:text-[#0D1117] hover:bg-[#EEF1F5]'}`}
                            >
                              <BarChart2 size={14} className={isCinemaView ? 'text-[#34D399] shrink-0' : 'text-[#0D8A5E] shrink-0'} aria-hidden="true" /> Xem bảng Stat
                            </button>
                          </>
                        )}

                        <div className={`border-t my-1 ${isCinemaView ? 'border-white/[0.09]' : 'border-[#E2E6ED]'}`}></div>
                        <button type="button" onClick={() => { setShowUserDropdown(false); setConfirmDialog({ title: 'Đăng xuất', message: 'Bạn có chắc muốn đăng xuất?', onConfirm: async () => { await supabase.auth.signOut(); localStorage.removeItem('shop_cached_user'); localStorage.removeItem('shop_user_id'); localStorage.removeItem('shop_rent_db'); localStorage.removeItem('shop_boss_target_id'); localStorage.removeItem('shop_linked_game_player'); sessionStorage.removeItem('post_login_view'); sessionStorage.removeItem('post_login_deposit_method'); sessionStorage.removeItem('post_login_acc'); setRentRequests([]); setBossPlayerSummary(null); setBossTargetId(''); setCurrentUser(null); setCurrentView('dashboard'); showToast('Đã đăng xuất an toàn!'); } }); }} className={`w-full px-3.5 py-2 text-left text-[13px] font-semibold transition-colors duration-150 flex items-center gap-2.5 ${isCinemaView ? 'text-[#FDA4AF] hover:bg-[#C81B3A]/20' : 'text-[#C81B3A] hover:bg-[#FEF2F2]'}`}>
                          <LogOut size={15} aria-hidden="true" /> Đăng xuất
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setCurrentView('login')}
                  className={`inline-flex items-center justify-center min-h-[40px] font-semibold text-xs sm:text-sm px-2 sm:px-3 py-2 rounded-full transition-colors duration-150 whitespace-nowrap ${isCinemaView ? 'text-[#F8FAFC] hover:text-[#38BDF8]' : 'text-[#0D1117] hover:text-[#0A58CA]'
                    }`}
                >
                  Đăng nhập
                </button>
                <button type="button" onClick={() => setCurrentView('register')} className="btn-royal-primary rounded-full px-3 sm:px-5 py-2 min-h-[40px] text-xs sm:text-sm whitespace-nowrap">Đăng ký</button>
              </>
            )}
          </div>
        </div>
      </header>
    );
  };
  const renderForgotPasswordScreen = () => (
    <div className="min-h-screen bg-[#F6F7F9] text-[#0D1117] flex flex-col items-center justify-center px-4 py-6 sm:py-8">
      <div className="w-full max-w-md flex items-center justify-between gap-2 mb-4">
        <button type="button" onClick={() => setCurrentView('dashboard')} className="btn-surface-secondary text-sm">
          <ArrowLeft size={16} aria-hidden="true" /> Về trang chủ
        </button>
        <button
          type="button"
          onClick={toggleTheme}
          data-testid="theme-toggle"
          aria-label={isDarkMode ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
          title={isDarkMode ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
          className="min-w-[40px] min-h-[40px] w-10 h-10 inline-flex items-center justify-center rounded-full border border-[#E2E6ED] bg-white hover:bg-[#EEF1F5] text-[#0D1117] transition-colors duration-150 active:scale-[0.96] shrink-0"
        >
          {isDarkMode ? <Sun size={17} className="text-[#F5A623]" aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
        </button>
      </div>
      <div className="max-w-md w-full bg-white border border-[#E2E6ED] rounded-2xl p-6 sm:p-8 modal-enter shadow-[0_20px_48px_-12px_rgba(13,17,23,0.12)]">
        <h1 className="text-xl font-bold text-[#0D1117] tracking-[-0.01em] mb-2 text-center text-balance">Khôi phục mật khẩu</h1>
        {forgotPasswordStep === 1 && (
          <>
            <p className="text-[#4B5563] text-sm text-center mb-6 leading-relaxed">Nhập Email (@gmail.com) bạn đã đăng ký, chúng tôi sẽ gửi mã xác thực gồm 6 số.</p>
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div>
                <label htmlFor="forgot-email" className="block text-xs font-semibold text-[#0D1117] mb-1.5">Email đăng ký</label>
                <input id="forgot-email" name="email" type="email" spellCheck={false} pattern="[a-zA-Z0-9._%+\-]+@[gG][mM][aA][iI][lL]\.[cC][oO][mM]" required className="input-light w-full px-3.5 py-2.5 text-sm" placeholder="name@gmail.com…" title="Vui lòng nhập đúng định dạng Email @gmail.com" />
              </div>
              <button type="submit" disabled={isRecovering} className="w-full btn-royal-primary">
                {isRecovering ? <><RefreshCw className="animate-spin" size={16} aria-hidden="true" /> Đang gửi mã…</> : 'Gửi mã xác thực'}
              </button>
            </form>
          </>
        )}

        {forgotPasswordStep === 2 && (
          <>
            <p className="text-[#4B5563] text-sm text-center mb-6 leading-relaxed">Mã xác thực 6 số đã được gửi đến <strong className="text-[#0D1117]">{recoveryEmail}</strong>. Vui lòng kiểm tra hộp thư (kể cả thư rác).</p>
            <form onSubmit={handleVerifyRecoveryOtp} className="space-y-4">
              <div>
                <label htmlFor="forgot-otp" className="block text-xs font-semibold text-[#0D1117] mb-1.5">Mã xác thực (6 số)</label>
                <input id="forgot-otp" name="otp" type="text" inputMode="numeric" spellCheck={false} maxLength="6" required className="input-light w-full px-3.5 py-2.5 font-mono tabular-nums tracking-[0.4em] text-center text-lg font-semibold" placeholder="------" />
              </div>
              <button type="submit" disabled={isRecovering} className="w-full btn-royal-primary">
                {isRecovering ? <><RefreshCw className="animate-spin" size={16} aria-hidden="true" /> Đang kiểm tra…</> : 'Xác nhận mã'}
              </button>
            </form>
          </>
        )}

        {forgotPasswordStep === 3 && (
          <>
            <p className="text-[#4B5563] text-sm text-center mb-6 leading-relaxed">Xác thực thành công. Vui lòng tạo mật khẩu mới.</p>
            <form onSubmit={handleSetNewPassword} className="space-y-4">
              <div className="relative">
                <label htmlFor="forgot-new-pass" className="block text-xs font-semibold text-[#0D1117] mb-1.5">Mật khẩu mới</label>
                <input id="forgot-new-pass" name="newPassword" type={showNewPass ? "text" : "password"} required className="input-light w-full px-3.5 py-2.5 pr-10 text-sm" placeholder="Mật khẩu mới…" />
                <button type="button" onClick={() => setShowNewPass(!showNewPass)} aria-label={showNewPass ? 'Ẩn mật khẩu mới' : 'Hiện mật khẩu mới'} className="absolute right-2.5 top-[31px] text-[#6B7280] hover:text-[#0D1117] transition-colors duration-150 p-1">
                  {showNewPass ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                </button>
              </div>
              <div className="relative">
                <label htmlFor="forgot-confirm-pass" className="block text-xs font-semibold text-[#0D1117] mb-1.5">Nhập lại mật khẩu mới</label>
                <input id="forgot-confirm-pass" name="confirmPassword" type={showConfirmPass ? "text" : "password"} required className="input-light w-full px-3.5 py-2.5 pr-10 text-sm" placeholder="Nhập lại mật khẩu mới…" />
                <button type="button" onClick={() => setShowConfirmPass(!showConfirmPass)} aria-label={showConfirmPass ? 'Ẩn xác nhận mật khẩu' : 'Hiện xác nhận mật khẩu'} className="absolute right-2.5 top-[31px] text-[#6B7280] hover:text-[#0D1117] transition-colors duration-150 p-1">
                  {showConfirmPass ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                </button>
              </div>
              <button type="submit" disabled={isRecovering} className="w-full btn-royal-primary">
                {isRecovering ? <><RefreshCw className="animate-spin" size={16} aria-hidden="true" /> Đang cập nhật…</> : 'Đổi mật khẩu'}
              </button>
            </form>
          </>
        )}
        <button type="button" onClick={() => setCurrentView('login')} className="w-full mt-5 min-h-[40px] text-[#4B5563] text-sm hover:text-[#0A58CA] transition-colors duration-150 font-medium">Quay lại đăng nhập</button>
      </div>
    </div>
  );
  const renderLoginScreen = () => (
    <div className="min-h-screen bg-[#F6F7F9] text-[#0D1117] flex flex-col items-center justify-center px-4 py-6 sm:py-8">
      <div className="w-full max-w-md flex items-center justify-between gap-2 mb-4">
        <button type="button" onClick={() => setCurrentView('dashboard')} className="btn-surface-secondary text-sm">
          <ArrowLeft size={16} aria-hidden="true" /> Về trang chủ
        </button>
        <button
          type="button"
          onClick={toggleTheme}
          data-testid="theme-toggle"
          aria-label={isDarkMode ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
          title={isDarkMode ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
          className="min-w-[40px] min-h-[40px] w-10 h-10 inline-flex items-center justify-center rounded-full border border-[#E2E6ED] bg-white hover:bg-[#EEF1F5] text-[#0D1117] transition-colors duration-150 active:scale-[0.96] shrink-0"
        >
          {isDarkMode ? <Sun size={17} className="text-[#F5A623]" aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
        </button>
      </div>
      <div className="max-w-md w-full bg-white border border-[#E2E6ED] rounded-2xl overflow-hidden modal-enter shadow-[0_20px_48px_-12px_rgba(13,17,23,0.12)]">
        <div className="p-6 text-center border-b border-[#E2E6ED] bg-[#F6F7F9] flex flex-col items-center gap-2.5">
          <CustomLogo imgClassName="h-20 sm:h-24 w-auto object-contain drop-shadow-[0_2px_8px_rgba(13,17,23,0.16)]" />
          <p className="text-xs font-medium text-[#4B5563]">Đăng nhập hệ thống Shop Tiến Gaming</p>
        </div>
        <div className="p-6 sm:p-7">
          <form className="space-y-4" onSubmit={handleLogin}>
            <div>
              <label htmlFor="login-contact" className="block text-xs font-semibold text-[#0D1117] mb-1.5">Tài khoản (SĐT hoặc Email @gmail.com)</label>
              <input id="login-contact" name="contact" type="text" autoComplete="username" spellCheck={false} required className="input-light w-full px-3.5 py-2.5 text-sm" placeholder="SĐT hoặc Email @gmail.com…" />
            </div>
            <div className="relative">
              <label htmlFor="login-password" className="block text-xs font-semibold text-[#0D1117] mb-1.5">Mật khẩu</label>
              <input id="login-password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" required className="input-light w-full px-3.5 py-2.5 pr-10 text-sm" placeholder="••••••" />
              <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} className="absolute right-2.5 top-[31px] text-[#6B7280] hover:text-[#0D1117] transition-colors duration-150 p-1">
                {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
              </button>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setCurrentView('forgot-password')}
                className="text-xs text-[#0A58CA] hover:text-[#0847A6] font-semibold hover:underline underline-offset-4 transition-colors duration-150"
              >
                Quên mật khẩu?
              </button>
            </div>
            <button type="submit" disabled={isLoggingIn} className="w-full btn-royal-primary">
              {isLoggingIn ? (
                <>
                  <RefreshCw className="animate-spin" size={16} aria-hidden="true" />
                  Đang xử lý…
                </>
              ) : (
                'Đăng nhập'
              )}
            </button>
          </form>
          <div className="mt-6 pt-5 border-t border-[#E2E6ED] text-center text-[#4B5563] text-sm">
            Chưa có tài khoản? <button type="button" onClick={() => setCurrentView('register')} className="text-[#0A58CA] hover:text-[#0847A6] font-semibold hover:underline underline-offset-4">Đăng ký ngay</button>
          </div>
        </div>
      </div>
    </div>
  );

  const renderRegisterScreen = () => (
    <div className="min-h-screen bg-[#F6F7F9] text-[#0D1117] flex flex-col items-center justify-center px-4 py-6 sm:py-8">
      <div className="w-full max-w-md flex items-center justify-between gap-2 mb-4">
        <button type="button" onClick={() => setCurrentView('dashboard')} className="btn-surface-secondary text-sm">
          <ArrowLeft size={16} aria-hidden="true" /> Về trang chủ
        </button>
        <button
          type="button"
          onClick={toggleTheme}
          data-testid="theme-toggle"
          aria-label={isDarkMode ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
          title={isDarkMode ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
          className="min-w-[40px] min-h-[40px] w-10 h-10 inline-flex items-center justify-center rounded-full border border-[#E2E6ED] bg-white hover:bg-[#EEF1F5] text-[#0D1117] transition-colors duration-150 active:scale-[0.96] shrink-0"
        >
          {isDarkMode ? <Sun size={17} className="text-[#F5A623]" aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
        </button>
      </div>
      <div className="max-w-md w-full bg-white border border-[#E2E6ED] rounded-2xl p-6 sm:p-7 modal-enter shadow-[0_20px_48px_-12px_rgba(13,17,23,0.12)]">
        <h1 className="text-xl font-bold text-[#0D1117] tracking-[-0.01em] mb-1 text-center text-balance">Tạo tài khoản mới</h1>
        <p className="text-xs text-[#4B5563] text-center mb-6">Đăng ký nhanh để mua acc, thuê nick và nạp game tự động</p>
        <form className="space-y-3.5" onSubmit={handleRegister}>
          <div>
            <label htmlFor="reg-name" className="block text-xs font-semibold text-[#0D1117] mb-1.5">Họ và tên hiển thị</label>
            <input id="reg-name" name="name" type="text" minLength="3" autoComplete="name" required className="input-light w-full px-3.5 py-2.5 text-sm" placeholder="Ít nhất 3 ký tự…" />
          </div>
          <div>
            <label htmlFor="reg-phone" className="block text-xs font-semibold text-[#0D1117] mb-1.5">Số điện thoại</label>
            <input id="reg-phone" name="phone" type="tel" inputMode="tel" pattern="0[0-9]{9,10}" maxLength="11" onInput={enforcePhoneZeroInput} required className="input-light w-full px-3.5 py-2.5 tabular-nums text-sm" placeholder="0912345678…" title="Số điện thoại phải bắt đầu bằng số 0 và gồm 10-11 chữ số" />
          </div>
          <div>
            <label htmlFor="reg-email" className="block text-xs font-semibold text-[#0D1117] mb-1.5">Email (@gmail.com)</label>
            <input id="reg-email" name="email" type="email" spellCheck={false} pattern="[a-zA-Z0-9._%+\-]+@[gG][mM][aA][iI][lL]\.[cC][oO][mM]" required className="input-light w-full px-3.5 py-2.5 text-sm" placeholder="name@gmail.com…" title="Vui lòng nhập Email đúng định dạng @gmail.com" />
          </div>
          <div className="relative">
            <label htmlFor="reg-password" className="block text-xs font-semibold text-[#0D1117] mb-1.5">Mật khẩu</label>
            <input id="reg-password" name="password" type={showPassword ? "text" : "password"} autoComplete="new-password" required className="input-light w-full px-3.5 py-2.5 pr-10 text-sm" placeholder="Mật khẩu…" />
            <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} className="absolute right-2.5 top-[31px] text-[#6B7280] hover:text-[#0D1117] transition-colors duration-150 p-1">
              {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
            </button>
          </div>
          <input name="company_website" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
          <TurnstileWidget
            onToken={setRegisterTurnstileToken}
            onExpire={() => setRegisterTurnstileToken('')}
            resetSignal={registerTurnstileReset}
          />
          <button type="submit" className="w-full btn-royal-primary mt-2">Tạo tài khoản</button>
        </form>
        <div className="mt-5 pt-4 border-t border-[#E2E6ED] text-center">
          <button type="button" onClick={() => setCurrentView('login')} className="text-[#4B5563] text-sm hover:text-[#0D1117] font-medium transition-colors duration-150">Đã có tài khoản? <span className="text-[#0A58CA] font-semibold">Quay lại đăng nhập</span></button>
        </div>
      </div>
    </div>
  );

  const renderFooter = () => (
    <footer className="w-full bg-[#0B0D11] text-[#F8FAFC] border-t border-white/[0.09] mt-14">
      <div className="w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-12 pb-28 md:pb-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* CỘT THƯƠNG HIỆU & GIỜ HOẠT ĐỘNG */}
          <div className="lg:col-span-4 flex flex-col items-start gap-3.5">
            <img src="/Tiengaming.png" alt="Shop Tiến Gaming" className="h-16 sm:h-[72px] w-auto object-contain drop-shadow-[0_2px_10px_rgba(245,166,35,0.25)]" />
            <p className="text-sm text-[#CBD5E1] leading-relaxed max-w-sm">
              Hệ thống mua bán, cho thuê tài khoản game và nạp tự động uy tín. Giao acc tự động 1 giây, bảo hành minh bạch.
            </p>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#131720] border border-white/[0.09] text-xs text-[#CBD5E1]">
              <Clock size={13} className="text-[#38BDF8] shrink-0" aria-hidden="true" />
              <span>Giờ hỗ trợ: <strong className="text-white tabular-nums font-semibold">8h00 – 23h00</strong> · Thẻ cào 24/7</span>
            </div>
          </div>

          {/* CỘT 1: DỊCH VỤ */}
          <div className="lg:col-span-2 flex flex-col items-start">
            <h4 className="text-sm font-semibold text-white mb-3.5">Dịch vụ chính</h4>
            <ul className="space-y-2.5 text-sm text-[#CBD5E1]">
              <li>
                <button type="button" onClick={() => { setCurrentView('dashboard'); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="hover:text-white transition-colors duration-150 text-left">
                  Mua Bán &amp; Thuê Acc
                </button>
              </li>
              <li>
                <button type="button" onClick={() => { setCurrentView('napgame'); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="hover:text-white transition-colors duration-150 text-left inline-flex items-center gap-1.5">
                  <span>Nạp Zingspeed Mobile</span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#C83717] text-white tabular-nums leading-none">-{DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT}%</span>
                </button>
              </li>
              <li>
                <button type="button" onClick={() => { requireAuth('bossgame'); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="hover:text-white transition-colors duration-150 text-left">
                  Nạp Mộng Thiên Huyễn
                </button>
              </li>
              <li>
                <button type="button" onClick={() => { setCurrentView('caythue'); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="hover:text-white transition-colors duration-150 text-left">
                  Cày Thuê Rank &amp; Sự Kiện
                </button>
              </li>
              <li>
                <button type="button" onClick={() => { setCurrentView('donate'); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="hover:text-white transition-colors duration-150 text-left">
                  Donate Live
                </button>
              </li>
            </ul>
          </div>

          {/* CỘT 2: TÀI KHOẢN & TIỆN ÍCH */}
          <div className="lg:col-span-2 flex flex-col items-start">
            <h4 className="text-sm font-semibold text-white mb-3.5">Tài khoản</h4>
            <ul className="space-y-2.5 text-sm text-[#CBD5E1]">
              <li>
                <button type="button" onClick={() => { requireAuth('naptien'); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="hover:text-white transition-colors duration-150 text-left">
                  Nạp Tiền Ví Tự Động
                </button>
              </li>
              <li>
                <button type="button" onClick={() => { requireAuth('lichsu'); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="hover:text-white transition-colors duration-150 text-left">
                  Lịch Sử Giao Dịch
                </button>
              </li>
              <li>
                <button type="button" onClick={() => { setCurrentView('vip_info'); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="hover:text-white transition-colors duration-150 text-left">
                  Đặc Quyền VIP
                </button>
              </li>
              <li>
                <button type="button" onClick={() => { requireAuth('security'); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="hover:text-white transition-colors duration-150 text-left">
                  Bảo Mật &amp; Hỗ Trợ
                </button>
              </li>
            </ul>
          </div>

          {/* CỘT 3: LIÊN HỆ TRỰC TIẾP */}
          <div className="lg:col-span-4 flex flex-col items-start">
            <h4 className="text-sm font-semibold text-white mb-3.5">Kênh liên hệ &amp; Cộng đồng</h4>
            <div className="flex flex-col gap-2 w-full">
              <a href="https://zalo.me/0938240332" target="_blank" rel="noreferrer" className="flex items-center gap-3 bg-[#131720] hover:bg-[#1B202C] border border-white/[0.09] hover:border-white/20 px-3.5 py-2.5 rounded-xl transition-colors duration-150">
                <div className="w-7 h-7 bg-[#0068FF] rounded-lg flex items-center justify-center shrink-0">
                  <span className="text-white font-bold text-[10px]">Zalo</span>
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] text-[#94A3B8]">Hỗ trợ Zalo</p>
                  <p className="tabular-nums text-xs font-semibold text-white">0938.240.332</p>
                </div>
              </a>

              <a href="https://www.facebook.com/profile.php?id=61557620017819" target="_blank" rel="noreferrer" className="flex items-center gap-3 bg-[#131720] hover:bg-[#1B202C] border border-white/[0.09] hover:border-white/20 px-3.5 py-2.5 rounded-xl transition-colors duration-150">
                <div className="w-7 h-7 bg-[#1877F2] rounded-lg flex items-center justify-center shrink-0">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="white" aria-hidden="true"><path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z" /></svg>
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] text-[#94A3B8]">Admin Facebook</p>
                  <p className="text-xs font-semibold text-white truncate">Nhâm Gia Tiến</p>
                </div>
              </a>

              <a href={DISCORD_INVITE_URL} target="_blank" rel="noreferrer" className="flex items-center gap-3 bg-[#131720] hover:bg-[#1B202C] border border-white/[0.09] hover:border-[#5865F2]/60 px-3.5 py-2.5 rounded-xl transition-colors duration-150">
                <div className="w-7 h-7 bg-[#5865F2] rounded-lg flex items-center justify-center shrink-0">
                  <DiscordIcon className="w-4 h-4 text-white" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] text-[#94A3B8]">Cộng đồng Discord</p>
                  <p className="text-xs font-semibold text-white">Tham gia Server 24/7</p>
                </div>
              </a>
            </div>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-white/[0.09] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#94A3B8]">
          <p>© {new Date().getFullYear()} Shop Tiến Gaming. Vận hành tự động trên Web &amp; Android APK.</p>
          <p>Trung gian uy tín · Bảo hành 1 đổi 1 theo quy định</p>
        </div>
      </div>
    </footer>
  );

  const handleToggleBoostingFeatured = async (service) => {
    if (!service || isGlobalProcessing) return;
    let parsedGame = {};
    try {
      parsedGame = service.game ? JSON.parse(service.game) : {};
    } catch {
      parsedGame = { name: String(service.game || 'Zingspeed Mobile') };
    }
    const nextFeatured = !parsedGame?.isFeatured;
    const nextGameJson = JSON.stringify({
      name: parsedGame?.name || 'Zingspeed Mobile',
      avatar: parsedGame?.avatar || '/game-icons/zingspeed-mobile.jpg',
      isFeatured: nextFeatured,
      maxQuantityPerOrder: Number(parsedGame?.maxQuantityPerOrder) || 0
    });

    setIsGlobalProcessing(true);
    try {
      if (service.__isDefaultCupFallback) {
        const payload = {
          id: service.id,
          type: service.type || 'cup',
          require_login: service.require_login ?? true,
          allow_quantity: service.allow_quantity ?? false,
          price: service.price ?? 2000,
          oldPrice: service.oldPrice ?? null,
          discountPercent: service.discountPercent ?? 0,
          priceUnit: service.priceUnit || 'map',
          rankOptions: service.rankOptions || [],
          image: service.image || '',
          game: nextGameJson,
          title: service.title || 'Cày Cup theo map',
          desc: service.desc || ''
        };
        const { data, error } = await supabase.from('boosting').upsert([payload], { onConflict: 'id' }).select();
        if (error) {
          showToast('Lỗi cập nhật nổi bật: ' + error.message, 'error');
          return;
        }
        const savedRow = (data && data.length > 0) ? data[0] : payload;
        setBoostingDb(prev => {
          const exists = prev.some(b => b.id === savedRow.id);
          const next = exists ? prev.map(b => b.id === savedRow.id ? savedRow : b) : [savedRow, ...prev];
          try { localStorage.setItem('shop_boosting_db', JSON.stringify(next)); } catch { /* ignore */ }
          return next;
        });
      } else {
        const { data, error } = await supabase.from('boosting').update({ game: nextGameJson }).eq('id', service.id).select();
        if (error) {
          showToast('Lỗi cập nhật nổi bật: ' + error.message, 'error');
          return;
        }
        const updatedRow = (data && data.length > 0) ? data[0] : { ...service, game: nextGameJson };
        setBoostingDb(prev => {
          const next = prev.map(b => b.id === service.id ? updatedRow : b);
          try { localStorage.setItem('shop_boosting_db', JSON.stringify(next)); } catch { /* ignore */ }
          return next;
        });
      }
      showToast(nextFeatured ? 'Đã bật hiển thị nổi bật ngoài trang chủ!' : 'Đã tắt hiển thị nổi bật ngoài trang chủ.');
    } finally {
      setIsGlobalProcessing(false);
    }
  };

  const handleSubmitCupBoostingOrder = async ({ counts, loginMethod, username, password, urgency, note, cupService }) => {
    if (!currentUser) {
      requireAuth('login');
      return false;
    }
    if (!currentUser.is_email_verified) {
      showToast('Vui lòng vào mục Cá nhân để xác thực Email trước khi thanh toán!', 'error');
      return false;
    }
    if (isGlobalProcessing) return false;

    const tiers = resolveCupTiers(cupService);
    const validation = validateCupOrderInput({ counts, loginMethod, username, password, urgency, tiers });
    if (!validation.valid) {
      showToast(validation.error, 'error');
      return false;
    }

    const { calc, urgencyOption } = validation;
    const activePrice = calc.totalPrice;
    if (currentUser.balance < activePrice) {
      showToast('Số dư không đủ! Vui lòng nạp thêm tiền.', 'error');
      setCurrentView('naptien');
      return false;
    }

    setIsGlobalProcessing(true);
    try {
      const reqId = `BST${Date.now()}`;
      const newBalance = currentUser.balance - activePrice;
      const packageTitle = buildCupOrderTitle(counts, tiers, cupService?.title || 'Cày Cup theo map');
      const nowLabel = new Date().toLocaleDateString('vi-VN') + ' ' + new Date().toLocaleTimeString('vi-VN');
      const cupMaps = Object.fromEntries(calc.items.map((item) => [item.key, item.count]));
      const unitPrices = Object.fromEntries(calc.items.map((item) => [item.key, item.unitPrice]));

      const newTx = {
        id: `TX${Date.now()}`,
        user: currentUser.name,
        action: `Đặt cày thuê: ${packageTitle}`,
        amount: activePrice,
        date: nowLabel,
        status: 'Thành công',
        type: 'boost',
        accDetails: {
          balanceAfter: newBalance,
          fundAfter: currentUser.rentFund || 0
        }
      };

      const { data: rpcData, error: rpcError } = await supabase.rpc('rpc_client_spend', {
        p_amount: activePrice,
        p_fund_amount: 0,
        p_tx_data: newTx
      });

      if (rpcError || !rpcData?.success) {
        showToast(rpcError?.message || rpcData?.message || 'Lỗi thanh toán cày cup!', 'error');
        return false;
      }

      const infoObj = {
        loginMethod,
        username,
        password,
        note: note || '',
        amount: activePrice,
        quantity: calc.totalMaps,
        serviceType: 'cup',
        cupMaps,
        totalMaps: calc.totalMaps,
        cupSummary: calc.summaryText,
        unitPrices,
        ...buildBoostUrgencyPayload(urgencyOption.id)
      };

      const dbPayload = {
        id: reqId,
        user: currentUser.name,
        boostingId: Number(cupService?.id) || DEFAULT_CUP_BOOSTING_ID,
        boostingTitle: packageTitle,
        date: nowLabel,
        status: 'Chờ xử lý',
        info: JSON.stringify(infoObj)
      };

      const { error: insertErr } = await supabase.from('boosting_requests').insert([dbPayload]);
      if (insertErr) {
        showToast('Lỗi Database: ' + insertErr.message, 'error');
        return false;
      }

      const newBoostReq = { ...dbPayload, info: infoObj };
      const updatedUser = { ...currentUser, balance: newBalance };
      setCurrentUser(updatedUser);
      try { localStorage.setItem('shop_cached_user', JSON.stringify(updatedUser)); } catch { /* ignore */ }
      setUsersDb(usersDb.map(u => u.id === currentUser?.id ? updatedUser : u));
      setTransactionsDb([newTx, ...transactionsDb]);
      setBoostingRequests([newBoostReq, ...boostingRequests]);

      showToast('Đặt đơn cày cup thành công! Admin sẽ sớm xử lý.');
      sendAdminAlert('ĐẶT CÀY CUP', `Khách ${currentUser.name} vừa đặt đơn: ${packageTitle} (${loginMethod}) · Tiến độ: ${urgencyOption.fullLabel}.`);
      setHistoryTab('boost');
      setCurrentView('lichsu');
      return true;
    } finally {
      setIsGlobalProcessing(false);
    }
  };

  const lastTopupTxRefreshRef = useRef(0);
  const refreshTopupAndTransactions = async (force = false) => {
    const me = currentUserRef.current;
    if (!me?.id) return;
    const nowMs = Date.now();
    if (!force && nowMs - lastTopupTxRefreshRef.current < 3000) return;
    lastTopupTxRefreshRef.current = nowMs;
    const isAdmin = String(me.role || '').toLowerCase() === 'admin';
    try {
      const txQuery = isAdmin
        ? supabase.from('transactions').select('*').order('created_at', { ascending: false }).limit(300)
        : supabase.from('transactions').select('*').eq('user', me.name).order('created_at', { ascending: false }).limit(100);
      const boostQuery = isAdmin
        ? supabase.from('boosting_requests').select('*').order('created_at', { ascending: false }).limit(200)
        : supabase.from('boosting_requests').select('*').eq('user', me.name).order('created_at', { ascending: false }).limit(100);

      const [txRes, boostRes] = await Promise.all([txQuery, boostQuery]);
      if (txRes.data) {
        setTransactionsDb(txRes.data);
        try { localStorage.setItem('shop_tx_db', JSON.stringify(txRes.data)); } catch { /* ignore */ }
      }
      if (boostRes.data) {
        const fixedBoostReqs = boostRes.data.map((r) => ({
          ...r,
          info: parseBoostRequestInfo(r.info),
          boostingTitle: r.boostingTitle || r.boostingtitle || '',
          boostingId: r.boostingId || r.boostingid || '',
        }));
        setBoostingRequests(fixedBoostReqs);
        try { localStorage.setItem('shop_boost_db', JSON.stringify(fixedBoostReqs)); } catch { /* ignore */ }
      }
    } catch { /* ignore */ }
  };

  useEffect(() => {
    if (!currentUser?.id) return;
    if (
      currentView === 'lichsu' ||
      currentView === 'napgame' ||
      (currentView === 'admin' && adminTab === 'gametopup')
    ) {
      refreshTopupAndTransactions(false);
    }
  }, [currentUser?.id, currentView, adminTab]);

  const handleSubmitGameTopupOrder = async ({
    gameId,
    mode = 'package',
    packageId = 'pack_100',
    packageQuantities,
    faceValue,
    quantity = 1,
    stockpilePoints = 0,
    loginMethod,
    username,
    password,
    characterId,
    note,
    discountPercent = DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT,
  }) => {
    if (!currentUser) {
      requireAuth('login');
      return false;
    }
    if (!currentUser.is_email_verified) {
      showToast('Vui lòng vào mục Cá nhân để xác thực Email trước khi thanh toán!', 'error');
      return false;
    }
    if (isGlobalProcessing) return false;

    const validation = validateGameTopupInput({
      gameId,
      mode,
      packageId,
      packageQuantities,
      faceValue,
      quantity,
      stockpilePoints,
      loginMethod,
      username,
      password,
      characterId,
      discountPercent,
    });
    if (!validation.valid) {
      showToast(validation.error, 'error');
      return false;
    }

    const { game, pricing, selectedPackage, selectedItems, totalQuantity, totalPoints, characterId: cleanedCharacterId } = validation;
    const activePrice = pricing.payableAmount;
    if (currentUser.balance < activePrice) {
      showToast('Số dư không đủ! Vui lòng nạp thêm tiền.', 'error');
      setCurrentView('naptien');
      return false;
    }

    setIsGlobalProcessing(true);
    try {
      const reqId = `TOPUP${Date.now()}`;
      const newBalance = currentUser.balance - activePrice;
      const packageTitle = buildGameTopupOrderTitle({
        mode: validation.mode,
        packageName: selectedPackage.name,
        items: selectedItems,
        totalPoints,
        totalFaceValue: pricing.totalFaceValue,
        payableAmount: activePrice,
        discountPercent: pricing.discountPercent,
        quantity: totalQuantity,
      });
      const now = new Date();
      const nowLabel = now.toLocaleDateString('vi-VN') + ' ' + now.toLocaleTimeString('vi-VN');
      const nowIso = now.toISOString();

      const newTx = {
        id: `TX${Date.now()}`,
        user: currentUser.name,
        action: packageTitle,
        amount: activePrice,
        date: nowLabel,
        status: 'Chờ xử lý',
        type: 'game_topup',
        reqId,
        created_at: nowIso,
        accDetails: {
          reqId,
          userId: currentUser.id,
          paymentMethod: 'wallet',
          characterId: cleanedCharacterId,
          username,
          balanceAfter: newBalance,
          fundAfter: currentUser.rentFund || 0,
        },
      };

      const { data: rpcData, error: rpcError } = await supabase.rpc('rpc_client_spend', {
        p_amount: activePrice,
        p_fund_amount: 0,
        p_tx_data: newTx,
      });

      if (rpcError || !rpcData?.success) {
        showToast(rpcError?.message || rpcData?.message || 'Lỗi thanh toán nạp game!', 'error');
        return false;
      }

      // Gắn reqId trực tiếp lên dòng transaction vừa tạo (không chặn luồng nếu cột chưa tồn tại)
      supabase.from('transactions').update({ reqId, status: 'Chờ xử lý' }).eq('id', newTx.id).then(() => {});

      const infoObj = {
        orderType: 'game_topup',
        serviceType: 'game_topup',
        paymentMethod: 'wallet',
        userId: currentUser.id,
        isGuest: false,
        topupMode: validation.mode,
        packageId: selectedPackage.id,
        packageName: selectedPackage.name,
        items: selectedItems,
        points: totalPoints,
        gameId: game.id,
        gameName: game.name,
        loginMethod,
        username,
        password,
        characterId: cleanedCharacterId,
        faceValue: pricing.faceValue,
        quantity: totalQuantity,
        totalFaceValue: pricing.totalFaceValue,
        discountPercent: pricing.discountPercent,
        discountAmount: pricing.discountAmount,
        amount: activePrice,
        note: note || '',
      };

      const dbPayload = {
        id: reqId,
        user: currentUser.name,
        boostingId: DEFAULT_GAME_TOPUP_SERVICE_ID,
        boostingTitle: packageTitle,
        date: nowLabel,
        status: 'Chờ xử lý',
        info: JSON.stringify(infoObj),
        created_at: nowIso,
      };

      const { error: insertErr } = await supabase.from('boosting_requests').insert([dbPayload]);
      if (insertErr) {
        showToast('Lỗi Database: ' + insertErr.message, 'error');
        return false;
      }

      const newTopupReq = { ...dbPayload, info: infoObj };
      const updatedUser = { ...currentUser, balance: newBalance };
      setCurrentUser(updatedUser);
      try { localStorage.setItem('shop_cached_user', JSON.stringify(updatedUser)); } catch { /* ignore */ }
      setUsersDb(prev => prev.map(u => u.id === currentUser?.id ? updatedUser : u));
      setTransactionsDb(prev => {
        const next = [newTx, ...prev.filter(t => t.id !== newTx.id)];
        try { localStorage.setItem('shop_tx_db', JSON.stringify(next)); } catch { /* ignore */ }
        return next;
      });
      setBoostingRequests(prev => {
        const next = [newTopupReq, ...prev.filter(r => r.id !== newTopupReq.id)];
        try { localStorage.setItem('shop_boost_db', JSON.stringify(next)); } catch { /* ignore */ }
        return next;
      });

      showToast('Thanh toán thành công! Đơn nạp Zingspeed Mobile đã được ghi vào lịch sử.');
      sendAdminAlert(
        'NẠP ZINGSPEED MOBILE -5% (VÍ SHOP)',
        `Khách ${currentUser.name} đặt ${packageTitle} · Tài khoản: Zing · ID nhân vật: ${cleanedCharacterId}.`
      );
      setHistoryTab('topup');
      setCurrentView('lichsu');
      return true;
    } finally {
      setIsGlobalProcessing(false);
    }
  };

  const renderBoostingCard = (b, index) => {
    const gInfo = getGameInfo(b.game);
    const gName = gInfo.name;
    const gAvatar = gInfo.avatar;

    const discountPct = b.oldPrice > b.price
      ? Math.round(((b.oldPrice - b.price) / b.oldPrice) * 100)
      : (b.discountPercent || 0);

    const isCupService = (b.type || 'rank') === 'cup';
    const cupTiers = isCupService ? resolveCupTiers(b) : [];
    const cupMinPrice = isCupService ? Math.min(...cupTiers.map(t => t.price)) : 0;

    const openBoostingModal = () => {
      if (isCupService) {
        setActiveBoostingTab('cup');
        setCurrentView('caythue');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      setSelectedBoostRank(0);
      const firstOpt = b.rankOptions?.[0];
      setBoostSubTier(firstOpt?.inputType === 'bac' && (firstOpt?.tierCount || 1) > 1 ? toRoman(firstOpt?.tierCount || 1) : '');
      setBoostCurrentPoints('');
      setBoostTargetPoints('');
      setBoostTargetRank('');
      setBoostQuantity(1);
      setBoostUrgency('');
      setBoostUrgencyError('');
      setBoostSurcharge(createInitialBoostSurchargeState());
      setBoostSurchargeError('');
      setBoostUsername('');
      setBoostPassword('');
      setBoostEventCode('');
      setBoostPreferredMethod('auto');
      setBoostingModalData(b);
    };

    const isCumulative = b.rankOptions && b.rankOptions.length > 0 && b.rankOptions[0].points !== undefined;
    const isRankTierCumulative = isCumulative && (
      b.rankOptions.some(opt => /(?<![\p{L}\p{N}_])(I|II|III|IV|V|VI|VII|VIII|IX|X)(?![\p{L}\p{N}_])/u.test(opt.name || '')) ||
      b.rankOptions.every((opt, i) => opt.points === i)
    );
    const positiveOptionPrices = (b.rankOptions || [])
      .map(opt => Number(opt?.price || opt?.comboPrice || 0))
      .filter(p => p > 0);
    const minPositiveOptionPrice = positiveOptionPrices.length > 0 ? Math.min(...positiveOptionPrices) : 0;
    const cumulativeUnit = isRankTierCumulative ? '/bậc' : (b.rankOptions?.[0]?.points !== undefined ? '/điểm' : '/bậc');

    const displayPrice = b.oldPrice > b.price
      ? b.price
      : (b.discountPercent > 0 ? b.price - Math.floor(b.price * (b.discountPercent / 100)) : b.price);
    const strikePrice = b.oldPrice > b.price ? b.oldPrice : (b.discountPercent > 0 ? b.price : 0);

    const parsedImages = typeof b.image === 'string'
      ? b.image.split(',').map((s) => s.trim()).filter(Boolean)
      : [];
    const effectiveImages = parsedImages.length > 0 ? parsedImages : (isCupService ? [cayCupPromoImg] : []);

    return (
      <div key={b.id} className="bg-white rounded-2xl border border-[#E2E6ED] p-2.5 shadow-[0_2px_10px_rgba(13,17,23,0.04)] hover:shadow-[0_16px_36px_-10px_rgba(13,17,23,0.14)] hover:-translate-y-0.5 transition-[transform,box-shadow,border-color] duration-200 flex flex-col group">
        <div className="relative">
          {discountPct > 0 && (
            <div className="absolute top-2 right-2 z-20 pointer-events-none">
              <span className="tabular-nums text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#C83717] text-white shadow-sm">
                -{discountPct}%
              </span>
            </div>
          )}

          {effectiveImages.length > 0 ? (
            <ImageCarousel
              images={effectiveImages}
              title={b.title}
              setFullScreenImage={setFullScreenImage}
              index={index}
            />
          ) : (
            <div className="aspect-[4/3] w-full rounded-xl overflow-hidden img-outline-dark bg-[#0B0D11] flex flex-col items-center justify-center gap-1.5 text-[#94A3B8] select-none">
              <ImageIcon size={24} aria-hidden="true" />
              <span className="text-[11px] font-medium">Chưa có ảnh</span>
            </div>
          )}
        </div>

        <div className="px-1.5 pt-3 pb-1 flex flex-col flex-1 gap-1.5">
          <div className="flex items-center gap-1.5 min-w-0 text-xs font-medium text-[#6B7280]">
            {gAvatar && <img src={gAvatar} alt="" className="w-4 h-4 rounded object-cover shrink-0" />}
            <span className="truncate">{gName || 'Cày thuê'}</span>
          </div>
          <h4 className="text-[14.5px] font-bold text-[#0D1117] line-clamp-2 cursor-pointer group-hover:text-[#0A58CA] transition-colors duration-150 leading-snug whitespace-pre-line" title={b.title} onClick={openBoostingModal}>{b.title}</h4>
          <p className="text-xs text-[#4B5563] line-clamp-2 leading-relaxed">{b.desc}</p>
          <div className="mt-auto pt-2 flex flex-col gap-2.5">
            {isCupService ? (
              <div className="bg-[#EEF1F5]/75 border border-[#E2E6ED] rounded-xl px-3 py-2 flex flex-col gap-0.5">
                <span className="tabular-nums text-sm sm:text-[15px] font-bold text-[#C83717]">
                  Từ {new Intl.NumberFormat('vi-VN').format(cupMinPrice)}đ<span className="text-xs font-semibold text-[#4B5563]">/map</span>
                </span>
                <span className="tabular-nums text-[11px] font-medium text-[#4B5563]">
                  {formatCupTierInlineSummary(cupTiers)}
                </span>
              </div>
            ) : isCumulative ? (
              <div className="bg-[#EEF1F5]/75 border border-[#E2E6ED] rounded-xl px-3 py-2 flex items-baseline justify-between gap-2 flex-wrap">
                {minPositiveOptionPrice > 0 ? (
                  <span className="tabular-nums text-sm sm:text-[15px] font-bold text-[#C83717]">
                    Từ {new Intl.NumberFormat('vi-VN').format(minPositiveOptionPrice)}đ<span className="text-xs font-semibold text-[#4B5563]">{cumulativeUnit}</span>
                  </span>
                ) : (
                  <span className="text-xs sm:text-[13px] font-semibold text-[#0A58CA]">
                    Tính theo điểm / bậc
                  </span>
                )}
              </div>
            ) : (
              <div className="bg-[#EEF1F5]/75 border border-[#E2E6ED] rounded-xl px-3 py-2 flex items-baseline gap-2 flex-wrap">
                <span className="tabular-nums text-base font-bold text-[#C83717]">
                  {new Intl.NumberFormat('vi-VN').format(displayPrice)}đ{b.priceUnit && `/${b.priceUnit}`}
                </span>
                {strikePrice > 0 && (
                  <span className="tabular-nums text-xs text-[#6B7280] line-through">
                    {new Intl.NumberFormat('vi-VN').format(strikePrice)}đ
                  </span>
                )}
              </div>
            )}
            <button type="button" onClick={openBoostingModal} className="w-full btn-royal-primary rounded-full text-xs sm:text-sm py-2.5 px-3">Đặt đơn ngay</button>
          </div>
        </div>
      </div>
    );
  };


  // --- HÀM CHUẨN HÓA DỮ LIỆU NGƯỜI CHƠI TỪ BẢNG GAME_PLAYERS (SUPABASE) ---
  const parseGamePlayerRecord = (dbPlayer) => {
    if (!dbPlayer) return null;
    let wp = null, ar = null, nk = null, rg = null, pt = null, pn = null, sh = null, ht = null;
    try { wp = dbPlayer.weapon ? (typeof dbPlayer.weapon === 'string' ? JSON.parse(dbPlayer.weapon) : dbPlayer.weapon) : null; } catch { wp = { name: dbPlayer.weapon }; }
    try { ar = dbPlayer.armor ? (typeof dbPlayer.armor === 'string' ? JSON.parse(dbPlayer.armor) : dbPlayer.armor) : null; } catch { ar = { name: dbPlayer.armor }; }
    try { pn = dbPlayer.pants ? (typeof dbPlayer.pants === 'string' ? JSON.parse(dbPlayer.pants) : dbPlayer.pants) : null; } catch { pn = { name: dbPlayer.pants }; }
    if (!pn && wp && wp.pants) {
      try {
        pn = typeof wp.pants === 'string' ? JSON.parse(wp.pants) : wp.pants;
      } catch {
        pn = { name: wp.pants };
      }
    }
    if (Array.isArray(pn)) pn = pn.length > 0 ? pn[0] : null;
    if (pn && !pn.name) pn = null;

    try { nk = dbPlayer.necklace ? (typeof dbPlayer.necklace === 'string' ? JSON.parse(dbPlayer.necklace) : dbPlayer.necklace) : null; } catch { nk = { name: dbPlayer.necklace }; }
    try { rg = dbPlayer.ring ? (typeof dbPlayer.ring === 'string' ? JSON.parse(dbPlayer.ring) : dbPlayer.ring) : null; } catch { rg = { name: dbPlayer.ring }; }
    try { pt = dbPlayer.pet ? (typeof dbPlayer.pet === 'string' ? JSON.parse(dbPlayer.pet) : dbPlayer.pet) : null; } catch { pt = { name: dbPlayer.pet }; }
    try { sh = dbPlayer.shoes ? (typeof dbPlayer.shoes === 'string' ? JSON.parse(dbPlayer.shoes) : dbPlayer.shoes) : null; } catch { sh = { name: dbPlayer.shoes }; }
    if (Array.isArray(sh)) sh = sh.length > 0 ? sh[0] : null;
    if (!sh && wp && wp.shoes) {
      try {
        sh = typeof wp.shoes === 'string' ? JSON.parse(wp.shoes) : wp.shoes;
      } catch {
        sh = { name: wp.shoes };
      }
      if (Array.isArray(sh)) sh = sh.length > 0 ? sh[0] : null;
    }
    if (sh && !sh.name) sh = null;

    try { ht = dbPlayer.hat ? (typeof dbPlayer.hat === 'string' ? JSON.parse(dbPlayer.hat) : dbPlayer.hat) : null; } catch { ht = { name: dbPlayer.hat }; }
    if (Array.isArray(ht)) ht = ht.length > 0 ? ht[0] : null;
    if (!ht && wp && wp.hat) {
      try {
        ht = typeof wp.hat === 'string' ? JSON.parse(wp.hat) : wp.hat;
      } catch {
        ht = { name: wp.hat };
      }
      if (Array.isArray(ht)) ht = ht.length > 0 ? ht[0] : null;
    }
    if (ht && !ht.name) ht = null;

    const normalizeEquipSubStats = (item) => {
      if (!item || typeof item !== 'object') return item;
      if (typeof item.sub_stats === 'string' && item.sub_stats.trim()) {
        try {
          const parsed = JSON.parse(item.sub_stats);
          if (Array.isArray(parsed)) item.sub_stats = parsed;
          else item.sub_stats = [item.sub_stats];
        } catch {
          item.sub_stats = [item.sub_stats];
        }
      }
      if (typeof item.star_sub_stats === 'string' && item.star_sub_stats.trim()) {
        try {
          const parsed = JSON.parse(item.star_sub_stats);
          if (Array.isArray(parsed)) item.star_sub_stats = parsed;
          else item.star_sub_stats = [item.star_sub_stats];
        } catch {
          item.star_sub_stats = [item.star_sub_stats];
        }
      }
      return item;
    };
    [wp, ar, pn, nk, rg, pt, sh, ht].forEach(normalizeEquipSubStats);

    return {
      exists: true,
      user_id: dbPlayer.user_id,
      nickname: dbPlayer.nickname || dbPlayer.user_id,
      level: dbPlayer.level || 1,
      cp: dbPlayer.cp || 0,
      bonus_attacks: dbPlayer.bonus_attacks || 0,
      avatar_url: (() => {
        let av = dbPlayer.avatar_url;
        if (av && typeof av === 'string') {
          const expMatch = av.match(/[?&]x-expires=(\d+)/);
          if (expMatch && expMatch[1]) {
            const expTime = parseInt(expMatch[1], 10);
            if (!isNaN(expTime) && Date.now() / 1000 >= expTime) {
              av = null; // Expired TikTok avatar
            }
          }
        }
        if (!av && currentUser?.id && (currentUser.linked_game_id === dbPlayer.user_id || currentUser.name === dbPlayer.nickname) && currentUser.avatar_url) {
          av = currentUser.avatar_url;
        }
        return av;
      })(),
      weapon: wp,
      armor: ar,
      pants: pn,
      pet: pt,
      ring: rg,
      necklace: nk,
      shoes: sh,
      hat: ht,
      exp: wp?.player_exp || 0,
      bonus_coins: (wp?.player_coins !== undefined && wp?.player_coins !== null) ? Number(wp.player_coins) : (dbPlayer.bonus_coins || dbPlayer.coins || 0),
      honor_points: Number(wp?.honor_points !== undefined && wp?.honor_points !== null ? wp.honor_points : (dbPlayer.honor_points || dbPlayer.honor || 0)),
      total_dmg: wp?.total_dmg || 0,
      has_x2_rate: wp?.has_x2_rate || false,
      monthly_card_active: Boolean(wp?.monthly_card_active),
      monthly_card_expires_at: Number(wp?.monthly_card_expires_at || 0),
      monthly_card_expires_at_vn: wp?.monthly_card_expires_at_vn || '',
      monthly_card_days_left: Number(wp?.monthly_card_days_left || 0),
      platform: wp?.platform || 'tiktok',
      linked_discord: Boolean(wp?.linked_discord !== undefined ? wp.linked_discord : dbPlayer.linked_discord),
      linked_tiktok: Boolean(wp?.linked_tiktok !== undefined ? wp.linked_tiktok : dbPlayer.linked_tiktok),
      pvp_points: Number(wp?.pvp_points !== undefined ? wp.pvp_points : (dbPlayer.pvp_points || 500)),
      pvp_wins: Number(wp?.pvp_wins !== undefined ? wp.pvp_wins : (dbPlayer.pvp_wins || 0)),
      pvp_losses: Number(wp?.pvp_losses !== undefined ? wp.pvp_losses : (dbPlayer.pvp_losses || 0)),
      pvp_streak: Number(wp?.pvp_streak !== undefined ? wp.pvp_streak : (dbPlayer.pvp_streak || 0)),
      inventory: (() => {
        const raw = wp?.inventory || dbPlayer?.inventory;
        if (Array.isArray(raw)) return raw;
        if (typeof raw === 'string') {
          try {
            const pJson = JSON.parse(raw);
            if (Array.isArray(pJson)) return pJson;
          } catch { /* ignore */ }
        }
        return [];
      })()
    };
  };

  // --- HÀM TRA CỨU NGƯỜI CHƠI GAME BOSS MỘNG THIÊN HUYỄN ---
  const handleCheckBossPlayer = async (targetIdInput, isSilent = true) => {
    const rawId = (targetIdInput !== undefined ? targetIdInput : bossTargetId).trim();
    if (!rawId) {
      if (!isSilent) showToast("Vui lòng nhập ID TikTok, Discord ID hoặc Tên In-game!", "error");
      return;
    }
    setIsCheckingBossPlayer(true);
    try {
      const cleanId = rawId.replace(/^@/, '').trim().toLowerCase();
      let foundPlayer = null;
      setBossPlayerNotFound(false);

      // 1. Tra cứu trực tiếp từ Supabase Cloud (24/7, hoạt động mọi lúc kể cả khi tắt máy tính/tắt game)
      try {
        // Ưu tiên tra cứu TUYỆT ĐỐI theo user_id trước để tránh trùng nickname giữa các người chơi
        const { data: dbPlayerById } = await supabase
          .from('game_players')
          .select('*')
          .eq('user_id', cleanId)
          .maybeSingle();

        if (dbPlayerById) {
          foundPlayer = parseGamePlayerRecord(dbPlayerById);
        } else {
          // Chỉ tra cứu theo nickname nếu không tìm thấy user_id
          const { data: dbPlayersByNick } = await supabase
            .from('game_players')
            .select('*')
            .ilike('nickname', cleanId)
            .order('cp', { ascending: false })
            .limit(1);

          if (dbPlayersByNick && dbPlayersByNick.length > 0) {
            foundPlayer = parseGamePlayerRecord(dbPlayersByNick[0]);
          }
        }
      } catch (err) {
        console.log("Supabase player lookup:", err);
      }

      // 2. Tra cứu hoàn tất qua Supabase Cloud
      if (foundPlayer) {
        setBossPlayerSummary(foundPlayer);
        setBossTargetId(foundPlayer.user_id);
        setBossPlayerNotFound(false);
        setBossNotFoundQuery('');
        if (currentUser?.id && currentUser.linked_game_id === foundPlayer.user_id) {
          localStorage.setItem(`shop_linked_game_id_${currentUser.id}`, foundPlayer.user_id);
        }
        if (!isSilent) {
          showToast(`Đã nhận diện: ${foundPlayer.nickname} (Cấp ${foundPlayer.level} - ${new Intl.NumberFormat('vi-VN').format(foundPlayer.cp)} CP)!`);
        }
      } else {
        // KHÔNG TÌM THẤY: Báo rõ không có dữ liệu
        setBossPlayerSummary(null);
        setBossPlayerNotFound(true);
        setBossNotFoundQuery(rawId);
        if (!isSilent) {
          showToast(`Không tìm thấy dữ liệu người chơi "${rawId}"! Vui lòng kiểm tra lại ID.`, "error");
        }
      }
    } finally {
      setIsCheckingBossPlayer(false);
    }
  };

  // Dọn dẹp cache cũ không an toàn từ các phiên trước
  useEffect(() => {
    try {
      localStorage.removeItem('shop_linked_game_player');
      localStorage.removeItem('shop_boss_target_id');
    } catch { /* ignore */ }
  }, []);

  // Tự động đồng bộ và duy trì thông tin nhân vật game của tài khoản đã liên kết (có cooldown tránh re-fetch khi chuyển tab)
  useEffect(() => {
    if (!currentUser?.id) {
      lastLinkedSyncRef.current = { uid: null, ts: 0 };
      setBossPlayerSummary(null);
      setBossTargetId('');
      return;
    }
    const nowMs = Date.now();
    const uidChanged = lastLinkedSyncRef.current.uid !== currentUser.id;
    const isGameView = currentView === 'bossgame' || currentView === 'vongquay' || currentView === 'wizard';
    if (!uidChanged && (!isGameView || (nowMs - lastLinkedSyncRef.current.ts) < 120000)) {
      return;
    }
    lastLinkedSyncRef.current = { uid: currentUser.id, ts: nowMs };

    let isSubscribed = true;
    (async () => {
      try {
        // Luôn xác thực trực tiếp với Supabase Cloud để lấy đúng nhân vật liên kết, loại bỏ cache cũ sai lệch
        const { data: pastOrders } = await supabase
          .from('game_orders')
          .select('result, user_id, web_user, rewards')
          .eq('package_id', 'account_link_otp')
          .eq('status', 'completed')
          .or(`web_user.eq."${currentUser.id}",rewards->>web_user_id.eq."${currentUser.id}"`)
          .order('completed_at', { ascending: false })
          .limit(20);

        if (isSubscribed && pastOrders && pastOrders.length > 0) {
          let hasDc = false;
          let hasTt = false;
          let latestUid = null;
          pastOrders.forEach(ord => {
            const res = ord.result || {};
            const uid = res.game_user_id || ord.user_id;
            if (!latestUid && uid) latestUid = uid;
            const isDc = res.platform === 'discord' || (uid && String(uid).toLowerCase().startsWith('discord_'));
            const isTt = res.platform === 'tiktok' || (uid && !String(uid).toLowerCase().startsWith('discord_'));
            if (isDc) hasDc = true;
            if (isTt) hasTt = true;
          });
          setUserLinkedPlatforms({ discord: hasDc, tiktok: hasTt });

          if (latestUid) {
            localStorage.setItem(`shop_linked_game_id_${currentUser.id}`, latestUid);
            setCurrentUser(prev => prev && prev.linked_game_id !== latestUid ? ({ ...prev, linked_game_id: latestUid }) : prev);
            setBossTargetId(latestUid);
            handleCheckBossPlayer(latestUid);
            return;
          }
        }
      } catch (err) {
        console.log("Lỗi đồng bộ liên kết game:", err);
      }
      if (isSubscribed) {
        localStorage.removeItem(`shop_linked_game_id_${currentUser.id}`);
        setCurrentUser(prev => prev && prev.linked_game_id ? ({ ...prev, linked_game_id: null }) : prev);
        setBossPlayerSummary(null);
        setBossTargetId('');
      }
    })();
    return () => { isSubscribed = false; };
  }, [currentUser?.id, currentView]);


  // Tự động làm mới túi đồ mỗi khi mở Modal Túi Đồ
  useEffect(() => {
    if (showBagModal && bossTargetId) {
      handleCheckBossPlayer(bossTargetId);
    }
  }, [showBagModal]);

  // --- TỰ ĐỘNG ĐỒNG BỘ REALTIME DỮ LIỆU GAME (GAME_PLAYERS) TỪ SUPABASE (CHỈ MỞ Ở TRANG BOSS GAME & LỌC ĐÚNG ROW) ---
  useEffect(() => {
    if (currentView !== 'bossgame') return undefined;

    const watchedUid = (bossTargetId || currentUser?.linked_game_id || '').trim().toLowerCase().replace(/^@/, '');
    if (!watchedUid && !showAuctionModal) return undefined;

    const handleGamePlayerRealtime = (payload) => {
      const newRec = payload.new;
      if (!newRec) return;

      // 1. Cập nhật Sàn Đấu Giá Chợ Trời nếu có thay đổi vật phẩm từ game hoặc web
      if (newRec.user_id === '__auction_market__') {
        try {
          const parsed = typeof newRec.weapon === 'string' ? JSON.parse(newRec.weapon) : newRec.weapon;
          if (parsed && Array.isArray(parsed.active_listings)) {
            setAuctionMarketData(parsed);
            return;
          }
        } catch { /* ignore */ }
        if (typeof fetchAuctionMarketData === 'function') {
          fetchAuctionMarketData();
        }
        return;
      }

      // 2. Nhận diện nhân vật đang hiển thị trên giao diện hoặc nhân vật đã liên kết (Chỉ khớp chính xác ID, không khớp theo tên)
      const target = (bossTargetId || '').trim().toLowerCase().replace(/^@/, '');
      const linked = (currentUser?.linked_game_id || '').trim().toLowerCase().replace(/^@/, '');
      const rowUid = (newRec.user_id || '').trim().toLowerCase().replace(/^@/, '');

      const isCurrentTarget = target && rowUid === target;
      const isLinkedTarget = linked && rowUid === linked;

      if (isCurrentTarget || isLinkedTarget) {
        const parsed = parseGamePlayerRecord(newRec);
        if (parsed) {
          setBossPlayerSummary(parsed);
          setBossPlayerNotFound(false);
        }
      }
    };

    const gamePlayersChannel = supabase.channel(
      `realtime-game-players-${watchedUid || 'none'}-${showAuctionModal ? 'mkt' : 'nomkt'}`
    );

    if (watchedUid) {
      gamePlayersChannel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'game_players', filter: `user_id=eq.${watchedUid}` },
        handleGamePlayerRealtime
      );
    }

    if (showAuctionModal) {
      gamePlayersChannel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'game_players', filter: 'user_id=eq.__auction_market__' },
        handleGamePlayerRealtime
      );
    }

    gamePlayersChannel.subscribe();

    return () => {
      supabase.removeChannel(gamePlayersChannel);
    };
  }, [currentView, bossTargetId, currentUser?.linked_game_id, showAuctionModal]);

  // --- HÀM TẠO MÃ OTP LIÊN KẾT TÀI KHOẢN (REALTIME + POLLING + TAB FOCUS) ---
  const handleGenerateLinkOtp = async (targetPlatform = 'all') => {
    if (!currentUser) return requireAuth('login');
    setIsGeneratingOtp(true);
    setLinkOtpTarget(targetPlatform);
    try {
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      const orderId = `OTP_${Date.now()}_${code}`;
      const expiresAt = Date.now() + 2 * 60 * 1000;

      const { error } = await supabase.from('game_orders').insert([{
        id: orderId,
        user_id: code,
        nickname: currentUser.name || 'Khách Web',
        web_user: currentUser.id,
        package_id: 'account_link_otp',
        package_name: targetPlatform === 'discord' ? 'Liên kết tài khoản Discord qua OTP' : 'Liên kết tài khoản game qua OTP',
        price: 0,
        rewards: {
          otp_code: code,
          web_user_id: currentUser.id,
          web_user_name: currentUser.name,
          target_platform: targetPlatform,
          expires_at: expiresAt
        },
        status: 'pending'
      }]);

      if (error) throw error;

      setLinkOtpCode(code);
      setLinkOtpExpiresAt(expiresAt);
      setLinkOtpCountdown(120);
      setIsWaitingOtp(true);
      setShowLinkOtpModal(true);
      showToast("Đã tạo mã OTP (hiệu lực 2 phút)! Hãy bình luận trên Live TikTok hoặc chat Discord để liên kết.", "success");

      // Xử lý khi hoàn tất liên kết (Đóng modal ngay lập tức, cập nhật giao diện không có độ trễ)
      let isCompletedHandled = false;
      let pollInterval = null;
      let realtimeChannel = null;

      const onOtpSuccess = (completedOrder) => {
        if (isCompletedHandled) return;
        isCompletedHandled = true;

        if (pollInterval) clearInterval(pollInterval);
        if (realtimeChannel) supabase.removeChannel(realtimeChannel);
        window.removeEventListener('focus', handleTabFocus);

        setIsWaitingOtp(false);
        setShowLinkOtpModal(false);

        const res = completedOrder.result || {};
        const linkedUid = res.game_user_id || completedOrder.user_id;
        const isDc = res.platform === 'discord' || String(linkedUid).toLowerCase().startsWith('discord_');
        const isTt = res.platform === 'tiktok' || !String(linkedUid).toLowerCase().startsWith('discord_');

        setUserLinkedPlatforms(prev => ({
          ...prev,
          discord: prev.discord || isDc,
          tiktok: prev.tiktok || isTt
        }));

        if (currentUser?.id) {
          localStorage.setItem(`shop_linked_game_id_${currentUser.id}`, linkedUid);
        }
        setCurrentUser(prev => prev ? ({ ...prev, linked_game_id: linkedUid }) : prev);
        setBossTargetId(linkedUid);

        // Hiển thị ngay profile nhân vật tạm thời để UI cập nhật tức thì 100% không bị treo
        setBossPlayerSummary(prev => ({
          ...(prev || {}),
          exists: true,
          user_id: linkedUid,
          nickname: res.game_nickname || linkedUid,
          level: res.level || prev?.level || 1,
          cp: res.cp || prev?.cp || 0,
          bonus_attacks: prev?.bonus_attacks || 0,
          royal_chests: prev?.royal_chests || 0,
          boss_chests: prev?.boss_chests || 0,
          avatar_url: res.avatar_url || prev?.avatar_url || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(linkedUid)}`,
          weapon: prev?.weapon || null,
          armor: prev?.armor || null,
          pants: prev?.pants || null,
          pet: prev?.pet || null,
          ring: prev?.ring || null,
          necklace: prev?.necklace || null,
          shoes: prev?.shoes || null,
          exp: prev?.exp || 0,
          bonus_coins: prev?.bonus_coins || 0,
          total_dmg: prev?.total_dmg || 0,
          has_x2_rate: prev?.has_x2_rate || false,
          monthly_card_active: prev?.monthly_card_active || false,
          monthly_card_expires_at: prev?.monthly_card_expires_at || 0,
          monthly_card_expires_at_vn: prev?.monthly_card_expires_at_vn || '',
          monthly_card_days_left: prev?.monthly_card_days_left || 0,
          platform: res.platform || (isDc ? 'discord' : 'tiktok'),
          linked_discord: (prev?.linked_discord || isDc),
          linked_tiktok: (prev?.linked_tiktok || isTt),
          inventory: prev?.inventory || []
        }));

        showToast(`🎉 Liên kết thành công với nhân vật ${res.game_nickname || linkedUid}!`, "success");

        // Đồng thời tải đầy đủ trang bị & chỉ số từ game_players ở background
        handleCheckBossPlayer(linkedUid);
      };

      // 1. Kiểm tra ngay khi người dùng chuyển tab quay lại trình duyệt từ Discord/TikTok
      const handleTabFocus = async () => {
        if (isCompletedHandled) return;
        try {
          const { data: orderNow } = await supabase
            .from('game_orders')
            .select('*')
            .eq('id', orderId)
            .maybeSingle();
          if (orderNow && orderNow.status === 'completed') {
            onOtpSuccess(orderNow);
          }
        } catch { /* ignore */ }
      };
      window.addEventListener('focus', handleTabFocus);

      // 2. Kênh Realtime Supabase: Bắt sự kiện UPDATE tức thì (50ms)
      try {
        realtimeChannel = supabase
          .channel(`otp_order_${orderId}`)
          .on(
            'postgres_changes',
            { event: 'UPDATE', schema: 'public', table: 'game_orders', filter: `id=eq.${orderId}` },
            (payload) => {
              if (payload.new && payload.new.status === 'completed') {
                onOtpSuccess(payload.new);
              }
            }
          )
          .subscribe();
      } catch (e) {
        console.log("Realtime subscription error:", e);
      }

      // 3. Polling dự phòng mỗi 1.5s (chạy trong 5 phút đề phòng chuyển app)
      pollInterval = setInterval(async () => {
        if (isCompletedHandled) return;
        try {
          const { data: checkOrder } = await supabase
            .from('game_orders')
            .select('*')
            .eq('id', orderId)
            .maybeSingle();

          if (checkOrder && checkOrder.status === 'completed') {
            onOtpSuccess(checkOrder);
          }
        } catch (e) {
          console.error("Lỗi poll OTP:", e);
        }
      }, 1500);

      setTimeout(() => {
        if (pollInterval) clearInterval(pollInterval);
        if (realtimeChannel) supabase.removeChannel(realtimeChannel);
        window.removeEventListener('focus', handleTabFocus);
      }, 5 * 60 * 1000);

    } catch (err) {
      console.error("Lỗi tạo mã OTP:", err);
      showToast("Không thể tạo mã OTP lúc này, vui lòng thử lại sau!", "error");
    } finally {
      setIsGeneratingOtp(false);
    }
  };
  // --- HÀM LẤY DỮ LIỆU SÀN ĐẤU GIÁ (AUCTION MARKET) ---
  const fetchAuctionMarketData = async () => {
    try {
      // 1. Đọc từ game_players (__auction_market__) - luôn được backend đồng bộ trực tiếp 24/7
      const { data: playerMarket } = await supabase
        .from('game_players')
        .select('weapon')
        .eq('user_id', '__auction_market__')
        .maybeSingle();

      if (playerMarket && playerMarket.weapon) {
        try {
          const parsed = typeof playerMarket.weapon === 'string' ? JSON.parse(playerMarket.weapon) : playerMarket.weapon;
          if (parsed && Array.isArray(parsed.active_listings)) {
            setAuctionMarketData(parsed);
            return;
          }
        } catch { /* ignore */ }
      }

      // 2. Dự phòng đọc từ site_config
      const { data } = await supabase
        .from('site_config')
        .select('*')
        .eq('id', 'game_auction_market')
        .maybeSingle();
      if (data && data.value) {
        setAuctionMarketData(data.value);
      }
    } catch (err) {
      console.error("Lỗi lấy dữ liệu sàn đấu giá:", err);
    }
  };
  // --- HÀM THANH TOÁN MUA GÓI NẠP GAME BOSS MỘNG THIÊN HUYỄN ---
  const executeBuyBossPackage = async (pkg) => {
    if (!currentUser) return requireAuth('login');
    if (!bossPlayerSummary) {
      showToast("Vui lòng liên kết tài khoản game qua mã OTP trước khi nạp!", "error");
      setShowLinkOtpModal(true);
      return;
    }
    if ((currentUser.balance || 0) < pkg.price) {
      showToast(`Số dư ví không đủ! Cần thêm ${new Intl.NumberFormat('vi-VN').format(pkg.price - (currentUser.balance || 0))}đ. Vui lòng nạp tiền vào ví.`, "error");
      return;
    }
    if (isBuyingBossPackage) return;
    setIsBuyingBossPackage(true);

    const orderId = `BG_${Date.now()}_${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
    const dateStr = new Date().toLocaleDateString('vi-VN') + ' ' + new Date().toLocaleTimeString('vi-VN');
    const targetUid = (bossPlayerSummary.user_id || bossTargetId).trim().replace(/^@/, '');

    try {
      // Trừ tiền + ghi giao dịch + tạo đơn trong 1 transaction an toàn phía Supabase (giá & phần thưởng do server tự tra)
      const { data: rpcRes, error: rpcErr } = await supabase.rpc('rpc_buy_boss_package', {
        p_package_id: pkg.id,
        p_target_uid: targetUid,
        p_nickname: bossPlayerSummary?.nickname || bossTargetId.trim()
      });
      if (rpcErr) throw rpcErr;
      if (!rpcRes?.success) throw new Error(rpcRes?.message || 'Thanh toán thất bại!');

      const finalOrderId = rpcRes.order_id || orderId;
      const txPayload = {
        id: finalOrderId,
        user: currentUser.name,
        action: `Nạp ${pkg.name} [${bossTargetId.trim()}]`,
        amount: pkg.price,
        date: dateStr,
        status: 'Đã hoàn tất',
        type: 'boss_game_topup',
        isSpinCost: false,
        accDetails: { order_id: finalOrderId, user_id: targetUid, package_id: pkg.id, package_name: pkg.name, price: pkg.price }
      };

      // Cập nhật state client
      const updatedUser = { ...currentUser, balance: Number(rpcRes.new_balance) };
      setCurrentUser(updatedUser);
      localStorage.setItem('shop_cached_user', JSON.stringify(updatedUser));
      setUsersDb(usersDb.map(u => u.id === currentUser.id ? updatedUser : u));
      setTransactionsDb([txPayload, ...transactionsDb]);

      setSelectedBossPackage(null);
      setBossSuccessModal({
        pkg,
        targetId: bossTargetId.trim(),
        orderId: finalOrderId
      });
      showToast(`Nạp ${pkg.name} thành công! Vật phẩm đang được chuyển tự động vào game.`);
      sendAdminAlert('NẠP GAME BOSS MỘNG THIÊN HUYỄN', `Khách ${currentUser.name} vừa nạp ${pkg.name} (${new Intl.NumberFormat('vi-VN').format(pkg.price)}đ) cho ID: ${bossTargetId.trim()}`);

    } catch (err) {
      showToast("Lỗi khi thanh toán: " + (err.message || err), "error");
    } finally {
      setIsBuyingBossPackage(false);
    }
  };

  // --- CÁC HÀM XỬ LÝ GAME MỘNG THIÊN CỬU H5 (TẢI GAME CỐ ĐỊNH + NẠP XU VÍ GAME) ---
  const handleSaveMtcGameConfig = async (newCfg, toastMsg = 'Đã lưu cấu hình Mộng Thiên Cửu H5!') => {
    setMtcGameConfig(newCfg);
    try { localStorage.setItem('shop_mtc_game_config', JSON.stringify(newCfg)); } catch { /* ignore */ }
    try {
      await supabase.from('site_config').upsert({ id: 'mtc_game_config', value: newCfg });
    } catch (e) {
      console.warn('Lỗi lưu mtc_game_config:', e);
    }
    if (toastMsg) showToast(toastMsg, 'success');
  };

  const handleRefreshMtcTunnel = async (silent = false) => {
    try {
      const { data: regData } = await supabase.from('site_config').select('value').eq('id', 'mtc_server_registry').maybeSingle();
      if (regData?.value?.server_url) {
        setMtcServerRegistry(regData.value);
        if (!silent) showToast('Đã đồng bộ link máy chủ online mới nhất!', 'success');
        return regData.value;
      }
      const resp = await fetch('https://ntfy.sh/mtc_s0_beta_registry_f8a9d2c4e1b7/raw?poll=1&since=all', { cache: 'no-store' });
      if (resp.ok) {
        const txt = await resp.text();
        const lines = txt.split('\n').map(l => l.trim()).filter(Boolean);
        if (lines.length > 0) {
          const last = JSON.parse(lines[lines.length - 1]);
          if (last?.online_url) {
            const synced = { server_url: last.online_url, base_url: last.base_url, version: `${last.version_name || '2.5.6'}-${last.server || 's0-beta'}`, updated_at: last.ts };
            setMtcServerRegistry(synced);
            if (!silent) showToast('Đã cập nhật link Web H5 mới nhất từ Cloud Registry!', 'success');
            return synced;
          }
        }
      }
    } catch {
      if (!silent) showToast('Không thể làm mới link server lúc này!', 'warning');
    }
    return null;
  };

  const renderDashboardScreen = () => {
    // Chỉ lấy những tài khoản chưa bị đánh dấu Đã Bán
    const availableAccounts = accountsDb.filter(acc => !acc.is_sold && (acc.stock === undefined || acc.stock > 0));

    const uniqueGamesMap = new Map();
    uniqueGamesMap.set('Mộng Thiên Huyễn', '/mongthienhuyen.jpg');
    uniqueGamesMap.set('Zingspeed Mobile', '/game-icons/zingspeed-mobile.jpg');
    availableAccounts.forEach(acc => {
      const info = getGameInfo(acc.game);
      if (!uniqueGamesMap.has(info.name)) uniqueGamesMap.set(info.name, info.avatar);
    });
    boostingDb.forEach(b => {
      const info = getGameInfo(b.game);
      if (info.isFeatured && info.name && !uniqueGamesMap.has(info.name)) {
        uniqueGamesMap.set(info.name, info.avatar);
      }
    });
    const gameTabs = ['Tất cả', ...uniqueGamesMap.keys()];
    const baseAccounts = activeTab === 'Tất cả' ? availableAccounts : availableAccounts.filter(acc => getGameInfo(acc.game).name === activeTab);
    const baseBoosting = boostingDb.filter(b => getGameInfo(b.game).isFeatured && (activeTab === 'Tất cả' || getGameInfo(b.game).name === activeTab));

    const searchNormalized = dashboardSearch.trim().toLowerCase();
    const zingTopupSearchText = 'nạp zingspeed mobile giá rẻ chiết khấu 5% nap zing chờ';
    const showZingTopupCard =
      (activeTab === 'Tất cả' || activeTab.toLowerCase() === 'zingspeed mobile') &&
      (!searchNormalized || searchNormalized.split(/\s+/).every((tok) => zingTopupSearchText.includes(tok)));
    const getSortPrice = (item) => {
      if (item.code) return Number(item.price || 0);
      if (Number(item.price) > 0) return Number(item.price);
      const optPrices = (item.rankOptions || []).map(o => Number(o?.price || o?.comboPrice || 0)).filter(p => p > 0);
      return optPrices.length > 0 ? Math.min(...optPrices) : 0;
    };
    const mixedItems = [...baseAccounts, ...baseBoosting]
      .filter((item) => {
        if (!searchNormalized) return true;
        const gName = getGameInfo(item.game).name.toLowerCase();
        const title = (item.title || '').toLowerCase();
        const code = (item.code || '').toLowerCase();
        const desc = (item.description || item.desc || '').toLowerCase();
        return gName.includes(searchNormalized) || title.includes(searchNormalized) || code.includes(searchNormalized) || desc.includes(searchNormalized);
      })
      .sort((a, b) => {
        const aIsAccount = Boolean(a.code);
        const bIsAccount = Boolean(b.code);
        if (aIsAccount !== bIsAccount) return aIsAccount ? -1 : 1;
        if (dashboardSort === 'price_asc') {
          return getSortPrice(a) - getSortPrice(b);
        }
        if (dashboardSort === 'price_desc') {
          return getSortPrice(b) - getSortPrice(a);
        }
        if (dashboardSort === 'rentable') {
          const aRent = (a.rentPricePerHour || 0) > 0 ? 1 : 0;
          const bRent = (b.rentPricePerHour || 0) > 0 ? 1 : 0;
          if (bRent !== aRent) return bRent - aRent;
        }
        const aFeatured = getGameInfo(a.game).isFeatured;
        const bFeatured = getGameInfo(b.game).isFeatured;
        return (bFeatured === true) - (aFeatured === true);
      });

    const scrollToCatalog = () => {
      document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
    };

    // Public Visibility Guard: CHỈ chứa slide đang công khai
    const heroSlides = [
      {
        img: '/hero_vip_accounts.jpg',
        railTitle: 'Kho Tài Khoản VIP',
        railSub: 'Mua đứt & Thuê giờ',
        title: 'Kho Tài Khoản Game VIP — Mua Đứt & Thuê Theo Giờ',
        desc: 'Nhận nick tự động sau 1 giây, bảo hành 1 đổi 1, hỗ trợ thuê theo giờ/combo và cày thuê thủ công.',
        cta1Label: 'Xem Kho Nick',
        cta1Class: 'btn-royal-primary',
        onCta1: scrollToCatalog,
        cta2Label: 'Nạp Tiền Ngay',
        onCta2: () => requireAuth('naptien')
      },
      {
        img: '/hero_mongthienhuyen.jpg',
        railTitle: 'Mộng Thiên Huyễn',
        railSub: 'Boss Hub & Chợ Xu',
        title: 'Mộng Thiên Huyễn — Nạp Tự Động 1 Giây & Chợ Xu',
        desc: 'Nạp Xu Game, Rương Hoàng Kim, giao dịch trang bị hiếm trên Sàn Đấu Giá & Xưởng Rèn Long Tộc.',
        cta1Label: 'Mở Boss Hub',
        cta1Class: 'btn-royal-primary',
        onCta1: () => requireAuth('bossgame'),
        cta2Label: 'Sàn Đấu Giá Chợ Xu',
        onCta2: () => {
          if (!requireAuth('bossgame')) return;
          fetchAuctionMarketData();
          setShowAuctionModal(true);
        }
      },
      {
        img: '/hero_boosting_discord.jpg',
        railTitle: 'Cày Thuê & Discord',
        railSub: 'Hỗ trợ 24/7',
        title: 'Cày Thuê Thủ Công & Cộng Đồng Discord 24/7',
        desc: 'Cày thuê rank, nhiệm vụ sự kiện an toàn, bảo mật và giao lưu săn Boss cùng cộng đồng Discord.',
        cta1Label: 'Xem Bảng Giá Cày Thuê',
        cta1Class: 'btn-royal-primary',
        onCta1: () => setCurrentView('caythue'),
        cta2Label: 'Tham Gia Discord',
        cta2Href: DISCORD_INVITE_URL
      }
    ];

    if (hasActiveWheelRewards && isWheelEventPublicOpen) {
      heroSlides.push({
        img: '/shoes_huyen_thoai.jpg',
        fitContain: true,
        railTitle: 'Vòng Quay May Mắn',
        railSub: 'Săn Giày Huyền Thoại',
        title: 'Vòng Quay May Mắn — Săn Giày Huyền Thoại',
        desc: 'Săn Giày Huyền Thoại Thần Tốc và phần thưởng giá trị hấp dẫn mỗi ngày.',
        showCountdown: true,
        cta1Label: 'Quay Ngay',
        cta1Class: 'btn-amber-gold',
        onCta1: () => setCurrentView('vongquay'),
        cta2Label: 'Xem Kho Nick',
        onCta2: scrollToCatalog
      });
    }

    if (isWizardEventOpen) {
      heroSlides.push({
        img: '/wizard_card_back.jpg',
        fitContain: true,
        railTitle: 'Lật Thẻ Phù Thủy',
        railSub: 'Săn Nón Huyền Thoại',
        title: 'Lật Thẻ Bài Phù Thủy — Săn Nón Huyền Thoại',
        desc: 'Thử vận may lật thẻ bài bí ẩn săn Nón Huyền Thoại và nhiều phần quà hấp dẫn.',
        cta1Label: 'Mở Bàn Bài',
        cta1Class: 'btn-amber-gold',
        onCta1: () => setCurrentView('wizard'),
        cta2Label: 'Xem Kho Nick',
        onCta2: scrollToCatalog
      });
    }

    if (isMtcGameOpen) {
      heroSlides.push({
        img: '/mtc-showcase/hero_duel.jpg',
        fitContain: true,
        railTitle: 'Mộng Thiên Cửu',
        railSub: 'Web & Android',
        title: 'Mộng Thiên Cửu — Chơi Ngay Web & Android',
        desc: 'Đăng nhập một chạm, đồng bộ ví Shop Tiến Gaming và nhận quà tân thủ ngay hôm nay.',
        cta1Label: 'Khám phá & Tải game',
        cta1Class: 'btn-royal-primary',
        onCta1: () => setCurrentView('mongthiencuu'),
        cta2Label: 'Xem Kho Nick',
        onCta2: scrollToCatalog
      });
    }

    const safeHeroIdx = heroSlides.length > 0 ? heroSlideIdx % heroSlides.length : 0;
    const activeHeroSlide = heroSlides[safeHeroIdx] || heroSlides[0];

    return (
      <div className="min-h-screen bg-[#F6F7F9] text-[#0D1117] font-sans pb-20 md:pb-0">
        {renderNavbar()}

        {/* CHAPTER 1: SẢNH GIAO DỊCH HOÀNG GIA — CINEMA OBSIDIAN HERO STAGE */}
        <section className="w-full bg-[#0B0D11] text-[#F8FAFC] border-b border-white/[0.09]">
          <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-7 lg:py-9">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-center">
              {/* CỘT TRÁI: EDITORIAL STAGE COPY & BALANCED CTAS */}
              <div className="lg:col-span-6 flex flex-col items-start">
                <div className="flex flex-wrap items-center gap-2.5 mb-3.5">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#131720] border border-white/[0.09] text-xs font-medium text-[#CBD5E1]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] shrink-0" aria-hidden="true"></span>
                    <span className="tabular-nums">8h00 – 23h00 · Giao tự động 1 giây</span>
                  </div>
                  {activeHeroSlide.showCountdown && hasActiveWheelRewards && isWheelEventPublicOpen && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F5A623]/15 border border-[#F5A623]/40 text-[#F5A623] tabular-nums text-xs font-semibold">
                      <Clock size={12} aria-hidden="true" />
                      {wheelCountdown.days}N {wheelCountdown.hours}:{wheelCountdown.minutes}:{wheelCountdown.seconds}
                    </span>
                  )}
                </div>

                <h1 className="text-2xl sm:text-3xl lg:text-[38px] font-bold leading-[1.16] tracking-[-0.01em] text-white text-balance mb-3">
                  {activeHeroSlide.title}
                </h1>
                <p className="text-sm sm:text-[15px] text-[#CBD5E1] leading-relaxed mb-6 max-w-xl">
                  {activeHeroSlide.desc}
                </p>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={activeHeroSlide.onCta1}
                    className={`${activeHeroSlide.cta1Class} rounded-full text-sm px-6 py-2.5 min-h-[44px]`}
                  >
                    <span>{activeHeroSlide.cta1Label}</span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                  {activeHeroSlide.cta2Href ? (
                    <a
                      href={activeHeroSlide.cta2Href}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-cinema-secondary rounded-full text-sm px-5 py-2.5 min-h-[44px]"
                    >
                      {activeHeroSlide.cta2Label}
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={activeHeroSlide.onCta2}
                      className="btn-cinema-secondary rounded-full text-sm px-5 py-2.5 min-h-[44px]"
                    >
                      {activeHeroSlide.cta2Label}
                    </button>
                  )}
                </div>
              </div>

              {/* CỘT PHẢI: KHUNG ẢNH STUDIO SẮC NÉT */}
              <div className="lg:col-span-6">
                <div className={`aspect-[16/10] w-full rounded-2xl overflow-hidden shadow-[0_24px_56px_-12px_rgba(0,0,0,0.7)] img-outline-dark relative ${activeHeroSlide.fitContain ? 'bg-[#0B0D11]' : 'bg-[#131720]'}`}>
                  {activeHeroSlide.fitContain && (
                    <>
                      <img
                        key={`${activeHeroSlide.img}-backdrop`}
                        src={activeHeroSlide.img}
                        alt=""
                        aria-hidden="true"
                        className="absolute inset-0 w-full h-full object-cover scale-105 blur-md opacity-30 pointer-events-none select-none"
                      />
                      <div className="absolute inset-0 bg-[#0B0D11]/55 pointer-events-none" aria-hidden="true" />
                    </>
                  )}
                  <img
                    key={activeHeroSlide.img}
                    src={activeHeroSlide.img}
                    alt={activeHeroSlide.title}
                    className={activeHeroSlide.fitContain ? 'relative z-[1] w-full h-full object-contain p-2' : 'w-full h-full object-cover object-center'}
                  />
                </div>
              </div>
            </div>

            {/* THANH CHUYỂN SLIDE NGANG PHÍA DƯỚI HERO */}
            <div className="mt-6 pt-4 border-t border-white/[0.09]">
              <div className="hidden lg:flex items-stretch gap-2">
                {heroSlides.map((slide, idx) => {
                  const isActive = safeHeroIdx === idx;
                  return (
                    <button
                      type="button"
                      key={slide.railTitle}
                      onClick={() => setHeroSlideIdx(idx)}
                      className={`relative overflow-hidden flex-1 min-w-0 px-3.5 py-2.5 rounded-xl text-left transition-colors duration-150 ${isActive
                        ? 'bg-[#1B202C] text-white border border-white/[0.09]'
                        : 'bg-transparent text-[#94A3B8] hover:bg-[#131720] hover:text-white border border-transparent'
                        }`}
                    >
                      <p className={`text-[11px] font-medium truncate ${isActive ? 'text-[#38BDF8]' : 'text-[#94A3B8]'}`}>
                        {slide.railSub}
                      </p>
                      <p className="text-[13px] font-semibold truncate mt-0.5">
                        {slide.railTitle}
                      </p>
                      {isActive && (
                        <span key={safeHeroIdx} className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#0A58CA] animate-hero-progress" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* MOBILE: DẢI CHẤM TRÒN CĂN GIỮA */}
              <div className="flex lg:hidden items-center justify-center gap-1">
                {heroSlides.map((slide, idx) => {
                  const isActive = safeHeroIdx === idx;
                  return (
                    <button
                      type="button"
                      key={slide.railTitle}
                      onClick={() => setHeroSlideIdx(idx)}
                      aria-label={`Chuyển tới ${slide.railTitle}`}
                      className="min-h-[40px] min-w-[28px] px-1 flex items-center justify-center"
                    >
                      <span
                        className={`block h-2 rounded-full transition-[width,background-color] duration-200 ${isActive ? 'w-7 bg-[#0A58CA]' : 'w-2 bg-white/25 hover:bg-white/45'
                          }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* CHAPTER 2: ALABASTER COMMERCE GALLERY CATALOG */}
        <main id="catalog-section" className="w-full bg-[#F6F7F9] text-[#0D1117]">
          {/* DẢI CỔNG DỊCH VỤ NHANH 4 Ô + BỘ LỌC */}
          <div className="w-full bg-white border-b border-[#E2E6ED]">
            <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col gap-4">
              {/* Banner Nạp Zingspeed Mobile -5% (hiển thị cả Mobile & Desktop) */}
              <button
                type="button"
                onClick={() => {
                  setCurrentView('napgame');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="w-full bg-[#FEF2F0] hover:bg-[#FEE8E4] border border-[#FECACA] hover:border-[#C83717]/60 rounded-2xl p-3.5 sm:px-5 sm:py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left transition-colors duration-150 group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl overflow-hidden img-outline-light bg-white shrink-0">
                    <img src="/game-icons/zingspeed-mobile.jpg" alt="" className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm sm:text-[15px] font-bold text-[#0D1117] group-hover:text-[#A62C12]">
                        Nạp Zingspeed Mobile — Chiết Khấu {DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT}%
                      </p>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#C83717] text-white text-[11px] font-bold tabular-nums leading-none">
                        <Zap size={11} aria-hidden="true" />
                        <span>-{DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT}%</span>
                      </span>
                    </div>
                  </div>
                </div>
                <span className="btn-ember-commerce rounded-full !min-h-[38px] px-4 text-xs sm:text-[13px] shrink-0 self-start sm:self-center inline-flex items-center gap-1.5">
                  <span>Nạp Zingspeed Mobile</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </span>
              </button>

              {/* 4-Tile Service Quick-Bar */}
              <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-4 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (requireAuth('bossgame')) {
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                  }}
                  className="bg-[#F6F7F9] hover:bg-[#EFF6FF] border border-[#E2E6ED] hover:border-[#0A58CA]/40 rounded-2xl p-3 flex items-center gap-3 text-left transition-colors duration-150 min-h-[60px] group"
                >
                  <div className="w-10 h-10 rounded-xl overflow-hidden img-outline-light bg-white shrink-0">
                    <img src="/mongthienhuyen.jpg" alt="" className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-bold text-[#0D1117] group-hover:text-[#0A58CA] min-[480px]:truncate">Nạp Game M.T.Huyễn</p>
                    <p className="text-[11px] text-[#0D8A5E] font-semibold min-[480px]:truncate">Giao tức thì 1 giây</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!requireAuth('bossgame')) return;
                    fetchAuctionMarketData();
                    setShowAuctionModal(true);
                  }}
                  className="bg-[#F6F7F9] hover:bg-[#FEF6E6] border border-[#E2E6ED] hover:border-[#D9820B]/40 rounded-2xl p-3 flex items-center gap-3 text-left transition-colors duration-150 min-h-[60px] group"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#FEF6E6] border border-[#FDE68A] flex items-center justify-center text-[#D9820B] shrink-0">
                    <Sparkles size={18} aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-bold text-[#0D1117] group-hover:text-[#8A4B00] min-[480px]:truncate">Sàn Đấu Giá Chợ Xu</p>
                    <p className="text-[11px] text-[#6B7280] min-[480px]:truncate">Mua bán trang bị hiếm</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!requireAuth('bossgame')) return;
                    if (!bossPlayerSummary) handleGenerateLinkOtp(); else setShowBagModal(true);
                  }}
                  className="bg-[#F6F7F9] hover:bg-[#EFF6FF] border border-[#E2E6ED] hover:border-[#0A58CA]/40 rounded-2xl p-3 flex items-center gap-3 text-left transition-colors duration-150 min-h-[60px] group"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center text-[#0A58CA] shrink-0">
                    {bossPlayerSummary ? <Package size={18} aria-hidden="true" /> : <Link size={18} aria-hidden="true" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-bold text-[#0D1117] group-hover:text-[#0A58CA] min-[480px]:truncate">Túi Đồ &amp; OTP</p>
                    <p className="text-[11px] text-[#6B7280] min-[480px]:truncate">{bossPlayerSummary ? `@${bossPlayerSummary.user_id}` : 'Liên kết nhân vật'}</p>
                  </div>
                </button>

                <a
                  href={DISCORD_INVITE_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="bg-[#F6F7F9] hover:bg-[#EEF2FF] border border-[#E2E6ED] hover:border-[#5865F2]/40 rounded-2xl p-3 flex items-center gap-3 text-left transition-colors duration-150 min-h-[60px] group"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#5865F2] flex items-center justify-center text-white shrink-0">
                    <DiscordIcon className="w-5 h-5 text-white" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-bold text-[#0D1117] group-hover:text-[#4F46E5] min-[480px]:truncate">Server Discord 24/7</p>
                    <p className="text-[11px] text-[#0D8A5E] font-semibold min-[480px]:truncate">Săn Boss miễn phí</p>
                  </div>
                </a>
              </div>

              {/* Tiêu đề, Tìm kiếm & Sắp xếp */}
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 md:pt-1">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-xl sm:text-2xl font-bold text-[#0D1117] tracking-[-0.01em] text-balance">
                    {activeTab === 'Tất cả' ? 'Kho Tài Khoản & Dịch Vụ' : `Tài khoản ${activeTab}`}
                  </h2>
                  <span className="tabular-nums text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#EEF1F5] text-[#4B5563] border border-[#E2E6ED]">
                    {mixedItems.length + (showZingTopupCard ? 1 : 0)} sản phẩm
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
                  <form onSubmit={(e) => e.preventDefault()} className="relative flex-1 sm:w-64">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280] pointer-events-none" size={15} aria-hidden="true" />
                    <input
                      type="search"
                      name="search"
                      aria-label="Tìm tên game, mã ID hoặc tài khoản"
                      value={dashboardSearch}
                      onChange={(e) => setDashboardSearch(e.target.value)}
                      placeholder="Tìm tên game, mã ID, nick…"
                      className="input-light w-full pl-9 pr-3 py-2 text-xs sm:text-sm min-h-[40px]"
                    />
                  </form>

                  <select
                    aria-label="Sắp xếp tài khoản"
                    value={dashboardSort}
                    onChange={(e) => setDashboardSort(e.target.value)}
                    className="input-light px-3 py-2 text-xs sm:text-sm font-medium min-h-[40px] cursor-pointer"
                  >
                    <option value="default">Sắp xếp: Mặc định</option>
                    <option value="price_asc">Giá tăng dần</option>
                    <option value="price_desc">Giá giảm dần</option>
                    <option value="rentable">Hỗ trợ thuê giờ</option>
                  </select>
                </div>
              </div>

              {/* Game Tabs Pill */}
              <div className="flex flex-wrap items-center gap-2">
                {gameTabs.map(tab => (
                  <button
                    type="button"
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`px-3.5 py-1.5 rounded-full text-xs sm:text-[13px] font-semibold whitespace-nowrap border flex items-center gap-2 transition-colors duration-150 ${activeTab === tab
                      ? 'bg-[#0D1117] text-white border-[#0D1117] dark:bg-[#0A58CA] dark:border-[#0A58CA]'
                      : 'bg-[#EEF1F5] text-[#4B5563] border-transparent hover:bg-[#E2E6ED] hover:text-[#0D1117]'
                      }`}
                  >
                    {tab !== 'Tất cả' && uniqueGamesMap.get(tab) && <img src={uniqueGamesMap.get(tab)} className="w-4 h-4 rounded object-cover" alt="" />}
                    <span>{tab}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* LƯỚI THẺ SẢN PHẨM SẢNH GIAO DỊCH */}
          <section className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
              {mixedItems.map((item, index) => {
                if (!item.code) return renderBoostingCard(item, index);
                const acc = item;
                const isRented = acc.rentedUntil && acc.rentedUntil > now;
                let timeStr = "";
                if (isRented) {
                  const diff = acc.rentedUntil - now;

                  // NẾU THỜI GIAN ĐÃ HẾT (CHẠM MỐC 0 HOẶC ÂM)
                  if (diff <= 0) {
                    timeStr = "00:00:00";

                    // CHỈ GỬI MAIL 1 LẦN DUY NHẤT (Kiểm tra xem đã gửi mail chưa, tránh bị gửi liên tục mỗi giây)
                    if (!acc.is_timeout_alerted && acc.currentRenterId) {
                      // Gọi hàm gửi Mail thông báo cho Admin
                      sendAdminAlert(
                        'HẾT GIỜ THUÊ NICK',
                        `Nick mã #${acc.code} đã hết thời gian thuê. Vui lòng vào kiểm tra và thu hồi tài khoản.`
                      );

                      // Cập nhật trạng thái để đánh dấu là "đã gửi mail", tránh bị lặp
                      acc.is_timeout_alerted = true;
                    }
                  }
                  // NẾU VẪN CÒN THỜI GIAN THÌ ĐẾM NGƯỢC BÌNH THƯỜNG
                  else {
                    const h = Math.floor(diff / 3600000);
                    const m = Math.floor((diff % 3600000) / 60000);
                    const s = Math.floor((diff % 60000) / 1000);
                    timeStr = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
                  }
                }

                const buyDiscount = acc.oldPrice && acc.oldPrice > acc.price ? Math.round(((acc.oldPrice - acc.price) / acc.oldPrice) * 100) : 0;
                const rentDiscount = acc.oldRentPrice && acc.oldRentPrice > acc.rentPricePerHour ? Math.round(((acc.oldRentPrice - acc.rentPricePerHour) / acc.oldRentPrice) * 100) : 0;
                const packageRentDiscount = acc.rentDiscountPercent || 0;
                const maxDiscount = Math.max(buyDiscount, rentDiscount, packageRentDiscount);
                const gameInfo = getGameInfo(acc.game);
                const cardInsCfg = isInstallmentAvailable(acc) ? getInstallmentConfig(acc) : null;
                const cardInsPlan = cardInsCfg ? calculateInstallmentPlan(acc, cardInsCfg.maxMonths) : null;
                const hasCardInstallment = Boolean(cardInsPlan?.valid);

                return (
                  <div key={acc.id} className="bg-white rounded-2xl border border-[#E2E6ED] p-2.5 shadow-[0_2px_10px_rgba(13,17,23,0.04)] hover:shadow-[0_16px_36px_-10px_rgba(13,17,23,0.14)] hover:-translate-y-0.5 transition-[transform,box-shadow,border-color] duration-200 flex flex-col group">
                    <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden img-outline-light bg-[#EEF1F5] cursor-pointer" onClick={() => openAccountDetail(acc)}>
                      <img
                        src={acc.coverImage}
                        loading={index < 8 ? "eager" : "lazy"}
                        fetchPriority={index < 4 ? "high" : "auto"}
                        decoding="async"
                        alt={gameInfo.name}
                        className={`w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300 ${isRented ? 'opacity-45 grayscale' : ''}`}
                      />

                      {/* Góc trái trên: 1 cụm #code + hạng */}
                      <div className="absolute top-2 left-2 z-20 pointer-events-none flex items-center gap-1 bg-[#0B0D11]/90 border border-white/15 rounded-full px-2 py-0.5">
                        <span className="tabular-nums text-[11px] font-semibold text-white">#{acc.code}</span>
                        {acc.tier && (
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full uppercase leading-none ${acc.tier === 'ULVIP'
                            ? 'bg-[#C81B3A] text-white'
                            : acc.tier === 'SVIP'
                              ? 'bg-[#F5A623] text-[#0D1117]'
                              : 'bg-[#0A58CA] text-white'
                            }`}>
                            {acc.tier}
                          </span>
                        )}
                      </div>

                      {/* Góc phải trên: -XX% hoặc overlay Đang thuê */}
                      {isRented ? (
                        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B0D11]/75 z-20 pointer-events-none">
                          <span className="text-[#F5A623] font-semibold text-xs px-3 py-1 rounded-full bg-[#0B0D11] border border-[#F5A623]/40 mb-1">Đang thuê</span>
                          <span className="text-white tabular-nums font-semibold text-xs">{timeStr}</span>
                        </div>
                      ) : maxDiscount > 0 ? (
                        <div className="absolute top-2 right-2 z-20 pointer-events-none">
                          <span className="tabular-nums bg-[#C83717] text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full shadow-sm">
                            -{maxDiscount}%
                          </span>
                        </div>
                      ) : null}

                      {!isRented && hasCardInstallment && (
                        <div className="absolute bottom-2 left-2 z-20 pointer-events-none">
                          <span className="inline-flex items-center gap-1 bg-[#F5A623] text-[#0D1117] text-[11px] font-bold px-2.5 py-1 rounded-full shadow-[0_2px_8px_rgba(0,0,0,0.35)]">
                            <Zap size={12} className="shrink-0 fill-current" aria-hidden="true" />
                            <span>{cardInsPlan.monthlyInterestRate === 0 ? 'Trả góp 0% lãi' : 'Hỗ trợ trả góp'}</span>
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="px-1.5 pt-3 pb-1 flex flex-col flex-1 gap-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-1.5 min-w-0 text-[#6B7280] font-medium">
                          {gameInfo.avatar && <img src={gameInfo.avatar} alt="" className="w-4 h-4 rounded object-cover shrink-0" />}
                          <span className="truncate">{gameInfo.name || 'Tài khoản game'}</span>
                        </div>
                        <span className="tabular-nums text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#EAF8F2] text-[#065F46] border border-[#A7F3D0] shrink-0">Kho: {acc.stock !== undefined ? acc.stock : 1}</span>
                      </div>

                      <h4 className="text-[14.5px] font-bold text-[#0D1117] line-clamp-2 cursor-pointer group-hover:text-[#0A58CA] transition-colors duration-150 leading-snug whitespace-pre-line" title={acc.title} onClick={() => openAccountDetail(acc)}>{acc.title}</h4>

                      <div className="mt-auto pt-1 flex flex-col gap-2.5">
                        {/* Bảng giá rõ nét: Mua đứt (#C83717) vs Thuê / giờ (#0A58CA) */}
                        <div className={`grid ${acc.rentPricePerHour > 0 ? 'grid-cols-[minmax(0,1.38fr)_minmax(0,1fr)]' : 'grid-cols-1'} gap-2 bg-[#EEF1F5]/75 border border-[#E2E6ED] rounded-xl px-2.5 py-2`}>
                          <div className="min-w-0 flex flex-col justify-center">
                            <p className="text-[11px] font-medium text-[#6B7280] mb-0.5">Mua đứt</p>
                            <p className="text-[15px] sm:text-base font-bold tabular-nums tracking-tight text-[#C83717] leading-tight whitespace-nowrap">
                              {new Intl.NumberFormat('vi-VN').format(acc.price)}đ
                            </p>
                            {acc.oldPrice && acc.oldPrice > acc.price && (
                              <p className="tabular-nums text-[11px] text-[#6B7280] line-through mt-0.5 truncate">
                                {new Intl.NumberFormat('vi-VN').format(acc.oldPrice)}đ
                              </p>
                            )}
                          </div>
                          {acc.rentPricePerHour > 0 && (
                            <div className="min-w-0 border-l border-[#E2E6ED] pl-2 flex flex-col justify-center">
                              <p className="text-[11px] font-medium text-[#6B7280] mb-0.5">Thuê / giờ</p>
                              <p className="text-sm sm:text-[15px] font-bold tabular-nums tracking-tight text-[#0A58CA] leading-tight truncate">
                                {new Intl.NumberFormat('vi-VN').format(acc.rentPricePerHour)}đ
                              </p>
                              {acc.oldRentPrice && acc.oldRentPrice > acc.rentPricePerHour && (
                                <p className="tabular-nums text-[11px] text-[#6B7280] line-through mt-0.5 truncate">
                                  {new Intl.NumberFormat('vi-VN').format(acc.oldRentPrice)}đ
                                </p>
                              )}
                            </div>
                          )}
                        </div>

                        {hasCardInstallment && (
                          <div
                            data-testid={`card-installment-${acc.code}`}
                            onClick={() => openAccountDetail(acc)}
                            className="bg-[#FEF6E6] border border-[#F5A623]/75 hover:border-[#D9820B] rounded-xl px-3 py-2.5 space-y-1.5 cursor-pointer transition-colors duration-150"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0 leading-tight">
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#8A4B00]">
                                  <Zap size={11} className="text-[#D9820B] shrink-0 fill-current" aria-hidden="true" />
                                  <span>Trả trước</span>
                                </span>
                                <span className="block text-[11px] font-semibold text-[#0D1117] mt-0.5 whitespace-nowrap">
                                  nhận acc ngay
                                </span>
                              </div>
                              <p className="tabular-nums text-[17px] sm:text-[18px] font-extrabold text-[#8A4B00] leading-none tracking-tight text-right shrink-0 whitespace-nowrap">
                                {formatVnd(cardInsPlan.downPayment)}
                              </p>
                            </div>
                            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#FDE68A] tabular-nums leading-tight">
                              <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-[#F5A623] text-[#0D1117] shrink-0 whitespace-nowrap leading-tight">
                                {cardInsPlan.monthlyInterestRate === 0
                                  ? `0% lãi · ${cardInsPlan.maxMonths}T`
                                  : `Góp ${cardInsPlan.maxMonths}T`}
                              </span>
                              <span className="text-xs sm:text-[13px] font-bold text-[#0A58CA] text-right whitespace-nowrap">
                                {formatVnd(cardInsPlan.monthlyPayment)}
                                <span className="text-[11px] font-medium text-[#4B5563]">/tháng</span>
                              </span>
                            </div>
                          </div>
                        )}

                        <div className="flex items-center gap-2 w-full">
                          <button
                            type="button"
                            onClick={() => openAccountDetail(acc)}
                            className={`flex-1 min-w-0 rounded-full text-xs sm:text-sm py-2.5 px-3 truncate ${isRented ? 'btn-surface-secondary' : 'btn-royal-primary'}`}
                          >
                            {isRented && currentUser?.id === acc.currentRenterId
                              ? 'Đang thuê (của bạn)'
                              : isRented
                                ? 'Đang thuê'
                                : 'Xem chi tiết'}
                          </button>
                          {(() => {
                            const accShareKey = getAccountShareKey(acc);
                            const isCopied = Boolean(accShareKey) && copiedShareAccKey === accShareKey;
                            return (
                              <button
                                type="button"
                                data-testid={`share-acc-btn-${acc.code}`}
                                onClick={(e) => handleShareAccount(acc, e)}
                                aria-label={`Chia sẻ link tài khoản #${acc.code}`}
                                title="Sao chép link chia sẻ trực tiếp cho khách"
                                className={`shrink-0 rounded-full min-h-[40px] px-3 text-xs font-semibold inline-flex items-center justify-center gap-1.5 border transition-colors duration-150 active:scale-[0.96] whitespace-nowrap cursor-pointer ${
                                  isCopied
                                    ? 'bg-[#EAF8F2] text-[#065F46] border-[#A7F3D0]'
                                    : 'bg-white text-[#0D1117] border-[#E2E6ED] hover:bg-[#EEF1F5]'
                                }`}
                              >
                                {isCopied ? (
                                  <>
                                    <Check size={15} className="shrink-0" aria-hidden="true" />
                                    <span>Đã chép</span>
                                  </>
                                ) : (
                                  <>
                                    <Share2 size={15} className="text-[#0A58CA] shrink-0" aria-hidden="true" />
                                    <span>Chia sẻ</span>
                                  </>
                                )}
                              </button>
                            );
                          })()}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              {showZingTopupCard && (
                <div className="bg-white rounded-2xl border border-[#E2E6ED] p-2.5 shadow-[0_2px_10px_rgba(13,17,23,0.04)] hover:shadow-[0_16px_36px_-10px_rgba(13,17,23,0.14)] hover:-translate-y-0.5 transition-[transform,box-shadow,border-color] duration-200 flex flex-col group">
                  <div
                    className="relative aspect-[4/3] w-full rounded-xl overflow-hidden img-outline-light bg-[radial-gradient(circle_at_50%_45%,rgba(245,166,35,0.28),#131720_72%)] flex items-center justify-center p-3 cursor-pointer"
                    onClick={() => {
                      setCurrentView('napgame');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  >
                    <img
                      src="/game-icons/zingspeed-mobile.jpg"
                      alt="Nạp Zingspeed Mobile Giá Rẻ (-5%)"
                      className="h-full max-h-[86%] aspect-square rounded-2xl object-contain shadow-[0_10px_28px_rgba(0,0,0,0.45)] ring-1 ring-white/15 group-hover:scale-[1.03] transition-transform duration-200"
                    />
                    <div className="absolute top-2 right-2 z-20 pointer-events-none">
                      <span className="tabular-nums text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#C83717] text-white shadow-sm">
                        -{DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT}%
                      </span>
                    </div>
                    <div className="absolute bottom-2 left-2 z-20 pointer-events-none">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-[#F5A623] text-[#0D1117] border border-[#FDE68A] shadow-[0_4px_14px_rgba(245,166,35,0.45)]">
                        <Clock size={12} aria-hidden="true" />
                        <span>Nạp chờ</span>
                      </span>
                    </div>
                  </div>

                  <div className="px-1.5 pt-3 pb-1 flex flex-col flex-1 gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0 text-xs font-medium text-[#6B7280]">
                      <img src="/game-icons/zingspeed-mobile.jpg" alt="" className="w-4 h-4 rounded object-cover shrink-0" />
                      <span className="truncate">Zingspeed Mobile</span>
                    </div>
                    <h4
                      className="text-[14.5px] font-bold text-[#0D1117] line-clamp-2 cursor-pointer group-hover:text-[#0A58CA] transition-colors duration-150 leading-snug"
                      onClick={() => {
                        setCurrentView('napgame');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      Nạp Zingspeed Mobile Giá Rẻ (-{DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT}%)
                    </h4>
                    <p className="text-xs text-[#4B5563] leading-relaxed">
                      Chỉ hỗ trợ tài khoản Zing và nhập full dãy số ID nhân vật.
                    </p>
                    <div className="mt-auto pt-2 flex flex-col gap-2.5">
                      <div className="bg-[#EEF1F5]/75 border border-[#E2E6ED] rounded-xl px-3 py-2 flex flex-col gap-0.5">
                        <span className="text-xs sm:text-[13px] font-bold text-[#C83717]">
                          Giảm thẳng {DEFAULT_GAME_TOPUP_DISCOUNT_PERCENT}% mọi mệnh giá nạp
                        </span>
                        <span className="text-[11px] font-medium text-[#4B5563]">
                          Gói nạp chờ — xử lý theo thứ tự
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentView('napgame');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="w-full btn-ember-commerce rounded-full text-xs sm:text-sm py-2.5 px-3"
                      >
                        Nạp Zingspeed Mobile
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {mixedItems.length === 0 && !showZingTopupCard && (
                <div className="col-span-full py-12 text-center bg-white border border-[#E2E6ED] rounded-2xl shadow-sm">
                  <p className="text-sm text-[#4B5563] mb-3">
                    {searchNormalized
                      ? `Không tìm thấy tài khoản hoặc dịch vụ phù hợp với “${dashboardSearch}”.`
                      : 'Hiện chưa có tài khoản nào trong mục này.'}
                  </p>
                  {searchNormalized && (
                    <button type="button" onClick={() => setDashboardSearch('')} className="btn-surface-secondary rounded-full text-xs">Xóa bộ lọc tìm kiếm</button>
                  )}
                </div>
              )}
            </div>
          </section>
        </main>

        {/* --- FOOTER TRANG CHỦ --- */}
        {renderFooter()}

      </div>
    );
  };
  // =============================================================================
  // MÀN HÌNH GIỚI THIỆU & TẢI GAME MỘNG THIÊN CỬU
  // =============================================================================
  const renderMongThienCuuScreen = () => {
    if (!isMtcGameAccessible) {
      return (
        <div className="min-h-screen bg-[#0B0D11] text-[#F8FAFC] font-sans pb-24 md:pb-0">
          {renderNavbar()}
          <div className="max-w-md mx-auto mt-16 px-4 text-center">
            <div className="bg-[#131720] border border-white/[0.09] rounded-2xl p-8">
              <Lock size={36} className="text-[#94A3B8] mx-auto mb-4" aria-hidden="true" />
              <h3 className="text-lg font-semibold text-white mb-2">Trang Mộng Thiên Cửu đang tạm ẩn</h3>
              <p className="text-sm text-[#CBD5E1] mb-6 leading-relaxed">Admin hiện đang ẩn trang này để bảo trì hoặc thử nghiệm nội bộ. Vui lòng quay lại sau!</p>
              <button type="button" onClick={() => setCurrentView('dashboard')} className="btn-royal-primary rounded-full px-6">
                Về trang chủ
              </button>
            </div>
          </div>
          {renderFooter()}
        </div>
      );
    }

    const configuredApkUrl = (mtcGameConfig?.apkUrl || '').trim();
    const rawApkUrl = (!configuredApkUrl || configuredApkUrl === '/download/MongThienCuu_s0_beta_online.apk')
      ? APK_CDN_URL
      : configuredApkUrl;

    return (
      <div className="min-h-screen bg-[#0B0D11] text-[#F8FAFC] font-sans pb-24 md:pb-0">
        {renderNavbar()}
        <Suspense fallback={<div className="py-16 text-center text-[#CBD5E1] text-sm">Đang tải…</div>}>
          <MongThienCuuShowcase
            rawApkUrl={rawApkUrl}
            webPlayUrl="/play/"
            version={mtcGameConfig?.version || '2.6.0-s0-beta'}
            notice={sanitizeMtcShowcaseNotice(mtcGameConfig?.notice)}
            isAdmin={currentUser?.role?.toLowerCase() === 'admin'}
            isMtcGameOpen={isMtcGameOpen}
            onTogglePublic={() => handleSaveMtcGameConfig(
              { ...mtcGameConfig, status: isMtcGameOpen ? 'hidden' : 'public' },
              isMtcGameOpen ? 'Đã ẨN trang Mộng Thiên Cửu khỏi khách thường!' : 'Đã HIỆN CÔNG KHAI trang Mộng Thiên Cửu!'
            )}
            isWebPlayPublic={isMtcWebPlayPublic}
            onToggleWebPlay={() => handleSaveMtcGameConfig(
              { ...mtcGameConfig, webPlayStatus: isMtcWebPlayPublic ? 'hidden' : 'public' },
              isMtcWebPlayPublic ? 'Đã ẨN nút Chơi Trên Web (chỉ nội bộ Admin dùng)!' : 'Đã HIỆN CÔNG KHAI nút Chơi Trên Web cho mọi người!'
            )}
          />
        </Suspense>
        {renderFooter()}
      </div>
    );
  };

  // --- MAIN RENDER ---
  return (
    <>
      <div className="relative overflow-x-hidden">
        {currentView === 'login' && renderLoginScreen()}
        {currentView === 'forgot-password' && renderForgotPasswordScreen()}
        {currentView === 'register' && renderRegisterScreen()}
        {currentView === 'dashboard' && renderDashboardScreen()}
        <Suspense fallback={<div className="min-h-screen bg-[#F6F7F9] flex items-center justify-center text-[#4B5563] text-sm font-medium">Đang tải…</div>}>
          {currentView === 'security' && (
            <SecurityScreen
              currentUser={currentUser} setCurrentView={setCurrentView} showToast={showToast}
              setCurrentUser={setCurrentUser} setUsersDb={setUsersDb} usersDb={usersDb}
              setProfileTab={setProfileTab} profileTab={profileTab}
              calculateTotalRecharged={calculateTotalRecharged} verifyCooldown={verifyCooldown}
              handleSendVerification={handleSendVerification} showOldPass={showOldPass}
              setShowOldPass={setShowOldPass} showNewPass={showNewPass} setShowNewPass={setShowNewPass}
              showConfirmPass={showConfirmPass} setShowConfirmPass={setShowConfirmPass}
              messagesDb={messagesDb} setMessagesDb={setMessagesDb} messagesEndRef={messagesEndRef}
              unreadCount={unreadCount} sendAdminAlert={sendAdminAlert}
              setConfirmDialog={setConfirmDialog} renderNavbar={renderNavbar}
              setRentRequests={setRentRequests}
              setFullScreenImage={setFullScreenImage}
              onlineUserIds={onlineUserIds}
              typingUsers={typingUsers}
              sendChatTyping={sendChatTyping}
              chatSoundEnabled={chatSoundEnabled}
              onToggleChatSound={handleToggleChatSound}
              handleShareAccount={handleShareAccount}
              copiedShareAccKey={copiedShareAccKey}
            />
          )}
          {currentView === 'admin' && (
            <AdminScreen
              renderNavbar={renderNavbar} currentUser={currentUser} setCurrentUser={setCurrentUser}
              setCurrentView={setCurrentView} showToast={showToast} accountsDb={accountsDb}
              setAccountsDb={setAccountsDb} usersDb={usersDb} setUsersDb={setUsersDb}
              transactionsDb={transactionsDb} setTransactionsDb={setTransactionsDb}
              boostingDb={boostingDb} setBoostingDb={setBoostingDb} boostingRequests={boostingRequests}
              setBoostingRequests={setBoostingRequests} depositRequests={depositRequests}
              setDepositRequests={setDepositRequests} rentRequests={rentRequests}
              setRentRequests={setRentRequests} vouchersDb={vouchersDb} setVouchersDb={setVouchersDb}
              messagesDb={messagesDb} setMessagesDb={setMessagesDb}
              wheelItemsMoneyDb={wheelItemsMoneyDb} setWheelItemsMoneyDb={setWheelItemsMoneyDb}
              wheelItemsSpinDb={wheelItemsSpinDb} setWheelItemsSpinDb={setWheelItemsSpinDb}
              wheelConfig={wheelConfig} setWheelConfig={setWheelConfig} wheelCountdown={wheelCountdown}
              wizardEventConfig={wizardEventConfig} setWizardEventConfig={setWizardEventConfig}
              wizardCardItems={wizardCardItems} setWizardCardItems={setWizardCardItems}
              mtcGameConfig={mtcGameConfig} mtcServerRegistry={mtcServerRegistry}
              isMtcGameOpen={isMtcGameOpen} isMtcWebPlayPublic={isMtcWebPlayPublic}
              handleSaveMtcGameConfig={handleSaveMtcGameConfig}
              handleRefreshMtcTunnel={handleRefreshMtcTunnel}
              depositBonusConfig={depositBonusConfig} setDepositBonusConfig={setDepositBonusConfig}
              visitorCount={visitorCount}
              adminTab={adminTab} setAdminTab={setAdminTab} adminGame={adminGame} setAdminGame={setAdminGame}
              adminAccGameAvatar={adminAccGameAvatar} setAdminAccGameAvatar={setAdminAccGameAvatar}
              adminCoverImage={adminCoverImage} setAdminCoverImage={setAdminCoverImage}
              adminDetailImages={adminDetailImages} setAdminDetailImages={setAdminDetailImages}
              adminRentOptions={adminRentOptions} setAdminRentOptions={setAdminRentOptions}
              adminBoostType={adminBoostType} setAdminBoostType={setAdminBoostType}
              adminBoostingImage={adminBoostingImage} setAdminBoostingImage={setAdminBoostingImage}
              adminBoostingPriceUnit={adminBoostingPriceUnit} setAdminBoostingPriceUnit={setAdminBoostingPriceUnit}
              adminGameAvatar={adminGameAvatar} setAdminGameAvatar={setAdminGameAvatar}
              adminRankOptions={adminRankOptions} setAdminRankOptions={setAdminRankOptions}
              adminBoostingCategoryFilter={adminBoostingCategoryFilter} setAdminBoostingCategoryFilter={setAdminBoostingCategoryFilter}
              adminBoostingGameFilter={adminBoostingGameFilter} setAdminBoostingGameFilter={setAdminBoostingGameFilter}
              adminWheelType={adminWheelType} setAdminWheelType={setAdminWheelType}
              adminWheelImage={adminWheelImage} setAdminWheelImage={setAdminWheelImage}
              adminWheelRewardType={adminWheelRewardType} setAdminWheelRewardType={setAdminWheelRewardType}
              adminWheelNotify={adminWheelNotify} setAdminWheelNotify={setAdminWheelNotify}
              adminConfigType={adminConfigType} setAdminConfigType={setAdminConfigType}
              adminSearchUser={adminSearchUser} setAdminSearchUser={setAdminSearchUser}
              adminMessageSearch={adminMessageSearch} setAdminMessageSearch={setAdminMessageSearch}
              activeChatUser={activeChatUser} setActiveChatUser={setActiveChatUser}
              chatMessagesEndRef={chatMessagesEndRef} editingAccount={editingAccount}
              setEditingAccount={setEditingAccount} editingBoosting={editingBoosting}
              setEditingBoosting={setEditingBoosting} editingUser={editingUser}
              setEditingUser={setEditingUser} editingVoucher={editingVoucher}
              setEditingVoucher={setEditingVoucher} editingWheel={editingWheel}
              setEditingWheel={setEditingWheel} showAccModal={showAccModal}
              setShowAccModal={setShowAccModal} showBoostingModal={showBoostingModal}
              setShowBoostingModal={setShowBoostingModal} showUserModal={showUserModal}
              setShowUserModal={setShowUserModal} showVoucherModal={showVoucherModal}
              setShowVoucherModal={setShowVoucherModal} showWheelModal={showWheelModal}
              setShowWheelModal={setShowWheelModal} approveDepositModal={approveDepositModal}
              setApproveDepositModal={setApproveDepositModal} editRentModal={editRentModal}
              setEditRentModal={setEditRentModal} viewUserHistory={viewUserHistory}
              setViewUserHistory={setViewUserHistory} visibleDepsAdmin={visibleDepsAdmin}
              setVisibleDepsAdmin={setVisibleDepsAdmin} visibleRentsAdmin={visibleRentsAdmin}
              setVisibleRentsAdmin={setVisibleRentsAdmin} visibleSpinsAdmin={visibleSpinsAdmin}
              setVisibleSpinsAdmin={setVisibleSpinsAdmin} visibleUsersCount={visibleUsersCount}
              setVisibleUsersCount={setVisibleUsersCount} isEventMultiPackage={isEventMultiPackage}
              setIsEventMultiPackage={setIsEventMultiPackage} crossfireText={crossfireText}
              setCrossfireText={setCrossfireText} isGlobalProcessing={isGlobalProcessing}
              setIsGlobalProcessing={setIsGlobalProcessing} setGlobalProgressText={setGlobalProgressText}
              setConfirmDialog={setConfirmDialog} setFullScreenImage={setFullScreenImage}
              setShowBossProfileModal={setShowBossProfileModal} setShowBossStatModal={setShowBossStatModal}
              handleCheckBossPlayer={handleCheckBossPlayer} getGameInfo={getGameInfo}
              copyToClipboard={copyToClipboard} sendDepositSuccessEmail={sendDepositSuccessEmail}
              handleUndoTransaction={handleUndoTransaction} isProcessingActionRef={isProcessingActionRef}
              handleToggleBoostingFeatured={handleToggleBoostingFeatured}
              onlineUserIds={onlineUserIds}
              typingUsers={typingUsers}
              sendChatTyping={sendChatTyping}
              chatSoundEnabled={chatSoundEnabled}
              onToggleChatSound={handleToggleChatSound}
              handleShareAccount={handleShareAccount}
              copiedShareAccKey={copiedShareAccKey}
            />
          )}
          {currentView === 'naptien' && (
            <NaptienScreen
              renderNavbar={renderNavbar} renderFooter={renderFooter} currentUser={currentUser}
              depositRequests={depositRequests} setDepositRequests={setDepositRequests}
              depositAmount={depositAmount} setDepositAmount={setDepositAmount}
              voucherInput={voucherInput} setVoucherInput={setVoucherInput} vouchersDb={vouchersDb}
              isDepositing={isDepositing} setIsDepositing={setIsDepositing} showToast={showToast}
              setPayosPaymentData={setPayosPaymentData} payosPaymentData={payosPaymentData}
              setPayosSuccess={setPayosSuccess} payosSuccess={payosSuccess}
              payosTimeLeft={payosTimeLeft}
              depositMethod={depositMethod} setDepositMethod={setDepositMethod}
              cardTelco={cardTelco} setCardTelco={setCardTelco} cardAmount={cardAmount}
              setCardAmount={setCardAmount} cardCode={cardCode} setCardCode={setCardCode}
              cardSerial={cardSerial} setCardSerial={setCardSerial} liveCardError={liveCardError}
              setLiveCardError={setLiveCardError} formatPayosTime={formatPayosTime}
              handleCancelDepositClient={handleCancelDepositClient}
              visibleDepsClient={visibleDepsClient} setVisibleDepsClient={setVisibleDepsClient}
              copyToClipboard={copyToClipboard} sendAdminAlert={sendAdminAlert}
              isGlobalProcessing={isGlobalProcessing} setIsGlobalProcessing={setIsGlobalProcessing}
            />
          )}
          {currentView === 'lichsu' && (
            <LichsuScreen
              renderNavbar={renderNavbar} renderFooter={renderFooter} currentUser={currentUser}
              transactionsDb={transactionsDb} boostingRequests={boostingRequests}
              depositRequests={depositRequests} rentRequests={rentRequests} historyTab={historyTab} setHistoryTab={setHistoryTab}
              visibleHistoryCount={visibleHistoryCount} setVisibleHistoryCount={setVisibleHistoryCount}
              expandedTx={expandedTx} setExpandedTx={setExpandedTx}
              copyToClipboard={copyToClipboard} copiedText={copiedText}
              handleCancelDepositClient={handleCancelDepositClient}
            />
          )}
          {currentView === 'napgame' && (
            <GameTopupScreen
              renderNavbar={renderNavbar}
              renderFooter={renderFooter}
              currentUser={currentUser}
              boostingRequests={boostingRequests}
              transactionsDb={transactionsDb}
              isGlobalProcessing={isGlobalProcessing}
              onSubmitOrder={handleSubmitGameTopupOrder}
              requireAuth={requireAuth}
              onGoDeposit={() => requireAuth('naptien')}
              showToast={showToast}
              copyToClipboard={copyToClipboard}
              sendAdminAlert={sendAdminAlert}
              onQrTopupSuccess={() => refreshTopupAndTransactions(true)}
              onOpenHistory={() => { setHistoryTab('topup'); setCurrentView('lichsu'); }}
            />
          )}
          {currentView === 'caythue' && (
            <CayThueScreen
              renderNavbar={renderNavbar} renderFooter={renderFooter} boostingDb={boostingDb}
              boostingRequests={boostingRequests} currentUser={currentUser}
              activeBoostingTab={activeBoostingTab} setActiveBoostingTab={setActiveBoostingTab}
              activeBoostingGameClient={activeBoostingGameClient}
              setActiveBoostingGameClient={setActiveBoostingGameClient}
              renderBoostingCard={renderBoostingCard}
              onSubmitCupOrder={handleSubmitCupBoostingOrder}
              onSubmitCupQrOrder={handleCreateCupBoostingQr}
              guestBoostOrders={guestBoostOrders}
              isGlobalProcessing={isGlobalProcessing}
              requireAuth={requireAuth}
              onGoDeposit={() => requireAuth('naptien')}
            />
          )}
          {currentView === 'vongquay' && (
            <VongQuayScreen
              renderNavbar={renderNavbar} renderFooter={renderFooter} currentUser={currentUser}
              currentUserRef={currentUserRef} setCurrentUser={setCurrentUser} setUsersDb={setUsersDb}
              setCurrentView={setCurrentView} requireAuth={requireAuth} showToast={showToast}
              playMode={playMode} setPlayMode={setPlayMode}
              wheelItemsMoneyDb={wheelItemsMoneyDb} wheelItemsSpinDb={wheelItemsSpinDb}
              wheelConfig={wheelConfig} wheelCountdown={wheelCountdown}
              isWheelEventExpired={isWheelEventExpired} isSpinning={isSpinning}
              setIsSpinning={setIsSpinning} isSpinningRef={isSpinningRef}
              rotation={rotation} setRotation={setRotation} shoesPity={shoesPity}
              setShoesPity={setShoesPity} giftModalData={giftModalData}
              setGiftModalData={setGiftModalData} isGiftOpened={isGiftOpened}
              setIsGiftOpened={setIsGiftOpened} spin10ModalData={spin10ModalData}
              setSpin10ModalData={setSpin10ModalData} isSpin10Opened={isSpin10Opened}
              setIsSpin10Opened={setIsSpin10Opened} spinActionType={spinActionType}
              setSpinActionType={setSpinActionType} bossPlayerSummary={bossPlayerSummary}
              setBossPlayerSummary={setBossPlayerSummary} setShowLinkOtpModal={setShowLinkOtpModal}
              transactionsDb={transactionsDb} setTransactionsDb={setTransactionsDb}
              visibleSpinsClient={visibleSpinsClient} setVisibleSpinsClient={setVisibleSpinsClient}
            />
          )}
          {currentView === 'bossgame' && (
            <BossGameScreen
              renderNavbar={renderNavbar} renderFooter={renderFooter} currentUser={currentUser}
              requireAuth={requireAuth} showToast={showToast} setCurrentView={setCurrentView}
              setHistoryTab={setHistoryTab} bossTargetId={bossTargetId} bossPlayerSummary={bossPlayerSummary}
              setBossPlayerSummary={setBossPlayerSummary} showBossProfileModal={showBossProfileModal}
              setShowBossProfileModal={setShowBossProfileModal} showBossStatModal={showBossStatModal}
              setShowBossStatModal={setShowBossStatModal} selectedBossPackage={selectedBossPackage}
              setSelectedBossPackage={setSelectedBossPackage} isBuyingBossPackage={isBuyingBossPackage}
              executeBuyBossPackage={executeBuyBossPackage} bossSuccessModal={bossSuccessModal}
              setBossSuccessModal={setBossSuccessModal} showLinkOtpModal={showLinkOtpModal}
              setShowLinkOtpModal={setShowLinkOtpModal} linkOtpCode={linkOtpCode}
              linkOtpCountdown={linkOtpCountdown} isGeneratingOtp={isGeneratingOtp}
              linkOtpTarget={linkOtpTarget} isDiscordLinked={isDiscordLinked}
              isTikTokLinked={isTikTokLinked} handleGenerateLinkOtp={handleGenerateLinkOtp}
              handleCheckBossPlayer={handleCheckBossPlayer} showBagModal={showBagModal}
              setShowBagModal={setShowBagModal} activeBagCategory={activeBagCategory}
              setActiveBagCategory={setActiveBagCategory} bagVisibleCount={bagVisibleCount}
              setBagVisibleCount={setBagVisibleCount} isPerformingBagAction={isPerformingBagAction}
              setIsPerformingBagAction={setIsPerformingBagAction}
              bagActionLoadingItem={bagActionLoadingItem} setBagActionLoadingItem={setBagActionLoadingItem}
              showAuctionModal={showAuctionModal} setShowAuctionModal={setShowAuctionModal}
              auctionMarketData={auctionMarketData} fetchAuctionMarketData={fetchAuctionMarketData}
              auctionActiveTab={auctionActiveTab} setAuctionActiveTab={setAuctionActiveTab}
              auctionCategoryFilter={auctionCategoryFilter} setAuctionCategoryFilter={setAuctionCategoryFilter}
              auctionSearchTerm={auctionSearchTerm} setAuctionSearchTerm={setAuctionSearchTerm}
              showListItemModal={showListItemModal} setShowListItemModal={setShowListItemModal}
              selectedItemToList={selectedItemToList} setSelectedItemToList={setSelectedItemToList}
              listingPrice={listingPrice} setListingPrice={setListingPrice}
              listingSellQuantity={listingSellQuantity} setListingSellQuantity={setListingSellQuantity}
              listingPassword={listingPassword} setListingPassword={setListingPassword}
              buyingLockedListing={buyingLockedListing} setBuyingLockedListing={setBuyingLockedListing}
              buyPasscodePrompt={buyPasscodePrompt} setBuyPasscodePrompt={setBuyPasscodePrompt}
              showForgeModal={showForgeModal} setShowForgeModal={setShowForgeModal}
              selectedForgeItemA={selectedForgeItemA} setSelectedForgeItemA={setSelectedForgeItemA}
              selectedForgeItemB={selectedForgeItemB} setSelectedForgeItemB={setSelectedForgeItemB}
              showForgeSelectModal={showForgeSelectModal} setShowForgeSelectModal={setShowForgeSelectModal}
              forgeFilterCategory={forgeFilterCategory} setForgeFilterCategory={setForgeFilterCategory}
              forgeFilterLocation={forgeFilterLocation} setForgeFilterLocation={setForgeFilterLocation}
              forgeSearchQuery={forgeSearchQuery} setForgeSearchQuery={setForgeSearchQuery}
              isHammerStriking={isHammerStriking} setIsHammerStriking={setIsHammerStriking}
              isPerformingForgeAction={isPerformingForgeAction} setIsPerformingForgeAction={setIsPerformingForgeAction}
              forgeSuccessModal={forgeSuccessModal} setForgeSuccessModal={setForgeSuccessModal}
            />
          )}
        </Suspense>
        {currentView === 'wizard' && (
          <div className="min-h-screen bg-[#0B0D11] text-[#F8FAFC] font-sans pb-24 md:pb-0">
            {renderNavbar()}
            <main className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6">
              {isWizardEventAccessible ? (
                <Suspense fallback={<div className="py-16 text-center text-[#CBD5E1] text-sm">Đang tải…</div>}>
                  <WizardCardFlip
                    currentUser={currentUser}
                    currentEventNow={currentEventNow}
                    wizardEventConfig={wizardEventConfig}
                    config={wizardEventConfig}
                    wizardItems={wizardCardItems}
                    rewards={wizardCardItems}
                    wizardPity={wizardPity}
                    setWizardPity={setWizardPity}
                    requireAuth={requireAuth}
                    onRequireAuth={() => requireAuth('wizard')}
                    setCurrentView={setCurrentView}
                    onOpenDeposit={() => requireAuth('naptien')}
                    onOpenHistory={() => requireAuth('lichsu')}
                    transactionsDb={transactionsDb}
                    setTransactionsDb={setTransactionsDb}
                    onAddTransaction={(newTx) => {
                      setTransactionsDb(prev => [newTx, ...prev]);
                    }}
                    usersDb={usersDb}
                    setUsersDb={setUsersDb}
                    onUpdateUser={(updated) => {
                      setCurrentUser(updated);
                      localStorage.setItem('shop_cached_user', JSON.stringify(updated));
                      setUsersDb(prev => prev.map(u => u.id === updated.id ? { ...u, ...updated } : u));
                    }}
                    showToast={showToast}
                  />
                </Suspense>
              ) : (
                <div className="text-center py-20">
                  <div className="bg-[#131720] border border-white/[0.09] rounded-2xl p-8 max-w-md mx-auto">
                    <Sparkles size={36} className="text-[#94A3B8] mx-auto mb-4" aria-hidden="true" />
                    <h3 className="text-lg font-semibold text-white mb-2">Sự kiện đang tạm ẩn</h3>
                    <p className="text-[#CBD5E1] text-sm mb-6 leading-relaxed">Sự kiện Lật Thẻ Bài Phù Thủy hiện đang được bảo trì hoặc chưa mở. Vui lòng quay lại sau!</p>
                    <button type="button" onClick={() => setCurrentView('dashboard')} className="btn-royal-primary rounded-full px-6">
                      Về trang chủ
                    </button>
                  </div>
                </div>
              )}
            </main>
            {renderMobileBottomNav()}
          </div>
        )}
        {currentView === 'mongthiencuu' && renderMongThienCuuScreen()}
        {currentView === 'donate' && (
          <DonateLiveScreen
            renderNavbar={renderNavbar}
            renderFooter={renderFooter}
            currentUser={currentUser}
            isTikTokLinked={isTikTokLinked}
            bossPlayerSummary={bossPlayerSummary}
            showToast={showToast}
            copyToClipboard={copyToClipboard}
            setCurrentView={setCurrentView}
            onWalletDonateSuccess={({ newBalance, txRecord }) => {
              if (!currentUser) return;
              const updatedUser = { ...currentUser, balance: newBalance };
              setCurrentUser(updatedUser);
              try { localStorage.setItem('shop_cached_user', JSON.stringify(updatedUser)); } catch { /* ignore */ }
              setUsersDb((prev) => prev.map((u) => (u.id === currentUser.id ? updatedUser : u)));
              if (txRecord) {
                setTransactionsDb((prev) => [txRecord, ...prev]);
              }
            }}
          />
        )}
        {currentView === 'vip_info' && (
          <div className="min-h-screen bg-[#F6F7F9] text-[#0D1117] font-sans pb-24 md:pb-16">
            {renderNavbar()}
            <div className="max-w-4xl mx-auto mt-8 px-4 sm:px-6 lg:px-8">
              <div className="w-full bg-white border border-[#E2E6ED] rounded-2xl p-8 mb-6 flex flex-col items-center justify-center text-center shadow-sm">
                <div className="w-12 h-12 rounded-2xl bg-[#FEF6E6] border border-[#FDE68A] flex items-center justify-center text-[#D9820B] mb-4">
                  <Crown size={24} aria-hidden="true" />
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#0D1117] tracking-[-0.01em] mb-2 text-balance">Hệ thống khách hàng VIP</h2>
                <p className="text-[#4B5563] text-sm sm:text-base">Ưu đãi miễn phí chuyển tiền nội bộ và ưu tiên hỗ trợ từ Admin</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="bg-white border border-[#E2E6ED] p-6 rounded-2xl shadow-sm">
                  <h3 className="text-base font-bold text-[#0D1117] mb-4 flex items-center gap-2"><Target size={17} className="text-[#D9820B]" aria-hidden="true" /> Cách thức lên VIP</h3>
                  <ul className="space-y-3 text-sm text-[#4B5563]">
                    <li className="bg-[#F6F7F9] border border-[#E2E6ED] rounded-xl p-3.5 flex items-start gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#F5A623] mt-2 shrink-0"></span>
                      <span>Tổng tiền nạp tích lũy từ lúc tạo tài khoản đạt từ <strong className="tabular-nums text-[#0D1117]">3.000.000 VNĐ</strong> trở lên.</span>
                    </li>
                    <li className="bg-[#F6F7F9] border border-[#E2E6ED] rounded-xl p-3.5 flex items-start gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#F5A623] mt-2 shrink-0"></span>
                      <span>Hệ thống tự động nâng cấp ngay khi bạn đủ điều kiện (theo dõi tại mục Cá nhân).</span>
                    </li>
                  </ul>
                </div>

                <div className="bg-white border border-[#E2E6ED] p-6 rounded-2xl shadow-sm">
                  <h3 className="text-base font-bold text-[#0D1117] mb-4 flex items-center gap-2"><ShieldCheck size={17} className="text-[#0D8A5E]" aria-hidden="true" /> Đặc quyền VIP</h3>
                  <ul className="space-y-3 text-sm text-[#4B5563]">
                    <li className="bg-[#F6F7F9] border border-[#E2E6ED] rounded-xl p-3.5 flex items-center gap-3">
                      <ShieldCheck size={17} className="text-[#0D8A5E] shrink-0" aria-hidden="true" />
                      <span><strong className="text-[#0D1117]">Ưu tiên hỗ trợ:</strong> Xử lý giao dịch và hỗ trợ nhanh qua kênh Admin.</span>
                    </li>
                    <li className="bg-[#F6F7F9] border border-[#E2E6ED] rounded-xl p-3.5 flex items-center gap-3">
                      <ArrowLeftRight size={17} className="text-[#D9820B] shrink-0" aria-hidden="true" />
                      <span><strong className="text-[#0D1117]">Miễn phí chuyển tiền:</strong> Không mất phí <span className="tabular-nums">2.5%</span> khi chuyển tiền nội bộ.</span>
                    </li>
                    <li className="bg-[#F6F7F9] border border-[#E2E6ED] rounded-xl p-3.5 flex items-center gap-3">
                      <Wallet size={17} className="text-[#0A58CA] shrink-0" aria-hidden="true" />
                      <span><strong className="text-[#0D1117]">Lưu ý thuê nick:</strong> Vẫn áp dụng cọc tối thiểu <span className="tabular-nums">1.000.000đ</span> + CCCD &amp; ảnh mặt theo quy định chung.</span>
                    </li>
                  </ul>
                </div>
              </div>

              <button type="button" onClick={() => setCurrentView('dashboard')} className="w-full btn-surface-secondary rounded-full mt-6">
                Quay lại cửa hàng
              </button>
            </div>
          </div>
        )}
        {renderMobileSidebar()}
        {!['admin', 'login', 'register', 'forgot-password'].includes(currentView) && renderMobileBottomNav()}

        {/* Non-Blocking Sonner-Style Floating Toast */}
        {toast && (
          <div aria-live="polite" className="fixed top-[88px] right-4 left-4 sm:left-auto sm:w-full sm:max-w-sm z-[110] pointer-events-none flex justify-end">
            <div className={`pointer-events-auto w-full flex items-start gap-3 px-4 py-3.5 rounded-2xl border bg-white modal-enter shadow-[0_16px_36px_-6px_rgba(13,17,23,0.18)] text-[#0D1117] ${toast.type === 'error'
              ? 'border-[#FECACA]'
              : toast.type === 'warning'
                ? 'border-[#FDE68A]'
                : toast.type === 'info'
                  ? 'border-[#BFDBFE]'
                  : 'border-[#A7F3D0]'
              }`}>
              <div className={`shrink-0 p-2 rounded-xl border ${toast.type === 'error'
                ? 'bg-[#FEF2F2] border-[#FECACA] text-[#C81B3A]'
                : toast.type === 'warning'
                  ? 'bg-[#FEF6E6] border-[#FDE68A] text-[#D9820B]'
                  : toast.type === 'info'
                    ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#0A58CA]'
                    : 'bg-[#EAF8F2] border-[#A7F3D0] text-[#0D8A5E]'
                }`}>
                {toast.type === 'error' ? (
                  <AlertCircle size={18} aria-hidden="true" />
                ) : toast.type === 'warning' ? (
                  <AlertTriangle size={18} aria-hidden="true" />
                ) : (
                  <CheckCircle2 size={18} aria-hidden="true" />
                )}
              </div>
              <p className="flex-1 min-w-0 font-semibold text-[13px] sm:text-sm leading-snug text-[#0D1117] pt-0.5">{toast.message}</p>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Đóng thông báo"
                className="shrink-0 w-7 h-7 flex items-center justify-center rounded-lg text-[#6B7280] hover:text-[#0D1117] hover:bg-[#EEF1F5] transition-colors duration-150"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
        {/* Modal Xác thực OTP */}
        {showOtpModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-[#0B0D11]/70">
            <div className="w-full max-w-sm bg-white border border-[#E2E6ED] rounded-2xl modal-enter overflow-hidden shadow-2xl text-[#0D1117]">
              <div className="px-5 py-3.5 border-b border-[#E2E6ED] flex justify-between items-center bg-[#F6F7F9]">
                <h3 className="text-base font-bold text-[#0D1117] flex items-center gap-2"><ShieldCheck className="text-[#0D8A5E]" size={18} aria-hidden="true" /> Xác thực Email</h3>
                <button type="button" onClick={() => setShowOtpModal(false)} aria-label="Đóng" className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#EEF1F5] hover:bg-[#E2E6ED] text-[#4B5563] hover:text-[#0D1117] transition-colors duration-150"><X size={16} aria-hidden="true" /></button>
              </div>
              <div className="p-5 sm:p-6">
                <p className="text-sm text-[#4B5563] mb-4 leading-relaxed">Chúng tôi đã gửi mã 6 chữ số đến <strong className="text-[#0D1117]">{currentUser?.email}</strong>. Vui lòng kiểm tra hộp thư (cả mục Spam).</p>
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  <div>
                    <label htmlFor="email-otp-code" className="block text-xs font-semibold text-[#0D1117] mb-1.5">Mã xác thực Email (6 số)</label>
                    <input id="email-otp-code" type="text" inputMode="numeric" spellCheck={false} value={otpCode} onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, ''))} maxLength="6" placeholder="Nhập mã 6 số…" className="input-light w-full text-center tracking-[0.45em] placeholder:tracking-normal placeholder:font-sans placeholder:text-sm text-xl font-mono tabular-nums p-3.5" required />
                  </div>
                  <button type="submit" className="w-full btn-royal-primary rounded-full">Xác nhận ngay</button>
                </form>
              </div>
            </div>
          </div>
        )}
        {showEditHistoryId && (() => {
          const comment = commentsDb.find(c => c.id === showEditHistoryId);
          if (!comment) return null;
          return (
            <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-[#0B0D11]/70">
              <div className="w-full max-w-lg bg-white rounded-2xl border border-[#E2E6ED] modal-enter overflow-hidden flex flex-col max-h-[80vh] shadow-2xl text-[#0D1117]">
                <div className="px-5 py-3.5 border-b border-[#E2E6ED] flex justify-between items-center bg-[#F6F7F9]">
                  <h3 className="text-base font-bold text-[#0D1117] flex items-center gap-2"><History size={16} className="text-[#0A58CA]" aria-hidden="true" /> Lịch sử chỉnh sửa</h3>
                  <button type="button" onClick={() => setShowEditHistoryId(null)} aria-label="Đóng" className="w-8 h-8 flex items-center justify-center text-[#4B5563] hover:text-[#0D1117] transition-colors duration-150 rounded-lg bg-[#EEF1F5] hover:bg-[#E2E6ED]">
                    <X size={16} aria-hidden="true" />
                  </button>
                </div>
                <div className="p-4 overflow-y-auto custom-scrollbar space-y-3">
                  <div className="bg-[#EAF8F2] border border-[#A7F3D0] rounded-xl p-3.5">
                    <div className="text-xs font-bold text-[#065F46] mb-1">Hiện tại</div>
                    <p className="text-sm text-[#0D1117] whitespace-pre-wrap">{comment.content}</p>
                  </div>
                  {(comment.edit_history || []).slice().reverse().map((hist, idx) => (
                    <div key={idx} className="bg-[#F6F7F9] border border-[#E2E6ED] rounded-xl p-3.5">
                      <div className="tabular-nums text-xs text-[#6B7280] mb-1">
                        {new Date(hist.edited_at).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' })}
                      </div>
                      <p className="text-sm text-[#4B5563] whitespace-pre-wrap line-through opacity-80">{hist.content}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        })()}

        {/* Modal Thông báo ưu đãi Trang Chủ */}
        {showSpinNotice && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4 bg-[#0B0D11]/70">
            <div className="w-full max-w-md bg-white border border-[#E2E6ED] rounded-2xl modal-enter overflow-hidden shadow-2xl text-[#0D1117]">
              <div className="px-5 py-3.5 border-b border-[#E2E6ED] flex justify-between items-center bg-[#F6F7F9]">
                <h3 className="text-base font-bold text-[#0D1117] flex items-center gap-2"><Gift size={16} className="text-[#D9820B]" aria-hidden="true" /> Ưu đãi nạp tiền nhận lượt quay</h3>
                <button type="button" onClick={() => setShowSpinNotice(false)} aria-label="Đóng" className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#EEF1F5] hover:bg-[#E2E6ED] text-[#4B5563] hover:text-[#0D1117] transition-colors duration-150"><X size={16} aria-hidden="true" /></button>
              </div>
              <div className="p-5 sm:p-6">
                <div className="bg-[#F6F7F9] border border-[#E2E6ED] p-4 rounded-xl mb-5 space-y-3.5">
                  <p className="text-[#4B5563] text-sm">
                    Chương trình tặng lượt quay hiện đang áp dụng:
                  </p>

                  <div className="flex items-start gap-3">
                    <Ticket size={17} className="text-[#C83717] mt-0.5 shrink-0" aria-hidden="true" />
                    <p className="text-sm text-[#0D1117] leading-relaxed">
                      Nạp <strong className="tabular-nums text-[#C83717]">{new Intl.NumberFormat('vi-VN').format(depositBonusConfig.minAmount / 1000)}k VNĐ</strong> tặng ngay <strong className="tabular-nums text-[#C83717]">{depositBonusConfig.bonusSpins} lượt quay</strong>
                      <span className="block text-xs text-[#6B7280] mt-0.5">Không giới hạn số lần nhận trong ngày.</span>
                    </p>
                  </div>

                  <div className="flex items-start gap-3">
                    <Sparkles size={17} className="text-[#8A4B00] mt-0.5 shrink-0" aria-hidden="true" />
                    <p className="text-sm text-[#0D1117] leading-relaxed">
                      Giá trị giải thưởng Vòng Quay lên tới <strong className="tabular-nums text-[#8A4B00]">500k VNĐ</strong>
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSpinNotice(false)}
                    className="w-full btn-royal-primary rounded-full text-sm"
                  >
                    OK, đã rõ
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDismissNotice(true);
                      setShowSpinNotice(false);
                    }}
                    className="w-full btn-ghost text-xs text-[#6B7280] hover:text-[#0D1117]"
                  >
                    Không hiển thị lại
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modal Hướng Dẫn Tham Gia Vòng Quay */}
        {showSpinRules && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4 bg-[#0B0D11]/70">
            <div className="w-full max-w-md bg-white border border-[#E2E6ED] rounded-2xl modal-enter overflow-hidden shadow-2xl text-[#0D1117]">
              <div className="px-5 py-3.5 border-b border-[#E2E6ED] flex justify-between items-center bg-[#F6F7F9]">
                <h3 className="text-base font-bold text-[#0D1117] flex items-center gap-2"><Gamepad2 size={16} className="text-[#0A58CA]" aria-hidden="true" /> Cách thức tham gia</h3>
                <button type="button" onClick={() => setShowSpinRules(false)} aria-label="Đóng" className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#EEF1F5] hover:bg-[#E2E6ED] text-[#4B5563] hover:text-[#0D1117] transition-colors duration-150"><X size={16} aria-hidden="true" /></button>
              </div>
              <div className="p-5 sm:p-6">
                <div className="space-y-3.5 text-[#4B5563] text-sm mb-5 bg-[#F6F7F9] border border-[#E2E6ED] p-4 rounded-xl">
                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-white text-[#0D1117] flex items-center justify-center tabular-nums text-xs font-bold shrink-0 border border-[#E2E6ED] mt-0.5">1</span>
                    <p className="leading-relaxed">Cứ mỗi <strong className="tabular-nums text-[#0D1117]">{new Intl.NumberFormat('vi-VN').format(depositBonusConfig.minAmount / 1000)}k VNĐ</strong> nạp vào website sẽ được tặng <strong className="tabular-nums text-[#0D1117]">{depositBonusConfig.bonusSpins} lượt quay</strong> miễn phí.</p>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-white text-[#0D1117] flex items-center justify-center tabular-nums text-xs font-bold shrink-0 border border-[#E2E6ED] mt-0.5">2</span>
                    <p className="leading-relaxed">Có thể nhận thêm lượt quay thông qua <strong className="text-[#065F46]">Voucher</strong> hoặc sự kiện trên Fanpage Admin.</p>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-white text-[#0D1117] flex items-center justify-center tabular-nums text-xs font-bold shrink-0 border border-[#E2E6ED] mt-0.5">3</span>
                    <p className="leading-relaxed">Quà trúng thưởng sẽ được cộng trực tiếp vào tài khoản trong vòng <strong className="tabular-nums text-[#8A4B00]">24H</strong>.</p>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-white text-[#0D1117] flex items-center justify-center tabular-nums text-xs font-bold shrink-0 border border-[#E2E6ED] mt-0.5">4</span>
                    <p className="leading-relaxed">Mọi thắc mắc vui lòng liên hệ Admin để được hỗ trợ nhanh nhất.</p>
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSpinRules(false)}
                    className="w-full btn-royal-primary rounded-full text-sm"
                  >
                    OK, đã hiểu
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDismissSpinRules(true);
                      setShowSpinRules(false);
                    }}
                    className="w-full btn-ghost text-xs text-[#6B7280] hover:text-[#0D1117]"
                  >
                    Không hiển thị lại
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modal Mua Tài Khoản */}
        {buyModalData && (() => {
          const buyTotalPrice = (Number(buyModalData.price) || 0) * buyQuantity;
          const buyPaymentState = resolveDirectQrPaymentState({
            currentUser,
            payableAmount: buyTotalPrice,
            preferredMethod: buyPreferredMethod,
          });
          return (
          <div className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4 bg-[#0B0D11]/70">
            <div className="w-full max-w-sm bg-white border border-[#E2E6ED] rounded-2xl modal-enter overflow-hidden shadow-2xl text-[#0D1117]">
              <div className="px-5 py-3.5 border-b border-[#E2E6ED] flex justify-between items-center bg-[#F6F7F9]">
                <h3 className="text-base font-bold text-[#0D1117]">Xác nhận mua đứt</h3>
                <button type="button" onClick={() => setBuyModalData(null)} disabled={isGlobalProcessing} aria-label="Đóng" className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#EEF1F5] hover:bg-[#E2E6ED] text-[#4B5563] hover:text-[#0D1117] transition-colors duration-150"><X size={16} aria-hidden="true" /></button>
              </div>
              <div className="p-5 space-y-4">
                <p className="text-sm text-[#4B5563]">Bạn đang mua tài khoản <strong className="tabular-nums text-[#0D1117]">#{buyModalData.code}</strong></p>

                <div className="bg-[#F6F7F9] border border-[#E2E6ED] p-3.5 rounded-xl">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm text-[#4B5563]">Đơn giá:</span>
                    <span className="tabular-nums text-sm font-bold text-[#0D1117]">{new Intl.NumberFormat('vi-VN').format(buyModalData.price)}đ</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-[#4B5563]">Tồn kho hiện tại:</span>
                    <span className="tabular-nums text-sm font-bold text-[#0D1117]">{buyModalData.stock !== undefined ? buyModalData.stock : 1}</span>
                  </div>
                  {getGameInfo(buyModalData.game).allowQuantity && (() => {
                    const actualStock = buyModalData.stock !== undefined ? buyModalData.stock : 1;
                    const gameInfo = getGameInfo(buyModalData.game);
                    const maxLimit = (gameInfo.maxQuantityPerOrder > 0) ? Math.min(actualStock, gameInfo.maxQuantityPerOrder) : actualStock;
                    return (
                      <div className="mt-3 pt-3 border-t border-[#E2E6ED] flex items-center justify-between gap-3">
                        <div className="flex flex-col">
                          <label htmlFor="buy-quantity-input" className="text-sm font-semibold text-[#0D1117]">Số lượng mua:</label>
                          {gameInfo.maxQuantityPerOrder > 0 && <span className="text-[11px] text-[#6B7280]">Tối đa <span className="tabular-nums">{maxLimit}</span> / lần</span>}
                        </div>
                        <input
                          id="buy-quantity-input"
                          type="number"
                          min="1"
                          max={maxLimit}
                          value={buyQuantity}
                          onChange={(e) => {
                            let val = parseInt(e.target.value) || 1;
                            if (val > maxLimit) val = maxLimit;
                            if (val < 1) val = 1;
                            setBuyQuantity(val);
                          }}
                          className="input-light w-20 p-2 tabular-nums font-bold text-center"
                        />
                      </div>
                    );
                  })()}
                </div>

                <div className="flex justify-between items-center bg-[#EAF8F2] p-3.5 rounded-xl border border-[#A7F3D0]">
                  <span className="text-sm font-semibold text-[#0D1117]">Tổng thanh toán:</span>
                  <span className="tabular-nums text-lg font-bold text-[#C83717]">{new Intl.NumberFormat('vi-VN').format(buyTotalPrice)}đ</span>
                </div>

                <DirectPaymentMethodSelector
                  paymentState={buyPaymentState}
                  preferredMethod={buyPreferredMethod}
                  onSelectMethod={setBuyPreferredMethod}
                  onGoDeposit={() => { setBuyModalData(null); setCurrentView('naptien'); }}
                  payableAmount={buyTotalPrice}
                  disabled={isGlobalProcessing}
                  compact
                />
              </div>
              <div className="flex gap-2.5 px-5 py-3.5 border-t border-[#E2E6ED] bg-[#F6F7F9]">
                <button type="button" onClick={() => setBuyModalData(null)} disabled={isGlobalProcessing} className="btn-surface-secondary rounded-full min-h-[44px] px-4 text-sm">Hủy</button>
                <button
                  type="button"
                  disabled={isGlobalProcessing}
                  onClick={() => (
                    buyPaymentState.effectiveMethod === 'wallet'
                      ? executeBuyAccount(buyModalData, buyQuantity)
                      : handleCreateBuyAccountQr(buyModalData, buyQuantity, {
                          useWalletBalance: buyPaymentState.effectiveMethod === 'hybrid',
                        })
                  )}
                  className={`flex-1 rounded-full min-h-[44px] text-sm ${
                    buyPaymentState.effectiveMethod === 'wallet' ? 'btn-mint-success' : 'btn-ember-commerce'
                  }`}
                >
                  {isGlobalProcessing ? (
                    <><RefreshCw className="animate-spin" size={15} aria-hidden="true" /> Đang xử lý…</>
                  ) : buyPaymentState.effectiveMethod === 'wallet' ? (
                    <><Wallet size={15} aria-hidden="true" /> Thanh toán Ví</>
                  ) : buyPaymentState.effectiveMethod === 'hybrid' ? (
                    <><QrCode size={15} aria-hidden="true" /> <span className="tabular-nums">Ví {new Intl.NumberFormat('vi-VN').format(buyPaymentState.walletAmountToUse)}đ + QR {new Intl.NumberFormat('vi-VN').format(buyPaymentState.qrAmountToPay)}đ</span></>
                  ) : (
                    <><QrCode size={15} aria-hidden="true" /> Thanh toán bằng mã QR</>
                  )}
                </button>
              </div>
            </div>
          </div>
          );
        })()}

        {/* Global Confirm Dialog */}
        {confirmDialog && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4 bg-[#0B0D11]/70">
            <div className="w-full max-w-sm bg-white border border-[#E2E6ED] rounded-2xl modal-enter overflow-hidden shadow-2xl text-[#0D1117]">
              <div className="px-5 py-3.5 border-b border-[#E2E6ED] flex justify-between items-center bg-[#F6F7F9]">
                <h3 className="text-base font-bold text-[#0D1117]">{isConfirmProcessing ? 'Đang xử lý…' : confirmDialog.title}</h3>
                {!isConfirmProcessing && (
                  <button type="button" onClick={() => setConfirmDialog(null)} aria-label="Đóng" className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#EEF1F5] hover:bg-[#E2E6ED] text-[#4B5563] hover:text-[#0D1117] transition-colors duration-150"><X size={16} aria-hidden="true" /></button>
                )}
              </div>
              <div className="p-5 text-center">
                {isConfirmProcessing ? (
                  <>
                    <RefreshCw size={24} className="text-[#0A58CA] animate-spin mx-auto mb-3" aria-hidden="true" />
                    <p className="text-sm text-[#4B5563]">Vui lòng chờ trong giây lát, không tắt trang.</p>
                  </>
                ) : (
                  <p className="text-sm text-[#4B5563] leading-relaxed">{confirmDialog.message}</p>
                )}
              </div>
              <div className="flex gap-2.5 px-5 py-3.5 border-t border-[#E2E6ED] bg-[#F6F7F9]">
                <button type="button" onClick={() => { if (!isConfirmProcessing) setConfirmDialog(null); }} disabled={isConfirmProcessing} className="flex-1 btn-surface-secondary rounded-full text-sm">Hủy</button>
                <button type="button" disabled={isConfirmProcessing} onClick={async () => {
                  if (isProcessingActionRef.current || isConfirmProcessing) return;
                  isProcessingActionRef.current = true;
                  setIsConfirmProcessing(true);
                  const action = confirmDialog.onConfirm;
                  try { await action(); } catch (e) { console.error(e); } finally {
                    isProcessingActionRef.current = false;
                    setIsConfirmProcessing(false);
                    setConfirmDialog(null);
                  }
                }} className="flex-1 btn-royal-primary rounded-full text-sm">{isConfirmProcessing ? 'Đang xử lý…' : 'Đồng ý'}</button>
              </div>
            </div>
          </div>
        )}

        {/* Viewer Phóng to ảnh (Hỗ trợ chuyển ảnh Trái/Phải, Phím mũi tên, Vuốt cảm ứng điện thoại & Thanh Thumbnail) */}
        {activeFullScreenData && (
          <div
            className="fixed inset-0 z-[100] flex flex-col items-center justify-between bg-black/95 p-3 sm:p-4 select-none"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setFullScreenImage(null);
              }
            }}
            onTouchStart={handleFullScreenTouchStart}
            onTouchEnd={handleFullScreenTouchEnd}
          >
            {/* THANH ĐIỀU HƯỚNG TRÊN CÙNG: TIÊU ĐỀ, ĐẾM SỐ ẢNH & NÚT ĐÓNG */}
            <div className="w-full flex items-center justify-between px-2 md:px-6 py-2 z-[102]">
              <div className="flex items-center gap-2 md:gap-3 max-w-[70%]">
                {activeFullScreenData.images.length > 1 && (
                  <span className="bg-[#161A24] text-[#F8FAFC] tabular-nums text-xs md:text-sm font-medium px-2.5 py-1 rounded-lg border border-white/[0.14] shrink-0">
                    {activeFullScreenData.index + 1} / {activeFullScreenData.images.length}
                  </span>
                )}
                {activeFullScreenData.title && (
                  <span className="text-xs md:text-sm text-[#A6B0C3] font-medium truncate hidden sm:inline-block">
                    {activeFullScreenData.title}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setFullScreenImage(null)}
                aria-label="Đóng"
                className="w-10 h-10 flex items-center justify-center bg-[#161A24] hover:bg-[#1D2230] rounded-lg text-[#F8FAFC] transition-colors duration-150 border border-white/[0.14] cursor-pointer"
                title="Đóng phóng to (Esc)"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            {/* KHU VỰC CHÍNH: NÚT TRÁI - ẢNH PHÓNG TO - NÚT PHẢI */}
            <div
              className="relative w-full flex-1 flex items-center justify-center min-h-0 my-auto"
              onClick={(e) => {
                if (e.target === e.currentTarget) {
                  setFullScreenImage(null);
                }
              }}
            >
              {/* NÚT CHUYỂN ẢNH TRÁI (PREV) */}
              {activeFullScreenData.images.length > 1 && (
                <button
                  type="button"
                  onClick={handlePrevFullScreenImage}
                  aria-label="Ảnh trước"
                  className="absolute left-2 md:left-6 z-[103] p-2.5 md:p-3 bg-[#161A24]/90 hover:bg-[#1D2230] text-[#F8FAFC] rounded-lg border border-white/[0.14] transition-colors duration-150 cursor-pointer"
                  title="Ảnh trước (Phím ←)"
                >
                  <ChevronLeft size={22} aria-hidden="true" />
                </button>
              )}

              {/* HÌNH ẢNH ĐƯỢC PHÓNG TO */}
              <img
                key={activeFullScreenData.images[activeFullScreenData.index]}
                src={activeFullScreenData.images[activeFullScreenData.index]}
                className="max-w-full max-h-[72vh] md:max-h-[82vh] w-auto h-auto object-contain border border-white/[0.12] rounded-xl select-none"
                alt={`Ảnh ${activeFullScreenData.index + 1}`}
              />

              {/* NÚT CHUYỂN ẢNH PHẢI (NEXT) */}
              {activeFullScreenData.images.length > 1 && (
                <button
                  type="button"
                  onClick={handleNextFullScreenImage}
                  aria-label="Ảnh tiếp theo"
                  className="absolute right-2 md:right-6 z-[103] p-2.5 md:p-3 bg-[#161A24]/90 hover:bg-[#1D2230] text-[#F8FAFC] rounded-lg border border-white/[0.14] transition-colors duration-150 cursor-pointer"
                  title="Ảnh tiếp theo (Phím →)"
                >
                  <ChevronRight size={22} aria-hidden="true" />
                </button>
              )}
            </div>

            {/* THANH THUMBNAIL PHÍA DƯỚI CHO PHÉP NHẢY NHANH ĐẾN ẢNH BẤT KỲ */}
            {activeFullScreenData.images.length > 1 && (
              <div className="w-full max-w-2xl px-2 py-2 z-[102] flex items-center justify-center">
                <div className="flex gap-2 overflow-x-auto max-w-full py-1.5 px-2.5 custom-scrollbar bg-[#161A24]/95 rounded-xl border border-white/[0.1]">
                  {activeFullScreenData.images.map((img, idx) => (
                    <button
                      type="button"
                      key={idx}
                      onClick={(e) => {
                        e.stopPropagation();
                        setFullScreenImage(prev => ({
                          ...(typeof prev === 'object' && prev !== null ? prev : {}),
                          images: activeFullScreenData.images,
                          index: idx,
                          title: activeFullScreenData.title
                        }));
                        setSelectedImageIndex(idx);
                      }}
                      className={`relative flex-shrink-0 w-12 h-9 md:w-16 md:h-11 rounded-md overflow-hidden border transition-opacity duration-150 ${activeFullScreenData.index === idx
                        ? 'border-[#0074E4] opacity-100'
                        : 'border-transparent opacity-55 hover:opacity-100'
                        }`}
                    >
                      <img src={img} className="w-full h-full object-cover" alt={`Thumbnail ${idx + 1}`} />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TRẠNG THÁI ĐANG MỞ LINK CHIA SẺ ACC */}
        {currentView === 'dashboard' && pendingShareAccKey && !viewingAcc && !accountsLoadedFromServer && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#0B0D11]/70">
            <div className="w-full max-w-sm bg-white border border-[#E2E6ED] rounded-2xl p-6 shadow-2xl text-center text-[#0D1117] flex flex-col items-center gap-3.5 modal-enter">
              <Loader2 size={24} className="text-[#0A58CA] animate-spin" aria-hidden="true" />
              <div>
                <p className="font-bold text-sm sm:text-base text-[#0D1117]">
                  Đang mở chi tiết tài khoản #{pendingShareAccKey}...
                </p>
                <p className="text-xs text-[#6B7280] mt-1">Vui lòng chờ giây lát</p>
              </div>
              <button
                type="button"
                onClick={closeAccountDetail}
                className="btn-surface-secondary rounded-full !min-h-[36px] px-5 text-xs"
              >
                Đóng
              </button>
            </div>
          </div>
        )}

        {/* POPUP CHI TIẾT TÀI KHOẢN */}
        {viewingAcc && (() => {
          const viewingAllImages = [viewingAcc.coverImage, ...(viewingAcc.detailImages || [])].filter(Boolean);
          const isCurrentlyRented = viewingAcc.rentedUntil && viewingAcc.rentedUntil > Date.now();
          const installmentAvailable = isInstallmentAvailable(viewingAcc);
          const installmentCfg = installmentAvailable ? getInstallmentConfig(viewingAcc) : null;
          const clampedMonths = installmentCfg
            ? clampInstallmentMonths(selectedInstallmentMonths, installmentCfg.maxMonths)
            : 1;
          const baseInstallmentPlan = installmentAvailable
            ? calculateInstallmentPlan(viewingAcc, clampedMonths)
            : null;
          const installmentPlan = installmentAvailable
            ? calculateInstallmentPlan(viewingAcc, clampedMonths, customInstallmentDownPayment)
            : null;
          const installmentSchedule = installmentPlan?.valid
            ? buildInstallmentSchedule(installmentPlan)
            : [];
          const interestSaved = (baseInstallmentPlan?.valid && installmentPlan?.valid)
            ? Math.max(0, baseInstallmentPlan.totalInterest - installmentPlan.totalInterest)
            : 0;

          const hasRentOptions = Boolean(viewingAcc.rentOptions && viewingAcc.rentOptions.length > 0);
          const hasInstallmentPanel = Boolean(installmentAvailable && installmentPlan?.valid);
          const hasLeftSecondary = hasInstallmentPanel || hasRentOptions;

          const accMinRentDeposit = Math.max(1000000, Number(getGameInfo(viewingAcc.game).rentDeposit) || 1000000);
          const rentOptionsSection = hasRentOptions ? (
            <div className={hasInstallmentPanel ? 'pt-3 mt-1 mb-4 border-t border-[#E2E6ED]' : 'pt-3 mt-1 border-t border-[#E2E6ED]'}>
              <div className="bg-[#FEF6E6] border border-[#FDE68A] rounded-xl p-3.5 mb-3 text-center">
                <p className="text-[#8A4B00] font-semibold text-sm leading-relaxed flex items-center justify-center gap-2">
                  <ShieldCheck size={15} className="shrink-0" aria-hidden="true" />
                  <span>Bắt buộc cọc tối thiểu <span className="tabular-nums">{new Intl.NumberFormat('vi-VN').format(accMinRentDeposit)}đ</span> + CCCD &amp; ảnh mặt người thuê</span>
                </p>
                <p className="text-[#4B5563] text-xs mt-1">Gói thuê không bảo lưu giờ dư · Chỉ hoàn cọc sau 5 ngày kể từ lần thuê cuối cùng (khi tài khoản nguyên vẹn).</p>
              </div>
              <p className="text-xs text-[#4B5563] font-semibold mb-2.5 flex items-center gap-1.5"><Clock size={13} className="text-[#0A58CA]" aria-hidden="true" /> Các gói thuê trải nghiệm</p>
              {isCurrentlyRented && <div className="text-xs text-[#8A4B00] mb-3 bg-[#FEF6E6] p-2.5 rounded-xl border border-[#FDE68A]">Nick đang được thuê bởi khách khác, tạm thời không thể thuê. Bạn vẫn có thể mua đứt ngay.</div>}
              {isCurrentlyRented && currentUser?.id === viewingAcc.currentRenterId && (
                <div className="bg-[#EAF8F2] border border-[#A7F3D0] p-3.5 rounded-xl mb-3">
                  <div className="flex items-center gap-2 text-[#065F46]">
                    <Clock size={15} aria-hidden="true" />
                    <span className="font-semibold text-xs">Bạn đang thuê tài khoản này</span>
                  </div>
                  <p className="text-[11px] text-[#4B5563] mt-1">
                    Phiên thuê tự động kết thúc khi hết giờ (không bảo lưu giờ dư). Cần hỗ trợ vui lòng liên hệ Admin.
                  </p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-2.5">
                {viewingAcc.rentOptions.map((opt, idx) => {
                  const activePrice = viewingAcc.rentDiscountPercent > 0
                    ? opt.price - Math.floor(opt.price * (viewingAcc.rentDiscountPercent / 100))
                    : opt.price;

                  return (
                    <button
                      type="button"
                      key={idx}
                      disabled={isCurrentlyRented}
                      onClick={() => initiateRent(viewingAcc, { ...opt, price: activePrice, originalPrice: opt.price })}
                      className={`p-3 rounded-xl border transition-colors duration-150 flex flex-col items-center justify-center text-center gap-1 w-full ${isCurrentlyRented ? 'border-[#E2E6ED] bg-[#EEF1F5] opacity-50 cursor-not-allowed' : 'border-[#E2E6ED] bg-white hover:border-[#0A58CA] hover:bg-[#EFF6FF] cursor-pointer'}`}
                    >
                      <div className="flex flex-col items-center gap-1 w-full mb-1">
                        <p className="font-bold text-sm sm:text-base text-[#0D1117]">Thuê {opt.time}</p>
                        {opt.bonusTime && (
                          <span className="text-[10px] bg-[#EAF8F2] text-[#065F46] px-2 py-0.5 rounded-full border border-[#A7F3D0] whitespace-nowrap font-semibold">
                            + Tặng {opt.bonusTime}
                          </span>
                        )}
                      </div>
                      <div className="bg-[#EEF1F5]/75 border border-[#E2E6ED] rounded-lg flex items-center justify-center gap-1.5 text-[#0A58CA] mt-1 w-full py-2 px-2 relative">
                        {viewingAcc.rentDiscountPercent > 0 && (
                          <div className="absolute -top-2 right-1 bg-[#C83717] text-white tabular-nums text-[9px] font-bold px-1.5 py-0.5 rounded-full">
                            -{viewingAcc.rentDiscountPercent}%
                          </div>
                        )}
                        <Wallet size={14} className="text-[#0A58CA] shrink-0" aria-hidden="true" />
                        <div className="flex flex-col items-start leading-tight">
                          {viewingAcc.rentDiscountPercent > 0 && (
                            <p className="tabular-nums text-[10px] text-[#6B7280] line-through">{new Intl.NumberFormat('vi-VN').format(opt.price)}đ</p>
                          )}
                          <p className="tabular-nums font-bold text-sm">
                            {new Intl.NumberFormat('vi-VN').format(activePrice)}đ
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null;

          return (
            <div className="fixed inset-0 z-[60] flex items-start md:items-center justify-center p-0 md:p-4 bg-[#0B0D11]/70 overflow-y-auto">
              <div className="w-full max-w-5xl bg-white border-0 md:border md:border-[#E2E6ED] rounded-none md:rounded-2xl modal-enter my-0 md:my-auto min-h-[100dvh] md:min-h-0 md:max-h-[90dvh] flex flex-col md:overflow-y-auto md:custom-scrollbar overflow-visible shadow-2xl text-[#0D1117]">
                <div className="md:hidden sticky top-0 z-30 flex items-center justify-between gap-2 px-3 py-2.5 bg-white border-b border-[#E2E6ED] shrink-0">
                  <button
                    type="button"
                    onClick={closeAccountDetail}
                    className="btn-surface-secondary rounded-full !min-h-[36px] !px-3 !py-1.5 text-xs shrink-0"
                  >
                    <ArrowLeft size={15} aria-hidden="true" /> Quay lại
                  </button>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="tabular-nums text-xs font-bold text-[#0D1117] bg-[#EEF1F5] border border-[#E2E6ED] px-2.5 py-1 rounded-full shrink-0">
                      #{viewingAcc.code}
                    </span>
                    {(() => {
                      const modalShareKey = getAccountShareKey(viewingAcc);
                      const isModalCopied = Boolean(modalShareKey) && copiedShareAccKey === modalShareKey;
                      return (
                        <button
                          type="button"
                          onClick={(e) => handleShareAccount(viewingAcc, e)}
                          aria-label={`Chia sẻ link tài khoản #${viewingAcc.code}`}
                          title="Sao chép link chia sẻ trực tiếp cho khách"
                          className={`min-h-[36px] px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors duration-150 active:scale-[0.96] shrink-0 cursor-pointer ${
                            isModalCopied
                              ? 'bg-[#EAF8F2] text-[#065F46] border-[#A7F3D0]'
                              : 'bg-white text-[#0D1117] border-[#E2E6ED] hover:bg-[#EEF1F5]'
                          }`}
                        >
                          {isModalCopied ? (
                            <>
                              <Check size={14} className="shrink-0" aria-hidden="true" />
                              <span>Đã chép</span>
                            </>
                          ) : (
                            <>
                              <Share2 size={14} className="text-[#0A58CA] shrink-0" aria-hidden="true" />
                              <span>Chia sẻ</span>
                            </>
                          )}
                        </button>
                      );
                    })()}
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 md:grid-rows-[auto_1fr] md:items-stretch">
                    {/* Cột Trái (Hàng 1 trên cả Mobile & Desktop): Thư viện ảnh */}
                    <div className={`bg-[#F6F7F9] md:border-r border-[#E2E6ED] p-3 md:p-4 flex flex-col gap-2.5 md:col-start-1 md:row-start-1 ${hasLeftSecondary ? 'border-b md:border-b-0 md:pb-2.5' : 'border-b md:border-b-0 md:row-span-2'}`}>
                      <div
                        className="relative w-full shrink-0 rounded-xl overflow-hidden img-outline-light bg-white cursor-zoom-in group select-none"
                        onClick={() => setFullScreenImage({ images: viewingAllImages, index: selectedImageIndex, title: viewingAcc.title })}
                        onTouchStart={handleModalTouchStart}
                        onTouchEnd={(e) => handleModalTouchEnd(e, viewingAllImages.length)}
                      >
                        <img src={viewingAllImages[selectedImageIndex] || viewingAllImages[0]} className="w-full h-auto block select-none pointer-events-none" alt="Main View" />

                        {/* Lớp phủ hover với icon phóng to */}
                        <div className="absolute inset-0 bg-[#0D1117]/25 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity duration-150 pointer-events-none">
                          <div className="bg-white border border-[#E2E6ED] p-2.5 rounded-full text-[#0A58CA] shadow-md"><ZoomIn size={20} aria-hidden="true" /></div>
                        </div>

                        {/* Nút chuyển ảnh Trái/Phải và Huy hiệu đếm số ảnh trực tiếp trên khung xem chi tiết */}
                        {viewingAllImages.length > 1 && (
                          <>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedImageIndex(prev => (prev - 1 + viewingAllImages.length) % viewingAllImages.length);
                              }}
                              aria-label="Ảnh trước"
                              className="absolute left-2 top-1/2 -translate-y-1/2 p-2 bg-white hover:bg-[#EEF1F5] text-[#0D1117] rounded-full transition-colors duration-150 border border-[#E2E6ED] shadow-sm z-10"
                              title="Ảnh trước"
                            >
                              <ChevronLeft size={18} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedImageIndex(prev => (prev + 1) % viewingAllImages.length);
                              }}
                              aria-label="Ảnh tiếp"
                              className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-white hover:bg-[#EEF1F5] text-[#0D1117] rounded-full transition-colors duration-150 border border-[#E2E6ED] shadow-sm z-10"
                              title="Ảnh tiếp"
                            >
                              <ChevronRight size={18} aria-hidden="true" />
                            </button>
                            <div className="absolute bottom-2 right-2 bg-[#0B0D11]/90 text-white tabular-nums text-[11px] font-semibold px-2.5 py-0.5 rounded-full pointer-events-none z-10">
                              {selectedImageIndex + 1} / {viewingAllImages.length}
                            </div>
                          </>
                        )}
                      </div>
                      {viewingAllImages.length > 1 && (
                        <div className="flex gap-2 overflow-x-auto custom-scrollbar py-1 shrink-0">
                          {viewingAllImages.map((img, idx) => (
                            <button type="button" key={idx} onClick={() => setSelectedImageIndex(idx)} className={`flex-shrink-0 w-20 h-14 rounded-lg overflow-hidden border-2 transition-opacity duration-150 ${selectedImageIndex === idx ? 'border-[#0A58CA] opacity-100' : 'border-transparent opacity-60 hover:opacity-100'}`}>
                              <img src={img} className="w-full h-full object-cover" alt="" />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Cột Phải (Mobile Hàng 2 | Desktop Cột 2, Hàng 1-2): Thông tin & Nút Mua Đứt */}
                    <div className="p-4 md:p-6 flex flex-col bg-white md:col-start-2 md:row-start-1 md:row-span-2 md:sticky md:top-0 md:self-start md:max-h-[90vh] md:overflow-y-auto md:custom-scrollbar">
                      <div className="flex justify-between items-start gap-3 mb-4 pb-3.5 border-b border-[#E2E6ED]">
                        <div className="min-w-0">
                          <div className="flex flex-wrap gap-1.5 items-center mb-2">
                            <span className="tabular-nums bg-[#EEF1F5] text-[#0D1117] border border-[#E2E6ED] text-xs font-semibold px-2.5 py-0.5 rounded-full">#{viewingAcc.code}</span>
                            <span className="tabular-nums bg-[#EAF8F2] text-[#065F46] border border-[#A7F3D0] text-xs font-semibold px-2.5 py-0.5 rounded-full">Kho: {viewingAcc.stock !== undefined ? viewingAcc.stock : 1}</span>
                            <span className="text-xs font-medium px-2.5 py-0.5 rounded-full border border-[#E2E6ED] bg-[#F6F7F9] text-[#4B5563] flex items-center gap-1.5">
                              {getGameInfo(viewingAcc.game).avatar && <img src={getGameInfo(viewingAcc.game).avatar} className="w-3.5 h-3.5 rounded object-cover" alt="Game Avatar" />}
                              {getGameInfo(viewingAcc.game).name}
                            </span>
                            <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full uppercase ${viewingAcc.tier === 'ULVIP' ? 'bg-[#C81B3A] text-white' : viewingAcc.tier === 'SVIP' ? 'bg-[#F5A623] text-[#0D1117]' : 'bg-[#0A58CA] text-white'}`}>
                              {viewingAcc.tier || 'VIP'}
                            </span>
                          </div>
                          <h2 className="text-lg md:text-xl font-bold text-[#0D1117] leading-snug whitespace-pre-line">{viewingAcc.title}</h2>
                        </div>
                        <div className="hidden md:flex items-center gap-2 shrink-0">
                          {(() => {
                            const modalShareKey = getAccountShareKey(viewingAcc);
                            const isModalCopied = Boolean(modalShareKey) && copiedShareAccKey === modalShareKey;
                            return (
                              <button
                                type="button"
                                data-testid="modal-share-acc-btn"
                                onClick={(e) => handleShareAccount(viewingAcc, e)}
                                aria-label={`Chia sẻ link tài khoản #${viewingAcc.code}`}
                                title="Sao chép link chia sẻ trực tiếp cho khách"
                                className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors duration-150 active:scale-[0.96] shrink-0 cursor-pointer ${
                                  isModalCopied
                                    ? 'bg-[#EAF8F2] text-[#065F46] border-[#A7F3D0]'
                                    : 'bg-white text-[#0D1117] border-[#E2E6ED] hover:bg-[#EEF1F5]'
                                }`}
                              >
                                {isModalCopied ? (
                                  <>
                                    <Check size={14} className="shrink-0" aria-hidden="true" />
                                    <span>Đã chép</span>
                                  </>
                                ) : (
                                  <>
                                    <Share2 size={14} className="text-[#0A58CA] shrink-0" aria-hidden="true" />
                                    <span>Chia sẻ</span>
                                  </>
                                )}
                              </button>
                            );
                          })()}
                          <button type="button" onClick={closeAccountDetail} aria-label="Đóng" className="w-8 h-8 flex items-center justify-center bg-[#EEF1F5] hover:bg-[#E2E6ED] rounded-lg text-[#4B5563] hover:text-[#0D1117] transition-colors duration-150 shrink-0"><X size={16} aria-hidden="true" /></button>
                        </div>
                      </div>

                      {/* SỐ DƯ VÍ - HIỂN THỊ NGAY TRÊN ĐẦU */}
                      {currentUser && (
                        <div className="bg-[#EAF8F2] border border-[#A7F3D0] flex items-center justify-between rounded-xl px-3.5 py-2.5 mb-4">
                          <div className="flex items-center gap-2">
                            <Wallet size={15} className="text-[#0D8A5E]" aria-hidden="true" />
                            <span className="text-xs sm:text-sm text-[#065F46] font-semibold">Số dư ví của bạn:</span>
                          </div>
                          <span className="tabular-nums text-[#065F46] font-bold text-sm sm:text-base">{new Intl.NumberFormat('vi-VN').format(currentUser.balance)}đ</span>
                        </div>
                      )}

                      <p className="text-sm text-[#4B5563] mb-4 bg-[#F6F7F9] border border-[#E2E6ED] p-3.5 rounded-xl leading-relaxed whitespace-pre-wrap">{viewingAcc.description}</p>

                      <div className="grid grid-cols-2 gap-2 mb-4">
                        {viewingAcc.tags.map((tag, i) => (
                          <div key={i} className="bg-[#F6F7F9] border border-[#E2E6ED] p-2.5 rounded-xl text-xs text-[#0D1117] font-medium flex items-center gap-2">
                            <CheckCircle2 size={14} className="text-[#0D8A5E] shrink-0" aria-hidden="true" /> <span className="line-clamp-1">{tag}</span>
                          </div>
                        ))}
                      </div>

                      {hasInstallmentPanel && rentOptionsSection}

                      <div className="hidden md:block mt-auto pt-4">
                        <button type="button" onClick={() => handleBuyAccount(viewingAcc)} className="w-full btn-ember-commerce rounded-full p-3.5 px-5 justify-between">
                          <div className="text-left">
                            <p className="font-bold text-sm">Mua đứt tài khoản</p>
                            <p className="text-xs text-white/85 font-normal">Giao acc ngay, có thông tin TK/MK</p>
                          </div>
                          <span className="tabular-nums text-lg font-bold">{new Intl.NumberFormat('vi-VN').format(viewingAcc.price)}đ</span>
                        </button>
                      </div>
                    </div>

                    {/* Khối Bổ Sung Cột Trái (Mobile Hàng 3 | Desktop Cột 1, Hàng 2 dưới ảnh): Mô phỏng trả góp hoặc Gói thuê */}
                    {hasLeftSecondary && (
                      <div className="bg-[#F6F7F9] md:border-r border-[#E2E6ED] px-3 pb-4 pt-3 md:px-4 md:pb-4 md:pt-1 flex flex-col gap-3 md:col-start-1 md:row-start-2 border-t md:border-t-0">
                        {hasInstallmentPanel && (() => {
                          const minD = installmentPlan.minDownPayment;
                          const maxD = Math.max(minD, Math.floor(installmentPlan.price) - 1);
                          const span = maxD - minD;
                          const sliderStep = span >= 2000000 ? 100000 : span >= 500000 ? 50000 : span >= 100000 ? 10000 : 1000;
                          const quickPercents = [40, 50, 60, 70, 80].filter((pct) => {
                            const amt = Math.round((installmentPlan.price * pct) / 100);
                            return amt > minD && amt <= maxD;
                          });
                          return (
                            <div
                              id="installment-panel"
                              className="bg-white border border-[#E2E6ED] rounded-xl p-3.5 shadow-sm"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-[#E2E6ED]">
                                <h3 className="text-sm font-bold text-[#0D1117] flex items-center gap-2">
                                  <Calendar size={16} className="text-[#0A58CA] shrink-0" aria-hidden="true" />
                                  <span>Mô phỏng &amp; Mua trả góp</span>
                                </h3>
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border tabular-nums ${installmentPlan.monthlyInterestRate === 0
                                    ? 'bg-[#EAF8F2] text-[#065F46] border-[#A7F3D0]'
                                    : 'bg-[#FEF6E6] text-[#8A4B00] border-[#FDE68A]'
                                    }`}
                                >
                                  {installmentPlan.monthlyInterestRate === 0
                                    ? '0% lãi suất'
                                    : `Lãi ${installmentPlan.monthlyInterestRate}%/tháng`}
                                </span>
                              </div>

                              {maxD > minD && (
                                <div className="mb-3 pb-3 border-b border-[#E2E6ED]">
                                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                                    <label htmlFor="installment-downpayment-input" className="text-xs font-semibold text-[#4B5563]">
                                      Mức trả trước (Tối thiểu {formatVnd(minD)})
                                    </label>
                                    <div className="flex items-center gap-1.5">
                                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#EFF6FF] text-[#0A58CA] border border-[#BFDBFE] tabular-nums">
                                        {installmentPlan.downPaymentPercent}% giá nick
                                      </span>
                                      {installmentPlan.isCustomDownPayment && (
                                        <button
                                          type="button"
                                          data-testid="reset-downpayment-btn"
                                          onClick={() => {
                                            setDownPaymentDraft(null);
                                            setCustomInstallmentDownPayment(null);
                                          }}
                                          className="text-[11px] font-semibold text-[#0A58CA] hover:underline"
                                        >
                                          Về tối thiểu
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  <input
                                    type="range"
                                    aria-label="Thanh kéo mức trả trước"
                                    data-testid="installment-downpayment-slider"
                                    min={minD}
                                    max={maxD}
                                    step={sliderStep}
                                    value={installmentPlan.downPayment}
                                    onChange={(e) => {
                                      setDownPaymentDraft(null);
                                      const val = Number(e.target.value);
                                      setCustomInstallmentDownPayment(val > minD ? val : null);
                                    }}
                                    className="w-full accent-[#0A58CA] cursor-pointer my-1"
                                  />

                                  <div className="mt-1.5 space-y-1.5">
                                    <div className="relative w-full">
                                      <input
                                        id="installment-downpayment-input"
                                        data-testid="installment-downpayment-input"
                                        type="number"
                                        inputMode="numeric"
                                        min={minD}
                                        max={maxD}
                                        step={sliderStep}
                                        value={downPaymentDraft !== null ? downPaymentDraft : String(installmentPlan.downPayment)}
                                        onChange={(e) => {
                                          const raw = e.target.value;
                                          setDownPaymentDraft(raw);
                                          if (raw !== '') {
                                            const parsed = Number(raw);
                                            if (Number.isFinite(parsed) && parsed >= minD && parsed <= maxD) {
                                              const rounded = Math.round(parsed);
                                              setCustomInstallmentDownPayment(rounded > minD ? rounded : null);
                                            }
                                          }
                                        }}
                                        onBlur={() => {
                                          if (downPaymentDraft === null) return;
                                          const clamped = clampInstallmentDownPayment(downPaymentDraft, minD, installmentPlan.price);
                                          setCustomInstallmentDownPayment(clamped > minD ? clamped : null);
                                          setDownPaymentDraft(null);
                                        }}
                                        className="input-light w-full px-3 py-1.5 pr-12 min-h-[36px] text-sm font-semibold tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                      />
                                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-[#6B7280] pointer-events-none select-none">
                                        VNĐ
                                      </span>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <button
                                        type="button"
                                        data-testid="downpayment-preset-min"
                                        onClick={() => {
                                          setDownPaymentDraft(null);
                                          setCustomInstallmentDownPayment(null);
                                        }}
                                        className={`min-h-[30px] px-2.5 py-0.5 rounded-full text-[11px] font-semibold border tabular-nums transition-colors duration-150 ${!installmentPlan.isCustomDownPayment
                                          ? 'bg-[#0A58CA] text-white border-[#0A58CA]'
                                          : 'bg-[#F6F7F9] text-[#4B5563] border-[#E2E6ED] hover:border-[#0A58CA]'
                                          }`}
                                      >
                                        Tối thiểu
                                      </button>
                                      {quickPercents.map((pct) => {
                                        const targetAmt = Math.round((installmentPlan.price * pct) / 100);
                                        const isActive = installmentPlan.downPayment === targetAmt;
                                        return (
                                          <button
                                            key={pct}
                                            type="button"
                                            data-testid={`downpayment-preset-${pct}`}
                                            onClick={() => {
                                              setDownPaymentDraft(null);
                                              setCustomInstallmentDownPayment(targetAmt);
                                            }}
                                            className={`min-h-[30px] px-2.5 py-0.5 rounded-full text-[11px] font-semibold border tabular-nums transition-colors duration-150 ${isActive
                                              ? 'bg-[#0A58CA] text-white border-[#0A58CA]'
                                              : 'bg-[#F6F7F9] text-[#4B5563] border-[#E2E6ED] hover:border-[#0A58CA]'
                                              }`}
                                          >
                                            {pct}%
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>

                                  {interestSaved > 0 && (
                                    <p data-testid="installment-interest-saved" className="mt-2 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#EAF8F2] border border-[#A7F3D0] text-[#065F46] text-[11px] font-semibold tabular-nums leading-snug">
                                      <CheckCircle2 size={14} className="shrink-0" aria-hidden="true" />
                                      <span>Tiết kiệm {formatVnd(interestSaved)} tiền lãi so với trả trước tối thiểu</span>
                                    </p>
                                  )}
                                </div>
                              )}

                              <div className="mb-3">
                                <div className="flex items-center justify-between gap-2 mb-1.5">
                                  <label htmlFor="installment-months-select" className="text-xs font-semibold text-[#4B5563]">
                                    Chọn kỳ hạn góp
                                    {installmentPlan.maxMonths <= 12 && (
                                      <span className="font-normal text-[#6B7280] tabular-nums"> (tối đa {installmentPlan.maxMonths}T)</span>
                                    )}
                                  </label>
                                  {installmentPlan.maxMonths <= 12 ? (
                                    <select
                                      id="installment-months-select"
                                      aria-label="Chọn số tháng trả góp"
                                      value={installmentPlan.months}
                                      onChange={(e) => setSelectedInstallmentMonths(clampInstallmentMonths(e.target.value, installmentPlan.maxMonths))}
                                      className="input-light px-2.5 py-1 min-h-[30px] text-xs font-medium tabular-nums cursor-pointer shrink-0"
                                    >
                                      {Array.from({ length: installmentPlan.maxMonths }, (_, i) => i + 1).map((m) => (
                                        <option key={m} value={m}>
                                          Góp {m} tháng
                                        </option>
                                      ))}
                                    </select>
                                  ) : (
                                    <span className="tabular-nums text-xs text-[#6B7280]">
                                      Tối đa {installmentPlan.maxMonths} tháng
                                    </span>
                                  )}
                                </div>

                                {installmentPlan.maxMonths <= 12 ? (
                                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Chọn nhanh kỳ hạn trả góp">
                                    {Array.from({ length: installmentPlan.maxMonths }, (_, i) => i + 1).map((m) => {
                                      const isSelected = installmentPlan.months === m;
                                      return (
                                        <button
                                          key={m}
                                          type="button"
                                          data-testid={`installment-month-pill-${m}`}
                                          aria-pressed={isSelected}
                                          onClick={() => setSelectedInstallmentMonths(m)}
                                          className={`min-h-[32px] px-3 py-1 rounded-full text-xs font-semibold border tabular-nums active:scale-[0.96] transition-[background-color,border-color,color,transform] duration-150 ${isSelected
                                            ? 'bg-[#0A58CA] text-white border-[#0A58CA]'
                                            : 'bg-[#F6F7F9] text-[#0D1117] border-[#E2E6ED] hover:border-[#0A58CA]'
                                            }`}
                                        >
                                          {m} tháng
                                        </button>
                                      );
                                    })}
                                  </div>
                                ) : (
                                  <select
                                    id="installment-months-select"
                                    aria-label="Chọn số tháng trả góp"
                                    value={installmentPlan.months}
                                    onChange={(e) => setSelectedInstallmentMonths(clampInstallmentMonths(e.target.value, installmentPlan.maxMonths))}
                                    className="input-light w-full px-3 py-2 min-h-[38px] text-xs sm:text-sm font-medium tabular-nums cursor-pointer"
                                  >
                                    {Array.from({ length: installmentPlan.maxMonths }, (_, i) => i + 1).map((m) => (
                                      <option key={m} value={m}>
                                        Góp {m} tháng
                                      </option>
                                    ))}
                                  </select>
                                )}
                              </div>

                              <div className="bg-[#F6F7F9] border border-[#E2E6ED] rounded-xl overflow-hidden tabular-nums">
                                <div className="px-3 py-2 bg-[#EFF6FF]/60 border-b border-[#E2E6ED] flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-[#0D1117]">Góp mỗi tháng ({installmentPlan.months} tháng)</span>
                                  <span data-testid="installment-monthly-payment" className="font-bold text-sm sm:text-[15px] text-[#0A58CA] whitespace-nowrap">
                                    {formatVnd(installmentPlan.monthlyPayment)}/tháng
                                  </span>
                                </div>
                                <div className="grid grid-cols-2 divide-x divide-[#E2E6ED] border-b border-[#E2E6ED]">
                                  <div className="px-3 py-2 min-w-0">
                                    <p className="text-[11px] text-[#6B7280] leading-tight">
                                      Trả trước ({installmentPlan.isCustomDownPayment ? `${installmentPlan.downPaymentPercent}%` : (installmentPlan.downPaymentType === 'percent' ? `${installmentPlan.downPaymentValue}%` : 'Tối thiểu')})
                                    </p>
                                    <p data-testid="installment-downpayment-amount" className="text-xs sm:text-[13px] font-semibold text-[#0D1117] mt-0.5 truncate">
                                      {formatVnd(installmentPlan.downPayment)}
                                    </p>
                                  </div>
                                  <div className="px-3 py-2 min-w-0">
                                    <p className="text-[11px] text-[#6B7280] leading-tight truncate">Số tiền còn lại</p>
                                    <p className="text-xs sm:text-[13px] font-semibold text-[#0D1117] mt-0.5 truncate">
                                      {formatVnd(installmentPlan.remainingPrincipal)}
                                    </p>
                                  </div>
                                </div>
                                <div className="grid grid-cols-2 divide-x divide-[#E2E6ED]">
                                  <div className="px-3 py-2 min-w-0">
                                    <p className="text-[11px] text-[#6B7280] leading-tight truncate">Tổng tiền lãi</p>
                                    <p className="text-xs sm:text-[13px] font-semibold text-[#0D1117] mt-0.5 truncate">
                                      {formatVnd(installmentPlan.totalInterest)}
                                    </p>
                                  </div>
                                  <div className="px-3 py-2 min-w-0">
                                    <p className="text-[11px] text-[#6B7280] leading-tight truncate">Tổng chi phí dự kiến</p>
                                    <p data-testid="installment-total-payable" className="text-xs sm:text-[13px] font-bold text-[#0D1117] mt-0.5 truncate">
                                      {formatVnd(installmentPlan.totalPayable)}
                                    </p>
                                  </div>
                                </div>
                              </div>

                              <div className="mt-2.5">
                                <button
                                  type="button"
                                  data-testid="toggle-installment-schedule"
                                  aria-expanded={showInstallmentSchedule}
                                  onClick={() => setShowInstallmentSchedule((prev) => !prev)}
                                  className="w-full min-h-[36px] px-3 py-1.5 rounded-xl bg-[#F6F7F9] border border-[#E2E6ED] hover:border-[#0A58CA] text-xs font-semibold text-[#0D1117] flex items-center justify-between gap-2 transition-colors duration-150"
                                >
                                  <span className="flex items-center gap-1.5">
                                    <Clock size={14} className="text-[#0A58CA] shrink-0" aria-hidden="true" />
                                    <span>Xem lịch đóng tiền từng tháng ({installmentPlan.months} kỳ)</span>
                                  </span>
                                  {showInstallmentSchedule ? (
                                    <ChevronUp size={15} className="text-[#0A58CA] shrink-0" aria-hidden="true" />
                                  ) : (
                                    <ChevronDown size={15} className="text-[#6B7280] shrink-0" aria-hidden="true" />
                                  )}
                                </button>

                                {showInstallmentSchedule && (
                                  <div
                                    data-testid="installment-schedule-table"
                                    className="mt-2 bg-white border border-[#E2E6ED] rounded-xl overflow-hidden"
                                  >
                                    <div className="px-3 py-2 bg-[#EEF1F5] border-b border-[#E2E6ED] flex items-center justify-between gap-2 text-xs font-semibold text-[#0D1117] tabular-nums">
                                      <span>Hôm nay (Trả trước)</span>
                                      <span className="text-[#0D8A5E] shrink-0">{formatVnd(installmentPlan.downPayment)}</span>
                                    </div>
                                    <div className="divide-y divide-[#EEF1F5] max-h-56 overflow-y-auto custom-scrollbar">
                                      {installmentSchedule.map((row) => (
                                        <div
                                          key={row.period}
                                          data-testid="installment-schedule-row"
                                          className="px-3 py-2 flex items-center justify-between gap-3 hover:bg-[#F6F7F9] transition-colors duration-150"
                                        >
                                          <div className="min-w-0">
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                              <span className="text-xs font-bold text-[#0D1117]">Kỳ {row.period}</span>
                                              <span className="text-[11px] text-[#6B7280] tabular-nums">· {row.dueDateLabel}</span>
                                            </div>
                                            <div className="text-[11px] text-[#4B5563] tabular-nums mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                              <span>Gốc {formatVnd(row.principal)}</span>
                                              {row.interest > 0 ? (
                                                <span className="text-[#D9820B]">+ Lãi {formatVnd(row.interest)}</span>
                                              ) : (
                                                <span className="text-[#0D8A5E]">· 0đ lãi</span>
                                              )}
                                            </div>
                                          </div>
                                          <div className="text-right shrink-0 tabular-nums">
                                            <p className="text-xs sm:text-[13px] font-bold text-[#0A58CA] leading-tight">
                                              {formatVnd(row.total)}
                                            </p>
                                            <p className="text-[11px] text-[#6B7280] leading-tight mt-0.5">
                                              {row.remainingBalance === 0 ? 'Tất toán' : `Còn ${formatVnd(row.remainingBalance)}`}
                                            </p>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>

                              <button
                                type="button"
                                data-testid="open-installment-order-btn"
                                onClick={() => {
                                  if (!currentUser) return requireAuth('login');
                                  setInstallmentModalData({ acc: viewingAcc, plan: installmentPlan });
                                }}
                                className="w-full btn-royal-primary rounded-full min-h-[42px] mt-2.5 text-sm"
                              >
                                Đăng ký mua trả góp ({installmentPlan.months} tháng)
                              </button>
                            </div>
                          );
                        })()}
                        {!hasInstallmentPanel && rentOptionsSection}
                      </div>
                    )}
                  </div>

                  {/* Nút Mua Đứt Tự Động Dock Vào Cuối Content (Dùng Sticky) */}
                  <div className="md:hidden sticky bottom-0 w-full p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 bg-white border-t border-[#E2E6ED] rounded-none md:rounded-b-2xl flex items-center gap-2 mt-auto">
                    <button type="button" onClick={() => handleBuyAccount(viewingAcc)} className="flex-1 min-w-0 btn-ember-commerce rounded-full px-3.5 py-2.5 min-h-[44px] justify-between">
                      <div className="text-left min-w-0">
                        <p className="font-bold text-sm truncate">Mua đứt ngay</p>
                        <p className="text-[11px] text-white/85 font-normal truncate">Giao ngay, có TK/MK</p>
                      </div>
                      <span className="tabular-nums text-sm sm:text-base font-bold shrink-0">{new Intl.NumberFormat('vi-VN').format(viewingAcc.price)}đ</span>
                    </button>
                    {installmentAvailable && installmentPlan?.valid && (
                      <button
                        type="button"
                        onClick={() => document.getElementById('installment-panel')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                        className="shrink-0 btn-royal-primary rounded-full px-4 py-2.5 min-h-[44px] text-xs whitespace-nowrap"
                      >
                        Trả góp
                      </button>
                    )}
                  </div>
                </div>
              </div>
          );
        })()}
        {/* MODAL QUY ĐỊNH THUÊ NICK TỪ ADMIN */}
        {showRentRules && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-4 bg-[#0B0D11]/70">
            <div className="w-full max-w-lg bg-white border border-[#E2E6ED] rounded-2xl modal-enter overflow-hidden max-h-[90dvh] flex flex-col shadow-2xl text-[#0D1117]">
              <div className="px-5 py-3.5 border-b border-[#E2E6ED] flex justify-between items-center bg-[#F6F7F9] shrink-0">
                <h3 className="text-base font-bold text-[#0D1117] flex items-center gap-2"><AlertCircle size={18} className="text-[#C81B3A]" aria-hidden="true" /> Quy định thuê nick</h3>
                <button type="button" onClick={() => setShowRentRules(null)} aria-label="Đóng" className="w-8 h-8 flex items-center justify-center text-[#4B5563] hover:text-[#0D1117] bg-[#EEF1F5] hover:bg-[#E2E6ED] rounded-lg transition-colors duration-150"><X size={16} aria-hidden="true" /></button>
              </div>
              <div className="p-5 sm:p-6 overflow-y-auto custom-scrollbar">
                <h4 className="text-base font-bold text-[#0D1117] mb-4 text-center">Vui lòng đọc kỹ quy định trước khi thuê</h4>

                <div className="space-y-3 text-sm text-[#4B5563] mb-5 bg-[#F6F7F9] border border-[#E2E6ED] p-4 rounded-xl">
                  <div className="flex gap-3 items-start">
                    <span className="w-6 h-6 rounded-full bg-[#D9820B] text-white flex items-center justify-center tabular-nums font-bold shrink-0 text-xs mt-0.5">1</span>
                    <p><strong className="text-[#0D1117]">Bắt buộc cọc tối thiểu <span className="tabular-nums">1.000.000đ</span> + CCCD &amp; ảnh mặt người thuê</strong><span className="text-[#6B7280] text-xs mt-0.5 block">Gói thuê không bảo lưu giờ dư khi nghỉ sớm. Chỉ hoàn cọc sau 5 ngày kể từ lần thuê cuối cùng khi kiểm tra tài khoản nguyên vẹn.</span></p>
                  </div>
                  <div className="flex gap-3 items-start">
                    <span className="w-6 h-6 rounded-full bg-[#C81B3A] text-white flex items-center justify-center tabular-nums font-bold shrink-0 text-xs mt-0.5">2</span>
                    <p><strong className="text-[#C81B3A]">Tuyệt đối không sử dụng Hack / Phần mềm thứ 3 (PMT3)</strong><span className="text-[#6B7280] text-xs mt-0.5 block">Nghiêm cấm mọi hành vi gian lận, dùng mod, tool hoặc phần mềm can thiệp game. Phát hiện vi phạm sẽ thu hồi acc ngay lập tức và xử lý phạt cọc.</span></p>
                  </div>
                  <div className="flex gap-3 items-start">
                    <span className="w-6 h-6 rounded-full bg-[#C81B3A] text-white flex items-center justify-center tabular-nums font-bold shrink-0 text-xs mt-0.5">3</span>
                    <p><strong className="text-[#C81B3A]">Không gây mất tài nguyên trong tài khoản</strong><span className="text-[#6B7280] text-xs mt-0.5 block">Mọi hành vi tiêu xài, xóa, chuyển hoặc làm thất thoát tài nguyên acc sẽ căn cứ phạt cọc theo giá thị trường.</span></p>
                  </div>
                  <div className="flex gap-3 items-start">
                    <span className="w-6 h-6 rounded-full bg-[#0D8A5E] text-white flex items-center justify-center tabular-nums font-bold shrink-0 text-xs mt-0.5">4</span>
                    <p><strong className="text-[#065F46]">Cần hỗ trợ chi tiết hãy liên hệ Admin qua Zalo/Facebook/Hộp thư.</strong></p>
                  </div>
                </div>

                <label className="bg-[#F6F7F9] border border-[#E2E6ED] hover:border-[#0A58CA]/40 flex items-center gap-3 p-3.5 rounded-xl cursor-pointer transition-colors duration-150 mb-5">
                  <input type="checkbox" checked={isRulesAccepted} onChange={(e) => setIsRulesAccepted(e.target.checked)} className="w-4 h-4 accent-[#0A58CA] cursor-pointer rounded shrink-0" />
                  <span className="text-sm font-semibold text-[#0D1117]">Tôi đã đọc kỹ quy định &amp; chấp hành theo</span>
                </label>

                <button
                  type="button"
                  disabled={!isRulesAccepted}
                  onClick={() => {
                    resetRentKycPhotos();
                    setRentModalData({ acc: showRentRules.acc, opt: showRentRules.opt });
                    setShowRentRules(null);
                  }}
                  className="w-full btn-royal-primary rounded-full text-sm"
                >
                  OK, đã hiểu
                </button>
              </div>
            </div>
          </div>
        )}
        {/* Modal Thủ tục Thuê (Bắt buộc cọc tối thiểu 1tr + CCCD & ảnh mặt, không bảo lưu giờ dư) */}
        {rentModalData && (() => {
          const MIN_RENT_DEPOSIT = 1000000;
          const configuredRentDeposit = Number(getGameInfo(rentModalData.acc?.game).rentDeposit) || Number(rentModalData.acc?.rentDeposit) || MIN_RENT_DEPOSIT;
          const depositAmount = Math.max(MIN_RENT_DEPOSIT, configuredRentDeposit);
          const totalRentCost = rentModalData.opt.price + depositAmount;

          return (
            <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-[#0B0D11]/70">
              <div className="w-full max-w-lg bg-white border border-[#E2E6ED] rounded-2xl modal-enter overflow-hidden max-h-[90dvh] flex flex-col shadow-2xl text-[#0D1117]">
                <div className="px-5 py-3.5 border-b border-[#E2E6ED] flex justify-between items-center bg-[#F6F7F9] shrink-0">
                  <h3 className="text-base font-bold text-[#0D1117] flex items-center gap-2"><Clock size={16} className="text-[#0A58CA]" aria-hidden="true" /> Thủ tục thuê Nick</h3>
                  <button type="button" disabled={isSubmittingRent} onClick={() => { resetRentKycPhotos(); setRentModalData(null); }} aria-label="Đóng" className="w-8 h-8 flex items-center justify-center text-[#4B5563] hover:text-[#0D1117] bg-[#EEF1F5] hover:bg-[#E2E6ED] rounded-lg transition-colors duration-150 disabled:opacity-50"><X size={16} aria-hidden="true" /></button>
                </div>

                <div className="p-5 sm:p-6 overflow-y-auto custom-scrollbar flex-1">
                  <div className="text-sm text-[#4B5563] mb-4 bg-[#F6F7F9] border border-[#E2E6ED] p-3.5 rounded-xl leading-relaxed">
                    Đang thuê nick <strong className="tabular-nums text-[#0D1117]">#{rentModalData.acc.code}</strong> gói <strong className="text-[#0D1117]">{rentModalData.opt.time}</strong>
                    {rentModalData.opt.bonusTime && <strong className="text-[#065F46] ml-1">(+ Tặng {rentModalData.opt.bonusTime})</strong>}<br />
                    Phí thuê (không bảo lưu giờ dư): <strong className="tabular-nums text-[#0D1117]">{new Intl.NumberFormat('vi-VN').format(rentModalData.opt.price)}đ</strong><br />
                    Tiền cọc bắt buộc (chỉ hoàn sau 5 ngày kể từ lần thuê cuối cùng): <strong className="tabular-nums text-[#8A4B00]">+{new Intl.NumberFormat('vi-VN').format(depositAmount)}đ</strong>
                  </div>

                  <form onSubmit={(e) => {
                    e.preventDefault();
                    if (!currentUser.is_email_verified) return showToast("Vui lòng vào mục Cá nhân để xác thực Email trước khi thanh toán!", "error");
                    if (isProcessingActionRef.current || isSubmittingRent) return;

                    const targetForm = e.target;
                    const capturedPhone = (targetForm.phone?.value || '').trim();
                    const capturedContact = (targetForm.contactChannel?.value || '').trim();

                    if (!rentFacePhoto?.file || !rentCccdPhoto?.file) {
                      return showToast("Vui lòng tải đủ ảnh khuôn mặt và ảnh CCCD trước khi đặt thuê!", "error");
                    }
                    if (!isValidVnPhone(capturedPhone)) {
                      return showToast("Số điện thoại phải bắt đầu bằng số 0 và gồm 10-11 chữ số!", "error");
                    }
                    if (!capturedContact) {
                      return showToast("Vui lòng nhập SĐT Zalo hoặc Link Facebook để Admin liên hệ cấp TK/MK!", "error");
                    }

                    const alreadyRenting = accountsDb.find(a => a.currentRenterId === currentUser.id && a.rentedUntil && a.rentedUntil > Date.now());
                    if (alreadyRenting) {
                      return showToast(`Bạn đang thuê nick mã #${alreadyRenting.code} rồi! Vui lòng đợi hết phiên thuê hiện tại trước khi thuê nick mới.`, 'error');
                    }

                    const { acc, opt } = rentModalData;
                    const rentPartFromMain = opt.price;
                    const depositFromMain = depositAmount;
                    const totalCostFromMain = rentPartFromMain + depositFromMain;

                    if (currentUser.balance < totalCostFromMain) {
                      return showToast(`Số dư không đủ! Cần ${new Intl.NumberFormat('vi-VN').format(totalCostFromMain)}đ (gồm tiền thuê + cọc ${new Intl.NumberFormat('vi-VN').format(depositFromMain)}đ).`, 'error');
                    }

                    isProcessingActionRef.current = true;
                    setIsSubmittingRent(true);

                    const processRent = async () => {
                      try {
                        const rentReqId = `RNT${Date.now()}`;

                        // 1. Gửi ảnh khuôn mặt & ảnh CCCD về Telegram Admin (0 MB R2/DB) trước khi trừ tiền
                        let kycUpload;
                        try {
                          kycUpload = await uploadRentKycPhotosToTelegram(
                            rentFacePhoto.file,
                            rentCccdPhoto.file,
                            {
                              rentReqId,
                              userName: currentUser.name || currentUser.phone || 'Khách hàng',
                              phone: capturedPhone,
                              contactChannel: capturedContact,
                              accCode: acc.code,
                              time: opt.time,
                              depositAmount: depositFromMain
                            }
                          );
                        } catch (uploadErr) {
                          return showToast(uploadErr?.message || 'Lỗi gửi ảnh xác minh! Vui lòng thử lại.', 'error');
                        }

                        // 2. Tính số dư & tạo lịch sử giao dịch
                        const newBalance = currentUser.balance - totalCostFromMain;
                        const txs = [
                          {
                            id: `TX${Date.now()}1`, user: currentUser.name,
                            action: `Thuê nick ${acc.code} (${opt.time})`,
                            amount: rentPartFromMain,
                            date: new Date().toLocaleDateString('vi-VN') + ' ' + new Date().toLocaleTimeString('vi-VN'),
                            status: 'Thành công', type: 'rent_acc',
                            accDetails: { balanceAfter: newBalance }
                          }
                        ];

                        if (depositFromMain > 0) {
                          txs.push({
                            id: `TX${Date.now()}3`, user: currentUser.name,
                            action: `Cọc thuê nick ${acc.code}`,
                            amount: depositFromMain,
                            date: new Date().toLocaleDateString('vi-VN') + ' ' + new Date().toLocaleTimeString('vi-VN'),
                            status: 'Đang giữ cọc', type: 'deposit_hold',
                            accDetails: { balanceAfter: newBalance }
                          });
                        }

                        // 3. GỌI RPC TRỪ TIỀN VÀ GHI LỊCH SỬ AN TOÀN
                        const { data: rpcData, error: rpcError } = await supabase.rpc('rpc_client_spend', {
                          p_amount: totalCostFromMain,
                          p_fund_amount: 0,
                          p_tx_data: txs
                        });

                        if (rpcError || !rpcData?.success) {
                          return showToast(rpcError?.message || rpcData?.message || 'Lỗi thanh toán thuê nick!', 'error');
                        }

                        // 4. GỬI ĐƠN THUÊ LÊN HỆ THỐNG (100% DUYỆT TAY BỞI ADMIN)
                        const newRentReq = {
                          id: rentReqId,
                          user: currentUser.name,
                          userId: currentUser.id,
                          accCode: acc.code,
                          time: opt.time,
                          status: 'Chờ xử lý',
                          date: new Date().toLocaleDateString('vi-VN') + ' ' + new Date().toLocaleTimeString('vi-VN'),
                          info: {
                            bonusTime: opt.bonusTime || '',
                            kycMethod: 'manual_admin_kyc',
                            kycStorage: 'telegram',
                            facePhotoKey: kycUpload.faceFileId,
                            cccdPhotoKey: kycUpload.cccdFileId,
                            telegramMessageIds: kycUpload.messageIds,
                            phone: capturedPhone,
                            contactChannel: capturedContact,
                            depositAmount: depositFromMain,
                            paidFromFund: 0,
                            paidFromMain: rentPartFromMain
                          }
                        };

                        const { data: rentData, error: rentError } = await supabase.from('rent_requests').insert([newRentReq]).select();

                        if (rentError) return showToast("Lỗi gửi đơn: " + rentError.message, 'error');

                        // 5. CẬP NHẬT GIAO DIỆN & ĐÓNG CỬA SỔ
                        if (rentData) {
                          const updatedUser = {
                            ...currentUser,
                            balance: newBalance
                          };
                          setCurrentUser(updatedUser);
                          localStorage.setItem('shop_cached_user', JSON.stringify(updatedUser));

                          setRentRequests([rentData[0], ...rentRequests]);
                          setTransactionsDb(prev => [...txs, ...prev]);

                          resetRentKycPhotos();
                          setRentModalData(null);
                          setViewingAcc(null);

                          showToast("Đã gửi đơn thuê & ảnh xác minh! Chờ Admin duyệt tay và liên hệ Zalo/Facebook cấp TK/MK.", "success");
                          sendAdminAlert('THUÊ NICK', `Khách ${currentUser.name} (${capturedPhone}) thuê nick #${acc.code} · Cọc ${new Intl.NumberFormat('vi-VN').format(depositFromMain)}đ · Ảnh mặt & CCCD đã gửi về Telegram · Zalo/FB: ${capturedContact}`);

                          setTimeout(() => {
                            setCurrentView('lichsu');
                          }, 1000);
                        }
                      } finally {
                        isProcessingActionRef.current = false;
                        setIsSubmittingRent(false);
                      }
                    };

                    processRent();
                  }} className="space-y-4">

                    {/* XÁC MINH & TIỀN CỌC BẮT BUỘC */}
                    <div className="bg-[#F6F7F9] border border-[#E2E6ED] p-4 rounded-xl space-y-3">
                      <h4 className="text-sm font-bold text-[#0D1117] flex items-center gap-2">
                        <ShieldCheck size={15} className="text-[#D9820B] shrink-0" aria-hidden="true" />
                        <span>Cọc bắt buộc &amp; Xác minh danh tính</span>
                      </h4>

                      <div className="text-xs text-[#8A4B00] bg-[#FEF6E6] p-3 rounded-xl border border-[#FDE68A] leading-relaxed space-y-1">
                        <p>
                          • Hệ thống tạm giữ tiền cọc tối thiểu <strong className="tabular-nums">{new Intl.NumberFormat('vi-VN').format(depositAmount)}đ</strong> từ số dư ví (chỉ hoàn cọc sau 5 ngày kể từ lần thuê cuối cùng khi tài khoản nguyên vẹn).
                        </p>
                        <p>
                          • Toàn bộ đơn thuê đều do <strong>Admin duyệt tay</strong> (không ngoại lệ, không phê duyệt trước). Vui lòng tải đủ <strong>ảnh khuôn mặt</strong> và <strong>ảnh CCCD</strong> ở mỗi lần thuê.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {/* Ô 1: ẢNH KHUÔN MẶT */}
                        <div className="bg-white border border-[#E2E6ED] rounded-xl p-3 flex flex-col">
                          <span className="text-xs font-semibold text-[#0D1117] mb-2 flex items-center gap-1.5">
                            <Camera size={13} className="text-[#0A58CA] shrink-0" aria-hidden="true" />
                            <span>Ảnh khuôn mặt *</span>
                          </span>
                          <input
                            id="rent-face-file"
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) handleSelectRentKycFile(f, 'face');
                              e.target.value = '';
                            }}
                          />
                          {rentFacePhoto ? (
                            <div className="space-y-2">
                              <div className="relative rounded-lg overflow-hidden img-outline-light bg-[#EEF1F5]">
                                <img src={rentFacePhoto.previewUrl} alt="Ảnh khuôn mặt" className="w-full h-28 object-cover block" />
                                <button
                                  type="button"
                                  aria-label="Xóa ảnh khuôn mặt"
                                  onClick={() => {
                                    if (rentFacePhoto?.previewUrl) URL.revokeObjectURL(rentFacePhoto.previewUrl);
                                    setRentFacePhoto(null);
                                  }}
                                  className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-[#0B0D11]/80 text-white flex items-center justify-center hover:bg-[#C81B3A] transition-colors duration-150"
                                >
                                  <X size={13} aria-hidden="true" />
                                </button>
                              </div>
                              <label htmlFor="rent-face-file" className="block text-center text-[11px] font-semibold text-[#0A58CA] hover:underline cursor-pointer">
                                Đổi ảnh khuôn mặt
                              </label>
                            </div>
                          ) : (
                            <label
                              htmlFor="rent-face-file"
                              className="flex-1 min-h-[116px] border border-dashed border-[#CBD5E1] hover:border-[#0A58CA] bg-[#F6F7F9] hover:bg-[#EFF6FF] rounded-lg p-3 flex flex-col items-center justify-center text-center gap-1.5 cursor-pointer transition-colors duration-150"
                            >
                              <Upload size={18} className="text-[#0A58CA]" aria-hidden="true" />
                              <span className="text-xs font-semibold text-[#0D1117]">Tải ảnh khuôn mặt</span>
                              <span className="text-[11px] text-[#6B7280]">Chụp rõ mặt người thuê</span>
                            </label>
                          )}
                        </div>

                        {/* Ô 2: ẢNH CCCD */}
                        <div className="bg-white border border-[#E2E6ED] rounded-xl p-3 flex flex-col">
                          <span className="text-xs font-semibold text-[#0D1117] mb-2 flex items-center gap-1.5">
                            <ImageIcon size={13} className="text-[#0D8A5E] shrink-0" aria-hidden="true" />
                            <span>Ảnh CCCD *</span>
                          </span>
                          <input
                            id="rent-cccd-file"
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) handleSelectRentKycFile(f, 'cccd');
                              e.target.value = '';
                            }}
                          />
                          {rentCccdPhoto ? (
                            <div className="space-y-2">
                              <div className="relative rounded-lg overflow-hidden img-outline-light bg-[#EEF1F5]">
                                <img src={rentCccdPhoto.previewUrl} alt="Ảnh CCCD" className="w-full h-28 object-cover block" />
                                <button
                                  type="button"
                                  aria-label="Xóa ảnh CCCD"
                                  onClick={() => {
                                    if (rentCccdPhoto?.previewUrl) URL.revokeObjectURL(rentCccdPhoto.previewUrl);
                                    setRentCccdPhoto(null);
                                  }}
                                  className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-[#0B0D11]/80 text-white flex items-center justify-center hover:bg-[#C81B3A] transition-colors duration-150"
                                >
                                  <X size={13} aria-hidden="true" />
                                </button>
                              </div>
                              <label htmlFor="rent-cccd-file" className="block text-center text-[11px] font-semibold text-[#0A58CA] hover:underline cursor-pointer">
                                Đổi ảnh CCCD
                              </label>
                            </div>
                          ) : (
                            <label
                              htmlFor="rent-cccd-file"
                              className="flex-1 min-h-[116px] border border-dashed border-[#CBD5E1] hover:border-[#0D8A5E] bg-[#F6F7F9] hover:bg-[#EAF8F2] rounded-lg p-3 flex flex-col items-center justify-center text-center gap-1.5 cursor-pointer transition-colors duration-150"
                            >
                              <Upload size={18} className="text-[#0D8A5E]" aria-hidden="true" />
                              <span className="text-xs font-semibold text-[#0D1117]">Tải ảnh CCCD</span>
                              <span className="text-[11px] text-[#6B7280]">Chụp rõ thông tin CCCD</span>
                            </label>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* THÔNG TIN LIÊN HỆ NHẬN NICK */}
                    <div className="bg-[#F6F7F9] border border-[#E2E6ED] p-4 rounded-xl space-y-3">
                      <h4 className="text-sm font-bold text-[#0D1117] flex items-center gap-2">
                        <Phone size={15} className="text-[#0A58CA] shrink-0" aria-hidden="true" />
                        <span>Thông tin liên hệ nhận nick</span>
                      </h4>

                      <div>
                        <label htmlFor="rent-phone" className="block text-xs font-semibold text-[#0D1117] mb-1">SĐT liên hệ *</label>
                        <input
                          id="rent-phone"
                          name="phone"
                          type="tel"
                          inputMode="tel"
                          pattern="0[0-9]{9,10}"
                          maxLength="11"
                          onInput={enforcePhoneZeroInput}
                          defaultValue={currentUser?.phone || ''}
                          placeholder="0912345678…"
                          title="Số điện thoại phải bắt đầu bằng số 0 và gồm 10-11 chữ số"
                          className="input-light w-full p-2.5 text-sm tabular-nums"
                          required
                        />
                      </div>

                      <div>
                        <label htmlFor="rent-contact-channel" className="block text-xs font-semibold text-[#0D1117] mb-1">Zalo hoặc Facebook nhận TK/MK *</label>
                        <input
                          id="rent-contact-channel"
                          name="contactChannel"
                          placeholder="Nhập SĐT Zalo hoặc Link Facebook để Admin liên hệ cấp TK/MK…"
                          className="input-light w-full p-2.5 text-sm"
                          required
                        />
                      </div>
                    </div>

                    <button type="submit" disabled={isSubmittingRent} className="w-full btn-royal-primary rounded-full mt-2 text-sm disabled:opacity-60">
                      {isSubmittingRent ? (
                        <>
                          <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                          <span>Đang tải ảnh &amp; xử lý…</span>
                        </>
                      ) : (
                        <>
                          Thanh toán &amp; Đặt cọc <span className="tabular-nums">{new Intl.NumberFormat('vi-VN').format(totalRentCost)}đ</span>
                        </>
                      )}
                    </button>
                  </form>
                </div>
              </div>
            </div>
          );
        })()}
        {/* MODAL XÁC NHẬN ĐĂNG KÝ MUA TRẢ GÓP */}
        {installmentModalData && (() => {
          const { acc: modalAcc, plan: modalPlan } = installmentModalData;
          return (
            <div className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4 bg-[#0B0D11]/70">
              <div className="w-full max-w-lg bg-white border border-[#E2E6ED] rounded-2xl modal-enter overflow-hidden max-h-[90dvh] flex flex-col shadow-2xl text-[#0D1117]">
                <div className="px-5 py-3.5 border-b border-[#E2E6ED] flex justify-between items-center bg-[#F6F7F9] shrink-0">
                  <h3 className="text-base font-bold text-[#0D1117] flex items-center gap-2">
                    <Calendar size={16} className="text-[#0A58CA]" aria-hidden="true" />
                    <span>Xác nhận đăng ký trả góp</span>
                  </h3>
                  <button
                    type="button"
                    disabled={isGlobalProcessing}
                    onClick={() => setInstallmentModalData(null)}
                    aria-label="Đóng"
                    className="w-8 h-8 flex items-center justify-center text-[#4B5563] hover:text-[#0D1117] bg-[#EEF1F5] hover:bg-[#E2E6ED] rounded-lg transition-colors duration-150 disabled:opacity-50"
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                </div>

                <div className="p-5 sm:p-6 overflow-y-auto custom-scrollbar flex-1">
                  <div className="bg-[#F6F7F9] border border-[#E2E6ED] rounded-xl p-3.5 mb-4 space-y-1.5 text-xs sm:text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="tabular-nums bg-[#EEF1F5] text-[#0D1117] border border-[#E2E6ED] text-xs font-semibold px-2 py-0.5 rounded-full">
                        #{modalAcc.code}
                      </span>
                      <span className="font-bold text-[#0D1117] break-words">{modalAcc.title}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 pt-2 mt-2 border-t border-[#E2E6ED] text-xs tabular-nums">
                      <div>
                        <span className="text-[#6B7280] block">Kỳ hạn</span>
                        <strong className="text-[#0D1117]">{modalPlan.months} tháng</strong>
                      </div>
                      <div>
                        <span className="text-[#6B7280] block">Trả trước ({modalPlan.downPaymentPercent}%)</span>
                        <strong className="text-[#0D1117]">{formatVnd(modalPlan.downPayment)}</strong>
                      </div>
                      <div>
                        <span className="text-[#6B7280] block">Còn lại</span>
                        <strong className="text-[#0D1117]">{formatVnd(modalPlan.remainingPrincipal)}</strong>
                      </div>
                      <div>
                        <span className="text-[#6B7280] block">Góp mỗi tháng</span>
                        <strong className="text-[#0A58CA] dark:text-[#60A5FA]">{formatVnd(modalPlan.monthlyPayment)}/tháng</strong>
                      </div>
                      <div className="col-span-2 pt-1 border-t border-[#E2E6ED] flex items-center justify-between">
                        <span className="text-[#4B5563] font-medium">Tổng dự kiến</span>
                        <strong className="text-[#0D1117] text-sm">{formatVnd(modalPlan.totalPayable)}</strong>
                      </div>
                    </div>
                  </div>

                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!currentUser) return requireAuth('login');
                      if (isProcessingActionRef.current || isGlobalProcessing) return;

                      const capturedPhone = (e.target.phone?.value || '').trim();
                      const capturedContact = (e.target.contactChannel?.value || '').trim();
                      const capturedNote = (e.target.note?.value || '').trim();

                      if (!isValidVnPhone(capturedPhone)) {
                        return showToast('Số điện thoại phải bắt đầu bằng số 0 và gồm 10-11 chữ số!', 'error');
                      }

                      const liveAcc = accountsDb.find(a => a.id === modalAcc.id);
                      if (!liveAcc || liveAcc.is_sold || (liveAcc.stock !== undefined && Number(liveAcc.stock) <= 0) || !isInstallmentAvailable(liveAcc)) {
                        return showToast('Tài khoản này không còn khả dụng để mua trả góp!', 'error');
                      }

                      const hasPendingDuplicate = rentRequests.some(
                        r =>
                          r.userId === currentUser.id &&
                          r.info?.orderType === 'installment' &&
                          r.status === 'Chờ xử lý' &&
                          (r.info?.accId === liveAcc.id || r.accCode === liveAcc.code)
                      );
                      if (hasPendingDuplicate) {
                        return showToast('Bạn đã gửi yêu cầu trả góp cho nick này và đơn đang chờ xử lý.', 'error');
                      }

                      const livePlan = calculateInstallmentPlan(liveAcc, modalPlan.months, modalPlan.downPayment);
                      if (!livePlan?.valid) {
                        return showToast(livePlan?.error || 'Cấu hình trả góp của tài khoản không hợp lệ!', 'error');
                      }

                      isProcessingActionRef.current = true;
                      setIsGlobalProcessing(true);
                      try {
                        const newInstallmentReq = {
                          id: `INS${Date.now()}`,
                          user: currentUser.name,
                          userId: currentUser.id,
                          accCode: liveAcc.code,
                          time: `Trả góp ${livePlan.months} tháng`,
                          status: 'Chờ xử lý',
                          date: new Date().toLocaleDateString('vi-VN') + ' ' + new Date().toLocaleTimeString('vi-VN'),
                          info: {
                            orderType: 'installment',
                            accId: liveAcc.id,
                            accTitle: liveAcc.title,
                            accPrice: livePlan.price,
                            downPaymentType: livePlan.downPaymentType,
                            downPaymentValue: livePlan.downPaymentValue,
                            downPaymentAmount: livePlan.downPayment,
                            downPaymentPercent: livePlan.downPaymentPercent,
                            isCustomDownPayment: livePlan.isCustomDownPayment,
                            remainingAmount: livePlan.remainingPrincipal,
                            months: livePlan.months,
                            monthlyInterestRate: livePlan.monthlyInterestRate,
                            monthlyPayment: livePlan.monthlyPayment,
                            totalInterest: livePlan.totalInterest,
                            totalInstallmentAmount: livePlan.totalInstallmentAmount,
                            totalPayable: livePlan.totalPayable,
                            phone: capturedPhone,
                            contactChannel: capturedContact,
                            note: capturedNote
                          }
                        };

                        const { data: rentData, error: rentError } = await supabase
                          .from('rent_requests')
                          .insert([newInstallmentReq])
                          .select();

                        if (rentError || !rentData?.length) {
                          showToast('Lỗi gửi đơn trả góp: ' + (rentError?.message || 'Không thể lưu đơn'), 'error');
                          return;
                        }

                        const insertedRow = normalizeRentRequestRow(rentData[0]);
                        setRentRequests(prev => {
                          const next = [insertedRow, ...prev];
                          try { localStorage.setItem('shop_rent_db', JSON.stringify(next)); } catch { /* ignore */ }
                          return next;
                        });

                        sendAdminAlert(
                          'ĐƠN MUA TRẢ GÓP',
                          `Khách ${currentUser.name} (${capturedPhone}) đăng ký mua trả góp nick #${liveAcc.code} (${livePlan.months} tháng, trả trước ${formatVnd(livePlan.downPayment)}, góp ${formatVnd(livePlan.monthlyPayment)}/tháng).`
                        );

                        setInstallmentModalData(null);
                        setViewingAcc(null);
                        showToast('Đã gửi yêu cầu mua trả góp thành công!', 'success');
                        setHistoryTab('installment');
                        setCurrentView('lichsu');
                      } finally {
                        isProcessingActionRef.current = false;
                        setIsGlobalProcessing(false);
                      }
                    }}
                    className="space-y-4"
                  >
                    <div>
                      <label htmlFor="installment-phone" className="block text-xs font-semibold text-[#0D1117] mb-1.5">
                        Số điện thoại liên hệ *
                      </label>
                      <input
                        id="installment-phone"
                        name="phone"
                        type="tel"
                        inputMode="tel"
                        pattern="0[0-9]{9,10}"
                        maxLength={11}
                        onInput={enforcePhoneZeroInput}
                        defaultValue={currentUser?.phone || ''}
                        placeholder="0912345678…"
                        title="Số điện thoại phải bắt đầu bằng số 0 và gồm 10-11 chữ số"
                        className="input-light w-full px-3 py-2.5 min-h-[44px] text-sm tabular-nums"
                        required
                      />
                    </div>

                    <div>
                      <label htmlFor="installment-contact" className="block text-xs font-semibold text-[#0D1117] mb-1.5">
                        Link Facebook / Zalo liên hệ
                      </label>
                      <input
                        id="installment-contact"
                        name="contactChannel"
                        type="text"
                        placeholder="Link Facebook / Zalo liên hệ"
                        className="input-light w-full px-3 py-2.5 min-h-[44px] text-sm"
                      />
                    </div>

                    <div>
                      <label htmlFor="installment-note" className="block text-xs font-semibold text-[#0D1117] mb-1.5">
                        Ghi chú cho Admin
                      </label>
                      <textarea
                        id="installment-note"
                        name="note"
                        rows={2}
                        placeholder="Ghi chú cho Admin (nếu có)"
                        className="input-light w-full px-3 py-2.5 text-sm resize-none"
                      />
                    </div>

                    <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#F6F7F9] border border-[#E2E6ED] text-xs text-[#4B5563] cursor-pointer">
                      <input
                        type="checkbox"
                        name="confirmInstallment"
                        required
                        className="w-4 h-4 accent-[#0A58CA] mt-0.5 shrink-0 cursor-pointer"
                      />
                      <span>Tôi xác nhận thông tin và đồng ý gửi yêu cầu mua trả góp theo kỳ hạn đã chọn</span>
                    </label>

                    <div className="flex gap-2.5 pt-1">
                      <button
                        type="button"
                        disabled={isGlobalProcessing}
                        onClick={() => setInstallmentModalData(null)}
                        className="btn-surface-secondary rounded-full min-h-[44px] px-5 text-sm"
                      >
                        Hủy
                      </button>
                      <button
                        type="submit"
                        data-testid="submit-installment-order-btn"
                        disabled={isGlobalProcessing}
                        className="flex-1 btn-royal-primary rounded-full min-h-[44px] text-sm"
                      >
                        {isGlobalProcessing ? (
                          <>
                            <RefreshCw className="animate-spin" size={16} aria-hidden="true" />
                            <span>Đang gửi đơn…</span>
                          </>
                        ) : (
                          'Gửi yêu cầu trả góp'
                        )}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          );
        })()}
        {/* Modal Khách Đặt Cày Thuê (Bước 1: Chọn Bậc / Tính Phí · Bước 2: Thông Tin Bàn Giao) */}
        {boostingModalData && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-[#0B0D11]/70">
            <div className="w-full max-w-md bg-white border border-[#E2E6ED] rounded-2xl modal-enter overflow-hidden max-h-[90dvh] flex flex-col shadow-2xl text-[#0D1117]">
              <div className="px-5 py-3.5 border-b border-[#E2E6ED] flex justify-between items-center bg-[#F6F7F9] shrink-0">
                <h3 className="text-base font-bold text-[#0D1117] flex items-center gap-2"><Target size={16} className="text-[#0A58CA]" aria-hidden="true" /> Đặt đơn cày thuê</h3>
                <button type="button" onClick={() => { setBoostingModalData(null); setBoostUrgency(''); setBoostUrgencyError(''); setBoostSurcharge(createInitialBoostSurchargeState()); setBoostSurchargeError(''); setBoostUsername(''); setBoostPassword(''); setBoostEventCode(''); }} aria-label="Đóng" className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#EEF1F5] hover:bg-[#E2E6ED] text-[#4B5563] hover:text-[#0D1117] transition-colors duration-150"><X size={16} aria-hidden="true" /></button>
              </div>
              {(() => {
                const hasOptions = boostingModalData.rankOptions && boostingModalData.rankOptions.length > 0;
                const currentOption = hasOptions ? boostingModalData.rankOptions[selectedBoostRank] : null;
                const optionInputType = currentOption?.inputType || 'bac';
                const currentOptionName = currentOption?.rank || '';
                const perUnitPrice = currentOption?.price || boostingModalData.price;
                const comboPrice = currentOption?.comboPrice || 0;
                const maxPoints = currentOption?.maxPoints || 0;
                const basePoints = currentOption?.basePoints || 0;
                const absoluteMaxPoints = basePoints > 0 ? basePoints + maxPoints : maxPoints;
                const optTierCount = currentOption?.tierCount || 1;
                // Generate dynamic tier list: e.g. tierCount=3 → ['III','II','I'], tierCount=1 → ['I']
                const tierList = Array.from({ length: optTierCount }, (_, i) => toRoman(optTierCount - i));

                // --- LOGIC TÍNH GIÁ TỰ ĐỘNG ---
                let activePrice = boostingModalData.price;
                let priceLabel = '';

                // Trích số điểm đích từ title (VD: "Rank Truyền Kỳ (3700pt)" hoặc "3700 Points")
                const titlePointsMatch = boostingModalData.title?.match(/(\d+)\s*(?:Points?|pt)/i);
                const titleTargetPoints = titlePointsMatch ? parseInt(titlePointsMatch[1]) : 0;

                // Trích số điểm tối thiểu từ tên option (VD: "Thần Súng (3000pt)" → 3000)
                const optionPointsMatch = currentOptionName?.match(/(\d+)\s*(?:Points?|pt)/i);
                const optionMinPoints = optionPointsMatch ? parseInt(optionPointsMatch[1]) : 0;

                // Validate điểm nhập
                let pointsError = '';

                const isPointBased = boostingModalData.rankOptions && boostingModalData.rankOptions.length > 0 && boostingModalData.rankOptions[0].points !== undefined;
                const isRankCumulative = isPointBased && (boostingModalData.rankOptions.some(opt => /(?<![\p{L}\p{N}_])(I|II|III|IV|V|VI|VII|VIII|IX|X)(?![\p{L}\p{N}_])/u.test(opt.name || '')) || boostingModalData.rankOptions.every((opt, i) => opt.points === i));
                if (isPointBased) {
                  const currentPts = parseInt(boostCurrentPoints);
                  const targetPts = parseInt(boostTargetPoints);
                  if (!isNaN(currentPts) && !isNaN(targetPts) && boostCurrentPoints !== '' && boostTargetPoints !== '') {
                    if (currentPts >= targetPts) {
                      pointsError = isRankCumulative ? 'Rank mục tiêu phải cao hơn rank hiện tại!' : 'Điểm mục tiêu phải lớn hơn điểm hiện tại!';
                      activePrice = 0;
                    } else {
                      activePrice = calculateBoostPrice(currentPts, targetPts, boostingModalData.rankOptions);
                      if (activePrice === 0) pointsError = 'Lỗi tính toán điểm!';
                      priceLabel = `(${getRankByPoints(currentPts, boostingModalData.rankOptions)} lên ${getRankByPoints(targetPts, boostingModalData.rankOptions)})`;
                    }
                  } else {
                    activePrice = 0;
                  }
                } else if (hasOptions && currentOption) {
                  if (optionInputType === 'bac') {
                    if (optTierCount <= 1) {
                      activePrice = perUnitPrice;
                    } else {
                      const maxTierLabel = toRoman(optTierCount);
                      const selectedTierIdx = tierList.indexOf(boostSubTier);
                      if (boostSubTier === maxTierLabel || selectedTierIdx === 0 || selectedTierIdx === -1) {
                        activePrice = comboPrice || perUnitPrice;
                        priceLabel = '(Trọn gói)';
                      } else {
                        const romanToNum = { 'I': 1, 'II': 2, 'III': 3, 'IV': 4, 'V': 5, 'VI': 6, 'VII': 7, 'VIII': 8, 'IX': 9, 'X': 10 };
                        const stepsRemaining = romanToNum[boostSubTier] || 1;
                        activePrice = perUnitPrice * stepsRemaining;
                        priceLabel = `(${stepsRemaining} bậc × ${new Intl.NumberFormat('vi-VN').format(perUnitPrice)}đ)`;
                      }
                    }
                  } else {
                    // ĐIỂM: Tính giá dựa trên basePoints + maxPoints
                    const currentPts = parseInt(boostCurrentPoints) || 0;
                    const targetPts = titleTargetPoints || absoluteMaxPoints || 0;
                    const lowerBound = basePoints > 0 ? basePoints : (optionMinPoints > 0 ? optionMinPoints : 0);
                    if (currentPts > 0 && targetPts > 0) {
                      if (lowerBound > 0 && currentPts < lowerBound) {
                        pointsError = `Điểm phải từ ${new Intl.NumberFormat('vi-VN').format(lowerBound)} trở lên (khởi đầu rank này)`;
                        activePrice = 0;
                      } else if (currentPts >= targetPts) {
                        pointsError = `Bạn đã vượt mốc ${new Intl.NumberFormat('vi-VN').format(targetPts)} điểm, hãy chọn gói cao hơn!`;
                        activePrice = 0;
                      } else {
                        const pointsNeeded = Math.max(0, targetPts - currentPts);
                        activePrice = perUnitPrice * pointsNeeded;
                      }
                    } else {
                      activePrice = 0;
                    }
                  }
                }

                // --- APPLY DISCOUNT ---
                if (boostingModalData.discountPercent > 0 && activePrice > 0) {
                  const discountAmt = Math.floor(activePrice * (boostingModalData.discountPercent / 100));
                  activePrice = activePrice - discountAmt;
                  priceLabel = priceLabel ? `${priceLabel} (Giảm ${boostingModalData.discountPercent}%)` : `(Giảm ${boostingModalData.discountPercent}%)`;
                }

                // --- APPLY QUANTITY ---
                if (boostingModalData.allow_quantity && boostQuantity > 1) {
                  activePrice = activePrice * boostQuantity;
                }

                // --- APPLY SURCHARGE (Zingspeed Mobile Rank) ---
                const needsSurcharge = requiresBoostSurcharge(boostingModalData);
                const surchargeEval = needsSurcharge
                  ? evaluateBoostSurcharge(boostSurcharge)
                  : { completed: true, valid: true, percent: 0, summary: '', reason: null };
                const basePrice = activePrice;
                const surchargePricing = applyBoostSurcharge(
                  basePrice,
                  needsSurcharge && surchargeEval.valid ? surchargeEval.percent : 0
                );
                const surchargeAmount = surchargePricing.surchargeAmount;
                activePrice = surchargePricing.finalPrice;
                const isEventNoLogin = boostingModalData.type === 'event' && boostingModalData.require_login === false;
                const isBoostFormReady = isBoostOrderFormComplete({
                  activePrice,
                  pointsError,
                  needsSurcharge,
                  surchargeValid: surchargeEval.valid,
                  requireLogin: !isEventNoLogin,
                  username: boostUsername,
                  password: boostPassword,
                  eventCode: boostEventCode,
                  urgency: boostUrgency,
                });
                const isPayDisabled = isGlobalProcessing || !isBoostFormReady;
                const boostPaymentState = resolveDirectQrPaymentState({
                  currentUser,
                  payableAmount: activePrice,
                  preferredMethod: boostPreferredMethod,
                });

                return (
                  <form
                    className="flex flex-col flex-1 min-h-0"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (currentUser && !currentUser.is_email_verified) return showToast("Vui lòng vào mục Cá nhân để xác thực Email trước khi thanh toán!", "error");
                      if (isGlobalProcessing) return;
                      if (activePrice <= 0) { showToast('Phí thanh toán không hợp lệ (0đ). Vui lòng kiểm tra lại thông tin điểm hoặc bậc.', 'error'); return; }
                      if (needsSurcharge && !surchargeEval.valid) {
                        setBoostSurchargeError(surchargeEval.error);
                        showToast(surchargeEval.error, 'error');
                        return;
                      }
                      const urgencyCheck = validateBoostUrgency(boostUrgency);
                      if (!urgencyCheck.valid) {
                        setBoostUrgencyError(urgencyCheck.error);
                        showToast(urgencyCheck.error, 'error');
                        return;
                      }
                      if (isEventNoLogin ? !boostEventCode.trim() : (!boostUsername.trim() || !boostPassword.trim())) {
                        showToast('Vui lòng điền đầy đủ thông tin tài khoản bàn giao!', 'error');
                        return;
                      }

                      const loginMethod = e.target.loginMethod ? e.target.loginMethod.value : 'Không Cần';
                      const username = isEventNoLogin ? boostEventCode.trim() : boostUsername.trim();
                      const password = isEventNoLogin ? 'Bảo Mật Bằng Mã' : boostPassword;
                      const note = e.target.note ? e.target.note.value : '';
                      const surchargeAlertText = needsSurcharge
                        ? ` · Phụ thu: ${surchargeEval.percent > 0 ? `+${surchargeEval.percent}% (${surchargeEval.summary})` : `0% (${surchargeEval.summary})`}`
                        : '';

                      let packageTitle = boostingModalData.title;
                      const targetPts = titleTargetPoints || maxPoints || 0;
                      if (isRankCumulative) {
                        const cPts = parseInt(boostCurrentPoints);
                        const tPts = parseInt(boostTargetPoints);
                        if (!isNaN(cPts) && !isNaN(tPts)) {
                          const fromRank = getRankByPoints(cPts, boostingModalData.rankOptions);
                          const toRank = getRankByPoints(tPts, boostingModalData.rankOptions);
                          packageTitle = `${boostingModalData.title} [${fromRank} -> ${toRank}]`;
                        }
                      } else if (isPointBased) {
                        const cPts = parseInt(boostCurrentPoints) || 0;
                        const tPts = parseInt(boostTargetPoints) || 0;
                        packageTitle = `${boostingModalData.title} [${cPts} điểm -> ${tPts} điểm]`;
                      } else if (hasOptions && currentOption) {
                        const rankDetail = optionInputType === 'bac'
                          ? `Bậc ${boostSubTier}${boostSubTier === 'V' ? ' (Combo)' : ''}`
                          : (boostCurrentPoints && parseInt(boostCurrentPoints) > 0
                            ? `${boostCurrentPoints} điểm → ${new Intl.NumberFormat('vi-VN').format(targetPts)} điểm`
                            : 'Combo');
                        packageTitle = `${boostingModalData.title} [${rankDetail}]`;
                      }
                      if (boostingModalData.allow_quantity && boostQuantity > 1) {
                        packageTitle += ` (x${boostQuantity})`;
                      }

                      if (boostPaymentState.effectiveMethod === 'qr' || boostPaymentState.effectiveMethod === 'hybrid') {
                        await handleCreateBoostServiceQr({
                          targetModal: boostingModalData,
                          packageTitle,
                          activePrice,
                          urgencyOption: urgencyCheck.option,
                          surchargeAlertText,
                          useWalletBalance: boostPaymentState.effectiveMethod === 'hybrid',
                          payload: {
                            selectedBoostRank,
                            boostSubTier,
                            boostCurrentPoints,
                            boostTargetPoints,
                            boostQuantity,
                            surchargeState: needsSurcharge ? boostSurcharge : null,
                            urgency: urgencyCheck.option.id,
                            loginMethod,
                            username: isEventNoLogin ? '' : username,
                            password: isEventNoLogin ? '' : password,
                            eventCode: isEventNoLogin ? boostEventCode.trim() : '',
                            note,
                          },
                        });
                        return;
                      }

                      setIsGlobalProcessing(true);
                      try {
                        const surchargePayload = needsSurcharge
                          ? buildBoostSurchargePayload(boostSurcharge, basePrice)
                          : {};

                        const targetModal = boostingModalData;
                        setBoostingModalData(null);
                        setBoostUrgency('');
                        setBoostUrgencyError('');
                        setBoostSurcharge(createInitialBoostSurchargeState());
                        setBoostSurchargeError('');
                        setBoostUsername('');
                        setBoostPassword('');
                        setBoostEventCode('');

                        if (currentUser.balance < activePrice) {
                          showToast("Số dư không đủ! Vui lòng nạp thêm tiền.", 'error');
                          setCurrentView('naptien');
                          return;
                        }

                        const reqId = `BST${Date.now()}`;
                        const newBalance = currentUser.balance - activePrice;

                        const newTx = {
                          id: `TX${Date.now()}`,
                          user: currentUser.name,
                          action: `Đặt cày thuê: ${packageTitle}`,
                          amount: activePrice,
                          date: new Date().toLocaleDateString('vi-VN') + ' ' + new Date().toLocaleTimeString('vi-VN'),
                          status: 'Thành công',
                          type: 'boost',
                          accDetails: {
                            balanceAfter: newBalance,
                            fundAfter: currentUser.rentFund || 0
                          }
                        };

                        // GỌI RPC TRỪ TIỀN VÀ GHI LỊCH SỬ AN TOÀN
                        const { data: rpcData, error: rpcError } = await supabase.rpc('rpc_client_spend', {
                          p_amount: activePrice,
                          p_fund_amount: 0,
                          p_tx_data: newTx
                        });

                        if (rpcError || !rpcData?.success) {
                          return showToast(rpcError?.message || rpcData?.message || 'Lỗi thanh toán cày thuê!', 'error');
                        }

                        const infoObj = {
                          userId: currentUser.id,
                          loginMethod,
                          username,
                          password,
                          note,
                          amount: activePrice,
                          quantity: targetModal.allow_quantity ? boostQuantity : 1,
                          serviceType: targetModal.type || 'rank',
                          ...buildBoostUrgencyPayload(urgencyCheck.option.id),
                          ...surchargePayload
                        };

                        const dbPayload = {
                          id: reqId,
                          user: currentUser.name,
                          boostingId: targetModal.id,
                          boostingTitle: packageTitle,
                          date: new Date().toLocaleDateString('vi-VN') + ' ' + new Date().toLocaleTimeString('vi-VN'),
                          status: 'Chờ xử lý',
                          info: JSON.stringify(infoObj)
                        };

                        const { error: insertErr } = await supabase.from('boosting_requests').insert([dbPayload]);
                        if (insertErr) {
                          showToast("Lỗi Database: " + insertErr.message, "error");
                          return;
                        }

                        const newBoostReq = {
                          ...dbPayload,
                          info: infoObj
                        };
                        const updatedUser = { ...currentUser, balance: newBalance };
                        setCurrentUser(updatedUser);
                        localStorage.setItem('shop_cached_user', JSON.stringify(updatedUser));
                        setUsersDb(usersDb.map(u => u.id === currentUser?.id ? updatedUser : u));

                        setTransactionsDb([newTx, ...transactionsDb]);
                        setBoostingRequests([newBoostReq, ...boostingRequests]);

                        showToast("Đặt đơn thành công! Admin sẽ sớm xử lý.");
                        sendAdminAlert('ĐẶT CÀY THUÊ', `Khách ${currentUser.name} vừa đặt đơn: ${packageTitle} · Tiến độ: ${urgencyCheck.option.fullLabel}${surchargeAlertText}.`);
                        setHistoryTab('boost');
                        setCurrentView('lichsu');
                      } finally { setIsGlobalProcessing(false); }
                    }}
                  >
                    <div className="p-5 sm:p-6 overflow-y-auto custom-scrollbar flex-1 space-y-4">
                      {/* BƯỚC 1: TÍNH PHÍ THEO BẬC / ĐIỂM */}
                      <div className="bg-[#F6F7F9] border border-[#E2E6ED] p-4 rounded-xl">
                        <div className="flex items-center gap-2 mb-2.5">
                          <span className="w-5 h-5 rounded-full bg-[#0A58CA] text-white text-[11px] font-bold flex items-center justify-center tabular-nums shrink-0">1</span>
                          <span className="text-xs font-bold text-[#0D1117]">Chọn gói &amp; tính phí tự động</span>
                        </div>
                        <p className="text-sm text-[#4B5563]">Dịch vụ: <strong className="text-[#0D1117]">{boostingModalData.title}</strong></p>

                        {/* --- KHU VỰC NHẬP SỐ LƯỢNG --- */}
                        {boostingModalData.allow_quantity && !hasOptions && (() => {
                          const gameInfo = getGameInfo(boostingModalData.game);
                          const maxLimit = gameInfo.maxQuantityPerOrder || 0;
                          return (
                            <div className="mt-3">
                              <div className="flex justify-between items-end mb-1.5">
                                <label htmlFor="boost-qty" className="text-xs text-[#0D1117] font-semibold">Số lượng mua</label>
                                {maxLimit > 0 && <span className="text-[11px] text-[#6B7280]">Tối đa <span className="tabular-nums">{maxLimit}</span> / lần</span>}
                              </div>
                              <input
                                id="boost-qty"
                                type="number"
                                min="1"
                                max={maxLimit > 0 ? maxLimit : undefined}
                                value={boostQuantity}
                                onChange={(e) => {
                                  let val = parseInt(e.target.value) || 1;
                                  if (maxLimit > 0 && val > maxLimit) val = maxLimit;
                                  setBoostQuantity(Math.max(1, val));
                                }}
                                className="input-light w-full p-2.5 tabular-nums font-bold"
                              />
                            </div>
                          );
                        })()}

                        {isRankCumulative ? (
                          <div className="mt-3 space-y-3.5">
                            <div>
                              <label htmlFor="boost-rank-curr" className="text-xs text-[#0D1117] font-semibold block mb-1.5">Rank hiện tại của bạn</label>
                              <select
                                id="boost-rank-curr"
                                value={boostCurrentPoints}
                                onChange={(e) => {
                                  setBoostCurrentPoints(e.target.value);
                                  if (boostTargetPoints !== '' && parseInt(boostTargetPoints) <= parseInt(e.target.value)) {
                                    setBoostTargetPoints('');
                                  }
                                }}
                                className="input-light w-full p-2.5 text-xs sm:text-sm cursor-pointer"
                              >
                                <option value="">-- Chọn rank hiện tại --</option>
                                {boostingModalData.rankOptions.slice(0, -1).map((opt, idx) => (
                                  <option key={idx} value={opt.points}>{opt.name}</option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label htmlFor="boost-rank-target" className="text-xs text-[#0D1117] font-semibold block mb-1.5">Rank mong muốn</label>
                              <select
                                id="boost-rank-target"
                                value={boostTargetPoints}
                                onChange={(e) => setBoostTargetPoints(e.target.value)}
                                disabled={boostCurrentPoints === ''}
                                className="input-light w-full p-2.5 text-xs sm:text-sm cursor-pointer disabled:opacity-50"
                              >
                                <option value="">-- Chọn rank mong muốn --</option>
                                {boostingModalData.rankOptions.map((opt, idx) => {
                                  if (boostCurrentPoints !== '' && opt.points <= parseInt(boostCurrentPoints)) return null;
                                  return <option key={idx} value={opt.points}>{opt.name}</option>;
                                })}
                              </select>
                            </div>
                            {pointsError && (
                              <p className="text-xs text-[#C81B3A] font-medium flex items-center gap-1"><AlertCircle size={13} aria-hidden="true" /> {pointsError}</p>
                            )}
                          </div>
                        ) : isPointBased ? (
                          <div className="mt-3 space-y-3.5">
                            <div>
                              <label htmlFor="boost-pts-curr" className="text-xs text-[#0D1117] font-semibold block mb-1.5">Điểm hiện tại của bạn</label>
                              <input
                                id="boost-pts-curr"
                                type="number" min="0" value={boostCurrentPoints}
                                onChange={(e) => {
                                  let val = parseInt(e.target.value) || 0;
                                  setBoostCurrentPoints(val > 0 ? val.toString() : '');
                                }}
                                placeholder="Nhập số điểm hiện tại…"
                                className="input-light w-full p-2.5 tabular-nums font-bold text-sm"
                              />
                              {boostCurrentPoints && parseInt(boostCurrentPoints) > 0 && (
                                <p className="text-xs text-[#4B5563] mt-1.5 flex items-center gap-1">
                                  <Target size={12} className="text-[#0D8A5E]" aria-hidden="true" /> Hệ thống nhận diện: <span className="text-[#065F46] font-semibold">{getRankByPoints(parseInt(boostCurrentPoints), boostingModalData.rankOptions)}</span>
                                </p>
                              )}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label htmlFor="boost-pts-target" className="text-xs text-[#0D1117] font-semibold block mb-1.5">Điểm muốn đạt</label>
                                <input
                                  id="boost-pts-target"
                                  type="number" min="0" value={boostTargetPoints}
                                  onChange={(e) => {
                                    let val = parseInt(e.target.value) || 0;
                                    setBoostTargetPoints(val > 0 ? val.toString() : '');
                                    setBoostTargetRank(getRankByPoints(val, boostingModalData.rankOptions));
                                  }}
                                  placeholder="Số điểm…"
                                  className="input-light w-full p-2.5 tabular-nums font-bold text-sm"
                                />
                              </div>
                              <div>
                                <label htmlFor="boost-rank-select" className="text-xs text-[#0D1117] font-semibold block mb-1.5">Hoặc Rank muốn đạt</label>
                                <select
                                  id="boost-rank-select"
                                  value={boostTargetRank}
                                  onChange={(e) => {
                                    const rankName = e.target.value;
                                    setBoostTargetRank(rankName);
                                    const matchedTier = boostingModalData.rankOptions.find(t => t.name === rankName || t.rank === rankName);
                                    if (matchedTier) setBoostTargetPoints(matchedTier.points.toString());
                                  }}
                                  className="input-light w-full p-2.5 text-sm"
                                >
                                  <option value="">Chọn Rank</option>
                                  {boostingModalData.rankOptions && boostingModalData.rankOptions.map(tier => (
                                    <option key={tier.name || tier.rank} value={tier.name || tier.rank}>{(tier.name || tier.rank)} ({tier.points})</option>
                                  ))}
                                </select>
                              </div>
                            </div>
                            {pointsError && (
                              <p className="text-xs text-[#C81B3A] font-medium flex items-center gap-1"><AlertCircle size={13} aria-hidden="true" /> {pointsError}</p>
                            )}
                          </div>
                        ) : (
                          <>
                            {hasOptions && (
                              <div className="mt-3">
                                <label htmlFor="boost-opt-rank" className="text-xs text-[#0D1117] font-semibold block mb-1.5">Rank hiện tại của bạn</label>
                                <select
                                  id="boost-opt-rank"
                                  value={selectedBoostRank}
                                  onChange={(e) => { const idx = parseInt(e.target.value); setSelectedBoostRank(idx); const opt = boostingModalData.rankOptions[idx]; setBoostSubTier(opt?.inputType === 'bac' && (opt?.tierCount || 1) > 1 ? toRoman(opt?.tierCount || 1) : ''); setBoostCurrentPoints(''); }}
                                  className="input-light w-full p-2.5 text-sm cursor-pointer"
                                >
                                  {boostingModalData.rankOptions && boostingModalData.rankOptions.map((opt, idx) => (
                                    <option key={idx} value={idx}>{opt.rank}</option>
                                  ))}
                                </select>
                              </div>
                            )}

                            {/* --- KHU VỰC NHẬP BẬC HOẶC ĐIỂM --- */}
                            {hasOptions && currentOption && (
                              <div className="mt-3">
                                {optionInputType === 'bac' ? (
                                  optTierCount > 1 ? (
                                    <div>
                                      <label className="text-xs text-[#0D1117] font-semibold block mb-1.5">Đang ở bậc nào?</label>
                                      <div className="flex gap-1.5 flex-wrap">
                                        {tierList.map(tier => (
                                          <button
                                            key={tier}
                                            type="button"
                                            onClick={() => setBoostSubTier(tier)}
                                            className={`flex-1 min-w-[40px] py-2 rounded-lg text-xs font-bold transition-colors duration-150 border ${boostSubTier === tier
                                              ? 'bg-[#0A58CA] text-white border-[#0A58CA]'
                                              : 'bg-white text-[#4B5563] border-[#E2E6ED] hover:border-[#0A58CA]'}`}
                                          >
                                            {tier}
                                          </button>
                                        ))}
                                      </div>
                                      {boostSubTier === toRoman(optTierCount) && (
                                        <p className="text-[11px] text-[#8A4B00] font-medium mt-1.5 flex items-center gap-1">
                                          <Sparkles size={12} aria-hidden="true" /> Bậc {toRoman(optTierCount)} - Áp dụng giá trọn gói (combo)
                                        </p>
                                      )}
                                      {boostSubTier && boostSubTier !== toRoman(optTierCount) && (
                                        <p className="text-[11px] text-[#0A58CA] font-medium mt-1.5">
                                          Bậc {boostSubTier} - Cần cày {({ 'I': 1, 'II': 2, 'III': 3, 'IV': 4, 'V': 5, 'VI': 6, 'VII': 7, 'VIII': 8, 'IX': 9, 'X': 10 })[boostSubTier] || '?'} bậc, tính giá bậc lẻ
                                        </p>
                                      )}
                                    </div>
                                  ) : null
                                ) : (
                                  <div>
                                    <label htmlFor="boost-curr-pts-single" className="text-xs text-[#0D1117] font-semibold block mb-1.5">Điểm hiện tại của bạn</label>
                                    <input
                                      id="boost-curr-pts-single"
                                      type="number"
                                      min="0"
                                      value={boostCurrentPoints}
                                      onChange={(e) => {
                                        let val = parseInt(e.target.value) || 0;
                                        setBoostCurrentPoints(val > 0 ? val.toString() : '');
                                      }}
                                      placeholder={basePoints > 0 ? `Từ ${new Intl.NumberFormat('vi-VN').format(basePoints)} đến ${new Intl.NumberFormat('vi-VN').format(absoluteMaxPoints)}…` : 'Nhập số điểm bạn đang có…'}
                                      className={`input-light w-full p-2.5 tabular-nums font-bold text-sm ${pointsError ? 'border-[#C81B3A] text-[#C81B3A]' : ''}`}
                                    />
                                    {pointsError && (
                                      <p className="text-[11px] text-[#C81B3A] mt-1.5 flex items-center gap-1 font-medium">
                                        <AlertCircle size={12} aria-hidden="true" /> {pointsError}
                                      </p>
                                    )}
                                    {!pointsError && boostCurrentPoints && parseInt(boostCurrentPoints) > 0 && absoluteMaxPoints > 0 && (
                                      <p className="text-[11px] text-[#065F46] mt-1.5 flex items-center gap-1">
                                        <Target size={12} aria-hidden="true" /> Còn <span className="tabular-nums font-bold text-[#0D1117] mx-0.5">{new Intl.NumberFormat('vi-VN').format(Math.max(0, absoluteMaxPoints - (parseInt(boostCurrentPoints) || 0)))}</span> điểm cần cày, đích: <span className="tabular-nums font-bold text-[#0D1117] ml-0.5">{new Intl.NumberFormat('vi-VN').format(absoluteMaxPoints)}</span>
                                      </p>
                                    )}
                                    {!pointsError && (!boostCurrentPoints || parseInt(boostCurrentPoints) === 0) && (
                                      <p className="text-[11px] text-[#6B7280] mt-1.5 flex items-center gap-1">
                                        <AlertCircle size={12} aria-hidden="true" /> Nhập điểm hiện tại để tính phí {absoluteMaxPoints > 0 && <span>(Đích tối đa: <span className="tabular-nums">{new Intl.NumberFormat('vi-VN').format(absoluteMaxPoints)}</span> điểm)</span>}
                                      </p>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </>
                        )}

                        {needsSurcharge && (
                          <BoostSurchargeSelector
                            idPrefix="modal-boost-surcharge"
                            value={boostSurcharge}
                            onChange={(nextState) => {
                              setBoostSurcharge(nextState);
                              setBoostSurchargeError('');
                            }}
                            disabled={isGlobalProcessing}
                            error={boostSurchargeError}
                          />
                        )}

                        <div className="mt-3.5 border-t border-[#E2E6ED] pt-3">
                          {optionInputType === 'diem' && <p className="text-[#4B5563] flex items-center justify-between text-sm mb-1.5">Đơn giá: <strong className="tabular-nums text-[#065F46] text-base">{new Intl.NumberFormat('vi-VN').format(perUnitPrice)}đ/điểm</strong></p>}
                          {needsSurcharge && (basePrice > 0 || surchargeEval.valid) && (
                            <div className="space-y-1 mb-2 pb-2 border-b border-dashed border-[#E2E6ED] text-xs">
                              {basePrice > 0 && (
                                <p className="text-[#4B5563] flex items-center justify-between">
                                  <span>Phí gốc:</span>
                                  <span className="tabular-nums font-semibold text-[#0D1117]">{new Intl.NumberFormat('vi-VN').format(basePrice)}đ</span>
                                </p>
                              )}
                              <p className="text-[#4B5563] flex items-center justify-between">
                                <span>Phụ thu:</span>
                                {surchargeEval.valid ? (
                                  surchargeEval.percent > 0 ? (
                                    <span className="tabular-nums font-semibold text-[#C83717]">
                                      +{surchargeEval.percent}%{basePrice > 0 ? ` (+${new Intl.NumberFormat('vi-VN').format(surchargeAmount)}đ)` : ''}
                                    </span>
                                  ) : (
                                    <span className="tabular-nums font-semibold text-[#065F46]">
                                      0%{basePrice > 0 ? ' (0đ)' : ''}
                                    </span>
                                  )
                                ) : (
                                  <span className="text-[#6B7280] font-medium">Chưa chọn</span>
                                )}
                              </p>
                            </div>
                          )}
                          <p className="text-[#4B5563] flex items-center justify-between text-sm">
                            <span className="font-medium">Phí thanh toán:</span>
                            <span className="text-right">
                              <strong className="tabular-nums text-[#C83717] text-lg font-bold">{new Intl.NumberFormat('vi-VN').format(activePrice)}đ</strong>
                              {priceLabel && <span className="block text-[11px] text-[#6B7280]">{priceLabel}</span>}
                            </span>
                          </p>
                        </div>
                      </div>

                      {/* BƯỚC 2: THÔNG TIN TÀI KHOẢN BÀN GIAO */}
                      <div className="bg-[#F6F7F9] border border-[#E2E6ED] p-4 rounded-xl space-y-3.5">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-[#0A58CA] text-white text-[11px] font-bold flex items-center justify-center tabular-nums shrink-0">2</span>
                          <span className="text-xs font-bold text-[#0D1117]">Thông tin tài khoản bàn giao</span>
                        </div>

                        {isEventNoLogin ? (
                          <div>
                            <label htmlFor="boost-event-code" className="text-xs font-semibold text-[#0D1117] block mb-1.5">Nhập Mã Sự Kiện / Link Liên Kết</label>
                            <input id="boost-event-code" name="eventCode" type="text" value={boostEventCode} onChange={(e) => setBoostEventCode(e.target.value)} placeholder="Nhập mã sự kiện hoặc link liên kết…" className="input-light w-full p-2.5 text-sm" required />
                          </div>
                        ) : (
                          <>
                            <div>
                              <label htmlFor="boost-login-method" className="text-xs font-semibold text-[#0D1117] block mb-1.5">Hình thức đăng nhập</label>
                              <select id="boost-login-method" name="loginMethod" className="input-light w-full p-2.5 text-sm">
                                <option value="Garena">Garena</option>
                                <option value="Facebook">Facebook</option>
                                <option value="Zing">Zing</option>
                                <option value="Icloud">Icloud</option>
                                <option value="Google">Google (Cần hỗ trợ mã)</option>
                                <option value="Khác">Khác</option>
                              </select>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label htmlFor="boost-username" className="text-xs font-semibold text-[#0D1117] block mb-1.5">Tài khoản</label>
                                <input id="boost-username" name="username" type="text" spellCheck={false} value={boostUsername} onChange={(e) => setBoostUsername(e.target.value)} className="input-light w-full p-2.5 text-sm" required />
                              </div>
                              <div>
                                <label htmlFor="boost-password" className="text-xs font-semibold text-[#0D1117] block mb-1.5">Mật khẩu</label>
                                <input id="boost-password" name="password" type="text" value={boostPassword} onChange={(e) => setBoostPassword(e.target.value)} className="input-light w-full p-2.5 text-sm" required />
                              </div>
                            </div>
                          </>
                        )}
                        <BoostUrgencySelector
                          idPrefix="modal-boost-urgency"
                          value={boostUrgency}
                          onChange={(val) => {
                            setBoostUrgency(val);
                            setBoostUrgencyError('');
                          }}
                          disabled={isGlobalProcessing}
                          error={boostUrgencyError}
                        />
                        <div>
                          <label htmlFor="boost-note" className="text-xs font-semibold text-[#0D1117] block mb-1.5">Ghi chú (Không bắt buộc)</label>
                          <input id="boost-note" name="note" type="text" placeholder="Ghi chú thêm cho Admin…" className="input-light w-full p-2.5 text-sm" />
                        </div>
                      </div>

                      <DirectPaymentMethodSelector
                        paymentState={boostPaymentState}
                        preferredMethod={boostPreferredMethod}
                        onSelectMethod={setBoostPreferredMethod}
                        onGoDeposit={() => { setBoostingModalData(null); setCurrentView('naptien'); }}
                        payableAmount={activePrice}
                        disabled={isGlobalProcessing}
                        compact
                      />
                    </div>

                    <div className="shrink-0 border-t border-[#E2E6ED] bg-[#F6F7F9] px-5 py-3.5 flex gap-2.5">
                      <button type="button" onClick={() => { setBoostingModalData(null); setBoostUrgency(''); setBoostUrgencyError(''); setBoostSurcharge(createInitialBoostSurchargeState()); setBoostSurchargeError(''); setBoostUsername(''); setBoostPassword(''); setBoostEventCode(''); }} disabled={isGlobalProcessing} className="btn-surface-secondary rounded-full min-h-[44px] px-4 text-sm">Hủy</button>
                      <button
                        type="submit"
                        disabled={isPayDisabled}
                        title={!isGlobalProcessing && !isBoostFormReady ? 'Vui lòng điền và chọn đầy đủ thông tin bắt buộc' : undefined}
                        className={`flex-1 rounded-full min-h-[44px] text-sm disabled:opacity-40 disabled:grayscale-[30%] disabled:cursor-not-allowed ${
                          boostPaymentState.effectiveMethod === 'wallet' ? 'btn-mint-success' : 'btn-ember-commerce'
                        }`}
                      >
                        {isGlobalProcessing ? (
                          <><RefreshCw className="animate-spin" size={16} aria-hidden="true" /> Đang xử lý…</>
                        ) : boostPaymentState.effectiveMethod === 'wallet' ? (
                          <><Wallet size={15} aria-hidden="true" /> Thanh toán Ví <span className="tabular-nums">{new Intl.NumberFormat('vi-VN').format(activePrice)}đ</span></>
                        ) : boostPaymentState.effectiveMethod === 'hybrid' ? (
                          <><QrCode size={15} aria-hidden="true" /> <span className="tabular-nums">Ví {new Intl.NumberFormat('vi-VN').format(boostPaymentState.walletAmountToUse)}đ + QR {new Intl.NumberFormat('vi-VN').format(boostPaymentState.qrAmountToPay)}đ</span></>
                        ) : (
                          <><QrCode size={15} aria-hidden="true" /> Thanh toán QR <span className="tabular-nums">{new Intl.NumberFormat('vi-VN').format(activePrice)}đ</span></>
                        )}
                      </button>
                    </div>
                  </form>
                );
              })()}
            </div>
          </div>
        )}
        <DirectQrCheckoutModal
          qrSession={directQrSession}
          onClose={() => {
            directQrResetCallbackRef.current = null;
            setDirectQrSession(null);
          }}
          onPaid={handleDirectQrPaid}
          showToast={showToast}
          copyToClipboard={copyToClipboard}
        />

        {/* Modal Hoá Đơn Mua Thành Công */}
        {successTxData && successTxData.type === 'buy' && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-[#0B0D11]/70">
            <div className="w-full max-w-sm bg-white border border-[#E2E6ED] rounded-2xl modal-enter overflow-hidden shadow-2xl text-[#0D1117]">
              <div className="px-5 py-3.5 bg-[#F6F7F9] border-b border-[#E2E6ED] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 size={18} className="text-[#0D8A5E]" aria-hidden="true" />
                  <h3 className="text-base font-bold text-[#0D1117]">Mua thành công</h3>
                </div>
                <button type="button" onClick={() => { setSuccessTxData(null); setCurrentView('lichsu') }} aria-label="Đóng" className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#EEF1F5] hover:bg-[#E2E6ED] text-[#4B5563] hover:text-[#0D1117] transition-colors duration-150"><X size={16} aria-hidden="true" /></button>
              </div>
              <div className="p-5 sm:p-6">
                <p className="tabular-nums text-xs text-[#6B7280] font-medium mb-1">Nick mã #{successTxData.acc.code}</p>
                <p className="text-sm text-[#4B5563] mb-4">Thông tin đăng nhập Game của bạn:</p>
                <div className="space-y-3.5">
                  <div>
                    <label htmlFor="bought-acc-user" className="text-xs font-semibold text-[#0D1117] mb-1 flex justify-between">Tài khoản <span className="text-[11px] text-[#6B7280]">(Chạm để copy)</span></label>
                    <div className="flex">
                      <input id="bought-acc-user" readOnly value={successTxData.acc.accUsername} className="input-light w-full p-2.5 rounded-r-none font-mono text-sm" />
                      <button type="button" onClick={() => copyToClipboard(successTxData.acc.accUsername)} aria-label="Sao chép tài khoản" className="bg-[#EEF1F5] border border-l-0 border-[#E2E6ED] px-3.5 rounded-r-lg hover:bg-[#E2E6ED] text-[#0D1117] transition-colors duration-150"><Copy size={15} aria-hidden="true" /></button>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="bought-acc-pass" className="text-xs font-semibold text-[#0D1117] mb-1 flex justify-between">Mật khẩu <span className="text-[11px] text-[#6B7280]">(Chạm để copy)</span></label>
                    <div className="flex">
                      <input id="bought-acc-pass" readOnly value={successTxData.acc.accPassword} className="input-light w-full p-2.5 rounded-r-none font-mono text-sm" />
                      <button type="button" onClick={() => copyToClipboard(successTxData.acc.accPassword)} aria-label="Sao chép mật khẩu" className="bg-[#EEF1F5] border border-l-0 border-[#E2E6ED] px-3.5 rounded-r-lg hover:bg-[#E2E6ED] text-[#0D1117] transition-colors duration-150"><Copy size={15} aria-hidden="true" /></button>
                    </div>
                  </div>
                </div>
                {copiedText && <p className="text-[#065F46] text-xs font-semibold text-center mt-3">Đã copy vào khay nhớ tạm!</p>}
                <button type="button" onClick={() => { setSuccessTxData(null); setCurrentView('lichsu') }} className="w-full btn-royal-primary rounded-full mt-5 text-sm">Xem chi tiết trong Lịch sử</button>
              </div>
            </div>
          </div>
        )}

        {/* Modal Danh sách bình luận bị báo cáo */}
        {showReportedCommentsModal && currentUser?.role === 'admin' && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-4 bg-[#0B0D11]/70">
            <div className="w-full max-w-2xl bg-white border border-[#E2E6ED] rounded-2xl modal-enter overflow-hidden flex flex-col max-h-[82vh] shadow-2xl text-[#0D1117]">
              <div className="px-5 py-3.5 bg-[#F6F7F9] border-b border-[#E2E6ED] flex justify-between items-center sticky top-0 z-10">
                <h3 className="text-base font-bold text-[#0D1117] flex items-center gap-2">
                  <AlertTriangle className="text-[#D9820B]" size={17} aria-hidden="true" /> Bình luận bị báo cáo
                </h3>
                <button type="button" onClick={() => setShowReportedCommentsModal(false)} aria-label="Đóng" className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#EEF1F5] hover:bg-[#E2E6ED] text-[#4B5563] hover:text-[#0D1117] transition-colors duration-150">
                  <X size={16} aria-hidden="true" />
                </button>
              </div>
              <div className="p-4 overflow-y-auto space-y-3 custom-scrollbar">
                {commentsDb.filter(c => c.reported_by?.length > 0).length === 0 ? (
                  <p className="text-center text-[#6B7280] py-10 text-sm">Không có bình luận nào bị báo cáo.</p>
                ) : (
                  commentsDb.filter(c => c.reported_by?.length > 0).map(comment => (
                    <div key={comment.id} className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-4">
                      <div className="flex items-center gap-3 mb-3 pb-3 border-b border-[#FECACA]">
                        <img src={comment.users?.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(comment.users?.name || 'K')}&background=EFF6FF&color=0A58CA`} className="w-9 h-9 rounded-full border border-[#E2E6ED] object-cover" alt="avatar" />
                        <div>
                          <p className="text-sm font-bold text-[#0D1117]">{comment.users?.name || 'Khách'} <span className="tabular-nums text-[#6B7280] font-normal text-[11px] ml-2">{new Date(comment.created_at).toLocaleString('vi-VN')}</span></p>
                          <p className="text-xs text-[#C81B3A] mt-0.5 font-medium flex items-center gap-1"><AlertTriangle size={12} aria-hidden="true" /> Bị báo cáo bởi <span className="tabular-nums">{comment.reported_by.length}</span> người</p>
                        </div>
                      </div>
                      <p className="text-[#4B5563] text-sm mb-4 leading-relaxed whitespace-pre-wrap">{comment.content}</p>
                      <div className="flex items-center gap-2.5 justify-end">
                        <button type="button" onClick={() => handleResolveReport(comment.id, 'keep')} className="btn-surface-secondary rounded-full min-h-[38px] px-4 py-1.5 text-xs">Bỏ qua báo cáo</button>
                        <button type="button" onClick={() => handleResolveReport(comment.id, 'delete')} className="btn-crimson-danger rounded-full min-h-[38px] px-4 py-1.5 text-xs"><Trash2 size={14} aria-hidden="true" /> Xóa bình luận</button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* --- GLOBAL PROCESSING OVERLAY (HIỆN TIẾN ĐỘ TẢI ẢNH) --- */}
        {isGlobalProcessing && globalProgressText && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#0B0D11]/70">
            <div className="max-w-sm w-full bg-white border border-[#E2E6ED] p-6 rounded-2xl modal-enter flex flex-col items-center gap-3.5 text-center shadow-2xl text-[#0D1117]">
              <RefreshCw size={24} className="text-[#0A58CA] animate-spin" aria-hidden="true" />
              <div>
                <p className="text-[#0D1117] font-bold text-sm sm:text-base mb-1">{globalProgressText}</p>
                <p className="text-xs text-[#6B7280]">Vui lòng không đóng cửa sổ trong lúc này</p>
              </div>
              <div className="w-full bg-[#EEF1F5] border border-[#E2E6ED] h-1.5 rounded-full overflow-hidden">
                <div className="h-full bg-[#0A58CA] w-2/3 rounded-full"></div>
              </div>
            </div>
          </div>
        )}

        {/* --- COMPONENT LIÊN HỆ GÓC DƯỚI --- */}
        {currentView !== 'admin' && !(currentView === 'security' && profileTab === 'inbox') && !viewingAcc && !installmentModalData && !rentModalData && !showRentRules && (
          <FloatingContact
            currentUser={currentUser}
            unreadCount={unreadCount}
            isAdminOnline={usersDb.some(u => u.role === 'admin' && (onlineUserIds.has(u.id) || getActiveStatus(u.last_active).isOnline))}
            onOpenInbox={() => {
              if (currentUser?.role === 'admin') {
                setCurrentView('admin');
                setAdminTab('messages');
              } else {
                setCurrentView('security');
                setProfileTab('inbox');
              }
            }}
          />
        )}

        {/* --- DÀN LOA VÒNG QUAY SIÊU ĐƠN GIẢN CHỐNG LỖI --- */}
        <audio id="spinSound" src="https://assets.mixkit.co/active_storage/sfx/2019/2019-preview.mp3" preload="auto" loop></audio>
        <audio id="winSound" src="https://assets.mixkit.co/active_storage/sfx/2000/2000-preview.mp3" preload="auto"></audio>
        <audio id="loseSound" src="https://assets.mixkit.co/active_storage/sfx/3148/3148-preview.mp3" preload="auto"></audio>
        {/* ----------------------------------------------- */}

      </div>

      <style dangerouslySetInnerHTML={{
        __html: `
        .pb-safe { padding-bottom: env(safe-area-inset-bottom); }
        .custom-scrollbar::-webkit-scrollbar { width: 6px; height: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: rgba(148, 163, 184, 0.14); border-radius: 9999px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(100, 116, 139, 0.35); border-radius: 9999px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(100, 116, 139, 0.55); }
        .scrollbar-hide::-webkit-scrollbar { display: none; }
        .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
        @keyframes fade-in-down {
          0% { opacity: 0; transform: translate(-50%, -12px); }
          100% { opacity: 1; transform: translate(-50%, 0); }
        }
        @keyframes fade-in {
          0% { opacity: 0; }
          100% { opacity: 1; }
        }
        @keyframes zoom-in {
          0% { transform: scale(0.96); opacity: 0; }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes slide-in-left {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(0); }
        }
        @keyframes confetti {
          0% { transform: translateY(0) rotate(0deg); opacity: 1; }
          100% { transform: translateY(120vh) rotate(720deg); opacity: 0; }
        }
        @keyframes blink-1 {
          0%, 100% { opacity: 1; filter: brightness(1.5); }
          50% { opacity: 0.2; filter: brightness(0.5); }
        }
        @keyframes blink-2 {
          0%, 100% { opacity: 0.2; filter: brightness(0.5); }
          50% { opacity: 1; filter: brightness(1.5); }
        }
        .animate-fade-in-down { animation: fade-in-down 0.2s cubic-bezier(0.23, 1, 0.32, 1) forwards; }
        .animate-fade-in { animation: fade-in 0.15s cubic-bezier(0.23, 1, 0.32, 1) forwards; }
        .animate-zoom-in { animation: zoom-in 0.18s cubic-bezier(0.23, 1, 0.32, 1) forwards; }
        .animate-slide-in-left { animation: slide-in-left 0.25s cubic-bezier(0.23, 1, 0.32, 1) forwards; }
        .animate-confetti { animation: confetti linear forwards; }
        .animate-blink-1 { animation: blink-1 0.5s infinite; }
        .animate-blink-2 { animation: blink-2 0.5s infinite; }
        @keyframes rotate360 { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes float { 0%, 100% { transform: translateY(0) translateX(0); } 50% { transform: translateY(-20px) translateX(10px); } }
        @keyframes float-delayed { 0%, 100% { transform: translateY(0) translateX(0); } 50% { transform: translateY(15px) translateX(-15px); } }
        .animate-float { animation: float 5s ease-in-out infinite; }
        .animate-float-delayed { animation: float-delayed 6s ease-in-out infinite 1s; }
        @keyframes marquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .animate-marquee {
          animation: marquee 20s linear infinite;
        }
        .pause {
          animation-play-state: paused !important;
        }
      `}} />
    </>
  );
};

export default App;