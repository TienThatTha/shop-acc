import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  User, Lock, Phone, Mail, ShieldCheck, CheckCircle2, Key, Wallet, Search,
  Gamepad2, X, Clock, Flame, Settings, Edit, Trash2, PlusCircle,
  Image as ImageIcon, History, Target, Gift, Save, Upload, Plus, Unlock,
  QrCode, Copy, AlertCircle, RefreshCw, Sparkles, Ticket,
  Settings2, MessageCircle, Send, Eye, EyeOff, RotateCcw, ArrowLeft, Loader2,
  Zap, Radio, Shield, Bell, BellOff, Globe, Calendar, Star, Check, CheckCheck, ChevronDown, Share2
} from 'lucide-react';
import { supabase } from '../supabaseClient';
import { LEGENDARY_SHOES_IMG, getShoesImage } from '../shoesAsset';
import cayCupPromoImg from '../assets/cay_cup_promo.webp';
import { createDefaultCupService, resolveCupTiers } from '../utils/cupBoostHelpers';
import { parseBoostRequestInfo, resolveBoostUrgency } from '../utils/boostUrgencyHelpers';
import { resolveBoostSurcharge } from '../utils/boostSurchargeHelpers';
import {
  findMatchingTopupPaymentTx,
  getGameTopupOrderItems,
  isGameTopupRefundTx,
  isGameTopupRequest,
} from '../utils/gameTopupHelpers';
import { isWalletDepositRecord } from '../utils/directQrPaymentHelpers';
const WizardAdminPanel = lazy(() => import('../components/WizardAdminPanel'));
import {
  compressImageFile, getShopImageCompressionOptions, uploadToImgBB, fetchRentKycPhotoUrl,
  getWheelNotifyFallback, saveWheelNotifyFallback,
  formatDateTimeLocal, getRecordTime, getActiveStatus, enforceNumberInput
} from '../utils/shopHelpers';
import {
  ADMIN_QUICK_REPLIES,
  buildAdminChatThreads,
  buildChatMessageContent,
  createMessageId,
  formatChatRelativeTime,
  getClearedChatTime,
  getMessagePreviewText,
  groupMessagesWithDividers,
  MAX_CHAT_RAW_IMAGE_BYTES,
  mergeMessagesById,
  parseChatMessageContent,
  readBlobAsDataUrl,
  resolveUserOnlineStatus
} from '../utils/chatInboxHelpers';
import { IN_GAME_REWARD_CATALOG, isLegendaryShoes } from '../utils/wheelHelpers';
import {
  CUSTOM_GAME_OPTION,
  buildGameOptions,
  findGamePreset,
  isPresetGameAvatar,
} from '../utils/gamePresets';
import {
  getAccountShareKey,
  isAccountAvailableForSale,
} from '../utils/accountShareHelpers';
import {
  getInstallmentConfig,
  validateInstallmentConfig,
  isInstallmentAvailable,
  calculateInstallmentPlan,
  formatVnd,
  resolveDownPaymentAmount,
  toFiniteNumber,
  toFiniteInteger,
} from '../utils/installmentHelpers';

const DEFAULT_INSTALLMENT_FORM = {
  enabled: false,
  downPaymentType: 'percent',
  downPaymentValue: '30',
  maxMonths: '6',
  monthlyInterestRate: '0',
};

const resolveSalePriceDetails = (baseRaw, discountedRaw) => {
  const discStr = String(discountedRaw ?? '').trim();
  const baseStr = String(baseRaw ?? '').trim();
  const discNum = Number(discStr);
  const baseNum = Number(baseStr);
  const hasDiscount = discStr !== '' && Number.isFinite(discNum) && discNum > 0;
  const activePrice = hasDiscount
    ? discNum
    : (baseStr !== '' && Number.isFinite(baseNum) && baseNum > 0 ? baseNum : 0);
  const resolvedOldPrice = hasDiscount && baseStr !== '' && Number.isFinite(baseNum) && baseNum > 0
    ? Math.round(baseNum)
    : null;
  return {
    activePrice: Math.round(activePrice),
    oldPrice: resolvedOldPrice,
    hasDiscount,
  };
};

const getOrderInfo = (rawInfo) => {
  if (!rawInfo) return {};
  if (typeof rawInfo === 'string') {
    try {
      const parsed = JSON.parse(rawInfo);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }
  return typeof rawInfo === 'object' ? rawInfo : {};
};

const AdminScreen = ({
  renderNavbar, currentUser, setCurrentUser, setCurrentView, showToast,
  accountsDb, setAccountsDb, usersDb, setUsersDb, transactionsDb, setTransactionsDb,
  boostingDb, setBoostingDb, boostingRequests, setBoostingRequests,
  depositRequests, setDepositRequests, rentRequests, setRentRequests,
  vouchersDb, setVouchersDb, messagesDb, setMessagesDb,
  wheelItemsMoneyDb, setWheelItemsMoneyDb, wheelItemsSpinDb, setWheelItemsSpinDb,
  wheelConfig, setWheelConfig, wheelCountdown,
  wizardEventConfig, setWizardEventConfig, wizardCardItems, setWizardCardItems,
  mtcGameConfig, mtcServerRegistry, isMtcGameOpen, isMtcWebPlayPublic,
  handleSaveMtcGameConfig, handleRefreshMtcTunnel,
  depositBonusConfig, setDepositBonusConfig, visitorCount,
  adminTab, setAdminTab, adminGame, setAdminGame,
  adminAccGameAvatar, setAdminAccGameAvatar, adminCoverImage, setAdminCoverImage,
  adminDetailImages, setAdminDetailImages, adminRentOptions, setAdminRentOptions,
  adminBoostType, setAdminBoostType, adminBoostingImage, setAdminBoostingImage,
  adminBoostingPriceUnit, setAdminBoostingPriceUnit, adminGameAvatar, setAdminGameAvatar,
  adminRankOptions, setAdminRankOptions, adminBoostingCategoryFilter, setAdminBoostingCategoryFilter,
  adminBoostingGameFilter, setAdminBoostingGameFilter,
  adminWheelType, setAdminWheelType, adminWheelImage, setAdminWheelImage,
  adminWheelRewardType, setAdminWheelRewardType, adminWheelNotify, setAdminWheelNotify,
  adminConfigType, setAdminConfigType, adminSearchUser, setAdminSearchUser,
  adminMessageSearch, setAdminMessageSearch, activeChatUser, setActiveChatUser,
  chatMessagesEndRef, editingAccount, setEditingAccount, editingBoosting, setEditingBoosting,
  editingUser, setEditingUser, editingVoucher, setEditingVoucher, editingWheel, setEditingWheel,
  showAccModal, setShowAccModal, showBoostingModal, setShowBoostingModal,
  showUserModal, setShowUserModal, showVoucherModal, setShowVoucherModal,
  showWheelModal, setShowWheelModal, approveDepositModal, setApproveDepositModal,
  editRentModal, setEditRentModal, viewUserHistory, setViewUserHistory,
  visibleDepsAdmin, setVisibleDepsAdmin, visibleRentsAdmin, setVisibleRentsAdmin,
  visibleSpinsAdmin, setVisibleSpinsAdmin, visibleUsersCount, setVisibleUsersCount,
  isEventMultiPackage, setIsEventMultiPackage, crossfireText, setCrossfireText,
  isGlobalProcessing, setIsGlobalProcessing, setGlobalProgressText,
  setConfirmDialog, setFullScreenImage, setShowBossProfileModal, setShowBossStatModal,
  handleCheckBossPlayer, getGameInfo, copyToClipboard, sendDepositSuccessEmail,
  handleUndoTransaction, isProcessingActionRef, handleToggleBoostingFeatured,
  onlineUserIds = null, typingUsers = {}, sendChatTyping = null,
  chatSoundEnabled = true, onToggleChatSound = null,
  handleShareAccount = null, copiedShareAccKey = ''
}) => {
  const [accGameSelection, setAccGameSelection] = useState('');
  const [accCustomGameName, setAccCustomGameName] = useState('');
  const [adminInstallment, setAdminInstallment] = useState(DEFAULT_INSTALLMENT_FORM);
  const [adminBasePriceInput, setAdminBasePriceInput] = useState('');
  const [adminDiscountedPriceInput, setAdminDiscountedPriceInput] = useState('');
  const [adminCupPrices, setAdminCupPrices] = useState({ easy: '2000', normal: '4000', hard: '6000' });
  const [rentModalAction, setRentModalAction] = useState('stop');
  const [rentPenaltyInput, setRentPenaltyInput] = useState('0');
  const [loadingKycId, setLoadingKycId] = useState(null);
  const [adminChatFilter, setAdminChatFilter] = useState('all');
  const [adminTopupStatusFilter, setAdminTopupStatusFilter] = useState('all');
  const [adminChatDraft, setAdminChatDraft] = useState('');
  const [adminChatPendingImage, setAdminChatPendingImage] = useState(null);
  const [isUploadingChatImg, setIsUploadingChatImg] = useState(false);
  const [olderChatMeta, setOlderChatMeta] = useState({});
  const [showQuickReplies, setShowQuickReplies] = useState(false);
  const [isSendingAdminMsg, setIsSendingAdminMsg] = useState(false);
  const [showScrollBottomBtn, setShowScrollBottomBtn] = useState(false);
  const [unreadBelowCount, setUnreadBelowCount] = useState(0);
  const [clearedChatTick, setClearedChatTick] = useState(0);
  const chatScrollRef = useRef(null);
  const chatInputRef = useRef(null);
  const adminChatFileRef = useRef(null);
  const mobileTabBtnRefs = useRef({});
  const isNearBottomRef = useRef(true);
  const prevActiveChatIdRef = useRef(null);
  const prevLastMsgIdRef = useRef(null);
  const markingReadForRef = useRef(null);
  const pendingImgPreviewUrlRef = useRef(null);

  useEffect(() => {
    pendingImgPreviewUrlRef.current = adminChatPendingImage?.previewUrl || null;
  }, [adminChatPendingImage]);

  useEffect(() => {
    return () => {
      if (pendingImgPreviewUrlRef.current) {
        try { URL.revokeObjectURL(pendingImgPreviewUrlRef.current); } catch { /* ignore */ }
      }
    };
  }, []);

  const handleOpenRentKycPhotos = async (req, initialTarget = 'face') => {
    const faceKey = req?.info?.facePhotoKey || '';
    const cccdKey = req?.info?.cccdPhotoKey || '';
    if (!faceKey && !cccdKey) {
      return showToast('Đơn thuê này chưa có ảnh khuôn mặt / ảnh CCCD!', 'error');
    }
    if (loadingKycId) return;
    setLoadingKycId(req.id);
    showToast('Đang tải ảnh xác minh…', 'info');
    try {
      const entries = [];
      if (faceKey) entries.push({ kind: 'face', url: await fetchRentKycPhotoUrl(faceKey) });
      if (cccdKey) entries.push({ kind: 'cccd', url: await fetchRentKycPhotoUrl(cccdKey) });
      const images = entries.map((e) => e.url);
      const targetIdx = Math.max(0, entries.findIndex((e) => e.kind === initialTarget));
      setFullScreenImage({
        images,
        index: targetIdx,
        title: `Xác minh thuê nick #${req.accCode} — ${req.user} (1: Ảnh mặt, 2: Ảnh CCCD)`
      });
    } catch (err) {
      showToast(err?.message || 'Không thể tải ảnh xác minh!', 'error');
    } finally {
      setLoadingKycId(null);
    }
  };

  const regularRentRequests = useMemo(
    () => (rentRequests || []).filter((r) => getOrderInfo(r.info)?.orderType !== 'installment'),
    [rentRequests]
  );
  const installmentRequests = useMemo(
    () => (rentRequests || []).filter((r) => getOrderInfo(r.info)?.orderType === 'installment'),
    [rentRequests]
  );

  const regularBoostingRequests = useMemo(
    () => (boostingRequests || []).filter((r) => !isGameTopupRequest(r)),
    [boostingRequests]
  );
  const gameTopupRequests = useMemo(
    () => (boostingRequests || []).filter((r) => isGameTopupRequest(r)),
    [boostingRequests]
  );
  const pendingGameTopupCount = useMemo(
    () => gameTopupRequests.filter((r) => !r.status || r.status === 'Chờ xử lý' || r.status === 'Đang nạp').length,
    [gameTopupRequests]
  );
  const filteredGameTopupRequests = useMemo(() => {
    if (adminTopupStatusFilter === 'all') return gameTopupRequests;
    return gameTopupRequests.filter((r) => (r.status || 'Chờ xử lý') === adminTopupStatusFilter);
  }, [gameTopupRequests, adminTopupStatusFilter]);

  const copyTopupField = (value, label) => {
    const text = String(value ?? '');
    if (!text) return;
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text)
        .then(() => showToast(`Đã sao chép ${label}!`))
        .catch(() => showToast(`Không thể tự sao chép ${label}, vui lòng chọn tay.`, 'error'));
    } else {
      showToast(`Trình duyệt không hỗ trợ sao chép nhanh ${label}.`, 'error');
    }
  };

  const scrollAdminChatToBottom = useCallback((behavior = 'auto') => {
    const el = chatScrollRef.current;
    if (el) {
      if (behavior === 'smooth') {
        el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
      } else {
        el.scrollTop = el.scrollHeight;
      }
    } else {
      chatMessagesEndRef.current?.scrollIntoView({ behavior, block: 'end' });
    }
    isNearBottomRef.current = true;
    setShowScrollBottomBtn(false);
    setUnreadBelowCount(0);
  }, [chatMessagesEndRef]);

  const liveActiveChatUser = useMemo(() => {
    if (!activeChatUser) return null;
    return usersDb.find(u => u.id === activeChatUser.id) || activeChatUser;
  }, [activeChatUser, usersDb]);

  const chatInboxSummary = useMemo(() => {
    void clearedChatTick;
    return buildAdminChatThreads({
      usersDb,
      messagesDb,
      currentUserId: currentUser?.id,
      searchQuery: adminMessageSearch,
      filterMode: adminChatFilter,
      getClearedTime: (id) => getClearedChatTime(id),
    });
  }, [usersDb, messagesDb, currentUser?.id, adminMessageSearch, adminChatFilter, clearedChatTick]);

  const displayChatThreads = chatInboxSummary.threads;
  const totalUnreadAdmin = chatInboxSummary.totalUnreadMessages;

  const activeMessages = useMemo(() => {
    void clearedChatTick;
    if (!liveActiveChatUser?.id || !currentUser?.id) return [];
    const clearedTime = getClearedChatTime(liveActiveChatUser.id);
    return messagesDb
      .filter(m => {
        const isPair =
          (m.senderId === liveActiveChatUser.id && m.receiverId === currentUser.id) ||
          (m.senderId === currentUser.id && m.receiverId === liveActiveChatUser.id);
        return isPair && Number(m.timestamp || 0) > clearedTime;
      })
      .sort((a, b) => Number(a.timestamp || 0) - Number(b.timestamp || 0));
  }, [liveActiveChatUser?.id, currentUser?.id, messagesDb, clearedChatTick]);

  const groupedActiveMessages = useMemo(
    () => groupMessagesWithDividers(activeMessages),
    [activeMessages]
  );

  const activeLastMessage = activeMessages.length > 0 ? activeMessages[activeMessages.length - 1] : null;
  const activeLastMsgId = activeLastMessage?.id || null;
  const activeLastMsgSenderId = activeLastMessage?.senderId || null;

  useEffect(() => {
    if (currentUser?.role !== 'admin' || adminTab !== 'messages' || !liveActiveChatUser?.id || !currentUser?.id) {
      markingReadForRef.current = null;
      return;
    }
    const clearedTime = getClearedChatTime(liveActiveChatUser.id);
    const hasUnread = messagesDb.some(
      m =>
        m.senderId === liveActiveChatUser.id &&
        m.receiverId === currentUser.id &&
        !m.isRead &&
        Number(m.timestamp || 0) > clearedTime
    );
    if (!hasUnread) {
      markingReadForRef.current = null;
      return;
    }
    const markKey = `${liveActiveChatUser.id}:${messagesDb.length}`;
    if (markingReadForRef.current === markKey) return;
    markingReadForRef.current = markKey;

    setMessagesDb(prev =>
      prev.map(m =>
        m.senderId === liveActiveChatUser.id &&
        m.receiverId === currentUser.id &&
        !m.isRead &&
        Number(m.timestamp || 0) > clearedTime
          ? { ...m, isRead: true }
          : m
      )
    );
    supabase
      .from('messages')
      .update({ isRead: true })
      .eq('senderId', liveActiveChatUser.id)
      .eq('receiverId', currentUser.id)
      .eq('isRead', false)
      .then(({ error }) => {
        if (error) markingReadForRef.current = null;
      });
  }, [adminTab, liveActiveChatUser?.id, currentUser?.id, currentUser?.role, messagesDb, clearedChatTick, setMessagesDb]);

  useEffect(() => {
    if (adminTab === 'messages') {
      window.scrollTo(0, 0);
    }
    const activeBtn = mobileTabBtnRefs.current[adminTab];
    if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
      activeBtn.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    }
  }, [adminTab]);

  useEffect(() => {
    if (currentUser?.role !== 'admin' || adminTab !== 'messages' || !liveActiveChatUser?.id) {
      prevActiveChatIdRef.current = null;
      prevLastMsgIdRef.current = null;
      return undefined;
    }

    const prevChatId = prevActiveChatIdRef.current;
    const isConversationSwitch = prevChatId !== liveActiveChatUser.id;
    prevActiveChatIdRef.current = liveActiveChatUser.id;

    if (isConversationSwitch) {
      if (prevChatId && sendChatTyping) {
        sendChatTyping(prevChatId, false);
      }
      prevLastMsgIdRef.current = activeLastMsgId;
      isNearBottomRef.current = true;
      setShowScrollBottomBtn(false);
      setUnreadBelowCount(0);
      setShowQuickReplies(false);
      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => {
          scrollAdminChatToBottom('auto');
        });
      });
      const timer = setTimeout(() => {
        scrollAdminChatToBottom('auto');
      }, 60);
      return () => {
        cancelAnimationFrame(raf1);
        cancelAnimationFrame(raf2);
        clearTimeout(timer);
      };
    }

    if (activeLastMsgId && activeLastMsgId !== prevLastMsgIdRef.current) {
      const wasEmpty = !prevLastMsgIdRef.current;
      prevLastMsgIdRef.current = activeLastMsgId;
      if (wasEmpty) {
        let raf2 = 0;
        const raf1 = requestAnimationFrame(() => {
          raf2 = requestAnimationFrame(() => {
            scrollAdminChatToBottom('auto');
          });
        });
        const timer = setTimeout(() => {
          scrollAdminChatToBottom('auto');
        }, 60);
        return () => {
          cancelAnimationFrame(raf1);
          cancelAnimationFrame(raf2);
          clearTimeout(timer);
        };
      }
      if (activeLastMsgSenderId === currentUser?.id || isNearBottomRef.current) {
        const raf = requestAnimationFrame(() => {
          scrollAdminChatToBottom('smooth');
        });
        return () => cancelAnimationFrame(raf);
      }
      setShowScrollBottomBtn(true);
      setUnreadBelowCount(prev => prev + 1);
    }
    return undefined;
  }, [adminTab, liveActiveChatUser?.id, activeLastMsgId, activeLastMsgSenderId, currentUser?.id, currentUser?.role, scrollAdminChatToBottom, sendChatTyping]);

  const accGameOptions = useMemo(
    () => buildGameOptions(accountsDb, boostingDb, getGameInfo),
    [accountsDb, boostingDb, getGameInfo]
  );

  const getGameInfoRef = useRef(getGameInfo);
  getGameInfoRef.current = getGameInfo;
  const accGameOptionsRef = useRef(accGameOptions);
  accGameOptionsRef.current = accGameOptions;
  const setAdminAccGameAvatarRef = useRef(setAdminAccGameAvatar);
  setAdminAccGameAvatarRef.current = setAdminAccGameAvatar;

  useEffect(() => {
    if (!showAccModal) return;
    if (editingAccount) {
      const gInfo = getGameInfoRef.current(editingAccount.game);
      const cleanName = String(gInfo?.name || '').trim();
      const matched = accGameOptionsRef.current.find(
        (opt) => opt.name.toLowerCase() === cleanName.toLowerCase()
      );
      if (matched) {
        setAccGameSelection(matched.name);
        setAccCustomGameName('');
        if (!gInfo?.avatar && matched.avatar) {
          setAdminAccGameAvatarRef.current(matched.avatar);
        }
      } else if (cleanName) {
        setAccGameSelection(CUSTOM_GAME_OPTION);
        setAccCustomGameName(cleanName);
      } else {
        setAccGameSelection('');
        setAccCustomGameName('');
      }
    } else {
      setAccGameSelection('');
      setAccCustomGameName('');
    }
  }, [showAccModal, editingAccount]);

  useEffect(() => {
    if (!showAccModal) return;
    if (editingAccount) {
      setAdminBasePriceInput(
        editingAccount.oldPrice || editingAccount.price
          ? String(editingAccount.oldPrice || editingAccount.price)
          : ''
      );
      setAdminDiscountedPriceInput(
        editingAccount.oldPrice && editingAccount.price !== undefined && editingAccount.price !== null
          ? String(editingAccount.price)
          : ''
      );
      const existingInstallment = getInstallmentConfig(editingAccount);
      if (existingInstallment && existingInstallment.enabled) {
        setAdminInstallment({
          enabled: true,
          downPaymentType: existingInstallment.downPaymentType === 'vnd' ? 'vnd' : 'percent',
          downPaymentValue: Number.isFinite(existingInstallment.downPaymentValue)
            ? String(existingInstallment.downPaymentValue)
            : '',
          maxMonths: Number.isFinite(existingInstallment.maxMonths)
            ? String(existingInstallment.maxMonths)
            : '',
          monthlyInterestRate: Number.isFinite(existingInstallment.monthlyInterestRate)
            ? String(existingInstallment.monthlyInterestRate)
            : '0',
        });
      } else {
        setAdminInstallment(DEFAULT_INSTALLMENT_FORM);
      }
    } else {
      setAdminBasePriceInput('');
      setAdminDiscountedPriceInput('');
      setAdminInstallment(DEFAULT_INSTALLMENT_FORM);
    }
  }, [showAccModal, editingAccount]);

  const handleAccGameChange = (nextVal) => {
    setAccGameSelection(nextVal);
    if (nextVal === CUSTOM_GAME_OPTION) {
      setAccCustomGameName('');
      if (isPresetGameAvatar(adminAccGameAvatar)) {
        setAdminAccGameAvatar(null);
      }
      return;
    }
    setAccCustomGameName('');
    const matched = accGameOptions.find((opt) => opt.name === nextVal);
    setAdminAccGameAvatar(matched?.avatar || findGamePreset(nextVal)?.avatar || null);
  };

  if (currentUser?.role !== 'admin') {
    return (
      <div className="min-h-screen bg-[#F6F7F9] flex flex-col items-center justify-center p-6 text-[#4B5563]">
        <div className="bg-white border border-[#E2E6ED] rounded-2xl shadow p-6 max-w-md w-full text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex items-center justify-center text-[#C81B3A]">
            <AlertCircle size={24} aria-hidden="true" />
          </div>
          <h2 className="text-lg font-semibold text-[#0D1117]">Bạn không có quyền truy cập Panel Admin</h2>
          <p className="text-xs text-[#6B7280]">Vui lòng đăng nhập bằng tài khoản quản trị viên để sử dụng bảng điều khiển.</p>
          <button type="button" onClick={() => setCurrentView('dashboard')} className="btn-royal-primary rounded-lg w-full text-sm cursor-pointer">
            Quay về trang chủ
          </button>
        </div>
      </div>
    );
  }

  const handleFileUpload = async (e, isCover) => {
    const files = Array.from(e.target.files);
    if (!files.length) return;

    // Tối ưu hóa: Nén ảnh sắc nét (1920px, <= 0.7MB, WebP hoặc tự fallback JPEG trên Safari/iOS)
    const options = getShopImageCompressionOptions('account');

    try {
      if (isCover && files[0]) {
        const compressedFile = await compressImageFile(files[0], options);
        const reader = new FileReader();
        reader.onloadend = () => setAdminCoverImage(reader.result);
        reader.readAsDataURL(compressedFile);
      } else if (!isCover) {
        for (const file of files) {
          const compressedFile = await compressImageFile(file, options);
          const reader = new FileReader();
          reader.onloadend = () => setAdminDetailImages(prev => [...prev, reader.result]);
          reader.readAsDataURL(compressedFile);
        }
      }
    } catch (error) {
      console.error("Lỗi nén ảnh:", error);
      showToast("Có lỗi xảy ra khi nén ảnh!", "error");
    }
  };

  const handleAccGameAvatarUpload = async (e) => {
    const file = e.target.files[0];
    if (file) {
      const options = getShopImageCompressionOptions('icon');
      try {
        const compressedFile = await compressImageFile(file, options);
        const reader = new FileReader();
        reader.onloadend = () => setAdminAccGameAvatar(reader.result);
        reader.readAsDataURL(compressedFile);
      } catch {
        const reader = new FileReader();
        reader.onloadend = () => setAdminAccGameAvatar(reader.result);
        reader.readAsDataURL(file);
      }
    }
  };

  const handleSaveAccount = async (e) => {
    e.preventDefault();

    const selectedGameName = (
      accGameSelection === CUSTOM_GAME_OPTION
        ? accCustomGameName
        : (accGameSelection || e.target.game?.value || '')
    ).trim();

    if (!selectedGameName) {
      showToast('Vui lòng chọn hoặc nhập tên game!', 'error');
      return;
    }

    const { activePrice, oldPrice: resolvedOldPrice } = resolveSalePriceDetails(
      e.target.basePrice?.value ?? adminBasePriceInput,
      e.target.discountedPrice?.value ?? adminDiscountedPriceInput
    );
    const installmentValidation = validateInstallmentConfig(adminInstallment, activePrice);
    if (!installmentValidation.valid) {
      showToast(installmentValidation.error, 'error');
      return;
    }

    if (isGlobalProcessing) return;
    setIsGlobalProcessing(true);
    setGlobalProgressText("Đang xử lý dữ liệu và hình ảnh...");
    showToast("Đang xử lý ảnh và lưu dữ liệu (có thể hơi lâu)...", "info");

    try {
      let finalCoverImage = adminCoverImage;
      if (finalCoverImage && finalCoverImage.startsWith('data:image/')) {
        finalCoverImage = await uploadToImgBB(finalCoverImage, 'accounts');
      }

      let finalDetailImages = [];
      for (let img of adminDetailImages) {
        if (img && img.startsWith('data:image/')) {
          const url = await uploadToImgBB(img, 'accounts');
          finalDetailImages.push(url);
        } else {
          finalDetailImages.push(img);
        }
      }

      const isFeatured = e.target.isFeatured?.checked || false;
      const allowQuantity = e.target.allowQuantity?.checked || false;
      const maxQuantityPerOrder = parseInt(e.target.maxQuantityPerOrder?.value) || 0;
      let resolvedAvatar = adminAccGameAvatar || findGamePreset(selectedGameName)?.avatar || null;
      if (resolvedAvatar && resolvedAvatar.startsWith('data:image')) {
        setGlobalProgressText("Đang tải lên Avatar Game...");
        resolvedAvatar = await uploadToImgBB(resolvedAvatar, 'accounts');
      }
      const gamePayload = {
        name: selectedGameName,
        avatar: resolvedAvatar,
        isFeatured,
        allowQuantity,
        maxQuantityPerOrder,
      };
      if (adminInstallment.enabled) {
        gamePayload.installment = {
          enabled: true,
          downPaymentType: adminInstallment.downPaymentType === 'percent' ? 'percent' : 'vnd',
          downPaymentValue: toFiniteNumber(adminInstallment.downPaymentValue),
          maxMonths: toFiniteInteger(adminInstallment.maxMonths),
          monthlyInterestRate: toFiniteNumber(adminInstallment.monthlyInterestRate),
        };
      }
      const tagsString = e.target.tags.value;
      const validRentOptions = adminRentOptions.filter(opt => opt.time.trim() !== '' && opt.price !== '').map(opt => ({ time: opt.time, bonusTime: opt.bonusTime || '', price: parseInt(opt.price) }));
      const rawRentDeposit = parseInt(e.target.rentDeposit?.value || '0', 10) || 0;
      if (validRentOptions.length > 0) {
        gamePayload.rentDeposit = Math.max(1000000, rawRentDeposit || 1000000);
      }
      const finalGameStr = JSON.stringify(gamePayload);
      const accData = {
        code: e.target.code.value,
        stock: e.target.stock?.value !== undefined ? parseInt(e.target.stock.value) : 1,
        tier: e.target.tier.value,
        game: finalGameStr,
        title: e.target.title.value,
        tags: tagsString,
        price: activePrice,
        oldPrice: resolvedOldPrice,
        rentPricePerHour: e.target.discountedRentPrice?.value ? parseInt(e.target.discountedRentPrice.value) : (parseInt(e.target.baseRentPrice.value) || 0),
        oldRentPrice: e.target.discountedRentPrice?.value ? parseInt(e.target.baseRentPrice.value) : null,
        rentDiscountPercent: parseInt(e.target.rentDiscountPercent?.value) || 0,
        rentOptions: validRentOptions,
        rentedUntil: editingAccount ? editingAccount.rentedUntil : null,
        rentStartedAt: editingAccount ? editingAccount.rentStartedAt : null,
        currentRenterId: editingAccount ? editingAccount.currentRenterId : null,
        coverImage: finalCoverImage || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&q=80&w=600&h=300',
        detailImages: finalDetailImages,
        description: e.target.desc.value,
        tagColor: 'bg-white/[0.06] text-[#A1A1AA] border-white/[0.12]',
        accUsername: e.target.accUsername.value,
        accPassword: e.target.accPassword.value,
        accEmail: e.target.accEmail.value,
        accPhone: e.target.accPhone.value
      };

      if (editingAccount) {
        const { data, error } = await supabase.from('accounts').update(accData).eq('id', editingAccount.id).select();

        if (error) {
          showToast("Lỗi cập nhật: " + error.message, 'error');
        } else if (data && data.length > 0) {
          let savedAcc = { ...data[0], tags: tagsString.split(',').map(t => t.trim()) };
          setAccountsDb(accountsDb.map(a => a.id === editingAccount.id ? savedAcc : a));
          showToast("Đã lưu chỉnh sửa Nick!");
          setShowAccModal(false);
        }
      } else {
        const newAccData = { ...accData, id: crypto.randomUUID() };
        const { data, error } = await supabase.from('accounts').insert([newAccData]).select();

        if (error) {
          showToast("Lỗi đăng bán: " + error.message, 'error');
        } else if (data && data.length > 0) {
          let newAcc = { ...data[0], tags: tagsString.split(',').map(t => t.trim()) };
          setAccountsDb([newAcc, ...accountsDb]);
          showToast("Đăng bán Nick thành công!");
          setShowAccModal(false);
        }
      }
    } catch (err) {
      showToast("Lỗi hệ thống: " + err.message, 'error');
    } finally {
      setIsGlobalProcessing(false);
      setGlobalProgressText('');
    }
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    const userData = {
      name: e.target.name.value,
      phone: e.target.phone.value,
      email: e.target.email.value,
      balance: parseInt(e.target.balance.value),
      spins: parseInt(e.target.spins.value || 0),
      role: e.target.role.value,
      is_trusted: e.target.is_trusted.checked
    };

    if (isGlobalProcessing) return;
    setIsGlobalProcessing(true);
    setShowUserModal(false);
    showToast("Đang xử lý thông tin người dùng...", "info");

    try {
      const { error } = await supabase.from('users').update(userData).eq('id', editingUser.id);
      if (error) {
        showToast("Lỗi cập nhật hệ thống: " + error.message, 'error');
        setShowUserModal(true);
      } else {
        const finalUser = { ...editingUser, ...userData };
        setUsersDb(usersDb.map(u => u.id === editingUser.id ? finalUser : u));
        if (currentUser && currentUser?.id === editingUser.id) setCurrentUser(finalUser);
        showToast("Cập nhật thông tin Người dùng thành công!");
      }
    } finally {
      setIsGlobalProcessing(false);
    }
  };

  const handleSaveBoosting = async (e) => {
    e.preventDefault();

    if (isGlobalProcessing) return;
    setIsGlobalProcessing(true);
    setShowBoostingModal(false);

    try {
      let finalImage = "";
      if (adminBoostingImage && adminBoostingImage.length > 0) {
        const imagesArray = adminBoostingImage;
        const uploadedImages = [];
        for (let i = 0; i < imagesArray.length; i++) {
          const img = imagesArray[i];
          setGlobalProgressText(`Đang xử lý và tải ảnh lên... (${i + 1}/${imagesArray.length})`);
          if (img.startsWith('data:image')) {
            const url = await uploadToImgBB(img, 'boosting');
            uploadedImages.push(url);
          } else {
            uploadedImages.push(img);
          }
        }
        finalImage = uploadedImages.join(',');
      } else {
        setGlobalProgressText("Đang lưu dịch vụ...");
      }

      let finalGameAvatarUrl = "";
      if (adminGameAvatar) {
        if (adminGameAvatar.startsWith('data:image')) {
          setGlobalProgressText("Đang tải lên Avatar Game...");
          finalGameAvatarUrl = await uploadToImgBB(adminGameAvatar, 'boosting');
        } else {
          finalGameAvatarUrl = adminGameAvatar;
        }
      }

      const type = e.target.boostType.value;
      let validOptions = [];
      const parseSmartPrice = (priceStr) => {
        if (!priceStr) return 0;
        const str = priceStr.trim().toLowerCase();
        const kMatch = str.match(/^(\d+)k\s*\/\s*(\d+)/);
        if (kMatch) {
          const total = parseInt(kMatch[1]) * 1000;
          const pts = parseInt(kMatch[2]);
          return pts > 0 ? Math.round(total / pts) : 0;
        }
        const divMatch = str.match(/^(\d+)\s*\/\s*(\d+)/);
        if (divMatch) {
          const total = parseInt(divMatch[1]);
          const pts = parseInt(divMatch[2]);
          return pts > 0 ? Math.round(total / pts) : 0;
        }
        return parseInt(str) || 0;
      };
      if (type === 'cup') {
        validOptions = [
          { key: 'easy', label: 'Map Dễ', price: Math.max(0, parseInt(adminCupPrices.easy, 10) || 2000) },
          { key: 'normal', label: 'Map Thường', price: Math.max(0, parseInt(adminCupPrices.normal, 10) || 4000) },
          { key: 'hard', label: 'Map Khó', price: Math.max(0, parseInt(adminCupPrices.hard, 10) || 6000) }
        ];
      } else if (adminConfigType === 'points_cumulative') {
        validOptions = crossfireText.split('\n').filter(line => line.trim() !== '').map((line, idx) => {
          const parts = line.split('|').map(s => s.trim());
          let name = parts[0];
          let points = 0;
          let price = 0;
          if (parts.length === 2) {
            price = parseSmartPrice(parts[1]);
            points = idx;
          } else if (parts.length >= 3) {
            points = parseInt(parts[1]) || 0;
            price = parseSmartPrice(parts[2]);
          }
          return { rank: name, name: name, points: points, price: price };
        });
      } else {
        validOptions = adminRankOptions.filter(opt => opt.rank.trim() !== '' && opt.price !== '').map(opt => ({ rank: opt.rank, price: parseInt(opt.price), comboPrice: parseInt(opt.comboPrice) || 0, inputType: opt.inputType || 'bac', maxPoints: parseInt(opt.maxPoints) || 0, basePoints: parseInt(opt.basePoints) || 0, tierCount: parseInt(opt.tierCount) || 1 }));
      }
      const isMulti = type === 'rank' || type === 'cup' || (type === 'event' && isEventMultiPackage);

      const boostData = {
        id: editingBoosting ? editingBoosting.id : Date.now(),
        type: type,
        require_login: type === 'event' ? e.target.requireLogin?.checked : true,
        allow_quantity: type === 'event' && !isEventMultiPackage ? (e.target.allowQuantity?.checked || false) : false,
        price: isMulti && validOptions.length > 0 ? Math.min(...validOptions.map(o => o.price)) : (e.target.discountedPrice?.value ? parseInt(e.target.discountedPrice.value) : (parseInt(e.target.basePrice?.value) || 0)),
        oldPrice: isMulti && validOptions.length > 0 ? null : (e.target.discountedPrice?.value ? parseInt(e.target.basePrice.value) : null),
        discountPercent: type === 'cup' ? 0 : (isMulti ? (parseInt(e.target.discountPercent?.value) || 0) : 0),
        priceUnit: type === 'cup' ? (adminBoostingPriceUnit.trim() || 'map') : (adminBoostingPriceUnit.trim() || ''),
        rankOptions: isMulti ? validOptions : [],
        image: finalImage,
        game: JSON.stringify({ name: e.target.game?.value || '', avatar: finalGameAvatarUrl, isFeatured: e.target.isFeatured?.checked || false, maxQuantityPerOrder: parseInt(e.target.maxQuantityPerOrder?.value) || 0 }),
        title: (type === 'rank' || type === 'cup') ? (e.target.title?.value || '') : (e.target.eventName?.value || ''),
        desc: (type === 'rank' || type === 'cup') ? (e.target.desc?.value || '') : (e.target.amount?.value || '')
      };
      if (editingBoosting) {
        const isDefaultFallback = Boolean(editingBoosting.__isDefaultCupFallback);
        const { data, error } = isDefaultFallback
          ? await supabase.from('boosting').upsert([boostData], { onConflict: 'id' }).select()
          : await supabase.from('boosting').update(boostData).eq('id', editingBoosting.id).select();
        if (error) {
          showToast("Lỗi cập nhật: " + error.message, 'error');
          setShowBoostingModal(true);
          return;
        }
        const savedRow = (data && data.length > 0) ? data[0] : boostData;
        setBoostingDb(prev => {
          const exists = prev.some(b => b.id === savedRow.id);
          const next = exists ? prev.map(b => b.id === savedRow.id ? savedRow : b) : [savedRow, ...prev];
          try { localStorage.setItem('shop_boosting_db', JSON.stringify(next)); } catch { /* ignore */ }
          return next;
        });
        showToast("Sửa dịch vụ thành công!");
      } else {
        const { data, error } = await supabase.from('boosting').insert([boostData]).select();
        if (error) {
          showToast("Lỗi thêm dịch vụ: " + error.message, 'error');
          setShowBoostingModal(true);
          return;
        }
        if (data && data.length > 0) setBoostingDb([data[0], ...boostingDb]);
        showToast("Thêm dịch vụ thành công!");
      }
    } finally {
      setIsGlobalProcessing(false);
      setGlobalProgressText('');
    }
  };

  const handleBoostingImageUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length > 0) {
      const options = getShopImageCompressionOptions('account');
      try {
        const promises = files.map(async (file) => {
          let targetFile = file;
          try {
            targetFile = await compressImageFile(file, options);
          } catch (err) {
            console.error("Lỗi nén ảnh, dùng ảnh gốc:", err);
          }
          return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result);
            reader.readAsDataURL(targetFile);
          });
        });
        const base64s = await Promise.all(promises);
        setAdminBoostingImage(prev => [...(prev || []), ...base64s]);
      } catch (error) {
        console.error("Lỗi xử lý nén ảnh:", error);
        showToast("Có lỗi xảy ra khi nén ảnh!", "error");
      }
    }
  };

  const handleGameAvatarUpload = async (e) => {
    const file = e.target.files[0];
    if (file) {
      const options = getShopImageCompressionOptions('icon');
      try {
        const compressedFile = await compressImageFile(file, options);
        const reader = new FileReader();
        reader.onloadend = () => setAdminGameAvatar(reader.result);
        reader.readAsDataURL(compressedFile);
      } catch (err) {
        console.error("Lỗi nén ảnh Avatar Game:", err);
        const reader = new FileReader();
        reader.onloadend = () => setAdminGameAvatar(reader.result);
        reader.readAsDataURL(file);
      }
    }
  };

  const handleWheelImageUpload = async (e) => {
    const file = e.target.files[0];
    if (file) {
      const options = getShopImageCompressionOptions('icon');
      try {
        const compressedFile = await compressImageFile(file, options);
        const reader = new FileReader();
        reader.onloadend = () => setAdminWheelImage(reader.result);
        reader.readAsDataURL(compressedFile);
      } catch (err) {
        console.error("Lỗi nén ảnh vòng quay:", err);
        const reader = new FileReader();
        reader.onloadend = () => setAdminWheelImage(reader.result);
        reader.readAsDataURL(file);
      }
    }
  };

  const handleSaveWheel = async (e) => {
    e.preventDefault();

    if (isGlobalProcessing) return;
    setIsGlobalProcessing(true);
    setShowWheelModal(false);

    try {
      let finalImage = adminWheelImage;
      if (adminWheelImage && adminWheelImage.startsWith('data:image')) {
        showToast("Đang tối ưu & tải ảnh phần thưởng lên CDN...", "info");
        finalImage = await uploadToImgBB(adminWheelImage, 'wheel');
      } else {
        showToast("Đang xử lý phần thưởng...", "info");
      }

      if (!finalImage) {
        const checkType = e.target.type.value;
        const checkName = (e.target.name.value || '').toLowerCase();
        if (checkType === 'game_coins' || checkName.includes('xu')) {
          finalImage = '/game-assets/gold_coin.png';
        } else if (checkType === 'game_attacks' || checkName.includes('lượt đánh')) {
          finalImage = '/game-assets/weapon_song_dao.png';
        }
      }

      const isNotifyChecked = Boolean(adminWheelNotify);
      const wheelData = {
        id: editingWheel ? editingWheel.id : `WHEEL${Date.now()}`,
        name: e.target.name.value,
        type: e.target.type.value,
        value: parseInt(e.target.value.value) || 0,
        rate: e.target.rate.value,
        quantity: parseInt(e.target.quantity.value) || 0,
        color: e.target.color.value || '#f43f5e',
        image: finalImage,
        wheel_type: adminWheelType,
        notify_on_win: isNotifyChecked
      };
      saveWheelNotifyFallback(wheelData.id, isNotifyChecked);

      let queryError = null;
      if (editingWheel) {
        const { error } = await supabase.from('wheel_items').update(wheelData).eq('id', editingWheel.id);
        queryError = error;
      } else {
        const { error } = await supabase.from('wheel_items').insert([wheelData]);
        queryError = error;
      }

      if (queryError && queryError.message && (queryError.message.includes('notify_on_win') || queryError.code === '42703')) {
        const safeWheelData = { ...wheelData };
        delete safeWheelData.notify_on_win;
        if (editingWheel) {
          const { error: errRetry } = await supabase.from('wheel_items').update(safeWheelData).eq('id', editingWheel.id);
          queryError = errRetry;
        } else {
          const { error: errRetry } = await supabase.from('wheel_items').insert([safeWheelData]);
          queryError = errRetry;
        }
      }

      if (queryError) {
        showToast("Lỗi: " + queryError.message, 'error');
        setShowWheelModal(true);
        return;
      }

      if (adminWheelType === 'money') {
        const nextList = editingWheel
          ? wheelItemsMoneyDb.map(w => w.id === editingWheel.id ? wheelData : w)
          : [...wheelItemsMoneyDb, wheelData];
        setWheelItemsMoneyDb(nextList);
        try { localStorage.setItem('shop_wheel_money', JSON.stringify(nextList)); } catch { /* ignore */ }
      } else {
        const nextList = editingWheel
          ? wheelItemsSpinDb.map(w => w.id === editingWheel.id ? wheelData : w)
          : [...wheelItemsSpinDb, wheelData];
        setWheelItemsSpinDb(nextList);
        try { localStorage.setItem('shop_wheel_spin', JSON.stringify(nextList)); } catch { /* ignore */ }
      }

      showToast(editingWheel ? "Sửa phần thưởng thành công!" : "Thêm phần thưởng thành công!");
    } finally {
      setIsGlobalProcessing(false);
    }
  };

  const handleToggleWheelNotify = async (item) => {
    const currentVal = Boolean(item.notify_on_win ?? getWheelNotifyFallback(item.id));
    const nextVal = !currentVal;
    saveWheelNotifyFallback(item.id, nextVal);
    const updatedItem = { ...item, notify_on_win: nextVal };

    if (adminWheelType === 'money') {
      const nextList = wheelItemsMoneyDb.map(w => w.id === item.id ? updatedItem : w);
      setWheelItemsMoneyDb(nextList);
      try { localStorage.setItem('shop_wheel_money', JSON.stringify(nextList)); } catch { /* ignore */ }
    } else {
      const nextList = wheelItemsSpinDb.map(w => w.id === item.id ? updatedItem : w);
      setWheelItemsSpinDb(nextList);
      try { localStorage.setItem('shop_wheel_spin', JSON.stringify(nextList)); } catch { /* ignore */ }
    }

    try {
      const { error } = await supabase.from('wheel_items').update({ notify_on_win: nextVal }).eq('id', item.id);
      if (error) {
        if (error.message && (error.message.includes('notify_on_win') || error.code === '42703')) {
          showToast(nextVal ? `Đã bật thông báo cho "${item.name}"!` : `Đã tắt thông báo cho "${item.name}"!`, "info");
          return;
        }
        console.warn("Lỗi update notify_on_win:", error);
      }
      showToast(nextVal ? `Đã bật thông báo Discord cho "${item.name}"!` : `Đã tắt thông báo Discord cho "${item.name}"!`, "success");
    } catch {
      showToast(nextVal ? `Đã bật thông báo cho "${item.name}"!` : `Đã tắt thông báo cho "${item.name}"!`, "info");
    }
  };

  const handleSaveVoucher = async (e) => {
    e.preventDefault();

    const voucherData = {
      code: e.target.code.value.trim().toUpperCase(),
      percent: parseInt(e.target.percent.value) || 0,
      bonusSpins: parseInt(e.target.bonusSpins.value) || 0,
      usageLimit: parseInt(e.target.usageLimit.value) || 0,
      userLimit: parseInt(e.target.userLimit.value) || 1,
      isActive: e.target.isActive.value === 'true'
    };

    if (isGlobalProcessing) return;
    setIsGlobalProcessing(true);
    setShowVoucherModal(false);
    showToast("Đang xử lý voucher...", "info");

    try {
      if (editingVoucher) {
        const { data, error } = await supabase.from('vouchers').update(voucherData).eq('id', editingVoucher.id).select();
        if (error) {
          showToast("Lỗi sửa: " + error.message, 'error');
          setShowVoucherModal(true);
          return;
        }

        setVouchersDb(vouchersDb.map(v => v.id === editingVoucher.id ? data[0] : v));
        showToast("Sửa mã khuyến mãi thành công!");
      } else {
        const { data, error } = await supabase.from('vouchers').insert([{ ...voucherData, id: Date.now() }]).select();
        if (error) {
          showToast("Lỗi tạo: " + error.message, 'error');
          setShowVoucherModal(true);
          return;
        }

        setVouchersDb([data[0], ...vouchersDb]);
        showToast("Tạo mã khuyến mãi thành công!");
      }
    } finally {
      setIsGlobalProcessing(false);
    }
  };

  const resetChatComposerHeight = () => {
    if (chatInputRef.current) {
      chatInputRef.current.style.height = 'auto';
    }
  };

  const clearAdminChatPendingImage = () => {
    setAdminChatPendingImage((prev) => {
      if (prev?.previewUrl) {
        try { URL.revokeObjectURL(prev.previewUrl); } catch { /* ignore */ }
      }
      return null;
    });
    if (adminChatFileRef.current) {
      adminChatFileRef.current.value = '';
    }
  };

  const handleSelectAdminChatImage = (file) => {
    if (!file) return;
    if (!String(file.type || '').startsWith('image/')) {
      showToast('Vui lòng chỉ chọn tệp hình ảnh (PNG, JPG, WebP).', 'error');
      return;
    }
    if (file.size > MAX_CHAT_RAW_IMAGE_BYTES) {
      showToast('Ảnh gốc tối đa 10MB trước khi nén.', 'error');
      return;
    }
    const previewUrl = URL.createObjectURL(file);
    setAdminChatPendingImage((prev) => {
      if (prev?.previewUrl) {
        try { URL.revokeObjectURL(prev.previewUrl); } catch { /* ignore */ }
      }
      return { file, previewUrl };
    });
  };

  const handleChatDraftChange = (e) => {
    const val = e.target.value;
    setAdminChatDraft(val);
    const el = e.target;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 112)}px`;
    if (liveActiveChatUser?.id) {
      sendChatTyping?.(liveActiveChatUser.id, val.trim().length > 0);
    }
  };

  const handleLoadOlderAdminMessages = async () => {
    const targetId = liveActiveChatUser?.id;
    if (!targetId || !currentUser?.id || activeMessages.length === 0) return;
    if (olderChatMeta[targetId]?.loading) return;
    const oldestTs = Number(activeMessages[0]?.timestamp || 0);
    if (!oldestTs) return;
    const clearedTime = getClearedChatTime(targetId);

    const scrollEl = chatScrollRef.current;
    const prevScrollHeight = scrollEl ? scrollEl.scrollHeight : 0;
    const prevScrollTop = scrollEl ? scrollEl.scrollTop : 0;

    setOlderChatMeta((prev) => ({
      ...prev,
      [targetId]: { ...(prev[targetId] || {}), loading: true },
    }));

    try {
      let query = supabase
        .from('messages')
        .select('*')
        .or(`and(senderId.eq.${targetId},receiverId.eq.${currentUser.id}),and(senderId.eq.${currentUser.id},receiverId.eq.${targetId})`)
        .lt('timestamp', oldestTs)
        .order('timestamp', { ascending: false })
        .limit(50);
      if (clearedTime > 0) {
        query = query.gt('timestamp', clearedTime);
      }
      const { data, error } = await query;
      if (error) {
        showToast('Không thể tải tin nhắn cũ: ' + error.message, 'error');
        setOlderChatMeta((prev) => ({
          ...prev,
          [targetId]: { loading: false, hasMore: true },
        }));
        return;
      }
      const rows = Array.isArray(data) ? data : [];
      if (rows.length > 0) {
        setMessagesDb((prev) => mergeMessagesById(prev, rows));
        requestAnimationFrame(() => {
          const el = chatScrollRef.current;
          if (el) {
            el.scrollTop = prevScrollTop + (el.scrollHeight - prevScrollHeight);
          }
        });
      }
      setOlderChatMeta((prev) => ({
        ...prev,
        [targetId]: { loading: false, hasMore: rows.length === 50 },
      }));
    } catch (err) {
      showToast('Không thể tải tin nhắn cũ: ' + (err?.message || 'Lỗi kết nối'), 'error');
      setOlderChatMeta((prev) => ({
        ...prev,
        [targetId]: { loading: false, hasMore: true },
      }));
    }
  };

  const submitAdminChatMessage = async () => {
    const textContent = adminChatDraft.trim();
    const pendingImg = adminChatPendingImage;
    if ((!textContent && !pendingImg) || !liveActiveChatUser || !currentUser || isSendingAdminMsg) return;

    setIsSendingAdminMsg(true);
    let uploadedImageUrl = '';
    if (pendingImg?.file) {
      setIsUploadingChatImg(true);
      try {
        const compressed = await compressImageFile(
          pendingImg.file,
          getShopImageCompressionOptions('chat')
        );
        const dataUrl = await readBlobAsDataUrl(compressed);
        uploadedImageUrl = await uploadToImgBB(dataUrl, 'chat');
      } catch (err) {
        showToast('Tải ảnh lên thất bại: ' + (err?.message || 'Lỗi không xác định'), 'error');
        setIsUploadingChatImg(false);
        setIsSendingAdminMsg(false);
        return;
      } finally {
        setIsUploadingChatImg(false);
      }
    }

    const finalContent = buildChatMessageContent({ text: textContent, imageUrl: uploadedImageUrl });
    if (!finalContent) {
      setIsSendingAdminMsg(false);
      return;
    }

    const newMsg = {
      id: createMessageId(),
      senderId: currentUser.id,
      receiverId: liveActiveChatUser.id,
      content: finalContent,
      timestamp: Date.now(),
      isRead: false
    };

    sendChatTyping?.(liveActiveChatUser.id, false);
    setAdminChatDraft('');
    setShowQuickReplies(false);
    resetChatComposerHeight();
    clearAdminChatPendingImage();
    setMessagesDb(prev => (prev.find(m => m.id === newMsg.id) ? prev : [...prev, newMsg]));

    try {
      const { error } = await supabase.from('messages').insert([newMsg]);
      if (error) {
        setMessagesDb(prev => prev.filter(m => m.id !== newMsg.id));
        setAdminChatDraft(textContent);
        showToast('Gửi tin nhắn thất bại: ' + error.message, 'error');
        return;
      }
      setTimeout(() => scrollAdminChatToBottom('smooth'), 40);
    } catch (err) {
      setMessagesDb(prev => prev.filter(m => m.id !== newMsg.id));
      setAdminChatDraft(textContent);
      showToast('Gửi tin nhắn thất bại: ' + (err?.message || 'Lỗi kết nối'), 'error');
    } finally {
      setIsSendingAdminMsg(false);
    }
  };

  const handleAdminSendMessage = async (e) => {
    e.preventDefault();
    await submitAdminChatMessage();
  };

  const handleDeleteChatAdmin = (userId) => {
    setConfirmDialog({
      title: 'Ẩn lịch sử chat',
      message: 'Bạn có chắc muốn dọn dẹp khung chat với khách hàng này không? (Khách hàng vẫn sẽ thấy tin nhắn bình thường)',
      onConfirm: () => {
        localStorage.setItem(`admin_cleared_chat_${userId}`, Date.now().toString());
        setClearedChatTick(t => t + 1);
        setActiveChatUser(null);
        showToast("Đã dọn dẹp lịch sử chat thành công!", "success");
      }
    });
  };

  const handleMarkAllReadAdmin = async () => {
    if (!currentUser?.id) return;
    const customerIds = new Set(usersDb.filter(u => String(u.role || '').toLowerCase() !== 'admin').map(u => u.id));
    setMessagesDb(prev => prev.map(m => {
      if (m.receiverId === currentUser.id && !m.isRead && customerIds.has(m.senderId)) {
        return { ...m, isRead: true };
      }
      return m;
    }));
    const { error } = await supabase
      .from('messages')
      .update({ isRead: true })
      .eq('receiverId', currentUser.id)
      .eq('isRead', false);
    if (error) {
      showToast('Không thể cập nhật trạng thái đã đọc: ' + error.message, 'error');
      return;
    }
    showToast('Đã đánh dấu tất cả tin nhắn là đã đọc!', 'success');
  };

  const totalRevenue = depositRequests
    .filter(d => d.status === 'Thành công' && isWalletDepositRecord(d))
    .reduce((sum, d) => sum + d.amount, 0);

  const filteredUsersList = usersDb.filter(u =>
    u.name.toLowerCase().includes(adminSearchUser.toLowerCase()) ||
    u.phone.includes(adminSearchUser) ||
    u.email.toLowerCase().includes(adminSearchUser.toLowerCase())
  );

  const currentAdminWheelDb = adminWheelType === 'money' ? wheelItemsMoneyDb : wheelItemsSpinDb;

  const handleChatStreamScroll = (e) => {
    const el = e.currentTarget;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const near = distanceFromBottom < 120;
    isNearBottomRef.current = near;
    if (near) {
      setShowScrollBottomBtn(false);
      setUnreadBelowCount(0);
    } else {
      setShowScrollBottomBtn(true);
    }
  };

  const pendingDepositsCount = depositRequests.filter(d => isWalletDepositRecord(d) && d.status === 'Chờ duyệt').length;
  const activeRentReqsCount = regularRentRequests.filter(r => r.status === 'Chờ xử lý' || r.status === 'Đã giao acc').length;
  const pendingInstallmentsCount = installmentRequests.filter(r => r.status === 'Chờ xử lý').length;

  const handleUpdateInstallmentStatus = async (reqRow, nextStatus) => {
    if (!nextStatus || nextStatus === reqRow.status) return;
    try {
      const { data, error } = await supabase
        .from('rent_requests')
        .update({ status: nextStatus })
        .eq('id', reqRow.id)
        .select();

      if (error || !data || data.length === 0) {
        showToast('Lỗi cập nhật trạng thái đơn trả góp: ' + (error?.message || 'Không thể lưu thay đổi'), 'error');
        return;
      }

      const updatedRow = data[0];
      const normalizedUpdated = {
        ...reqRow,
        ...updatedRow,
        accCode: updatedRow.accCode || updatedRow.acccode || reqRow.accCode || '',
        userId: updatedRow.userId || updatedRow.userid || reqRow.userId || '',
        info: getOrderInfo(updatedRow.info ?? reqRow.info),
        status: updatedRow.status || nextStatus,
      };

      setRentRequests((prev) => {
        const nextList = prev.map((item) => (String(item.id) === String(reqRow.id) ? normalizedUpdated : item));
        try {
          localStorage.setItem('shop_rent_db', JSON.stringify(nextList));
        } catch {
          /* ignore */
        }
        return nextList;
      });
      showToast(`Đã cập nhật trạng thái đơn #${reqRow.id} thành "${nextStatus}"!`, 'success');
    } catch (err) {
      showToast('Lỗi hệ thống khi cập nhật đơn trả góp: ' + (err?.message || 'Vui lòng thử lại'), 'error');
    }
  };

  const handleDeleteInstallmentRequest = (reqRow) => {
    setConfirmDialog({
      title: 'Xoá đơn trả góp',
      message: `Bạn có chắc chắn muốn xoá vĩnh viễn đơn trả góp #${reqRow.id} (${reqRow.user || ''})?`,
      onConfirm: async () => {
        try {
          const { error } = await supabase
            .from('rent_requests')
            .delete()
            .eq('id', reqRow.id);

          if (error) {
            showToast('Lỗi xoá đơn trả góp: ' + (error.message || 'Vui lòng thử lại'), 'error');
            return;
          }

          setRentRequests((prev) => {
            const nextList = prev.filter((item) => String(item.id) !== String(reqRow.id));
            try {
              localStorage.setItem('shop_rent_db', JSON.stringify(nextList));
            } catch {
              /* ignore */
            }
            return nextList;
          });
          showToast('Đã xoá đơn trả góp thành công!', 'success');
        } catch (err) {
          showToast('Có lỗi xảy ra khi xoá đơn trả góp: ' + (err?.message || 'Vui lòng thử lại'), 'error');
        }
      },
    });
  };

  const getInstallmentStatusCls = (status) => {
    if (status === 'Chờ xử lý') return 'bg-[#FEF6E6] text-[#8A4B00] border-[#FDE68A]';
    if (status === 'Đã duyệt' || status === 'Đang góp') return 'bg-[#EFF6FF] text-[#0A58CA] border-[#BFDBFE]';
    if (status === 'Hoàn tất') return 'bg-[#EAF8F2] text-[#065F46] border-[#A7F3D0]';
    if (status === 'Từ chối') return 'bg-[#FEF2F2] text-[#C81B3A] border-[#FECACA]';
    return 'bg-[#EEF1F5] text-[#4B5563] border-[#E2E6ED]';
  };

  const adminNavGroups = [
    {
      title: 'Vận hành',
      items: [
        { id: 'users', label: 'Người Dùng' },
        { id: 'messages', label: 'Hộp Thư', badge: totalUnreadAdmin },
        { id: 'deposits', label: 'Nạp Tiền', badge: pendingDepositsCount },
        { id: 'gametopup', label: 'Nạp Zingspeed Mobile -5%', shortLabel: 'Nạp Zing -5%', badge: pendingGameTopupCount },
        { id: 'rentreqs', label: 'Thuê Nick', badge: activeRentReqsCount },
        { id: 'installments', label: 'Trả Góp', badge: pendingInstallmentsCount },
      ],
    },
    {
      title: 'Sản phẩm & Dịch vụ',
      items: [
        { id: 'accs', label: 'Kho Nick' },
        { id: 'boosting', label: 'Cày Thuê' },
      ],
    },
    {
      title: 'Sự kiện & Game',
      items: [
        { id: 'wheel', label: 'Vòng Quay' },
        { id: 'wizard', label: 'Lật Thẻ Phù Thủy' },
        { id: 'mtc', label: 'Mộng Thiên Cửu' },
      ],
    },
  ];
  const adminAllTabs = adminNavGroups.flatMap(g => g.items);
  const activeAdminTab = adminAllTabs.find(t => t.id === adminTab);
  const isMessagesTab = adminTab === 'messages';

  const inputCls = 'w-full h-9 px-3 input-light text-sm';
  const textareaCls = 'w-full px-3 py-2 input-light text-sm';
  const panelCls = 'bg-white border border-[#E2E6ED] rounded-xl overflow-hidden shadow-sm';
  const tableHeaderCls = 'sticky top-0 z-10 bg-[#F6F7F9] border-b border-[#E2E6ED] text-xs font-semibold text-[#4B5563]';
  const modalBackdropCls = 'fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-[#0D1117]/60';
  const modalShellCls = 'bg-white border border-[#E2E6ED] rounded-2xl shadow-2xl modal-enter text-[#0D1117] overscroll-contain flex flex-col overflow-hidden';
  const modalHeaderCls = 'bg-[#F6F7F9] border-b border-[#E2E6ED] px-5 py-3.5 flex justify-between items-center gap-3 shrink-0';
  const modalCloseBtnCls = 'p-1.5 rounded-lg text-[#6B7280] hover:text-[#0D1117] hover:bg-[#EEF1F5] transition-colors duration-150 cursor-pointer';
  const emeraldBtnCls = 'btn-mint-success rounded-lg !min-h-[40px] cursor-pointer';

  const getNavBadgeCls = (tabId) => {
    if (tabId === 'messages') return 'bg-[#FEF2F2] text-[#C81B3A]';
    if (tabId === 'gametopup') return 'bg-[#FEF2F0] text-[#C83717]';
    if (tabId === 'deposits') return 'bg-[#FEF6E6] text-[#8A4B00]';
    return 'bg-[#EFF6FF] text-[#0A58CA]';
  };

  return (
    <div className={`${isMessagesTab ? 'h-[100dvh] flex flex-col overflow-hidden [&>header]:shrink-0' : 'min-h-screen'} bg-[#F6F7F9] text-[#0D1117] font-sans`}>
      {renderNavbar()}

      <div className={`${isMessagesTab ? 'flex-1 min-h-0 overflow-hidden' : 'min-h-[calc(100dvh-68px)]'} bg-[#F6F7F9] text-[#0D1117] flex flex-col lg:flex-row w-full`}>
        {/* SIDEBAR DESKTOP — EDGE-TO-EDGE */}
        <aside className="hidden lg:flex lg:flex-col w-60 shrink-0 min-h-0 bg-white border-r border-[#E2E6ED]">
          <div className="h-14 px-4 border-b border-[#E2E6ED] flex items-center text-sm font-semibold text-[#0D1117] shrink-0">
            Quản trị hệ thống
          </div>
          <nav aria-label="Điều hướng quản trị" className="p-2.5 space-y-1 flex-1 min-h-0 overflow-y-auto custom-scrollbar">
            {adminNavGroups.map((group, groupIdx) => (
              <div key={group.title} className={groupIdx > 0 ? 'pt-2' : ''}>
                <p className="text-[11px] font-semibold text-[#6B7280] px-2.5 pt-3 pb-1 uppercase tracking-wider">
                  {group.title}
                </p>
                <div className="space-y-0.5">
                  {group.items.map(tab => {
                    const isActive = adminTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setAdminTab(tab.id)}
                        className={`w-full h-9 px-2.5 rounded-r-lg text-[13px] flex items-center justify-between text-left transition-[background-color,color,border-color] duration-150 cursor-pointer ${
                          isActive
                            ? 'bg-[#EFF6FF] text-[#0A58CA] border-l-[3px] border-[#0A58CA] font-semibold'
                            : 'text-[#4B5563] hover:text-[#0D1117] hover:bg-[#F6F7F9] border-l-[3px] border-transparent font-medium'
                        }`}
                      >
                        <span className="truncate">{tab.label}</span>
                        {tab.badge > 0 && (
                          <span className={`text-[11px] tabular-nums px-1.5 py-0.5 rounded-md font-semibold ${getNavBadgeCls(tab.id)}`}>
                            {tab.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </aside>

        {/* MOBILE TAB STRIP (< lg) */}
        <nav
          aria-label="Điều hướng quản trị"
          className="lg:hidden shrink-0 bg-white border-b border-[#E2E6ED] px-3 py-2 flex flex-nowrap items-center gap-1.5 overflow-x-auto scrollbar-hide"
        >
          {adminAllTabs.map(tab => {
            const isActive = adminTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => { mobileTabBtnRefs.current[tab.id] = el; }}
                type="button"
                onClick={() => setAdminTab(tab.id)}
                className={`whitespace-nowrap py-1.5 px-2.5 text-xs transition-[background-color,border-color,color] duration-150 cursor-pointer flex items-center gap-1.5 shrink-0 border ${
                  isActive
                    ? 'bg-[#EFF6FF] text-[#0A58CA] border-[#BFDBFE] rounded-lg font-semibold'
                    : 'bg-transparent border-transparent text-[#4B5563] hover:text-[#0D1117] hover:bg-[#F6F7F9] rounded-lg font-medium'
                }`}
              >
                <span>{tab.shortLabel || tab.label}</span>
                {tab.badge > 0 && (
                  <span className={`text-[11px] tabular-nums px-1.5 py-0.5 rounded-md font-semibold ${getNavBadgeCls(tab.id)}`}>
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* CỘT NỘI DUNG CHÍNH */}
        <div className={`flex-1 min-w-0 flex flex-col bg-[#F6F7F9] ${isMessagesTab ? 'min-h-0 overflow-hidden' : ''}`}>
          {/* TOP TOOLBAR */}
          <div className={`shrink-0 min-h-[56px] px-4 sm:px-6 py-2.5 bg-white border-b border-[#E2E6ED] ${isMessagesTab ? 'hidden md:flex' : 'flex'} flex-wrap items-center justify-between gap-3`}>
            <h1 className="text-base font-semibold text-[#0D1117]">
              {activeAdminTab?.label || 'Quản trị hệ thống'}
            </h1>

            {adminTab === 'mtc' && (
            <div className="grid grid-cols-2 w-full sm:w-auto sm:flex sm:flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleSaveMtcGameConfig(
                  { ...mtcGameConfig, status: isMtcGameOpen ? 'hidden' : 'public' },
                  isMtcGameOpen ? 'Đã ẨN cổng Mộng Thiên Cửu H5 khỏi khách thường!' : 'Đã HIỆN CÔNG KHAI cổng Mộng Thiên Cửu H5!'
                )}
                className="h-8 px-2.5 rounded-lg border border-[#E2E6ED] bg-[#F6F7F9] hover:bg-[#EEF1F5] hover:border-[#CBD5E1] text-xs font-medium flex items-center justify-between sm:justify-start gap-1.5 sm:gap-2 transition-[background-color,border-color,color] duration-150 cursor-pointer min-w-0"
                title="Bấm để Ẩn / Hiện nhanh menu Mộng Thiên Cửu H5 ngoài trang chủ"
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isMtcGameOpen ? 'bg-[#10B981]' : 'bg-[#C81B3A]'}`} />
                  <span className="text-[#0D1117] font-semibold truncate">Cổng MTC</span>
                </span>
                <span className="flex items-center gap-1.5 shrink-0">
                  <span className={`hidden sm:inline text-[11px] font-medium ${isMtcGameOpen ? 'text-[#0D8A5E]' : 'text-[#6B7280]'}`}>
                    {isMtcGameOpen ? 'Hiện' : 'Ẩn'}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`w-7 h-4 rounded-full p-0.5 flex items-center border transition-colors duration-150 shrink-0 ${
                      isMtcGameOpen ? 'bg-[#D1FAE5] border-[#6EE7B7]' : 'bg-[#E2E6ED] border-[#CBD5E1]'
                    }`}
                  >
                    <span
                      className={`w-2.5 h-2.5 rounded-full transition-transform duration-150 ${
                        isMtcGameOpen ? 'translate-x-3 bg-[#10B981]' : 'translate-x-0 bg-[#6B7280]'
                      }`}
                    />
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleSaveMtcGameConfig(
                  { ...mtcGameConfig, webPlayStatus: isMtcWebPlayPublic ? 'hidden' : 'public' },
                  isMtcWebPlayPublic ? 'Đã ẨN nút Chơi Trên Web (chỉ nội bộ Admin dùng)!' : 'Đã HIỆN CÔNG KHAI nút Chơi Trên Web cho mọi người!'
                )}
                className="h-8 px-2.5 rounded-lg border border-[#E2E6ED] bg-[#F6F7F9] hover:bg-[#EEF1F5] hover:border-[#CBD5E1] text-xs font-medium flex items-center justify-between sm:justify-start gap-1.5 sm:gap-2 transition-[background-color,border-color,color] duration-150 cursor-pointer min-w-0"
                title="Bấm để Ẩn / Hiện chế độ Chơi Trên Web (/play/) cho khách"
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isMtcWebPlayPublic ? 'bg-[#10B981]' : 'bg-[#D9820B]'}`} />
                  <span className="text-[#0D1117] font-semibold truncate">Web MTC</span>
                </span>
                <span className="flex items-center gap-1.5 shrink-0">
                  <span className={`hidden sm:inline text-[11px] font-medium ${isMtcWebPlayPublic ? 'text-[#0D8A5E]' : 'text-[#8A4B00]'}`}>
                    {isMtcWebPlayPublic ? 'Công khai' : 'Nội bộ'}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`w-7 h-4 rounded-full p-0.5 flex items-center border transition-colors duration-150 shrink-0 ${
                      isMtcWebPlayPublic ? 'bg-[#D1FAE5] border-[#6EE7B7]' : 'bg-[#E2E6ED] border-[#CBD5E1]'
                    }`}
                  >
                    <span
                      className={`w-2.5 h-2.5 rounded-full transition-transform duration-150 ${
                        isMtcWebPlayPublic ? 'translate-x-3 bg-[#10B981]' : 'translate-x-0 bg-[#6B7280]'
                      }`}
                    />
                  </span>
                </span>
              </button>
            </div>
            )}
          </div>

          {/* KPI STRIP — CHỈ HIỆN TRÊN TAB NGƯỜI DÙNG */}
          {adminTab === 'users' && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#E2E6ED] border-b border-[#E2E6ED]">
              <div className="bg-white px-3.5 sm:px-5 py-3 sm:py-3.5 min-w-0">
                <p className="text-xs font-medium text-[#6B7280] truncate">Tổng khách hàng</p>
                <p className="text-base sm:text-lg font-bold tabular-nums text-[#0A58CA] mt-0.5">{usersDb.length}</p>
              </div>
              <div className="bg-white px-3.5 sm:px-5 py-3 sm:py-3.5 min-w-0">
                <p className="text-xs font-medium text-[#6B7280] truncate">Tổng giao dịch</p>
                <p className="text-base sm:text-lg font-bold tabular-nums text-[#0D1117] mt-0.5">{transactionsDb.length}</p>
              </div>
              <div className="bg-white px-3.5 sm:px-5 py-3 sm:py-3.5 min-w-0">
                <p className="text-xs font-medium text-[#6B7280] truncate">Tổng doanh thu</p>
                <p className="text-base sm:text-lg font-bold tabular-nums text-[#0D8A5E] mt-0.5 truncate">
                  {new Intl.NumberFormat('vi-VN').format(totalRevenue)}đ
                </p>
              </div>
              <div className="bg-white px-3.5 sm:px-5 py-3 sm:py-3.5 min-w-0">
                <p className="text-xs font-medium text-[#6B7280] truncate">Lượt truy cập</p>
                <p className="text-base sm:text-lg font-bold tabular-nums text-[#D9820B] mt-0.5">{visitorCount}</p>
              </div>
            </div>
          )}

          {/* TAB HỘP THƯ TIN NHẮN — FULL-BLEED SPLIT PANE */}
          {adminTab === 'messages' ? (
            <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
              <div className={`w-full md:w-[340px] flex-1 md:flex-none shrink-0 min-h-0 overflow-hidden border-b md:border-b-0 md:border-r border-[#E2E6ED] bg-white flex flex-col ${liveActiveChatUser ? 'hidden md:flex' : 'flex'}`}>
                <div className="px-4 py-3 border-b border-[#E2E6ED] flex items-center justify-between gap-2 shrink-0 bg-[#F6F7F9]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-semibold text-[#0D1117] truncate">Hội thoại khách hàng</span>
                    <span className="tabular-nums text-[11px] font-semibold px-1.5 py-0.5 rounded-md bg-white border border-[#E2E6ED] text-[#4B5563]">
                      {chatInboxSummary.allThreadsCount}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {totalUnreadAdmin > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllReadAdmin}
                        className="text-[11px] font-semibold text-[#0A58CA] hover:underline cursor-pointer px-2 py-1"
                        title="Đánh dấu tất cả tin nhắn khách hàng là đã đọc"
                      >
                        Đọc hết
                      </button>
                    )}
                    {onToggleChatSound && (
                      <button
                        type="button"
                        onClick={onToggleChatSound}
                        aria-label={chatSoundEnabled ? 'Tắt âm báo tin nhắn' : 'Bật âm báo tin nhắn'}
                        title={chatSoundEnabled ? 'Đang bật âm báo tin nhắn (bấm để tắt)' : 'Đang tắt âm báo tin nhắn (bấm để bật)'}
                        className={`w-8 h-8 rounded-md border flex items-center justify-center transition-colors duration-150 cursor-pointer ${
                          chatSoundEnabled
                            ? 'bg-white border-[#E2E6ED] text-[#0A58CA] hover:bg-[#EFF6FF]'
                            : 'bg-[#EEF1F5] border-[#E2E6ED] text-[#6B7280] hover:text-[#0D1117]'
                        }`}
                      >
                        {chatSoundEnabled ? <Bell size={13} aria-hidden="true" /> : <BellOff size={13} aria-hidden="true" />}
                      </button>
                    )}
                  </div>
                </div>

                <div className="p-3 border-b border-[#E2E6ED] space-y-2.5 shrink-0 bg-white">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280]" size={14} aria-hidden="true" />
                    <input
                      type="text"
                      aria-label="Tìm khách để chat"
                      value={adminMessageSearch}
                      onChange={(e) => setAdminMessageSearch(e.target.value)}
                      placeholder="Tìm khách (Tên, SĐT, Email)…"
                      className={`${inputCls} pl-9 ${adminMessageSearch ? 'pr-8' : ''} text-xs`}
                    />
                    {adminMessageSearch && (
                      <button
                        type="button"
                        onClick={() => setAdminMessageSearch('')}
                        aria-label="Xóa từ khóa tìm kiếm"
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-[#6B7280] hover:text-[#0D1117] hover:bg-[#EEF1F5] transition-colors duration-150 cursor-pointer"
                      >
                        <X size={13} aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 bg-[#EEF1F5] p-1 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setAdminChatFilter('all')}
                      className={`h-7 px-2.5 rounded-md text-xs font-semibold tabular-nums transition-colors duration-150 cursor-pointer ${
                        adminChatFilter === 'all'
                          ? 'bg-white text-[#0D1117] shadow-sm'
                          : 'text-[#4B5563] hover:text-[#0D1117]'
                      }`}
                    >
                      Tất cả ({chatInboxSummary.allThreadsCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdminChatFilter('unread')}
                      className={`h-7 px-2.5 rounded-md text-xs font-semibold tabular-nums transition-colors duration-150 cursor-pointer flex items-center justify-center gap-1.5 ${
                        adminChatFilter === 'unread'
                          ? 'bg-white text-[#0A58CA] shadow-sm'
                          : 'text-[#4B5563] hover:text-[#0D1117]'
                      }`}
                    >
                      <span>Chưa đọc</span>
                      <span
                        className={`text-[10px] tabular-nums min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center font-semibold ${
                          chatInboxSummary.unreadThreadsCount > 0
                            ? 'bg-[#C81B3A] text-white'
                            : 'bg-[#E2E6ED] text-[#4B5563]'
                        }`}
                      >
                        {chatInboxSummary.unreadThreadsCount}
                      </span>
                    </button>
                  </div>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar divide-y divide-[#EEF1F5]">
                  {displayChatThreads.length === 0 ? (
                    <div className="p-8 text-center text-[#6B7280]">
                      <MessageCircle size={28} className="mx-auto mb-2 text-[#94A3B8]" aria-hidden="true" />
                      <p className="text-xs font-medium">
                        {adminChatFilter === 'unread'
                          ? 'Không có tin nhắn chưa đọc'
                          : adminMessageSearch.trim() !== ''
                            ? 'Không tìm thấy khách hàng'
                            : 'Chưa có hội thoại nào'}
                      </p>
                    </div>
                  ) : (
                    displayChatThreads.map(({ user: u, lastMessage, lastMessageTime, unreadCount: unread }) => {
                      const isSelected = liveActiveChatUser?.id === u.id;
                      const activeStat = resolveUserOnlineStatus(u, onlineUserIds, getActiveStatus);
                      const isUserTyping = Boolean(typingUsers?.[u.id]);
                      const preview = getMessagePreviewText(lastMessage, currentUser?.id);
                      const timeLabel = formatChatRelativeTime(lastMessageTime);
                      return (
                        <button
                          type="button"
                          key={u.id}
                          onClick={() => setActiveChatUser(u)}
                          className={`w-full text-left px-3.5 py-3 cursor-pointer hover:bg-[#F6F7F9] transition-colors duration-150 flex items-start gap-3 border-l-[3px] ${
                            isSelected
                              ? 'bg-[#EFF6FF] border-[#0A58CA]'
                              : unread > 0
                                ? 'bg-[#FEF2F2]/60 border-[#C81B3A]'
                                : 'border-transparent'
                          }`}
                        >
                          <div className="relative shrink-0 mt-0.5">
                            {u.avatar_url ? (
                              <img src={u.avatar_url} alt={u.name} className="w-10 h-10 rounded-full object-cover border border-[#E2E6ED]" />
                            ) : (
                              <img src={`https://ui-avatars.com/api/?name=${encodeURIComponent(u.name || 'K')}&background=EEF1F5&color=0D1117`} alt={u.name} className="w-10 h-10 rounded-full object-cover border border-[#E2E6ED]" />
                            )}
                            {activeStat.isOnline && (
                              <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#10B981] border-2 border-white" />
                            )}
                          </div>

                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-baseline justify-between gap-2">
                              <p className={`text-sm truncate ${isSelected ? 'text-[#0A58CA] font-semibold' : unread > 0 ? 'text-[#0D1117] font-bold' : 'text-[#0D1117] font-semibold'}`}>
                                {u.name}
                              </p>
                              {timeLabel && (
                                <span className={`text-[11px] tabular-nums shrink-0 ${unread > 0 ? 'text-[#0A58CA] font-semibold' : 'text-[#6B7280]'}`}>
                                  {timeLabel}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center justify-between gap-2">
                              {isUserTyping ? (
                                <p className="text-xs italic font-medium text-[#0A58CA] truncate">
                                  Đang nhập tin nhắn…
                                </p>
                              ) : (
                                <p className={`text-xs truncate ${unread > 0 ? 'text-[#0D1117] font-semibold' : 'text-[#6B7280]'}`}>
                                  {preview.prefix && <span className="font-medium text-[#4B5563]">{preview.prefix}</span>}
                                  {preview.text}
                                </p>
                              )}
                              {unread > 0 && (
                                <span className="bg-[#C81B3A] text-white text-[10px] tabular-nums min-w-[20px] h-5 px-1.5 flex items-center justify-center rounded-full font-semibold shrink-0">
                                  {unread > 99 ? '99+' : unread}
                                </span>
                              )}
                            </div>

                            <p className="text-[11px] text-[#6B7280] tabular-nums flex items-center gap-1.5 truncate">
                              <span>{u.phone || 'Chưa có SĐT'}</span>
                              <span className="text-[#CBD5E1]">·</span>
                              <span className={`font-sans font-medium ${activeStat.isOnline ? 'text-[#0D8A5E]' : 'text-[#6B7280]'}`}>
                                {activeStat.isOnline ? 'Online' : activeStat.text}
                              </span>
                            </p>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              <div className={`flex-1 min-w-0 min-h-0 overflow-hidden flex flex-col bg-[#F6F7F9] ${liveActiveChatUser ? 'fixed inset-0 h-[100dvh] z-[60] md:relative md:inset-auto md:h-auto md:z-auto' : 'hidden md:flex'}`}>
                {liveActiveChatUser ? (
                  <>
                    <div className="px-3.5 sm:px-4 py-3 border-b border-[#E2E6ED] bg-white flex items-center justify-between gap-2 shrink-0">
                      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => setActiveChatUser(null)}
                          aria-label="Quay lại"
                          className="md:hidden btn-surface-secondary rounded-lg !min-h-[36px] !w-9 sm:!w-auto !px-0 sm:!px-2.5 !py-1 text-xs cursor-pointer shrink-0"
                        >
                          <ArrowLeft size={15} aria-hidden="true" />
                          <span className="hidden sm:inline">Quay lại</span>
                        </button>
                        <div className="relative shrink-0">
                          {liveActiveChatUser.avatar_url ? (
                            <img src={liveActiveChatUser.avatar_url} alt={liveActiveChatUser.name} className="w-9 h-9 rounded-full object-cover border border-[#E2E6ED]" />
                          ) : (
                            <img src={`https://ui-avatars.com/api/?name=${encodeURIComponent(liveActiveChatUser.name || 'K')}&background=EEF1F5&color=0D1117`} alt={liveActiveChatUser.name} className="w-9 h-9 rounded-full object-cover border border-[#E2E6ED]" />
                          )}
                          {resolveUserOnlineStatus(liveActiveChatUser, onlineUserIds, getActiveStatus).isOnline && (
                            <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#10B981] border-2 border-white" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <button
                              type="button"
                              className="font-semibold text-sm text-[#0D1117] cursor-pointer hover:underline truncate text-left"
                              onClick={() => {
                                const foundUser = usersDb.find(u => u.id === liveActiveChatUser.id);
                                if (foundUser) {
                                  setEditingUser(foundUser);
                                  setShowUserModal(true);
                                } else {
                                  showToast("Không tìm thấy thông tin chi tiết khách hàng!", "error");
                                }
                              }}
                            >
                              {liveActiveChatUser.name}
                            </button>
                            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold tabular-nums bg-[#EAF8F2] text-[#065F46] border border-[#A7F3D0]">
                              Ví: {formatVnd(liveActiveChatUser.balance)}
                            </span>
                          </div>
                          {(() => {
                            const status = resolveUserOnlineStatus(liveActiveChatUser, onlineUserIds, getActiveStatus);
                            const isTypingNow = Boolean(typingUsers?.[liveActiveChatUser.id]);
                            return (
                              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap text-[11px] sm:text-xs mt-0.5">
                                {isTypingNow ? (
                                  <span className="text-[#0A58CA] font-medium italic">
                                    Đang nhập tin nhắn…
                                  </span>
                                ) : (
                                  <span className={`flex items-center gap-1.5 ${status.isOnline ? 'text-[#0D8A5E] font-medium' : 'text-[#6B7280]'}`}>
                                    <span className={`w-1.5 h-1.5 rounded-full block ${status.isOnline ? 'bg-[#10B981]' : 'bg-[#94A3B8]'}`} />
                                    {status.isOnline ? 'Đang trực tuyến' : (status.text === 'Ngoại tuyến' ? 'Ngoại tuyến' : `Hoạt động: ${status.text}`)}
                                  </span>
                                )}
                                {liveActiveChatUser.phone && (
                                  <>
                                    <span className="text-[#CBD5E1]">·</span>
                                    <button
                                      type="button"
                                      onClick={() => copyToClipboard(liveActiveChatUser.phone)}
                                      className="inline-flex items-center gap-1 text-[#6B7280] hover:text-[#0A58CA] tabular-nums cursor-pointer"
                                      title="Sao chép số điện thoại"
                                    >
                                      <span>{liveActiveChatUser.phone}</span>
                                      <Copy size={11} aria-hidden="true" />
                                    </button>
                                  </>
                                )}
                              </div>
                            );
                          })()}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            const foundUser = usersDb.find(u => u.id === liveActiveChatUser.id);
                            if (foundUser) {
                              setEditingUser(foundUser);
                              setShowUserModal(true);
                            } else {
                              showToast("Không tìm thấy thông tin chi tiết khách hàng!", "error");
                            }
                          }}
                          className="inline-flex btn-surface-secondary rounded-lg !min-h-[34px] !w-9 sm:!w-auto !px-0 sm:!px-2.5 !py-1 text-xs cursor-pointer"
                          title="Xem hồ sơ khách hàng"
                          aria-label="Xem hồ sơ khách hàng"
                        >
                          <User size={13} aria-hidden="true" /> <span className="hidden sm:inline">Hồ sơ</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteChatAdmin(liveActiveChatUser.id)}
                          className="btn-crimson-danger rounded-lg !min-h-[34px] !px-2.5 !py-1 text-xs cursor-pointer"
                        >
                          <Trash2 size={13} aria-hidden="true" /> <span className="hidden sm:inline">Xóa chat</span>
                        </button>
                      </div>
                    </div>

                    <div className="relative flex-1 min-h-0 overflow-hidden flex flex-col">
                      <div
                        ref={chatScrollRef}
                        onScroll={handleChatStreamScroll}
                        className="flex-1 min-h-0 p-4 sm:p-5 overflow-y-auto overscroll-contain custom-scrollbar bg-[#F6F7F9]"
                      >
                        {activeMessages.length >= 20 && olderChatMeta[liveActiveChatUser.id]?.hasMore !== false && (
                          <div className="flex justify-center mb-3">
                            <button
                              type="button"
                              disabled={Boolean(olderChatMeta[liveActiveChatUser.id]?.loading)}
                              onClick={handleLoadOlderAdminMessages}
                              className="px-3 py-1 rounded-full bg-white border border-[#E2E6ED] text-xs font-medium text-[#0A58CA] hover:bg-[#EFF6FF] transition-colors duration-150 cursor-pointer flex items-center gap-1.5 disabled:opacity-60"
                            >
                              {olderChatMeta[liveActiveChatUser.id]?.loading ? (
                                <>
                                  <Loader2 size={12} className="animate-spin" aria-hidden="true" />
                                  <span>Đang tải…</span>
                                </>
                              ) : (
                                <span>Tải tin nhắn cũ hơn</span>
                              )}
                            </button>
                          </div>
                        )}

                        {groupedActiveMessages.length === 0 ? (
                          <div className="h-full flex flex-col items-center justify-center text-[#6B7280] py-12">
                            <MessageCircle size={28} className="mb-2 text-[#94A3B8]" aria-hidden="true" />
                            <p className="text-xs">Chưa có tin nhắn nào trong hội thoại này.</p>
                          </div>
                        ) : (
                          groupedActiveMessages.map(({ message: m, showDateDivider, dateLabel, isFirstInGroup, isLastInGroup }) => {
                            const isMine = m.senderId === currentUser?.id;
                            const timeText = new Date(m.timestamp).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
                            const parsed = parseChatMessageContent(m.content);
                            return (
                              <React.Fragment key={m.id}>
                                {showDateDivider && (
                                  <div className="flex justify-center my-4">
                                    <span className="bg-[#EEF1F5] text-[#4B5563] text-[11px] font-medium px-3 py-1 rounded-full border border-[#E2E6ED]">
                                      {dateLabel}
                                    </span>
                                  </div>
                                )}
                                <div className={`flex ${isMine ? 'justify-end' : 'justify-start'} ${showDateDivider ? 'mt-0' : isFirstInGroup ? 'mt-3' : 'mt-1'}`}>
                                  <div
                                    className={`max-w-[82%] sm:max-w-[74%] rounded-2xl px-3.5 py-2 border shadow-sm ${
                                      isMine
                                        ? `bg-[#0A58CA] border-[#0847A6] text-white ${isLastInGroup ? 'rounded-br-md' : ''}`
                                        : `bg-white border-[#E2E6ED] text-[#0D1117] ${isLastInGroup ? 'rounded-bl-md' : ''}`
                                    }`}
                                  >
                                    {parsed.imageUrl && (
                                      <button
                                        type="button"
                                        onClick={() => setFullScreenImage?.({
                                          images: [parsed.imageUrl],
                                          index: 0,
                                          title: `Ảnh từ ${isMine ? 'Admin' : liveActiveChatUser.name}`,
                                        })}
                                        className="block overflow-hidden rounded-xl border border-black/10 cursor-pointer mb-1.5 last:mb-0"
                                        title="Bấm để xem ảnh lớn"
                                      >
                                        <img
                                          src={parsed.imageUrl}
                                          alt="Ảnh đính kèm trong hội thoại"
                                          loading="lazy"
                                          onLoad={() => {
                                            if (isNearBottomRef.current) scrollAdminChatToBottom('auto');
                                          }}
                                          className="max-h-64 max-w-full w-auto object-cover block"
                                        />
                                      </button>
                                    )}
                                    {parsed.text && (
                                      <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">{parsed.text}</p>
                                    )}
                                    {isLastInGroup && (
                                      <p className={`text-[10px] tabular-nums mt-1 flex items-center justify-end gap-1 ${isMine ? 'text-white/80' : 'text-[#6B7280]'}`}>
                                        <span>{timeText}</span>
                                        {isMine && (
                                          <span className="inline-flex items-center gap-0.5">
                                            {m.isRead ? (
                                              <>
                                                <CheckCheck size={12} aria-hidden="true" />
                                                <span>Đã xem</span>
                                              </>
                                            ) : (
                                              <>
                                                <Check size={12} aria-hidden="true" />
                                                <span>Đã gửi</span>
                                              </>
                                            )}
                                          </span>
                                        )}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </React.Fragment>
                            );
                          })
                        )}

                        {Boolean(typingUsers?.[liveActiveChatUser.id]) && (
                          <div className="flex justify-start mt-3">
                            <div className="px-3.5 py-2 rounded-2xl rounded-bl-md bg-white border border-[#E2E6ED] text-xs italic text-[#4B5563] shadow-sm">
                              {liveActiveChatUser.name} đang nhập tin nhắn…
                            </div>
                          </div>
                        )}
                        <div ref={chatMessagesEndRef} />
                      </div>

                      {showScrollBottomBtn && (
                        <button
                          type="button"
                          onClick={() => scrollAdminChatToBottom('smooth')}
                          className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 bg-white border border-[#E2E6ED] text-[#0D1117] hover:bg-[#F6F7F9] shadow-md rounded-full px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition-colors duration-150 cursor-pointer"
                        >
                          <ChevronDown size={14} aria-hidden="true" />
                          <span>{unreadBelowCount > 0 ? `Tin nhắn mới (${unreadBelowCount})` : 'Xuống cuối'}</span>
                        </button>
                      )}
                    </div>

                    <div className="border-t border-[#E2E6ED] bg-white shrink-0">
                      {showQuickReplies && (
                        <div className="px-3.5 pt-2.5 pb-2 max-h-36 overflow-y-auto custom-scrollbar flex flex-wrap gap-1.5 border-b border-[#EEF1F5] bg-[#F6F7F9]">
                          {ADMIN_QUICK_REPLIES.map((tpl) => (
                            <button
                              key={tpl}
                              type="button"
                              onClick={() => {
                                setAdminChatDraft(tpl);
                                setShowQuickReplies(false);
                                setTimeout(() => chatInputRef.current?.focus(), 0);
                              }}
                              className="text-left text-xs px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E6ED] text-[#0D1117] hover:bg-[#EFF6FF] hover:border-[#BFDBFE] hover:text-[#0A58CA] transition-colors duration-150 cursor-pointer"
                            >
                              {tpl}
                            </button>
                          ))}
                        </div>
                      )}

                      {adminChatPendingImage && (
                        <div className="px-3.5 py-2 border-b border-[#EEF1F5] bg-[#F6F7F9] flex items-center gap-3">
                          <img
                            src={adminChatPendingImage.previewUrl}
                            alt="Xem trước ảnh sắp gửi"
                            className="w-12 h-12 rounded-lg object-cover border border-[#E2E6ED] shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium text-[#0D1117] truncate">{adminChatPendingImage.file.name || 'Ảnh dán từ clipboard'}</p>
                            <p className="text-[11px] text-[#6B7280] tabular-nums">
                              {isUploadingChatImg ? 'Đang nén & tải lên R2…' : `${Math.max(1, Math.round(adminChatPendingImage.file.size / 1024))} KB (sẽ tự nén gọn)`}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={clearAdminChatPendingImage}
                            disabled={isUploadingChatImg}
                            aria-label="Bỏ ảnh đính kèm"
                            className="p-1.5 rounded-md text-[#6B7280] hover:text-[#C81B3A] hover:bg-[#FEF2F2] transition-colors duration-150 cursor-pointer disabled:opacity-50"
                          >
                            <X size={14} aria-hidden="true" />
                          </button>
                        </div>
                      )}

                      <form onSubmit={handleAdminSendMessage} className="p-3 sm:p-3.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-end gap-2">
                        <input
                          ref={adminChatFileRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleSelectAdminChatImage(f);
                            e.target.value = '';
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => adminChatFileRef.current?.click()}
                          disabled={isSendingAdminMsg}
                          aria-label="Gửi hình ảnh"
                          title="Đính kèm hoặc dán (Ctrl+V) hình ảnh"
                          className="h-9 w-9 rounded-lg border bg-[#F6F7F9] border-[#E2E6ED] text-[#4B5563] hover:text-[#0A58CA] hover:bg-[#EFF6FF] hover:border-[#BFDBFE] flex items-center justify-center shrink-0 transition-colors duration-150 cursor-pointer disabled:opacity-50"
                        >
                          <ImageIcon size={15} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowQuickReplies(v => !v)}
                          aria-label="Mẫu trả lời nhanh"
                          title="Mẫu trả lời nhanh"
                          className={`h-9 w-9 rounded-lg border flex items-center justify-center shrink-0 transition-colors duration-150 cursor-pointer ${
                            showQuickReplies
                              ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#0A58CA]'
                              : 'bg-[#F6F7F9] border-[#E2E6ED] text-[#4B5563] hover:text-[#0D1117] hover:bg-[#EEF1F5]'
                          }`}
                        >
                          <Zap size={15} aria-hidden="true" />
                        </button>
                        <textarea
                          ref={chatInputRef}
                          name="message"
                          rows={1}
                          value={adminChatDraft}
                          onChange={handleChatDraftChange}
                          onPaste={(e) => {
                            const items = e.clipboardData?.items;
                            if (!items) return;
                            for (let i = 0; i < items.length; i++) {
                              if (items[i].type?.startsWith('image/')) {
                                const blob = items[i].getAsFile();
                                if (blob) {
                                  e.preventDefault();
                                  handleSelectAdminChatImage(blob);
                                  break;
                                }
                              }
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              submitAdminChatMessage();
                            }
                          }}
                          aria-label={`Trả lời ${liveActiveChatUser.name}`}
                          placeholder={`Trả lời ${liveActiveChatUser.name}…`}
                          title="Enter gửi, Ctrl+V dán ảnh"
                          className="input-light flex-1 min-w-0 min-h-[36px] max-h-[112px] px-3 py-2 text-sm resize-none leading-snug"
                          autoComplete="off"
                        />
                        <button
                          type="submit"
                          disabled={(!adminChatDraft.trim() && !adminChatPendingImage) || isSendingAdminMsg}
                          aria-label="Gửi tin nhắn"
                          className="btn-royal-primary rounded-lg !min-h-[36px] !h-9 !px-3.5 cursor-pointer shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                          title="Gửi tin nhắn"
                        >
                          {isSendingAdminMsg ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Send size={15} aria-hidden="true" />}
                        </button>
                      </form>
                    </div>
                  </>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-[#6B7280] p-6 bg-[#F6F7F9]">
                    <MessageCircle size={32} className="mb-2.5 text-[#94A3B8]" aria-hidden="true" />
                    <p className="text-sm font-medium text-[#4B5563]">Chọn một khách hàng để xem tin nhắn</p>
                    <p className="text-xs text-[#6B7280] mt-1">Hội thoại có tin nhắn mới nhất luôn nằm ở trên cùng.</p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="p-4 sm:p-6 space-y-5 flex-1">
              {/* TAB NGƯỜI DÙNG */}
              {adminTab === 'users' && (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                    <div className="relative flex-1 sm:max-w-md min-w-0">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280]" size={15} aria-hidden="true" />
                      <input
                        type="text"
                        aria-label="Tìm theo tên, SĐT hoặc Email"
                        value={adminSearchUser}
                        onChange={(e) => { setAdminSearchUser(e.target.value); setVisibleUsersCount(10); }}
                        placeholder="Tìm theo tên, SĐT hoặc Email…"
                        className={`${inputCls} pl-9`}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const id = prompt("Nhập Tên hoặc ID TikTok / User ID cần kiểm tra Stat & Thuộc tính:");
                        if (id && id.trim()) {
                          handleCheckBossPlayer(id.trim(), false).then(() => setShowBossStatModal(true));
                        }
                      }}
                      className="btn-surface-secondary rounded-lg w-full sm:w-auto !min-h-[36px] !h-9 text-xs cursor-pointer shrink-0"
                      title="Kiểm tra toàn bộ Chỉ số (Stat), HP, Tấn công, DEF, Crit của bất kỳ người chơi nào"
                    >
                      <Target size={14} aria-hidden="true" /> Tra cứu Stat Game
                    </button>
                  </div>

                  <div
                    className={`${panelCls} overflow-auto max-h-[560px] custom-scrollbar`}
                    onScroll={(e) => {
                      const { scrollTop, scrollHeight, clientHeight } = e.target;
                      if (scrollTop + clientHeight >= scrollHeight - 20) {
                        setVisibleUsersCount(prev => prev + 10);
                      }
                    }}
                  >
                    {/* MOBILE CARDS (< md) */}
                    <div className="md:hidden divide-y divide-[#EEF1F5]">
                      {filteredUsersList.length === 0 ? (
                        <div className="p-8 text-center text-[#6B7280] text-sm">Không tìm thấy kết quả nào.</div>
                      ) : (
                        filteredUsersList.slice(0, visibleUsersCount).map(u => (
                          <div key={u.id} className="bg-white p-3.5 space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 space-y-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-semibold text-sm text-[#0D1117] break-words">{u.name}</span>
                                  {u.role === 'admin' && (
                                    <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-[#FEF2F2] text-[#C81B3A] border border-[#FECACA]">
                                      Admin
                                    </span>
                                  )}
                                  {u.isLocked && <Lock size={12} className="text-[#C81B3A]" aria-label="Đã khóa" />}
                                </div>
                                {u.linked_game_id && (
                                  <span className="text-[11px] px-2 py-0.5 rounded-md bg-[#F6F7F9] border border-[#E2E6ED] text-[#4B5563] inline-flex items-center gap-1 max-w-full truncate">
                                    <Gamepad2 size={11} className="text-[#0A58CA] shrink-0" aria-hidden="true" />
                                    <span className="truncate">{String(u.linked_game_id).startsWith('discord_') ? 'DC: ' + u.linked_game_id.replace('discord_', '') : '@' + u.linked_game_id}</span>
                                  </span>
                                )}
                              </div>
                              <div className="text-right shrink-0 tabular-nums">
                                <p className="text-sm font-bold text-[#0D8A5E]">{new Intl.NumberFormat('vi-VN').format(u.balance)}đ</p>
                                <p className="text-[11px] text-[#4B5563] inline-flex items-center gap-1 mt-0.5">
                                  <Ticket size={11} className="text-[#0A58CA]" aria-hidden="true" />
                                  <span>{u.spins || 0} lượt</span>
                                </p>
                              </div>
                            </div>

                            <div className="bg-[#F6F7F9] border border-[#E2E6ED] rounded-lg px-3 py-2 space-y-1 text-xs">
                              <div className="flex items-center justify-between gap-2">
                                <span className="tabular-nums text-[#0D1117] font-medium flex items-center gap-1.5">
                                  <Phone size={11} className="text-[#6B7280] shrink-0" aria-hidden="true" />
                                  <span>{u.phone}</span>
                                </span>
                                {u.is_email_verified ? (
                                  <span className="text-[10px] bg-[#EAF8F2] text-[#0D8A5E] font-semibold px-1.5 py-0.5 rounded-md inline-flex items-center gap-1 border border-[#A7F3D0] shrink-0">
                                    <CheckCircle2 size={10} aria-hidden="true" /> Đã xác thực
                                  </span>
                                ) : (
                                  <span className="text-[10px] bg-[#FEF2F2] text-[#C81B3A] font-semibold px-1.5 py-0.5 rounded-md inline-flex items-center gap-1 border border-[#FECACA] shrink-0">
                                    <AlertCircle size={10} aria-hidden="true" /> Chưa xác thực
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 text-[#4B5563] min-w-0">
                                <Mail size={11} className="shrink-0 text-[#6B7280]" aria-hidden="true" />
                                <span className="truncate">{u.email}</span>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  const targetId = u.linked_game_id || u.phone || u.email || u.name;
                                  showToast(`Đang tra cứu hồ sơ game cho ${u.name}...`, 'info');
                                  await handleCheckBossPlayer(targetId, true);
                                  setShowBossProfileModal(true);
                                }}
                                className="min-h-[36px] px-2.5 bg-white text-[#0D1117] border border-[#E2E6ED] rounded-lg text-xs font-medium hover:bg-[#F6F7F9] flex items-center gap-1 cursor-pointer"
                              >
                                <Target size={13} className="text-[#0A58CA]" aria-hidden="true" /> Stat
                              </button>
                              <button
                                type="button"
                                onClick={() => setViewUserHistory(u)}
                                className="min-h-[36px] px-2.5 bg-white text-[#0D1117] border border-[#E2E6ED] rounded-lg text-xs font-medium hover:bg-[#F6F7F9] flex items-center gap-1 cursor-pointer"
                              >
                                <History size={13} className="text-[#6B7280]" aria-hidden="true" /> Lịch sử
                              </button>
                              <button
                                type="button"
                                aria-label={`Chỉnh sửa ${u.name}`}
                                onClick={() => { setEditingUser(u); setShowUserModal(true); }}
                                className="min-h-[36px] w-9 flex items-center justify-center bg-white text-[#4B5563] border border-[#E2E6ED] rounded-lg hover:bg-[#F6F7F9] cursor-pointer"
                              >
                                <Edit size={14} />
                              </button>
                              {u.role !== 'admin' && (
                                <button
                                  type="button"
                                  aria-label={`Nhắn tin cho ${u.name}`}
                                  onClick={() => { setActiveChatUser(u); setAdminTab('messages'); setTimeout(() => chatMessagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100); }}
                                  className="min-h-[36px] w-9 flex items-center justify-center bg-[#EFF6FF] text-[#0A58CA] border border-[#BFDBFE] rounded-lg hover:bg-[#0A58CA] hover:text-white cursor-pointer"
                                >
                                  <MessageCircle size={14} />
                                </button>
                              )}
                              {u.role !== 'admin' && (
                                <>
                                  <button
                                    type="button"
                                    aria-label={u.is_locked ? `Mở khóa ${u.name}` : `Khóa ${u.name}`}
                                    onClick={async () => {
                                      const newStatus = !u.is_locked;
                                      await supabase.from('users').update({ is_locked: newStatus }).eq('id', u.id);
                                      setUsersDb(usersDb.map(user => user.id === u.id ? { ...user, is_locked: newStatus } : user));
                                      showToast(newStatus ? "Đã khoá User!" : "Đã mở khoá User!");
                                    }}
                                    className={`min-h-[36px] w-9 flex items-center justify-center rounded-lg border cursor-pointer ${
                                      u.is_locked
                                        ? 'bg-[#EAF8F2] text-[#0D8A5E] border-[#A7F3D0]'
                                        : 'bg-[#FEF6E6] text-[#8A4B00] border-[#FDE68A]'
                                    }`}
                                  >
                                    {u.is_locked ? <Unlock size={14} /> : <Lock size={14} />}
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`Xóa ${u.name}`}
                                    onClick={() => {
                                      setConfirmDialog({
                                        title: 'Xoá User', message: `Bạn chắc chắn muốn xoá ${u.name}?`, onConfirm: async () => {
                                          await supabase.from('users').delete().eq('id', u.id);
                                          setUsersDb(usersDb.filter(x => x.id !== u.id));
                                          showToast("Đã xoá người dùng vĩnh viễn!");
                                        }
                                      });
                                    }}
                                    className="min-h-[36px] w-9 flex items-center justify-center bg-[#FEF2F2] text-[#C81B3A] border border-[#FECACA] rounded-lg hover:bg-[#C81B3A] hover:text-white cursor-pointer"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="hidden md:block">
                    <table className="w-full text-left text-sm min-w-[780px] border-collapse">
                      <thead className={tableHeaderCls}>
                        <tr>
                          <th className="p-3.5 font-semibold">Khách hàng</th>
                          <th className="p-3.5 font-semibold">Liên hệ</th>
                          <th className="p-3.5 font-semibold">Số dư</th>
                          <th className="p-3.5 font-semibold">Lượt quay</th>
                          <th className="p-3.5 font-semibold text-center">Hành động</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EEF1F5]">
                        {filteredUsersList.slice(0, visibleUsersCount).map(u => (
                          <tr key={u.id} className="bg-white hover:bg-[#F6F7F9] transition-colors duration-150">
                            <td className="p-3.5 font-medium text-[#0D1117]">
                              <div className="flex flex-col gap-1 items-start">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-semibold text-[#0D1117]">{u.name}</span>
                                  {u.role === 'admin' && (
                                    <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-[#FEF2F2] text-[#C81B3A] border border-[#FECACA]">
                                      Admin
                                    </span>
                                  )}
                                  {u.isLocked && <Lock size={12} className="text-[#C81B3A]" aria-label="Đã khóa" />}
                                </div>
                                {u.linked_game_id && (
                                  <span
                                    className="text-[11px] px-2 py-0.5 rounded-md bg-[#F6F7F9] border border-[#E2E6ED] text-[#4B5563] flex items-center gap-1"
                                    title={`Nick Game liên kết: ${u.linked_game_id}`}
                                  >
                                    <Gamepad2 size={11} className="text-[#0A58CA]" aria-hidden="true" />
                                    {String(u.linked_game_id).startsWith('discord_') ? 'DC: ' + u.linked_game_id.replace('discord_', '') : '@' + u.linked_game_id}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="p-3.5 text-[#4B5563]">
                              <div className="text-xs tabular-nums text-[#0D1117] font-medium flex items-center gap-1.5">
                                <Phone size={11} className="text-[#6B7280] shrink-0" aria-hidden="true" />
                                <span>{u.phone}</span>
                              </div>
                              <div className="text-xs mt-1 flex flex-col gap-1">
                                <div className="flex items-center gap-1.5 text-[#4B5563]">
                                  <Mail size={11} className="shrink-0 text-[#6B7280]" aria-hidden="true" />
                                  <span className="truncate max-w-[200px]">{u.email}</span>
                                </div>
                                {u.is_email_verified ? (
                                  <span className="text-[10px] bg-[#EAF8F2] text-[#0D8A5E] font-semibold px-1.5 py-0.5 rounded-md w-fit flex items-center gap-1 border border-[#A7F3D0]">
                                    <CheckCircle2 size={10} aria-hidden="true" /> Đã xác thực
                                  </span>
                                ) : (
                                  <span className="text-[10px] bg-[#FEF2F2] text-[#C81B3A] font-semibold px-1.5 py-0.5 rounded-md w-fit flex items-center gap-1 border border-[#FECACA]">
                                    <AlertCircle size={10} aria-hidden="true" /> Chưa xác thực
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="p-3.5 tabular-nums text-[#0D8A5E] font-semibold">
                              {new Intl.NumberFormat('vi-VN').format(u.balance)}đ
                            </td>
                            <td className="p-3.5 tabular-nums text-[#0D1117] font-semibold">
                              <div className="flex items-center gap-1.5">
                                <Ticket size={13} className="text-[#0A58CA]" aria-hidden="true" />
                                <span>{u.spins || 0}</span>
                              </div>
                            </td>
                            <td className="p-3.5 text-center">
                              <div className="inline-flex items-center justify-center gap-1.5 flex-wrap">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const targetId = u.linked_game_id || u.phone || u.email || u.name;
                                    showToast(`Đang tra cứu hồ sơ game cho ${u.name}...`, 'info');
                                    await handleCheckBossPlayer(targetId, true);
                                    setShowBossProfileModal(true);
                                  }}
                                  className="h-7 px-2 bg-white text-[#0D1117] border border-[#E2E6ED] rounded-md text-xs font-medium hover:bg-[#F6F7F9] hover:border-[#CBD5E1] transition-colors duration-150 flex items-center gap-1 cursor-pointer"
                                  title="Kiểm tra Stat, Lực chiến CP & Trang bị của người này"
                                >
                                  <Target size={12} className="text-[#0A58CA]" aria-hidden="true" /> Stat
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setViewUserHistory(u)}
                                  className="h-7 px-2 bg-white text-[#0D1117] border border-[#E2E6ED] rounded-md text-xs font-medium hover:bg-[#F6F7F9] hover:border-[#CBD5E1] transition-colors duration-150 flex items-center gap-1 cursor-pointer"
                                  title="Lịch sử giao dịch"
                                >
                                  <History size={12} className="text-[#6B7280]" aria-hidden="true" /> Lịch sử
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Chỉnh sửa ${u.name}`}
                                  onClick={() => { setEditingUser(u); setShowUserModal(true); }}
                                  className="h-7 w-7 flex items-center justify-center bg-white text-[#4B5563] hover:text-[#0D1117] border border-[#E2E6ED] rounded-md hover:bg-[#F6F7F9] transition-colors duration-150 cursor-pointer"
                                  title="Chỉnh sửa"
                                >
                                  <Edit size={13} />
                                </button>
                                {u.role !== 'admin' && (
                                  <button
                                    type="button"
                                    aria-label={`Nhắn tin cho ${u.name}`}
                                    onClick={() => { setActiveChatUser(u); setAdminTab('messages'); setTimeout(() => chatMessagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100); }}
                                    className="h-7 w-7 flex items-center justify-center bg-[#EFF6FF] text-[#0A58CA] hover:text-white border border-[#BFDBFE] rounded-md hover:bg-[#0A58CA] transition-colors duration-150 cursor-pointer"
                                    title="Nhắn tin cho khách này"
                                  >
                                    <MessageCircle size={13} />
                                  </button>
                                )}
                                {u.role !== 'admin' && (
                                  <>
                                    <button
                                      type="button"
                                      aria-label={u.is_locked ? `Mở khóa ${u.name}` : `Khóa ${u.name}`}
                                      onClick={async () => {
                                        const newStatus = !u.is_locked;
                                        await supabase.from('users').update({ is_locked: newStatus }).eq('id', u.id);
                                        setUsersDb(usersDb.map(user => user.id === u.id ? { ...user, is_locked: newStatus } : user));
                                        showToast(newStatus ? "Đã khoá User!" : "Đã mở khoá User!");
                                      }}
                                      className={`h-7 w-7 flex items-center justify-center rounded-md border transition-colors duration-150 cursor-pointer ${
                                        u.is_locked
                                          ? 'bg-[#EAF8F2] text-[#0D8A5E] border-[#A7F3D0] hover:bg-[#10B981] hover:text-white'
                                          : 'bg-[#FEF6E6] text-[#8A4B00] border-[#FDE68A] hover:bg-[#D9820B] hover:text-white'
                                      }`}
                                      title={u.is_locked ? 'Mở khoá' : 'Khoá'}
                                    >
                                      {u.is_locked ? <Unlock size={13} /> : <Lock size={13} />}
                                    </button>
                                    <button
                                      type="button"
                                      aria-label={`Xóa ${u.name}`}
                                      onClick={() => {
                                        setConfirmDialog({
                                          title: 'Xoá User', message: `Bạn chắc chắn muốn xoá ${u.name}?`, onConfirm: async () => {
                                            await supabase.from('users').delete().eq('id', u.id);
                                            setUsersDb(usersDb.filter(x => x.id !== u.id));
                                            showToast("Đã xoá người dùng vĩnh viễn!");
                                          }
                                        })
                                      }}
                                      className="h-7 w-7 flex items-center justify-center bg-[#FEF2F2] text-[#C81B3A] border border-[#FECACA] rounded-md hover:bg-[#C81B3A] hover:text-white transition-colors duration-150 cursor-pointer"
                                      title="Xoá"
                                    >
                                      <Trash2 size={13} />
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                        {filteredUsersList.length === 0 && (
                          <tr><td colSpan="5" className="p-8 text-center text-[#6B7280] text-sm">Không tìm thấy kết quả nào.</td></tr>
                        )}
                      </tbody>
                    </table>
                    </div>
                  </div>
                </>
              )}

              {/* TAB KHO ACC */}
              {adminTab === 'accs' && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-[#4B5563]">Tổng số tài khoản:</span>
                      <span className="text-xs tabular-nums px-2.5 py-0.5 rounded-md bg-white border border-[#E2E6ED] text-[#0D1117] font-semibold">
                        {accountsDb.length} nick
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => { setEditingAccount(null); setAdminCoverImage(null); setAdminDetailImages([]); setAdminRentOptions([{ time: '', price: '' }]); setAdminAccGameAvatar(null); setShowAccModal(true); }}
                      className="btn-royal-primary rounded-lg !min-h-[36px] text-xs sm:text-sm cursor-pointer"
                    >
                      <PlusCircle size={15} aria-hidden="true" /> Đăng bán Nick mới
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {accountsDb.map(acc => {
                      const gInfo = getGameInfo(acc.game);
                      const installmentCfg = isInstallmentAvailable(acc) ? getInstallmentConfig(acc) : null;
                      return (
                        <div key={acc.id} className="bg-white border border-[#E2E6ED] hover:border-[#CBD5E1] shadow-sm p-3 sm:p-3.5 rounded-xl flex gap-2.5 sm:gap-3.5 items-start sm:items-center transition-[border-color] duration-150">
                          <img src={acc.coverImage} alt={acc.title} className="w-20 h-16 sm:w-24 sm:h-20 object-cover rounded-lg border border-[#E2E6ED] shrink-0 bg-[#F6F7F9]" />
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-sm text-[#0D1117] truncate mb-1.5">{acc.title}</p>
                            <div className="flex items-center gap-1.5 mb-2 flex-wrap">
                              <span className="text-[11px] bg-[#F6F7F9] border border-[#E2E6ED] text-[#4B5563] font-medium px-1.5 py-0.5 rounded-md tabular-nums">
                                #{acc.code}
                              </span>
                              <span className="text-[11px] tabular-nums bg-[#EAF8F2] text-[#0D8A5E] font-medium px-1.5 py-0.5 rounded-md border border-[#A7F3D0]">
                                Kho: {acc.stock !== undefined ? acc.stock : 1}
                              </span>
                              <span className="text-[11px] bg-[#EFF6FF] text-[#0A58CA] font-medium px-1.5 py-0.5 rounded-md border border-[#BFDBFE] flex items-center gap-1">
                                {gInfo.avatar && <img src={gInfo.avatar} className="w-3 h-3 rounded" alt={gInfo.name} />}
                                <span className="truncate max-w-[90px]">{gInfo.name}</span>
                              </span>
                              {gInfo.isFeatured && (
                                <span className="text-[11px] bg-[#FEF6E6] text-[#8A4B00] px-1.5 py-0.5 rounded-md border border-[#FDE68A] font-semibold">
                                  Nổi bật
                                </span>
                              )}
                              {installmentCfg && (
                                <span className="text-[11px] tabular-nums bg-[#EFF6FF] text-[#0A58CA] px-1.5 py-0.5 rounded-md border border-[#BFDBFE] font-semibold">
                                  Trả góp • Tối đa {installmentCfg.maxMonths}T
                                </span>
                              )}
                            </div>
                            <p className="text-[#0D1117] tabular-nums font-bold text-sm">
                              {new Intl.NumberFormat('vi-VN').format(acc.price)}đ
                            </p>
                          </div>
                          <div className="flex flex-col gap-1.5 shrink-0">
                            {isAccountAvailableForSale(acc) && handleShareAccount && (() => {
                              const adminShareKey = getAccountShareKey(acc);
                              const isAdminCopied = Boolean(adminShareKey) && copiedShareAccKey === adminShareKey;
                              return (
                                <button
                                  type="button"
                                  aria-label={`Chia sẻ link acc #${acc.code}`}
                                  onClick={(e) => handleShareAccount(acc, e)}
                                  className={`p-2 border rounded-lg transition-colors duration-150 cursor-pointer ${
                                    isAdminCopied
                                      ? 'bg-[#EAF8F2] text-[#065F46] border-[#A7F3D0]'
                                      : 'bg-[#EFF6FF] text-[#0A58CA] border-[#BFDBFE] hover:bg-[#0A58CA] hover:text-white'
                                  }`}
                                  title="Sao chép link chia sẻ acc cho khách"
                                >
                                  {isAdminCopied ? <Check size={14} /> : <Share2 size={14} />}
                                </button>
                              );
                            })()}
                            <button
                              type="button"
                              aria-label={`Chỉnh sửa ${acc.code}`}
                              onClick={() => { setEditingAccount(acc); setAdminCoverImage(acc.coverImage); setAdminDetailImages(acc.detailImages || []); setAdminRentOptions(acc.rentOptions?.length > 0 ? acc.rentOptions : [{ time: '', price: '' }]); setAdminAccGameAvatar(gInfo.avatar); setShowAccModal(true); }}
                              className="p-2 bg-white text-[#4B5563] hover:text-[#0D1117] border border-[#E2E6ED] rounded-lg hover:bg-[#F6F7F9] transition-colors duration-150 cursor-pointer"
                              title="Chỉnh sửa"
                            >
                              <Edit size={14} />
                            </button>
                            <button
                              type="button"
                              aria-label={`Xóa ${acc.code}`}
                              onClick={() => {
                                setConfirmDialog({
                                  title: 'Xoá Nick', message: `Xoá nick mã ${acc.code}?`, onConfirm: async () => {
                                    await supabase.from('accounts').delete().eq('id', acc.id);
                                    setAccountsDb(accountsDb.filter(a => a.id !== acc.id));
                                    showToast("Đã xoá nick vĩnh viễn!");
                                  }
                                })
                              }}
                              className="p-2 bg-[#FEF2F2] text-[#C81B3A] border border-[#FECACA] rounded-lg hover:bg-[#C81B3A] hover:text-white transition-colors duration-150 cursor-pointer"
                              title="Xoá"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {/* TAB NẠP TIỀN & VOUCHER KHUYẾN MÃI */}
              {adminTab === 'deposits' && (
                <div className="space-y-6">
                  <div className={panelCls}>
                    <div className="bg-[#F6F7F9] border-b border-[#E2E6ED] px-5 py-3.5">
                      <h3 className="text-sm sm:text-base font-semibold text-[#0D1117] flex items-center gap-2">
                        <Settings2 size={16} className="text-[#0A58CA]" aria-hidden="true" /> Cài đặt khuyến mãi nạp tiền
                      </h3>
                    </div>
                    <div className="p-5">
                      <form
                        key={`${depositBonusConfig.minAmount}_${depositBonusConfig.bonusSpins}`}
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const minVal = parseInt(e.target.minAmount.value) || 0;
                          const spinsVal = parseInt(e.target.bonusSpins.value) || 0;
                          const newConfig = {
                            minAmount: minVal,
                            bonusSpins: spinsVal
                          };
                          setDepositBonusConfig(newConfig);
                          localStorage.setItem('shop_deposit_config', JSON.stringify(newConfig));

                          try {
                            const { error } = await supabase
                              .from('site_config')
                              .upsert({ id: 'deposit_bonus', value: newConfig, updated_at: new Date().toISOString() });

                            if (error) {
                              console.warn("Cảnh báo lưu site_config:", error);
                              showToast("Đã lưu cài đặt khuyến mãi thành công!", "success");
                            } else {
                              showToast("Lưu cài đặt khuyến mãi nạp thành công!", "success");
                            }
                          } catch (err) {
                            console.error(err);
                            showToast("Đã lưu cài đặt khuyến mãi nạp!", "success");
                          }
                        }}
                        className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end"
                      >
                        <div>
                          <label htmlFor="deposit-min-amount" className="text-xs text-[#4B5563] font-medium block mb-1.5">Mốc nạp tối thiểu (VNĐ)</label>
                          <input id="deposit-min-amount" name="minAmount" type="number" defaultValue={depositBonusConfig.minAmount} className={`${inputCls} tabular-nums font-semibold text-[#0D8A5E]`} required />
                        </div>
                        <div>
                          <label htmlFor="deposit-bonus-spins" className="text-xs text-[#4B5563] font-medium block mb-1.5">Số lượt quay tặng (Spin)</label>
                          <input id="deposit-bonus-spins" name="bonusSpins" type="number" defaultValue={depositBonusConfig.bonusSpins} className={`${inputCls} tabular-nums font-semibold text-[#D9820B]`} required />
                        </div>
                        <button type="submit" className="btn-royal-primary rounded-lg !min-h-[36px] !h-9 text-xs sm:text-sm cursor-pointer">
                          Lưu cài đặt
                        </button>
                      </form>
                      <p className="text-xs text-[#6B7280] mt-3 flex items-center gap-1.5">
                        <AlertCircle size={13} className="text-[#D9820B] shrink-0" aria-hidden="true" /> Hệ thống tự động tính lượt tặng khi duyệt lệnh nạp (VD: mốc 50k tặng 1 lượt, nạp 100k tặng 2 lượt).
                      </p>
                    </div>
                  </div>

                  <div className="border-t border-[#E2E6ED] pt-5 space-y-4">
                    <div className="flex flex-wrap justify-between items-center gap-3">
                      <h3 className="text-sm sm:text-base font-semibold text-[#0D1117] flex items-center gap-2">
                        <Ticket size={16} className="text-[#D9820B]" aria-hidden="true" /> Quản lý mã khuyến mãi (Voucher)
                      </h3>
                      <button
                        type="button"
                        onClick={() => { setEditingVoucher(null); setShowVoucherModal(true); }}
                        className="btn-royal-primary rounded-lg !min-h-[36px] !px-3.5 whitespace-nowrap shrink-0 text-xs sm:text-sm cursor-pointer"
                      >
                        <PlusCircle size={15} aria-hidden="true" /> Tạo Voucher
                      </button>
                    </div>
                    {vouchersDb.length === 0 ? (
                      <p className="text-sm text-[#6B7280]">Chưa có mã khuyến mãi nào được tạo.</p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                        {vouchersDb.map(v => (
                          <div key={v.id} className={`p-4 rounded-xl bg-white border border-[#E2E6ED] shadow-sm flex flex-col gap-2.5 ${v.isActive ? '' : 'opacity-60'}`}>
                            <div className="flex justify-between items-center gap-2">
                              <span className="font-bold text-[#0D1117] text-sm uppercase tracking-wide bg-[#F6F7F9] border border-[#E2E6ED] px-2.5 py-0.5 rounded-md tabular-nums">{v.code}</span>
                              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${v.isActive ? 'bg-[#EAF8F2] text-[#0D8A5E] border-[#A7F3D0]' : 'bg-[#EEF1F5] border-[#E2E6ED] text-[#6B7280]'}`}>
                                {v.isActive ? 'Đang bật' : 'Đã tắt'}
                              </span>
                            </div>
                            <p className="text-xs text-[#4B5563]">
                              Tặng thêm: <span className="tabular-nums font-semibold text-[#0D8A5E]">{v.percent}%</span> giá trị nạp
                            </p>
                            <div className="flex gap-2 mt-1 pt-3 border-t border-[#EEF1F5]">
                              <button
                                type="button"
                                aria-label={`Sửa voucher ${v.code}`}
                                onClick={() => { setEditingVoucher(v); setShowVoucherModal(true); }}
                                className="flex-1 h-8 bg-white text-[#4B5563] hover:text-[#0D1117] border border-[#E2E6ED] rounded-lg hover:bg-[#F6F7F9] transition-colors duration-150 text-xs font-medium flex items-center justify-center cursor-pointer"
                              >
                                <Edit size={13} />
                              </button>
                              <button
                                type="button"
                                aria-label={`Xóa voucher ${v.code}`}
                                onClick={() => setConfirmDialog({
                                  title: 'Xoá Voucher',
                                  message: 'Xoá mã khuyến mãi này?',
                                  onConfirm: async () => {
                                    await supabase.from('vouchers').delete().eq('id', v.id);
                                    setVouchersDb(vouchersDb.filter(x => x.id !== v.id));
                                    showToast("Đã xóa Voucher!");
                                  }
                                })}
                                className="flex-1 h-8 bg-[#FEF2F2] text-[#C81B3A] border border-[#FECACA] rounded-lg hover:bg-[#C81B3A] hover:text-white transition-colors duration-150 text-xs font-medium flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="border-t border-[#E2E6ED] pt-5 space-y-3">
                    <h3 className="text-sm sm:text-base font-semibold text-[#0D1117] flex items-center gap-2">
                      <QrCode size={16} className="text-[#0A58CA]" aria-hidden="true" /> Danh sách yêu cầu duyệt nạp
                    </h3>
                    {depositRequests.length === 0 ? (
                      <div className={`${panelCls} p-10 text-center text-[#6B7280] text-sm`}>
                        Chưa có yêu cầu nạp tiền nào.
                      </div>
                    ) : (
                      <div
                        className={`${panelCls} overflow-auto max-h-[540px] custom-scrollbar`}
                        onScroll={(e) => {
                          const { scrollTop, scrollHeight, clientHeight } = e.target;
                          if (scrollTop + clientHeight >= scrollHeight - 20) setVisibleDepsAdmin(prev => prev + 5);
                        }}
                      >
                        <div className="md:hidden divide-y divide-[#EEF1F5]">
                          {[...depositRequests].filter(d => isWalletDepositRecord(d)).sort((a, b) => getRecordTime(b) - getRecordTime(a)).slice(0, visibleDepsAdmin).map(d => {
                            const isCard = d.type === 'card' || (d.details && d.details.toLowerCase().includes('thẻ')) || String(d.id).startsWith('CARD');
                            return (
                              <div key={d.id} className="bg-white p-3.5 space-y-2.5">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="text-xs font-semibold text-[#0D1117] tabular-nums break-all">#{d.id}</div>
                                    <div className="text-[11px] tabular-nums text-[#6B7280] mt-0.5">
                                      {new Date(getRecordTime(d) || Date.now()).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' })}
                                    </div>
                                  </div>
                                  <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border shrink-0 ${
                                    d.status === 'Thành công'
                                      ? 'bg-[#EAF8F2] text-[#0D8A5E] border-[#A7F3D0]'
                                      : d.status === 'Chờ duyệt'
                                      ? 'bg-[#FEF6E6] text-[#8A4B00] border-[#FDE68A]'
                                      : 'bg-[#FEF2F2] text-[#C81B3A] border-[#FECACA]'
                                  }`}>
                                    {d.status}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-2 bg-[#F6F7F9] border border-[#E2E6ED] rounded-lg px-3 py-2">
                                  <div className="min-w-0">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const foundUser = usersDb.find(u => u.id === d.userId);
                                        if (foundUser) {
                                          setEditingUser(foundUser);
                                          setShowUserModal(true);
                                        } else {
                                          showToast("Không tìm thấy thông tin chi tiết khách hàng!");
                                        }
                                      }}
                                      className="hover:underline text-left font-semibold text-xs text-[#0D1117] cursor-pointer truncate block"
                                    >
                                      {d.user}
                                    </button>
                                    <span className="text-[11px] text-[#6B7280] tabular-nums">{isCard ? 'Thẻ cào' : 'Chuyển khoản'}</span>
                                  </div>
                                  <div className="text-right shrink-0">
                                    <span className="text-[#0D8A5E] tabular-nums font-bold text-sm block">
                                      {new Intl.NumberFormat('vi-VN').format(d.amount)}đ
                                    </span>
                                    {d.bonusAmount > 0 && (
                                      <span className="text-[11px] tabular-nums text-[#D9820B] font-medium block">
                                        +{new Intl.NumberFormat('vi-VN').format(d.bonusAmount)}đ ({d.voucherCode})
                                      </span>
                                    )}
                                  </div>
                                </div>
                                {d.status === 'Thất bại' && d.details && (
                                  <p className="text-[11px] text-[#C81B3A] leading-tight">{d.details}</p>
                                )}
                                <div className="flex items-center gap-1.5">
                                  {d.status === 'Chờ duyệt' ? (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => setApproveDepositModal(d)}
                                        className={`flex-1 ${emeraldBtnCls} !min-h-[36px] !px-2.5 !py-1 text-xs whitespace-nowrap cursor-pointer`}
                                      >
                                        Duyệt cộng
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setConfirmDialog({
                                            title: 'Từ chối Nạp', message: `Từ chối yêu cầu nạp #${d.id} của khách ${d.user || ''}?`, onConfirm: async () => {
                                              await supabase.from('deposit_requests').update({ status: 'Từ chối' }).eq('id', d.id);
                                              setDepositRequests(depositRequests.map(req => req.id === d.id ? { ...req, status: 'Từ chối' } : req));
                                              supabase.functions.invoke('telegram-bot', {
                                                body: { type: 'web_rejected', requestId: d.id }
                                              }).catch(err => console.error("Lỗi cập nhật Telegram:", err));
                                              showToast("Đã từ chối lệnh!");
                                            }
                                          });
                                        }}
                                        className="flex-1 btn-crimson-danger rounded-lg !min-h-[36px] !px-2.5 !py-1 text-xs whitespace-nowrap cursor-pointer"
                                      >
                                        Từ chối
                                      </button>
                                    </>
                                  ) : d.status !== 'Thành công' ? (
                                    <button
                                      type="button"
                                      onClick={() => setApproveDepositModal(d)}
                                      className={`flex-1 ${emeraldBtnCls} !min-h-[36px] !px-2.5 !py-1 text-xs whitespace-nowrap cursor-pointer`}
                                    >
                                      Duyệt bù
                                    </button>
                                  ) : <div className="flex-1" />}
                                  <button
                                    type="button"
                                    aria-label={`Xóa đơn nạp ${d.id}`}
                                    onClick={() => setConfirmDialog({
                                      title: 'Xoá Đơn Nạp',
                                      message: `Bạn có chắc chắn muốn xoá vĩnh viễn đơn nạp #${d.id} (${d.user || ''}) khỏi hệ thống?`,
                                      onConfirm: async () => {
                                        try {
                                          const { error } = await supabase.from('deposit_requests').delete().eq('id', d.id);
                                          if (error) {
                                            console.error("Lỗi xoá đơn nạp:", error);
                                            showToast("Lỗi CSDL khi xoá đơn: " + (error.message || "vui lòng thử lại!"), "error");
                                            return;
                                          }
                                          setDepositRequests(prev => prev.filter(x => String(x.id) !== String(d.id)));
                                          if (d.telegram_message_id) {
                                            supabase.functions.invoke('telegram-bot', {
                                              body: { type: 'delete_request', requestId: d.id }
                                            }).catch(err => console.error("Lỗi cập nhật Telegram:", err));
                                          }
                                          showToast("Đã xoá đơn nạp vĩnh viễn thành công!", "success");
                                        } catch (err) {
                                          console.error("Lỗi xoá đơn:", err);
                                          showToast("Có lỗi xảy ra khi xoá đơn!", "error");
                                        }
                                      }
                                    })}
                                    className="min-h-[36px] w-9 flex items-center justify-center bg-white border border-[#E2E6ED] text-[#6B7280] rounded-lg hover:text-[#C81B3A] hover:border-[#FECACA] hover:bg-[#FEF2F2] cursor-pointer shrink-0"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                        <div className="hidden md:block">
                        <table className="w-full text-left text-sm min-w-[680px] border-collapse">
                          <thead className={tableHeaderCls}>
                            <tr>
                              <th className="p-3.5 font-semibold">Mã GD / Ngày</th>
                              <th className="p-3.5 font-semibold">Khách hàng</th>
                              <th className="p-3.5 font-semibold">Số tiền duyệt</th>
                              <th className="p-3.5 font-semibold text-center">Hành động</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EEF1F5]">
                            {[...depositRequests].filter(d => isWalletDepositRecord(d)).sort((a, b) => getRecordTime(b) - getRecordTime(a)).slice(0, visibleDepsAdmin).map(d => (
                              <tr key={d.id} className="bg-white hover:bg-[#F6F7F9] transition-colors duration-150">
                                <td className="p-3.5">
                                  <div className="text-[#0D1117] tabular-nums text-xs font-semibold">{d.id}</div>
                                  <div className="text-[11px] tabular-nums text-[#6B7280] mt-1">
                                    {new Date(getRecordTime(d) || Date.now()).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' })}
                                  </div>
                                </td>
                                <td className="p-3.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const foundUser = usersDb.find(u => u.id === d.userId);
                                      if (foundUser) {
                                        setEditingUser(foundUser);
                                        setShowUserModal(true);
                                      } else {
                                        showToast("Không tìm thấy thông tin chi tiết khách hàng!");
                                      }
                                    }}
                                    className="hover:underline text-left font-semibold text-[#0D1117] cursor-pointer"
                                  >
                                    {d.user}
                                  </button>
                                  <span className="text-[11px] text-[#6B7280] block mt-0.5 tabular-nums">ID: {d.userId}</span>
                                </td>
                                <td className="p-3.5">
                                  <span className="text-[#0D8A5E] tabular-nums font-semibold text-sm block">
                                    {(d.type === 'card' || (d.details && d.details.toLowerCase().includes('thẻ')) || String(d.id).startsWith('CARD')) ? 'Thẻ cào: ' : 'Chuyển khoản: '}
                                    {new Intl.NumberFormat('vi-VN').format(d.amount)}đ
                                  </span>
                                  {d.bonusAmount > 0 && (
                                    <span className="text-[11px] tabular-nums text-[#D9820B] font-medium block mt-0.5">
                                      Khuyến mãi +{new Intl.NumberFormat('vi-VN').format(d.bonusAmount)}đ (Mã: {d.voucherCode})
                                    </span>
                                  )}
                                  {d.status === 'Thất bại' && d.details && (
                                    <span className="text-[11px] text-[#C81B3A] block mt-0.5 leading-tight">{d.details}</span>
                                  )}
                                </td>
                                <td className="p-3.5">
                                  <div className="flex items-center justify-center gap-1.5 flex-wrap">
                                    {d.status === 'Chờ duyệt' ? (
                                      <>
                                        {(d.type === 'card' || (d.details && d.details.toLowerCase().includes('thẻ')) || String(d.id).startsWith('CARD')) && (
                                          <span className="text-[#8A4B00] font-semibold text-[11px] bg-[#FEF6E6] border border-[#FDE68A] px-2 py-1 rounded-md flex items-center gap-1 whitespace-nowrap">
                                            Đang gạch thẻ
                                          </span>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => setApproveDepositModal(d)}
                                          className={`${emeraldBtnCls} !min-h-[32px] !px-2.5 !py-1 text-xs whitespace-nowrap cursor-pointer`}
                                        >
                                          Duyệt cộng
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setConfirmDialog({
                                              title: 'Từ chối Nạp', message: `Từ chối yêu cầu nạp #${d.id} của khách ${d.user || ''}?`, onConfirm: async () => {
                                                await supabase.from('deposit_requests').update({ status: 'Từ chối' }).eq('id', d.id);
                                                setDepositRequests(depositRequests.map(req => req.id === d.id ? { ...req, status: 'Từ chối' } : req));
                                                supabase.functions.invoke('telegram-bot', {
                                                  body: { type: 'web_rejected', requestId: d.id }
                                                }).catch(err => console.error("Lỗi cập nhật Telegram:", err));
                                                showToast("Đã từ chối lệnh!");
                                              }
                                            });
                                          }}
                                          className="btn-crimson-danger rounded-lg !min-h-[32px] !px-2.5 !py-1 text-xs whitespace-nowrap cursor-pointer"
                                        >
                                          Từ chối
                                        </button>
                                      </>
                                    ) : (
                                      <div className="flex items-center gap-1.5">
                                        <span className={`px-2 py-1 rounded-md text-xs font-semibold border ${
                                          d.status === 'Thành công'
                                            ? 'bg-[#EAF8F2] text-[#0D8A5E] border-[#A7F3D0]'
                                            : 'bg-[#FEF2F2] text-[#C81B3A] border-[#FECACA]'
                                        }`}>
                                          {d.status}
                                        </span>
                                        {d.status !== 'Thành công' && (
                                          <button
                                            type="button"
                                            onClick={() => setApproveDepositModal(d)}
                                            className={`${emeraldBtnCls} !min-h-[28px] !px-2.5 !py-1 text-[11px] whitespace-nowrap cursor-pointer`}
                                            title="Duyệt cộng bù tiền cho khách nếu đơn bị thất bại ngoài ý muốn"
                                          >
                                            Duyệt bù
                                          </button>
                                        )}
                                      </div>
                                    )}
                                    <button
                                      type="button"
                                      aria-label={`Xóa đơn nạp ${d.id}`}
                                      onClick={() => setConfirmDialog({
                                        title: 'Xoá Đơn Nạp',
                                        message: `Bạn có chắc chắn muốn xoá vĩnh viễn đơn nạp #${d.id} (${d.user || ''}) khỏi hệ thống?`,
                                        onConfirm: async () => {
                                          try {
                                            const { error } = await supabase.from('deposit_requests').delete().eq('id', d.id);
                                            if (error) {
                                              console.error("Lỗi xoá đơn nạp:", error);
                                              showToast("Lỗi CSDL khi xoá đơn: " + (error.message || "vui lòng thử lại!"), "error");
                                              return;
                                            }
                                            setDepositRequests(prev => prev.filter(x => String(x.id) !== String(d.id)));
                                            if (d.telegram_message_id) {
                                              supabase.functions.invoke('telegram-bot', {
                                                body: { type: 'delete_request', requestId: d.id }
                                              }).catch(err => console.error("Lỗi cập nhật Telegram:", err));
                                            }
                                            showToast("Đã xoá đơn nạp vĩnh viễn thành công!", "success");
                                          } catch (err) {
                                            console.error("Lỗi xoá đơn:", err);
                                            showToast("Có lỗi xảy ra khi xoá đơn!", "error");
                                          }
                                        }
                                      })}
                                      className="p-1.5 bg-white border border-[#E2E6ED] text-[#6B7280] rounded-lg hover:text-[#C81B3A] hover:border-[#FECACA] hover:bg-[#FEF2F2] transition-colors duration-150 cursor-pointer"
                                      title="Xoá vĩnh viễn đơn nạp này"
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB THUÊ NICK */}
              {adminTab === 'rentreqs' && (
                <>
                  <div className="flex items-start sm:items-center gap-2.5 text-[#4B5563] bg-white border border-[#E2E6ED] shadow-sm px-4 py-3 rounded-xl text-xs sm:text-sm">
                    <AlertCircle size={16} className="shrink-0 text-[#D9820B] mt-0.5 sm:mt-0" aria-hidden="true" />
                    <span>Hướng dẫn: Mọi đơn thuê đều duyệt tay (không ngoại lệ / không phê duyệt trước). Ảnh mặt &amp; CCCD được gửi và lưu vĩnh viễn trên Telegram Admin (không tốn dung lượng web). Lưu ý: Chỉ hoàn cọc sau 5 ngày kể từ lần thuê cuối cùng của khách.</span>
                  </div>
                  {regularRentRequests.length === 0 ? (
                    <div className={`${panelCls} text-center text-[#6B7280] p-10 text-sm`}>
                      Chưa có yêu cầu thuê nick nào.
                    </div>
                  ) : (
                    <div
                      className={`${panelCls} overflow-auto max-h-[600px] custom-scrollbar`}
                      onScroll={(e) => {
                        const { scrollTop, scrollHeight, clientHeight } = e.target;
                        if (scrollTop + clientHeight >= scrollHeight - 20) setVisibleRentsAdmin(prev => prev + 5);
                      }}
                    >
                      {/* MOBILE CARDS (< md) */}
                      <div className="md:hidden divide-y divide-[#EEF1F5]">
                        {[...regularRentRequests].sort((a, b) => getRecordTime(b) - getRecordTime(a)).slice(0, visibleRentsAdmin).map(r => {
                          const accObj = accountsDb.find(a => a.code === r.accCode);
                          const isStillRented = accObj?.rentedUntil && accObj.rentedUntil > Date.now() && regularRentRequests.find(req => req.accCode === r.accCode && req.status === 'Đã giao acc')?.id === r.id;
                          return (
                            <div key={r.id} className="bg-white p-3.5 space-y-2.5">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0 space-y-1">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const foundUser = usersDb.find(u => u.id === r.userId);
                                        if (foundUser) {
                                          setEditingUser(foundUser);
                                          setShowUserModal(true);
                                        } else {
                                          showToast("Không tìm thấy thông tin chi tiết khách hàng!");
                                        }
                                      }}
                                      className="text-sm font-semibold text-[#0D1117] hover:underline text-left cursor-pointer"
                                    >
                                      {r.user}
                                    </button>
                                    {r.info?.kycMethod === 'vip' && (
                                      <span className="bg-[#FEF6E6] text-[#8A4B00] border border-[#FDE68A] text-[10px] font-semibold px-1.5 py-0.5 rounded">VIP</span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-1.5 flex-wrap text-xs">
                                    <span className="font-semibold text-[#0D1117] bg-[#F6F7F9] px-1.5 py-0.5 rounded border border-[#E2E6ED] tabular-nums">{r.accCode}</span>
                                    <span className="text-[#4B5563] tabular-nums">{r.time}</span>
                                  </div>
                                </div>
                                <div className="shrink-0 text-right">
                                  {r.status === 'Đã giao acc' && isStillRented && (
                                    <span className="inline-block bg-[#EAF8F2] text-[#0D8A5E] border border-[#A7F3D0] text-[11px] font-semibold px-2 py-0.5 rounded-md">Đang thuê</span>
                                  )}
                                  {r.status === 'Đã giao acc' && !isStillRented && (
                                    <span className="inline-block bg-[#EEF1F5] border border-[#E2E6ED] text-[#4B5563] text-[11px] font-semibold px-2 py-0.5 rounded-md">Đã hết hạn</span>
                                  )}
                                  {r.status === 'Đã trả acc' && (
                                    <span className="inline-block bg-[#EEF1F5] border border-[#E2E6ED] text-[#4B5563] text-[11px] font-semibold px-2 py-0.5 rounded-md">Đã trả acc</span>
                                  )}
                                  {r.status === 'Từ chối' && (
                                    <span className="inline-block bg-[#FEF2F2] text-[#C81B3A] border border-[#FECACA] text-[11px] font-semibold px-2 py-0.5 rounded-md">Đã từ chối</span>
                                  )}
                                  {r.status === 'Chờ xử lý' && (
                                    <span className="inline-block bg-[#FEF6E6] text-[#8A4B00] border border-[#FDE68A] text-[11px] font-semibold px-2 py-0.5 rounded-md">Chờ xử lý</span>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums text-[#6B7280]">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EFF6FF] border border-[#BFDBFE] text-[#0A58CA] font-medium">
                                  <Clock size={11} aria-hidden="true" /> {r.date}
                                </span>
                                {Number(r.info?.depositAmount) > 0 && (
                                  <span className="font-semibold text-[#8A4B00]">Cọc {new Intl.NumberFormat('vi-VN').format(r.info.depositAmount)}đ</span>
                                )}
                              </div>

                              {(r.info?.facePhotoKey || r.info?.cccdPhotoKey) && (
                                <div className="grid grid-cols-2 gap-1.5">
                                  {r.info?.facePhotoKey && (
                                    <button
                                      type="button"
                                      disabled={loadingKycId === r.id}
                                      onClick={() => handleOpenRentKycPhotos(r, 'face')}
                                      className="btn-surface-secondary rounded-lg !min-h-[34px] !px-2 text-xs cursor-pointer disabled:opacity-50"
                                    >
                                      <ImageIcon size={13} aria-hidden="true" /> Ảnh mặt
                                    </button>
                                  )}
                                  {r.info?.cccdPhotoKey && (
                                    <button
                                      type="button"
                                      disabled={loadingKycId === r.id}
                                      onClick={() => handleOpenRentKycPhotos(r, 'cccd')}
                                      className="btn-surface-secondary rounded-lg !min-h-[34px] !px-2 text-xs cursor-pointer disabled:opacity-50"
                                    >
                                      <ShieldCheck size={13} aria-hidden="true" /> Ảnh CCCD
                                    </button>
                                  )}
                                </div>
                              )}

                              <div className="bg-[#F6F7F9] border border-[#E2E6ED] p-2.5 rounded-lg flex items-center justify-between gap-2 text-xs">
                                <div className="min-w-0 flex-1 space-y-0.5">
                                  <p className="tabular-nums text-[#4B5563] break-all">
                                    SĐT: <span className="font-semibold text-[#0D1117]">{r.info?.phone || '—'}</span>
                                  </p>
                                  <p className="text-[#4B5563] break-all">
                                    {(r.info?.awesunId || r.info?.awesunPass)
                                      ? <>ID/MK: <span className="font-semibold text-[#0D1117]">{r.info?.awesunId} / {r.info?.awesunPass}</span></>
                                      : <>Zalo/FB: <span className="font-semibold text-[#0D1117]">{r.info?.contactChannel || '—'}</span></>
                                    }
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  aria-label="Copy liên hệ"
                                  onClick={() => copyToClipboard(
                                    (r.info?.awesunId || r.info?.awesunPass)
                                      ? `${r.info?.awesunId || ''} ${r.info?.awesunPass || ''}`.trim()
                                      : `${r.info?.phone || ''} ${r.info?.contactChannel || ''}`.trim()
                                  )}
                                  className="p-2 bg-white border border-[#E2E6ED] rounded-lg text-[#4B5563] hover:text-[#0D1117] shrink-0 cursor-pointer"
                                >
                                  <Copy size={14} />
                                </button>
                              </div>

                              <div className="flex flex-wrap gap-1.5">
                                {r.status === 'Chờ xử lý' && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setConfirmDialog({
                                          title: 'Xác nhận giao tài khoản', message: 'Bạn đã xem ảnh mặt + ảnh CCCD, duyệt tay và liên hệ Zalo/Facebook cấp TK/MK cho khách?', onConfirm: async () => {
                                            const parseTimeStr = (str) => {
                                              if (!str) return 0;
                                              const s = str.toLowerCase();
                                              const match = s.match(/(\d+)/);
                                              if (match) {
                                                const val = parseInt(match[1]);
                                                if (s.includes('phút') || s.includes('p')) return val * 60 * 1000;
                                                if (s.includes('giờ') || s.includes('h')) return val * 60 * 60 * 1000;
                                                if (s.includes('ngày') || s.includes('d')) return val * 24 * 60 * 60 * 1000;
                                              }
                                              return 0;
                                            };
                                            const timeStrLower = r.time.toLowerCase();
                                            const now = new Date();
                                            const bonusMs = r.info?.bonusTime ? parseTimeStr(r.info.bonusTime) : 0;
                                            let endTime;
                                            if (timeStrLower.includes('combo đêm')) {
                                              let end = new Date(now);
                                              end.setHours(8, 0, 0, 0);
                                              if (now.getHours() >= 8) end.setDate(end.getDate() + 1);
                                              endTime = end.getTime() + bonusMs;
                                            } else if (timeStrLower.includes('combo ngày')) {
                                              let end = new Date(now);
                                              end.setHours(23, 0, 0, 0);
                                              if (now.getHours() >= 23) end.setDate(end.getDate() + 1);
                                              endTime = end.getTime() + bonusMs;
                                            } else {
                                              let durationMs = parseTimeStr(r.time) + bonusMs;
                                              if (durationMs === 0) durationMs = 2 * 60 * 60 * 1000;
                                              endTime = Date.now() + durationMs;
                                            }
                                            const { data: accData, error: accErr } = await supabase.from('accounts')
                                              .update({ rentedUntil: endTime, rentStartedAt: Date.now(), currentRenterId: r.userId })
                                              .eq('code', r.accCode).select();
                                            if (accErr || !accData || accData.length === 0) {
                                              alert("BẢNG ACCOUNTS TỪ CHỐI LƯU (0 dòng được sửa)!");
                                              return;
                                            }
                                            const { data: reqData, error: reqErr } = await supabase.from('rent_requests')
                                              .update({ status: 'Đã giao acc' }).eq('id', r.id).select();
                                            if (reqErr || !reqData || reqData.length === 0) {
                                              alert("BẢNG THUÊ NICK TỪ CHỐI LƯU (0 dòng được sửa)!");
                                              return;
                                            }
                                            setRentRequests(rentRequests.map(req => req.id === r.id ? { ...req, status: 'Đã giao acc' } : req));
                                            setAccountsDb(accountsDb.map(a => a.code === r.accCode ? { ...a, rentedUntil: endTime, rentStartedAt: Date.now(), currentRenterId: r.userId } : a));
                                            showToast("Đã đánh dấu hoàn thành & Bắt đầu đếm ngược!");
                                          }
                                        });
                                      }}
                                      className="flex-1 btn-royal-primary rounded-lg !min-h-[36px] !px-2.5 text-xs whitespace-nowrap cursor-pointer"
                                    >
                                      Đã giao TK
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        let safeInfoPre = r.info;
                                        if (typeof safeInfoPre === 'string') {
                                          try { safeInfoPre = JSON.parse(safeInfoPre); } catch { safeInfoPre = {}; }
                                        }
                                        safeInfoPre = safeInfoPre || {};
                                        const preTotalRefund = (safeInfoPre.paidFromFund || 0) + (safeInfoPre.paidFromMain || 0) + (safeInfoPre.depositAmount || 0);
                                        setConfirmDialog({
                                          title: preTotalRefund === 0 ? 'Cảnh báo: Hoàn tiền = 0đ' : 'Từ chối & Hoàn tiền',
                                          message: preTotalRefund === 0
                                            ? 'CẢNH BÁO: Đơn này bị lỗi mất dữ liệu nguồn tiền (Hoàn = 0đ). Bạn có chắc vẫn muốn từ chối không?'
                                            : 'Hệ thống sẽ hoàn toàn bộ tiền thuê và tiền cọc về Ví chính của khách. Bạn chắc chắn chứ?',
                                          onConfirm: async () => {
                                            let safeInfo = r.info;
                                            if (typeof safeInfo === 'string') {
                                              try { safeInfo = JSON.parse(safeInfo); } catch { safeInfo = {}; }
                                            }
                                            safeInfo = safeInfo || {};
                                            const refundFromMain = (safeInfo.paidFromMain || 0) + (safeInfo.paidFromFund || 0) + (safeInfo.depositAmount || 0);
                                            const { data: targetUser } = await supabase.from('users').select('id, name, phone, email, balance, spins, role, is_trusted, is_cccd_verified, is_email_verified, avatar_url, last_active, is_locked, cccd_number, created_at').eq('id', r.userId).single();
                                            if (targetUser) {
                                              const newBalance = targetUser.balance + refundFromMain;
                                              const { error: userErr } = await supabase.from('users').update({ balance: newBalance }).eq('id', r.userId);
                                              if (userErr) return alert("Lỗi hoàn tiền: " + userErr.message);
                                              const refundTxs = [];
                                              if (refundFromMain > 0) {
                                                refundTxs.push({
                                                  id: `TX${Date.now()}_M`, user: targetUser.name,
                                                  action: `Hoàn tiền thuê Mã ${r.accCode} (bị từ chối)`, amount: -refundFromMain,
                                                  date: new Date().toLocaleDateString('vi-VN') + ' ' + new Date().toLocaleTimeString('vi-VN'),
                                                  status: 'Thành công', type: 'refund', accDetails: { balanceAfter: newBalance }
                                                });
                                              }
                                              if (refundTxs.length > 0) await supabase.from('transactions').insert(refundTxs);
                                              setTransactionsDb(prev => [...refundTxs, ...prev]);
                                              const updatedTargetUser = { ...targetUser, balance: newBalance };
                                              setUsersDb(prev => prev.map(u => u.id === r.userId ? updatedTargetUser : u));
                                              if (currentUser?.id === r.userId) setCurrentUser(updatedTargetUser);
                                            }
                                            await supabase.from('rent_requests').update({ status: 'Từ chối' }).eq('id', r.id);
                                            setRentRequests(prev => prev.map(req => req.id === r.id ? { ...req, status: 'Từ chối' } : req));
                                            if (currentUser && r.userId) {
                                              await supabase.from('messages').insert([{
                                                id: `MSG${Date.now()}`, senderId: currentUser.id, receiverId: r.userId,
                                                content: `Đơn thuê ${r.accCode} bị từ chối. Đã hoàn ${new Intl.NumberFormat('vi-VN').format(refundFromMain)}đ vào Ví chính.`,
                                                timestamp: Date.now(), isRead: false
                                              }]);
                                            }
                                            showToast("Đã từ chối & Hoàn tiền về Ví chính!");
                                          }
                                        });
                                      }}
                                      className="flex-1 btn-crimson-danger rounded-lg !min-h-[36px] !px-2.5 text-xs whitespace-nowrap cursor-pointer"
                                    >
                                      Từ chối
                                    </button>
                                  </>
                                )}
                                {r.status === 'Đã giao acc' && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRentModalAction(isStillRented && accObj?.id ? 'add' : 'stop');
                                      setRentPenaltyInput('0');
                                      setEditRentModal({ req: r, acc: accObj, isStillRented });
                                    }}
                                    className={`flex-1 rounded-lg !min-h-[36px] !px-2.5 text-xs whitespace-nowrap cursor-pointer ${isStillRented ? 'btn-surface-secondary' : 'btn-royal-primary'}`}
                                  >
                                    <Edit size={13} aria-hidden="true" /> {isStillRented ? 'Sửa giờ / Chốt cọc' : 'Chốt & Hoàn/Phạt cọc'}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  aria-label={`Xóa yêu cầu thuê ${r.accCode}`}
                                  onClick={() => setConfirmDialog({
                                    title: 'Xoá yêu cầu',
                                    message: 'Xoá yêu cầu thuê này khỏi hệ thống?',
                                    onConfirm: async () => {
                                      const { error } = await supabase.from('rent_requests').delete().eq('id', r.id);
                                      if (error) return showToast('Lỗi xóa yêu cầu: ' + error.message, 'error');
                                      setRentRequests(prev => {
                                        const next = prev.filter(x => x.id !== r.id);
                                        try { localStorage.setItem('shop_rent_db', JSON.stringify(next)); } catch { /* ignore */ }
                                        return next;
                                      });
                                      showToast('Đã xóa yêu cầu thuê nick!');
                                    }
                                  })}
                                  className="min-h-[36px] w-9 bg-[#FEF2F2] border border-[#FECACA] text-[#C81B3A] rounded-lg flex items-center justify-center shrink-0 cursor-pointer"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div className="hidden md:block">
                      <table className="w-full text-left text-xs sm:text-sm min-w-[860px] border-collapse">
                        <thead className={tableHeaderCls}>
                          <tr>
                            <th className="p-3.5 font-semibold">Trạng thái / Xác minh</th>
                            <th className="p-3.5 font-semibold">Khách hàng / Thời gian</th>
                            <th className="p-3.5 font-semibold">Nick &amp; Gói thuê</th>
                            <th className="p-3.5 font-semibold">Zalo / FB cấp TK/MK</th>
                            <th className="p-3.5 font-semibold text-center">Hành động</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EEF1F5]">
                          {[...regularRentRequests].sort((a, b) => getRecordTime(b) - getRecordTime(a)).slice(0, visibleRentsAdmin).map(r => {
                            const accObj = accountsDb.find(a => a.code === r.accCode);
                            const isStillRented = accObj?.rentedUntil && accObj.rentedUntil > Date.now() && regularRentRequests.find(req => req.accCode === r.accCode && req.status === 'Đã giao acc')?.id === r.id;

                            return (
                              <tr key={r.id} className="bg-white hover:bg-[#F6F7F9] transition-colors duration-150 align-top">
                                <td className="p-3.5 w-[170px]">
                                  <div className="space-y-2">
                                    {r.status === 'Đã giao acc' && isStillRented && (
                                      <span className="inline-block bg-[#EAF8F2] text-[#0D8A5E] border border-[#A7F3D0] text-[11px] font-semibold px-2 py-0.5 rounded-md">
                                        Đang thuê
                                      </span>
                                    )}
                                    {r.status === 'Đã giao acc' && !isStillRented && (
                                      <span className="inline-block bg-[#EEF1F5] border border-[#E2E6ED] text-[#4B5563] text-[11px] font-semibold px-2 py-0.5 rounded-md">
                                        Đã hết hạn
                                      </span>
                                    )}
                                    {r.status === 'Đã trả acc' && (
                                      <div className="space-y-1">
                                        <span className="inline-block bg-[#EEF1F5] border border-[#E2E6ED] text-[#4B5563] text-[11px] font-semibold px-2 py-0.5 rounded-md">
                                          Đã trả acc
                                        </span>
                                        {Number(r.info?.penaltyAmount) > 0 && (
                                          <span
                                            title={r.info?.penaltyReason || ''}
                                            className="inline-block bg-[#FEF2F2] text-[#C81B3A] border border-[#FECACA] text-[11px] font-semibold px-2 py-0.5 rounded-md tabular-nums"
                                          >
                                            Phạt cọc {new Intl.NumberFormat('vi-VN').format(Number(r.info.penaltyAmount))}đ
                                          </span>
                                        )}
                                      </div>
                                    )}
                                    {r.status === 'Từ chối' && (
                                      <span className="inline-block bg-[#FEF2F2] text-[#C81B3A] border border-[#FECACA] text-[11px] font-semibold px-2 py-0.5 rounded-md">
                                        Đã từ chối
                                      </span>
                                    )}
                                    {r.status === 'Chờ xử lý' && (
                                      <span className="inline-block bg-[#FEF6E6] text-[#8A4B00] border border-[#FDE68A] text-[11px] font-semibold px-2 py-0.5 rounded-md">
                                        Chờ xử lý
                                      </span>
                                    )}

                                    <div className="bg-[#F6F7F9] border border-[#E2E6ED] rounded-lg p-2">
                                      {(r.info?.facePhotoKey || r.info?.cccdPhotoKey || r.info?.kycMethod === 'manual_admin_kyc') ? (
                                        <div className="space-y-1.5">
                                          <p className="font-semibold text-[11px] text-[#8A4B00] flex items-center gap-1 tabular-nums">
                                            <Wallet size={11} aria-hidden="true" /> Đã cọc {new Intl.NumberFormat('vi-VN').format(r.info?.depositAmount || 1000000)}đ
                                          </p>
                                          <span className="text-[10px] text-[#0A58CA] font-medium block">
                                            {r.info?.kycStorage === 'telegram' ? 'Duyệt tay bắt buộc · Lưu Telegram' : 'Duyệt tay bắt buộc'}
                                          </span>
                                          <div className="flex flex-col gap-1 pt-0.5">
                                            {r.info?.facePhotoKey && (
                                              <button
                                                type="button"
                                                disabled={loadingKycId === r.id}
                                                onClick={() => handleOpenRentKycPhotos(r, 'face')}
                                                className="btn-surface-secondary rounded-md w-full !min-h-[28px] !px-2 !py-1 text-[11px] cursor-pointer disabled:opacity-50"
                                              >
                                                <ImageIcon size={12} aria-hidden="true" /> Xem ảnh mặt
                                              </button>
                                            )}
                                            {r.info?.cccdPhotoKey && (
                                              <button
                                                type="button"
                                                disabled={loadingKycId === r.id}
                                                onClick={() => handleOpenRentKycPhotos(r, 'cccd')}
                                                className="btn-surface-secondary rounded-md w-full !min-h-[28px] !px-2 !py-1 text-[11px] cursor-pointer disabled:opacity-50"
                                              >
                                                <ShieldCheck size={12} aria-hidden="true" /> Xem ảnh CCCD
                                              </button>
                                            )}
                                          </div>
                                        </div>
                                      ) : (r.info?.kycMethod === 'deposit_cccd_face' || (r.info?.depositAmount > 0 && (r.info?.cccdNumber || r.info?.cccd_number))) ? (
                                        <div className="space-y-0.5">
                                          <p className="font-semibold text-[11px] text-[#8A4B00] flex items-center gap-1 tabular-nums">
                                            <Wallet size={11} aria-hidden="true" /> Đã cọc {new Intl.NumberFormat('vi-VN').format(r.info?.depositAmount || 1000000)}đ
                                          </p>
                                          <span className="text-[10px] text-[#6B7280] block">Số CCCD:</span>
                                          <span className="text-xs font-semibold text-[#0D1117] tabular-nums block">{r.info?.cccdNumber || r.info?.cccd_number || 'Đã nhập'}</span>
                                        </div>
                                      ) : (
                                        <span className="text-[11px] text-[#6B7280]">Đơn cũ</span>
                                      )}
                                    </div>
                                  </div>
                                </td>

                                <td className="p-3.5">
                                  <div className="space-y-1.5">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const foundUser = usersDb.find(u => u.id === r.userId);
                                          if (foundUser) {
                                            setEditingUser(foundUser);
                                            setShowUserModal(true);
                                          } else {
                                            showToast("Không tìm thấy thông tin chi tiết khách hàng!");
                                          }
                                        }}
                                        className="text-[#0D1117] font-semibold hover:underline text-left cursor-pointer"
                                      >
                                        {r.user}
                                      </button>
                                      {r.info?.kycMethod === 'vip' && (
                                        <span className="bg-[#FEF6E6] text-[#8A4B00] border border-[#FDE68A] text-[10px] font-semibold px-1.5 py-0.5 rounded">VIP</span>
                                      )}
                                    </div>
                                    <div className="text-xs tabular-nums text-[#6B7280]">
                                      SĐT: <span className="text-[#0D1117] font-medium">{r.info?.phone}</span>
                                    </div>
                                    {r.info?.kycMethod === 'cccd' && r.info?.cccdNumber && (
                                      <div className="text-[11px] tabular-nums text-[#4B5563]">
                                        CCCD: {r.info?.cccdNumber}
                                      </div>
                                    )}
                                    <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#EFF6FF] border border-[#BFDBFE] text-[#0A58CA] text-[11px] tabular-nums font-medium">
                                      <Clock size={11} aria-hidden="true" /> {r.date}
                                    </div>
                                  </div>
                                </td>

                                <td className="p-3.5">
                                  <div className="space-y-1.5">
                                    <span className="inline-block font-semibold text-[#0D1117] bg-[#F6F7F9] px-2 py-0.5 rounded-md border border-[#E2E6ED] tabular-nums">
                                      {r.accCode}
                                    </span>
                                    <p className="text-xs text-[#4B5563] tabular-nums">{r.time}</p>
                                  </div>
                                </td>

                                <td className="p-3.5">
                                  {(r.info?.awesunId || r.info?.awesunPass) ? (
                                    <div className="bg-[#F6F7F9] border border-[#E2E6ED] p-2.5 rounded-lg flex items-center justify-between gap-2 max-w-[260px]">
                                      <div className="min-w-0 flex-1 space-y-1">
                                        <p className="text-[#6B7280] font-semibold text-[11px] flex items-center gap-1">
                                          <Gamepad2 size={12} aria-hidden="true" /> Đơn cũ (App từ xa)
                                        </p>
                                        <p className="text-xs tabular-nums text-[#4B5563] break-all">
                                          ID: <span className="bg-white text-[#0D1117] font-semibold px-1.5 py-0.5 rounded border border-[#E2E6ED]">{r.info?.awesunId}</span>
                                        </p>
                                        <p className="text-xs tabular-nums text-[#4B5563] break-all">
                                          MK: <span className="bg-white text-[#0D1117] font-semibold px-1.5 py-0.5 rounded border border-[#E2E6ED]">{r.info?.awesunPass}</span>
                                        </p>
                                      </div>
                                      <button
                                        type="button"
                                        aria-label="Copy ID và Mật khẩu"
                                        onClick={() => copyToClipboard(`${r.info?.awesunId || ''} ${r.info?.awesunPass || ''}`.trim())}
                                        className="p-2 bg-white border border-[#E2E6ED] rounded-lg text-[#4B5563] hover:text-[#0D1117] hover:bg-[#EEF1F5] transition-colors duration-150 shrink-0 cursor-pointer"
                                        title="Copy ID & Mật khẩu"
                                      >
                                        <Copy size={14} />
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="bg-[#F6F7F9] border border-[#E2E6ED] p-2.5 rounded-lg flex items-center justify-between gap-2 max-w-[260px]">
                                      <div className="min-w-0 flex-1 space-y-1">
                                        <p className="text-[#0A58CA] font-semibold text-[11px] flex items-center gap-1">
                                          <Phone size={12} aria-hidden="true" /> Liên hệ cấp TK/MK
                                        </p>
                                        <p className="text-xs tabular-nums text-[#4B5563] break-all">
                                          SĐT: <span className="bg-white text-[#0D1117] font-semibold px-1.5 py-0.5 rounded border border-[#E2E6ED]">{r.info?.phone || '—'}</span>
                                        </p>
                                        <p className="text-xs text-[#4B5563] break-all">
                                          Zalo/FB: <span className="bg-white text-[#0D1117] font-semibold px-1.5 py-0.5 rounded border border-[#E2E6ED]">{r.info?.contactChannel || '—'}</span>
                                        </p>
                                      </div>
                                      <button
                                        type="button"
                                        aria-label="Copy SĐT và Zalo/Facebook"
                                        onClick={() => copyToClipboard(`${r.info?.phone || ''} ${r.info?.contactChannel || ''}`.trim())}
                                        className="p-2 bg-white border border-[#E2E6ED] rounded-lg text-[#4B5563] hover:text-[#0D1117] hover:bg-[#EEF1F5] transition-colors duration-150 shrink-0 cursor-pointer"
                                        title="Copy SĐT & Zalo/Facebook"
                                      >
                                        <Copy size={14} />
                                      </button>
                                    </div>
                                  )}
                                </td>

                                <td className="p-3.5">
                                  <div className="flex flex-col gap-1.5 min-w-[160px]">
                                    {r.status === 'Chờ xử lý' && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setConfirmDialog({
                                            title: 'Xác nhận giao tài khoản', message: 'Bạn đã xem ảnh mặt + ảnh CCCD, duyệt tay và liên hệ Zalo/Facebook cấp TK/MK cho khách?', onConfirm: async () => {
                                              const parseTimeStr = (str) => {
                                                if (!str) return 0;
                                                const s = str.toLowerCase();
                                                const match = s.match(/(\d+)/);
                                                if (match) {
                                                  const val = parseInt(match[1]);
                                                  if (s.includes('phút') || s.includes('p')) return val * 60 * 1000;
                                                  if (s.includes('giờ') || s.includes('h')) return val * 60 * 60 * 1000;
                                                  if (s.includes('ngày') || s.includes('d')) return val * 24 * 60 * 60 * 1000;
                                                }
                                                return 0;
                                              };

                                              const timeStrLower = r.time.toLowerCase();
                                              const now = new Date();
                                              const bonusMs = r.info?.bonusTime ? parseTimeStr(r.info.bonusTime) : 0;
                                              let endTime;

                                              if (timeStrLower.includes('combo đêm')) {
                                                let end = new Date(now);
                                                end.setHours(8, 0, 0, 0);
                                                if (now.getHours() >= 8) end.setDate(end.getDate() + 1);
                                                endTime = end.getTime() + bonusMs;
                                              }
                                              else if (timeStrLower.includes('combo ngày')) {
                                                let end = new Date(now);
                                                end.setHours(23, 0, 0, 0);
                                                if (now.getHours() >= 23) end.setDate(end.getDate() + 1);
                                                endTime = end.getTime() + bonusMs;
                                              }
                                              else {
                                                let durationMs = parseTimeStr(r.time) + bonusMs;
                                                if (durationMs === 0) durationMs = 2 * 60 * 60 * 1000;
                                                endTime = Date.now() + durationMs;
                                              }

                                              const { data: accData, error: accErr } = await supabase.from('accounts')
                                                .update({
                                                  rentedUntil: endTime,
                                                  rentStartedAt: Date.now(),
                                                  currentRenterId: r.userId
                                                })
                                                .eq('code', r.accCode)
                                                .select();

                                              if (accErr || !accData || accData.length === 0) {
                                                alert("BẢNG ACCOUNTS TỪ CHỐI LƯU (0 dòng được sửa)!\n1. Hãy chắc chắn bạn đã chạy lệnh tắt RLS trong SQL.\n2. Mã acc này có thể bị sai lệch.");
                                                return;
                                              }

                                              const { data: reqData, error: reqErr } = await supabase.from('rent_requests')
                                                .update({ status: 'Đã giao acc' })
                                                .eq('id', r.id)
                                                .select();

                                              if (reqErr || !reqData || reqData.length === 0) {
                                                alert("BẢNG THUÊ NICK TỪ CHỐI LƯU (0 dòng được sửa)!\nHãy chạy lệnh tắt RLS cho bảng rent_requests.");
                                                return;
                                              }

                                              setRentRequests(rentRequests.map(req => req.id === r.id ? { ...req, status: 'Đã giao acc' } : req));
                                              setAccountsDb(accountsDb.map(a => a.code === r.accCode ? {
                                                ...a,
                                                rentedUntil: endTime,
                                                rentStartedAt: Date.now(),
                                                currentRenterId: r.userId
                                              } : a));
                                              showToast("Đã đánh dấu hoàn thành & Bắt đầu đếm ngược!");
                                            }
                                          });
                                        }}
                                        className="btn-royal-primary rounded-lg w-full !min-h-[32px] !px-2.5 !py-1 text-xs cursor-pointer"
                                      >
                                        Đã giao tài khoản
                                      </button>
                                    )}
                                    {r.status === 'Chờ xử lý' && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          let safeInfoPre = r.info;
                                          if (typeof safeInfoPre === 'string') {
                                            try { safeInfoPre = JSON.parse(safeInfoPre); } catch { safeInfoPre = {}; }
                                          }
                                          safeInfoPre = safeInfoPre || {};
                                          const preTotalRefund = (safeInfoPre.paidFromFund || 0) + (safeInfoPre.paidFromMain || 0) + (safeInfoPre.depositAmount || 0);
                                          setConfirmDialog({
                                            title: preTotalRefund === 0 ? 'Cảnh báo: Hoàn tiền = 0đ' : 'Từ chối & Hoàn tiền',
                                            message: preTotalRefund === 0
                                              ? 'CẢNH BÁO: Đơn này bị lỗi mất dữ liệu nguồn tiền (Hoàn = 0đ). Bạn có chắc vẫn muốn từ chối không?'
                                              : 'Hệ thống sẽ hoàn toàn bộ tiền thuê và tiền cọc về Ví chính của khách. Bạn chắc chắn chứ?',
                                            onConfirm: async () => {
                                              let safeInfo = r.info;
                                              if (typeof safeInfo === 'string') {
                                                try { safeInfo = JSON.parse(safeInfo); } catch { safeInfo = {}; }
                                              }
                                              safeInfo = safeInfo || {};

                                              const refundFromMain = (safeInfo.paidFromMain || 0) + (safeInfo.paidFromFund || 0) + (safeInfo.depositAmount || 0);

                                              const { data: targetUser } = await supabase.from('users').select('id, name, phone, email, balance, spins, role, is_trusted, is_cccd_verified, is_email_verified, avatar_url, last_active, is_locked, cccd_number, created_at').eq('id', r.userId).single();
                                              if (targetUser) {
                                                const newBalance = targetUser.balance + refundFromMain;

                                                const { error: userErr } = await supabase.from('users').update({
                                                  balance: newBalance
                                                }).eq('id', r.userId);

                                                if (userErr) return alert("Lỗi hoàn tiền: " + userErr.message);

                                                const refundTxs = [];
                                                if (refundFromMain > 0) {
                                                  refundTxs.push({
                                                    id: `TX${Date.now()}_M`, user: targetUser.name,
                                                    action: `Hoàn tiền thuê Mã ${r.accCode} (bị từ chối)`, amount: -refundFromMain,
                                                    date: new Date().toLocaleDateString('vi-VN') + ' ' + new Date().toLocaleTimeString('vi-VN'),
                                                    status: 'Thành công', type: 'refund',
                                                    accDetails: { balanceAfter: newBalance }
                                                  });
                                                }

                                                if (refundTxs.length > 0) await supabase.from('transactions').insert(refundTxs);

                                                setTransactionsDb(prev => [...refundTxs, ...prev]);
                                                const updatedTargetUser = { ...targetUser, balance: newBalance };
                                                setUsersDb(prev => prev.map(u => u.id === r.userId ? updatedTargetUser : u));
                                                if (currentUser?.id === r.userId) setCurrentUser(updatedTargetUser);
                                              }

                                              await supabase.from('rent_requests').update({ status: 'Từ chối' }).eq('id', r.id);
                                              setRentRequests(prev => prev.map(req => req.id === r.id ? { ...req, status: 'Từ chối' } : req));

                                              if (currentUser && r.userId) {
                                                const msg = {
                                                  id: `MSG${Date.now()}`, senderId: currentUser.id, receiverId: r.userId,
                                                  content: `Đơn thuê ${r.accCode} bị từ chối. Đã hoàn ${new Intl.NumberFormat('vi-VN').format(refundFromMain)}đ vào Ví chính.`,
                                                  timestamp: Date.now(), isRead: false
                                                };
                                                await supabase.from('messages').insert([msg]);
                                              }

                                              showToast("Đã từ chối & Hoàn tiền về Ví chính!");
                                            }
                                          });
                                        }}
                                        className="btn-crimson-danger rounded-lg w-full !min-h-[32px] !px-2.5 !py-1 text-xs cursor-pointer"
                                      >
                                        Từ chối đơn
                                      </button>
                                    )}
                                    <div className="flex gap-1.5">
                                      {r.status === 'Đã giao acc' && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setRentModalAction(isStillRented && accObj?.id ? 'add' : 'stop');
                                            setRentPenaltyInput('0');
                                            setEditRentModal({ req: r, acc: accObj, isStillRented });
                                          }}
                                          className={`flex-1 rounded-lg !min-h-[32px] !px-2.5 !py-1 text-xs cursor-pointer ${isStillRented ? 'btn-surface-secondary' : 'btn-royal-primary'}`}
                                        >
                                          <Edit size={12} aria-hidden="true" /> {isStillRented ? 'Sửa giờ / Chốt cọc' : 'Chốt & Hoàn/Phạt cọc'}
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        aria-label={`Xóa yêu cầu thuê ${r.accCode}`}
                                        onClick={() => setConfirmDialog({
                                          title: 'Xoá yêu cầu',
                                          message: 'Xoá yêu cầu thuê này khỏi hệ thống?',
                                          onConfirm: async () => {
                                            const { error } = await supabase.from('rent_requests').delete().eq('id', r.id);
                                            if (error) return showToast('Lỗi xóa yêu cầu: ' + error.message, 'error');
                                            setRentRequests(prev => {
                                              const next = prev.filter(x => x.id !== r.id);
                                              try { localStorage.setItem('shop_rent_db', JSON.stringify(next)); } catch { /* ignore */ }
                                              return next;
                                            });
                                            showToast('Đã xóa yêu cầu thuê nick!');
                                          }
                                        })}
                                        className="px-2.5 py-1.5 bg-[#FEF2F2] border border-[#FECACA] text-[#C81B3A] rounded-lg hover:bg-[#C81B3A] hover:text-white transition-colors duration-150 flex items-center justify-center cursor-pointer"
                                        title="Xóa yêu cầu"
                                      >
                                        <Trash2 size={13} />
                                      </button>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* TAB TRẢ GÓP */}
              {adminTab === 'installments' && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#E2E6ED] shadow-sm px-4 py-3 rounded-xl text-xs sm:text-sm">
                    <div className="flex items-center gap-2.5 text-[#4B5563]">
                      <Calendar size={16} className="shrink-0 text-[#0A58CA]" aria-hidden="true" />
                      <span>Quản lý đơn đăng ký mua trả góp tài khoản theo từng kỳ hạn.</span>
                    </div>
                    <div className="flex items-center gap-2 tabular-nums">
                      <span className="text-xs px-2.5 py-1 rounded-md bg-[#F6F7F9] border border-[#E2E6ED] text-[#0D1117] font-semibold">
                        Tổng: {installmentRequests.length} đơn
                      </span>
                      <span className="text-xs px-2.5 py-1 rounded-md bg-[#FEF6E6] border border-[#FDE68A] text-[#8A4B00] font-semibold">
                        Chờ xử lý: {pendingInstallmentsCount}
                      </span>
                    </div>
                  </div>

                  {installmentRequests.length === 0 ? (
                    <div className={`${panelCls} text-center text-[#6B7280] p-10 text-sm`}>
                      Chưa có đơn đăng ký mua trả góp nào.
                    </div>
                  ) : (
                    <div className={`${panelCls} overflow-auto max-h-[620px] custom-scrollbar`}>
                      {/* MOBILE CARDS (< md) */}
                      <div className="md:hidden divide-y divide-[#EEF1F5]">
                        {[...installmentRequests].sort((a, b) => getRecordTime(b) - getRecordTime(a)).map((r) => {
                          const info = getOrderInfo(r.info);
                          const accPrice = Number(info.accPrice || 0);
                          const downAmt = Number(info.downPaymentAmount || 0);
                          const remainingAmt = Number(info.remainingAmount || 0);
                          const months = Number(info.months || 1);
                          const rate = Number(info.monthlyInterestRate || 0);
                          const monthlyAmt = Number(info.monthlyPayment || 0);
                          const totalPayable = Number(info.totalPayable || 0);
                          const effectiveDownPct = info.downPaymentPercent !== undefined
                            ? Number(info.downPaymentPercent)
                            : (accPrice > 0 ? Math.round((downAmt / accPrice) * 1000) / 10 : Number(info.downPaymentValue || 0));
                          return (
                            <div key={r.id} className="bg-white p-3.5 space-y-2.5">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-[#0D1117] tabular-nums break-all">#{r.id}</p>
                                  <p className="text-[11px] tabular-nums text-[#6B7280] mt-0.5">{r.date}</p>
                                </div>
                                <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border shrink-0 ${getInstallmentStatusCls(r.status)}`}>
                                  {r.status}
                                </span>
                              </div>
                              <div className="text-xs space-y-1">
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const foundUser = usersDb.find((u) => u.id === r.userId);
                                      if (foundUser) { setEditingUser(foundUser); setShowUserModal(true); }
                                      else showToast('Không tìm thấy thông tin chi tiết khách hàng!');
                                    }}
                                    className="font-semibold text-[#0D1117] hover:underline cursor-pointer"
                                  >
                                    {r.user}
                                  </button>
                                  <span className="font-semibold text-[#0D1117] bg-[#F6F7F9] px-1.5 py-0.5 rounded border border-[#E2E6ED] tabular-nums">#{r.accCode}</span>
                                </div>
                                {info.phone && <p className="tabular-nums text-[#4B5563]">SĐT: <span className="font-medium text-[#0D1117]">{info.phone}</span></p>}
                                {info.contactChannel && <p className="text-[#4B5563] break-all">Liên hệ: <span className="text-[#0A58CA] font-medium">{info.contactChannel}</span></p>}
                                {info.accTitle && <p className="font-medium text-[#0D1117] line-clamp-2">{info.accTitle}</p>}
                                {info.note && <p className="text-[#6B7280]">Ghi chú: <span className="text-[#0D1117]">{info.note}</span></p>}
                              </div>
                              <div className="bg-[#F6F7F9] border border-[#E2E6ED] rounded-xl p-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs tabular-nums">
                                <div>
                                  <span className="text-[#6B7280] block text-[11px]">Trả trước</span>
                                  <span className="font-semibold text-[#0D8A5E]">{formatVnd(downAmt)}{effectiveDownPct > 0 ? ` (${effectiveDownPct}%)` : ''}</span>
                                </div>
                                <div>
                                  <span className="text-[#6B7280] block text-[11px]">Còn lại</span>
                                  <span className="font-semibold text-[#0D1117]">{formatVnd(remainingAmt)}</span>
                                </div>
                                <div>
                                  <span className="text-[#6B7280] block text-[11px]">Kỳ hạn &amp; Lãi</span>
                                  <span className="font-semibold text-[#0D1117]">{months}T · {rate}%/T</span>
                                </div>
                                <div>
                                  <span className="text-[#6B7280] block text-[11px]">Góp/tháng</span>
                                  <span className="font-bold text-[#0A58CA]">{formatVnd(monthlyAmt)}/T</span>
                                </div>
                                <div className="col-span-2 pt-1.5 border-t border-[#E2E6ED] flex items-center justify-between">
                                  <span className="text-[#4B5563] font-medium">Tổng dự kiến</span>
                                  <span className="font-bold text-[#0D1117]">{formatVnd(totalPayable)}</span>
                                </div>
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                <select
                                  aria-label={`Trạng thái đơn trả góp ${r.id}`}
                                  value={r.status}
                                  onChange={(e) => handleUpdateInstallmentStatus(r, e.target.value)}
                                  className="w-full min-h-[38px] px-2.5 input-light text-xs font-semibold cursor-pointer"
                                >
                                  <option value="Chờ xử lý">Chờ xử lý</option>
                                  <option value="Đã duyệt">Đã duyệt</option>
                                  <option value="Đang góp">Đang góp</option>
                                  <option value="Hoàn tất">Hoàn tất</option>
                                  <option value="Từ chối">Từ chối</option>
                                </select>
                                <button
                                  type="button"
                                  aria-label={`Xóa đơn trả góp ${r.id}`}
                                  onClick={() => handleDeleteInstallmentRequest(r)}
                                  className="min-h-[38px] px-3 bg-[#FEF2F2] border border-[#FECACA] text-[#C81B3A] rounded-lg hover:bg-[#C81B3A] hover:text-white flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer"
                                >
                                  <Trash2 size={14} aria-hidden="true" />
                                  <span>Xoá đơn</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div className="hidden md:block">
                      <table className="w-full text-left text-xs sm:text-sm min-w-[960px] border-collapse">
                        <thead className={tableHeaderCls}>
                          <tr>
                            <th className="p-3.5 font-semibold">Mã đơn &amp; Trạng thái</th>
                            <th className="p-3.5 font-semibold">Khách hàng &amp; Liên hệ</th>
                            <th className="p-3.5 font-semibold">Tài khoản</th>
                            <th className="p-3.5 font-semibold">Chi tiết trả góp</th>
                            <th className="p-3.5 font-semibold text-center">Hành động</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EEF1F5]">
                          {[...installmentRequests].sort((a, b) => getRecordTime(b) - getRecordTime(a)).map((r) => {
                            const info = getOrderInfo(r.info);
                            const accPrice = Number(info.accPrice || 0);
                            const downAmt = Number(info.downPaymentAmount || 0);
                            const remainingAmt = Number(info.remainingAmount || 0);
                            const months = Number(info.months || 1);
                            const rate = Number(info.monthlyInterestRate || 0);
                            const monthlyAmt = Number(info.monthlyPayment || 0);
                            const totalPayable = Number(info.totalPayable || 0);
                            const effectiveDownPct = info.downPaymentPercent !== undefined
                              ? Number(info.downPaymentPercent)
                              : (accPrice > 0
                                ? Math.round((downAmt / accPrice) * 1000) / 10
                                : Number(info.downPaymentValue || 0));

                            return (
                              <tr key={r.id} className="bg-white hover:bg-[#F6F7F9] transition-colors duration-150 align-top">
                                <td className="p-3.5 w-[180px]">
                                  <div className="space-y-1.5">
                                    <p className="text-xs font-semibold text-[#0D1117] tabular-nums break-all">
                                      #{r.id}
                                    </p>
                                    <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#EFF6FF] border border-[#BFDBFE] text-[#0A58CA] text-[11px] tabular-nums font-medium">
                                      <Clock size={11} aria-hidden="true" />
                                      <span>{r.date}</span>
                                    </div>
                                    <div>
                                      <span className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded-md border ${getInstallmentStatusCls(r.status)}`}>
                                        {r.status}
                                      </span>
                                    </div>
                                  </div>
                                </td>

                                <td className="p-3.5 min-w-[200px]">
                                  <div className="space-y-1.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const foundUser = usersDb.find((u) => u.id === r.userId);
                                        if (foundUser) {
                                          setEditingUser(foundUser);
                                          setShowUserModal(true);
                                        } else {
                                          showToast('Không tìm thấy thông tin chi tiết khách hàng!');
                                        }
                                      }}
                                      className="text-[#0D1117] font-semibold hover:underline text-left cursor-pointer"
                                    >
                                      {r.user}
                                    </button>
                                    {info.phone && (
                                      <div className="text-xs tabular-nums text-[#4B5563] flex items-center gap-1.5">
                                        <Phone size={11} className="text-[#6B7280] shrink-0" aria-hidden="true" />
                                        <span className="font-medium text-[#0D1117]">{info.phone}</span>
                                      </div>
                                    )}
                                    {info.contactChannel && (
                                      <p className="text-xs text-[#4B5563] break-all">
                                        Liên hệ: <span className="text-[#0A58CA] font-medium">{info.contactChannel}</span>
                                      </p>
                                    )}
                                    {info.note && (
                                      <p className="text-xs text-[#6B7280] bg-[#F6F7F9] border border-[#E2E6ED] rounded-lg px-2.5 py-1.5">
                                        Ghi chú: <span className="text-[#0D1117]">{info.note}</span>
                                      </p>
                                    )}
                                  </div>
                                </td>

                                <td className="p-3.5 min-w-[190px]">
                                  <div className="space-y-1.5">
                                    <span className="inline-block font-semibold text-[#0D1117] bg-[#F6F7F9] px-2 py-0.5 rounded-md border border-[#E2E6ED] tabular-nums">
                                      #{r.accCode}
                                    </span>
                                    {info.accTitle && (
                                      <p className="text-xs font-medium text-[#0D1117] line-clamp-2">
                                        {info.accTitle}
                                      </p>
                                    )}
                                    {accPrice > 0 && (
                                      <p className="text-xs text-[#4B5563] tabular-nums">
                                        Giá bán: <span className="font-semibold text-[#0D1117]">{formatVnd(accPrice)}</span>
                                      </p>
                                    )}
                                  </div>
                                </td>

                                <td className="p-3.5 min-w-[260px]">
                                  <div className="bg-[#F6F7F9] border border-[#E2E6ED] rounded-xl p-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs tabular-nums">
                                    <div>
                                      <span className="text-[#6B7280] block text-[11px]">Trả trước</span>
                                      <span className="font-semibold text-[#0D8A5E]">
                                        {formatVnd(downAmt)}
                                        {effectiveDownPct > 0 ? ` (${effectiveDownPct}%)` : ''}
                                      </span>
                                    </div>
                                    <div>
                                      <span className="text-[#6B7280] block text-[11px]">Còn lại</span>
                                      <span className="font-semibold text-[#0D1117]">{formatVnd(remainingAmt)}</span>
                                    </div>
                                    <div>
                                      <span className="text-[#6B7280] block text-[11px]">Kỳ hạn &amp; Lãi</span>
                                      <span className="font-semibold text-[#0D1117]">
                                        {months} tháng · {rate}%/tháng
                                      </span>
                                    </div>
                                    <div>
                                      <span className="text-[#6B7280] block text-[11px]">Góp/tháng</span>
                                      <span className="font-bold text-[#0A58CA]">{formatVnd(monthlyAmt)}/tháng</span>
                                    </div>
                                    <div className="col-span-2 pt-1.5 border-t border-[#E2E6ED] flex items-center justify-between gap-2">
                                      <span className="text-[#4B5563] font-medium">Tổng dự kiến</span>
                                      <span className="font-bold text-[#0D1117]">{formatVnd(totalPayable)}</span>
                                    </div>
                                  </div>
                                </td>

                                <td className="p-3.5 w-[180px]">
                                  <div className="flex flex-col gap-2">
                                    <select
                                      aria-label={`Trạng thái đơn trả góp ${r.id}`}
                                      value={r.status}
                                      onChange={(e) => handleUpdateInstallmentStatus(r, e.target.value)}
                                      className="w-full min-h-[40px] px-2.5 input-light text-xs font-semibold cursor-pointer"
                                    >
                                      <option value="Chờ xử lý">Chờ xử lý</option>
                                      <option value="Đã duyệt">Đã duyệt</option>
                                      <option value="Đang góp">Đang góp</option>
                                      <option value="Hoàn tất">Hoàn tất</option>
                                      <option value="Từ chối">Từ chối</option>
                                    </select>
                                    <button
                                      type="button"
                                      aria-label={`Xóa đơn trả góp ${r.id}`}
                                      onClick={() => handleDeleteInstallmentRequest(r)}
                                      className="min-h-[40px] px-3 bg-[#FEF2F2] border border-[#FECACA] text-[#C81B3A] rounded-lg hover:bg-[#C81B3A] hover:text-white transition-colors duration-150 flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer"
                                    >
                                      <Trash2 size={14} aria-hidden="true" />
                                      <span>Xoá đơn</span>
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* TAB NẠP GAME GIÁ RẺ (-5%) */}
              {adminTab === 'gametopup' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-[#4B5563]">Tổng đơn nạp Zingspeed Mobile (-5%):</span>
                      <span className="text-xs tabular-nums px-2.5 py-0.5 rounded-md bg-white border border-[#E2E6ED] text-[#0D1117] font-semibold">
                        {gameTopupRequests.length} đơn
                      </span>
                    </div>
                    {pendingGameTopupCount > 0 && (
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-[#FEF2F0] border border-[#FECACA] text-[#C83717] tabular-nums">
                        {pendingGameTopupCount} đơn cần xử lý
                      </span>
                    )}
                  </div>

                  {gameTopupRequests.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {[
                        { id: 'all', label: 'Tất cả', count: gameTopupRequests.length },
                        { id: 'Chờ xử lý', label: 'Chờ xử lý', count: gameTopupRequests.filter((r) => (r.status || 'Chờ xử lý') === 'Chờ xử lý').length },
                        { id: 'Đang nạp', label: 'Đang nạp', count: gameTopupRequests.filter((r) => r.status === 'Đang nạp').length },
                        { id: 'Hoàn thành', label: 'Hoàn thành', count: gameTopupRequests.filter((r) => r.status === 'Hoàn thành').length },
                        { id: 'Đã hủy', label: 'Đã hủy', count: gameTopupRequests.filter((r) => r.status === 'Đã hủy').length },
                      ].map((chip) => {
                        const isActive = adminTopupStatusFilter === chip.id;
                        return (
                          <button
                            key={chip.id}
                            type="button"
                            onClick={() => setAdminTopupStatusFilter(chip.id)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors duration-150 inline-flex items-center gap-1.5 cursor-pointer ${
                              isActive
                                ? 'bg-[#0A58CA] text-white border-[#0A58CA]'
                                : 'bg-white text-[#4B5563] border-[#E2E6ED] hover:bg-[#F6F7F9] hover:text-[#0D1117]'
                            }`}
                          >
                            <span>{chip.label}</span>
                            <span className={`tabular-nums text-[11px] px-1.5 py-0.5 rounded-md ${isActive ? 'bg-white/20 text-white' : 'bg-[#EEF1F5] text-[#4B5563]'}`}>
                              {chip.count}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {filteredGameTopupRequests.length === 0 ? (
                    <div className={`${panelCls} p-10 text-center`}>
                      <p className="text-sm font-semibold text-[#0D1117]">
                        {gameTopupRequests.length === 0
                          ? 'Chưa có đơn nạp Zingspeed Mobile nào.'
                          : `Không có đơn ở trạng thái "${adminTopupStatusFilter}".`}
                      </p>
                      <p className="text-xs text-[#6B7280] mt-1">Đơn khách đặt tại trang /nap-game sẽ hiển thị ngay tại đây.</p>
                    </div>
                  ) : (
                    <div className={panelCls}>
                      <div className="bg-[#F6F7F9] px-4 py-3 font-semibold text-[#0D1117] border-b border-[#E2E6ED] text-sm flex items-center gap-2">
                        <Zap size={15} className="text-[#C83717]" aria-hidden="true" /> Đơn khách đặt nạp Zingspeed Mobile (-5%)
                      </div>
                      <div className="divide-y divide-[#EEF1F5]">
                        {filteredGameTopupRequests.map((req) => {
                          const reqInfo = parseBoostRequestInfo(req.info);
                          const statusLabel = req.status || 'Chờ xử lý';
                          const statusCls = statusLabel === 'Hoàn thành'
                            ? 'bg-[#EAF8F2] text-[#0D8A5E] border-[#A7F3D0]'
                            : statusLabel === 'Đang nạp'
                              ? 'bg-[#EFF6FF] text-[#0A58CA] border-[#BFDBFE]'
                              : statusLabel === 'Đã hủy'
                                ? 'bg-[#FEF2F2] text-[#C81B3A] border-[#FECACA]'
                                : 'bg-[#FEF6E6] text-[#8A4B00] border-[#FDE68A]';
                          const isPointMode = reqInfo.topupMode === 'point';
                          const isQrPayment = reqInfo.paymentMethod === 'qr';
                          const orderItems = getGameTopupOrderItems(reqInfo);
                          const isMultiPackage = orderItems.length > 1;
                          const totalOrderQty = orderItems.reduce((sum, it) => sum + (Number(it.quantity) || 0), 0);
                          const matchedUser = usersDb.find(u => (reqInfo.userId && u.id === reqInfo.userId) || u.name === req.user);
                          const isGuestQrOrder = Boolean(reqInfo.isGuest || (isQrPayment && !reqInfo.userId && !matchedUser));
                          const orderKindLabel = isPointMode
                            ? `Nạp Point · ${new Intl.NumberFormat('vi-VN').format(reqInfo.points || 0)} Point`
                            : isMultiPackage
                              ? `Nhiều gói · ${totalOrderQty} gói${reqInfo.points > 0 ? ` (${new Intl.NumberFormat('vi-VN').format(reqInfo.points)} Point)` : ''}`
                              : `Mua gói · ${reqInfo.packageName || 'Gói nạp'}${reqInfo.quantity > 1 ? ` x${reqInfo.quantity}` : ''}${reqInfo.points > 0 ? ` (${new Intl.NumberFormat('vi-VN').format(reqInfo.points)} Point)` : ''}`;
                          return (
                            <div key={req.id} className="p-4 bg-white hover:bg-[#F6F7F9] transition-colors duration-150 text-sm flex flex-col md:flex-row gap-4 justify-between items-start md:items-center">
                              <div className="flex-1 min-w-0 space-y-2 w-full">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="font-medium text-[#0D1117]">
                                    <button
                                      type="button"
                                      className="text-[#0A58CA] cursor-pointer hover:underline font-semibold"
                                      onClick={() => {
                                        if (matchedUser) {
                                          setEditingUser(matchedUser);
                                          setShowUserModal(true);
                                        } else {
                                          showToast(isGuestQrOrder ? 'Đơn khách vãng lai thanh toán mã QR (chưa đăng ký tài khoản shop).' : 'Không tìm thấy thông tin chi tiết khách hàng!', 'error');
                                        }
                                      }}
                                    >
                                      {req.user}
                                    </button>{' '}
                                    · {req.boostingTitle}{' '}
                                    <span className="text-xs tabular-nums text-[#6B7280] font-normal">({req.date})</span>
                                  </p>
                                  <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${statusCls}`}>
                                    {statusLabel}
                                  </span>
                                  <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                                    isGuestQrOrder
                                      ? 'bg-[#FEF6E6] text-[#8A4B00] border-[#FDE68A]'
                                      : isQrPayment
                                        ? 'bg-[#EFF6FF] text-[#0A58CA] border-[#BFDBFE]'
                                        : 'bg-[#EAF8F2] text-[#065F46] border-[#A7F3D0]'
                                  }`}>
                                    {isGuestQrOrder ? 'Khách vãng lai · QR' : isQrPayment ? 'Mã QR' : 'Ví Shop'}
                                  </span>
                                  {(reqInfo.packageName || reqInfo.points > 0) && (
                                    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border tabular-nums ${
                                      isPointMode
                                        ? 'bg-[#FEF2F0] text-[#A62C12] border-[#FECACA]'
                                        : 'bg-[#EFF6FF] text-[#0A58CA] border-[#BFDBFE]'
                                    }`}>
                                      {orderKindLabel}
                                    </span>
                                  )}
                                </div>

                                <div className="bg-[#F6F7F9] border border-[#E2E6ED] p-3 rounded-lg space-y-1.5 text-xs">
                                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#4B5563]">
                                    <span>Game: <strong className="text-[#0D1117]">{reqInfo.gameName || '—'}</strong></span>
                                    {(reqInfo.packageName || reqInfo.points > 0) && (
                                      <span className="tabular-nums">
                                        Loại đơn:{' '}
                                        <strong className={isPointMode ? 'text-[#A62C12]' : 'text-[#0A58CA]'}>
                                          {isPointMode
                                            ? `Nạp ${new Intl.NumberFormat('vi-VN').format(reqInfo.points || 0)} Point`
                                            : isMultiPackage
                                              ? `${orderItems.length} loại gói · ${totalOrderQty} gói${reqInfo.points > 0 ? ` (${new Intl.NumberFormat('vi-VN').format(reqInfo.points)} Point)` : ''}`
                                              : `${reqInfo.packageName || 'Gói nạp'}${reqInfo.quantity > 1 ? ` x${reqInfo.quantity}` : ''}${reqInfo.points > 0 ? ` (${new Intl.NumberFormat('vi-VN').format(reqInfo.points)} Point)` : ''}`}
                                        </strong>
                                      </span>
                                    )}
                                    <span className="tabular-nums">
                                      Mệnh giá gốc: <strong className="text-[#0D1117]">{new Intl.NumberFormat('vi-VN').format(reqInfo.totalFaceValue || 0)}đ</strong>
                                    </span>
                                    <span className="tabular-nums">
                                      Chiết khấu: <strong className="text-[#0D8A5E]">-{reqInfo.discountPercent || 5}% ({new Intl.NumberFormat('vi-VN').format(reqInfo.discountAmount || 0)}đ)</strong>
                                    </span>
                                    <span className="tabular-nums">
                                      Khách đã trả: <strong className="text-[#C83717]">{new Intl.NumberFormat('vi-VN').format(reqInfo.amount || 0)}đ</strong>
                                    </span>
                                  </div>

                                  {!isPointMode && orderItems.length > 0 && (
                                    <div className="bg-white border border-[#E2E6ED] rounded-md px-2.5 py-2 space-y-1">
                                      <span className="text-[11px] font-semibold text-[#4B5563] block">
                                        Chi tiết gói cần nạp:
                                      </span>
                                      <div className="divide-y divide-[#EEF1F5]">
                                        {orderItems.map((it) => (
                                          <div
                                            key={it.packageId || it.name}
                                            className="py-1 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums"
                                          >
                                            <span className="text-[#0D1117] font-medium">
                                              {it.name} <strong className="text-[#C83717]">× {it.quantity}</strong>
                                              {it.totalPoints > 0 && (
                                                <span className="text-[#6B7280] font-normal">
                                                  {' '}({new Intl.NumberFormat('vi-VN').format(it.totalPoints)} Point)
                                                </span>
                                              )}
                                            </span>
                                            <span className="font-semibold text-[#0D1117]">
                                              {new Intl.NumberFormat('vi-VN').format(it.payableAmount || 0)}đ
                                            </span>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}

                                  <div className="flex flex-wrap items-center gap-2 text-[#4B5563] pt-1 border-t border-[#E2E6ED]">
                                    <span>Nền tảng: <strong className="text-[#0D1117]">{reqInfo.loginMethod || '—'}</strong></span>
                                    <span className="inline-flex items-center gap-1 min-w-0 max-w-full">
                                      TK: <strong className="text-[#0D1117] font-mono break-all">{reqInfo.username || '—'}</strong>
                                      {reqInfo.username && (
                                        <button
                                          type="button"
                                          onClick={() => copyTopupField(reqInfo.username, 'tài khoản')}
                                          className="p-1 rounded hover:bg-[#E2E6ED] text-[#4B5563] hover:text-[#0D1117]"
                                          aria-label="Sao chép tài khoản"
                                        >
                                          <Copy size={12} aria-hidden="true" />
                                        </button>
                                      )}
                                    </span>
                                    <span className="inline-flex items-center gap-1 min-w-0 max-w-full">
                                      MK: <strong className="text-[#0D1117] font-mono break-all">{reqInfo.password || '—'}</strong>
                                      {reqInfo.password && (
                                        <button
                                          type="button"
                                          onClick={() => copyTopupField(reqInfo.password, 'mật khẩu')}
                                          className="p-1 rounded hover:bg-[#E2E6ED] text-[#4B5563] hover:text-[#0D1117]"
                                          aria-label="Sao chép mật khẩu"
                                        >
                                          <Copy size={12} aria-hidden="true" />
                                        </button>
                                      )}
                                    </span>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2 pt-1">
                                    <span className="text-[#4B5563] font-medium">ID nhân vật (Full):</span>
                                    <code className="font-mono font-bold text-[#C83717] bg-[#FEF2F0] border border-[#FECACA] px-2 py-0.5 rounded break-all">
                                      {reqInfo.characterId || '—'}
                                    </code>
                                    {reqInfo.characterId && (
                                      <button
                                        type="button"
                                        onClick={() => copyTopupField(reqInfo.characterId, 'ID nhân vật')}
                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[#E2E6ED] bg-white hover:bg-[#EEF1F5] text-[#0D1117] font-semibold"
                                      >
                                        <Copy size={11} aria-hidden="true" /> Copy ID
                                      </button>
                                    )}
                                  </div>

                                  {reqInfo.note && (
                                    <p className="text-xs text-[#8A4B00] font-medium pt-0.5">
                                      Ghi chú: {reqInfo.note}
                                    </p>
                                  )}
                                </div>
                              </div>

                              <div className="grid grid-cols-2 md:flex md:flex-col gap-2 shrink-0 w-full md:w-auto">
                                <select
                                  aria-label={`Trạng thái đơn ${req.boostingTitle}`}
                                  value={statusLabel}
                                  onChange={async (e) => {
                                    const newStatus = e.target.value;
                                    const { error: boostErr } = await supabase.from('boosting_requests').update({ status: newStatus }).eq('id', req.id);
                                    if (boostErr) {
                                      showToast('Lỗi cập nhật trạng thái đơn: ' + boostErr.message, 'error');
                                      return;
                                    }

                                    const matchedTx = findMatchingTopupPaymentTx(transactionsDb, req);
                                    if (matchedTx?.id) {
                                      await supabase.from('transactions').update({ status: newStatus }).eq('id', matchedTx.id);
                                    } else {
                                      await supabase.from('transactions').update({ status: newStatus }).eq('reqId', req.id);
                                    }

                                    const targetUser = usersDb.find(u => (reqInfo.userId && u.id === reqInfo.userId) || u.name === req.user);
                                    if (targetUser && currentUser) {
                                      let msgContent = `[HỆ THỐNG] Đơn "${req.boostingTitle}" của bạn đã chuyển sang trạng thái: ${newStatus.toUpperCase()}.`;
                                      if (newStatus === 'Hoàn thành') {
                                        msgContent = `Chúc mừng! Đơn "${req.boostingTitle}" (ID: ${reqInfo.characterId || '—'}) đã HOÀN THÀNH. Vui lòng vào game kiểm tra lại nhé!`;
                                      } else if (newStatus === 'Đang nạp') {
                                        msgContent = `Đơn "${req.boostingTitle}" (ID: ${reqInfo.characterId || '—'}) đang được shop xử lý nạp. Vui lòng chờ thông báo hoàn thành nhé!`;
                                      }
                                      await supabase.from('messages').insert([{
                                        id: `MSG${Date.now()}`,
                                        senderId: currentUser.id,
                                        receiverId: targetUser.id,
                                        content: msgContent,
                                        timestamp: Date.now(),
                                        isRead: false,
                                      }]);
                                    }

                                    setBoostingRequests(prev => {
                                      const next = prev.map(r => r.id === req.id ? { ...r, status: newStatus } : r);
                                      try { localStorage.setItem('shop_boost_db', JSON.stringify(next)); } catch { /* ignore */ }
                                      return next;
                                    });
                                    setTransactionsDb(prev => {
                                      const next = prev.map(tx =>
                                        ((matchedTx?.id && tx.id === matchedTx.id) || tx.reqId === req.id)
                                          ? { ...tx, status: newStatus }
                                          : tx
                                      );
                                      try { localStorage.setItem('shop_tx_db', JSON.stringify(next)); } catch { /* ignore */ }
                                      return next;
                                    });
                                    showToast(
                                      targetUser
                                        ? `Đã chuyển trạng thái & gửi tin nhắn cho ${targetUser.name}!`
                                        : `Đã chuyển trạng thái đơn sang "${newStatus}"!`
                                    );
                                  }}
                                  className="col-span-2 md:col-span-1 h-9 px-2.5 input-light text-xs font-medium cursor-pointer"
                                >
                                  <option value="Chờ xử lý">Chờ xử lý</option>
                                  <option value="Đang nạp">Đang nạp</option>
                                  <option value="Hoàn thành">Hoàn thành</option>
                                </select>

                                {statusLabel !== 'Đã hủy' && statusLabel !== 'Hoàn thành' && (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDialog({
                                      title: isGuestQrOrder ? 'Hủy đơn (Khách QR)' : 'Hủy đơn & Hoàn tiền',
                                      message: isGuestQrOrder
                                        ? `Hủy đơn khách vãng lai "${req.boostingTitle}" (${new Intl.NumberFormat('vi-VN').format(reqInfo.amount || 0)}đ)? Khách không có ví shop nên hệ thống chỉ chuyển trạng thái sang Đã hủy (nếu cần hoàn tiền, vui lòng chuyển khoản thủ công ngoài).`
                                        : `Hủy đơn "${req.boostingTitle}" và hoàn ${new Intl.NumberFormat('vi-VN').format(reqInfo.amount || 0)}đ vào ví ${matchedUser?.name || req.user}?`,
                                      onConfirm: async () => {
                                        const refundAmount = Number(reqInfo.amount) || 0;

                                        // Chặn hoàn tiền 2 lần bằng trạng thái thực từ DB
                                        const { data: liveReq, error: liveReqErr } = await supabase
                                          .from('boosting_requests')
                                          .select('status')
                                          .eq('id', req.id)
                                          .maybeSingle();
                                        if (liveReqErr) {
                                          showToast('Lỗi kiểm tra trạng thái đơn: ' + liveReqErr.message, 'error');
                                          return;
                                        }
                                        if (liveReq?.status === 'Đã hủy') {
                                          showToast('Đơn này đã được hủy trước đó!', 'error');
                                          return;
                                        }

                                        let liveUser = null;
                                        const userSelectCols = 'id, name, phone, email, balance, spins, rentFund, role, is_trusted, is_cccd_verified, is_email_verified, avatar_url, last_active, is_locked, cccd_number, created_at';
                                        if (reqInfo.userId) {
                                          const { data: uById } = await supabase.from('users').select(userSelectCols).eq('id', reqInfo.userId).maybeSingle();
                                          liveUser = uById || null;
                                        }
                                        if (!liveUser && !reqInfo.isGuest) {
                                          const { data: uByName } = await supabase.from('users').select(userSelectCols).eq('name', req.user).maybeSingle();
                                          liveUser = uByName || null;
                                        }

                                        const { error: cancelErr } = await supabase
                                          .from('boosting_requests')
                                          .update({ status: 'Đã hủy' })
                                          .eq('id', req.id);
                                        if (cancelErr) {
                                          showToast('Lỗi cập nhật hủy đơn: ' + cancelErr.message, 'error');
                                          return;
                                        }

                                        const matchedTx = findMatchingTopupPaymentTx(transactionsDb, req);
                                        if (matchedTx?.id) {
                                          await supabase.from('transactions').update({ status: 'Đã hủy' }).eq('id', matchedTx.id);
                                        } else {
                                          await supabase.from('transactions').update({ status: 'Đã hủy' }).eq('reqId', req.id);
                                        }

                                        if (liveUser) {
                                          const newBalance = (Number(liveUser.balance) || 0) + refundAmount;
                                          if (refundAmount > 0) {
                                            const { error: refundErr } = await supabase
                                              .from('users')
                                              .update({ balance: newBalance })
                                              .eq('id', liveUser.id);
                                            if (refundErr) {
                                              showToast('Lỗi hoàn tiền: ' + refundErr.message, 'error');
                                              return;
                                            }
                                          }

                                          const now = new Date();
                                          const nowStr = now.toLocaleDateString('vi-VN') + ' ' + now.toLocaleTimeString('vi-VN');
                                          const nowIso = now.toISOString();
                                          const refundTx = {
                                            id: `RF${Date.now()}`,
                                            user: liveUser.name,
                                            action: `Hoàn tiền hủy đơn: ${req.boostingTitle}`,
                                            amount: -Math.abs(refundAmount),
                                            date: nowStr,
                                            status: 'Thành công',
                                            type: 'game_topup_refund',
                                            reqId: req.id,
                                            accDetails: {
                                              reqId: req.id,
                                              userId: liveUser.id,
                                              balanceAfter: newBalance,
                                              fundAfter: liveUser.rentFund || 0,
                                              refundAmount,
                                              paymentMethod: reqInfo.paymentMethod || 'wallet',
                                              isRefund: true,
                                            },
                                            created_at: nowIso,
                                          };

                                          let { error: txErr } = await supabase.from('transactions').insert([refundTx]);
                                          if (txErr && String(txErr.message || '').includes('reqId')) {
                                            const { reqId: _omitReqId, ...refundTxNoCol } = refundTx;
                                            const retryRes = await supabase.from('transactions').insert([refundTxNoCol]);
                                            txErr = retryRes.error;
                                          }
                                          if (txErr) {
                                            showToast('Đã hoàn ví nhưng lỗi ghi lịch sử: ' + txErr.message, 'error');
                                          }

                                          if (currentUser) {
                                            await supabase.from('messages').insert([{
                                              id: `MSG${Date.now()}`,
                                              senderId: currentUser.id,
                                              receiverId: liveUser.id,
                                              content: `Đơn "${req.boostingTitle}" đã bị HỦY. Bạn đã được hoàn ${new Intl.NumberFormat('vi-VN').format(refundAmount)}đ vào số dư ví.`,
                                              timestamp: Date.now(),
                                              isRead: false,
                                            }]);
                                          }

                                          const updatedUserObj = { ...liveUser, balance: newBalance };
                                          setUsersDb(prev => prev.map(u => u.id === liveUser.id ? { ...u, balance: newBalance } : u));
                                          if (currentUser?.id === liveUser.id) {
                                            setCurrentUser(updatedUserObj);
                                            try { localStorage.setItem('shop_cached_user', JSON.stringify(updatedUserObj)); } catch { /* ignore */ }
                                          }
                                          setTransactionsDb(prev => {
                                            const updatedExisting = prev.map(tx =>
                                              ((matchedTx?.id && tx.id === matchedTx.id) || tx.reqId === req.id)
                                                ? { ...tx, status: 'Đã hủy' }
                                                : tx
                                            );
                                            const next = txErr ? updatedExisting : [refundTx, ...updatedExisting];
                                            try { localStorage.setItem('shop_tx_db', JSON.stringify(next)); } catch { /* ignore */ }
                                            return next;
                                          });
                                          setBoostingRequests(prev => {
                                            const next = prev.map(r => r.id === req.id ? { ...r, status: 'Đã hủy' } : r);
                                            try { localStorage.setItem('shop_boost_db', JSON.stringify(next)); } catch { /* ignore */ }
                                            return next;
                                          });
                                          showToast(`Đã hủy đơn & hoàn ${new Intl.NumberFormat('vi-VN').format(refundAmount)}đ cho ${liveUser.name}!`);
                                        } else {
                                          setBoostingRequests(prev => {
                                            const next = prev.map(r => r.id === req.id ? { ...r, status: 'Đã hủy' } : r);
                                            try { localStorage.setItem('shop_boost_db', JSON.stringify(next)); } catch { /* ignore */ }
                                            return next;
                                          });
                                          setTransactionsDb(prev => {
                                            const next = prev.map(tx =>
                                              ((matchedTx?.id && tx.id === matchedTx.id) || tx.reqId === req.id)
                                                ? { ...tx, status: 'Đã hủy' }
                                                : tx
                                            );
                                            try { localStorage.setItem('shop_tx_db', JSON.stringify(next)); } catch { /* ignore */ }
                                            return next;
                                          });
                                          showToast('Đã hủy đơn khách vãng lai (QR). Vui lòng hoàn tiền thủ công nếu cần.');
                                        }
                                      },
                                    })}
                                    className="px-2.5 py-1.5 bg-[#FEF6E6] border border-[#FDE68A] text-[#8A4B00] rounded-lg hover:bg-[#D9820B] hover:text-white flex items-center justify-center text-xs transition-colors duration-150 font-semibold gap-1 whitespace-nowrap cursor-pointer"
                                  >
                                    <RotateCcw size={12} aria-hidden="true" />{' '}
                                    <span className="hidden md:inline">{isGuestQrOrder ? 'Hủy đơn (QR)' : 'Hủy & hoàn tiền'}</span>
                                    <span className="md:hidden">Hủy đơn</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  aria-label={`Xóa đơn nạp game ${req.boostingTitle}`}
                                  onClick={() => setConfirmDialog({
                                    title: 'Xóa đơn',
                                    message: 'Bạn có chắc chắn muốn xóa đơn nạp Zingspeed Mobile này không?',
                                    onConfirm: async () => {
                                      await supabase.from('boosting_requests').delete().eq('id', req.id);
                                      setBoostingRequests(prev => {
                                        const next = prev.filter(x => x.id !== req.id);
                                        try { localStorage.setItem('shop_boost_db', JSON.stringify(next)); } catch { /* ignore */ }
                                        return next;
                                      });
                                      showToast('Đã xóa đơn nạp Zingspeed Mobile khỏi Database!');
                                    },
                                  })}
                                  className="px-2.5 py-1.5 bg-[#FEF2F2] border border-[#FECACA] text-[#C81B3A] rounded-lg hover:bg-[#C81B3A] hover:text-white flex items-center justify-center text-xs transition-colors duration-150 font-semibold whitespace-nowrap cursor-pointer"
                                >
                                  <Trash2 size={13} className="md:mr-0 mr-1 shrink-0" /> <span className="md:hidden">Xóa đơn</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB CÀY THUÊ */}
              {adminTab === 'boosting' && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-[#4B5563]">Dịch vụ đang quản lý:</span>
                      <span className="text-xs tabular-nums px-2.5 py-0.5 rounded-md bg-white border border-[#E2E6ED] text-[#0D1117] font-semibold">
                        {boostingDb.length} gói
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => { setEditingBoosting(null); setAdminBoostingImage([]); setAdminBoostType('rank'); setAdminRankOptions([{ rank: '', price: '', comboPrice: '', inputType: 'diem', maxPoints: '', basePoints: '', tierCount: 1 }]); setAdminGame(''); setAdminGameAvatar(null); setCrossfireText(''); setAdminConfigType('points_cumulative'); setIsEventMultiPackage(false); setAdminBoostingPriceUnit(''); setAdminCupPrices({ easy: '2000', normal: '4000', hard: '6000' }); setShowBoostingModal(true); }}
                      className="btn-royal-primary rounded-lg !min-h-[36px] text-xs sm:text-sm cursor-pointer"
                    >
                      <PlusCircle size={15} aria-hidden="true" /> Thêm dịch vụ Cày Thuê
                    </button>
                  </div>

                  {/* --- LỊCH SỬ ĐƠN CÀY THUÊ DÀNH CHO ADMIN --- */}
                  {regularBoostingRequests.length > 0 && (
                    <div className={panelCls}>
                      <div className="bg-[#F6F7F9] px-4 py-3 font-semibold text-[#0D1117] border-b border-[#E2E6ED] text-sm flex items-center gap-2">
                        <History size={15} className="text-[#0A58CA]" aria-hidden="true" /> Đơn khách đặt cày thuê
                      </div>
                      <div className="divide-y divide-[#EEF1F5]">
                        {regularBoostingRequests.map(req => {
                          const reqInfo = parseBoostRequestInfo(req.info);
                          const urgencyMeta = resolveBoostUrgency(reqInfo);
                          return (
                          <div key={req.id} className="p-4 bg-white hover:bg-[#F6F7F9] transition-colors duration-150 text-sm flex flex-col md:flex-row gap-4 justify-between items-start md:items-center">
                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2 mb-2">
                                <p className="font-medium text-[#0D1117]">
                                  <button
                                    type="button"
                                    className="text-[#0A58CA] cursor-pointer hover:underline font-semibold"
                                    onClick={() => {
                                      const foundUser = usersDb.find(u => u.name === req.user);
                                      if (foundUser) {
                                        setEditingUser(foundUser);
                                        setShowUserModal(true);
                                      } else {
                                        showToast("Không tìm thấy thông tin chi tiết khách hàng!", "error");
                                      }
                                    }}
                                  >
                                    {req.user}
                                  </button>{' '}
                                  đặt gói: {req.boostingTitle}{' '}
                                  <span className="text-xs tabular-nums text-[#6B7280] font-normal">({req.date})</span>
                                </p>
                                <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                                  req.status === 'Hoàn thành'
                                    ? 'bg-[#EAF8F2] text-[#0D8A5E] border-[#A7F3D0]'
                                    : req.status === 'Đang cày'
                                    ? 'bg-[#EFF6FF] text-[#0A58CA] border-[#BFDBFE]'
                                    : req.status === 'Đã hủy'
                                    ? 'bg-[#FEF2F2] text-[#C81B3A] border-[#FECACA]'
                                    : 'bg-[#FEF6E6] text-[#8A4B00] border-[#FDE68A]'
                                }`}>
                                  {req.status || 'Chờ xử lý'}
                                </span>
                                {urgencyMeta && (
                                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                                    urgencyMeta.id === 'urgent'
                                      ? 'bg-[#FEF2F0] text-[#A62C12] border-[#FECACA]'
                                      : 'bg-[#EFF6FF] text-[#0A58CA] border-[#BFDBFE]'
                                  }`}>
                                    {urgencyMeta.id === 'urgent'
                                      ? <Zap size={11} aria-hidden="true" />
                                      : <Radio size={11} aria-hidden="true" />}
                                    <span>{urgencyMeta.fullLabel}</span>
                                  </span>
                                )}
                              </div>
                              <div className="bg-[#F6F7F9] border border-[#E2E6ED] p-3 rounded-lg">
                                <p className="text-xs text-[#4B5563]">
                                  {reqInfo.loginMethod === 'Không Cần' ? (
                                    <>Mã sự kiện / Link: <span className="text-[#0D1117] font-medium break-all">{reqInfo.username}</span></>
                                  ) : (
                                    <>Nền tảng: <span className="text-[#0D1117] font-semibold">{reqInfo.loginMethod}</span> | TK: <span className="text-[#0D1117] font-medium break-all">{reqInfo.username}</span> | MK: <span className="text-[#0D1117] font-medium break-all">{reqInfo.password}</span></>
                                  )}
                                </p>
                                <p className="text-xs mt-1 text-[#4B5563]">
                                  Tiến độ cày:{' '}
                                  {urgencyMeta ? (
                                    <span className={`font-semibold ${urgencyMeta.id === 'urgent' ? 'text-[#C83717]' : 'text-[#0A58CA]'}`}>
                                      {urgencyMeta.fullLabel}
                                    </span>
                                  ) : (
                                    <span className="text-[#6B7280] font-medium">Chưa ghi nhận (đơn cũ)</span>
                                  )}
                                </p>
                                {reqInfo.cupMaps && (
                                  <p className="text-xs text-[#0A58CA] font-medium mt-1 tabular-nums">
                                    Chi tiết map: {reqInfo.cupMaps.easy || 0} Dễ · {reqInfo.cupMaps.normal || 0} Thường · {reqInfo.cupMaps.hard || 0} Khó ({reqInfo.totalMaps || 0} map · {new Intl.NumberFormat('vi-VN').format(reqInfo.amount || 0)}đ)
                                  </p>
                                )}
                                {(() => {
                                  const surchargeMeta = resolveBoostSurcharge(reqInfo);
                                  if (!surchargeMeta) return null;
                                  return (
                                    <p className="text-xs text-[#4B5563] mt-1">
                                      Phụ thu:{' '}
                                      <span className={`font-semibold tabular-nums ${surchargeMeta.percent > 0 ? 'text-[#C83717]' : 'text-[#065F46]'}`}>
                                        {surchargeMeta.percent > 0 ? `+${surchargeMeta.percent}%` : '0%'}
                                        {surchargeMeta.amount > 0 ? ` (+${new Intl.NumberFormat('vi-VN').format(surchargeMeta.amount)}đ)` : ''}
                                      </span>
                                      {surchargeMeta.summary && <span className="text-[#6B7280]"> · {surchargeMeta.summary}</span>}
                                    </p>
                                  );
                                })()}
                                {reqInfo.note && <p className="text-xs text-[#8A4B00] font-medium mt-1">Ghi chú: {reqInfo.note}</p>}
                              </div>
                            </div>
                            <div className="grid grid-cols-2 md:flex md:flex-col gap-2 shrink-0 w-full md:w-auto">
                              <select
                                aria-label={`Trạng thái đơn ${req.boostingTitle}`}
                                value={req.status || 'Chờ xử lý'}
                                onChange={async (e) => {
                                  const newStatus = e.target.value;

                                  await supabase.from('boosting_requests').update({ status: newStatus }).eq('id', req.id);
                                  await supabase.from('transactions').update({ status: newStatus }).eq('reqId', req.id);

                                  const targetUser = usersDb.find(u => u.name === req.user);
                                  if (targetUser && currentUser) {
                                    let msgContent = `[HỆ THỐNG] Đơn cày thuê "${req.boostingTitle}" của bạn đã chuyển sang trạng thái: ${newStatus.toUpperCase()}`;
                                    if (newStatus === 'Hoàn thành') {
                                      msgContent = `Chúc mừng! Đơn cày thuê "${req.boostingTitle}" của bạn đã HOÀN THÀNH. Vui lòng vào game kiểm tra lại nhé! Cảm ơn bạn đã tin tưởng Shop.`;
                                    } else if (newStatus === 'Đang cày') {
                                      msgContent = `Đơn cày thuê "${req.boostingTitle}" của bạn ĐANG ĐƯỢC XỬ LÝ. Vui lòng KHÔNG đăng nhập vào game trong lúc này để tránh làm văng nick người cày nhé!`;
                                    }

                                    const newMsg = {
                                      id: `MSG${Date.now()}`,
                                      senderId: currentUser.id,
                                      receiverId: targetUser.id,
                                      content: msgContent,
                                      timestamp: Date.now(),
                                      isRead: false
                                    };
                                    await supabase.from('messages').insert([newMsg]);
                                  }

                                  setBoostingRequests(boostingRequests.map(r => r.id === req.id ? { ...r, status: newStatus } : r));
                                  setTransactionsDb(transactionsDb.map(tx => tx.reqId === req.id ? { ...tx, status: newStatus } : tx));
                                  showToast(`Đã chuyển trạng thái & Gửi tin nhắn tự động cho ${req.user}!`);
                                }}
                                className="col-span-2 md:col-span-1 h-9 px-2.5 input-light text-xs font-medium cursor-pointer"
                              >
                                <option value="Chờ xử lý">Chờ xử lý</option>
                                <option value="Đang cày">Đang cày</option>
                                <option value="Hoàn thành">Hoàn thành</option>
                              </select>
                              {req.status !== 'Đã hủy' && req.status !== 'Hoàn thành' && (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDialog({
                                    title: 'Hủy đơn & Hoàn tiền', message: `Hủy đơn "${req.boostingTitle}" và hoàn ${new Intl.NumberFormat('vi-VN').format(req.info?.amount || 0)}đ cho ${req.user}?`, onConfirm: async () => {
                                      const refundAmount = Number(req.info?.amount) || 0;

                                      const { data: liveReq, error: liveReqErr } = await supabase
                                        .from('boosting_requests')
                                        .select('status')
                                        .eq('id', req.id)
                                        .maybeSingle();
                                      if (liveReqErr) {
                                        showToast('Lỗi kiểm tra trạng thái đơn: ' + liveReqErr.message, 'error');
                                        return;
                                      }
                                      if (liveReq?.status === 'Đã hủy') {
                                        showToast('Đơn này đã được hủy trước đó!', 'error');
                                        return;
                                      }

                                      const userSelectCols = 'id, name, phone, email, balance, spins, rentFund, role, is_trusted, is_cccd_verified, is_email_verified, avatar_url, last_active, is_locked, cccd_number, created_at';
                                      let liveUser = null;
                                      if (req.info?.userId) {
                                        const { data: uById } = await supabase.from('users').select(userSelectCols).eq('id', req.info.userId).maybeSingle();
                                        liveUser = uById || null;
                                      }
                                      if (!liveUser && !req.info?.isGuest) {
                                        const { data: uByName } = await supabase.from('users').select(userSelectCols).eq('name', req.user).maybeSingle();
                                        liveUser = uByName || null;
                                      }

                                      const { error: cancelErr } = await supabase.from('boosting_requests').update({ status: 'Đã hủy' }).eq('id', req.id);
                                      if (cancelErr) { showToast('Lỗi hủy đơn: ' + cancelErr.message, 'error'); return; }

                                      await supabase.from('transactions').update({ status: 'Đã hủy' }).eq('reqId', req.id);

                                      let refundTx = null;
                                      let txErr = null;
                                      let newBalance = null;

                                      if (liveUser) {
                                        newBalance = (Number(liveUser.balance) || 0) + refundAmount;
                                        if (refundAmount > 0) {
                                          const { error: refundErr } = await supabase.from('users').update({ balance: newBalance }).eq('id', liveUser.id);
                                          if (refundErr) { showToast('Lỗi hoàn tiền: ' + refundErr.message, 'error'); return; }
                                        }

                                        const now = new Date();
                                        const nowStr = now.toLocaleDateString('vi-VN') + ' ' + now.toLocaleTimeString('vi-VN');
                                        refundTx = {
                                          id: `RF${Date.now()}`,
                                          user: liveUser.name,
                                          action: `Hoàn tiền hủy đơn: ${req.boostingTitle}`,
                                          amount: -Math.abs(refundAmount),
                                          date: nowStr,
                                          status: 'Thành công',
                                          type: 'boosting_refund',
                                          reqId: req.id,
                                          accDetails: {
                                            reqId: req.id,
                                            userId: liveUser.id,
                                            balanceAfter: newBalance,
                                            fundAfter: liveUser.rentFund || 0,
                                            refundAmount,
                                            isRefund: true,
                                          },
                                          created_at: now.toISOString(),
                                        };
                                        const insertTxRes = await supabase.from('transactions').insert([refundTx]);
                                        txErr = insertTxRes.error;
                                        if (txErr && String(txErr.message || '').includes('reqId')) {
                                          const { reqId: _omitReqId, ...refundTxNoCol } = refundTx;
                                          const retryRes = await supabase.from('transactions').insert([refundTxNoCol]);
                                          txErr = retryRes.error;
                                        }
                                        if (txErr) {
                                          showToast('Đã hoàn ví nhưng lỗi ghi lịch sử: ' + txErr.message, 'error');
                                        }

                                        if (currentUser) {
                                          const msg = {
                                            id: `MSG${Date.now()}`, senderId: currentUser.id, receiverId: liveUser.id,
                                            content: `Đơn cày thuê "${req.boostingTitle}" đã bị HỦY. Bạn đã được hoàn ${new Intl.NumberFormat('vi-VN').format(refundAmount)}đ vào số dư.`,
                                            timestamp: Date.now(), isRead: false
                                          };
                                          await supabase.from('messages').insert([msg]);
                                        }

                                        const updatedUserObj = { ...liveUser, balance: newBalance };
                                        setUsersDb(prev => prev.map(u => u.id === liveUser.id ? { ...u, balance: newBalance } : u));
                                        if (currentUser?.id === liveUser.id) {
                                          setCurrentUser(updatedUserObj);
                                          try { localStorage.setItem('shop_cached_user', JSON.stringify(updatedUserObj)); } catch { /* ignore */ }
                                        }
                                      }

                                      setBoostingRequests(prev => {
                                        const next = prev.map(r => r.id === req.id ? { ...r, status: 'Đã hủy' } : r);
                                        try { localStorage.setItem('shop_boost_db', JSON.stringify(next)); } catch { /* ignore */ }
                                        return next;
                                      });
                                      setTransactionsDb(prev => {
                                        const updatedExisting = prev.map(tx => tx.reqId === req.id ? { ...tx, status: 'Đã hủy' } : tx);
                                        const next = (refundTx && !txErr) ? [refundTx, ...updatedExisting] : updatedExisting;
                                        try { localStorage.setItem('shop_tx_db', JSON.stringify(next)); } catch { /* ignore */ }
                                        return next;
                                      });
                                      if (liveUser) {
                                        showToast(`Đã hủy đơn & hoàn ${new Intl.NumberFormat('vi-VN').format(refundAmount)}đ cho ${liveUser.name}!`);
                                      } else {
                                        showToast('Đã hủy đơn khách vãng lai (nhớ hoàn tiền trực tiếp cho khách nếu đã chuyển khoản).');
                                      }
                                    }
                                  })}
                                  className="px-2.5 py-1.5 bg-[#FEF6E6] border border-[#FDE68A] text-[#8A4B00] rounded-lg hover:bg-[#D9820B] hover:text-white flex items-center justify-center text-xs transition-colors duration-150 font-semibold gap-1 whitespace-nowrap cursor-pointer"
                                >
                                  <RotateCcw size={12} aria-hidden="true" /> <span className="hidden md:inline">Hủy &amp; hoàn tiền</span><span className="md:hidden">Hủy đơn</span>
                                </button>
                              )}
                              {req.status === 'Đã hủy' && (
                                <span className="px-2 py-1 bg-[#FEF2F2] text-[#C81B3A] border border-[#FECACA] rounded-md text-[11px] font-semibold text-center">Đã hủy</span>
                              )}
                              <button
                                type="button"
                                aria-label={`Xóa đơn cày thuê ${req.boostingTitle}`}
                                onClick={() => setConfirmDialog({
                                  title: 'Xoá đơn', message: 'Bạn có chắc chắn muốn xoá đơn cày thuê này không?', onConfirm: async () => {
                                    await supabase.from('boosting_requests').delete().eq('id', req.id);
                                    setBoostingRequests(boostingRequests.filter(x => x.id !== req.id));
                                    showToast("Đã xóa đơn cày thuê khỏi Database!");
                                  }
                                })}
                                className="px-2.5 py-1.5 bg-[#FEF2F2] border border-[#FECACA] text-[#C81B3A] rounded-lg hover:bg-[#C81B3A] hover:text-white flex items-center justify-center text-xs transition-colors duration-150 font-semibold whitespace-nowrap cursor-pointer"
                              >
                                <Trash2 size={13} className="md:mr-0 mr-1 shrink-0" /> <span className="md:hidden">Xóa đơn</span>
                              </button>
                            </div>
                          </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {(() => {
                    const hasCupInDb = boostingDb.some(b => (b.type || 'rank') === 'cup');
                    const adminBoostingSource = hasCupInDb
                      ? boostingDb
                      : [...boostingDb, createDefaultCupService({ __isDefaultCupFallback: true })];
                    const filteredAdminBoosting = adminBoostingSource.filter(b => {
                      const gn = (() => { try { return JSON.parse(b.game).name || b.game; } catch { return b.game; } })();
                      return (b.type || 'rank') === adminBoostingCategoryFilter && (adminBoostingGameFilter === 'Tất cả' || gn === adminBoostingGameFilter);
                    });

                    return (
                      <>
                        {/* ADMIN FILTER CHO DANH SÁCH CÀY THUÊ */}
                        <div className="flex flex-col md:flex-row gap-3 justify-between items-start md:items-center border-b border-[#E2E6ED] pb-4">
                          <div className="flex gap-2 w-full md:w-auto">
                            <button
                              type="button"
                              onClick={() => { setAdminBoostingCategoryFilter('rank'); setAdminBoostingGameFilter('Tất cả'); }}
                              className={`flex-1 md:flex-none min-h-[36px] px-2 sm:px-3.5 py-1.5 whitespace-nowrap text-xs sm:text-sm rounded-lg border transition-colors duration-150 cursor-pointer ${
                                adminBoostingCategoryFilter === 'rank'
                                  ? 'bg-[#0A58CA] text-white border-[#0A58CA] font-semibold'
                                  : 'bg-white text-[#4B5563] hover:text-[#0D1117] hover:bg-[#F6F7F9] border-[#E2E6ED] font-medium'
                              }`}
                            >
                              Cày Rank
                            </button>
                            <button
                              type="button"
                              onClick={() => { setAdminBoostingCategoryFilter('event'); setAdminBoostingGameFilter('Tất cả'); }}
                              className={`flex-1 md:flex-none min-h-[36px] px-2 sm:px-3.5 py-1.5 whitespace-nowrap text-xs sm:text-sm rounded-lg border transition-colors duration-150 cursor-pointer ${
                                adminBoostingCategoryFilter === 'event'
                                  ? 'bg-[#0A58CA] text-white border-[#0A58CA] font-semibold'
                                  : 'bg-white text-[#4B5563] hover:text-[#0D1117] hover:bg-[#F6F7F9] border-[#E2E6ED] font-medium'
                              }`}
                            >
                              Cày Sự Kiện
                            </button>
                            <button
                              type="button"
                              onClick={() => { setAdminBoostingCategoryFilter('cup'); setAdminBoostingGameFilter('Tất cả'); }}
                              className={`flex-1 md:flex-none min-h-[36px] px-2 sm:px-3.5 py-1.5 whitespace-nowrap text-xs sm:text-sm rounded-lg border transition-colors duration-150 cursor-pointer ${
                                adminBoostingCategoryFilter === 'cup'
                                  ? 'bg-[#0A58CA] text-white border-[#0A58CA] font-semibold'
                                  : 'bg-white text-[#4B5563] hover:text-[#0D1117] hover:bg-[#F6F7F9] border-[#E2E6ED] font-medium'
                              }`}
                            >
                              Cày Cup
                            </button>
                          </div>
                          <div className="flex gap-1.5 overflow-x-auto max-w-full scrollbar-hide">
                            {['Tất cả', ...new Set(adminBoostingSource.filter(b => (b.type || 'rank') === adminBoostingCategoryFilter).map(b => { try { return JSON.parse(b.game).name || b.game; } catch { return b.game; } }))].map(game => (
                              <button
                                type="button"
                                key={game}
                                onClick={() => setAdminBoostingGameFilter(game)}
                                className={`h-8 px-3 whitespace-nowrap text-xs rounded-lg shrink-0 transition-colors duration-150 border cursor-pointer ${
                                  adminBoostingGameFilter === game
                                    ? 'bg-[#EFF6FF] text-[#0A58CA] border-[#BFDBFE] font-semibold'
                                    : 'bg-white text-[#4B5563] border-[#E2E6ED] hover:text-[#0D1117] hover:bg-[#F6F7F9] font-medium'
                                }`}
                              >
                                {game === 'Tất cả' ? 'Tất cả Game' : game}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          {filteredAdminBoosting.map(b => {
                            const adminGN = (() => { try { return JSON.parse(b.game).name || b.game; } catch { return b.game; } })();
                            const adminGAvatar = (() => { try { return JSON.parse(b.game).avatar || findGamePreset(adminGN)?.avatar || null; } catch { return findGamePreset(adminGN)?.avatar || null; } })();
                            let isFeatured = false;
                            try { isFeatured = JSON.parse(b.game).isFeatured; } catch { /* ignore */ }
                            const isCupItem = (b.type || 'rank') === 'cup';
                            const parsedImages = typeof b.image === 'string'
                              ? b.image.split(',').map(s => s.trim()).filter(Boolean)
                              : [];
                            const thumbSrc = parsedImages[0] || (isCupItem ? cayCupPromoImg : '');
                            const cupTiers = isCupItem ? resolveCupTiers(b) : [];

                            return (
                              <div key={b.id} className="bg-white border border-[#E2E6ED] hover:border-[#CBD5E1] shadow-sm p-4 rounded-xl flex flex-col transition-[border-color] duration-150">
                                {isCupItem && thumbSrc && (
                                  <div className="mb-3 rounded-lg overflow-hidden border border-[#E2E6ED] bg-[#191532]">
                                    <img src={thumbSrc} alt={b.title} className="aspect-[4/3] w-full object-cover" />
                                  </div>
                                )}
                                <div className="flex justify-between items-start gap-2 mb-2">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A58CA] bg-[#EFF6FF] border border-[#BFDBFE] px-2 py-0.5 rounded-md">
                                      {adminGAvatar && <img src={adminGAvatar} alt="" className="w-3.5 h-3.5 rounded object-cover shrink-0" />}
                                      <span>{adminGN}</span>
                                    </span>
                                    {b.__isDefaultCupFallback && (
                                      <span className="text-[11px] font-medium text-[#4B5563] bg-[#F6F7F9] border border-[#E2E6ED] px-2 py-0.5 rounded-md">
                                        Mặc định
                                      </span>
                                    )}
                                    {isFeatured && (
                                      <span className="text-[11px] font-semibold text-[#8A4B00] bg-[#FEF6E6] border border-[#FDE68A] px-2 py-0.5 rounded-md">
                                        Nổi bật
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-[#0D1117] tabular-nums font-bold text-sm shrink-0">
                                    {new Intl.NumberFormat('vi-VN').format(b.price)}đ
                                    {b.priceUnit && <span className="text-[#6B7280] font-sans font-normal text-xs">/{b.priceUnit}</span>}
                                  </span>
                                </div>
                                <span className="text-[#0D1117] font-semibold text-sm mb-1.5 line-clamp-2">{b.title}</span>
                                <p className="text-xs text-[#4B5563] mb-3 line-clamp-2">{b.desc}</p>
                                {isCupItem && (
                                  <div className="mb-3 px-2.5 py-2 rounded-lg bg-[#F6F7F9] border border-[#E2E6ED] text-[11px] text-[#4B5563] tabular-nums flex flex-wrap gap-x-2.5 gap-y-1">
                                    {cupTiers.map(t => (
                                      <span key={t.key}>
                                        {t.shortLabel}: <strong className="text-[#0D1117]">{new Intl.NumberFormat('vi-VN').format(t.price)}đ</strong>
                                      </span>
                                    ))}
                                  </div>
                                )}
                                <div className="flex flex-wrap gap-2 border-t border-[#EEF1F5] pt-3 mt-auto">
                                  {typeof handleToggleBoostingFeatured === 'function' && (
                                    <button
                                      type="button"
                                      onClick={() => handleToggleBoostingFeatured(b)}
                                      disabled={isGlobalProcessing}
                                      className={`w-full h-8 px-2.5 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors duration-150 cursor-pointer disabled:opacity-50 ${
                                        isFeatured
                                          ? 'bg-[#FEF6E6] text-[#8A4B00] border-[#FDE68A] hover:bg-[#FEF3C7]'
                                          : 'bg-[#F6F7F9] text-[#4B5563] border-[#E2E6ED] hover:text-[#0D1117] hover:bg-[#EEF1F5]'
                                      }`}
                                    >
                                      <Star size={12} className={isFeatured ? 'fill-current' : ''} aria-hidden="true" />
                                      <span>{isFeatured ? 'Đang nổi bật trang chủ' : 'Nổi bật trang chủ'}</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      let gName = b.game || '';
                                      let gAvatar = null;
                                      try { const p = JSON.parse(b.game); gName = p.name || ''; gAvatar = p.avatar || null; } catch { /* ignore */ }
                                      setEditingBoosting(b); setAdminBoostingImage(b.image ? b.image.split(',').filter(Boolean) : []); setAdminBoostType(b.type || 'rank'); setAdminRankOptions(b.rankOptions?.length > 0 ? b.rankOptions.map(o => ({ rank: o.rank || '', price: o.price || '', comboPrice: o.comboPrice || '', inputType: 'diem', maxPoints: o.maxPoints || '', basePoints: o.basePoints || '', tierCount: o.tierCount || 1 })) : [{ rank: '', price: '', comboPrice: '', inputType: 'diem', maxPoints: '', basePoints: '', tierCount: 1 }]); setAdminGame(gName); setAdminGameAvatar(gAvatar); setCrossfireText(b.rankOptions?.map(opt => `${opt.name || opt.rank} | ${opt.points || 0} | ${opt.price || 0}`).join('\n') || ''); setAdminConfigType('points_cumulative'); setIsEventMultiPackage(b.type === 'event' && b.rankOptions?.length > 0); setAdminBoostingPriceUnit(b.priceUnit || '');
                                      const findCupPrice = (k, fallback) => String(b.rankOptions?.find(o => o.key === k)?.price || fallback);
                                      setAdminCupPrices({ easy: findCupPrice('easy', 2000), normal: findCupPrice('normal', 4000), hard: findCupPrice('hard', 6000) });
                                      setShowBoostingModal(true);
                                    }}
                                    className="flex-1 h-8 bg-white text-[#4B5563] hover:text-[#0D1117] border border-[#E2E6ED] rounded-lg hover:bg-[#F6F7F9] transition-colors duration-150 text-xs font-medium flex justify-center items-center gap-1 cursor-pointer"
                                  >
                                    <Edit size={13} aria-hidden="true" /> Sửa
                                  </button>
                                  {!b.__isDefaultCupFallback && (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDialog({
                                        title: 'Xoá dịch vụ', message: 'Xoá dịch vụ cày thuê này?', onConfirm: async () => {
                                          await supabase.from('boosting').delete().eq('id', b.id);
                                          setBoostingDb(boostingDb.filter(x => x.id !== b.id));
                                          showToast("Đã xóa dịch vụ vĩnh viễn!");
                                        }
                                      })}
                                      className="flex-1 h-8 bg-[#FEF2F2] text-[#C81B3A] border border-[#FECACA] rounded-lg hover:bg-[#C81B3A] hover:text-white transition-colors duration-150 text-xs font-medium flex justify-center items-center gap-1 cursor-pointer"
                                    >
                                      <Trash2 size={13} aria-hidden="true" /> Xoá
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </>
                    );
                  })()}
                </div>
              )}

              {/* TAB VÒNG QUAY */}
              {adminTab === 'wheel' && (
                <div className="space-y-6">
                  {/* 1. KHỐI CẤU HÌNH TRẠNG THÁI, THỜI GIAN & MỐC NỔ BẢO HIỂM VQMM */}
                  <div className={panelCls}>
                    <div className="bg-[#F6F7F9] border-b border-[#E2E6ED] px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div>
                        <h3 className="text-[#0D1117] font-semibold text-sm sm:text-base">
                          Cấu hình sự kiện &amp; Vòng Quay May Mắn
                        </h3>
                        <p className="text-xs text-[#6B7280] mt-0.5">
                          Quản lý ẩn/mở sự kiện toàn website, hẹn giờ, mốc nổ bảo hiểm Giày Thần Tốc và giá quay.
                        </p>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        {wheelConfig.status === 'hidden' ? (
                          <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-[#FEF2F2] text-[#C81B3A] border border-[#FECACA] flex items-center gap-1.5">
                            <EyeOff size={13} aria-hidden="true" /> Đang ẩn (Admin test)
                          </span>
                        ) : wheelConfig.status === 'closed' ? (
                          <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-[#EEF1F5] border border-[#E2E6ED] text-[#4B5563] flex items-center gap-1.5">
                            <AlertCircle size={13} aria-hidden="true" /> Đã đóng / Tạm dừng
                          </span>
                        ) : wheelConfig.status === 'auto' ? (
                          <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-[#FEF6E6] text-[#8A4B00] border border-[#FDE68A] flex items-center gap-1.5">
                            <Clock size={13} aria-hidden="true" /> Tự động theo lịch
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-[#EAF8F2] text-[#0D8A5E] border border-[#A7F3D0] flex items-center gap-1.5">
                            <CheckCircle2 size={13} aria-hidden="true" /> Đang mở công khai
                          </span>
                        )}

                        <span className="px-2.5 py-1 rounded-md text-xs tabular-nums font-semibold bg-white border border-[#E2E6ED] text-[#0D1117]">
                          {wheelCountdown.isExpired ? 'Đã hết hạn' : wheelCountdown.isUpcoming ? `Mở sau: ${wheelCountdown.days}N ${wheelCountdown.hours}:${wheelCountdown.minutes}:${wheelCountdown.seconds}` : `Còn: ${wheelCountdown.days}N ${wheelCountdown.hours}:${wheelCountdown.minutes}:${wheelCountdown.seconds}`}
                        </span>
                      </div>
                    </div>

                    <div className="p-5 space-y-5">
                      {/* THANH THAO TÁC NHANH 1-CHẠM */}
                      <div className="bg-[#F6F7F9] border border-[#E2E6ED] p-3 rounded-xl flex flex-wrap items-center justify-between gap-3">
                        <span className="text-xs font-semibold text-[#4B5563] flex items-center gap-1.5">
                          <Zap size={13} className="text-[#D9820B]" aria-hidden="true" /> Thao tác nhanh:
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              const newConfig = { ...wheelConfig, status: 'active', updated_at: new Date().toISOString() };
                              setWheelConfig(newConfig);
                              localStorage.setItem('shop_wheel_config', JSON.stringify(newConfig));
                              try {
                                await supabase.from('site_config').upsert({ id: 'wheel_config', value: newConfig });
                              } catch { /* ignore */ }
                              showToast("Đã MỞ sự kiện Vòng Quay May Mắn công khai cho toàn bộ khách hàng!", "success");
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs transition-colors duration-150 flex items-center gap-1.5 border cursor-pointer ${
                              wheelConfig.status === 'active'
                                ? 'bg-[#10B981] text-white border-[#0D8A5E] font-semibold'
                                : 'bg-[#EAF8F2] text-[#0D8A5E] border-[#A7F3D0] hover:bg-[#D1FAE5] font-medium'
                            }`}
                          >
                            <Eye size={13} aria-hidden="true" /> Mở sự kiện
                          </button>

                          <button
                            type="button"
                            onClick={async () => {
                              const newConfig = { ...wheelConfig, status: 'hidden', updated_at: new Date().toISOString() };
                              setWheelConfig(newConfig);
                              localStorage.setItem('shop_wheel_config', JSON.stringify(newConfig));
                              try {
                                await supabase.from('site_config').upsert({ id: 'wheel_config', value: newConfig });
                              } catch { /* ignore */ }
                              showToast("Đã ẨN sự kiện Vòng Quay May Mắn (Chỉ Admin thấy để test)!", "info");
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs transition-colors duration-150 flex items-center gap-1.5 border cursor-pointer ${
                              wheelConfig.status === 'hidden'
                                ? 'bg-[#C81B3A] text-white border-[#A61630] font-semibold'
                                : 'bg-[#FEF2F2] text-[#C81B3A] border-[#FECACA] hover:bg-[#FEE2E2] font-medium'
                            }`}
                          >
                            <EyeOff size={13} aria-hidden="true" /> Ẩn sự kiện
                          </button>

                          <button
                            type="button"
                            onClick={async () => {
                              const newConfig = { ...wheelConfig, status: 'auto', updated_at: new Date().toISOString() };
                              setWheelConfig(newConfig);
                              localStorage.setItem('shop_wheel_config', JSON.stringify(newConfig));
                              try {
                                await supabase.from('site_config').upsert({ id: 'wheel_config', value: newConfig });
                              } catch { /* ignore */ }
                              showToast("Đã chuyển sang chế độ TỰ ĐỘNG THEO LỊCH (Bắt đầu & Kết thúc)!", "success");
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs transition-colors duration-150 flex items-center gap-1.5 border cursor-pointer ${
                              wheelConfig.status === 'auto'
                                ? 'bg-[#D9820B] text-white border-[#8A4B00] font-semibold'
                                : 'bg-[#FEF6E6] text-[#8A4B00] border-[#FDE68A] hover:bg-[#FEF3C7] font-medium'
                            }`}
                          >
                            <Clock size={13} aria-hidden="true" /> Tự động theo giờ
                          </button>

                          <button
                            type="button"
                            onClick={async () => {
                              const newConfig = { ...wheelConfig, status: 'closed', updated_at: new Date().toISOString() };
                              setWheelConfig(newConfig);
                              localStorage.setItem('shop_wheel_config', JSON.stringify(newConfig));
                              try {
                                await supabase.from('site_config').upsert({ id: 'wheel_config', value: newConfig });
                              } catch { /* ignore */ }
                              showToast("Đã TẮT / ĐÓNG hẳn sự kiện Vòng Quay May Mắn trên toàn website!", "info");
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs transition-colors duration-150 flex items-center gap-1 border cursor-pointer ${
                              wheelConfig.status === 'closed'
                                ? 'bg-[#0D1117] text-white border-[#0D1117] dark:bg-[#0A58CA] dark:border-[#0A58CA] font-semibold'
                                : 'bg-white text-[#4B5563] border-[#E2E6ED] hover:text-[#0D1117] hover:bg-[#EEF1F5] font-medium'
                            }`}
                          >
                            <X size={13} aria-hidden="true" /> Đóng sự kiện
                          </button>
                        </div>
                      </div>

                      {/* FORM CẤU HÌNH CHI TIẾT */}
                      <form
                        key={wheelConfig.updated_at || wheelConfig.status || 'wheel-form'}
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const form = e.target;
                          const rawStart = form.startTime.value;
                          const rawEnd = form.endTime.value;

                          const formattedStartTime = rawStart ? (rawStart.includes('+') ? rawStart : `${rawStart}:00+07:00`) : (wheelConfig.startTime || '2026-10-15T00:00:00+07:00');
                          const formattedEndTime = rawEnd ? (rawEnd.includes('+') ? rawEnd : `${rawEnd}:00+07:00`) : (wheelConfig.endTime || '2026-10-31T23:59:59+07:00');

                          const newConfig = {
                            ...wheelConfig,
                            status: form.status.value,
                            startTime: formattedStartTime,
                            endTime: formattedEndTime,
                            pityTarget: Math.max(1, parseInt(form.pityTarget.value) || 120),
                            moneyCost: Math.max(1000, parseInt(form.moneyCost.value) || 20000),
                            spinCost: Math.max(1, parseInt(form.spinCost.value) || 1),
                            ticketPrice: Math.max(1000, parseInt(form.ticketPrice?.value) || 20000),
                            updated_at: new Date().toISOString()
                          };

                          setWheelConfig(newConfig);
                          localStorage.setItem('shop_wheel_config', JSON.stringify(newConfig));
                          try {
                            await supabase.from('site_config').upsert({ id: 'wheel_config', value: newConfig });
                          } catch (err) {
                            console.warn("Lỗi lưu site_config wheel_config:", err);
                          }
                          showToast("Lưu toàn bộ cài đặt Vòng Quay May Mắn thành công!", "success");
                        }}
                        className="space-y-4"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                          <div>
                            <label htmlFor="wheel-cfg-status" className="text-xs text-[#4B5563] font-medium flex items-center gap-1.5 mb-1.5">
                              <Settings size={13} className="text-[#6B7280]" aria-hidden="true" /> Trạng thái sự kiện
                            </label>
                            <select
                              id="wheel-cfg-status"
                              name="status"
                              defaultValue={wheelConfig.status || 'closed'}
                              className={`${inputCls} font-medium`}
                            >
                              <option value="active">Luôn mở (Khách quay bình thường)</option>
                              <option value="hidden">Đang ẩn (Chỉ Admin thấy để test)</option>
                              <option value="auto">Tự động (Theo giờ bắt đầu &amp; kết thúc)</option>
                              <option value="closed">Đã kết thúc (Tắt hẳn toàn web)</option>
                            </select>
                            <span className="text-[11px] text-[#6B7280] block mt-1">Nút ẩn/mở sự kiện toàn website</span>
                          </div>

                          <div>
                            <label htmlFor="wheel-cfg-start" className="text-xs text-[#4B5563] font-medium flex items-center gap-1.5 mb-1.5">
                              <Clock size={13} className="text-[#0A58CA]" aria-hidden="true" /> Thời gian bắt đầu (UTC+7)
                            </label>
                            <input
                              id="wheel-cfg-start"
                              name="startTime"
                              type="datetime-local"
                              defaultValue={formatDateTimeLocal(wheelConfig.startTime || '2026-10-15T00:00:00+07:00')}
                              className={`${inputCls} tabular-nums`}
                              required
                            />
                            <span className="text-[11px] text-[#6B7280] block mt-1">Thời điểm chính thức mở sự kiện</span>
                          </div>

                          <div>
                            <label htmlFor="wheel-cfg-end" className="text-xs text-[#4B5563] font-medium flex items-center gap-1.5 mb-1.5">
                              <Clock size={13} className="text-[#C81B3A]" aria-hidden="true" /> Thời gian kết thúc (UTC+7)
                            </label>
                            <input
                              id="wheel-cfg-end"
                              name="endTime"
                              type="datetime-local"
                              defaultValue={formatDateTimeLocal(wheelConfig.endTime || '2026-10-31T23:59:59+07:00')}
                              className={`${inputCls} tabular-nums`}
                              required
                            />
                            <span className="text-[11px] text-[#6B7280] block mt-1">Hạn chót đếm ngược kết thúc sự kiện</span>
                          </div>

                          <div>
                            <label htmlFor="wheel-cfg-pity" className="text-xs text-[#4B5563] font-medium flex items-center justify-between mb-1.5">
                              <span className="flex items-center gap-1.5">
                                <Shield size={13} className="text-[#D9820B]" aria-hidden="true" /> Mốc bảo hiểm
                              </span>
                              <span className="text-[11px] text-[#8A4B00] tabular-nums font-semibold">Lần {Number(wheelConfig.pityTarget || 120) + 1} nổ</span>
                            </label>
                            <input
                              id="wheel-cfg-pity"
                              name="pityTarget"
                              type="number"
                              min="1"
                              max="1000"
                              defaultValue={wheelConfig.pityTarget || 120}
                              className={`${inputCls} tabular-nums font-semibold text-[#D9820B]`}
                              required
                            />
                            <span className="text-[11px] text-[#6B7280] block mt-1">
                              Quay đủ {wheelConfig.pityTarget || 120} lượt -&gt; Lần {(wheelConfig.pityTarget || 120) + 1} nổ Giày Thần Tốc
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end pt-3 border-t border-[#E2E6ED]">
                          <div>
                            <label htmlFor="wheel-cfg-money" className="text-xs text-[#4B5563] font-medium block mb-1.5">Giá quay tiền (VNĐ/lần)</label>
                            <input
                              id="wheel-cfg-money"
                              name="moneyCost"
                              type="number"
                              step="1000"
                              defaultValue={wheelConfig.moneyCost || 20000}
                              className={`${inputCls} tabular-nums font-semibold text-[#0D8A5E]`}
                              required
                            />
                          </div>

                          <div>
                            <label htmlFor="wheel-cfg-spin" className="text-xs text-[#4B5563] font-medium block mb-1.5">Giá quay lượt (Số vé/lần)</label>
                            <input
                              id="wheel-cfg-spin"
                              name="spinCost"
                              type="number"
                              min="1"
                              defaultValue={wheelConfig.spinCost || 1}
                              className={`${inputCls} tabular-nums font-semibold text-[#D9820B]`}
                              required
                            />
                          </div>

                          <div>
                            <label htmlFor="wheel-cfg-ticket" className="text-xs text-[#4B5563] font-medium block mb-1.5">Giá mua vé lẻ (VNĐ/vé)</label>
                            <input
                              id="wheel-cfg-ticket"
                              name="ticketPrice"
                              type="number"
                              step="1000"
                              defaultValue={wheelConfig.ticketPrice || 20000}
                              className={`${inputCls} tabular-nums font-semibold text-[#0A58CA]`}
                              required
                            />
                          </div>

                          <div>
                            <button
                              type="submit"
                              className="btn-royal-primary rounded-lg w-full !min-h-[36px] !h-9 text-xs sm:text-sm cursor-pointer"
                            >
                              <Save size={14} aria-hidden="true" /> Lưu cài đặt vòng quay
                            </button>
                          </div>
                        </div>
                      </form>

                      <div className="bg-[#F6F7F9] border border-[#E2E6ED] p-3 rounded-xl text-xs flex flex-wrap items-center justify-between gap-2 text-[#4B5563]">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-[#0D1117]">Tóm tắt:</span>
                          <span className="bg-[#FEF6E6] border border-[#FDE68A] px-2 py-0.5 rounded-md text-[#8A4B00] tabular-nums font-medium">
                            Bảo hiểm: {wheelConfig.pityTarget || 120} lượt (Lần {(wheelConfig.pityTarget || 120) + 1} nổ)
                          </span>
                          <span className="bg-[#EAF8F2] border border-[#A7F3D0] px-2 py-0.5 rounded-md text-[#0D8A5E] tabular-nums font-medium">
                            Bắt đầu: {wheelConfig.startTime ? new Date(wheelConfig.startTime).toLocaleString('vi-VN') : '15/10/2026'}
                          </span>
                          <span className="bg-[#FEF2F2] border border-[#FECACA] px-2 py-0.5 rounded-md text-[#C81B3A] tabular-nums font-medium">
                            Kết thúc: {wheelConfig.endTime ? new Date(wheelConfig.endTime).toLocaleString('vi-VN') : '31/10/2026'}
                          </span>
                        </div>
                        <span className="text-[#6B7280]">Đồng bộ ngay lập tức cho người chơi.</span>
                      </div>
                    </div>
                  </div>

                  {/* TAB CHỌN LOẠI VÒNG QUAY ĐỂ SỬA */}
                  <div className="flex border-b border-[#E2E6ED] gap-1 sm:gap-2 overflow-x-auto scrollbar-hide">
                    <button
                      type="button"
                      onClick={() => setAdminWheelType('money')}
                      className={`flex-1 sm:flex-none text-center px-2.5 sm:px-4 py-2.5 text-xs sm:text-sm whitespace-nowrap border-b-2 transition-colors duration-150 cursor-pointer ${
                        adminWheelType === 'money'
                          ? 'border-[#0A58CA] text-[#0A58CA] font-semibold'
                          : 'border-transparent text-[#6B7280] hover:text-[#0D1117] font-medium'
                      }`}
                    >
                      Cấu hình Vòng Quay Tiền
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdminWheelType('spin')}
                      className={`flex-1 sm:flex-none text-center px-2.5 sm:px-4 py-2.5 text-xs sm:text-sm whitespace-nowrap border-b-2 transition-colors duration-150 cursor-pointer ${
                        adminWheelType === 'spin'
                          ? 'border-[#0A58CA] text-[#0A58CA] font-semibold'
                          : 'border-transparent text-[#6B7280] hover:text-[#0D1117] font-medium'
                      }`}
                    >
                      Cấu hình Vòng Quay Lượt
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() => { setEditingWheel(null); setAdminWheelImage(null); setAdminWheelNotify(false); setAdminWheelRewardType(adminWheelType === 'spin' ? 'game_attacks' : 'money'); setShowWheelModal(true); }}
                      className="btn-royal-primary rounded-lg !min-h-[36px] text-xs sm:text-sm cursor-pointer"
                    >
                      <PlusCircle size={15} aria-hidden="true" /> Thêm phần thưởng ({adminWheelType === 'money' ? 'Vòng Quay Tiền' : 'Vòng Quay Lượt'})
                    </button>
                    {adminWheelType === 'spin' && (
                      <button
                        type="button"
                        onClick={() => {
                          const targetPity = Number(wheelConfig?.pityTarget) || 120;
                          setConfirmDialog({
                            title: 'Cài Đặt Mẫu Quà In-Game & Giày Huyền Thoại',
                            message: `Bạn có muốn tự động cài đặt 8 phần thưởng chuẩn cho Vòng Quay Lượt gồm: Giày Thần Tốc (Huyền Thoại 0.5% - Bảo hiểm ${targetPity + 1}), Đá Tinh Hoa (10%), Viên Tinh Thể (10%), Lượt Đánh Boss (15%), Hòm Boss (20%), Hòm Hoàng Kim (5%), 20 Xu Nâng Cấp (5%), và Trượt (34.5%) không? (Mặc định chỉ Giày Thần Tốc mới bật thông báo Discord, các món còn lại tắt thông báo để tránh spam).`,
                            onConfirm: async () => {
                              const sampleItems = [
                                { id: `WHEEL_SHOES_${Date.now()}`, name: 'Giày Thần Tốc (Huyền Thoại)', type: 'game_shoes_legendary', value: 1, rate: '0.5%', quantity: 999, color: '#f59e0b', image: LEGENDARY_SHOES_IMG, wheel_type: 'spin', notify_on_win: true },
                                { id: `WHEEL_STONE_${Date.now() + 1}`, name: '+5 Đá Tinh Hoa', type: 'game_essence_stone', value: 5, rate: '10%', quantity: 999, color: '#a855f7', image: '/game-assets/da_tinh_hoa.png', wheel_type: 'spin', notify_on_win: false },
                                { id: `WHEEL_CRYSTAL_${Date.now() + 2}`, name: '+10 Viên Tinh Thể', type: 'game_ring_crystal', value: 10, rate: '10%', quantity: 999, color: '#ec4899', image: '/game-assets/ring_crystal.png', wheel_type: 'spin', notify_on_win: false },
                                { id: `WHEEL_ATK_${Date.now() + 3}`, name: '+50.000 Lượt Đánh Boss', type: 'game_attacks', value: 50000, rate: '15%', quantity: 999, color: '#3b82f6', image: '/game-assets/weapon_song_dao.png', wheel_type: 'spin', notify_on_win: false },
                                { id: `WHEEL_CHEST_B_${Date.now() + 4}`, name: '+3 Hòm Boss', type: 'game_boss_chests', value: 3, rate: '20%', quantity: 999, color: '#10b981', image: '/game-assets/mystery_box_closed.png', wheel_type: 'spin', notify_on_win: false },
                                { id: `WHEEL_CHEST_R_${Date.now() + 5}`, name: '+1 Hòm Hoàng Kim', type: 'game_royal_chests', value: 1, rate: '5%', quantity: 999, color: '#8b5cf6', image: '/game-assets/royal_chest.png', wheel_type: 'spin', notify_on_win: false },
                                { id: `WHEEL_COINS_${Date.now() + 6}`, name: '+20 Xu Nâng Cấp', type: 'game_coins', value: 20, rate: '5%', quantity: 999, color: '#eab308', image: '/game-assets/gold_coin.png', wheel_type: 'spin', notify_on_win: false },
                                { id: `WHEEL_NONE_${Date.now() + 7}`, name: 'Chúc may mắn lần sau', type: 'none', value: 0, rate: '34.5%', quantity: 999, color: '#4B5563', image: null, wheel_type: 'spin', notify_on_win: false }
                              ];

                              sampleItems.forEach(it => saveWheelNotifyFallback(it.id, it.notify_on_win));

                              try {
                                try {
                                  await supabase.from('wheel_items').delete().eq('wheel_type', 'spin');
                                } catch { /* ignore */ }
                                const { error } = await supabase.from('wheel_items').insert(sampleItems);
                                if (error) {
                                  if (error.message && (error.message.includes('notify_on_win') || error.code === '42703')) {
                                    const safeSample = sampleItems.map((it) => {
                                      const copy = { ...it };
                                      delete copy.notify_on_win;
                                      return copy;
                                    });
                                    await supabase.from('wheel_items').insert(safeSample);
                                  } else {
                                    showToast("Lỗi khi thêm mẫu: " + error.message, 'error');
                                    return;
                                  }
                                }
                                setWheelItemsSpinDb(sampleItems);
                                localStorage.setItem('shop_wheel_spin', JSON.stringify(sampleItems));
                                showToast("Đã cài đặt 8 phần thưởng mẫu In-Game & Giày Huyền Thoại thành công!", "success");
                              } catch (err) {
                                showToast("Lỗi: " + err.message, 'error');
                              }
                            }
                          });
                        }}
                        className="btn-surface-secondary rounded-lg !min-h-[36px] text-xs sm:text-sm cursor-pointer"
                      >
                        <Sparkles size={15} className="text-[#D9820B]" aria-hidden="true" /> Cài mẫu quà In-Game &amp; Giày Huyền Thoại
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {currentAdminWheelDb.map(w => {
                      const isNotified = Boolean(w.notify_on_win ?? getWheelNotifyFallback(w.id));
                      return (
                        <div key={w.id} className="bg-white border border-[#E2E6ED] hover:border-[#CBD5E1] shadow-sm p-4 rounded-xl flex flex-col transition-[border-color] duration-150">
                          <div className="flex items-center gap-3 mb-3">
                            <div className="w-11 h-11 rounded-lg flex items-center justify-center shrink-0 overflow-hidden bg-[#F6F7F9] border border-[#E2E6ED]">
                              {w.image ? (
                                <img
                                  src={isLegendaryShoes(w) ? getShoesImage(w.image) : w.image}
                                  className="w-full h-full object-contain p-1"
                                  alt={w.name}
                                  onError={(e) => {
                                    if (isLegendaryShoes(w)) {
                                      e.target.src = LEGENDARY_SHOES_IMG;
                                    } else if (w.type === 'game_essence_stone' || w.name?.toLowerCase().includes('tinh hoa')) {
                                      e.target.src = '/game-assets/da_tinh_hoa.png';
                                    } else if (w.type === 'game_ring_crystal' || w.name?.toLowerCase().includes('tinh thể')) {
                                      e.target.src = '/game-assets/ring_crystal.png';
                                    } else if (w.type === 'game_coins' || w.name?.toLowerCase().includes('xu')) {
                                      e.target.src = '/game-assets/gold_coin.png';
                                    } else if (w.type === 'game_attacks' || w.name?.toLowerCase().includes('lượt đánh')) {
                                      e.target.src = '/game-assets/weapon_song_dao.png';
                                    } else {
                                      e.target.style.display = 'none';
                                    }
                                  }}
                                />
                              ) : (w.type === 'game_coins' || w.name?.toLowerCase().includes('xu')) ? (
                                <img src="/game-assets/gold_coin.png" className="w-full h-full object-contain p-1" alt={w.name} />
                              ) : (w.type === 'game_attacks' || w.name?.toLowerCase().includes('lượt đánh')) ? (
                                <img src="/game-assets/weapon_song_dao.png" className="w-full h-full object-contain p-1" alt={w.name} />
                              ) : (
                                <Gift size={20} className="text-[#94A3B8]" aria-hidden="true" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="text-[#0D1117] font-semibold text-sm truncate">{w.name}</p>
                              <p className="text-[11px] text-[#4B5563] flex flex-wrap gap-2 mt-0.5">
                                <span className="font-semibold text-[#8A4B00]">{
                                  w.type === 'game_shoes_legendary' ? `Giày HT (Pity ${(Number(wheelConfig?.pityTarget) || 120) + 1})` :
                                  w.type === 'game_essence_stone' ? 'Đá Tinh Hoa' :
                                  w.type === 'game_ring_crystal' ? 'Viên Tinh Thể' :
                                  w.type === 'game_attacks' ? 'Lượt Đánh' :
                                  w.type === 'game_boss_chests' ? 'Hòm Boss' :
                                  w.type === 'game_royal_chests' ? 'Hòm HK' :
                                  w.type === 'game_coins' ? 'Xu Game' :
                                  w.type === 'money' ? 'Tiền' :
                                  w.type === 'spin' ? 'Lượt' :
                                  w.type === 'fund' ? 'Quỹ Thuê' :
                                  w.type === 'other' ? 'Khác' : 'Trượt'
                                }</span>
                                {w.value > 0 && (
                                  <span className="text-[#0D8A5E] tabular-nums font-semibold">
                                    {w.type === 'game_attacks' ? `${new Intl.NumberFormat('vi-VN').format(w.value)} Lượt` :
                                     w.type === 'game_essence_stone' ? `${w.value} Viên` :
                                     w.type === 'game_ring_crystal' ? `${w.value} Viên` :
                                     w.type === 'game_boss_chests' ? `${w.value} Hòm` :
                                     w.type === 'game_royal_chests' ? `${w.value} Hòm HK` :
                                     w.type === 'game_coins' ? `${new Intl.NumberFormat('vi-VN').format(w.value)} Xu` :
                                     w.type === 'game_shoes_legendary' ? `${w.value} Đôi` :
                                     w.type === 'spin' ? `+${w.value} Vé` :
                                     w.type === 'money' ? `${new Intl.NumberFormat('vi-VN').format(w.value)}đ` :
                                     w.type === 'fund' ? `Quỹ ${new Intl.NumberFormat('vi-VN').format(w.value)}đ` :
                                     `${new Intl.NumberFormat('vi-VN').format(w.value)}`}
                                  </span>
                                )}
                              </p>
                            </div>
                          </div>
                          <div className="flex gap-2 mb-2.5">
                            <div className="flex-1 bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-1.5 rounded-lg text-xs text-[#0A58CA] tabular-nums font-semibold text-center">
                              Tỉ lệ: {w.rate}
                            </div>
                            <div className="flex-1 bg-[#EAF8F2] border border-[#A7F3D0] px-2.5 py-1.5 rounded-lg text-xs text-[#0D8A5E] tabular-nums font-semibold text-center">
                              Còn: {w.quantity ?? 999}
                            </div>
                          </div>

                          <div className="flex items-center justify-between mb-3 px-2.5 py-1.5 bg-[#F6F7F9] border border-[#E2E6ED] rounded-lg text-xs">
                            <span className="text-[11px] text-[#4B5563] flex items-center gap-1.5 font-medium">
                              <Bell size={12} className={isNotified ? "text-[#D9820B]" : "text-[#6B7280]"} aria-hidden="true" />
                              Thông báo trúng:
                            </span>
                            <button
                              type="button"
                              onClick={() => handleToggleWheelNotify(w)}
                              title="Bấm để bật/tắt nhanh thông báo Discord khi quay trúng món này"
                              className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors duration-150 border cursor-pointer ${
                                isNotified
                                  ? 'bg-[#FEF6E6] text-[#8A4B00] border-[#FDE68A] hover:bg-[#FEF3C7]'
                                  : 'bg-white text-[#6B7280] border-[#E2E6ED] hover:text-[#0D1117]'
                              }`}
                            >
                              {isNotified ? 'Có báo' : 'Không báo'}
                            </button>
                          </div>

                          <div className="flex gap-2 mt-auto">
                            <button
                              type="button"
                              aria-label={`Sửa ${w.name}`}
                              onClick={() => {
                                let editImg = w.image;
                                if (!editImg) {
                                  if (w.type === 'game_coins' || (w.name && w.name.toLowerCase().includes('xu'))) editImg = '/game-assets/gold_coin.png';
                                  else if (w.type === 'game_attacks' || (w.name && w.name.toLowerCase().includes('lượt đánh'))) editImg = '/game-assets/weapon_song_dao.png';
                                }
                                setEditingWheel(w);
                                setAdminWheelImage(editImg || null);
                                setAdminWheelNotify(Boolean(w.notify_on_win ?? getWheelNotifyFallback(w.id)));
                                setAdminWheelRewardType(w.type || (adminWheelType === 'spin' ? 'game_attacks' : 'money'));
                                setShowWheelModal(true);
                              }}
                              className="flex-1 h-8 bg-white border border-[#E2E6ED] text-[#4B5563] hover:text-[#0D1117] rounded-lg hover:bg-[#F6F7F9] transition-colors duration-150 flex items-center justify-center cursor-pointer"
                            >
                              <Edit size={13} />
                            </button>
                            <button
                              type="button"
                              aria-label={`Xóa ${w.name}`}
                              onClick={() => {
                                setConfirmDialog({
                                  title: 'Xoá phần thưởng', message: 'Xoá vật phẩm này khỏi vòng quay?', onConfirm: async () => {
                                    await supabase.from('wheel_items').delete().eq('id', w.id);
                                    if (adminWheelType === 'money') {
                                      setWheelItemsMoneyDb(wheelItemsMoneyDb.filter(x => x.id !== w.id));
                                    } else {
                                      setWheelItemsSpinDb(wheelItemsSpinDb.filter(x => x.id !== w.id));
                                    }
                                    showToast("Đã xóa vật phẩm khỏi hệ thống!");
                                  }
                                });
                              }}
                              className="flex-1 h-8 bg-[#FEF2F2] border border-[#FECACA] text-[#C81B3A] rounded-lg hover:bg-[#C81B3A] hover:text-white transition-colors duration-150 flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="border-t border-[#E2E6ED] pt-6 space-y-3">
                    <h3 className="text-sm sm:text-base font-semibold text-[#0D1117] flex items-center gap-2">
                      <History size={16} className="text-[#0A58CA]" aria-hidden="true" /> Lịch sử khách quay trúng thưởng
                    </h3>
                    <div
                      className={`${panelCls} overflow-auto max-h-[500px] custom-scrollbar`}
                      onScroll={(e) => {
                        const { scrollTop, scrollHeight, clientHeight } = e.target;
                        if (scrollTop + clientHeight >= scrollHeight - 20) setVisibleSpinsAdmin(prev => prev + 5);
                      }}
                    >
                      {transactionsDb.filter(t => t.type === 'spin_win').length === 0 ? (
                        <div className="p-8 text-center text-[#6B7280] text-sm">Chưa có ai quay trúng thưởng.</div>
                      ) : (
                        <>
                        <div className="md:hidden divide-y divide-[#EEF1F5]">
                          {[...transactionsDb].filter(t => t.type === 'spin_win').sort((a, b) => getRecordTime(b) - getRecordTime(a)).slice(0, visibleSpinsAdmin).map((tx, idx) => (
                            <div key={idx} className="bg-white px-3.5 py-3 flex items-center justify-between gap-2.5">
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-[#0D1117] truncate">{tx.user}</p>
                                <p className="text-xs text-[#4B5563] inline-flex items-center gap-1 mt-0.5 max-w-full">
                                  <Gift size={12} className="text-[#D9820B] shrink-0" aria-hidden="true" />
                                  <span className="truncate">{tx.action.replace('Trúng thưởng: ', '')}</span>
                                </p>
                                <p className="text-[11px] text-[#6B7280] tabular-nums mt-0.5">{tx.date}</p>
                              </div>
                              <span className="shrink-0 text-right tabular-nums text-xs font-semibold text-[#0D8A5E]">
                                {tx.amount === 0
                                  ? tx.status
                                  : (tx.isSpinCost ? `+${Math.abs(tx.amount)} Lượt` : `+${new Intl.NumberFormat('vi-VN').format(Math.abs(tx.amount))}đ`)
                                }
                              </span>
                            </div>
                          ))}
                        </div>
                        <div className="hidden md:block">
                        <table className="w-full text-left text-sm min-w-[600px] border-collapse">
                          <thead className={tableHeaderCls}>
                            <tr>
                              <th className="p-3.5 font-semibold">Thời gian</th>
                              <th className="p-3.5 font-semibold">Khách hàng</th>
                              <th className="p-3.5 font-semibold">Phần thưởng trúng</th>
                              <th className="p-3.5 font-semibold text-right">Giá trị quy đổi</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EEF1F5]">
                            {[...transactionsDb].filter(t => t.type === 'spin_win').sort((a, b) => getRecordTime(b) - getRecordTime(a)).slice(0, visibleSpinsAdmin).map((tx, idx) => (
                              <tr key={idx} className="bg-white hover:bg-[#F6F7F9] transition-colors duration-150">
                                <td className="p-3.5 text-xs text-[#6B7280] tabular-nums">{tx.date}</td>
                                <td className="p-3.5 font-semibold text-[#0D1117]">{tx.user}</td>
                                <td className="p-3.5 text-[#0D1117]">
                                  <span className="inline-flex items-center gap-2">
                                    <Gift size={14} className="text-[#D9820B] shrink-0" aria-hidden="true" />
                                    <span>{tx.action.replace('Trúng thưởng: ', '')}</span>
                                  </span>
                                </td>
                                <td className="p-3.5 text-right tabular-nums font-semibold text-[#0D8A5E]">
                                  {tx.amount === 0
                                    ? tx.status
                                    : (tx.isSpinCost ? `+${Math.abs(tx.amount)} Lượt` : `+${new Intl.NumberFormat('vi-VN').format(Math.abs(tx.amount))}đ`)
                                  }
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB LẬT THẺ PHÙ THỦY */}
              {adminTab === 'wizard' && (
                <Suspense fallback={<div className="py-16 text-center text-[#6B7280] text-sm">Đang tải…</div>}>
                  <WizardAdminPanel
                    wizardEventConfig={wizardEventConfig}
                    config={wizardEventConfig}
                    setWizardEventConfig={setWizardEventConfig}
                    onSaveConfig={async (newCfg) => {
                      setWizardEventConfig(newCfg);
                      localStorage.setItem('shop_wizard_event_config', JSON.stringify(newCfg));
                      try {
                        await supabase.from('site_config').upsert({ id: 'wizard_event_config', value: newCfg });
                      } catch (e) {
                        console.warn("Lỗi lưu wizard_event_config:", e);
                      }
                      showToast("Lưu cấu hình Sự Kiện Phù Thủy thành công!");
                    }}
                    wizardItems={wizardCardItems}
                    rewards={wizardCardItems}
                    setWizardItems={setWizardCardItems}
                    onSaveRewards={async (newRewards) => {
                      setWizardCardItems(newRewards);
                      localStorage.setItem('shop_wizard_card_items', JSON.stringify(newRewards));
                      try {
                        await supabase.from('site_config').upsert({ id: 'wizard_card_items', value: newRewards });
                      } catch (e) {
                        console.warn("Lỗi lưu wizard_card_items:", e);
                      }
                      showToast("Cập nhật danh sách phần thưởng Lật Thẻ thành công!");
                    }}
                    showToast={showToast}
                  />
                </Suspense>
              )}

              {/* TAB MỘNG THIÊN CỬU H5 (ẨN/HIỆN & CẤU HÌNH CẦU NỐI TẢI + NẠP) */}
              {adminTab === 'mtc' && (
                <div className="space-y-5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-[#E2E6ED] shadow-sm p-5 rounded-xl">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <Flame className="text-[#D9820B]" size={16} aria-hidden="true" />
                        <h3 className="text-sm sm:text-base font-semibold text-[#0D1117]">Quản lý cổng game Mộng Thiên Cửu H5</h3>
                        <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                          isMtcGameOpen
                            ? 'bg-[#EAF8F2] text-[#0D8A5E] border-[#A7F3D0]'
                            : 'bg-[#FEF2F2] text-[#C81B3A] border-[#FECACA]'
                        }`}>
                          {isMtcGameOpen ? 'Đang công khai' : 'Đang ẩn (Chỉ Admin)'}
                        </span>
                      </div>
                      <p className="text-xs text-[#4B5563]">
                        Khi đặt ở chế độ <strong className="text-[#0D1117]">Ẩn</strong>, chỉ tài khoản <strong className="text-[#0D1117]">Admin</strong> nhìn thấy nút &quot;Mộng Thiên Cửu&quot; trên menu để tải APK và test nạp. Bật <strong className="text-[#0D1117]">Công khai</strong> khi sẵn sàng mở cho người chơi.
                      </p>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2 shrink-0 w-full md:w-auto">
                      <button
                        type="button"
                        onClick={() => handleSaveMtcGameConfig({ ...mtcGameConfig, status: isMtcGameOpen ? 'hidden' : 'public' }, isMtcGameOpen ? 'Đã ẨN cổng Mộng Thiên Cửu H5 khỏi khách thường!' : 'Đã HIỆN CÔNG KHAI cổng Mộng Thiên Cửu H5!')}
                        className={`${isMtcGameOpen ? 'btn-crimson-danger' : 'btn-royal-primary'} w-full sm:w-auto rounded-lg !min-h-[36px] text-xs cursor-pointer`}
                      >
                        {isMtcGameOpen ? <><EyeOff size={14} aria-hidden="true" /> Ẩn khỏi khách</> : <><Eye size={14} aria-hidden="true" /> Bật hiện công khai</>}
                      </button>
                      <button
                        type="button"
                        onClick={() => setCurrentView('mongthiencuu')}
                        className="btn-surface-secondary w-full sm:w-auto rounded-lg !min-h-[36px] text-xs cursor-pointer"
                      >
                        <Gamepad2 size={14} aria-hidden="true" /> Mở trang game
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-[#E2E6ED] shadow-sm p-5 rounded-xl">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <Globe className="text-[#0A58CA]" size={16} aria-hidden="true" />
                        <h3 className="text-sm sm:text-base font-semibold text-[#0D1117]">
                          Chế độ chơi trên Web (<span className="text-[#4B5563]">shoptiengaming.com/play</span>)
                        </h3>
                        <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                          isMtcWebPlayPublic
                            ? 'bg-[#EAF8F2] text-[#0D8A5E] border-[#A7F3D0]'
                            : 'bg-[#FEF2F2] text-[#C81B3A] border-[#FECACA]'
                        }`}>
                          {isMtcWebPlayPublic ? 'Đang mở công khai' : 'Chỉ nội bộ'}
                        </span>
                      </div>
                      <p className="text-xs text-[#4B5563]">
                        Khi đặt ở chế độ <strong className="text-[#0D1117]">Chỉ nội bộ</strong>, nút &quot;Chơi ngay trên Web&quot; và link <span className="text-[#0D1117] font-medium">/play/</span> bị ẩn khỏi khách thường (khách chỉ thấy nút tải APK Android), còn Admin vẫn dùng để test nội bộ.
                      </p>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2 shrink-0 w-full md:w-auto">
                      <button
                        type="button"
                        onClick={() => handleSaveMtcGameConfig(
                          { ...mtcGameConfig, webPlayStatus: isMtcWebPlayPublic ? 'hidden' : 'public' },
                          isMtcWebPlayPublic ? 'Đã ẨN nút Chơi Trên Web (chỉ nội bộ Admin dùng)!' : 'Đã HIỆN CÔNG KHAI nút Chơi Trên Web cho mọi người!'
                        )}
                        className={`${isMtcWebPlayPublic ? 'btn-crimson-danger' : 'btn-royal-primary'} w-full sm:w-auto rounded-lg !min-h-[36px] text-xs cursor-pointer`}
                      >
                        {isMtcWebPlayPublic ? <><Lock size={14} aria-hidden="true" /> Ẩn chơi trên Web (Chỉ nội bộ)</> : <><Globe size={14} aria-hidden="true" /> Mở chơi Web công khai</>}
                      </button>
                      <a
                        href="/play/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-surface-secondary w-full sm:w-auto rounded-lg !min-h-[36px] text-xs cursor-pointer"
                      >
                        <Gamepad2 size={14} aria-hidden="true" /> Vào chơi Web nội bộ (/play/)
                      </a>
                    </div>
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSaveMtcGameConfig({
                        ...mtcGameConfig,
                        webPlayStatus: mtcGameConfig?.webPlayStatus === 'public' ? 'public' : 'hidden',
                        apkUrl: e.target.apkUrl.value.trim() || '/download/MongThienCuu_s0_beta_online.apk',
                        webPlayUrl: e.target.webPlayUrl.value.trim() || 'https://shoptiengaming.com/play/',
                        version: e.target.version.value.trim() || '2.6.0-s0-beta',
                        notice: e.target.notice.value.trim()
                      });
                    }}
                    className={panelCls}
                  >
                    <div className="bg-[#F6F7F9] border-b border-[#E2E6ED] px-5 py-3.5 flex items-center justify-between flex-wrap gap-2">
                      <h4 className="text-sm font-semibold text-[#0D1117] flex items-center gap-2">
                        <Settings2 size={15} className="text-[#0A58CA]" aria-hidden="true" /> Cấu hình đường dẫn tải APK cố định &amp; Web H5
                      </h4>
                      <button
                        type="button"
                        onClick={() => handleRefreshMtcTunnel(false)}
                        className="btn-surface-secondary rounded-lg !min-h-[32px] !px-2.5 !py-1 text-xs cursor-pointer"
                      >
                        <RefreshCw size={13} aria-hidden="true" /> Đồng bộ link Tunnel Live
                      </button>
                    </div>
                    <div className="p-5 space-y-4">
                      <div className="rounded-lg bg-[#F6F7F9] border border-[#E2E6ED] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div>
                          <span className="font-medium text-[#4B5563]">Địa chỉ chơi Web cố định: </span>
                          <a href="/play/" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#0A58CA] underline hover:text-[#0847A6]">
                            https://shoptiengaming.com/play/
                          </a>
                          <span className="text-[#6B7280] ml-0 sm:ml-2 block sm:inline break-all">
                            (tự động nối Tunnel đang live: <span className="text-[#0D1117] font-medium break-all">{mtcServerRegistry?.server_url || mtcServerRegistry?.base_url || 'Đang chờ đồng bộ'}</span>)
                          </span>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label htmlFor="mtc-apk-url" className="text-xs text-[#4B5563] font-medium block mb-1.5">Link tải APK cố định</label>
                          <input id="mtc-apk-url" name="apkUrl" type="text" defaultValue={mtcGameConfig.apkUrl || '/download/MongThienCuu_s0_beta_online.apk'} className={`${inputCls} text-[#0D8A5E] font-medium`} />
                        </div>
                        <div>
                          <label htmlFor="mtc-web-play-url" className="text-xs text-[#4B5563] font-medium block mb-1.5 break-all">Địa chỉ chơi Web cố định (Tunnel: {mtcServerRegistry?.server_url || 'Chưa đồng bộ'})</label>
                          <input id="mtc-web-play-url" name="webPlayUrl" type="text" defaultValue={mtcGameConfig.webPlayUrl || 'https://shoptiengaming.com/play/'} className={`${inputCls} text-[#0A58CA] font-medium`} />
                        </div>
                        <div>
                          <label htmlFor="mtc-version" className="text-xs text-[#4B5563] font-medium block mb-1.5">Phiên bản hiển thị</label>
                          <input id="mtc-version" name="version" type="text" defaultValue={mtcGameConfig.version || '2.6.0-s0-beta'} className={`${inputCls}`} />
                        </div>
                        <div>
                          <label htmlFor="mtc-notice" className="text-xs text-[#4B5563] font-medium block mb-1.5">Thông báo nhanh ngoài cổng game</label>
                          <input id="mtc-notice" name="notice" type="text" defaultValue={mtcGameConfig.notice || ''} className={inputCls} />
                        </div>
                      </div>
                      <button type="submit" className="btn-royal-primary rounded-lg !min-h-[36px] text-xs sm:text-sm cursor-pointer">
                        <Save size={14} aria-hidden="true" /> Lưu cấu hình
                      </button>
                    </div>
                  </form>

                  <div className={panelCls}>
                    <div className="px-5 py-3.5 border-b border-[#E2E6ED] bg-[#F6F7F9] flex items-center justify-between">
                      <h4 className="text-sm font-semibold text-[#0D1117] flex items-center gap-2">
                        <History size={15} className="text-[#0A58CA]" aria-hidden="true" /> Lịch sử nạp ví game Mộng Thiên Cửu H5
                      </h4>
                      <span className="text-xs tabular-nums text-[#4B5563] font-medium">
                        Tổng: {transactionsDb.filter(t => t.type === 'mtc_game_topup').length} đơn
                      </span>
                    </div>
                    <div className="overflow-x-auto max-h-[360px] custom-scrollbar">
                      <div className="md:hidden divide-y divide-[#EEF1F5]">
                        {transactionsDb.filter(t => t.type === 'mtc_game_topup').length === 0 ? (
                          <div className="p-6 text-center text-xs text-[#6B7280]">Chưa có đơn nạp Mộng Thiên Cửu H5 nào.</div>
                        ) : transactionsDb.filter(t => t.type === 'mtc_game_topup').map((tx, idx) => (
                          <div key={idx} className="bg-white px-3.5 py-3 flex items-center justify-between gap-2.5 text-xs">
                            <div className="min-w-0">
                              <p className="font-semibold text-[#0D1117] truncate">
                                {tx.user} <span className="text-[#D9820B] tabular-nums font-semibold">#{tx.id}</span>
                              </p>
                              <p className="text-[#4B5563] truncate mt-0.5">{tx.action}</p>
                              <p className="text-[11px] tabular-nums text-[#6B7280] mt-0.5">{tx.date}</p>
                            </div>
                            <span className="shrink-0 tabular-nums font-bold text-[#0D8A5E]">
                              {new Intl.NumberFormat('vi-VN').format(tx.amount)}đ
                            </span>
                          </div>
                        ))}
                      </div>
                      <div className="hidden md:block">
                      <table className="w-full text-left text-xs min-w-[600px] border-collapse">
                        <thead className={tableHeaderCls}>
                          <tr>
                            <th className="p-3.5 font-semibold">Mã đơn</th>
                            <th className="p-3.5 font-semibold">Khách Web</th>
                            <th className="p-3.5 font-semibold">Chi tiết gói</th>
                            <th className="p-3.5 font-semibold">Thời gian</th>
                            <th className="p-3.5 font-semibold text-right">Số tiền</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EEF1F5]">
                          {transactionsDb.filter(t => t.type === 'mtc_game_topup').length === 0 ? (
                            <tr><td colSpan="5" className="p-6 text-center text-[#6B7280]">Chưa có đơn nạp Mộng Thiên Cửu H5 nào.</td></tr>
                          ) : transactionsDb.filter(t => t.type === 'mtc_game_topup').map((tx, idx) => (
                            <tr key={idx} className="bg-white hover:bg-[#F6F7F9] transition-colors duration-150">
                              <td className="p-3.5 tabular-nums text-[#D9820B] font-semibold">{tx.id}</td>
                              <td className="p-3.5 font-semibold text-[#0D1117]">{tx.user}</td>
                              <td className="p-3.5 text-[#4B5563]">{tx.action}</td>
                              <td className="p-3.5 tabular-nums text-[#6B7280]">{tx.date}</td>
                              <td className="p-3.5 text-right tabular-nums font-semibold text-[#0D8A5E]">
                                {new Intl.NumberFormat('vi-VN').format(tx.amount)}đ
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* --- ADMIN MODALS (8 MODALS) --- */}

      {/* 1. MODAL DUYỆT LỆNH NẠP */}
      {approveDepositModal && (
        <div className={modalBackdropCls}>
          <div className={`${modalShellCls} w-full max-w-sm max-h-[90dvh]`}>
            <div className={modalHeaderCls}>
              <h3 className="text-base font-semibold text-[#0D1117] flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#0D8A5E]" aria-hidden="true" /> Duyệt lệnh nạp
              </h3>
              <button type="button" aria-label="Đóng" onClick={() => setApproveDepositModal(null)} className={modalCloseBtnCls}>
                <X size={18} />
              </button>
            </div>
            <div className="p-4 sm:p-5 space-y-4 flex-1 overflow-y-auto custom-scrollbar">
              <div className="text-xs sm:text-sm text-[#4B5563] bg-[#F6F7F9] border border-[#E2E6ED] p-3.5 rounded-xl space-y-1">
                <p>Khách: <strong className="text-[#0D1117]">{approveDepositModal.user}</strong></p>
                <p>Số tiền báo: <strong className="text-[#0D8A5E] tabular-nums">{new Intl.NumberFormat('vi-VN').format(approveDepositModal.amount)}đ</strong></p>
                {approveDepositModal.bonusAmount > 0 && (
                  <p className="text-[#8A4B00] tabular-nums font-medium">Khuyến mãi voucher: +{new Intl.NumberFormat('vi-VN').format(approveDepositModal.bonusAmount)}đ</p>
                )}
              </div>

              <form onSubmit={async (e) => {
                e.preventDefault();
                if (isProcessingActionRef.current) return;
                isProcessingActionRef.current = true;
                try {
                  const finalAmount = parseInt(e.target.finalAmount.value);
                  const bonusSpins = parseInt(e.target.bonusSpins.value || 0);
                  const targetModal = approveDepositModal;
                  setApproveDepositModal(null);

                  const { data: userToUpdate } = await supabase.from('users').select('id, name, phone, email, balance, spins, rentFund, role, is_trusted, is_cccd_verified, is_email_verified, avatar_url, last_active, is_locked, cccd_number, created_at').eq('id', targetModal.userId).single();
                  if (!userToUpdate) {
                    showToast("Lỗi: Không tìm thấy khách hàng!", "error");
                    return;
                  }

                  const newBalance = userToUpdate.balance + finalAmount;
                  const newSpins = (userToUpdate.spins || 0) + bonusSpins;

                  const { error: userError } = await supabase
                    .from('users')
                    .update({ balance: newBalance, spins: newSpins })
                    .eq('id', targetModal.userId);

                  if (userError) {
                    showToast("Lỗi hệ thống khi cộng tiền: " + userError.message, 'error');
                    return;
                  }

                  await supabase
                    .from('deposit_requests')
                    .update({ status: 'Thành công' })
                    .eq('id', targetModal.id);

                  setDepositRequests(depositRequests.map(req => req.id === targetModal.id ? { ...req, status: 'Thành công' } : req));

                  const newTx = {
                    id: `TX_WEB_${Date.now()}`,
                    user: userToUpdate.name || userToUpdate.phone || 'Khách Vô Danh',
                    action: `Nạp tiền (Duyệt qua Web)`,
                    amount: -Math.abs(finalAmount),
                    date: new Date().toLocaleDateString('vi-VN') + ' ' + new Date().toLocaleTimeString('vi-VN'),
                    status: 'Thành công',
                    type: 'deposit_manual',
                    accDetails: { balanceAfter: newBalance, fundAfter: userToUpdate.rentFund || 0 }
                  };
                  await supabase.from('transactions').insert([newTx]);
                  setTransactionsDb(prev => [newTx, ...prev]);

                  const updatedUsers = usersDb.map(u =>
                    u.id === targetModal.userId ? { ...u, balance: newBalance, spins: newSpins } : u
                  );
                  setUsersDb(updatedUsers);

                  if (currentUser && currentUser?.id === targetModal.userId) {
                    setCurrentUser({ ...currentUser, balance: newBalance, spins: newSpins });
                  }
                  if (userToUpdate && userToUpdate.email) {
                    sendDepositSuccessEmail(userToUpdate.email, userToUpdate.name, finalAmount);
                  }

                  supabase.functions.invoke('telegram-bot', {
                    body: { type: 'web_approved', requestId: targetModal.id }
                  }).catch(err => console.error("Lỗi cập nhật Telegram:", err));

                  showToast(`Đã cộng ${new Intl.NumberFormat('vi-VN').format(finalAmount)}đ và ${bonusSpins} lượt quay!`);
                } finally { isProcessingActionRef.current = false; }
              }} className="space-y-4">
                <div>
                  <label htmlFor="approve-final-amount" className="text-xs text-[#4B5563] font-medium block mb-1.5">Số tiền thực cộng (VNĐ)</label>
                  <input id="approve-final-amount" name="finalAmount" type="number" defaultValue={approveDepositModal.amount + (approveDepositModal.bonusAmount || 0)} className={`${inputCls} text-[#0D8A5E] tabular-nums font-semibold`} required />
                </div>
                <div>
                  <label htmlFor="approve-bonus-spins" className="text-xs text-[#4B5563] font-medium block mb-1.5">Thưởng thêm lượt quay (Tự động + Voucher)</label>
                  <input id="approve-bonus-spins" name="bonusSpins" type="number" defaultValue={Math.floor(approveDepositModal.amount / depositBonusConfig.minAmount) * depositBonusConfig.bonusSpins + (approveDepositModal.voucherSpins || 0)} className={`${inputCls} text-[#D9820B] tabular-nums font-semibold`} />
                  <p className="text-[11px] text-[#6B7280] mt-1.5">
                    Gợi ý: Mốc nạp tặng {Math.floor(approveDepositModal.amount / depositBonusConfig.minAmount) * depositBonusConfig.bonusSpins} lượt
                    {approveDepositModal.voucherSpins > 0 ? ` + Voucher tặng ${approveDepositModal.voucherSpins} lượt` : ''}.
                  </p>
                </div>

                <div className="flex gap-2.5 pt-3 border-t border-[#E2E6ED]">
                  <button type="button" onClick={() => setApproveDepositModal(null)} className="w-1/3 btn-surface-secondary rounded-lg !min-h-[38px] !px-3 whitespace-nowrap text-xs sm:text-sm cursor-pointer">Hủy</button>
                  <button type="submit" className={`w-2/3 ${emeraldBtnCls} !min-h-[38px] !px-3 whitespace-nowrap text-xs sm:text-sm cursor-pointer`}>Xác nhận cộng</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* 2. MODAL SỬA THỜI GIAN & CHỐT CỌC THUÊ */}
      {editRentModal && (() => {
        const depositHeld = Number(editRentModal.req?.info?.depositAmount) || 0;
        const parsedPenaltyInput = parseInt(rentPenaltyInput || '0', 10) || 0;
        const previewPenalty = Math.min(depositHeld, Math.max(0, parsedPenaltyInput));
        const previewRefund = Math.max(0, depositHeld - previewPenalty);

        const targetUserId = editRentModal.req?.userId;
        const userRentTimestamps = regularRentRequests
          .filter((r) => r.userId === targetUserId && r.status !== 'Từ chối')
          .map((r) => Math.max(
            getRecordTime(r),
            Number(r.info?.settledAt) || 0,
            (r.id === editRentModal.req?.id && editRentModal.acc?.rentedUntil) ? Number(editRentModal.acc.rentedUntil) : 0
          ))
          .filter((ts) => ts > 0);
        const lastRentTs = userRentTimestamps.length > 0
          ? Math.max(...userRentTimestamps)
          : (getRecordTime(editRentModal.req) || Date.now());
        const FIVE_DAYS_MS = 5 * 24 * 60 * 60 * 1000;
        const refundEligibleAt = lastRentTs + FIVE_DAYS_MS;
        const isEligibleForRefund = Date.now() >= refundEligibleAt;
        const refundEligibleLabel = new Date(refundEligibleAt).toLocaleString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
        });

        return (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-4 bg-[#0D1117]/60">
          <div className={`${modalShellCls} w-full max-w-md max-h-[90dvh]`}>
            <div className={modalHeaderCls}>
              <h3 className="text-base font-semibold text-[#0D1117] flex items-center gap-2">
                <Clock size={16} className="text-[#0A58CA]" aria-hidden="true" /> Quản lý phiên thuê &amp; Tiền cọc
              </h3>
              <button type="button" aria-label="Đóng" onClick={() => setEditRentModal(null)} className={modalCloseBtnCls}>
                <X size={18} />
              </button>
            </div>
            <div className="p-4 sm:p-5 space-y-4 flex-1 overflow-y-auto custom-scrollbar">
              <div className="text-xs sm:text-sm bg-[#F6F7F9] border border-[#E2E6ED] p-3.5 rounded-xl space-y-1">
                <p className="text-[#4B5563]">Khách thuê: <strong className="text-[#0D1117]">{editRentModal.req.user}</strong></p>
                <p className="text-[#4B5563]">Nick mã: <strong className="text-[#0D1117] tabular-nums">#{editRentModal.req.accCode}</strong></p>
                <p className="text-[#4B5563]">Tiền cọc đang giữ: <strong className="text-[#8A4B00] tabular-nums">{new Intl.NumberFormat('vi-VN').format(depositHeld)}đ</strong></p>
              </div>
              <form onSubmit={async (e) => {
                e.preventDefault();
                if (isProcessingActionRef.current) return;
                isProcessingActionRef.current = true;
                try {
                  const action = rentModalAction;
                  const targetModal = editRentModal;
                  const rawPenalty = parseInt(e.target.penaltyAmount?.value || rentPenaltyInput || '0', 10) || 0;
                  const penaltyReason = (e.target.penaltyReason?.value || '').trim();
                  const addHours = parseInt(e.target.addHours?.value || '0', 10) || 0;
                  const addMins = parseInt(e.target.addMins?.value || '0', 10) || 0;
                  setEditRentModal(null);

                  if (action === 'stop') {
                    const acc = targetModal.acc;
                    const currentReq = targetModal.req;

                    const { data: targetUser } = await supabase.from('users').select('id, name, phone, email, balance, spins, rentFund, role, is_trusted, is_cccd_verified, is_email_verified, avatar_url, last_active, is_locked, cccd_number, created_at').eq('id', currentReq.userId).single();
                    if (!targetUser) return showToast("Lỗi: Không tìm thấy data khách hàng để hoàn/trừ cọc!", "error");

                    const rawInfo = typeof currentReq.info === 'string'
                      ? (() => { try { return JSON.parse(currentReq.info); } catch { return {}; } })()
                      : (currentReq.info || {});
                    const reqDeposit = Number(rawInfo.depositAmount) || 0;
                    const penaltyAmount = Math.min(reqDeposit, Math.max(0, rawPenalty));
                    const refundAmount = Math.max(0, reqDeposit - penaltyAmount);
                    const updatedInfo = {
                      ...rawInfo,
                      penaltyAmount,
                      penaltyReason,
                      refundedDeposit: refundAmount,
                      settledAt: Date.now()
                    };

                    if (acc?.id) {
                      await supabase.from('accounts').update({ rentedUntil: null, rentStartedAt: null, currentRenterId: null }).eq('id', acc.id);
                    }
                    await supabase.from('rent_requests').update({ status: 'Đã trả acc', info: updatedInfo }).eq('id', currentReq.id);

                    const newBalance = targetUser.balance + refundAmount;
                    if (refundAmount > 0) {
                      await supabase.from('users').update({ balance: newBalance }).eq('id', targetUser.id);
                    }

                    const newTxs = [];
                    if (refundAmount > 0) {
                      newTxs.push({
                        id: `TX${Date.now()}1`, user: targetUser.name,
                        action: `Hoàn cọc thuê nick #${currentReq.accCode}${penaltyAmount > 0 ? ' (sau trừ phạt)' : ''}`,
                        amount: -refundAmount,
                        date: new Date().toLocaleDateString('vi-VN') + ' ' + new Date().toLocaleTimeString('vi-VN'),
                        status: 'Thành công', type: 'deposit_refund',
                        accDetails: { balanceAfter: newBalance, fundAfter: targetUser.rentFund || 0, penaltyAmount, penaltyReason }
                      });
                    }
                    if (penaltyAmount > 0) {
                      newTxs.push({
                        id: `TX${Date.now()}2`, user: targetUser.name,
                        action: `Phạt cọc thuê nick #${currentReq.accCode}${penaltyReason ? ` (${penaltyReason})` : ''}`,
                        amount: penaltyAmount,
                        date: new Date().toLocaleDateString('vi-VN') + ' ' + new Date().toLocaleTimeString('vi-VN'),
                        status: 'Đã trừ cọc', type: 'deposit_penalty',
                        accDetails: { balanceAfter: newBalance, fundAfter: targetUser.rentFund || 0, depositHeld: reqDeposit, penaltyReason }
                      });
                    }
                    if (newTxs.length > 0) {
                      await supabase.from('transactions').insert(newTxs);
                      setTransactionsDb(prev => [...newTxs, ...prev]);
                    }

                    if (currentUser?.id && targetUser.id) {
                      const summaryMsg = penaltyAmount > 0
                        ? `Phiên thuê nick #${currentReq.accCode} đã kết thúc. Phạt cọc ${new Intl.NumberFormat('vi-VN').format(penaltyAmount)}đ${penaltyReason ? ` (Lý do: ${penaltyReason})` : ''}, hoàn lại ${new Intl.NumberFormat('vi-VN').format(refundAmount)}đ vào ví.`
                        : `Phiên thuê nick #${currentReq.accCode} đã kết thúc. Tài khoản nguyên vẹn, đã hoàn đủ ${new Intl.NumberFormat('vi-VN').format(refundAmount)}đ tiền cọc vào ví của bạn.`;
                      await supabase.from('messages').insert([{
                        id: `MSG${Date.now()}`,
                        senderId: currentUser.id,
                        receiverId: targetUser.id,
                        content: summaryMsg,
                        timestamp: Date.now(),
                        isRead: false
                      }]);
                    }

                    if (acc?.id) {
                      setAccountsDb(accountsDb.map(a => a.id === acc.id ? { ...a, rentedUntil: null, currentRenterId: null, rentStartedAt: null } : a));
                    }
                    setRentRequests(rentRequests.map(r => r.id === currentReq.id ? { ...r, status: 'Đã trả acc', info: updatedInfo } : r));
                    setUsersDb(usersDb.map(u => u.id === targetUser.id ? { ...u, balance: newBalance } : u));

                    if (currentUser.id === targetUser.id) {
                      setCurrentUser({ ...currentUser, balance: newBalance });
                    }

                    showToast(
                      penaltyAmount > 0
                        ? `Đã chốt phiên! Phạt cọc ${new Intl.NumberFormat('vi-VN').format(penaltyAmount)}đ, hoàn ${new Intl.NumberFormat('vi-VN').format(refundAmount)}đ.`
                        : `Đã kết thúc phiên thuê${refundAmount > 0 ? ` & hoàn đủ ${new Intl.NumberFormat('vi-VN').format(refundAmount)}đ tiền cọc` : ''}!`
                    );
                  } else if (targetModal.acc?.id) {
                    const extraMs = (addHours * 3600000) + (addMins * 60000);
                    const newRentedUntil = (targetModal.acc.rentedUntil || Date.now()) + extraMs;

                    await supabase.from('accounts').update({ rentedUntil: newRentedUntil }).eq('id', targetModal.acc.id);

                    setAccountsDb(accountsDb.map(a => a.id === targetModal.acc.id ? { ...a, rentedUntil: newRentedUntil } : a));
                    showToast(`Đã cộng thêm ${addHours} giờ ${addMins} phút vào thời gian thuê!`);
                  }
                } catch (e) { console.error(e); } finally { isProcessingActionRef.current = false; }
              }} className="space-y-4">
                <div>
                  <label htmlFor="rent-action-type" className="text-xs text-[#4B5563] font-medium block mb-1.5">Hành động</label>
                  <select
                    id="rent-action-type"
                    name="actionType"
                    value={rentModalAction}
                    onChange={(e) => setRentModalAction(e.target.value)}
                    className={`${inputCls} font-medium`}
                  >
                    {editRentModal.acc?.id && (
                      <option value="add">Thuê tiếp (Cộng thêm thời gian)</option>
                    )}
                    <option value="stop">Kết thúc phiên thuê &amp; Hoàn/Phạt cọc</option>
                  </select>
                </div>

                {rentModalAction === 'add' && editRentModal.acc?.id && (
                  <div id="timeInputGroup" className="flex gap-3">
                    <div className="flex-1">
                      <label htmlFor="rent-add-hours" className="text-xs text-[#4B5563] font-medium block mb-1.5">Cộng thêm giờ</label>
                      <input id="rent-add-hours" name="addHours" type="number" defaultValue="0" min="-24" max="24" className={`${inputCls} tabular-nums`} />
                    </div>
                    <div className="flex-1">
                      <label htmlFor="rent-add-mins" className="text-xs text-[#4B5563] font-medium block mb-1.5">Cộng thêm phút</label>
                      <input id="rent-add-mins" name="addMins" type="number" defaultValue="0" min="-60" max="60" className={`${inputCls} tabular-nums`} />
                    </div>
                  </div>
                )}

                {rentModalAction === 'stop' && depositHeld > 0 && (
                  <>
                    <div className={`p-3 rounded-xl border text-xs leading-relaxed ${isEligibleForRefund ? 'bg-[#EAF8F2] border-[#A7F3D0] text-[#065F46]' : 'bg-[#FEF6E6] border-[#FDE68A] text-[#8A4B00]'}`}>
                      {isEligibleForRefund ? (
                        <span><strong>Chính sách 5 ngày:</strong> Đã đủ 5 ngày kể từ lần thuê cuối cùng — có thể hoàn cọc nếu tài khoản nguyên vẹn.</span>
                      ) : (
                        <span><strong>Chính sách 5 ngày:</strong> Chưa đủ 5 ngày kể từ lần thuê cuối cùng của khách (đủ hạn hoàn cọc từ <strong className="tabular-nums">{refundEligibleLabel}</strong>). Bạn vẫn có thể chốt ngay nếu cần phạt cọc vi phạm.</span>
                      )}
                    </div>
                    <div className="bg-[#FEF2F2] border border-[#FECACA] p-3.5 rounded-xl space-y-3">
                    <div>
                      <label htmlFor="rent-penalty-amount" className="text-xs text-[#C81B3A] font-semibold block mb-1.5">
                        Phạt cọc theo giá thị trường (VNĐ, tối đa {new Intl.NumberFormat('vi-VN').format(depositHeld)}đ)
                      </label>
                      <input
                        id="rent-penalty-amount"
                        name="penaltyAmount"
                        type="number"
                        min="0"
                        max={depositHeld}
                        step="10000"
                        value={rentPenaltyInput}
                        onChange={(e) => setRentPenaltyInput(e.target.value)}
                        className={`${inputCls} text-[#C81B3A] tabular-nums font-semibold`}
                      />
                    </div>
                    <div>
                      <label htmlFor="rent-penalty-reason" className="text-xs text-[#4B5563] font-medium block mb-1.5">
                        Lý do phạt cọc (bỏ trống nếu hoàn đủ)
                      </label>
                      <input
                        id="rent-penalty-reason"
                        name="penaltyReason"
                        placeholder="VD: Dùng hack PMT3 hoặc làm mất tài nguyên acc…"
                        className={inputCls}
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#FECACA] text-xs tabular-nums">
                      <span className="text-[#C81B3A] font-semibold">
                        Phạt giữ lại: {new Intl.NumberFormat('vi-VN').format(previewPenalty)}đ
                      </span>
                      <span className="text-[#065F46] font-semibold">
                        Hoàn ví khách: {new Intl.NumberFormat('vi-VN').format(previewRefund)}đ
                      </span>
                    </div>
                  </div>
                  </>
                )}

                <div className="flex gap-2.5 pt-3 border-t border-[#E2E6ED]">
                  <button type="button" onClick={() => setEditRentModal(null)} className="w-1/3 btn-surface-secondary rounded-lg !min-h-[38px] text-sm cursor-pointer">Hủy</button>
                  <button type="submit" className="w-2/3 btn-royal-primary rounded-lg !min-h-[38px] text-sm cursor-pointer">Xác nhận lưu</button>
                </div>
              </form>
            </div>
          </div>
        </div>
        );
      })()}

      {/* 3. MODAL SỬA KHÁCH HÀNG */}
      {showUserModal && (
        <div className={modalBackdropCls}>
          <div className={`${modalShellCls} w-full max-w-md max-h-[90dvh]`}>
            <div className={modalHeaderCls}>
              <div className="flex items-center flex-wrap gap-2 min-w-0">
                <h3 className="text-sm sm:text-base font-semibold text-[#0D1117] flex items-center gap-2">
                  <User size={16} className="text-[#0A58CA] shrink-0" aria-hidden="true" /> Thông tin khách hàng
                </h3>
                {editingUser && (
                  <button
                    type="button"
                    onClick={() => { setShowUserModal(false); setActiveChatUser(editingUser); setAdminTab('messages'); setTimeout(() => chatMessagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100); }}
                    className="btn-surface-secondary rounded-lg !min-h-[28px] !px-2.5 !py-1 text-xs whitespace-nowrap shrink-0 cursor-pointer"
                    title="Nhắn tin cho khách này"
                  >
                    <MessageCircle size={12} aria-hidden="true" /> Nhắn tin
                  </button>
                )}
              </div>
              <button type="button" aria-label="Đóng" onClick={() => setShowUserModal(false)} className={modalCloseBtnCls}>
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-5">
              <form onSubmit={handleSaveUser} className="space-y-4">
                <div>
                  <label htmlFor="user-edit-name" className="text-xs text-[#4B5563] font-medium block mb-1.5">Tên</label>
                  <input id="user-edit-name" name="name" defaultValue={editingUser?.name} className={inputCls} required />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="user-edit-phone" className="text-xs text-[#4B5563] font-medium block mb-1.5">Số ĐT</label>
                    <input id="user-edit-phone" name="phone" type="tel" pattern="[0-9]{10,11}" maxLength="11" onInput={enforceNumberInput} defaultValue={editingUser?.phone} className={`${inputCls} tabular-nums`} title="Nhập 10-11 số" required />
                  </div>
                  <div>
                    <label htmlFor="user-edit-pass" className="text-xs text-[#4B5563] font-medium block mb-1.5">Mật khẩu (Bảo mật)</label>
                    <input id="user-edit-pass" type="password" disabled value="********" className="w-full h-9 px-3 input-light bg-[#EEF1F5] opacity-70 text-sm text-[#6B7280] cursor-not-allowed" title="Chuẩn bảo mật: Admin không thể xem hoặc sửa mật khẩu của khách" />
                  </div>
                </div>
                <div>
                  <label htmlFor="user-edit-email" className="text-xs text-[#4B5563] font-medium block mb-1.5">Email</label>
                  <input id="user-edit-email" name="email" defaultValue={editingUser?.email} className={inputCls} required />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 bg-[#F6F7F9] p-3.5 rounded-xl border border-[#E2E6ED]">
                  <div>
                    <label htmlFor="user-edit-balance" className="text-[11px] text-[#0D8A5E] font-semibold block mb-1">Số dư (VNĐ)</label>
                    <input id="user-edit-balance" name="balance" type="number" defaultValue={editingUser?.balance} className="w-full h-8 px-2 input-light text-[#0D8A5E] tabular-nums font-semibold text-xs" required />
                  </div>
                  <div>
                    <label htmlFor="user-edit-spins" className="text-[11px] text-[#D9820B] font-semibold block mb-1">Lượt quay</label>
                    <input id="user-edit-spins" name="spins" type="number" defaultValue={editingUser?.spins || 0} className="w-full h-8 px-2 input-light text-[#D9820B] tabular-nums font-semibold text-xs" required />
                  </div>
                  <div>
                    <label htmlFor="user-edit-role" className="text-[11px] text-[#0A58CA] font-semibold block mb-1">Quyền</label>
                    <select id="user-edit-role" name="role" defaultValue={editingUser?.role} className="w-full h-8 px-2 input-light text-[#0A58CA] font-semibold text-xs">
                      <option value="user">User</option>
                      <option value="admin">Admin</option>
                    </select>
                  </div>
                  <div className="sm:col-span-3 mt-1 border-t border-[#E2E6ED] pt-2.5">
                    <label className="flex items-center gap-2.5 p-2.5 bg-[#EAF8F2] border border-[#A7F3D0] rounded-lg cursor-pointer hover:bg-[#D1FAE5]/60 transition-colors duration-150">
                      <input type="checkbox" name="is_trusted" defaultChecked={editingUser?.is_trusted} className="w-4 h-4 accent-[#0D8A5E] cursor-pointer" />
                      <span className="text-xs font-semibold text-[#0D8A5E]">Đánh dấu là Khách Quen (Ưu tiên hỗ trợ)</span>
                    </label>
                  </div>
                </div>
                <div className="flex gap-2.5 pt-3 border-t border-[#E2E6ED] sticky bottom-0 bg-white pb-1">
                  <button type="button" onClick={() => setShowUserModal(false)} className="w-1/3 btn-surface-secondary rounded-lg !min-h-[38px] !px-3 whitespace-nowrap text-sm cursor-pointer">Đóng</button>
                  <button type="submit" className="w-2/3 btn-royal-primary rounded-lg !min-h-[38px] !px-3 whitespace-nowrap text-sm cursor-pointer">Lưu thay đổi</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* 4. MODAL ĐĂNG BÁN / SỬA NICK */}
      {showAccModal && (
        <div className={modalBackdropCls}>
          <div className={`${modalShellCls} w-full max-w-3xl max-h-[90dvh]`}>
            <div className={modalHeaderCls}>
              <h3 className="text-base font-semibold text-[#0D1117] flex items-center gap-2">
                <Gamepad2 size={16} className="text-[#0A58CA]" aria-hidden="true" /> {editingAccount ? 'Chỉnh sửa Nick' : 'Đăng bán Nick mới'}
              </h3>
              <button type="button" aria-label="Đóng" onClick={() => setShowAccModal(false)} className={modalCloseBtnCls}>
                <X size={18} />
              </button>
            </div>
            <div className="p-4 sm:p-5 overflow-y-auto custom-scrollbar flex-1">
              <form onSubmit={handleSaveAccount} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="acc-game" className="text-xs text-[#4B5563] font-medium block mb-1.5">Tên game</label>
                  <select
                    id="acc-game"
                    name="game"
                    value={accGameSelection}
                    onChange={(e) => handleAccGameChange(e.target.value)}
                    className={`${inputCls} font-medium cursor-pointer`}
                    required
                  >
                    <option value="" disabled>-- Chọn game --</option>
                    {accGameOptions.map((opt) => (
                      <option key={opt.name} value={opt.name}>{opt.name}</option>
                    ))}
                    <option value={CUSTOM_GAME_OPTION}>+ Nhập tên game khác…</option>
                  </select>
                  {accGameSelection === CUSTOM_GAME_OPTION && (
                    <input
                      id="acc-game-custom"
                      name="customGame"
                      value={accCustomGameName}
                      onChange={(e) => setAccCustomGameName(e.target.value)}
                      placeholder="Nhập tên game mới…"
                      className={`${inputCls} mt-2`}
                      required
                    />
                  )}
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label htmlFor="acc-game-avatar" className="text-xs text-[#4B5563] font-medium">Avatar game</label>
                    {isPresetGameAvatar(adminAccGameAvatar) ? (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#EAF8F2] text-[#065F46] border border-[#A7F3D0]">
                        Tự động lấy ảnh game
                      </span>
                    ) : (
                      <span className="text-[11px] text-[#6B7280] font-medium">Không bắt buộc</span>
                    )}
                  </div>
                  <div className="flex gap-2.5 items-center">
                    {adminAccGameAvatar && (
                      <img
                        src={adminAccGameAvatar}
                        alt="Game Avatar"
                        className="w-10 h-10 rounded-lg object-cover border border-[#E2E6ED] shrink-0"
                      />
                    )}
                    <input id="acc-game-avatar" type="file" accept="image/*" onChange={handleAccGameAvatarUpload} className="w-full h-10 px-2 py-2 input-light text-xs" />
                  </div>
                </div>
                <div>
                  <label htmlFor="acc-code" className="text-xs text-[#4B5563] font-medium block mb-1.5">Mã nick</label>
                  <input id="acc-code" name="code" defaultValue={editingAccount?.code} placeholder="VD: 12345" className={`${inputCls}`} required />
                </div>
                <div>
                  <label htmlFor="acc-stock" className="text-xs text-[#4B5563] font-medium block mb-1.5">Số lượng tồn kho</label>
                  <input id="acc-stock" name="stock" type="number" min="0" defaultValue={editingAccount?.stock !== undefined ? editingAccount.stock : 1} placeholder="VD: 1" className={`${inputCls} text-[#0D8A5E] tabular-nums font-semibold`} required />
                </div>

                <div className="md:col-span-2">
                  <label htmlFor="acc-tier" className="text-xs text-[#4B5563] font-medium block mb-1.5">Phân loại đẳng cấp (Tier)</label>
                  <select id="acc-tier" name="tier" defaultValue={editingAccount?.tier || 'VIP'} className={`${inputCls} font-medium`}>
                    <option value="VIP">Tài khoản VIP (Thường)</option>
                    <option value="SVIP">Tài khoản SUPER VIP (Cao cấp)</option>
                    <option value="ULVIP">Tài khoản ULTRA VIP (Đỉnh cao)</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label htmlFor="acc-title" className="text-xs text-[#4B5563] font-medium block mb-1.5">Tiêu đề</label>
                  <textarea id="acc-title" name="title" defaultValue={editingAccount?.title} placeholder={"Đột Kích Mã 02\n(Chuyên Zombie & C4)"} rows="2" className={`${textareaCls} resize-none`} required></textarea>
                </div>
                <div className="md:col-span-2 flex flex-col sm:flex-row gap-3.5">
                  <label className="flex-1 flex items-center gap-3 p-3 bg-[#FEF6E6] border border-[#FDE68A] rounded-xl cursor-pointer hover:bg-[#FEF3C7]/60 transition-colors duration-150">
                    <input type="checkbox" name="isFeatured" defaultChecked={getGameInfo(editingAccount?.game).isFeatured || false} className="w-4 h-4 accent-[#D9820B] cursor-pointer" />
                    <span className="text-xs sm:text-sm font-semibold text-[#8A4B00]">Dịch vụ nổi bật</span>
                  </label>
                  <div className="flex-1 flex flex-col gap-2 p-3 bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl">
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input type="checkbox" name="allowQuantity" defaultChecked={getGameInfo(editingAccount?.game).allowQuantity || false} className="w-4 h-4 accent-[#0A58CA] cursor-pointer" />
                      <div className="flex flex-col">
                        <span className="text-xs sm:text-sm font-semibold text-[#0A58CA]">Cho phép mua nhiều</span>
                        <span className="text-[11px] text-[#4B5563]">Khách tự điền số lượng mua</span>
                      </div>
                    </label>
                    <div className="flex items-center justify-between gap-2 border-t border-[#BFDBFE] pt-2">
                      <label htmlFor="acc-max-qty" className="text-[11px] font-medium text-[#4B5563]">Giới hạn 1 lần mua:</label>
                      <input id="acc-max-qty" type="number" name="maxQuantityPerOrder" min="0" defaultValue={getGameInfo(editingAccount?.game).maxQuantityPerOrder || 0} placeholder="0 = Tối đa" className="w-24 h-8 px-2 input-light text-xs tabular-nums font-semibold text-center" />
                    </div>
                  </div>
                </div>
                <div className="md:col-span-2">
                  <label htmlFor="acc-tags" className="text-xs text-[#4B5563] font-medium block mb-1.5">Tags nổi bật (Cách bằng dấu phẩy)</label>
                  <input id="acc-tags" name="tags" defaultValue={Array.isArray(editingAccount?.tags) ? editingAccount.tags.join(', ') : (editingAccount?.tags || '')} placeholder="VD: Rank Cao Thủ, Trắng TT, 120 Skin…" className={inputCls} required />
                </div>

                {/* UPLOAD ẢNH */}
                <div className="md:col-span-2 bg-[#F6F7F9] p-4 rounded-xl border border-[#E2E6ED] space-y-3.5">
                  <h4 className="text-sm font-semibold text-[#0D1117] flex items-center gap-2"><Upload size={14} className="text-[#0A58CA]" aria-hidden="true" /> Quản lý hình ảnh</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="border border-dashed border-[#CBD5E1] rounded-xl p-3.5 text-center hover:bg-white transition-colors duration-150 relative group bg-white">
                      <input type="file" aria-label="Tải ảnh bìa chính" accept="image/*" onChange={(e) => handleFileUpload(e, true)} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" />
                      {adminCoverImage ? (
                        <div className="relative">
                          <img src={adminCoverImage} alt="Cover" className="w-full h-32 object-cover rounded-lg mb-2" />
                          <div className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-xs font-semibold transition-opacity duration-150 rounded-lg">Đổi ảnh khác</div>
                        </div>
                      ) : (
                        <div className="h-32 flex flex-col items-center justify-center text-[#6B7280] mb-2 bg-[#F6F7F9] rounded-lg">
                          <ImageIcon size={24} className="mb-1.5" aria-hidden="true" />
                          <span className="text-xs">Bấm để tải ảnh bìa lên</span>
                        </div>
                      )}
                      <span className="text-xs font-semibold text-[#0A58CA] bg-[#EFF6FF] px-2.5 py-1 rounded-md border border-[#BFDBFE] inline-block">Ảnh bìa chính (1 ảnh)</span>
                    </div>
                    <div className="border border-dashed border-[#CBD5E1] rounded-xl p-3.5 text-center hover:bg-white transition-colors duration-150 relative bg-white">
                      <input type="file" aria-label="Tải nhiều ảnh phụ" accept="image/*" multiple onChange={(e) => handleFileUpload(e, false)} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" title="Tải ảnh phụ" />
                      {adminDetailImages.length > 0 ? (
                        <div className="flex gap-2 h-32 overflow-x-auto custom-scrollbar mb-2 relative z-20 pb-2">
                          {adminDetailImages.map((img, i) => (
                            <div key={i} className="relative flex-shrink-0 w-32 h-full group">
                              <img src={img} alt={`Detail ${i + 1}`} className="w-full h-full object-cover rounded-lg" />
                              <button type="button" aria-label={`Xóa ảnh phụ ${i + 1}`} onClick={() => setAdminDetailImages(adminDetailImages.filter((_, idx) => idx !== i))} className="absolute top-1 right-1 bg-[#C81B3A] text-white p-1.5 sm:p-1 rounded-full z-30 hover:bg-[#A61630] opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-150 cursor-pointer"><X size={12} /></button>
                            </div>
                          ))}
                          <div className="flex-shrink-0 w-20 h-full border border-dashed border-[#CBD5E1] rounded-lg flex items-center justify-center text-[#6B7280] pointer-events-none bg-[#F6F7F9]"><Plus size={20} aria-hidden="true" /></div>
                        </div>
                      ) : (
                        <div className="h-32 flex flex-col items-center justify-center text-[#6B7280] mb-2 bg-[#F6F7F9] rounded-lg">
                          <ImageIcon size={24} className="mb-1.5" aria-hidden="true" />
                          <span className="text-xs">Bấm để tải nhiều ảnh phụ</span>
                        </div>
                      )}
                      <span className="text-xs font-medium text-[#4B5563] bg-[#EEF1F5] px-2.5 py-1 rounded-md border border-[#E2E6ED] inline-block">Ảnh phụ (nhiều ảnh)</span>
                    </div>
                  </div>
                </div>

                <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="grid grid-cols-2 gap-3 bg-[#F6F7F9] p-4 rounded-xl border border-[#E2E6ED] h-fit">
                    <div>
                      <label htmlFor="acc-base-price" className="text-[11px] text-[#0D8A5E] font-semibold mb-1.5 flex items-center gap-1 whitespace-nowrap"><Wallet size={12} aria-hidden="true" /> Giá bán gốc</label>
                      <input
                        id="acc-base-price"
                        name="basePrice"
                        type="number"
                        value={adminBasePriceInput}
                        onChange={(e) => setAdminBasePriceInput(e.target.value)}
                        placeholder="500000"
                        className={`${inputCls} text-[#0D8A5E] tabular-nums font-semibold`}
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="acc-disc-price" className="text-[11px] text-[#C81B3A] font-semibold mb-1.5 flex items-center gap-1 whitespace-nowrap"><Wallet size={12} aria-hidden="true" /> Giá bán giảm</label>
                      <input
                        id="acc-disc-price"
                        name="discountedPrice"
                        type="number"
                        value={adminDiscountedPriceInput}
                        onChange={(e) => setAdminDiscountedPriceInput(e.target.value)}
                        placeholder="Giá giảm…"
                        className={`${inputCls} text-[#C81B3A] tabular-nums font-semibold`}
                      />
                    </div>
                    <div className="col-span-2 border-t border-[#E2E6ED] my-0.5" />
                    <div>
                      <label htmlFor="baseRentPriceInput" className="text-[11px] text-[#0A58CA] font-semibold mb-1.5 flex items-center gap-1 whitespace-nowrap"><Clock size={12} aria-hidden="true" /> Giá thuê/giờ</label>
                      <input id="baseRentPriceInput" name="baseRentPrice" type="number" defaultValue={editingAccount ? (editingAccount.oldRentPrice || editingAccount.rentPricePerHour) : 0} placeholder="10000" className={`${inputCls} text-[#0A58CA] tabular-nums font-semibold`} onChange={(e) => {
                        const baseVal = parseFloat(e.target.value) || 0;
                        const percentInput = document.getElementById('rentDiscountPercentInput');
                        const discountInput = document.getElementById('discountedRentPriceInput');
                        if (percentInput && discountInput) {
                          const percent = parseFloat(percentInput.value) || 0;
                          if (percent > 0 && baseVal > 0) {
                            discountInput.value = baseVal - Math.floor(baseVal * (percent / 100));
                          }
                        }
                      }} />
                    </div>
                    <div>
                      <label htmlFor="discountedRentPriceInput" className="text-[11px] text-[#C81B3A] font-semibold mb-1.5 flex items-center gap-1 whitespace-nowrap"><Clock size={12} aria-hidden="true" /> Giá thuê giảm</label>
                      <input id="discountedRentPriceInput" name="discountedRentPrice" type="number" defaultValue={editingAccount?.oldRentPrice ? editingAccount.rentPricePerHour : ''} placeholder="Giá giảm…" className={`${inputCls} text-[#C81B3A] tabular-nums font-semibold`} />
                    </div>
                    <div className="col-span-2 border-t border-[#E2E6ED] my-0.5" />
                    <div className="col-span-2">
                      <label htmlFor="rentDiscountPercentInput" className="text-[11px] text-[#C81B3A] font-semibold mb-1.5 flex items-center gap-1"><Wallet size={12} aria-hidden="true" /> Giảm giá các gói thuê chung (%)</label>
                      <input id="rentDiscountPercentInput" name="rentDiscountPercent" type="number" min="0" max="100" defaultValue={editingAccount?.rentDiscountPercent || ''} placeholder="VD: 10 (Giảm 10% mọi gói thuê)" className={`${inputCls} text-[#C81B3A] tabular-nums font-semibold`} onChange={(e) => {
                        const percent = parseFloat(e.target.value) || 0;
                        const baseInput = document.getElementById('baseRentPriceInput');
                        const discountInput = document.getElementById('discountedRentPriceInput');
                        if (baseInput && discountInput) {
                          const baseVal = parseFloat(baseInput.value) || 0;
                          if (percent > 0 && baseVal > 0) {
                            discountInput.value = baseVal - Math.floor(baseVal * (percent / 100));
                          } else if (percent === 0) {
                            discountInput.value = '';
                          }
                        }
                      }} />
                    </div>
                    <div className="col-span-2 border-t border-[#E2E6ED] my-0.5" />
                    <div className="col-span-2">
                      <label htmlFor="rentDepositInput" className="text-[11px] text-[#8A4B00] font-semibold mb-1.5 flex items-center gap-1">
                        <ShieldCheck size={12} aria-hidden="true" /> Tiền cọc thuê bắt buộc (VNĐ, tối thiểu 1.000.000đ)
                      </label>
                      <input
                        id="rentDepositInput"
                        name="rentDeposit"
                        type="number"
                        min="1000000"
                        step="100000"
                        defaultValue={editingAccount ? (getGameInfo(editingAccount.game).rentDeposit || 1000000) : 1000000}
                        placeholder="1000000"
                        className={`${inputCls} text-[#8A4B00] tabular-nums font-semibold`}
                      />
                    </div>
                  </div>
                  <div className="bg-[#F6F7F9] p-4 rounded-xl border border-[#E2E6ED]">
                    <div className="flex justify-between items-center mb-3 border-b border-[#E2E6ED] pb-2">
                      <span className="text-xs text-[#0A58CA] font-semibold flex items-center gap-1.5"><Clock size={13} aria-hidden="true" /> Các gói thuê</span>
                      <button type="button" onClick={() => setAdminRentOptions([...adminRentOptions, { time: '', bonusTime: '', price: '' }])} className="btn-surface-secondary rounded-lg !min-h-[28px] !px-2.5 !py-1 text-xs cursor-pointer"><Plus size={12} aria-hidden="true" /> Thêm gói</button>
                    </div>
                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1 custom-scrollbar">
                      {adminRentOptions.map((opt, index) => (
                        <div key={index} className="grid grid-cols-2 sm:flex gap-1.5 items-center bg-white border border-[#E2E6ED] p-2 sm:p-1.5 rounded-lg">
                          <input type="text" aria-label="Giờ thuê" placeholder="Giờ thuê" value={opt.time} onChange={e => { const n = [...adminRentOptions]; n[index].time = e.target.value; setAdminRentOptions(n) }} className="w-full sm:w-[30%] min-w-0 p-1.5 bg-[#F6F7F9] sm:bg-transparent rounded sm:rounded-none outline-none text-xs text-[#0D1117]" title="VD: 2 Giờ" />
                          <div className="hidden sm:block w-[1px] h-5 bg-[#E2E6ED]" />
                          <input type="text" aria-label="Tặng thêm" placeholder="Tặng thêm" value={opt.bonusTime || ''} onChange={e => { const n = [...adminRentOptions]; n[index].bonusTime = e.target.value; setAdminRentOptions(n) }} className="w-full sm:w-[30%] min-w-0 p-1.5 bg-[#F6F7F9] sm:bg-transparent rounded sm:rounded-none outline-none text-xs text-[#0D8A5E] font-medium" title="VD: 30 Phút hoặc 1 Giờ" />
                          <div className="hidden sm:block w-[1px] h-5 bg-[#E2E6ED]" />
                          <input type="number" aria-label="Giá gói thuê" placeholder="Giá (đ)" value={opt.price} onChange={e => { const n = [...adminRentOptions]; n[index].price = e.target.value; setAdminRentOptions(n) }} className="w-full sm:w-[30%] min-w-0 p-1.5 bg-[#F6F7F9] sm:bg-transparent rounded sm:rounded-none outline-none text-xs text-[#0D1117] tabular-nums font-semibold" />
                          <button type="button" aria-label={`Xóa gói ${index + 1}`} onClick={() => setAdminRentOptions(adminRentOptions.filter((_, i) => i !== index))} className="w-full sm:w-[10%] h-8 sm:h-auto bg-[#FEF2F2] sm:bg-transparent rounded sm:rounded-none text-[#C81B3A] sm:text-[#6B7280] hover:text-[#C81B3A] flex items-center justify-center gap-1 text-xs transition-colors duration-150 cursor-pointer"><X size={15} /><span className="sm:hidden">Xóa</span></button>
                        </div>
                      ))}
                      {adminRentOptions.length === 0 && <p className="text-xs text-[#6B7280] text-center py-3">Không có gói thuê nào. Nick chỉ bán đứt.</p>}
                    </div>
                  </div>
                </div>

                {/* CẤU HÌNH MUA TRẢ GÓP */}
                {(() => {
                  const { activePrice: modalActivePrice } = resolveSalePriceDetails(
                    adminBasePriceInput,
                    adminDiscountedPriceInput
                  );
                  const installmentValidation = adminInstallment.enabled
                    ? validateInstallmentConfig(adminInstallment, modalActivePrice)
                    : { valid: true, error: null, resolvedDownPayment: 0 };

                  const downValNum = toFiniteNumber(adminInstallment.downPaymentValue);
                  const previewDownAmount =
                    adminInstallment.enabled && modalActivePrice > 0 && Number.isFinite(downValNum) && downValNum >= 0
                      ? resolveDownPaymentAmount(modalActivePrice, adminInstallment.downPaymentType, downValNum)
                      : NaN;
                  const previewRemainingAmount = Number.isFinite(previewDownAmount)
                    ? Math.max(0, modalActivePrice - previewDownAmount)
                    : NaN;

                  const previewPlan =
                    adminInstallment.enabled && installmentValidation.valid
                      ? calculateInstallmentPlan(
                          {
                            price: modalActivePrice,
                            installment: {
                              enabled: true,
                              downPaymentType: adminInstallment.downPaymentType === 'percent' ? 'percent' : 'vnd',
                              downPaymentValue: downValNum,
                              maxMonths: toFiniteInteger(adminInstallment.maxMonths),
                              monthlyInterestRate: toFiniteNumber(adminInstallment.monthlyInterestRate),
                            },
                          },
                          toFiniteInteger(adminInstallment.maxMonths)
                        )
                      : null;

                  return (
                    <div className="md:col-span-2 bg-[#F6F7F9] p-4 rounded-xl border border-[#E2E6ED] space-y-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-sm font-semibold text-[#0D1117] flex items-center gap-2">
                          <Calendar size={15} className="text-[#0A58CA]" aria-hidden="true" />
                          <span>Cấu hình mua trả góp</span>
                        </h4>
                        {modalActivePrice > 0 && (
                          <span className="text-xs text-[#4B5563] tabular-nums">
                            Giá áp dụng: <strong className="text-[#0D1117]">{formatVnd(modalActivePrice)}</strong>
                          </span>
                        )}
                      </div>

                      <label
                        htmlFor="acc-installment-enabled"
                        className="flex items-center gap-3 min-h-[44px] px-3 py-2 bg-white border border-[#E2E6ED] rounded-xl cursor-pointer hover:border-[#0A58CA] transition-colors duration-150"
                      >
                        <input
                          id="acc-installment-enabled"
                          type="checkbox"
                          checked={adminInstallment.enabled}
                          onChange={(e) =>
                            setAdminInstallment((prev) => ({ ...prev, enabled: e.target.checked }))
                          }
                          className="w-4 h-4 accent-[#0A58CA] cursor-pointer"
                        />
                        <div className="flex flex-col">
                          <span className="text-xs sm:text-sm font-semibold text-[#0D1117]">
                            Cho phép mua trả góp
                          </span>
                          <span className="text-[11px] text-[#6B7280]">
                            Hiển thị tùy chọn trả góp trên thẻ nick và trang chi tiết cho khách đăng ký
                          </span>
                        </div>
                      </label>

                      {adminInstallment.enabled && (
                        <div className="space-y-3.5 pt-1">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-start">
                            <div>
                              <span className="text-xs text-[#4B5563] font-medium block mb-1.5">
                                Đơn vị trả trước
                              </span>
                              <div className="grid grid-cols-2 gap-1.5 bg-white p-1 rounded-lg border border-[#E2E6ED]">
                                <button
                                  type="button"
                                  data-testid="installment-unit-vnd"
                                  onClick={() =>
                                    setAdminInstallment((prev) => ({ ...prev, downPaymentType: 'vnd' }))
                                  }
                                  className={`min-h-[40px] px-3 rounded-md text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                                    adminInstallment.downPaymentType === 'vnd'
                                      ? 'bg-[#0A58CA] text-white'
                                      : 'text-[#4B5563] hover:text-[#0D1117] hover:bg-[#F6F7F9]'
                                  }`}
                                >
                                  VNĐ (Cố định)
                                </button>
                                <button
                                  type="button"
                                  data-testid="installment-unit-percent"
                                  onClick={() =>
                                    setAdminInstallment((prev) => ({ ...prev, downPaymentType: 'percent' }))
                                  }
                                  className={`min-h-[40px] px-3 rounded-md text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                                    adminInstallment.downPaymentType === 'percent'
                                      ? 'bg-[#0A58CA] text-white'
                                      : 'text-[#4B5563] hover:text-[#0D1117] hover:bg-[#F6F7F9]'
                                  }`}
                                >
                                  % Giá nick
                                </button>
                              </div>
                            </div>

                            <div>
                              <label
                                htmlFor="acc-installment-down"
                                className="text-xs text-[#4B5563] font-medium block mb-1.5"
                              >
                                {adminInstallment.downPaymentType === 'percent'
                                  ? 'Mức trả trước (%)'
                                  : 'Mức trả trước (VNĐ)'}
                              </label>
                              <input
                                id="acc-installment-down"
                                type="number"
                                min="0"
                                step="any"
                                value={adminInstallment.downPaymentValue}
                                onChange={(e) =>
                                  setAdminInstallment((prev) => ({
                                    ...prev,
                                    downPaymentValue: e.target.value,
                                  }))
                                }
                                placeholder={
                                  adminInstallment.downPaymentType === 'percent' ? 'VD: 30' : 'VD: 5000000'
                                }
                                className={`${inputCls} !min-h-[40px] tabular-nums font-semibold`}
                              />
                              <p className="text-[11px] text-[#4B5563] tabular-nums mt-1.5">
                                {modalActivePrice > 0 && Number.isFinite(previewDownAmount)
                                  ? `Trả trước: ${formatVnd(previewDownAmount)} · Còn lại: ${formatVnd(previewRemainingAmount)}`
                                  : 'Nhập giá bán nick và mức trả trước để xem số tiền quy đổi'}
                              </p>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            <div>
                              <label
                                htmlFor="acc-installment-max-months"
                                className="text-xs text-[#4B5563] font-medium block mb-1.5"
                              >
                                Số tháng góp tối đa
                              </label>
                              <input
                                id="acc-installment-max-months"
                                type="number"
                                min="1"
                                max="60"
                                step="1"
                                value={adminInstallment.maxMonths}
                                onChange={(e) =>
                                  setAdminInstallment((prev) => ({ ...prev, maxMonths: e.target.value }))
                                }
                                placeholder="VD: 6"
                                className={`${inputCls} !min-h-[40px] tabular-nums font-semibold`}
                              />
                            </div>

                            <div>
                              <label
                                htmlFor="acc-installment-rate"
                                className="text-xs text-[#4B5563] font-medium block mb-1.5"
                              >
                                Lãi suất hàng tháng (%/tháng)
                              </label>
                              <input
                                id="acc-installment-rate"
                                type="number"
                                min="0"
                                max="100"
                                step="0.1"
                                value={adminInstallment.monthlyInterestRate}
                                onChange={(e) =>
                                  setAdminInstallment((prev) => ({
                                    ...prev,
                                    monthlyInterestRate: e.target.value,
                                  }))
                                }
                                placeholder="VD: 5 (0 = 0% lãi suất)"
                                className={`${inputCls} !min-h-[40px] tabular-nums font-semibold`}
                              />
                            </div>
                          </div>

                          {!installmentValidation.valid ? (
                            <div
                              role="alert"
                              className="bg-[#FEF2F2] border border-[#FECACA] text-[#C81B3A] rounded-lg px-3 py-2 text-xs font-medium flex items-center gap-2"
                            >
                              <AlertCircle size={14} className="shrink-0" aria-hidden="true" />
                              <span>{installmentValidation.error}</span>
                            </div>
                          ) : (
                            previewPlan?.valid && (
                              <div className="bg-[#EFF6FF] border border-[#BFDBFE] text-[#0A58CA] rounded-lg px-3 py-2 text-xs font-semibold tabular-nums flex flex-wrap items-center justify-between gap-2">
                                <span>
                                  Ví dụ góp {previewPlan.months} tháng: {formatVnd(previewPlan.monthlyPayment)}/tháng
                                </span>
                                <span className="text-[#4B5563] font-medium">
                                  Tổng dự kiến: {formatVnd(previewPlan.totalPayable)}
                                </span>
                              </div>
                            )
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}

                <div className="md:col-span-2 bg-[#FEF2F2]/60 p-4 rounded-xl border border-[#FECACA]">
                  <p className="text-xs font-semibold text-[#C81B3A] mb-3 flex items-center gap-1.5"><Key size={14} aria-hidden="true" /> Tài khoản &amp; mật khẩu Game (Bảo mật)</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="acc-username" className="text-[11px] text-[#4B5563] font-medium mb-1 block">Tài khoản đăng nhập</label>
                      <input id="acc-username" name="accUsername" defaultValue={editingAccount?.accUsername} placeholder="Tài khoản…" className={`${inputCls}`} required />
                    </div>
                    <div>
                      <label htmlFor="acc-password" className="text-[11px] text-[#4B5563] font-medium mb-1 block">Mật khẩu</label>
                      <input id="acc-password" name="accPassword" defaultValue={editingAccount?.accPassword} placeholder="Mật khẩu…" className={`${inputCls}`} required />
                    </div>
                    <div>
                      <label htmlFor="acc-email" className="text-[11px] text-[#4B5563] font-medium mb-1 block">Email (Nếu có)</label>
                      <input id="acc-email" name="accEmail" defaultValue={editingAccount?.accEmail} placeholder="VD: lienquan@gmail.com" className={`${inputCls}`} />
                    </div>
                    <div>
                      <label htmlFor="acc-phone" className="text-[11px] text-[#4B5563] font-medium mb-1 block">SĐT (Nếu có)</label>
                      <input id="acc-phone" name="accPhone" type="tel" pattern="[0-9]{10,11}" maxLength="11" onInput={enforceNumberInput} defaultValue={editingAccount?.accPhone} placeholder="VD: 0912345678" className={`${inputCls} tabular-nums`} />
                    </div>
                  </div>
                </div>

                <div className="md:col-span-2">
                  <label htmlFor="acc-desc" className="text-xs text-[#4B5563] font-medium block mb-1.5">Mô tả chi tiết</label>
                  <textarea id="acc-desc" name="desc" defaultValue={editingAccount?.description} placeholder="Viết mô tả chi tiết về nick này để khách dễ chọn…" rows="4" className={`${textareaCls} resize-none`} required></textarea>
                </div>

                <div className="md:col-span-2 flex gap-3 pt-3 border-t border-[#E2E6ED]">
                  <button type="button" onClick={() => setShowAccModal(false)} disabled={isGlobalProcessing} className="w-1/3 btn-surface-secondary rounded-lg !min-h-[38px] text-sm cursor-pointer">Hủy bỏ</button>
                  <button type="submit" disabled={isGlobalProcessing} className="w-2/3 btn-royal-primary rounded-lg !min-h-[38px] text-sm cursor-pointer">
                    {isGlobalProcessing ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}
                    {isGlobalProcessing ? 'Đang lưu dữ liệu…' : 'Hoàn tất lưu'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* 5. MODAL TẠO / SỬA VOUCHER */}
      {showVoucherModal && (
        <div className={modalBackdropCls}>
          <div className={`${modalShellCls} w-full max-w-sm max-h-[90dvh]`}>
            <div className={modalHeaderCls}>
              <h3 className="text-base font-semibold text-[#0D1117] flex items-center gap-2">
                <Ticket size={16} className="text-[#D9820B]" aria-hidden="true" /> {editingVoucher ? 'Sửa Voucher' : 'Tạo Voucher khuyến mãi'}
              </h3>
              <button type="button" aria-label="Đóng" onClick={() => setShowVoucherModal(false)} className={modalCloseBtnCls}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveVoucher} className="p-4 sm:p-5 space-y-4 flex-1 overflow-y-auto custom-scrollbar">
              <div>
                <label htmlFor="voucher-code" className="text-xs text-[#4B5563] font-medium block mb-1.5">Mã Voucher (Ghi liền, không dấu)</label>
                <input id="voucher-code" name="code" defaultValue={editingVoucher?.code} placeholder="VD: TET2024" className={`${inputCls} text-[#8A4B00] tabular-nums tracking-wide font-semibold uppercase`} required />
              </div>
              <div>
                <label htmlFor="voucher-percent" className="text-xs text-[#4B5563] font-medium block mb-1.5">Phần trăm khuyến mãi (%)</label>
                <input id="voucher-percent" name="percent" type="number" defaultValue={editingVoucher ? editingVoucher.percent : 0} placeholder="VD: 0" min="0" max="100" className={`${inputCls} tabular-nums font-semibold`} required />
              </div>
              <div>
                <label htmlFor="voucher-spins" className="text-xs text-[#4B5563] font-medium block mb-1.5">Tặng thêm lượt quay (Spins)</label>
                <input id="voucher-spins" name="bonusSpins" type="number" defaultValue={editingVoucher?.bonusSpins || 0} placeholder="VD: 5" min="0" className={`${inputCls} tabular-nums font-semibold`} required />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="voucher-usage-limit" className="text-[11px] text-[#4B5563] font-medium block mb-1.5">Tổng lượt (0 = Vô hạn)</label>
                  <input id="voucher-usage-limit" name="usageLimit" type="number" defaultValue={editingVoucher?.usageLimit || 0} min="0" className={`${inputCls} tabular-nums font-semibold`} required />
                </div>
                <div>
                  <label htmlFor="voucher-user-limit" className="text-[11px] text-[#4B5563] font-medium block mb-1.5">Lượt / 1 khách</label>
                  <input id="voucher-user-limit" name="userLimit" type="number" defaultValue={editingVoucher?.userLimit || 1} min="1" className={`${inputCls} tabular-nums font-semibold`} required />
                </div>
              </div>
              <div>
                <label htmlFor="voucher-active" className="text-xs text-[#4B5563] font-medium block mb-1.5">Trạng thái</label>
                <select id="voucher-active" name="isActive" defaultValue={editingVoucher ? editingVoucher.isActive : 'true'} className={inputCls}>
                  <option value="true">Đang bật (Hoạt động)</option>
                  <option value="false">Tắt (Ngưng dùng)</option>
                </select>
              </div>
              <div className="flex gap-2.5 pt-3 border-t border-[#E2E6ED]">
                <button type="button" onClick={() => setShowVoucherModal(false)} className="w-1/3 btn-surface-secondary rounded-lg !min-h-[38px] !px-3 whitespace-nowrap text-xs sm:text-sm cursor-pointer">Hủy</button>
                <button type="submit" className="w-2/3 btn-royal-primary rounded-lg !min-h-[38px] !px-3 whitespace-nowrap text-xs sm:text-sm cursor-pointer">Lưu Voucher</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. MODAL LỊCH SỬ GIAO DỊCH KHÁCH HÀNG */}
      {viewUserHistory && (
        <div className={modalBackdropCls}>
          <div className={`${modalShellCls} w-full max-w-2xl max-h-[90dvh]`}>
            <div className={modalHeaderCls}>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-semibold text-[#0D1117] flex items-center gap-2 break-words">
                  <History size={16} className="text-[#0A58CA] shrink-0" aria-hidden="true" /> Lịch sử khách: {viewUserHistory.name}
                </h3>
                <p className="text-xs text-[#6B7280] tabular-nums mt-0.5 break-all">
                  SĐT: {viewUserHistory.phone} | Email: {viewUserHistory.email}
                </p>
              </div>
              <button type="button" aria-label="Đóng" onClick={() => setViewUserHistory(null)} className={modalCloseBtnCls}>
                <X size={18} />
              </button>
            </div>
            <div className="p-4 sm:p-5 overflow-y-auto custom-scrollbar flex-1">
              {transactionsDb.filter(t => t.user === viewUserHistory.name && !t.isSpinCost && !(t.type === 'spin_win' && t.amount === 0)).length === 0 ? (
                <div className="text-center text-[#6B7280] py-10 text-sm">Khách hàng chưa có giao dịch bằng tiền nào.</div>
              ) : (
                <div className="space-y-3">
                  {transactionsDb.filter(t => t.user === viewUserHistory.name && !t.isSpinCost && !(t.type === 'spin_win' && t.amount === 0)).map((tx, idx) => {
                    const isLegacyRefund =
                      isGameTopupRefundTx(tx) ||
                      tx.type === 'boosting_refund' ||
                      (tx.type === 'boosting' && /hoàn tiền/i.test(String(tx.action || '')));
                    const isCredit = !tx.isSpinCost && (Number(tx.amount) < 0 || isLegacyRefund);
                    return (
                    <div key={idx} className="bg-[#F6F7F9] p-4 rounded-xl border border-[#E2E6ED] flex flex-col gap-2">
                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 w-full">
                        <div className="min-w-0">
                          <p className="font-semibold text-[#0D1117] text-sm">{tx.action}</p>
                          <p className="text-[11px] tabular-nums text-[#6B7280] mt-0.5">{tx.date}</p>

                          {tx.accDetails && tx.accDetails.balanceAfter !== undefined && (
                            <div className="inline-flex items-center gap-1.5 mt-1.5 bg-white border border-[#E2E6ED] px-2.5 py-1 rounded-md">
                              <span className="text-[11px] text-[#4B5563]">Số dư:</span>
                              <span className="text-[11px] tabular-nums font-semibold text-[#0D8A5E]">{new Intl.NumberFormat('vi-VN').format(tx.accDetails.balanceAfter)}đ</span>
                            </div>
                          )}
                        </div>
                        <div className="text-left sm:text-right shrink-0">
                          <p className={`tabular-nums font-bold text-sm ${tx.isSpinCost ? (tx.amount > 0 ? 'text-[#C81B3A]' : 'text-[#0D8A5E]') : (isCredit ? 'text-[#0D8A5E]' : 'text-[#C81B3A]')}`}>
                            {tx.isSpinCost ?
                              `${tx.amount > 0 ? '-' : '+'}${Math.abs(tx.amount)} Lượt`
                              :
                              `${isCredit ? '+' : '-'}${new Intl.NumberFormat('vi-VN').format(Math.abs(tx.amount))}đ`
                            }
                          </p>
                          <div className="flex items-center justify-start sm:justify-end gap-2 mt-1">
                            <span className={`text-[11px] font-semibold inline-block px-2 py-0.5 rounded-md border ${
                              tx.status.includes('Hoàn tác')
                                ? 'text-[#4B5563] bg-[#EEF1F5] border-[#E2E6ED]'
                                : tx.status === 'Đã hủy'
                                ? 'text-[#C81B3A] bg-[#FEF2F2] border-[#FECACA]'
                                : tx.status.includes('+') || tx.status === 'Thành công' || tx.status === 'Hoàn thành'
                                ? 'text-[#0D8A5E] bg-[#EAF8F2] border-[#A7F3D0]'
                                : tx.status === 'Đang cày' || tx.status === 'Đang nạp'
                                ? 'text-[#0A58CA] bg-[#EFF6FF] border-[#BFDBFE]'
                                : tx.status === 'Chờ xử lý'
                                ? 'text-[#8A4B00] bg-[#FEF6E6] border-[#FDE68A]'
                                : 'text-[#0A58CA] bg-[#EFF6FF] border-[#BFDBFE]'
                            }`}>
                              {tx.status}
                            </span>

                            {!tx.status.includes('Hoàn tác') && (
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); handleUndoTransaction(tx, viewUserHistory); }}
                                className="text-[11px] bg-[#FEF2F2] text-[#C81B3A] hover:bg-[#C81B3A] hover:text-white px-2 py-0.5 rounded-md transition-colors duration-150 flex items-center gap-1 font-semibold border border-[#FECACA] cursor-pointer"
                                title="Hoàn trả tiền/lượt của GD này"
                              >
                                <RefreshCw size={10} aria-hidden="true" /> Hoàn tác
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      {tx.type === 'buy_acc' && tx.accDetails && (
                        <div className="mt-1 pt-2 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-white p-2.5 rounded-lg border border-[#E2E6ED] break-all">
                          <div><span className="text-[#6B7280]">TK Game:</span> <span className="text-[#0D1117] font-semibold">{tx.accDetails.username}</span></div>
                          <div><span className="text-[#6B7280]">MK Game:</span> <span className="text-[#0D1117] font-semibold">{tx.accDetails.password}</span></div>
                          <div><span className="text-[#6B7280]">Email:</span> <span className="text-[#0D1117]">{tx.accDetails.email}</span></div>
                          <div><span className="text-[#6B7280]">SĐT:</span> <span className="text-[#0D1117] tabular-nums">{tx.accDetails.phone}</span></div>
                        </div>
                      )}
                    </div>
                  );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 7. MODAL THÊM / SỬA DỊCH VỤ CÀY THUÊ */}
      {showBoostingModal && (
        <div className={modalBackdropCls}>
          <div className={`${modalShellCls} w-full max-w-md md:max-w-3xl max-h-[90dvh]`}>
            <div className={modalHeaderCls}>
              <h3 className="text-base font-semibold text-[#0D1117] flex items-center gap-2">
                <Target size={16} className="text-[#0A58CA]" aria-hidden="true" /> {editingBoosting ? 'Sửa dịch vụ' : 'Thêm dịch vụ Cày Thuê'}
              </h3>
              <button type="button" aria-label="Đóng" onClick={() => setShowBoostingModal(false)} className={modalCloseBtnCls}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveBoosting} className="p-5 overflow-y-auto custom-scrollbar flex-1">
              <div className="md:grid md:grid-cols-2 md:gap-5">
                {/* === CỘT TRÁI === */}
                <div className="space-y-4">
                  <div>
                    <span className="text-xs text-[#4B5563] font-medium block mb-1.5">Ảnh mô tả dịch vụ (Tùy chọn)</span>
                    <div className="border border-dashed border-[#CBD5E1] rounded-xl p-4 text-center hover:bg-[#F6F7F9] transition-colors duration-150 relative group bg-white">
                      <input type="file" aria-label="Tải ảnh mô tả dịch vụ" accept="image/*" multiple onChange={handleBoostingImageUpload} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" />
                      {adminBoostingImage && adminBoostingImage.length > 0 ? (
                        <div className="relative z-20 grid grid-cols-2 md:grid-cols-3 gap-2">
                          {adminBoostingImage.map((img, idx) => (
                            <div key={idx} className="relative">
                              <img src={img} className="mx-auto h-28 object-contain bg-[#0B0D11] rounded-lg w-full border border-[#E2E6ED] p-1" alt="Preview" />
                              <button type="button" aria-label={`Xóa ảnh ${idx + 1}`} onClick={(e) => { e.preventDefault(); e.stopPropagation(); setAdminBoostingImage(prev => prev.filter((_, i) => i !== idx)); }} className="absolute top-1 right-1 bg-[#C81B3A] hover:bg-[#A61630] text-white p-1 rounded-full transition-colors duration-150 z-30 cursor-pointer" title="Xóa ảnh này"><X size={12} /></button>
                            </div>
                          ))}
                        </div>
                      ) : adminBoostType === 'cup' ? (
                        <div className="space-y-2">
                          <img src={cayCupPromoImg} className="mx-auto h-32 aspect-[4/3] object-cover rounded-lg border border-[#E2E6ED]" alt="Ảnh mặc định Cày Cup" />
                          <span className="text-[11px] text-[#6B7280] block">Ảnh mặc định Cày Cup (bấm để tải ảnh khác thay thế)</span>
                        </div>
                      ) : (
                        <div className="text-[#6B7280] flex flex-col items-center">
                          <ImageIcon size={24} className="mb-1.5" aria-hidden="true" />
                          <span className="text-xs font-medium">Bấm hoặc kéo thả nhiều ảnh</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="boost-type" className="text-xs text-[#4B5563] font-medium block mb-1.5">Cày gì?</label>
                      <select id="boost-type" name="boostType" value={adminBoostType} onChange={(e) => setAdminBoostType(e.target.value)} className={inputCls}>
                        <option value="rank">Cày Rank</option>
                        <option value="event">Cày Sự Kiện</option>
                        <option value="cup">Cày Cup (theo map)</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="boost-game" className="text-xs text-[#4B5563] font-medium block mb-1.5">Tên game</label>
                      <input id="boost-game" name="game" value={adminGame} onChange={(e) => setAdminGame(e.target.value)} placeholder="VD: Liên Quân…" className={inputCls} required />
                    </div>
                    <div>
                      <label htmlFor="boost-avatar" className="text-xs text-[#4B5563] font-medium block mb-1.5">Avatar game</label>
                      <div className="flex gap-2 items-center">
                        {adminGameAvatar && <img src={adminGameAvatar} alt="Avatar" className="w-9 h-9 rounded-lg object-cover border border-[#E2E6ED] shrink-0" />}
                        <input id="boost-avatar" type="file" accept="image/*" onChange={handleGameAvatarUpload} className="w-full h-9 px-2 py-1.5 input-light text-xs" />
                      </div>
                    </div>
                  </div>

                  <label className="flex items-center gap-3 p-3 bg-[#FEF6E6] border border-[#FDE68A] rounded-xl cursor-pointer transition-colors duration-150 hover:bg-[#FEF3C7]/60">
                    <input type="checkbox" name="isFeatured" defaultChecked={getGameInfo(editingBoosting?.game).isFeatured || false} className="w-4 h-4 accent-[#D9820B] cursor-pointer" />
                    <span className="text-xs sm:text-sm font-semibold text-[#8A4B00]">Dịch vụ nổi bật (Ưu tiên hiển thị trang chủ)</span>
                  </label>

                  {adminBoostType === 'event' && (
                    <div>
                      <label htmlFor="boost-event-name" className="text-xs text-[#C81B3A] font-semibold block mb-1.5">Sự kiện gì?</label>
                      <input id="boost-event-name" name="eventName" defaultValue={editingBoosting?.type === 'event' ? editingBoosting.title : ''} placeholder="VD: Cày Sổ Sứ Mệnh, Sự kiện Tết…" className={inputCls} required />
                    </div>
                  )}

                  {adminBoostType === 'event' && (
                    <>
                      <label className="flex items-center gap-3 p-3 bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl cursor-pointer transition-colors duration-150 hover:bg-[#DBEAFE]/60">
                        <input
                          type="checkbox"
                          checked={isEventMultiPackage}
                          onChange={(e) => setIsEventMultiPackage(e.target.checked)}
                          className="w-4 h-4 accent-[#0A58CA] cursor-pointer"
                        />
                        <div className="flex flex-col">
                          <span className="text-xs sm:text-sm font-semibold text-[#0A58CA]">Bật chia nhiều gói nhỏ</span>
                          <span className="text-[11px] text-[#4B5563]">Tích vào nếu muốn khách chọn mốc (VD: Mốc 1, Mốc 2…)</span>
                        </div>
                      </label>
                      {!isEventMultiPackage && (
                        <div className="flex flex-col gap-2 p-3 bg-[#EAF8F2] border border-[#A7F3D0] rounded-xl">
                          <label className="flex items-center gap-3 cursor-pointer">
                            <input
                              type="checkbox"
                              name="allowQuantity"
                              defaultChecked={editingBoosting?.allow_quantity || false}
                              className="w-4 h-4 accent-[#0D8A5E] cursor-pointer"
                            />
                            <div className="flex flex-col">
                              <span className="text-xs sm:text-sm font-semibold text-[#0D8A5E]">Cho phép khách điền số lượng</span>
                              <span className="text-[11px] text-[#4B5563]">Tự động nhân giá với số lượng khách điền</span>
                            </div>
                          </label>
                          <div className="flex items-center justify-between gap-2 border-t border-[#A7F3D0] pt-2">
                            <label htmlFor="boost-max-qty" className="text-[11px] font-medium text-[#4B5563]">Giới hạn 1 lần mua:</label>
                            <input id="boost-max-qty" type="number" name="maxQuantityPerOrder" min="0" defaultValue={getGameInfo(editingBoosting?.game).maxQuantityPerOrder || 0} placeholder="0 = Vô hạn" className="w-24 h-8 px-2 input-light text-xs tabular-nums font-semibold text-center" />
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {(adminBoostType === 'rank' || adminBoostType === 'cup') ? (
                    <>
                      <div>
                        <label htmlFor="boost-title" className="text-xs text-[#4B5563] font-medium block mb-1.5">Tiêu đề gói</label>
                        <input id="boost-title" name="title" defaultValue={editingBoosting?.title || (adminBoostType === 'cup' ? 'Cày Cup theo map' : '')} className={inputCls} required />
                      </div>
                      <div>
                        <label htmlFor="boost-desc" className="text-xs text-[#4B5563] font-medium block mb-1.5">Mô tả chi tiết</label>
                        <textarea id="boost-desc" name="desc" defaultValue={editingBoosting?.desc || (adminBoostType === 'cup' ? 'Tính tiền theo số lượng map đang thiếu cup trên nick, không tính theo số cup lẻ.' : '')} rows="3" className={textareaCls} required></textarea>
                      </div>
                      <div>
                        <label htmlFor="boost-price-unit" className="text-xs text-[#4B5563] font-medium block mb-1.5">Đơn vị hiển thị sau giá <span className="text-[#6B7280]">(VD: điểm, bậc, map…)</span></label>
                        <input id="boost-price-unit" name="priceUnit" value={adminBoostingPriceUnit} onChange={e => setAdminBoostingPriceUnit(e.target.value)} placeholder={adminBoostType === 'cup' ? 'map' : 'Để trống nếu không cần'} className={inputCls} />
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <label htmlFor="boost-amount" className="text-xs text-[#4B5563] font-medium block mb-1.5">Số lượng / Mô tả chi tiết</label>
                        <textarea id="boost-amount" name="amount" defaultValue={editingBoosting?.type === 'event' ? editingBoosting.desc : ''} rows="3" className={textareaCls} required></textarea>
                      </div>
                      <div>
                        <label htmlFor="boost-event-unit" className="text-xs text-[#4B5563] font-medium block mb-1.5">Đơn vị hiển thị sau giá <span className="text-[#6B7280]">(VD: điểm, bậc, gói…)</span></label>
                        <input id="boost-event-unit" name="priceUnit" value={adminBoostingPriceUnit} onChange={e => setAdminBoostingPriceUnit(e.target.value)} placeholder="Để trống nếu không cần" className={inputCls} />
                      </div>
                      <label className="flex items-center gap-3 p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-xl cursor-pointer">
                        <input type="checkbox" name="requireLogin" defaultChecked={editingBoosting?.type === 'event' ? editingBoosting.require_login : false} className="w-4 h-4 accent-[#C81B3A] cursor-pointer" />
                        <span className="text-xs sm:text-sm font-semibold text-[#C81B3A]">Yêu cầu cung cấp TK/MK?</span>
                      </label>
                    </>
                  )}
                </div>

                {/* === CỘT PHẢI: Chỉ chứa Bảng giá mốc === */}
                <div className="space-y-4 mt-4 md:mt-0">
                  {adminBoostType === 'cup' ? (
                    <div className="bg-[#F6F7F9] p-4 rounded-xl border border-[#E2E6ED] space-y-3">
                      <p className="text-xs text-[#0A58CA] font-semibold">Đơn giá mỗi map thiếu cup (VNĐ / map)</p>
                      <div>
                        <label htmlFor="boost-cup-easy" className="text-xs text-[#4B5563] font-medium block mb-1">Map Dễ (VNĐ)</label>
                        <input
                          id="boost-cup-easy"
                          type="number"
                          min="0"
                          value={adminCupPrices.easy}
                          onChange={(e) => setAdminCupPrices(prev => ({ ...prev, easy: e.target.value }))}
                          className={`${inputCls} tabular-nums font-semibold`}
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="boost-cup-normal" className="text-xs text-[#4B5563] font-medium block mb-1">Map Thường (VNĐ)</label>
                        <input
                          id="boost-cup-normal"
                          type="number"
                          min="0"
                          value={adminCupPrices.normal}
                          onChange={(e) => setAdminCupPrices(prev => ({ ...prev, normal: e.target.value }))}
                          className={`${inputCls} tabular-nums font-semibold`}
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="boost-cup-hard" className="text-xs text-[#4B5563] font-medium block mb-1">Map Khó (VNĐ)</label>
                        <input
                          id="boost-cup-hard"
                          type="number"
                          min="0"
                          value={adminCupPrices.hard}
                          onChange={(e) => setAdminCupPrices(prev => ({ ...prev, hard: e.target.value }))}
                          className={`${inputCls} tabular-nums font-semibold`}
                          required
                        />
                      </div>
                    </div>
                  ) : (adminBoostType === 'rank' || (adminBoostType === 'event' && isEventMultiPackage)) ? (
                    <div className="space-y-4">
                      <div className="bg-[#F6F7F9] p-4 rounded-xl border border-[#E2E6ED]">
                        <label htmlFor="boost-disc-pct" className="text-xs text-[#C81B3A] font-semibold block mb-1.5">Giảm giá chung (%) (Tùy chọn)</label>
                        <input id="boost-disc-pct" name="discountPercent" type="number" min="0" max="100" defaultValue={editingBoosting?.discountPercent || ''} placeholder="VD: 10 (Trừ 10% khi thanh toán)" className={`${inputCls} text-[#C81B3A] tabular-nums font-semibold`} />
                      </div>
                      <div className="bg-[#F6F7F9] p-4 rounded-xl border border-[#E2E6ED]">
                        <div className="flex justify-between items-center mb-2.5">
                          <label htmlFor="boost-crossfire-text" className="text-xs text-[#0A58CA] font-semibold flex items-center gap-1.5">
                            <Target size={14} aria-hidden="true" /> Cấu hình mốc điểm (Cộng dồn)
                          </label>
                        </div>
                        <div className="space-y-2">
                          <p className="text-xs text-[#4B5563]">Nhập theo định dạng: <span className="font-semibold text-[#0D1117]">Tên Rank | Điểm mốc | Giá</span> (Mỗi rank 1 dòng)</p>
                          <p className="text-[11px] text-[#6B7280]">Cột giá hỗ trợ: <span className="text-[#8A4B00] font-medium">300k/200 điểm</span>, <span className="text-[#8A4B00] font-medium">25k/100</span>, hoặc số thuần <span className="text-[#8A4B00] font-medium">1500</span></p>
                          <textarea
                            id="boost-crossfire-text"
                            value={crossfireText}
                            onChange={(e) => setCrossfireText(e.target.value)}
                            placeholder={`Ví dụ:\nVàng | 1800 | 25k/100 điểm\nBạch Kim | 2100 | 30k/100 điểm\nHuyền Thoại | 3300 | 300k/200 điểm\nThần Thoại | 3500 | 450k/200 điểm\nTruyền Kỳ | 3700 | 0`}
                            className={`${textareaCls} h-[250px] text-[#0D1117] tabular-nums text-xs sm:text-sm`}
                            required
                          ></textarea>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 bg-[#F6F7F9] p-4 rounded-xl border border-[#E2E6ED]">
                      <div>
                        <label htmlFor="boost-base-price" className="text-xs text-[#0D8A5E] font-semibold block mb-1.5">Giá tiền gốc (VNĐ)</label>
                        <input id="boost-base-price" name="basePrice" type="number" defaultValue={editingBoosting ? (editingBoosting.oldPrice || editingBoosting.price) : ''} className={`${inputCls} text-[#0D8A5E] tabular-nums font-semibold`} required />
                      </div>
                      <div>
                        <label htmlFor="boost-disc-price" className="text-xs text-[#C81B3A] font-semibold block mb-1.5">Giá đã giảm (Tùy chọn)</label>
                        <input id="boost-disc-price" name="discountedPrice" type="number" defaultValue={editingBoosting?.oldPrice ? editingBoosting.price : ''} className={`${inputCls} text-[#C81B3A] tabular-nums font-semibold`} />
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <div className="flex gap-3 pt-4 mt-5 border-t border-[#E2E6ED]">
                <button type="button" onClick={() => setShowBoostingModal(false)} className="w-1/3 btn-surface-secondary rounded-lg !min-h-[38px] !px-3 whitespace-nowrap text-sm cursor-pointer">Hủy bỏ</button>
                <button type="submit" className="w-2/3 btn-royal-primary rounded-lg !min-h-[38px] !px-3 whitespace-nowrap text-sm cursor-pointer">Lưu dịch vụ</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 8. MODAL THÊM / SỬA PHẦN THƯỞNG VÒNG QUAY */}
      {showWheelModal && (
        <div className={modalBackdropCls}>
          <div className={`${modalShellCls} w-full max-w-lg max-h-[90dvh]`}>
            <div className={modalHeaderCls}>
              <h3 className="text-base font-semibold text-[#0D1117] flex items-center gap-2">
                <Gift size={16} className="text-[#D9820B]" aria-hidden="true" /> {editingWheel ? 'Sửa phần thưởng' : 'Thêm phần thưởng'}
              </h3>
              <button type="button" aria-label="Đóng" onClick={() => setShowWheelModal(false)} className={modalCloseBtnCls}>
                <X size={18} />
              </button>
            </div>

            <form key={editingWheel ? editingWheel.id : 'new_' + adminWheelType} onSubmit={handleSaveWheel} className="p-5 space-y-4 overflow-y-auto custom-scrollbar flex-1">
              <div className="flex items-center justify-between bg-[#F6F7F9] px-3.5 py-2.5 rounded-xl border border-[#E2E6ED] text-xs">
                <span className="text-[#4B5563] font-medium">Đang cấu hình:</span>
                <span className={`font-semibold px-2.5 py-0.5 rounded-md border ${
                  adminWheelType === 'money'
                    ? 'bg-[#EAF8F2] text-[#0D8A5E] border-[#A7F3D0]'
                    : 'bg-[#FEF6E6] text-[#8A4B00] border-[#FDE68A]'
                }`}>
                  {adminWheelType === 'money' ? 'Vòng quay tiền' : 'Vòng quay lượt (Quà In-Game)'}
                </span>
              </div>

              {/* 1. LOẠI PHẦN THƯỞNG */}
              <div>
                <label htmlFor="wheel-item-type" className="text-xs text-[#4B5563] font-medium flex items-center gap-1.5 mb-1.5">
                  <span>Loại phần thưởng trao thưởng</span>
                  <span className="text-[#C81B3A]">*</span>
                </label>
                <select
                  id="wheel-item-type"
                  name="type"
                  value={adminWheelRewardType}
                  onChange={(e) => {
                    const newType = e.target.value;
                    setAdminWheelRewardType(newType);
                    const preset = IN_GAME_REWARD_CATALOG[newType];
                    const form = e.target.form;
                    if (preset) {
                      setAdminWheelImage(preset.image);
                      if (form && !editingWheel) {
                        if (form.name) form.name.value = preset.name;
                        if (form.value) form.value.value = preset.defaultValue;
                        if (form.rate) form.rate.value = preset.defaultRate;
                        if (form.color) form.color.value = preset.defaultColor;
                      }
                    } else if (newType === 'spin') {
                      setAdminWheelImage('/game-assets/spin_ticket.png');
                      if (form && !editingWheel) {
                        if (form.name) form.name.value = '+1 Lượt Quay';
                        if (form.value) form.value.value = 1;
                        if (form.rate) form.rate.value = '10%';
                        if (form.color) form.color.value = '#ec4899';
                      }
                    } else if (newType === 'money') {
                      setAdminWheelImage(null);
                      if (form && !editingWheel) {
                        if (form.name) form.name.value = '+50.000 VNĐ';
                        if (form.value) form.value.value = 50000;
                        if (form.rate) form.rate.value = '10%';
                        if (form.color) form.color.value = '#10b981';
                      }
                    } else if (newType === 'none') {
                      setAdminWheelImage(null);
                      if (form && !editingWheel) {
                        if (form.name) form.name.value = 'Chúc may mắn lần sau';
                        if (form.value) form.value.value = 0;
                        if (form.rate) form.rate.value = '34.5%';
                        if (form.color) form.color.value = '#4B5563';
                      }
                    }
                  }}
                  className={inputCls}
                >
                  <optgroup label="Vật phẩm trong game (Mộng Thiên Huyễn)">
                    <option value="game_attacks">Lượt Đánh Boss (In-Game)</option>
                    <option value="game_essence_stone">Đá Tinh Hoa (Nâng Cấp Kỹ Năng Nhẫn)</option>
                    <option value="game_ring_crystal">Viên Tinh Thể (Nâng Sao Nhẫn Thần Binh)</option>
                    <option value="game_boss_chests">Hòm Boss Thường (In-Game)</option>
                    <option value="game_royal_chests">Hòm Hoàng Kim (In-Game)</option>
                    <option value="game_coins">Xu Nâng Cấp Boss (In-Game)</option>
                    <option value="game_shoes_legendary">Giày Thần Tốc (Huyền Thoại - Bảo Hiểm {(Number(wheelConfig?.pityTarget) || 120) + 1})</option>
                  </optgroup>
                  <optgroup label="Tài khoản Web">
                    <option value="spin">Lượt / Vé Quay Web</option>
                    <option value="money">Tiền VNĐ (Cộng Ví Chính)</option>
                    <option value="none">Trượt (Chúc may mắn lần sau)</option>
                    <option value="other">Vật Phẩm Khác</option>
                  </optgroup>
                </select>
                <p className="text-[11px] text-[#6B7280] mt-1.5">
                  {adminWheelRewardType === 'game_attacks' && 'Tự động cộng số lượt đánh Boss vào nhân vật game (vĩnh viễn).'}
                  {adminWheelRewardType === 'game_essence_stone' && 'Đá Tinh Hoa tự động cộng vào túi đồ nhân vật game để nâng cấp Level Kỹ Năng Nhẫn Thần Binh.'}
                  {adminWheelRewardType === 'game_ring_crystal' && 'Viên Tinh Thể tự động cộng vào túi đồ nhân vật game để cường hóa, tăng sao và đột phá Nhẫn Thần Binh.'}
                  {adminWheelRewardType === 'game_boss_chests' && 'Tự động gửi Hòm Boss thường vào túi đồ nhân vật game.'}
                  {adminWheelRewardType === 'game_royal_chests' && 'Tự động gửi Hòm Hoàng Kim cao cấp vào túi đồ nhân vật game.'}
                  {adminWheelRewardType === 'game_coins' && 'Tự động cộng Xu Nâng Cấp Boss vào nhân vật game.'}
                  {adminWheelRewardType === 'game_shoes_legendary' && `Trang bị Huyền Thoại (+300 Tốc độ). Áp dụng cơ chế Bảo hiểm ${(Number(wheelConfig?.pityTarget) || 120) + 1} lần quay.`}
                  {adminWheelRewardType === 'spin' && 'Tự động cộng thêm lượt quay Vòng Quay cho tài khoản web.'}
                  {adminWheelRewardType === 'money' && 'Tự động cộng tiền VNĐ vào số dư ví chính trên web.'}
                  {adminWheelRewardType === 'none' && 'Ô trượt: Người chơi không nhận được phần thưởng khi quay vào ô này.'}
                  {adminWheelRewardType === 'other' && 'Phần thưởng tùy biến khác do Admin tự đặt.'}
                </p>
              </div>

              {/* 2. TÊN PHẦN THƯỞNG */}
              <div>
                <label htmlFor="wheel-item-name" className="text-xs text-[#4B5563] font-medium flex items-center justify-between mb-1.5">
                  <span>Tên quà (Hiển thị trên Vòng Quay)</span>
                  <span className="text-[#6B7280] font-normal text-[11px]">Công khai cho khách</span>
                </label>
                <input
                  id="wheel-item-name"
                  name="name"
                  defaultValue={editingWheel?.name || (
                    adminWheelRewardType === 'game_attacks' ? '+50.000 Lượt Đánh Boss' :
                    adminWheelRewardType === 'game_essence_stone' ? '+5 Đá Tinh Hoa' :
                    adminWheelRewardType === 'game_ring_crystal' ? '+10 Viên Tinh Thể' :
                    adminWheelRewardType === 'game_boss_chests' ? '+3 Hòm Boss' :
                    adminWheelRewardType === 'game_royal_chests' ? '+1 Hòm Hoàng Kim' :
                    adminWheelRewardType === 'game_coins' ? '+20 Xu Nâng Cấp' :
                    adminWheelRewardType === 'game_shoes_legendary' ? 'Giày Thần Tốc (Huyền Thoại)' :
                    adminWheelRewardType === 'spin' ? '+1 Lượt Quay' :
                    adminWheelRewardType === 'money' ? '+50.000 VNĐ' :
                    adminWheelRewardType === 'none' ? 'Chúc may mắn lần sau' : 'Vật Phẩm May Mắn'
                  )}
                  placeholder="VD: +5 Đá Tinh Hoa, +10 Viên Tinh Thể…"
                  className={inputCls}
                  required
                />
              </div>

              {/* 3. SỐ LƯỢNG QUÀ NHẬN VÀ TỈ LỆ TRÚNG */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="wheel-item-value" className="text-xs text-[#0D8A5E] font-semibold flex items-center gap-1 mb-1.5">
                    <span>
                      {adminWheelRewardType === 'game_attacks' ? 'Số lượng lượt đánh tặng' :
                       adminWheelRewardType === 'game_essence_stone' ? 'Số lượng Đá Tinh Hoa tặng' :
                       adminWheelRewardType === 'game_ring_crystal' ? 'Số lượng Tinh Thể tặng' :
                       adminWheelRewardType === 'game_boss_chests' ? 'Số lượng Hòm Boss tặng' :
                       adminWheelRewardType === 'game_royal_chests' ? 'Số lượng Hòm HK tặng' :
                       adminWheelRewardType === 'game_coins' ? 'Số lượng Xu Nâng Cấp tặng' :
                       adminWheelRewardType === 'game_shoes_legendary' ? 'Số lượng Giày tặng' :
                       adminWheelRewardType === 'money' ? 'Số tiền VNĐ cộng ví' :
                       adminWheelRewardType === 'spin' ? 'Số vé / lượt quay tặng' :
                       adminWheelRewardType === 'none' ? 'Số lượng (Trượt = 0)' : 'Số lượng quà nhận'}
                    </span>
                    <span className="text-[#C81B3A]">*</span>
                  </label>
                  <input
                    id="wheel-item-value"
                    name="value"
                    type="number"
                    defaultValue={editingWheel?.value ?? (
                      adminWheelRewardType === 'game_attacks' ? 50000 :
                      adminWheelRewardType === 'game_essence_stone' ? 5 :
                      adminWheelRewardType === 'game_ring_crystal' ? 10 :
                      adminWheelRewardType === 'game_boss_chests' ? 3 :
                      adminWheelRewardType === 'game_royal_chests' ? 1 :
                      adminWheelRewardType === 'game_coins' ? 20 :
                      adminWheelRewardType === 'game_shoes_legendary' ? 1 :
                      adminWheelRewardType === 'spin' ? 1 :
                      adminWheelRewardType === 'money' ? 50000 : 0
                    )}
                    disabled={adminWheelRewardType === 'none'}
                    placeholder="VD: 5, 3, 20…"
                    className={`${inputCls} tabular-nums font-semibold disabled:opacity-50 disabled:cursor-not-allowed`}
                    required
                  />
                  <span className="text-[11px] text-[#6B7280] mt-1 block">
                    {adminWheelRewardType === 'game_attacks' ? 'Người chơi trúng sẽ nhận đúng số lượt này.' :
                     adminWheelRewardType === 'game_essence_stone' ? 'Số lượng Đá Tinh Hoa gửi thẳng vào túi đồ game.' :
                     adminWheelRewardType === 'game_ring_crystal' ? 'Số lượng Tinh Thể gửi thẳng vào túi đồ game.' :
                     adminWheelRewardType === 'game_boss_chests' || adminWheelRewardType === 'game_royal_chests' ? 'Số lượng rương gửi thẳng vào túi đồ.' :
                     adminWheelRewardType === 'game_coins' ? 'Số xu cộng vào tài khoản game.' :
                     adminWheelRewardType === 'game_shoes_legendary' ? 'Mặc định 1 đôi Giày Huyền Thoại.' :
                     adminWheelRewardType === 'money' ? 'Số tiền cộng vào tài khoản (đ).' :
                     adminWheelRewardType === 'spin' ? 'Số lượt quay cộng thêm.' : 'Số lượng trao thưởng mỗi lần trúng.'}
                  </span>
                </div>

                <div>
                  <label htmlFor="wheel-item-rate" className="text-xs text-[#0A58CA] font-semibold flex items-center justify-between mb-1.5">
                    <span>Tỉ lệ trúng vòng quay</span>
                    <span className="text-[#C81B3A]">*</span>
                  </label>
                  <input
                    id="wheel-item-rate"
                    name="rate"
                    defaultValue={editingWheel?.rate || (
                      adminWheelRewardType === 'game_shoes_legendary' ? '0.5%' :
                      adminWheelRewardType === 'game_essence_stone' ? '10%' :
                      adminWheelRewardType === 'game_ring_crystal' ? '10%' :
                      adminWheelRewardType === 'game_attacks' ? '15%' :
                      adminWheelRewardType === 'game_boss_chests' ? '20%' :
                      adminWheelRewardType === 'game_royal_chests' ? '5%' :
                      adminWheelRewardType === 'game_coins' ? '5%' :
                      adminWheelRewardType === 'none' ? '34.5%' : '10%'
                    )}
                    placeholder="VD: 20% hoặc 5%"
                    className={`${inputCls} tabular-nums font-semibold`}
                    required
                  />
                  <span className="text-[11px] text-[#6B7280] mt-1 block">Tỉ lệ xuất hiện khi quay (VD: 20%, 5%, 0.5%).</span>
                </div>
              </div>

              {/* 4. KHO QUÀ VÀ MÀU SẮC Ô QUÀ */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="wheel-item-qty" className="text-xs text-[#4B5563] font-medium block mb-1.5">
                    Kho quà còn lại (0 = Ẩn/Hết)
                  </label>
                  <input
                    id="wheel-item-qty"
                    name="quantity"
                    type="number"
                    defaultValue={editingWheel?.quantity ?? 999}
                    placeholder="999"
                    className={`${inputCls} tabular-nums font-semibold`}
                    required
                  />
                  <span className="text-[11px] text-[#6B7280] mt-1 block">Nhập 999 để không giới hạn; nhập 0 sẽ tạm ẩn.</span>
                </div>

                <div>
                  <label htmlFor="wheel-item-color" className="text-xs text-[#4B5563] font-medium flex items-center gap-1.5 mb-1.5">
                    <Flame size={13} className="text-[#D9820B]" aria-hidden="true" /> Màu sắc ô trên vòng quay
                  </label>
                  <div className="flex items-center gap-2.5 px-3 input-light h-9">
                    <input
                      id="wheel-item-color"
                      name="color"
                      type="color"
                      defaultValue={editingWheel?.color || (
                        adminWheelRewardType === 'game_shoes_legendary' ? '#f59e0b' :
                        adminWheelRewardType === 'game_essence_stone' ? '#a855f7' :
                        adminWheelRewardType === 'game_ring_crystal' ? '#ec4899' :
                        adminWheelRewardType === 'game_attacks' ? '#3b82f6' :
                        adminWheelRewardType === 'game_boss_chests' ? '#10b981' :
                        adminWheelRewardType === 'game_royal_chests' ? '#8b5cf6' :
                        adminWheelRewardType === 'game_coins' ? '#eab308' :
                        adminWheelRewardType === 'none' ? '#4B5563' : '#f43f5e'
                      )}
                      className="w-8 h-6 rounded cursor-pointer bg-transparent border-0 p-0"
                    />
                    <span className="text-xs text-[#4B5563]">Mã màu nan quạt trên vòng quay</span>
                  </div>
                </div>
              </div>

              {/* 5. ẢNH VẬT PHẨM */}
              <div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-2 gap-2">
                  <span className="text-xs text-[#4B5563] font-medium">Ảnh đại diện vật phẩm (Tùy chọn)</span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setAdminWheelImage(LEGENDARY_SHOES_IMG)}
                      className="text-[11px] bg-[#FEF6E6] hover:bg-[#FEF3C7] text-[#8A4B00] font-medium px-2 py-0.5 rounded border border-[#FDE68A] transition-colors duration-150 cursor-pointer"
                    >Giày</button>
                    <button
                      type="button"
                      onClick={() => setAdminWheelImage('/game-assets/gold_coin.png')}
                      className="text-[11px] bg-[#FEF6E6] hover:bg-[#FEF3C7] text-[#8A4B00] font-medium px-2 py-0.5 rounded border border-[#FDE68A] transition-colors duration-150 cursor-pointer"
                    >Xu</button>
                    <button
                      type="button"
                      onClick={() => setAdminWheelImage('/game-assets/weapon_song_dao.png')}
                      className="text-[11px] bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#0A58CA] font-medium px-2 py-0.5 rounded border border-[#BFDBFE] transition-colors duration-150 cursor-pointer"
                    >Lượt đánh</button>
                    <button
                      type="button"
                      onClick={() => setAdminWheelImage('/game-assets/da_tinh_hoa.png')}
                      className="text-[11px] bg-[#F6F7F9] hover:bg-[#EEF1F5] text-[#0D1117] font-medium px-2 py-0.5 rounded border border-[#E2E6ED] transition-colors duration-150 cursor-pointer"
                    >Đá Tinh Hoa</button>
                    <button
                      type="button"
                      onClick={() => setAdminWheelImage('/game-assets/ring_crystal.png')}
                      className="text-[11px] bg-[#F6F7F9] hover:bg-[#EEF1F5] text-[#0D1117] font-medium px-2 py-0.5 rounded border border-[#E2E6ED] transition-colors duration-150 cursor-pointer"
                    >Tinh Thể</button>
                    <button
                      type="button"
                      onClick={() => setAdminWheelImage('/game-assets/mystery_box_closed.png')}
                      className="text-[11px] bg-[#EAF8F2] hover:bg-[#D1FAE5] text-[#0D8A5E] font-medium px-2 py-0.5 rounded border border-[#A7F3D0] transition-colors duration-150 cursor-pointer"
                    >Hòm Boss</button>
                    <button
                      type="button"
                      onClick={() => setAdminWheelImage('/game-assets/royal_chest.png')}
                      className="text-[11px] bg-[#FEF6E6] hover:bg-[#FEF3C7] text-[#8A4B00] font-medium px-2 py-0.5 rounded border border-[#FDE68A] transition-colors duration-150 cursor-pointer"
                    >Hòm HK</button>
                    {adminWheelImage && (
                      <button
                        type="button"
                        onClick={() => setAdminWheelImage(null)}
                        className="text-[11px] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#C81B3A] font-medium px-1.5 py-0.5 rounded border border-[#FECACA] transition-colors duration-150 cursor-pointer"
                      >Xóa ảnh</button>
                    )}
                  </div>
                </div>

                <div className="border border-dashed border-[#CBD5E1] rounded-xl p-3 text-center hover:bg-[#F6F7F9] transition-colors duration-150 relative group bg-white">
                  <input type="file" aria-label="Tải ảnh đại diện vật phẩm" accept="image/*" onChange={handleWheelImageUpload} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" />
                  {adminWheelImage ? (
                    <div className="relative flex items-center justify-center gap-3">
                      <img src={adminWheelImage} className="h-14 object-contain rounded-lg" alt="Preview" />
                      <div className="text-left text-xs text-[#4B5563]">
                        <p className="font-semibold text-[#0D8A5E]">Đã chọn ảnh</p>
                        <p className="text-[11px] text-[#6B7280]">Bấm hoặc kéo thả để đổi ảnh khác</p>
                      </div>
                    </div>
                  ) : (
                    <div className="text-[#6B7280] flex flex-col items-center py-2">
                      <ImageIcon size={20} className="mb-1" aria-hidden="true" />
                      <span className="text-xs font-medium">Bấm để tải ảnh lên (hoặc chọn nhanh ở trên)</span>
                    </div>
                  )}
                </div>
              </div>

              {/* 6. TÙY CHỌN THÔNG BÁO DISCORD KHI QUAY TRÚNG */}
              <div className="bg-[#F6F7F9] border border-[#E2E6ED] rounded-xl p-3.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-lg shrink-0 bg-white border border-[#E2E6ED] ${adminWheelNotify ? 'text-[#D9820B]' : 'text-[#6B7280]'}`}>
                    <Bell size={16} aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs sm:text-sm font-semibold text-[#0D1117] flex items-center gap-2 flex-wrap">
                      <span>Thông báo Discord khi trúng</span>
                      {adminWheelNotify ? (
                        <span className="text-[11px] bg-[#EAF8F2] text-[#0D8A5E] px-2 py-0.5 rounded-md border border-[#A7F3D0] font-semibold">
                          Đang bật
                        </span>
                      ) : (
                        <span className="text-[11px] bg-white border border-[#E2E6ED] text-[#6B7280] px-2 py-0.5 rounded-md font-medium">
                          Đang tắt
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-[#6B7280] mt-0.5">
                      Bot Discord tự động gửi thông báo khi người chơi quay trúng món này.
                    </p>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    aria-label="Thông báo Discord khi trúng"
                    name="notify_on_win"
                    checked={adminWheelNotify}
                    onChange={(e) => setAdminWheelNotify(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-10 h-5 bg-[#E2E6ED] border border-[#CBD5E1] peer-focus-visible:ring-2 peer-focus-visible:ring-[#0A58CA] rounded-full peer peer-checked:after:translate-x-5 after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-white after:shadow-sm after:rounded-full after:h-3.5 after:w-3.5 after:transition-transform after:duration-150 peer-checked:bg-[#10B981] peer-checked:border-[#10B981]"></div>
                </label>
              </div>

              <div className="flex gap-2.5 pt-3 border-t border-[#E2E6ED]">
                <button type="button" onClick={() => setShowWheelModal(false)} className="w-1/3 btn-surface-secondary rounded-lg !min-h-[38px] !px-3 whitespace-nowrap text-xs sm:text-sm cursor-pointer">
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  className="w-2/3 btn-royal-primary rounded-lg !min-h-[38px] !px-3 whitespace-nowrap text-xs sm:text-sm cursor-pointer"
                >
                  <Save size={15} aria-hidden="true" /> <span className="sm:hidden">Lưu phần thưởng</span><span className="hidden sm:inline">Lưu cài đặt phần thưởng</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminScreen;
