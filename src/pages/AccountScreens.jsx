import React, { useEffect, useRef, useState } from 'react';
import {
  User, Phone, ShieldCheck, CheckCircle2, LogOut, Key, Wallet, Gamepad2,
  Clock, Flame, History, Target, Gift, QrCode, Copy, Check, CheckCheck, AlertCircle,
  RefreshCw, ChevronDown, ChevronUp, Ticket, MessageCircle, Send,
  Eye, EyeOff, ArrowLeftRight, RotateCcw, Swords, CreditCard, Landmark, Crown,
  Camera, Trash2, Lock, Calendar, Bell, BellOff, Image as ImageIcon, X, Loader2
} from 'lucide-react';
import { supabase } from '../supabaseClient';
import {
  getRecordTime,
  getActiveStatus,
  enforceNumberInput,
  getCustomerFriendlyError,
  compressImageFile,
  getShopImageCompressionOptions,
  uploadToImgBB
} from '../utils/shopHelpers';
import {
  buildChatMessageContent,
  createMessageId,
  groupMessagesWithDividers,
  MAX_CHAT_RAW_IMAGE_BYTES,
  mergeMessagesById,
  parseChatMessageContent,
  readBlobAsDataUrl,
  resolveUserOnlineStatus
} from '../utils/chatInboxHelpers';
import { formatVnd } from '../utils/installmentHelpers';
import { findGamePreset } from '../utils/gamePresets';
import CupBoostingSection from '../components/CupBoostingSection';
import { parseBoostRequestInfo, resolveBoostUrgency } from '../utils/boostUrgencyHelpers';
import { resolveBoostSurcharge } from '../utils/boostSurchargeHelpers';
import {
  buildGameTopupHistoryEntries,
  getGameTopupOrderItems,
  isGameTopupRequest,
  parseTransactionAccDetails,
} from '../utils/gameTopupHelpers';
import { isWalletDepositRecord } from '../utils/directQrPaymentHelpers';
import {
  VietQrBankAppsSection,
  VietQrSaveButton,
  useLocalVietQrImage,
} from '../components/VietQrQuickActions';

const formatCurrency = (val) => `${new Intl.NumberFormat('vi-VN').format(Number(val) || 0)}đ`;

const CARD_TELCOS = [
  { id: 'VIETTEL', label: 'Viettel', note: 'Thẻ cào / App' },
  { id: 'VINAPHONE', label: 'Vinaphone', note: 'Thẻ cào / App' },
  { id: 'GARENA', label: 'Garena', note: 'Thẻ game' },
  { id: 'ZING', label: 'Zing', note: 'Thẻ game' },
  { id: 'VCOIN', label: 'Vcoin', note: 'VTC Game' }
];

const CARD_DENOMINATIONS = [
  { value: '10000', label: '10.000đ' },
  { value: '20000', label: '20.000đ' },
  { value: '50000', label: '50.000đ' },
  { value: '100000', label: '100.000đ' },
  { value: '200000', label: '200.000đ' },
  { value: '500000', label: '500.000đ' },
  { value: '1000000', label: '1.000.000đ' }
];

const QUICK_DEPOSIT_AMOUNTS = [20000, 50000, 100000, 200000, 500000, 1000000];

export const SecurityScreen = ({
  currentUser, setCurrentView, showToast, setCurrentUser, setUsersDb, usersDb,
  setProfileTab, profileTab, calculateTotalRecharged, verifyCooldown, handleSendVerification,
  showOldPass, setShowOldPass, showNewPass, setShowNewPass, showConfirmPass, setShowConfirmPass,
  messagesDb, setMessagesDb, messagesEndRef, unreadCount, sendAdminAlert, setConfirmDialog, renderNavbar,
  setRentRequests, setFullScreenImage, onlineUserIds = null, typingUsers = {},
  sendChatTyping = null, chatSoundEnabled = true, onToggleChatSound = null
}) => {
  const avatarInputRef = useRef(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [transferAmountInput, setTransferAmountInput] = useState('');
  const [customerChatDraft, setCustomerChatDraft] = useState('');
  const [customerPendingImage, setCustomerPendingImage] = useState(null);
  const [isSendingCustomerMsg, setIsSendingCustomerMsg] = useState(false);
  const [loadingOlderCustomerMsgs, setLoadingOlderCustomerMsgs] = useState(false);
  const [hasMoreCustomerMsgs, setHasMoreCustomerMsgs] = useState(true);
  const customerChatFileRef = useRef(null);
  const customerChatScrollRef = useRef(null);
  const customerPendingUrlRef = useRef(null);

  useEffect(() => {
    customerPendingUrlRef.current = customerPendingImage?.previewUrl || null;
  }, [customerPendingImage]);

  useEffect(() => {
    return () => {
      if (customerPendingUrlRef.current) {
        try { URL.revokeObjectURL(customerPendingUrlRef.current); } catch { /* ignore */ }
      }
    };
  }, []);

  if (!currentUser) return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#0D1117] font-sans flex flex-col items-center justify-center px-4">
      <div className="bg-[#FFFFFF] border border-[#E2E6ED] rounded-2xl shadow-[0_2px_10px_rgba(13,17,23,0.04)] p-6 sm:p-8 max-w-md w-full text-center">
        <div className="w-12 h-12 rounded-full bg-[#FEF6E6] border border-[#FDE68A] flex items-center justify-center mx-auto mb-3.5">
          <AlertCircle size={24} className="text-[#8A4B00]" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold tracking-[-0.01em] text-[#0D1117] text-balance mb-2">
          Phiên đăng nhập đã hết hạn
        </h1>
        <p className="text-sm text-[#4B5563] mb-6 leading-relaxed">
          Vui lòng đăng nhập lại để xem và quản lý thông tin tài khoản của bạn.
        </p>
        <button type="button" onClick={() => setCurrentView('login')} className="btn-ps-primary rounded-full w-full min-h-[44px]">
          Đi tới trang đăng nhập
        </button>
      </div>
    </div>
  );

  const handleAvatarFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !currentUser) return;
    if (file.size > 5 * 1024 * 1024) {
      return showToast('Ảnh đại diện tối đa 5MB.', 'error');
    }

    setIsUploadingAvatar(true);
    try {
      let fileToUpload = file;
      try {
        fileToUpload = await compressImageFile(file, getShopImageCompressionOptions('avatar'));
      } catch (compErr) {
        console.warn('Bỏ qua nén avatar, dùng file gốc:', compErr);
      }

      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
        reader.readAsDataURL(fileToUpload);
      });

      const imgUrl = await uploadToImgBB(dataUrl, 'avatar');
      if (!imgUrl || String(imgUrl).startsWith('data:image')) {
        throw new Error('Không thể lưu ảnh lên máy chủ CDN.');
      }

      const { error } = await supabase
        .from('users')
        .update({ avatar_url: imgUrl })
        .eq('id', currentUser.id);
      if (error) throw error;

      const updatedUser = { ...currentUser, avatar_url: imgUrl };
      setCurrentUser(updatedUser);
      localStorage.setItem('shop_cached_user', JSON.stringify(updatedUser));
      setUsersDb(prev => prev.map(u => (u.id === currentUser.id ? updatedUser : u)));
      showToast('Đã cập nhật ảnh đại diện!');
    } catch (err) {
      console.error(err);
      showToast('Lỗi khi tải ảnh đại diện lên!', 'error');
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleRemoveAvatarLocal = async () => {
    if (!currentUser?.avatar_url) return;
    setIsUploadingAvatar(true);
    try {
      const { error } = await supabase
        .from('users')
        .update({ avatar_url: null })
        .eq('id', currentUser.id);
      if (error) throw error;

      const updatedUser = { ...currentUser, avatar_url: null };
      setCurrentUser(updatedUser);
      localStorage.setItem('shop_cached_user', JSON.stringify(updatedUser));
      setUsersDb(prev => prev.map(u => (u.id === currentUser.id ? updatedUser : u)));
      showToast('Đã gỡ ảnh đại diện!');
    } catch (err) {
      console.error(err);
      showToast('Lỗi khi gỡ ảnh đại diện!', 'error');
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleUpdateInfo = async (e) => {
    e.preventDefault();
    const newEmail = e.target.email.value;
    const newPhone = e.target.phone.value;
    const newName = e.target.name.value;

    const updatePayload = { name: newName, phone: newPhone, email: newEmail };
    if (newEmail !== currentUser.email) {
      updatePayload.is_email_verified = false;
    }

    const { error: dbError } = await supabase
      .from('users')
      .update(updatePayload)
      .eq('id', currentUser?.id);

    if (dbError) return showToast('Lỗi cập nhật bảng: ' + dbError.message, 'error');

    if (newEmail !== currentUser.email) {
      const { error: authErr } = await supabase.auth.updateUser({ email: newEmail });
      if (authErr) {
        return showToast('Lỗi Auth: ' + authErr.message, 'error');
      }
      showToast('Đã đổi Email! Bạn cần xác thực lại Email mới.', 'success');
    } else {
      showToast('Đã cập nhật thông tin thành công!');
    }

    const updatedUser = {
      ...currentUser,
      name: newName,
      phone: newPhone,
      email: newEmail,
      ...(newEmail !== currentUser.email ? { is_email_verified: false } : {})
    };
    setCurrentUser(updatedUser);
    localStorage.setItem('shop_cached_user', JSON.stringify(updatedUser));
    setUsersDb(usersDb.map(u => (u.id === currentUser?.id ? updatedUser : u)));
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    const newPass = e.target.newPass.value;
    if (e.target.newPass.value !== e.target.confirmPass.value) {
      return showToast('Mật khẩu xác nhận không khớp!', 'error');
    }

    const { error: authErr } = await supabase.auth.updateUser({ password: newPass });
    if (authErr) return showToast('Lỗi: ' + authErr.message, 'error');

    await supabase.from('users').update({ password: newPass }).eq('id', currentUser?.id);

    setCurrentUser({ ...currentUser, password: newPass });
    showToast('Đổi mật khẩu đăng nhập thành công!');
    e.target.reset();
  };

  const clearCustomerPendingImage = () => {
    setCustomerPendingImage((prev) => {
      if (prev?.previewUrl) {
        try { URL.revokeObjectURL(prev.previewUrl); } catch { /* ignore */ }
      }
      return null;
    });
    if (customerChatFileRef.current) {
      customerChatFileRef.current.value = '';
    }
  };

  const handleSelectCustomerChatImage = (file) => {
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
    setCustomerPendingImage((prev) => {
      if (prev?.previewUrl) {
        try { URL.revokeObjectURL(prev.previewUrl); } catch { /* ignore */ }
      }
      return { file, previewUrl };
    });
  };

  const handleLoadOlderCustomerMessages = async () => {
    if (!currentUser?.id || loadingOlderCustomerMsgs || userMessages.length === 0) return;
    const sorted = [...userMessages].sort((a, b) => Number(a.timestamp || 0) - Number(b.timestamp || 0));
    const oldestTs = Number(sorted[0]?.timestamp || 0);
    if (!oldestTs) return;

    const scrollEl = customerChatScrollRef.current;
    const prevScrollHeight = scrollEl ? scrollEl.scrollHeight : 0;
    const prevScrollTop = scrollEl ? scrollEl.scrollTop : 0;

    setLoadingOlderCustomerMsgs(true);
    try {
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .or(`senderId.eq.${currentUser.id},receiverId.eq.${currentUser.id}`)
        .lt('timestamp', oldestTs)
        .order('timestamp', { ascending: false })
        .limit(50);

      if (error) {
        showToast('Không thể tải tin nhắn cũ: ' + getCustomerFriendlyError(error), 'error');
        return;
      }
      const rows = Array.isArray(data) ? data : [];
      if (rows.length > 0) {
        setMessagesDb((prev) => mergeMessagesById(prev, rows));
        requestAnimationFrame(() => {
          const el = customerChatScrollRef.current;
          if (el) {
            el.scrollTop = prevScrollTop + (el.scrollHeight - prevScrollHeight);
          }
        });
      }
      setHasMoreCustomerMsgs(rows.length === 50);
    } catch (err) {
      showToast('Không thể tải tin nhắn cũ: ' + (err?.message || 'Lỗi kết nối'), 'error');
    } finally {
      setLoadingOlderCustomerMsgs(false);
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    const input = customerChatDraft.trim();
    const pendingImg = customerPendingImage;
    if ((!input && !pendingImg) || !currentUser || isSendingCustomerMsg) return;

    let adminId = null;
    if (usersDb && usersDb.length > 0) {
      const adminUser = usersDb.find(u => u.role?.toLowerCase() === 'admin');
      if (adminUser) adminId = adminUser.id;
    }

    if (!adminId) {
      const { data } = await supabase.from('users').select('id, role');
      if (data) {
        const foundAdmin = data.find(u => u.role?.toLowerCase() === 'admin');
        if (foundAdmin) adminId = foundAdmin.id;
      }
    }

    if (!adminId) return showToast('Hiện tại không có Admin trực tuyến!', 'error');

    setIsSendingCustomerMsg(true);
    let uploadedImageUrl = '';
    if (pendingImg?.file) {
      try {
        const compressed = await compressImageFile(
          pendingImg.file,
          getShopImageCompressionOptions('chat')
        );
        const dataUrl = await readBlobAsDataUrl(compressed);
        uploadedImageUrl = await uploadToImgBB(dataUrl, 'chat');
      } catch (err) {
        showToast('Tải ảnh lên thất bại: ' + (err?.message || 'Lỗi không xác định'), 'error');
        setIsSendingCustomerMsg(false);
        return;
      }
    }

    const finalContent = buildChatMessageContent({ text: input, imageUrl: uploadedImageUrl });
    if (!finalContent) {
      setIsSendingCustomerMsg(false);
      return;
    }

    const newMsg = {
      id: createMessageId(),
      senderId: currentUser?.id,
      receiverId: adminId,
      content: finalContent,
      timestamp: Date.now(),
      isRead: false
    };

    sendChatTyping?.(adminId, false);
    setCustomerChatDraft('');
    clearCustomerPendingImage();
    setMessagesDb(prev => {
      if (prev.find(m => m.id === newMsg.id)) return prev;
      return [...prev, newMsg];
    });

    try {
      const { error } = await supabase.from('messages').insert([newMsg]);
      if (error) {
        setMessagesDb(prev => prev.filter(m => m.id !== newMsg.id));
        setCustomerChatDraft(input);
        showToast('Gửi tin nhắn thất bại: ' + getCustomerFriendlyError(error), 'error');
        return;
      }
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
      const alertText = uploadedImageUrl
        ? (input ? `[Hình ảnh] ${input}` : '[Hình ảnh]')
        : input;
      sendAdminAlert('TIN NHẮN HỖ TRỢ', `Khách ${currentUser?.name} vừa nhắn: "${alertText}"`);
    } finally {
      setIsSendingCustomerMsg(false);
    }
  };

  const userMessages = messagesDb.filter(m => m.senderId === currentUser?.id || m.receiverId === currentUser?.id);
  const totalRecharged = calculateTotalRecharged(currentUser?.id);
  const isVipMember = totalRecharged >= 3000000;
  const vipProgress = Math.min((totalRecharged / 3000000) * 100, 100);
  const avatarInitial = (currentUser?.name || currentUser?.email || 'U').trim().charAt(0).toUpperCase();

  const profileTabs = [
    { id: 'info', label: 'Quản lý chung', icon: <User size={15} aria-hidden="true" /> },
    { id: 'transfer', label: 'Chuyển tiền', icon: <ArrowLeftRight size={15} aria-hidden="true" /> },
    { id: 'vip', label: 'Quyền lợi VIP', icon: <Crown size={15} aria-hidden="true" /> },
    ...(currentUser?.role !== 'admin'
      ? [{ id: 'inbox', label: 'Hộp thư hỗ trợ', icon: <MessageCircle size={15} aria-hidden="true" />, badge: unreadCount }]
      : [])
  ];

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#0D1117] font-sans pb-24 md:pb-12">
      {renderNavbar()}
      <main className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
        <header className="border-b border-[#E2E6ED] pb-4 mb-6">
          <h1 className="text-xl sm:text-2xl font-bold tracking-[-0.01em] text-[#0D1117] text-balance">
            Tài khoản &amp; Bảo mật
          </h1>
          <p className="text-sm text-[#4B5563] mt-1">
            Quản lý hồ sơ cá nhân, mật khẩu, chuyển tiền nội bộ và quyền lợi thành viên.
          </p>
        </header>

        {/* TÓM TẮT TÀI KHOẢN */}
        <section className={`${profileTab === 'inbox' ? 'hidden md:block' : 'block'} bg-[#FFFFFF] border border-[#E2E6ED] rounded-2xl shadow-[0_2px_10px_rgba(13,17,23,0.04)] p-5 sm:p-6 mb-6`}>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="flex items-start sm:items-center gap-3.5 min-w-0">
              <div className="relative shrink-0">
                <div
                  className={`w-14 h-14 rounded-full bg-[#EEF1F5] border-2 flex items-center justify-center overflow-hidden ${
                    isVipMember ? 'border-[#D9820B]' : 'border-[#0A58CA]/30'
                  }`}
                >
                  {currentUser?.avatar_url ? (
                    <img
                      src={currentUser.avatar_url}
                      alt={currentUser.name || 'Avatar'}
                      width={56}
                      height={56}
                      className="w-full h-full object-cover img-outline-light"
                    />
                  ) : (
                    <span className="text-lg font-bold text-[#0D1117]">{avatarInitial}</span>
                  )}
                </div>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={handleAvatarFileChange}
                  aria-label="Tải lên ảnh đại diện mới"
                />
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base sm:text-lg font-bold text-[#0D1117] truncate">
                    {currentUser?.name || 'Thành viên'}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border inline-flex items-center gap-1 ${
                      isVipMember
                        ? 'bg-[#FEF6E6] text-[#8A4B00] border-[#FDE68A]'
                        : 'bg-[#EEF1F5] text-[#4B5563] border-[#E2E6ED]'
                    }`}
                  >
                    <Crown size={12} aria-hidden="true" />
                    <span>{isVipMember ? 'VIP' : 'Thành viên'}</span>
                  </span>
                  {currentUser?.is_email_verified && (
                    <span className="px-2 py-0.5 rounded-full bg-[#EAF8F2] border border-[#A7F3D0] text-xs font-medium text-[#065F46] inline-flex items-center gap-1">
                      <CheckCircle2 size={12} aria-hidden="true" />
                      <span>Đã xác thực</span>
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1 text-xs text-[#4B5563]">
                  <span className="tabular-nums text-[#6B7280]" translate="no">
                    ID: {currentUser?.id}
                  </span>
                  <span className="truncate">{currentUser?.email || 'Chưa cập nhật email'}</span>
                  {currentUser?.phone && <span className="tabular-nums">{currentUser.phone}</span>}
                </div>

                <div className="flex flex-wrap items-center gap-2 mt-2.5">
                  <button
                    type="button"
                    disabled={isUploadingAvatar}
                    onClick={() => avatarInputRef.current?.click()}
                    className="min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-full bg-[#EEF1F5] hover:bg-[#E2E6ED] border border-[#E2E6ED] text-xs font-medium text-[#0D1117] inline-flex items-center gap-1.5 active:scale-[0.96] transition-[background-color,border-color,transform] duration-150 disabled:opacity-50"
                  >
                    {isUploadingAvatar ? (
                      <RefreshCw size={13} className="animate-spin" aria-hidden="true" />
                    ) : (
                      <Camera size={13} aria-hidden="true" />
                    )}
                    <span>{isUploadingAvatar ? 'Đang tải ảnh…' : 'Đổi ảnh đại diện'}</span>
                  </button>
                  {currentUser?.avatar_url && (
                    <button
                      type="button"
                      disabled={isUploadingAvatar}
                      onClick={handleRemoveAvatarLocal}
                      className="min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-full bg-[#FFFFFF] hover:bg-[#FEF2F2] border border-[#E2E6ED] hover:border-[#FECACA] text-xs font-medium text-[#C81B3A] inline-flex items-center gap-1 active:scale-[0.96] transition-[background-color,border-color,color,transform] duration-150 disabled:opacity-50"
                    >
                      <Trash2 size={13} aria-hidden="true" />
                      <span>Gỡ ảnh</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4 lg:gap-6 pt-4 lg:pt-0 border-t lg:border-t-0 lg:border-l border-[#E2E6ED] lg:pl-6 shrink-0">
              <div className="min-w-0">
                <span className="text-xs text-[#6B7280] block">Số dư ví</span>
                <span className="tabular-nums text-sm sm:text-base font-bold text-[#0D8A5E] mt-0.5 block truncate">
                  {formatCurrency(currentUser?.balance || 0)}
                </span>
              </div>
              <div className="min-w-0">
                <span className="text-xs text-[#6B7280] block">Lượt quay</span>
                <span className="tabular-nums text-sm sm:text-base font-semibold text-[#0D1117] mt-0.5 block truncate">
                  {new Intl.NumberFormat('vi-VN').format(currentUser?.spins || 0)}
                </span>
              </div>
              <div className="col-span-2 sm:col-span-1 min-w-0">
                <span className="text-xs text-[#6B7280] block">Tích lũy VIP</span>
                <span className="tabular-nums text-sm sm:text-base font-semibold text-[#8A4B00] mt-0.5 block truncate">
                  {formatCurrency(totalRecharged)}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3.5 border-t border-[#EEF1F5]">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-1.5">
              <span className="text-[#4B5563]">
                Tiến trình lên VIP (miễn phí chuyển tiền nội bộ &amp; ưu tiên hỗ trợ)
              </span>
              <span className="tabular-nums text-[#0D1117] font-semibold">
                {formatCurrency(totalRecharged)} / 3.000.000đ
              </span>
            </div>
            <div className="w-full h-2 bg-[#EEF1F5] border border-[#E2E6ED] rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-[width] duration-300 ${isVipMember ? 'bg-[#0D8A5E]' : 'bg-[#D9820B]'}`}
                style={{ width: `${vipProgress}%` }}
              />
            </div>
          </div>
        </section>

        {/* 4 UNDERLINE TABS */}
        <div
          role="tablist"
          aria-label="Mục tài khoản"
          className="border-b border-[#E2E6ED] flex flex-nowrap overflow-x-auto scrollbar-hide gap-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap justify-start mb-6"
        >
          {profileTabs.map(tab => {
            const isActive = profileTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setProfileTab(tab.id)}
                className={`shrink-0 min-h-[44px] px-3 sm:px-4 py-2 text-xs sm:text-[13px] font-medium whitespace-nowrap inline-flex items-center gap-1.5 border-b-2 -mb-px transition-colors duration-150 ${
                  isActive
                    ? 'border-[#0A58CA] text-[#0A58CA] font-semibold'
                    : 'border-transparent text-[#6B7280] hover:text-[#0D1117]'
                }`}
              >
                <span className={isActive ? 'text-[#0A58CA]' : 'text-[#6B7280]'}>{tab.icon}</span>
                <span>{tab.label}</span>
                {tab.badge > 0 && (
                  <span className="tabular-nums text-[11px] font-semibold px-1.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#0A58CA]">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {profileTab === 'info' && (
          <div className="space-y-6 max-w-3xl">
            <section className="bg-[#FFFFFF] border border-[#E2E6ED] rounded-2xl shadow-[0_2px_10px_rgba(13,17,23,0.04)] p-5 sm:p-6">
              <h2 className="text-base font-semibold text-[#0D1117] pb-3 mb-4 border-b border-[#E2E6ED]">
                Thông tin cá nhân
              </h2>
              <form className="space-y-4" onSubmit={handleUpdateInfo}>
                <div>
                  <label htmlFor="profile-name" className="text-xs font-medium text-[#4B5563] mb-1.5 block">
                    Tên hiển thị
                  </label>
                  <input
                    id="profile-name"
                    name="name"
                    defaultValue={currentUser?.name}
                    autoComplete="name"
                    className="input-light w-full px-3.5 py-2.5 min-h-[44px] text-sm"
                    required
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="profile-phone" className="text-xs font-medium text-[#4B5563] mb-1.5 block">
                      Số điện thoại
                    </label>
                    <input
                      id="profile-phone"
                      name="phone"
                      type="tel"
                      inputMode="numeric"
                      pattern="[0-9]{10,11}"
                      maxLength="11"
                      onInput={enforceNumberInput}
                      defaultValue={currentUser?.phone}
                      autoComplete="tel"
                      spellCheck={false}
                      className="input-light w-full px-3.5 py-2.5 min-h-[44px] tabular-nums text-sm"
                      required
                      title="Nhập 10-11 số"
                    />
                  </div>
                  <div>
                    <div className="flex flex-wrap justify-between items-center gap-2 mb-1.5">
                      <label htmlFor="profile-email" className="text-xs font-medium text-[#4B5563] block">
                        Email
                      </label>
                      {currentUser?.is_email_verified ? (
                        <span className="text-xs text-[#065F46] font-medium inline-flex items-center gap-1">
                          <CheckCircle2 size={12} aria-hidden="true" />
                          <span>Đã xác thực</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={handleSendVerification}
                          disabled={verifyCooldown > 0}
                          className={`text-xs font-medium px-2.5 py-1 rounded-full border transition-colors duration-150 inline-flex items-center gap-1 ${
                            verifyCooldown > 0
                              ? 'bg-[#EEF1F5] text-[#6B7280] border-[#E2E6ED] cursor-not-allowed'
                              : 'bg-[#FEF2F2] text-[#C81B3A] border-[#FECACA] hover:bg-[#FEE2E2]'
                          }`}
                        >
                          {verifyCooldown > 0 ? (
                            <>
                              <Clock size={12} aria-hidden="true" />
                              <span className="tabular-nums">Gửi lại sau {verifyCooldown}s</span>
                            </>
                          ) : (
                            'Chưa xác thực — Gửi mã OTP'
                          )}
                        </button>
                      )}
                    </div>
                    <input
                      id="profile-email"
                      name="email"
                      type="email"
                      defaultValue={currentUser?.email}
                      autoComplete="email"
                      spellCheck={false}
                      className="input-light w-full px-3.5 py-2.5 min-h-[44px] text-sm"
                      required
                    />
                  </div>
                </div>
                <div className="pt-1">
                  <button type="submit" className="btn-ps-primary rounded-full w-full sm:w-auto px-6 min-h-[44px]">
                    Lưu thông tin
                  </button>
                </div>
              </form>
            </section>

            <section className="bg-[#FFFFFF] border border-[#E2E6ED] rounded-2xl shadow-[0_2px_10px_rgba(13,17,23,0.04)] p-5 sm:p-6">
              <h2 className="text-base font-semibold text-[#0D1117] pb-3 mb-4 border-b border-[#E2E6ED] flex items-center gap-2">
                <Key size={16} className="text-[#0A58CA]" aria-hidden="true" />
                <span>Đổi mật khẩu</span>
              </h2>
              <form className="space-y-4" onSubmit={handleChangePassword}>
                <div>
                  <label htmlFor="profile-old-pass" className="text-xs font-medium text-[#4B5563] mb-1.5 block">
                    Mật khẩu hiện tại
                  </label>
                  <div className="relative">
                    <input
                      id="profile-old-pass"
                      name="oldPass"
                      type={showOldPass ? 'text' : 'password'}
                      placeholder="Nhập mật khẩu hiện tại…"
                      autoComplete="current-password"
                      className="input-light w-full px-3.5 py-2.5 min-h-[44px] pr-12 text-sm"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowOldPass(!showOldPass)}
                      aria-label={showOldPass ? 'Ẩn mật khẩu hiện tại' : 'Hiện mật khẩu hiện tại'}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-lg text-[#6B7280] hover:text-[#0D1117] hover:bg-[#EEF1F5] transition-colors duration-150"
                    >
                      {showOldPass ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="profile-new-pass" className="text-xs font-medium text-[#4B5563] mb-1.5 block">
                      Mật khẩu mới
                    </label>
                    <div className="relative">
                      <input
                        id="profile-new-pass"
                        name="newPass"
                        type={showNewPass ? 'text' : 'password'}
                        placeholder="Nhập mật khẩu mới…"
                        autoComplete="new-password"
                        className="input-light w-full px-3.5 py-2.5 min-h-[44px] pr-12 text-sm"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPass(!showNewPass)}
                        aria-label={showNewPass ? 'Ẩn mật khẩu mới' : 'Hiện mật khẩu mới'}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-lg text-[#6B7280] hover:text-[#0D1117] hover:bg-[#EEF1F5] transition-colors duration-150"
                      >
                        {showNewPass ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="profile-confirm-pass" className="text-xs font-medium text-[#4B5563] mb-1.5 block">
                      Xác nhận mật khẩu mới
                    </label>
                    <div className="relative">
                      <input
                        id="profile-confirm-pass"
                        name="confirmPass"
                        type={showConfirmPass ? 'text' : 'password'}
                        placeholder="Nhập lại mật khẩu mới…"
                        autoComplete="new-password"
                        className="input-light w-full px-3.5 py-2.5 min-h-[44px] pr-12 text-sm"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPass(!showConfirmPass)}
                        aria-label={showConfirmPass ? 'Ẩn xác nhận mật khẩu' : 'Hiện xác nhận mật khẩu'}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-lg text-[#6B7280] hover:text-[#0D1117] hover:bg-[#EEF1F5] transition-colors duration-150"
                      >
                        {showConfirmPass ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                      </button>
                    </div>
                  </div>
                </div>
                <div className="pt-1">
                  <button type="submit" className="btn-ps-secondary-light rounded-full w-full sm:w-auto px-6 min-h-[44px]">
                    Cập nhật mật khẩu
                  </button>
                </div>
              </form>
            </section>

            <section className="bg-[#FFFFFF] border border-[#E2E6ED] rounded-2xl shadow-[0_2px_10px_rgba(13,17,23,0.04)] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-[#0D1117]">Phiên đăng nhập</h2>
                <p className="text-xs text-[#4B5563] mt-0.5">Đăng xuất khỏi thiết bị hiện tại một cách an toàn.</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setConfirmDialog({
                    title: 'Đăng xuất',
                    message: 'Bạn có chắc muốn đăng xuất khỏi hệ thống?',
                    onConfirm: async () => {
                      await supabase.auth.signOut();
                      localStorage.removeItem('shop_cached_user');
                      localStorage.removeItem('shop_user_id');
                      localStorage.removeItem('shop_rent_db');
                      setRentRequests?.([]);
                      setCurrentUser(null);
                      setCurrentView('dashboard');
                      showToast('Đã đăng xuất an toàn!');
                    }
                  });
                }}
                className="btn-ps-danger rounded-full w-full sm:w-auto shrink-0 min-h-[44px]"
              >
                <LogOut size={16} aria-hidden="true" />
                <span>Đăng xuất</span>
              </button>
            </section>
          </div>
        )}

        {profileTab === 'transfer' && (() => {
          const senderIsVip = isVipMember;
          const TRANSFER_FEE_RATE = 0.025;
          const parsedTransfer = parseInt(transferAmountInput, 10) || 0;
          const previewFee = parsedTransfer > 0 ? (senderIsVip ? 0 : Math.ceil(parsedTransfer * TRANSFER_FEE_RATE)) : 0;
          const previewTotal = parsedTransfer + previewFee;

          return (
            <div className="space-y-5 max-w-2xl">
              <section className="bg-[#FFFFFF] border border-[#E2E6ED] rounded-2xl shadow-[0_2px_10px_rgba(13,17,23,0.04)] p-5 sm:p-6">
                <h2 className="text-base font-semibold text-[#0D1117] pb-3 mb-4 border-b border-[#E2E6ED]">
                  Chuyển tiền cho thành viên khác
                </h2>

                <div
                  className={`rounded-xl px-3.5 py-2.5 mb-5 border text-xs flex items-start gap-2.5 ${
                    senderIsVip
                      ? 'bg-[#EAF8F2] border-[#A7F3D0] text-[#065F46]'
                      : 'bg-[#FEF6E6] border-[#FDE68A] text-[#8A4B00]'
                  }`}
                >
                  {senderIsVip ? (
                    <CheckCircle2 size={15} className="shrink-0 mt-0.5" aria-hidden="true" />
                  ) : (
                    <AlertCircle size={15} className="text-[#D9820B] shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                  <div>
                    {senderIsVip ? (
                      <span>Đặc quyền VIP: bạn được miễn phí chuyển tiền toàn hệ thống.</span>
                    ) : (
                      <span>
                        Phí chuyển tiền là <strong className="tabular-nums text-[#0D1117]">2.5%</strong> mỗi giao dịch. Đạt VIP (nạp tích lũy <strong className="tabular-nums text-[#8A4B00]">3.000.000đ</strong>) để miễn phí.
                      </span>
                    )}
                  </div>
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const phone = e.target.receiverPhone.value.trim();
                    const amount = parseInt(e.target.transferAmount.value, 10);

                    if (!phone || !amount || amount <= 0) return showToast('Vui lòng nhập đầy đủ thông tin!', 'error');
                    if (amount < 1000) return showToast('Số tiền chuyển tối thiểu là 1.000đ!', 'error');

                    const fee = senderIsVip ? 0 : Math.ceil(amount * TRANSFER_FEE_RATE);
                    const totalDeduct = amount + fee;

                    if (currentUser.balance < totalDeduct) {
                      return showToast(
                        `Số dư không đủ! Cần ${new Intl.NumberFormat('vi-VN').format(totalDeduct)}đ (gồm phí ${new Intl.NumberFormat('vi-VN').format(fee)}đ). Bạn chỉ có ${new Intl.NumberFormat('vi-VN').format(currentUser.balance)}đ.`,
                        'error'
                      );
                    }

                    const receiver = usersDb.find(u => u.phone === phone);
                    if (!receiver) {
                      const { data: dbUser } = await supabase
                        .from('users')
                        .select('id, name, phone, email, balance, spins, rentFund, role, is_trusted, is_cccd_verified, is_email_verified, avatar_url, last_active, is_locked, cccd_number, created_at')
                        .eq('phone', phone)
                        .single();
                      if (!dbUser) return showToast('Không tìm thấy tài khoản với SĐT này!', 'error');
                      handleTransferMoney(dbUser, amount, fee, totalDeduct, e.target);
                    } else {
                      if (receiver.id === currentUser.id) return showToast('Không thể chuyển tiền cho chính mình!', 'error');
                      handleTransferMoney(receiver, amount, fee, totalDeduct, e.target);
                    }

                    async function handleTransferMoney(receiverObj, amt, transferFee, totalAmount, formEl) {
                      if (receiverObj.id === currentUser.id) return showToast('Không thể chuyển tiền cho chính mình!', 'error');
                      if (currentUser.balance < totalAmount) {
                        return showToast(`Số dư không đủ! Cần ${new Intl.NumberFormat('vi-VN').format(totalAmount)}đ.`, 'error');
                      }

                      const feeText = transferFee > 0
                        ? `\n\nPhí chuyển tiền (2.5%): ${new Intl.NumberFormat('vi-VN').format(transferFee)}đ\nTổng trừ: ${new Intl.NumberFormat('vi-VN').format(totalAmount)}đ`
                        : '\n\nVIP: Miễn phí chuyển tiền!';

                      setConfirmDialog({
                        title: 'Xác nhận chuyển tiền',
                        message: `Chuyển ${new Intl.NumberFormat('vi-VN').format(amt)}đ cho "${receiverObj.name}" (SĐT: ${receiverObj.phone})?${feeText}\n\nSố dư sau giao dịch: ${new Intl.NumberFormat('vi-VN').format(currentUser.balance - totalAmount)}đ`,
                        onConfirm: async () => {
                          const { data: liveSender } = await supabase
                            .from('users')
                            .select('id, name, phone, email, balance, spins, rentFund, role, is_trusted, is_cccd_verified, is_email_verified, avatar_url, last_active, is_locked, cccd_number, created_at')
                            .eq('id', currentUser.id)
                            .single();
                          const { data: liveReceiver } = await supabase
                            .from('users')
                            .select('id, name, phone, email, balance, spins, rentFund, role, is_trusted, is_cccd_verified, is_email_verified, avatar_url, last_active, is_locked, cccd_number, created_at')
                            .eq('id', receiverObj.id)
                            .single();
                          if (!liveSender || !liveReceiver) return showToast('Lỗi hệ thống!', 'error');
                          if (liveSender.balance < totalAmount) return showToast('Số dư không đủ (đã tính phí)!', 'error');

                          const now = new Date().toLocaleDateString('vi-VN') + ' ' + new Date().toLocaleTimeString('vi-VN');
                          const feeNote = transferFee > 0 ? ` (Phí: ${new Intl.NumberFormat('vi-VN').format(transferFee)}đ)` : ' (VIP miễn phí)';

                          const txSender = {
                            id: `TF${Date.now()}S`,
                            user: liveSender.name,
                            action: `Chuyển tiền cho ${liveReceiver.name} (${liveReceiver.phone})${feeNote}`,
                            amount: -totalAmount,
                            date: now,
                            status: 'Thành công',
                            type: 'transfer_out',
                            accDetails: { balanceAfter: liveSender.balance - totalAmount, fundAfter: liveSender.rentFund || 0, fee: transferFee, originalAmount: amt }
                          };
                          const txReceiver = {
                            id: `TF${Date.now()}R`,
                            user: liveReceiver.name,
                            action: `Nhận tiền từ ${liveSender.name} (${liveSender.phone})`,
                            amount: amt,
                            date: now,
                            status: 'Thành công',
                            type: 'transfer_in',
                            accDetails: { balanceAfter: liveReceiver.balance + amt, fundAfter: liveReceiver.rentFund || 0 }
                          };

                          const { data: rpcData, error: rpcError } = await supabase.rpc('rpc_transfer_money', {
                            p_receiver_phone: receiverObj.phone,
                            p_amount: amt,
                            p_fee: transferFee,
                            p_tx_sender: txSender,
                            p_tx_receiver: txReceiver
                          });

                          if (rpcError || !rpcData?.success) {
                            return showToast(rpcError?.message || rpcData?.message || 'Lỗi chuyển tiền!', 'error');
                          }

                          const updatedSender = { ...currentUser, balance: liveSender.balance - totalAmount };
                          setCurrentUser(updatedSender);
                          localStorage.setItem('shop_cached_user', JSON.stringify(updatedSender));
                          setUsersDb(usersDb.map(u => (u.id === currentUser.id ? updatedSender : u.id === receiverObj.id ? { ...u, balance: liveReceiver.balance + amt } : u)));

                          formEl.reset();
                          setTransferAmountInput('');
                          const successMsg = transferFee > 0
                            ? `Đã chuyển ${new Intl.NumberFormat('vi-VN').format(amt)}đ cho ${liveReceiver.name}! (Phí: ${new Intl.NumberFormat('vi-VN').format(transferFee)}đ)`
                            : `Đã chuyển ${new Intl.NumberFormat('vi-VN').format(amt)}đ cho ${liveReceiver.name} thành công!`;
                          showToast(successMsg);
                          sendAdminAlert('CHUYỂN TIỀN', `${liveSender.name} vừa chuyển ${new Intl.NumberFormat('vi-VN').format(amt)}đ cho ${liveReceiver.name}.${transferFee > 0 ? ` Phí: ${new Intl.NumberFormat('vi-VN').format(transferFee)}đ.` : ' (VIP miễn phí)'}`);
                        }
                      });
                    }
                  }}
                  className="space-y-4"
                >
                  <div>
                    <label htmlFor="transfer-phone" className="text-xs font-medium text-[#4B5563] mb-1.5 block">
                      SĐT người nhận
                    </label>
                    <div className="relative">
                      <Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6B7280]" aria-hidden="true" />
                      <input
                        id="transfer-phone"
                        name="receiverPhone"
                        type="tel"
                        inputMode="numeric"
                        pattern="[0-9]{10,11}"
                        maxLength="11"
                        onInput={enforceNumberInput}
                        autoComplete="off"
                        spellCheck={false}
                        required
                        placeholder="09xxxxxxxx…"
                        className="input-light w-full pl-10 pr-3.5 py-2.5 min-h-[44px] tabular-nums text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="transfer-amount" className="text-xs font-medium text-[#4B5563] mb-1.5 block">
                      Số tiền chuyển (VNĐ)
                    </label>
                    <div className="relative">
                      <Wallet size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6B7280]" aria-hidden="true" />
                      <input
                        id="transfer-amount"
                        name="transferAmount"
                        type="number"
                        inputMode="numeric"
                        min="1000"
                        autoComplete="off"
                        required
                        onChange={e => setTransferAmountInput(e.target.value)}
                        placeholder="Tối thiểu 1.000…"
                        className="input-light w-full pl-10 pr-3.5 py-2.5 min-h-[44px] tabular-nums text-sm"
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B7280] mt-1.5">
                      <span>
                        Số dư khả dụng: <span className="text-[#0D8A5E] tabular-nums font-semibold">{formatCurrency(currentUser?.balance || 0)}</span>
                      </span>
                      {parsedTransfer >= 1000 && (
                        <span className="tabular-nums text-[#0D1117]">
                          Tổng trừ: <strong>{formatCurrency(previewTotal)}</strong>
                          {previewFee > 0 ? ` (phí ${formatCurrency(previewFee)})` : ' (miễn phí VIP)'}
                        </span>
                      )}
                    </div>
                  </div>
                  <button type="submit" className="btn-ps-primary rounded-full w-full min-h-[44px]">
                    <ArrowLeftRight size={16} aria-hidden="true" />
                    <span>Chuyển tiền</span>
                  </button>
                </form>
              </section>

              <section className="bg-[#EEF1F5] border border-[#E2E6ED] rounded-2xl p-4 text-xs text-[#4B5563] space-y-1.5 leading-relaxed">
                <p className="text-[#0D1117] font-semibold">Lưu ý giao dịch</p>
                <p>• Giao dịch không thể hoàn tác — kiểm tra kỹ SĐT người nhận trước khi xác nhận.</p>
              </section>
            </div>
          );
        })()}

        {profileTab === 'vip' && (
          <div className="space-y-6 max-w-3xl">
            <section className="bg-[#FFFFFF] border border-[#E2E6ED] rounded-2xl shadow-[0_2px_10px_rgba(13,17,23,0.04)] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-[#E2E6ED]">
                <div>
                  <h2 className="text-base font-semibold text-[#0D1117]">Hạng thành viên VIP</h2>
                  <p className="text-xs text-[#4B5563] mt-0.5">
                    Miễn phí chuyển tiền nội bộ và ưu tiên hỗ trợ từ Admin.
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                    isVipMember
                      ? 'bg-[#EAF8F2] text-[#065F46] border-[#A7F3D0]'
                      : 'bg-[#FEF6E6] text-[#8A4B00] border-[#FDE68A]'
                  }`}
                >
                  {isVipMember ? 'Đã đạt hạng VIP' : 'Thành viên chuẩn'}
                </span>
              </div>

              <div className="flex flex-wrap justify-between items-center gap-2 text-xs mb-2">
                <span className="text-[#4B5563]">Tổng nạp tích lũy</span>
                <span className="tabular-nums font-semibold text-[#0D1117]">
                  {formatCurrency(totalRecharged)} / 3.000.000đ
                </span>
              </div>
              <div className="w-full h-2.5 bg-[#EEF1F5] border border-[#E2E6ED] rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-[width] duration-300 ${isVipMember ? 'bg-[#0D8A5E]' : 'bg-[#D9820B]'}`}
                  style={{ width: `${vipProgress}%` }}
                />
              </div>
              <p className="text-xs text-[#4B5563] mt-3">
                {isVipMember ? (
                  <span className="text-[#065F46] font-medium inline-flex items-center gap-1.5">
                    <CheckCircle2 size={14} aria-hidden="true" />
                    <span>Bạn đã đạt hạng VIP và đang hưởng đầy đủ đặc quyền.</span>
                  </span>
                ) : (
                  <span>
                    Cần nạp thêm <strong className="text-[#8A4B00] tabular-nums">{formatCurrency(3000000 - totalRecharged)}</strong> để nâng cấp lên VIP.
                  </span>
                )}
              </p>
            </section>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <section className="bg-[#FFFFFF] border border-[#E2E6ED] rounded-2xl shadow-[0_2px_10px_rgba(13,17,23,0.04)] p-5 sm:p-6">
                <h3 className="text-sm font-semibold text-[#0D1117] mb-3">Điều kiện nâng hạng</h3>
                <ul className="space-y-2.5 text-xs text-[#4B5563] leading-relaxed">
                  <li className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#D9820B] mt-1.5 shrink-0" />
                    <span>Tổng tiền nạp tích lũy đạt từ <strong className="text-[#0D1117] tabular-nums">3.000.000đ</strong> trở lên.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#D9820B] mt-1.5 shrink-0" />
                    <span>Hệ thống tự động kích hoạt quyền lợi ngay khi đạt mốc.</span>
                  </li>
                </ul>
              </section>

              <section className="bg-[#FFFFFF] border border-[#E2E6ED] rounded-2xl shadow-[0_2px_10px_rgba(13,17,23,0.04)] p-5 sm:p-6">
                <h3 className="text-sm font-semibold text-[#0D1117] mb-3">Đặc quyền áp dụng</h3>
                <ul className="space-y-2.5 text-xs text-[#4B5563] leading-relaxed">
                  <li className="flex items-start gap-2">
                    <ShieldCheck size={14} className="text-[#0D8A5E] mt-0.5 shrink-0" aria-hidden="true" />
                    <span><strong className="text-[#0D1117]">Ưu tiên hỗ trợ:</strong> Xử lý giao dịch và hỗ trợ nhanh qua kênh Admin.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <ArrowLeftRight size={14} className="text-[#D9820B] mt-0.5 shrink-0" aria-hidden="true" />
                    <span><strong className="text-[#0D1117]">Miễn phí chuyển tiền:</strong> Không mất phí <span className="tabular-nums">2.5%</span> khi chuyển tiền nội bộ.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Wallet size={14} className="text-[#0A58CA] mt-0.5 shrink-0" aria-hidden="true" />
                    <span><strong className="text-[#0D1117]">Lưu ý thuê nick:</strong> Vẫn áp dụng cọc tối thiểu <span className="tabular-nums">1.000.000đ</span> + CCCD &amp; ảnh mặt theo quy định chung.</span>
                  </li>
                </ul>
              </section>
            </div>
          </div>
        )}

        {profileTab === 'inbox' && (() => {
          const adminUser = usersDb.find(u => u.role?.toLowerCase() === 'admin');
          const adminStatus = resolveUserOnlineStatus(adminUser, onlineUserIds, getActiveStatus);
          const isAdminTyping = Boolean(adminUser?.id && typingUsers?.[adminUser.id]);
          return (
          <div className="max-w-3xl bg-[#FFFFFF] border border-[#E2E6ED] rounded-2xl shadow-[0_2px_10px_rgba(13,17,23,0.04)] overflow-hidden flex flex-col h-[calc(100dvh-200px)] min-h-[340px] md:h-[62vh] max-h-[760px]">
            <div className="px-4 py-3 border-b border-[#E2E6ED] bg-[#EEF1F5]/70 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Gamepad2 size={18} className="text-[#0A58CA] shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-[#0D1117] truncate">Admin Hệ Thống Shop</h2>
                  {isAdminTyping ? (
                    <p className="text-xs italic font-medium text-[#0A58CA]">Admin đang nhập tin nhắn…</p>
                  ) : (
                    <p className={`text-xs flex items-center gap-1.5 ${adminStatus.isOnline ? 'text-[#065F46]' : 'text-[#6B7280]'}`}>
                      <span className={`w-1.5 h-1.5 rounded-full block ${adminStatus.isOnline ? 'bg-[#0D8A5E]' : 'bg-[#94A3B8]'}`} />
                      <span>{adminStatus.isOnline ? 'Đang trực tuyến' : (adminStatus.text === 'Ngoại tuyến' ? 'Ngoại tuyến' : `Hoạt động: ${adminStatus.text}`)}</span>
                    </p>
                  )}
                </div>
              </div>
              {onToggleChatSound && (
                <button
                  type="button"
                  onClick={onToggleChatSound}
                  aria-label={chatSoundEnabled ? 'Tắt âm báo tin nhắn' : 'Bật âm báo tin nhắn'}
                  title={chatSoundEnabled ? 'Đang bật âm báo tin nhắn (bấm để tắt)' : 'Đang tắt âm báo tin nhắn (bấm để bật)'}
                  className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 transition-colors duration-150 cursor-pointer ${
                    chatSoundEnabled
                      ? 'bg-[#FFFFFF] border-[#E2E6ED] text-[#0A58CA] hover:bg-[#EFF6FF]'
                      : 'bg-[#EEF1F5] border-[#E2E6ED] text-[#6B7280] hover:text-[#0D1117]'
                  }`}
                >
                  {chatSoundEnabled ? <Bell size={14} aria-hidden="true" /> : <BellOff size={14} aria-hidden="true" />}
                </button>
              )}
            </div>

            <div ref={customerChatScrollRef} className="flex-1 min-h-0 p-4 overflow-y-auto overscroll-contain custom-scrollbar bg-[#F6F7F9]">
              {userMessages.length >= 20 && hasMoreCustomerMsgs && (
                <div className="flex justify-center mb-3">
                  <button
                    type="button"
                    disabled={loadingOlderCustomerMsgs}
                    onClick={handleLoadOlderCustomerMessages}
                    className="px-3 py-1 rounded-full bg-white border border-[#E2E6ED] text-xs font-medium text-[#0A58CA] hover:bg-[#EFF6FF] transition-colors duration-150 cursor-pointer flex items-center gap-1.5 disabled:opacity-60"
                  >
                    {loadingOlderCustomerMsgs ? (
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

              {userMessages.length === 0 ? (
                <p className="text-center text-[#6B7280] mt-10 text-sm">
                  Chưa có tin nhắn nào. Gửi tin nhắn để trao đổi với Admin.
                </p>
              ) : (
                groupMessagesWithDividers(userMessages).map(({ message: m, showDateDivider, dateLabel, isFirstInGroup, isLastInGroup }) => {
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
                          className={`max-w-[85%] md:max-w-[75%] rounded-2xl px-3.5 py-2 border ${
                            isMine
                              ? `bg-[#0A58CA] border-[#0A58CA] text-[#FFFFFF] shadow-sm ${isLastInGroup ? 'rounded-br-md' : ''}`
                              : `bg-[#FFFFFF] border-[#E2E6ED] text-[#0D1117] shadow-[0_1px_2px_rgba(13,17,23,0.04)] ${isLastInGroup ? 'rounded-bl-md' : ''}`
                          }`}
                        >
                          {parsed.imageUrl && (
                            <button
                              type="button"
                              onClick={() => setFullScreenImage?.({
                                images: [parsed.imageUrl],
                                index: 0,
                                title: isMine ? 'Ảnh bạn đã gửi' : 'Ảnh từ Admin Shop',
                              })}
                              className="block overflow-hidden rounded-xl border border-black/10 cursor-pointer mb-1.5 last:mb-0"
                              title="Bấm để xem ảnh lớn"
                            >
                              <img
                                src={parsed.imageUrl}
                                alt="Ảnh đính kèm trong hộp thư"
                                loading="lazy"
                                className="max-h-64 max-w-full w-auto object-cover block"
                              />
                            </button>
                          )}
                          {parsed.text && (
                            <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">{parsed.text}</p>
                          )}
                          {isLastInGroup && (
                            <p className={`tabular-nums text-[10px] mt-1 flex items-center justify-end gap-1 ${isMine ? 'text-white/80' : 'text-[#6B7280]'}`}>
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

              {isAdminTyping && (
                <div className="flex justify-start mt-3">
                  <div className="px-3.5 py-2 rounded-2xl rounded-bl-md bg-[#FFFFFF] border border-[#E2E6ED] text-xs italic text-[#4B5563] shadow-[0_1px_2px_rgba(13,17,23,0.04)]">
                    Admin đang nhập tin nhắn…
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            <div className="border-t border-[#E2E6ED] bg-[#FFFFFF]">
              {customerPendingImage && (
                <div className="px-3.5 py-2 border-b border-[#EEF1F5] bg-[#F6F7F9] flex items-center gap-3">
                  <img
                    src={customerPendingImage.previewUrl}
                    alt="Xem trước ảnh sắp gửi"
                    className="w-12 h-12 rounded-lg object-cover border border-[#E2E6ED] shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-[#0D1117] truncate">{customerPendingImage.file.name || 'Ảnh dán từ clipboard'}</p>
                    <p className="text-[11px] text-[#6B7280] tabular-nums">
                      {isSendingCustomerMsg ? 'Đang nén & tải lên…' : `${Math.max(1, Math.round(customerPendingImage.file.size / 1024))} KB (sẽ tự nén gọn)`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={clearCustomerPendingImage}
                    disabled={isSendingCustomerMsg}
                    aria-label="Bỏ ảnh đính kèm"
                    className="p-1.5 rounded-md text-[#6B7280] hover:text-[#C81B3A] hover:bg-[#FEF2F2] transition-colors duration-150 cursor-pointer disabled:opacity-50"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              )}

              <form onSubmit={handleSendMessage} className="p-3 flex gap-2 items-center">
                <input
                  ref={customerChatFileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleSelectCustomerChatImage(f);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => customerChatFileRef.current?.click()}
                  disabled={isSendingCustomerMsg}
                  aria-label="Đính kèm hình ảnh"
                  title="Gửi ảnh bill hoặc lỗi game (hỗ trợ dán Ctrl+V)"
                  className="min-w-[44px] min-h-[44px] rounded-full border border-[#E2E6ED] bg-[#F6F7F9] text-[#4B5563] hover:text-[#0A58CA] hover:bg-[#EFF6FF] hover:border-[#BFDBFE] flex items-center justify-center shrink-0 transition-colors duration-150 cursor-pointer disabled:opacity-50"
                >
                  <ImageIcon size={17} aria-hidden="true" />
                </button>
                <input
                  name="message"
                  type="text"
                  value={customerChatDraft}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustomerChatDraft(val);
                    if (adminUser?.id) {
                      sendChatTyping?.(adminUser.id, val.trim().length > 0);
                    }
                  }}
                  onPaste={(e) => {
                    const items = e.clipboardData?.items;
                    if (!items) return;
                    for (let i = 0; i < items.length; i++) {
                      if (items[i].type?.startsWith('image/')) {
                        const blob = items[i].getAsFile();
                        if (blob) {
                          e.preventDefault();
                          handleSelectCustomerChatImage(blob);
                          break;
                        }
                      }
                    }
                  }}
                  aria-label="Nhập tin nhắn hỗ trợ"
                  placeholder="Nhập tin nhắn hỗ trợ…"
                  className="input-light flex-1 min-w-0 min-h-[44px] px-3.5 py-2 text-sm"
                  autoComplete="off"
                />
                <button
                  type="submit"
                  disabled={(!customerChatDraft.trim() && !customerPendingImage) || isSendingCustomerMsg}
                  aria-label="Gửi tin nhắn"
                  className="btn-ps-primary rounded-full min-w-[44px] min-h-[44px] px-4 shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSendingCustomerMsg ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Send size={16} aria-hidden="true" />}
                </button>
              </form>
            </div>
          </div>
          );
        })()}
      </main>
    </div>
  );
};

export const NaptienScreen = ({
  renderNavbar, renderFooter, currentUser, depositRequests, setDepositRequests,
  depositAmount, setDepositAmount, voucherInput, setVoucherInput, vouchersDb,
  isDepositing, setIsDepositing, showToast, setPayosPaymentData, payosPaymentData,
  setPayosSuccess, payosSuccess, payosTimeLeft, depositMethod,
  setDepositMethod, cardTelco, setCardTelco, cardAmount, setCardAmount,
  cardCode, setCardCode, cardSerial, setCardSerial, liveCardError, setLiveCardError,
  formatPayosTime, handleCancelDepositClient, visibleDepsClient, setVisibleDepsClient,
  copyToClipboard, sendAdminAlert, isGlobalProcessing, setIsGlobalProcessing
}) => {
  const isBankingMode = depositMethod === 'banking' || depositMethod === 'payos';
  const {
    qrImageSrc: walletQrImageSrc,
    isSavingQr: isSavingWalletQr,
    handleSaveQrImage: handleSaveWalletQrImage,
  } = useLocalVietQrImage(payosPaymentData);
  const hasPendingRequest = depositRequests.some(d => d.userId === currentUser?.id && d.status === 'Chờ duyệt' && isWalletDepositRecord(d));
  const activePendingBankingReq = depositRequests.find(d => d.userId === currentUser?.id && d.status === 'Chờ duyệt' && d.type !== 'card' && isWalletDepositRecord(d));
  const displayAmount = activePendingBankingReq ? activePendingBankingReq.amount : null;

  const trimmedVoucher = (voucherInput || '').trim().toUpperCase();
  const matchedVoucher = trimmedVoucher ? vouchersDb.find(v => v.code === trimmedVoucher && v.isActive) : null;
  const parsedDepositNumber = parseInt((depositAmount || '').toString().replace(/\D/g, ''), 10) || 0;
  const estimatedBonusAmount = matchedVoucher && parsedDepositNumber >= 10000
    ? Math.floor((parsedDepositNumber * (matchedVoucher.percent || 0)) / 100)
    : 0;

  const selectedCardValue = parseInt(cardAmount, 10) || 0;
  const estimatedCardNet = selectedCardValue > 0 ? Math.floor(selectedCardValue * 0.8) : 0;
  const selectedTelcoLabel = CARD_TELCOS.find(t => t.id === cardTelco)?.label || cardTelco || 'Viettel';

  const handleCreatePayosLink = async (e) => {
    e.preventDefault();
    if (hasPendingRequest) {
      return showToast('Bạn đang có lệnh nạp chờ duyệt. Vui lòng đợi Admin xử lý!', 'error');
    }
    const parsedAmount = parseInt(depositAmount.toString().replace(/\D/g, ''), 10);
    if (!parsedAmount || parsedAmount < 10000) return showToast('Số tiền tối thiểu 10.000đ', 'error');

    let bonusAmount = 0;
    let bonusSpins = 0;
    let appliedVoucher = null;

    if (voucherInput.trim() !== '') {
      const validVoucher = vouchersDb.find(v => v.code === voucherInput.trim().toUpperCase() && v.isActive);
      if (!validVoucher) {
        setIsGlobalProcessing(false);
        return showToast('Mã voucher không hợp lệ hoặc đã bị vô hiệu hóa!', 'error');
      }
      bonusAmount = (parsedAmount * (validVoucher.percent || 0)) / 100;
      bonusSpins = validVoucher.bonusSpins || 0;
      appliedVoucher = validVoucher.code;
    }

    if (isGlobalProcessing) return;
    setIsGlobalProcessing(true);
    try {
      const { data, error } = await supabase.functions.invoke('payos-create-payment', {
        body: {
          amount: parsedAmount,
          userId: currentUser.id,
          phone: currentUser.phone || currentUser.name,
          bonusAmount: bonusAmount,
          voucherSpins: bonusSpins,
          voucherCode: appliedVoucher,
          returnUrl: window.location.origin + '/?tab=history'
        }
      });

      if (error) throw new Error(error.message);
      if (data && data.checkoutUrl) {
        setPayosPaymentData(data);
        const newDraft = {
          id: `PAYOS_${data.orderCode}`,
          userId: currentUser.id,
          amount: parsedAmount,
          bonusAmount: bonusAmount,
          voucherCode: appliedVoucher,
          status: 'Chờ duyệt',
          type: 'banking',
          created_at: new Date().toISOString()
        };
        setDepositRequests(prev => [newDraft, ...prev]);
      } else {
        showToast('Không thể tạo link thanh toán, vui lòng thử lại sau.', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Lỗi hệ thống khi gọi PayOS', 'error');
    } finally {
      setIsGlobalProcessing(false);
    }
  };

  const handleCardSubmit = async (e) => {
    e.preventDefault();
    if (isDepositing || window.isSubmittingCard) return;
    window.isSubmittingCard = true;
    setLiveCardError(null);

    if (!cardAmount || !String(cardAmount).trim() || cardAmount === '0') {
      window.isSubmittingCard = false;
      return showToast('Vui lòng chọn mệnh giá thẻ!', 'error');
    }

    if (!cardCode.trim() || !cardSerial.trim()) {
      window.isSubmittingCard = false;
      return showToast('Vui lòng nhập đầy đủ Mã thẻ và Số Serial!', 'error');
    }

    setIsDepositing(true);
    try {
      const { data, error } = await supabase.functions.invoke('submit-card', {
        body: {
          telco: cardTelco,
          amount: parseInt(cardAmount, 10),
          code: cardCode,
          serial: cardSerial,
          userId: currentUser.id
        }
      });

      if (error) throw error;

      if (data.success) {
        showToast('Gửi thẻ thành công! Vui lòng chờ hệ thống xử lý trong ít phút.', 'success');
        setCardCode('');
        setCardSerial('');
        setCardAmount('');
        setDepositRequests(prev => [{
          id: data.requestId,
          userId: currentUser.id,
          amount: parseInt(cardAmount, 10),
          status: 'Chờ duyệt',
          type: 'card',
          details: `Nạp thẻ ${cardTelco} - Mã: ${cardCode} - Seri: ${cardSerial}`,
          created_at: new Date().toISOString()
        }, ...prev]);

        sendAdminAlert('NẠP THẺ CÀO', `Khách ${currentUser.name} vừa nạp thẻ ${cardTelco} mệnh giá ${new Intl.NumberFormat('vi-VN').format(cardAmount)}đ. Thẻ đang được xử lý.`);
      } else {
        showToast(data.message || 'Lỗi khi gửi thẻ. Vui lòng kiểm tra lại!', 'error');
      }
    } catch (err) {
      console.error('Lỗi gửi thẻ:', err);
      showToast('Lỗi kết nối máy chủ nạp thẻ!', 'error');
    } finally {
      setIsDepositing(false);
      window.isSubmittingCard = false;
    }
  };

  const bankNameMap = {
    '970416': 'ACB (Ngân hàng Á Châu)',
    '970452': 'KienlongBank (KLB)',
    '970436': 'Vietcombank',
    '970422': 'MBBank',
    '970415': 'VietinBank',
    '970418': 'BIDV',
    '970407': 'Techcombank',
    '970423': 'TPBank'
  };

  const myDeposits = depositRequests.filter(d => d.userId === currentUser?.id && isWalletDepositRecord(d));

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#0D1117] font-sans pb-24 md:pb-12">
      {renderNavbar()}
      <main className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
        <header className="border-b border-[#E2E6ED] pb-4 mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-[-0.01em] text-[#0D1117] text-balance">
              Nạp tiền vào ví
            </h1>
            <p className="text-sm text-[#4B5563] mt-1">
              Chuyển khoản VietQR tự động 24/7 hoặc gạch thẻ cào các nhà mạng.
            </p>
          </div>
          {currentUser && (
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FFFFFF] border border-[#E2E6ED] text-xs shrink-0">
              <Wallet size={15} className="text-[#0D8A5E]" aria-hidden="true" />
              <span className="text-[#4B5563]">Số dư hiện tại:</span>
              <span className="tabular-nums font-bold text-[#0D8A5E] text-sm">
                {formatCurrency(currentUser.balance || 0)}
              </span>
            </div>
          )}
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* CỘT TRÁI: PANEL NGỮ CẢNH 2 CHẾ ĐỘ (VIETQR / BẢNG QUY ĐỔI THẺ CÀO) */}
          <section className={`lg:col-span-6 ${(payosPaymentData || payosSuccess) ? 'order-1' : 'order-2 lg:order-1'} bg-[#FFFFFF] border border-[#E2E6ED] rounded-2xl shadow-[0_2px_10px_rgba(13,17,23,0.04)] p-5 sm:p-6`}>
            {isBankingMode ? (
              <>
                {payosSuccess ? (
                  <div className="py-8 px-4 text-center">
                    <div className="w-14 h-14 rounded-full bg-[#EAF8F2] border border-[#A7F3D0] flex items-center justify-center mx-auto mb-4">
                      <Check size={28} className="text-[#0D8A5E]" aria-hidden="true" />
                    </div>
                    <h2 className="text-xl font-bold text-[#0D1117] mb-1.5">Nạp tiền thành công</h2>
                    <p className="text-sm text-[#4B5563] max-w-sm mx-auto mb-6 leading-relaxed">
                      Hệ thống đã ghi nhận chuyển khoản và cộng tiền vào ví của bạn.
                    </p>
                    <button
                      type="button"
                      onClick={() => setPayosSuccess(false)}
                      className="btn-ps-primary rounded-full px-6 min-h-[44px]"
                    >
                      Đóng thông báo
                    </button>
                  </div>
                ) : payosPaymentData ? (
                  <div>
                    <div className="flex items-center justify-between gap-3 pb-3.5 mb-4 border-b border-[#E2E6ED]">
                      <h2 className="text-base font-semibold text-[#0D1117] flex items-center gap-2">
                        <QrCode size={18} className="text-[#0A58CA] shrink-0" aria-hidden="true" />
                        <span>Thanh toán tự động VietQR</span>
                      </h2>
                      <span className="px-2.5 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 bg-[#EAF8F2] text-[#065F46] border border-[#A7F3D0]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#0D8A5E]" />
                        <span>Đang chờ quét</span>
                      </span>
                    </div>

                    <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3.5 py-2.5 mb-5">
                      <p className="text-xs text-[#C81B3A] flex items-start gap-2 leading-relaxed">
                        <AlertCircle size={15} className="text-[#C81B3A] shrink-0 mt-0.5" aria-hidden="true" />
                        <span>Giữ nguyên trang này trong lúc quét mã để hệ thống đối soát và cộng số dư tự động ngay lập tức.</span>
                      </p>
                    </div>

                    <div className="mb-5 flex flex-col items-center justify-center">
                      <div className="qr-preserve-light bg-[#FFFFFF] p-3 rounded-2xl border border-[#E2E6ED] shadow-[0_4px_16px_rgba(13,17,23,0.06)] overflow-hidden flex items-center justify-center w-[212px] h-[212px] sm:w-[228px] sm:h-[228px]">
                        <img
                          src={walletQrImageSrc}
                          alt="Mã QR chuyển khoản VietQR"
                          width={204}
                          height={204}
                          className="w-full h-full object-contain rounded-lg"
                        />
                      </div>

                      <div className="mt-3 px-3.5 py-1.5 rounded-full bg-[#FEF6E6] border border-[#FDE68A] text-[#8A4B00] font-semibold text-base tracking-wider tabular-nums inline-flex items-center gap-2">
                        <Clock size={15} aria-hidden="true" />
                        <span>{formatPayosTime(payosTimeLeft)}</span>
                      </div>

                      <VietQrSaveButton
                        onClick={() => handleSaveWalletQrImage({ filePrefix: 'NapVi', showToast })}
                        isSaving={isSavingWalletQr}
                        className="mt-3"
                      />
                    </div>

                    <VietQrBankAppsSection
                      paymentData={payosPaymentData}
                      compact
                      gridClassName="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2"
                      className="mb-5 pt-4 border-t border-[#E2E6ED]"
                    />

                    <div className="bg-[#EEF1F5]/70 border border-[#E2E6ED] rounded-xl divide-y divide-[#E2E6ED] mb-4 text-sm">
                      <div className="px-3.5 py-2.5 flex justify-between items-center gap-3">
                        <span className="text-[#6B7280] text-xs">Ngân hàng</span>
                        <span className="font-medium text-[#0D1117] text-right">
                          {bankNameMap[payosPaymentData.bin] || payosPaymentData.bin}
                        </span>
                      </div>
                      <div className="px-3.5 py-2.5 flex justify-between items-center gap-3">
                        <span className="text-[#6B7280] text-xs">Số tài khoản</span>
                        <div className="flex items-center gap-2">
                          <span className="tabular-nums font-semibold text-[#0D8A5E]">
                            {payosPaymentData.accountNumber}
                          </span>
                          <button
                            type="button"
                            aria-label="Sao chép số tài khoản"
                            onClick={() => copyToClipboard(payosPaymentData.accountNumber)}
                            className="min-w-[44px] min-h-[44px] px-3 flex items-center justify-center gap-1 rounded-lg bg-[#FFFFFF] border border-[#E2E6ED] text-xs font-medium text-[#4B5563] hover:text-[#0A58CA] hover:border-[#0A58CA]/40 active:scale-[0.96] transition-[background-color,border-color,color,transform] duration-150"
                          >
                            <Copy size={13} aria-hidden="true" />
                            <span>Chép</span>
                          </button>
                        </div>
                      </div>
                      <div className="px-3.5 py-2.5 flex justify-between items-center gap-3">
                        <span className="text-[#6B7280] text-xs">Chủ tài khoản</span>
                        <span className="font-medium text-[#0D1117] uppercase text-right truncate">
                          {payosPaymentData.accountName}
                        </span>
                      </div>
                      <div className="px-3.5 py-2.5 flex justify-between items-center gap-3">
                        <span className="text-[#6B7280] text-xs shrink-0">Nội dung CK</span>
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="tabular-nums font-semibold text-[#0D1117] truncate">
                            {payosPaymentData.description}
                          </span>
                          <button
                            type="button"
                            aria-label="Sao chép nội dung chuyển khoản"
                            onClick={() => copyToClipboard(payosPaymentData.description)}
                            className="shrink-0 min-w-[44px] min-h-[44px] px-3 flex items-center justify-center gap-1 rounded-lg bg-[#FFFFFF] border border-[#E2E6ED] text-xs font-medium text-[#4B5563] hover:text-[#0A58CA] hover:border-[#0A58CA]/40 active:scale-[0.96] transition-[background-color,border-color,color,transform] duration-150"
                          >
                            <Copy size={13} aria-hidden="true" />
                            <span className="hidden sm:inline">Chép</span>
                          </button>
                        </div>
                      </div>
                      <div className="px-3.5 py-2.5 flex justify-between items-center gap-3">
                        <span className="text-[#4B5563] text-xs font-medium">Số tiền</span>
                        <span className="tabular-nums font-bold text-base text-[#0D8A5E]">
                          {formatCurrency(payosPaymentData.amount)}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <p className="text-xs text-[#4B5563] leading-relaxed">
                        Chuyển đúng Số tiền và Nội dung để hệ thống tự động cộng số dư.
                      </p>
                      <button
                        type="button"
                        onClick={() => handleCancelDepositClient(`PAYOS_${payosPaymentData.orderCode}`)}
                        className="btn-ps-secondary-light rounded-full min-h-[44px] shrink-0 text-xs hover:border-[#FECACA] hover:text-[#C81B3A] hover:bg-[#FEF2F2]"
                      >
                        Hủy lệnh QR
                      </button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="flex items-center justify-between gap-3 pb-3.5 mb-5 border-b border-[#E2E6ED]">
                      <h2 className="text-base font-semibold text-[#0D1117] flex items-center gap-2">
                        <QrCode size={18} className="text-[#0A58CA] shrink-0" aria-hidden="true" />
                        <span>Chuyển khoản ngân hàng VietQR</span>
                      </h2>
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 border ${
                          activePendingBankingReq
                            ? 'bg-[#FEF6E6] text-[#8A4B00] border-[#FDE68A]'
                            : 'bg-[#EEF1F5] text-[#4B5563] border-[#E2E6ED]'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${activePendingBankingReq ? 'bg-[#D9820B]' : 'bg-[#0D8A5E]'}`} />
                        <span>{activePendingBankingReq ? 'Đang chờ duyệt' : 'Tự động 24/7'}</span>
                      </span>
                    </div>

                    {activePendingBankingReq ? (
                      <div className="bg-[#FEF6E6] border border-[#FDE68A] rounded-xl p-4 mb-5">
                        <div className="flex items-start gap-2.5">
                          <Clock size={18} className="text-[#8A4B00] shrink-0 mt-0.5" aria-hidden="true" />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-[#0D1117]">
                              Bạn đang có lệnh nạp chờ xử lý
                            </p>
                            <p className="text-xs text-[#4B5563] mt-1 leading-relaxed">
                              Số tiền lệnh chờ: <strong className="tabular-nums text-[#0D1117]">{formatCurrency(displayAmount)}</strong>. Vui lòng hủy lệnh này ở cột bên cạnh nếu muốn tạo mã VietQR mới.
                            </p>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-[#F6F7F9] border border-[#E2E6ED] rounded-xl p-4 sm:p-5 mb-5 flex items-center gap-4">
                        <div className="w-16 h-16 rounded-xl bg-[#FFFFFF] border border-[#E2E6ED] flex items-center justify-center shrink-0">
                          <QrCode size={32} className="text-[#0A58CA]" aria-hidden="true" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-[#0D1117]">
                            Mã VietQR sẵn sàng khởi tạo
                          </p>
                          <p className="text-xs text-[#4B5563] mt-1 leading-relaxed">
                            Nhập số tiền ở biểu mẫu bên cạnh và bấm <strong className="text-[#0D1117]">Tạo mã QR nạp</strong> để nhận mã quét dành riêng cho giao dịch của bạn.
                          </p>
                        </div>
                      </div>
                    )}

                    <div className="space-y-3">
                      <p className="text-xs font-semibold text-[#0D1117]">Quy trình 3 bước nạp VietQR</p>
                      <ol className="space-y-2.5">
                        <li className="flex items-start gap-3 p-3 rounded-xl bg-[#F6F7F9] border border-[#E2E6ED]">
                          <span className="w-6 h-6 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#0A58CA] text-xs font-bold tabular-nums flex items-center justify-center shrink-0">
                            1
                          </span>
                          <div className="text-xs leading-relaxed">
                            <p className="font-semibold text-[#0D1117]">Nhập số tiền &amp; mã khuyến mãi</p>
                            <p className="text-[#4B5563] mt-0.5">Tối thiểu <span className="tabular-nums font-medium">10.000đ</span>, không giới hạn số lần nạp trong ngày.</p>
                          </div>
                        </li>
                        <li className="flex items-start gap-3 p-3 rounded-xl bg-[#F6F7F9] border border-[#E2E6ED]">
                          <span className="w-6 h-6 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#0A58CA] text-xs font-bold tabular-nums flex items-center justify-center shrink-0">
                            2
                          </span>
                          <div className="text-xs leading-relaxed">
                            <p className="font-semibold text-[#0D1117]">Quét mã QR bằng ứng dụng ngân hàng</p>
                            <p className="text-[#4B5563] mt-0.5">Hỗ trợ mọi ngân hàng Việt Nam và ví điện tử có VietQR.</p>
                          </div>
                        </li>
                        <li className="flex items-start gap-3 p-3 rounded-xl bg-[#F6F7F9] border border-[#E2E6ED]">
                          <span className="w-6 h-6 rounded-full bg-[#EAF8F2] border border-[#A7F3D0] text-[#0D8A5E] text-xs font-bold tabular-nums flex items-center justify-center shrink-0">
                            3
                          </span>
                          <div className="text-xs leading-relaxed">
                            <p className="font-semibold text-[#0D1117]">Nhận số dư tự động sau vài giây</p>
                            <p className="text-[#4B5563] mt-0.5">Tỷ lệ nhận <strong className="tabular-nums text-[#0D8A5E]">100%</strong> giá trị chuyển khoản, không mất chiết khấu.</p>
                          </div>
                        </li>
                      </ol>
                    </div>
                  </div>
                )}
              </>
            ) : (
              /* CHẾ ĐỘ THẺ CÀO: BẢNG QUY ĐỔI & THỰC NHẬN MINH BẠCH */
              <div>
                <div className="flex items-center justify-between gap-3 pb-3.5 mb-5 border-b border-[#E2E6ED]">
                  <h2 className="text-base font-semibold text-[#0D1117] flex items-center gap-2">
                    <CreditCard size={18} className="text-[#0A58CA] shrink-0" aria-hidden="true" />
                    <span>Bảng quy đổi &amp; Thực nhận thẻ cào</span>
                  </h2>
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FEF6E6] text-[#8A4B00] border border-[#FDE68A] tabular-nums">
                    Phí gạch thẻ 20%
                  </span>
                </div>

                {/* THẺ TÓM TẮT THỰC NHẬN DỰ KIẾN */}
                <div className="bg-[#F6F7F9] border border-[#E2E6ED] rounded-xl p-4 mb-5">
                  <div className="flex items-center justify-between gap-3 mb-3">
                    <span className="text-xs font-medium text-[#4B5563]">Ước tính thực nhận vào ví</span>
                    <span className="text-xs font-semibold text-[#0A58CA] bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-0.5 rounded-full">
                      {selectedTelcoLabel} · 80%
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[#E2E6ED]">
                    <div>
                      <span className="text-xs text-[#6B7280] block">Mệnh giá thẻ</span>
                      <span className="tabular-nums text-base sm:text-lg font-bold text-[#0D1117] mt-0.5 block">
                        {selectedCardValue > 0 ? formatCurrency(selectedCardValue) : 'Chưa chọn'}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-xs text-[#6B7280] block">Thực nhận (80%)</span>
                      <span className={`tabular-nums text-base sm:text-lg font-bold mt-0.5 block ${estimatedCardNet > 0 ? 'text-[#0D8A5E]' : 'text-[#6B7280]'}`}>
                        {estimatedCardNet > 0 ? formatCurrency(estimatedCardNet) : '0đ'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* BẢNG CHIẾT KHẤU THEO MỆNH GIÁ */}
                <div className="border border-[#E2E6ED] rounded-xl overflow-hidden mb-4">
                  <div className="bg-[#EEF1F5] px-3.5 py-2.5 grid grid-cols-3 text-xs font-semibold text-[#4B5563]">
                    <span>Mệnh giá</span>
                    <span className="text-center">Phí (20%)</span>
                    <span className="text-right">Thực nhận</span>
                  </div>
                  <div className="divide-y divide-[#E2E6ED] text-xs sm:text-[13px]">
                    {CARD_DENOMINATIONS.map(d => {
                      const val = parseInt(d.value, 10);
                      const fee = Math.floor(val * 0.2);
                      const net = Math.floor(val * 0.8);
                      const isRowActive = cardAmount === d.value;
                      return (
                        <button
                          key={d.value}
                          type="button"
                          onClick={() => setCardAmount(d.value)}
                          className={`w-full px-3.5 py-2.5 grid grid-cols-3 items-center text-left transition-colors duration-150 ${
                            isRowActive
                              ? 'bg-[#EFF6FF] font-semibold'
                              : 'bg-[#FFFFFF] hover:bg-[#F6F7F9]'
                          }`}
                        >
                          <span className={`tabular-nums ${isRowActive ? 'text-[#0A58CA]' : 'text-[#0D1117]'}`}>
                            {d.label}
                          </span>
                          <span className="tabular-nums text-center text-[#6B7280]">
                            -{formatCurrency(fee)}
                          </span>
                          <span className={`tabular-nums text-right font-semibold ${isRowActive ? 'text-[#0A58CA]' : 'text-[#0D8A5E]'}`}>
                            {formatCurrency(net)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-3.5 text-xs text-[#C81B3A] space-y-1 leading-relaxed">
                  <p className="font-semibold flex items-center gap-1.5">
                    <AlertCircle size={14} className="shrink-0" aria-hidden="true" />
                    <span>Lưu ý chọn đúng mệnh giá thẻ</span>
                  </p>
                  <p className="text-[#991B1B]">
                    Chọn sai mệnh giá sẽ bị nhà mạng trừ 50% giá trị thực của thẻ hoặc mất thẻ không hoàn lại.
                  </p>
                </div>
              </div>
            )}
          </section>

          {/* CỘT PHẢI: BIỂU MẪU NẠP + LỊCH SỬ + ƯU ĐÃI */}
          <div className={`lg:col-span-6 ${(payosPaymentData || payosSuccess) ? 'order-2 lg:order-2' : 'order-1 lg:order-2'} space-y-6`}>
            <section className="bg-[#FFFFFF] border border-[#E2E6ED] rounded-2xl shadow-[0_2px_10px_rgba(13,17,23,0.04)] p-5 sm:p-6">
              <div role="tablist" aria-label="Phương thức nạp" className="border-b border-[#E2E6ED] flex flex-wrap gap-2 mb-5">
                <button
                  type="button"
                  role="tab"
                  aria-selected={isBankingMode}
                  onClick={() => setDepositMethod('banking')}
                  className={`min-h-[44px] px-3.5 py-2 text-sm font-medium border-b-2 -mb-px inline-flex items-center gap-2 transition-colors duration-150 ${
                    isBankingMode
                      ? 'border-[#0A58CA] text-[#0A58CA] font-semibold'
                      : 'border-transparent text-[#6B7280] hover:text-[#0D1117]'
                  }`}
                >
                  <Landmark size={15} aria-hidden="true" />
                  <span>Chuyển khoản</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={depositMethod === 'card'}
                  onClick={() => setDepositMethod('card')}
                  className={`min-h-[44px] px-3.5 py-2 text-sm font-medium border-b-2 -mb-px inline-flex items-center gap-2 transition-colors duration-150 ${
                    depositMethod === 'card'
                      ? 'border-[#0A58CA] text-[#0A58CA] font-semibold'
                      : 'border-transparent text-[#6B7280] hover:text-[#0D1117]'
                  }`}
                >
                  <CreditCard size={15} aria-hidden="true" />
                  <span>Thẻ cào (Gạch thẻ)</span>
                </button>
              </div>

              {isBankingMode ? (
                <>
                  {activePendingBankingReq ? (
                    <div className="text-center bg-[#F6F7F9] border border-[#E2E6ED] p-5 rounded-xl">
                      <QrCode size={24} className="text-[#D9820B] mx-auto mb-2.5" aria-hidden="true" />
                      <h3 className="text-base font-semibold text-[#0D1117] mb-1.5">Đang chờ thanh toán</h3>
                      <p className="text-xs sm:text-sm text-[#4B5563] mb-5 leading-relaxed">
                        Bạn đang có lệnh nạp <strong className="text-[#0D1117] tabular-nums">{formatCurrency(activePendingBankingReq.amount)}</strong> chờ xử lý. Quét mã QR bên cạnh hoặc hủy để tạo lệnh mới.
                      </p>
                      <button
                        type="button"
                        onClick={() => handleCancelDepositClient(activePendingBankingReq.id)}
                        className="btn-ps-secondary-light rounded-full w-full min-h-[44px] hover:border-[#FECACA] hover:text-[#C81B3A] hover:bg-[#FEF2F2]"
                      >
                        Hủy / Tạo lệnh mới
                      </button>
                    </div>
                  ) : payosPaymentData ? (
                    <div className="text-center bg-[#F6F7F9] border border-[#E2E6ED] p-5 rounded-xl">
                      <QrCode size={24} className="text-[#0D8A5E] mx-auto mb-2.5" aria-hidden="true" />
                      <h3 className="text-base font-semibold text-[#0D1117] mb-1.5">Đang chờ quét mã QR</h3>
                      <p className="text-xs sm:text-sm text-[#4B5563] mb-5 leading-relaxed">
                        Dùng App Ngân hàng quét mã QR bên cạnh để chuyển <strong className="text-[#0D8A5E] tabular-nums">{formatCurrency(payosPaymentData.amount)}</strong>.
                      </p>
                      <button
                        type="button"
                        onClick={() => handleCancelDepositClient(`PAYOS_${payosPaymentData.orderCode}`)}
                        className="btn-ps-secondary-light rounded-full w-full min-h-[44px] hover:border-[#FECACA] hover:text-[#C81B3A] hover:bg-[#FEF2F2]"
                      >
                        Hủy / Tạo lệnh mới
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleCreatePayosLink} className="space-y-4">
                      <p className="text-xs sm:text-sm text-[#4B5563] leading-relaxed">
                        Tạo mã QR chuyển khoản tự động. Số dư được cộng ngay sau khi chuyển khoản thành công.
                      </p>
                      <div>
                        <label htmlFor="deposit-amount" className="text-xs font-medium text-[#4B5563] mb-1.5 block">
                          Số tiền cần nạp (tối thiểu 10.000đ)
                        </label>
                        <input
                          id="deposit-amount"
                          type="text"
                          inputMode="numeric"
                          autoComplete="off"
                          value={depositAmount}
                          onChange={e => {
                            const val = e.target.value.replace(/\D/g, '');
                            if (val) {
                              setDepositAmount(new Intl.NumberFormat('vi-VN').format(val));
                            } else {
                              setDepositAmount('');
                            }
                          }}
                          placeholder="VD: 50.000…"
                          className="input-light w-full px-3.5 py-2.5 min-h-[44px] text-base tabular-nums font-semibold"
                          required
                        />
                        <div className="grid grid-cols-3 gap-2 mt-2.5">
                          {QUICK_DEPOSIT_AMOUNTS.map(amt => {
                            const formatted = new Intl.NumberFormat('vi-VN').format(amt);
                            const isSelectedAmt = parsedDepositNumber === amt;
                            return (
                              <button
                                key={amt}
                                type="button"
                                onClick={() => setDepositAmount(formatted)}
                                className={`min-h-[44px] px-1.5 sm:px-2.5 py-1.5 rounded-xl border text-[11px] sm:text-xs font-semibold tabular-nums whitespace-nowrap active:scale-[0.96] transition-[background-color,border-color,color,transform] duration-150 ${
                                  isSelectedAmt
                                    ? 'bg-[#EFF6FF] border-[#0A58CA] text-[#0A58CA]'
                                    : 'bg-[#F6F7F9] border-[#E2E6ED] text-[#0D1117] hover:bg-[#EEF1F5]'
                                }`}
                              >
                                {formatted}đ
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <label htmlFor="deposit-voucher" className="text-xs font-medium text-[#4B5563] mb-1.5 flex items-center gap-1.5">
                          <Ticket size={13} className="text-[#D9820B]" aria-hidden="true" />
                          <span>Mã khuyến mãi (nếu có)</span>
                        </label>
                        <input
                          id="deposit-voucher"
                          type="text"
                          autoComplete="off"
                          spellCheck={false}
                          value={voucherInput}
                          onChange={e => setVoucherInput(e.target.value.toUpperCase())}
                          placeholder="Nhập mã voucher…"
                          className="input-light w-full px-3.5 py-2.5 min-h-[44px] text-sm font-mono font-semibold uppercase"
                        />
                        {trimmedVoucher && (
                          <div className="mt-2">
                            {matchedVoucher ? (
                              <p className="text-xs text-[#065F46] bg-[#EAF8F2] border border-[#A7F3D0] rounded-lg px-3 py-2 flex flex-wrap items-center gap-1.5">
                                <CheckCircle2 size={14} className="shrink-0" aria-hidden="true" />
                                <span>
                                  Hợp lệ: tặng thêm <strong className="tabular-nums">{matchedVoucher.percent || 0}%</strong>
                                  {estimatedBonusAmount > 0 && (
                                    <> (<strong className="tabular-nums">+{formatCurrency(estimatedBonusAmount)}</strong>)</>
                                  )}
                                  {matchedVoucher.bonusSpins > 0 && (
                                    <> và <strong className="tabular-nums">+{matchedVoucher.bonusSpins} lượt quay</strong></>
                                  )}
                                </span>
                              </p>
                            ) : (
                              <p className="text-xs text-[#C81B3A] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2 flex items-center gap-1.5">
                                <AlertCircle size={14} className="shrink-0" aria-hidden="true" />
                                <span>Mã voucher chưa khớp hoặc đã hết hiệu lực.</span>
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      <button
                        type="submit"
                        disabled={isGlobalProcessing}
                        className="btn-ps-primary rounded-full w-full min-h-[44px]"
                      >
                        {isGlobalProcessing ? (
                          <>
                            <RefreshCw className="animate-spin" size={16} aria-hidden="true" />
                            <span>Đang tạo mã…</span>
                          </>
                        ) : (
                          'Tạo mã QR nạp'
                        )}
                      </button>
                    </form>
                  )}
                </>
              ) : (
                <form onSubmit={handleCardSubmit} className="space-y-4">
                  {liveCardError && (
                    <div role="alert" className="bg-[#FEF2F2] border border-[#FECACA] p-3 rounded-xl flex items-center gap-2">
                      <AlertCircle size={16} className="text-[#C81B3A] shrink-0" aria-hidden="true" />
                      <span className="text-[#C81B3A] text-xs sm:text-sm font-medium">{getCustomerFriendlyError(liveCardError)}</span>
                    </div>
                  )}

                  {/* CHỌN NHÀ MẠNG BẰNG TACTILE TILES */}
                  <div>
                    <span className="text-xs font-medium text-[#4B5563] mb-2 block">
                      1. Chọn nhà mạng
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2" role="group" aria-label="Chọn nhà mạng">
                      {CARD_TELCOS.map(telco => {
                        const isSelected = cardTelco === telco.id;
                        return (
                          <button
                            key={telco.id}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => setCardTelco(telco.id)}
                            className={`min-h-[48px] px-3 py-2 rounded-xl border text-left active:scale-[0.96] transition-[background-color,border-color,color,transform] duration-150 ${
                              isSelected
                                ? 'bg-[#EFF6FF] border-[#0A58CA] text-[#0A58CA] ring-1 ring-[#0A58CA]/20'
                                : 'bg-[#F6F7F9] border-[#E2E6ED] text-[#0D1117] hover:bg-[#EEF1F5]'
                            }`}
                          >
                            <span className="text-xs sm:text-sm font-semibold block">{telco.label}</span>
                            <span className={`text-[11px] block ${isSelected ? 'text-[#0A58CA]/80' : 'text-[#6B7280]'}`}>
                              {telco.note}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* CHỌN MỆNH GIÁ BẰNG TACTILE TILES */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-xs font-medium text-[#4B5563]">
                        2. Chọn mệnh giá thẻ
                      </span>
                      {estimatedCardNet > 0 && (
                        <span className="text-xs font-semibold text-[#0D8A5E] tabular-nums">
                          Nhận {formatCurrency(estimatedCardNet)}
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2" role="group" aria-label="Chọn mệnh giá thẻ">
                      {CARD_DENOMINATIONS.map(denom => {
                        const isSelected = cardAmount === denom.value;
                        const netVal = Math.floor(parseInt(denom.value, 10) * 0.8);
                        return (
                          <button
                            key={denom.value}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => setCardAmount(denom.value)}
                            className={`min-h-[48px] px-3 py-2 rounded-xl border text-left active:scale-[0.96] transition-[background-color,border-color,color,transform] duration-150 ${
                              isSelected
                                ? 'bg-[#EFF6FF] border-[#0A58CA] text-[#0A58CA] ring-1 ring-[#0A58CA]/20'
                                : 'bg-[#FFFFFF] border-[#E2E6ED] text-[#0D1117] hover:bg-[#F6F7F9]'
                            }`}
                          >
                            <span className="tabular-nums text-xs sm:text-sm font-bold block">{denom.label}</span>
                            <span className={`tabular-nums text-[11px] block ${isSelected ? 'text-[#0A58CA]' : 'text-[#0D8A5E]'}`}>
                              Nhận {formatCurrency(netVal)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="card-serial" className="text-xs font-medium text-[#4B5563] mb-1.5 block">
                      3. Số Serial
                    </label>
                    <input
                      id="card-serial"
                      type="text"
                      autoComplete="off"
                      spellCheck={false}
                      value={cardSerial}
                      onChange={e => setCardSerial(e.target.value)}
                      placeholder="Nhập số serial trên thẻ…"
                      className="input-light w-full px-3.5 py-2.5 min-h-[44px] font-mono text-sm"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="card-code" className="text-xs font-medium text-[#4B5563] mb-1.5 block">
                      4. Mã thẻ (PIN)
                    </label>
                    <input
                      id="card-code"
                      type="text"
                      autoComplete="off"
                      spellCheck={false}
                      value={cardCode}
                      onChange={e => setCardCode(e.target.value)}
                      placeholder="Nhập mã thẻ cào…"
                      className="input-light w-full px-3.5 py-2.5 min-h-[44px] font-mono text-sm"
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isDepositing}
                    className="btn-ps-primary rounded-full w-full min-h-[44px]"
                  >
                    {isDepositing ? (
                      <>
                        <RefreshCw className="animate-spin" size={16} aria-hidden="true" />
                        <span>Đang gửi thẻ…</span>
                      </>
                    ) : (
                      'Nạp thẻ ngay'
                    )}
                  </button>
                </form>
              )}
            </section>

            {/* LỊCH SỬ LỆNH NẠP GẦN ĐÂY */}
            <section className="bg-[#FFFFFF] border border-[#E2E6ED] rounded-2xl shadow-[0_2px_10px_rgba(13,17,23,0.04)] overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E2E6ED] bg-[#EEF1F5]/70 flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[#0D1117] flex items-center gap-2">
                  <History size={15} className="text-[#0A58CA]" aria-hidden="true" />
                  <span>Lịch sử lệnh nạp gần đây</span>
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#0A58CA] tabular-nums text-xs font-semibold">{myDeposits.length}</span>
              </div>
              <div
                className="divide-y divide-[#EEF1F5] max-h-60 overflow-y-auto custom-scrollbar"
                onScroll={(e) => {
                  const { scrollTop, scrollHeight, clientHeight } = e.target;
                  if (scrollTop + clientHeight >= scrollHeight - 10) setVisibleDepsClient(prev => prev + 5);
                }}
              >
                {myDeposits.length === 0 ? (
                  <p className="text-xs text-[#6B7280] px-4 py-6 text-center">Chưa có lệnh nạp nào.</p>
                ) : (
                  myDeposits.slice(0, visibleDepsClient).map(d => {
                    const isCard = d.type === 'card' || (d.details && d.details.toLowerCase().includes('thẻ')) || String(d.id).startsWith('CARD');
                    const isSuccess = d.status === 'Thành công';
                    const isFail = d.status === 'Từ chối' || d.status === 'Thất bại' || d.status === 'Đã hủy';
                    return (
                      <div key={d.id} className="px-4 py-3 flex justify-between items-center gap-3 text-sm hover:bg-[#F6F7F9] transition-colors duration-150">
                        <div className="min-w-0">
                          <div className="font-medium text-[#0D1117] flex flex-wrap items-center gap-1.5">
                            {isCard ? <CreditCard size={14} className="text-[#0A58CA] shrink-0" aria-hidden="true" /> : <Landmark size={14} className="text-[#0A58CA] shrink-0" aria-hidden="true" />}
                            <span>{isCard ? 'Thẻ cào' : 'Chuyển khoản'}</span>
                            <span className="tabular-nums font-semibold text-[#0D1117]">
                              {formatCurrency(d.amount)}
                            </span>
                          </div>
                          {d.bonusAmount > 0 && (
                            <span className="text-xs text-[#0D8A5E] tabular-nums block mt-0.5">
                              +{formatCurrency(d.bonusAmount)} (Mã: {d.voucherCode})
                            </span>
                          )}
                          {d.status === 'Thất bại' && d.details && getCustomerFriendlyError(d.details) && (
                            <span className="text-xs text-[#C81B3A] block mt-0.5 leading-tight">{getCustomerFriendlyError(d.details)}</span>
                          )}
                          <span className="tabular-nums text-[11px] text-[#6B7280] block mt-0.5">
                            {new Date(getRecordTime(d) || Date.now()).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' })}
                          </span>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 ${
                            isSuccess
                              ? 'bg-[#EAF8F2] text-[#065F46]'
                              : isFail
                                ? 'bg-[#FEF2F2] text-[#C81B3A]'
                                : 'bg-[#FEF6E6] text-[#8A4B00]'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${isSuccess ? 'bg-[#0D8A5E]' : isFail ? 'bg-[#C81B3A]' : 'bg-[#D9820B]'}`} />
                          <span>{d.status === 'Chờ duyệt' && d.type === 'banking' ? 'Chờ thanh toán' : d.status}</span>
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
              {myDeposits.length > visibleDepsClient && (
                <div className="px-4 py-2.5 border-t border-[#E2E6ED] bg-[#F6F7F9] text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleDepsClient(prev => prev + 5)}
                    className="text-xs font-semibold text-[#0A58CA] hover:underline min-h-[44px] px-3"
                  >
                    Xem thêm lệnh nạp ({myDeposits.length - visibleDepsClient} lệnh còn lại)
                  </button>
                </div>
              )}
            </section>

            {/* QUYỀN LỢI TÍCH LŨY KHI NẠP */}
            <section className="bg-[#FFFFFF] border border-[#E2E6ED] rounded-2xl shadow-[0_2px_10px_rgba(13,17,23,0.04)] p-5">
              <h2 className="text-sm font-semibold text-[#0D1117] mb-3">Ưu đãi tích lũy khi nạp</h2>
              <ul className="space-y-2.5 text-xs text-[#4B5563] leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <Ticket size={14} className="text-[#D9820B] mt-0.5 shrink-0" aria-hidden="true" />
                  <span>Nhận <strong className="text-[#0D1117]">1 lượt quay</strong> cho mỗi <strong className="text-[#0D1117] tabular-nums">20.000đ</strong> nạp vào ví.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Flame size={14} className="text-[#0D8A5E] mt-0.5 shrink-0" aria-hidden="true" />
                  <span>Giải thưởng vòng quay lên tới <strong className="text-[#0D8A5E] tabular-nums">500.000đ</strong>.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Crown size={14} className="text-[#D9820B] mt-0.5 shrink-0" aria-hidden="true" />
                  <span>Tích lũy đủ <strong className="text-[#0D1117] tabular-nums">3.000.000đ</strong> tự động lên VIP (miễn phí chuyển tiền nội bộ &amp; ưu tiên hỗ trợ).</span>
                </li>
              </ul>
            </section>
          </div>
        </div>
      </main>
      {renderFooter()}
    </div>
  );
};

export const LichsuScreen = ({
  renderNavbar, renderFooter, currentUser, transactionsDb, boostingRequests,
  depositRequests, rentRequests = [], historyTab, setHistoryTab, visibleHistoryCount, setVisibleHistoryCount,
  expandedTx, setExpandedTx, copyToClipboard, copiedText, handleCancelDepositClient
}) => {
  const myTransactions = transactionsDb.filter(t => t.user === currentUser?.name);

  const historyBuy = myTransactions.filter(t => t.type === 'buy_acc' && !t.action.includes('Cày thuê') && !t.action.includes('cày thuê'));
  const historyBossGame = myTransactions.filter(t => t.type === 'boss_game_topup');
  const historyRent = myTransactions.filter(t => t.type?.includes('rent') || t.type?.includes('fund') || t.type === 'deposit_hold' || t.type === 'deposit_refund' || t.type === 'deposit_penalty' || t.action?.toLowerCase().includes('thuê nick') || t.action?.toLowerCase().includes('quy đổi') || t.action?.toLowerCase().includes('hoàn cọc') || t.action?.toLowerCase().includes('phạt cọc'));
  const historyInstallment = (rentRequests || []).filter(
    r => r.info?.orderType === 'installment' && (!currentUser?.id || r.userId === currentUser.id)
  );
  const historySpin = myTransactions.filter(t => t.type === 'spin_win' && t.amount !== 0 && !t.isSpinCost);
  const historyBoostOrders = boostingRequests.filter(
    r => !isGameTopupRequest(r) && (r.user === currentUser?.name || (currentUser?.id && parseBoostRequestInfo(r.info)?.userId === currentUser.id))
  );
  const historyBoostRefunds = myTransactions
    .filter(t => t.type === 'boosting_refund' || (t.type === 'boosting' && (Number(t.amount) < 0 || /hoàn tiền/i.test(String(t.action || '')))))
    .map(tx => ({ ...tx, __entryKind: 'refund' }));
  const historyBoost = [...historyBoostOrders, ...historyBoostRefunds];
  const historyGameTopup = buildGameTopupHistoryEntries({
    boostingRequests,
    transactions: transactionsDb,
    currentUser,
  });
  const historyDeposit = depositRequests.filter(d => d.userId === currentUser?.id && isWalletDepositRecord(d));
  const historyTransfer = myTransactions.filter(t => t.type === 'transfer_out' || t.type === 'transfer_in');

  const tabs = [
    { id: 'buy', name: 'Mua Acc', icon: <Gamepad2 size={14} aria-hidden="true" />, data: historyBuy },
    { id: 'bossgame', name: 'Nạp Game Boss', icon: <Swords size={14} aria-hidden="true" />, data: historyBossGame },
    { id: 'topup', name: 'Nạp Zingspeed Mobile -5%', shortName: 'Nạp Zing -5%', icon: <CreditCard size={14} aria-hidden="true" />, data: historyGameTopup },
    { id: 'rent', name: 'Thuê Acc', icon: <Clock size={14} aria-hidden="true" />, data: historyRent },
    { id: 'installment', name: 'Trả Góp', icon: <Calendar size={14} aria-hidden="true" />, data: historyInstallment },
    { id: 'spin', name: 'Vòng Quay', icon: <Gift size={14} aria-hidden="true" />, data: historySpin },
    { id: 'boost', name: 'Cày Thuê', icon: <Target size={14} aria-hidden="true" />, data: historyBoost },
    { id: 'deposit', name: 'Nạp Tiền', icon: <Wallet size={14} aria-hidden="true" />, data: historyDeposit },
    { id: 'transfer', name: 'Chuyển Tiền', icon: <ArrowLeftRight size={14} aria-hidden="true" />, data: historyTransfer }
  ];

  const activeTabObj = tabs.find(t => t.id === historyTab);
  const currentData = [...(activeTabObj?.data || [])].sort((a, b) => getRecordTime(b) - getRecordTime(a));
  const effectiveLimit = Math.max(visibleHistoryCount, 10);
  const visibleData = currentData.slice(0, effectiveLimit);
  const remainingCount = Math.max(0, currentData.length - visibleData.length);

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#0D1117] font-sans pb-24 md:pb-12">
      {renderNavbar()}
      <main className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
        <header className="border-b border-[#E2E6ED] pb-4 mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-[-0.01em] text-[#0D1117] text-balance">
              Lịch sử giao dịch
            </h1>
            <p className="text-sm text-[#4B5563] mt-1">
              Theo dõi đơn mua nick, trả góp, nạp game, thuê acc, vòng quay, cày thuê, nạp tiền và chuyển khoản.
            </p>
          </div>
          <span className="px-3.5 py-1.5 rounded-full bg-[#FFFFFF] border border-[#E2E6ED] tabular-nums text-xs text-[#4B5563] shrink-0 shadow-[0_1px_2px_rgba(13,17,23,0.04)] self-start sm:self-auto">
            {activeTabObj?.name || 'Mục hiện tại'}: <strong className="text-[#0A58CA] font-semibold">{currentData.length}</strong>
          </span>
        </header>

        {/* 7 UNDERLINE TABS */}
        <div
          role="tablist"
          aria-label="Danh mục lịch sử"
          className="border-b border-[#E2E6ED] flex flex-nowrap overflow-x-auto scrollbar-hide gap-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap justify-start mb-5"
        >
          {tabs.map(tab => {
            const isActive = historyTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => { setHistoryTab(tab.id); setVisibleHistoryCount(10); setExpandedTx(null); }}
                className={`shrink-0 min-h-[44px] px-3 py-2 text-xs sm:text-[13px] font-medium whitespace-nowrap inline-flex items-center gap-1.5 border-b-2 -mb-px transition-colors duration-150 ${
                  isActive
                    ? 'border-[#0A58CA] text-[#0A58CA] font-semibold'
                    : 'border-transparent text-[#6B7280] hover:text-[#0D1117]'
                }`}
              >
                <span className={isActive ? 'text-[#0A58CA]' : 'text-[#6B7280]'}>{tab.icon}</span>
                {tab.shortName ? (
                  <>
                    <span className="sm:hidden">{tab.shortName}</span>
                    <span className="hidden sm:inline">{tab.name}</span>
                  </>
                ) : (
                  <span>{tab.name}</span>
                )}
                <span
                  className={`tabular-nums text-[11px] font-semibold px-1.5 py-0.5 rounded-full ${
                    isActive
                      ? 'bg-[#EFF6FF] text-[#0A58CA]'
                      : 'bg-[#EEF1F5] text-[#4B5563]'
                  }`}
                >
                  {tab.data.length}
                </span>
              </button>
            );
          })}
        </div>

        {/* UNIFIED LEDGER CONTAINER */}
        <div
          className="bg-[#FFFFFF] border border-[#E2E6ED] rounded-2xl shadow-[0_2px_10px_rgba(13,17,23,0.04)] divide-y divide-[#EEF1F5] md:overflow-y-auto md:max-h-[600px] custom-scrollbar"
          onScroll={(e) => {
            const { scrollTop, scrollHeight, clientHeight } = e.target;
            if (scrollTop + clientHeight >= scrollHeight - 24 && remainingCount > 0) {
              setVisibleHistoryCount(prev => Math.max(prev, 10) + 10);
            }
          }}
        >
          {visibleData.length === 0 ? (
            <div className="px-4 py-14 text-center">
              <p className="text-sm font-semibold text-[#0D1117]">Chưa có giao dịch nào ở mục này.</p>
              <p className="text-xs text-[#6B7280] mt-1">Các giao dịch phát sinh sẽ hiển thị tự động tại đây.</p>
            </div>
          ) : (
            <>
              {/* 0. NẠP GAME BOSS */}
              {historyTab === 'bossgame' && visibleData.map(tx => {
                const details = tx.accDetails || {};
                return (
                  <div key={tx.id} className="px-4 sm:px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5 hover:bg-[#F6F7F9] transition-colors duration-150">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#0D1117]">{tx.action}</p>
                      <p className="text-xs text-[#6B7280] tabular-nums mt-1">
                        {tx.date} · Mã: <span className="text-[#4B5563] font-medium font-mono">{tx.id}</span>
                      </p>
                      {details.rewards && (
                        <p className="text-xs text-[#8A4B00] tabular-nums mt-1 font-medium">
                          Quà: {details.rewards.attacks ? `+${new Intl.NumberFormat('vi-VN').format(details.rewards.attacks)} lượt` : ''}
                          {details.rewards.royal_chests ? ` +${details.rewards.royal_chests} Rương HK` : ''}
                          {details.rewards.coins ? ` +${new Intl.NumberFormat('vi-VN').format(details.rewards.coins)} Xu` : ''}
                        </p>
                      )}
                    </div>
                    <div className="flex md:flex-col items-center md:items-end justify-between gap-1.5 shrink-0">
                      <span className="tabular-nums text-sm sm:text-[15px] font-semibold text-[#C83717]">
                        -{formatCurrency(tx.amount)}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#EAF8F2] text-[#065F46] text-xs font-semibold inline-flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#0D8A5E]" />
                        <span>{tx.status || 'Thành công'}</span>
                      </span>
                    </div>
                  </div>
                );
              })}

              {/* 1. MUA ACC / GÓI IN-GAME (EXPANDABLE VAULT) */}
              {historyTab === 'buy' && visibleData.map(tx => {
                const hasDetails = Boolean(tx.accDetails);
                const isExpanded = hasDetails && expandedTx === tx.id;
                const isIngameTopup = Boolean(
                  tx.accDetails &&
                  !tx.accDetails.username &&
                  (tx.accDetails.game_no || tx.accDetails.order_desc || tx.accDetails.role_name || tx.accDetails.game)
                );
                return (
                  <div key={tx.id}>
                    <button
                      type="button"
                      onClick={() => hasDetails && setExpandedTx(isExpanded ? null : tx.id)}
                      aria-expanded={hasDetails ? isExpanded : undefined}
                      className={`w-full text-left px-4 sm:px-5 py-3.5 min-h-[56px] flex flex-col md:flex-row md:items-center justify-between gap-2.5 hover:bg-[#F6F7F9] transition-colors duration-150 ${hasDetails ? 'cursor-pointer' : 'cursor-default'}`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-[#0D1117]">{tx.action}</span>
                          {(() => {
                            const pm = parseTransactionAccDetails(tx.accDetails)?.paymentMethod;
                            if (pm !== 'qr' && pm !== 'hybrid') return null;
                            return (
                              <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${pm === 'hybrid' ? 'bg-[#EAF8F2] border-[#A7F3D0] text-[#065F46]' : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#0A58CA]'}`}>
                                {pm === 'hybrid' ? 'Ví + QR' : 'Mã QR'}
                              </span>
                            );
                          })()}
                          {hasDetails && (
                            isExpanded ? (
                              <ChevronUp size={15} className="text-[#0A58CA] shrink-0" aria-hidden="true" />
                            ) : (
                              <ChevronDown size={15} className="text-[#6B7280] shrink-0" aria-hidden="true" />
                            )
                          )}
                        </div>
                        <p className="tabular-nums text-xs text-[#6B7280] mt-1">{tx.date}</p>
                      </div>
                      <div className="flex md:flex-col items-center md:items-end justify-between gap-1.5 shrink-0">
                        <span className="tabular-nums text-sm sm:text-[15px] font-semibold text-[#C83717]">
                          -{formatCurrency(Math.abs(tx.amount))}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#EAF8F2] text-[#065F46] text-xs font-semibold inline-flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#0D8A5E]" />
                          <span>{tx.status || 'Thành công'}</span>
                        </span>
                      </div>
                    </button>

                    {isExpanded && tx.accDetails && (
                      isIngameTopup ? (
                        <div className="bg-[#F6F7F9] px-4 sm:px-5 py-4 border-t border-[#E2E6ED] text-sm">
                          <p className="text-xs font-semibold text-[#0D1117] mb-3 flex items-center gap-2">
                            <CheckCircle2 size={14} className="text-[#0D8A5E]" aria-hidden="true" />
                            <span>Thông tin gói nạp in-game</span>
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                            <div className="bg-[#FFFFFF] border border-[#E2E6ED] rounded-xl px-3.5 py-2.5">
                              <span className="text-[#6B7280] block mb-0.5">Trò chơi</span>
                              <span className="text-[#0D1117] font-semibold">{tx.accDetails.game || 'Mộng Thiên Cửu H5'}</span>
                            </div>
                            <div className="bg-[#FFFFFF] border border-[#E2E6ED] rounded-xl px-3.5 py-2.5">
                              <span className="text-[#6B7280] block mb-0.5">Gói đã mua</span>
                              <span className="text-[#D9820B] font-semibold">{tx.accDetails.order_desc || '—'}</span>
                            </div>
                            <div className="bg-[#FFFFFF] border border-[#E2E6ED] rounded-xl px-3.5 py-2.5">
                              <span className="text-[#6B7280] block mb-0.5">Nhân vật</span>
                              <span className="text-[#0D1117] font-semibold">{tx.accDetails.role_name || '—'}</span>
                            </div>
                            <div className="bg-[#FFFFFF] border border-[#E2E6ED] rounded-xl px-3.5 py-2.5">
                              <span className="text-[#6B7280] block mb-0.5">Máy chủ</span>
                              <span className="text-[#0D1117] font-semibold">{tx.accDetails.server_name || '—'}</span>
                            </div>
                            <div className="sm:col-span-2 bg-[#FFFFFF] border border-[#E2E6ED] rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <span className="text-[#6B7280] block mb-0.5">Mã đơn</span>
                                <span className="text-[#0D1117] font-mono tabular-nums break-all">{tx.accDetails.game_no || tx.id}</span>
                              </div>
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); copyToClipboard(String(tx.accDetails.game_no || tx.id)); }}
                                className="min-h-[36px] px-3 rounded-lg bg-[#EEF1F5] hover:bg-[#E2E6ED] border border-[#E2E6ED] text-[#0D1117] font-medium text-xs transition-colors inline-flex items-center gap-1.5 shrink-0"
                              >
                                <Copy size={13} aria-hidden="true" />
                                <span>Copy</span>
                              </button>
                            </div>
                          </div>
                          {copiedText && (
                            <p className="text-[#065F46] text-xs font-medium mt-3">
                              Đã sao chép vào khay nhớ tạm.
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="bg-[#F6F7F9] px-4 sm:px-5 py-4 border-t border-[#E2E6ED] text-sm">
                        <p className="text-xs font-semibold text-[#0D1117] mb-3 flex items-center gap-2">
                          <Lock size={14} className="text-[#0D8A5E]" aria-hidden="true" />
                          <span>Thông tin tài khoản (Mã: <span className="tabular-nums text-[#0A58CA]">#{tx.accDetails.code}</span>)</span>
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          <div className="space-y-2.5">
                            <div>
                              <span className="text-[#6B7280] text-xs block mb-1">Tài khoản game</span>
                              <div className="flex items-center">
                                <input readOnly aria-label="Tài khoản game" value={tx.accDetails.username} className="input-light w-full min-h-[44px] px-3 py-1.5 rounded-r-none font-mono text-xs sm:text-sm" />
                                <button
                                  type="button"
                                  aria-label="Sao chép tài khoản game"
                                  onClick={(e) => { e.stopPropagation(); copyToClipboard(tx.accDetails.username); }}
                                  className="min-h-[44px] min-w-[44px] px-3 bg-[#FFFFFF] border border-l-0 border-[#E2E6ED] rounded-r-lg text-[#4B5563] hover:text-[#0A58CA] hover:bg-[#EEF1F5] active:scale-[0.96] transition-[background-color,border-color,color,transform] duration-150 flex items-center justify-center"
                                >
                                  <Copy size={14} aria-hidden="true" />
                                </button>
                              </div>
                            </div>
                            <div>
                              <span className="text-[#6B7280] text-xs block mb-1">Mật khẩu game</span>
                              <div className="flex items-center">
                                <input readOnly aria-label="Mật khẩu game" value={tx.accDetails.password} className="input-light w-full min-h-[44px] px-3 py-1.5 rounded-r-none font-mono text-xs sm:text-sm" />
                                <button
                                  type="button"
                                  aria-label="Sao chép mật khẩu game"
                                  onClick={(e) => { e.stopPropagation(); copyToClipboard(tx.accDetails.password); }}
                                  className="min-h-[44px] min-w-[44px] px-3 bg-[#FFFFFF] border border-l-0 border-[#E2E6ED] rounded-r-lg text-[#4B5563] hover:text-[#0A58CA] hover:bg-[#EEF1F5] active:scale-[0.96] transition-[background-color,border-color,color,transform] duration-150 flex items-center justify-center"
                                >
                                  <Copy size={14} aria-hidden="true" />
                                </button>
                              </div>
                            </div>
                          </div>

                          <div className="space-y-2.5 sm:border-l sm:border-[#E2E6ED] sm:pl-4">
                            <div>
                              <span className="text-[#6B7280] text-xs block mb-1">Email đăng ký</span>
                              <div className="flex items-center">
                                <input readOnly aria-label="Email đăng ký" value={tx.accDetails.email} className="input-light w-full min-h-[44px] px-3 py-1.5 rounded-r-none font-mono text-xs sm:text-sm" />
                                <button
                                  type="button"
                                  aria-label="Sao chép email đăng ký"
                                  onClick={(e) => { e.stopPropagation(); copyToClipboard(tx.accDetails.email); }}
                                  className="min-h-[44px] min-w-[44px] px-3 bg-[#FFFFFF] border border-l-0 border-[#E2E6ED] rounded-r-lg text-[#4B5563] hover:text-[#0A58CA] hover:bg-[#EEF1F5] active:scale-[0.96] transition-[background-color,border-color,color,transform] duration-150 flex items-center justify-center"
                                >
                                  <Copy size={14} aria-hidden="true" />
                                </button>
                              </div>
                            </div>
                            <div>
                              <span className="text-[#6B7280] text-xs block mb-1">SĐT xác minh</span>
                              <div className="flex items-center">
                                <input readOnly aria-label="SĐT xác minh" value={tx.accDetails.phone} className="input-light w-full min-h-[44px] px-3 py-1.5 rounded-r-none font-mono text-xs sm:text-sm" />
                                <button
                                  type="button"
                                  aria-label="Sao chép SĐT xác minh"
                                  onClick={(e) => { e.stopPropagation(); copyToClipboard(tx.accDetails.phone); }}
                                  className="min-h-[44px] min-w-[44px] px-3 bg-[#FFFFFF] border border-l-0 border-[#E2E6ED] rounded-r-lg text-[#4B5563] hover:text-[#0A58CA] hover:bg-[#EEF1F5] active:scale-[0.96] transition-[background-color,border-color,color,transform] duration-150 flex items-center justify-center"
                                >
                                  <Copy size={14} aria-hidden="true" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                        {copiedText && (
                          <p className="text-[#065F46] text-xs font-medium mt-3">
                            Đã sao chép vào khay nhớ tạm.
                          </p>
                        )}
                      </div>
                      )
                    )}
                  </div>
                );
              })}

              {/* 2. THUÊ ACC */}
              {historyTab === 'rent' && visibleData.map(tx => {
                const isPositiveStatus = tx.status.includes('+') || tx.status === 'Thành công';
                const isDepositStatus = tx.status.includes('cọc');
                return (
                  <div key={tx.id} className="px-4 sm:px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5 hover:bg-[#F6F7F9] transition-colors duration-150">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#0D1117]">{tx.action}</p>
                      <p className="tabular-nums text-xs text-[#6B7280] mt-1">{tx.date}</p>
                    </div>
                    <div className="flex md:flex-col items-start md:items-end justify-between gap-1.5 shrink-0">
                      <span className={`tabular-nums text-sm sm:text-[15px] font-semibold ${tx.amount > 0 ? 'text-[#C83717]' : 'text-[#0D8A5E]'}`}>
                        {tx.amount > 0 ? '-' : '+'}{formatCurrency(Math.abs(tx.amount))}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 ${
                          isPositiveStatus
                            ? 'bg-[#EAF8F2] text-[#065F46]'
                            : isDepositStatus
                              ? 'bg-[#FEF6E6] text-[#8A4B00]'
                              : 'bg-[#EFF6FF] text-[#0A58CA]'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${isPositiveStatus ? 'bg-[#0D8A5E]' : isDepositStatus ? 'bg-[#D9820B]' : 'bg-[#0A58CA]'}`} />
                        <span>{tx.status}</span>
                      </span>
                      {tx.accDetails && tx.accDetails.balanceAfter !== undefined && (
                        <div className="flex flex-wrap gap-x-3 text-xs text-[#6B7280]">
                          <span>Ví: <span className="tabular-nums font-medium text-[#0D8A5E]">{formatCurrency(tx.accDetails.balanceAfter)}</span></span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* 2B. TRẢ GÓP */}
              {historyTab === 'installment' && visibleData.map(req => {
                const info = req.info || {};
                const status = req.status || 'Chờ xử lý';
                const isDone = status === 'Hoàn tất';
                const isActive = status === 'Đã duyệt' || status === 'Đang góp';
                const isRejected = status === 'Từ chối';
                const statusClass = isDone
                  ? 'bg-[#EAF8F2] text-[#065F46]'
                  : isActive
                    ? 'bg-[#EFF6FF] text-[#0A58CA]'
                    : isRejected
                      ? 'bg-[#FEF2F2] text-[#C81B3A]'
                      : 'bg-[#FEF6E6] text-[#8A4B00]';
                const dotClass = isDone
                  ? 'bg-[#0D8A5E]'
                  : isActive
                    ? 'bg-[#0A58CA]'
                    : isRejected
                      ? 'bg-[#C81B3A]'
                      : 'bg-[#D9820B]';

                return (
                  <div key={req.id} className="px-4 sm:px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-[#F6F7F9] transition-colors duration-150">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="tabular-nums text-xs font-semibold px-2 py-0.5 rounded-full bg-[#EEF1F5] text-[#0D1117] border border-[#E2E6ED] shrink-0">
                          #{req.accCode || '—'}
                        </span>
                        <p className="text-sm font-semibold text-[#0D1117] break-words">
                          {info.accTitle || `Tài khoản #${req.accCode}`}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1.5 text-xs text-[#4B5563] tabular-nums">
                        <span>Kỳ hạn: <strong className="text-[#0D1117]">{info.months || 1} tháng</strong></span>
                        <span>Trả trước: <strong className="text-[#0D1117]">{formatVnd(info.downPaymentAmount || 0)}</strong></span>
                        <span>Góp mỗi tháng: <strong className="text-[#0A58CA] dark:text-[#60A5FA]">{formatVnd(info.monthlyPayment || 0)}/tháng</strong></span>
                        <span>Tổng dự kiến: <strong className="text-[#0D1117]">{formatVnd(info.totalPayable || 0)}</strong></span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-[#6B7280] tabular-nums">
                        {info.phone && <span>SĐT: <span className="text-[#4B5563] font-medium">{info.phone}</span></span>}
                        <span>{req.date}</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between md:justify-end gap-2 shrink-0">
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 ${statusClass}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${dotClass}`} />
                        <span>{status}</span>
                      </span>
                    </div>
                  </div>
                );
              })}

              {/* 3. VÒNG QUAY */}
              {historyTab === 'spin' && visibleData.map(tx => (
                <div key={tx.id} className="px-4 sm:px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5 hover:bg-[#F6F7F9] transition-colors duration-150">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#0D1117]">{tx.action}</p>
                    <p className="tabular-nums text-xs text-[#6B7280] mt-1">{tx.date}</p>
                  </div>
                  <div className="flex md:flex-col items-center md:items-end justify-between gap-1.5 shrink-0">
                    <span className="tabular-nums text-sm sm:text-[15px] font-semibold text-[#0D8A5E]">
                      {tx.isSpinCost ? `+${Math.abs(tx.amount)} lượt` : `+${formatCurrency(Math.abs(tx.amount))}`}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#EAF8F2] text-[#065F46] text-xs font-semibold inline-flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#0D8A5E]" />
                      <span>{tx.status}</span>
                    </span>
                  </div>
                </div>
              ))}

              {/* NẠP GAME GIÁ RẺ (-5%) */}
              {historyTab === 'topup' && visibleData.map(entry => {
                if (entry.kind === 'refund') {
                  const tx = entry.tx;
                  return (
                    <div key={`refund-${entry.id}`} className="px-4 sm:px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5 bg-[#EAF8F2]/40 hover:bg-[#EAF8F2]/70 transition-colors duration-150">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-[#0D1117]">{tx.action}</span>
                          <span className="px-2 py-0.5 rounded-full bg-[#EAF8F2] border border-[#A7F3D0] text-[#065F46] text-[11px] font-semibold">
                            Hoàn tiền về ví
                          </span>
                        </div>
                        <p className="tabular-nums text-xs text-[#6B7280] mt-1">{tx.date}</p>
                      </div>
                      <div className="flex md:flex-col items-center md:items-end justify-between gap-1.5 shrink-0">
                        <span className="tabular-nums text-sm sm:text-[15px] font-semibold text-[#0D8A5E]">
                          +{formatCurrency(entry.amount)}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#EAF8F2] text-[#065F46] text-xs font-semibold inline-flex items-center gap-1.5">
                          <RotateCcw size={13} aria-hidden="true" />
                          <span>{tx.status || 'Thành công'}</span>
                        </span>
                        {entry.balanceAfter !== undefined && (
                          <span className="text-xs text-[#6B7280]">
                            Ví: <span className="tabular-nums font-medium text-[#0D8A5E]">{formatCurrency(entry.balanceAfter)}</span>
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
                    <div key={`pay-${entry.id}`} className="px-4 sm:px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5 hover:bg-[#F6F7F9] transition-colors duration-150">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-[#0D1117]">{tx.action}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${isQr ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#0A58CA]' : 'bg-[#EAF8F2] border-[#A7F3D0] text-[#065F46]'}`}>
                            {isQr ? 'Mã QR' : 'Ví Shop'}
                          </span>
                        </div>
                        <p className="tabular-nums text-xs text-[#6B7280] mt-1">{tx.date}</p>
                      </div>
                      <div className="flex md:flex-col items-center md:items-end justify-between gap-1.5 shrink-0">
                        <span className="tabular-nums text-sm sm:text-[15px] font-semibold text-[#C83717]">
                          -{formatCurrency(Math.abs(Number(tx.amount) || 0))}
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
                          {isDone ? <CheckCircle2 size={13} aria-hidden="true" /> : isActive ? <CreditCard size={13} aria-hidden="true" /> : isCancelled ? <RotateCcw size={13} aria-hidden="true" /> : <Clock size={13} aria-hidden="true" />}
                          <span>{tx.status || 'Chờ xử lý'}</span>
                        </span>
                        {payDetails.balanceAfter !== undefined && (
                          <span className="text-xs text-[#6B7280]">
                            Ví: <span className="tabular-nums font-medium text-[#0D8A5E]">{formatCurrency(payDetails.balanceAfter)}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  );
                }

                const req = entry.req;
                const isDone = req.status === 'Hoàn thành';
                const isActive = req.status === 'Đang nạp' || req.status === 'Đang cày';
                const isCancelled = req.status === 'Đã hủy';
                const reqInfo = entry.info || {};
                const orderItems = getGameTopupOrderItems(reqInfo);
                const payDetails = parseTransactionAccDetails(entry.paymentTx?.accDetails);
                const isQr = entry.paymentMethod === 'qr';
                const refundAmount = entry.refundTx
                  ? Math.abs(Number(entry.refundTx.amount) || 0)
                  : (Number(reqInfo.amount) || 0);
                return (
                  <div key={req.id} className="px-4 sm:px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5 hover:bg-[#F6F7F9] transition-colors duration-150">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium text-[#0D1117]">{req.boostingTitle}</p>
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${isQr ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#0A58CA]' : 'bg-[#EAF8F2] border-[#A7F3D0] text-[#065F46]'}`}>
                          {isQr ? 'Mã QR' : 'Ví Shop'}
                        </span>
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
                      <p className="text-xs text-[#4B5563] mt-0.5">
                        ID nhân vật:{' '}
                        <span className="font-mono font-semibold text-[#0D1117] break-all">
                          {reqInfo.characterId || '—'}
                        </span>
                      </p>
                      {reqInfo.username && (
                        <p className="text-xs text-[#4B5563] mt-0.5">
                          TK: <span className="text-[#0D1117] font-medium">{reqInfo.username}</span> · {reqInfo.loginMethod || '—'}
                        </p>
                      )}
                      <p className="tabular-nums text-xs text-[#6B7280] mt-0.5">{req.date}</p>
                    </div>
                    <div className="flex md:flex-col items-center md:items-end justify-between gap-1.5 shrink-0">
                      {Number(reqInfo.amount) > 0 && (
                        <span className="tabular-nums text-sm sm:text-[15px] font-semibold text-[#C83717]">
                          -{formatCurrency(reqInfo.amount)}
                        </span>
                      )}
                      {isCancelled && (entry.refundTx || refundAmount > 0) && (
                        <span className="text-xs text-[#0D8A5E] tabular-nums font-medium">
                          Đã hoàn +{formatCurrency(refundAmount)} về ví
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
                        {isDone ? <CheckCircle2 size={13} aria-hidden="true" /> : isActive ? <CreditCard size={13} aria-hidden="true" /> : isCancelled ? <RotateCcw size={13} aria-hidden="true" /> : <Clock size={13} aria-hidden="true" />}
                        <span>{req.status || 'Chờ xử lý'}</span>
                      </span>
                      {payDetails.balanceAfter !== undefined && (
                        <span className="text-xs text-[#6B7280]">
                          Ví: <span className="tabular-nums font-medium text-[#0D8A5E]">{formatCurrency(payDetails.balanceAfter)}</span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* 4. CÀY THUÊ */}
              {historyTab === 'boost' && visibleData.map(req => {
                if (req.__entryKind === 'refund') {
                  const refDetails = parseTransactionAccDetails(req.accDetails);
                  return (
                    <div key={`bst-refund-${req.id}`} className="px-4 sm:px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5 bg-[#EAF8F2]/40 hover:bg-[#EAF8F2]/70 transition-colors duration-150">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-[#0D1117]">{req.action}</span>
                          <span className="px-2 py-0.5 rounded-full bg-[#EAF8F2] border border-[#A7F3D0] text-[#065F46] text-[11px] font-semibold">
                            Hoàn tiền hủy đơn
                          </span>
                        </div>
                        <p className="tabular-nums text-xs text-[#6B7280] mt-1">{req.date}</p>
                      </div>
                      <div className="flex md:flex-col items-center md:items-end justify-between gap-1.5 shrink-0">
                        <span className="tabular-nums text-sm sm:text-[15px] font-semibold text-[#0D8A5E]">
                          +{formatCurrency(Math.abs(Number(req.amount) || 0))}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#EAF8F2] text-[#065F46] text-xs font-semibold inline-flex items-center gap-1.5">
                          <RotateCcw size={13} aria-hidden="true" />
                          <span>{req.status || 'Thành công'}</span>
                        </span>
                        {refDetails.balanceAfter !== undefined && (
                          <span className="text-xs text-[#6B7280]">
                            Ví: <span className="tabular-nums font-medium text-[#0D8A5E]">{formatCurrency(refDetails.balanceAfter)}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  );
                }
                const isDone = req.status === 'Hoàn thành';
                const isActive = req.status === 'Đang cày';
                const isCancelled = req.status === 'Đã hủy';
                const reqInfo = parseBoostRequestInfo(req.info);
                const urgencyMeta = resolveBoostUrgency(reqInfo);
                const surchargeMeta = resolveBoostSurcharge(reqInfo);
                return (
                  <div key={req.id} className="px-4 sm:px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5 hover:bg-[#F6F7F9] transition-colors duration-150">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium text-[#0D1117]">{req.boostingTitle}</p>
                        {(reqInfo.paymentMethod === 'qr' || reqInfo.paymentMethod === 'hybrid') && (
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${reqInfo.paymentMethod === 'hybrid' ? 'bg-[#EAF8F2] border-[#A7F3D0] text-[#065F46]' : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#0A58CA]'}`}>
                            {reqInfo.paymentMethod === 'hybrid' ? 'Ví + QR' : 'Mã QR'}
                          </span>
                        )}
                      </div>
                      {reqInfo.username && (
                        <p className="text-xs text-[#4B5563] mt-0.5">
                          {reqInfo.loginMethod === 'Không Cần' ? (
                            <>Mã sự kiện / Link: <span className="text-[#0D1117] font-medium font-mono">{reqInfo.username}</span></>
                          ) : (
                            <>TK: <span className="text-[#0D1117] font-medium">{reqInfo.username}</span> · {reqInfo.loginMethod}</>
                          )}
                        </p>
                      )}
                      {urgencyMeta && (
                        <p className="text-xs text-[#4B5563] mt-0.5">
                          Tiến độ:{' '}
                          <span className={`font-semibold ${urgencyMeta.id === 'urgent' ? 'text-[#C83717]' : 'text-[#0A58CA]'}`}>
                            {urgencyMeta.fullLabel}
                          </span>
                        </p>
                      )}
                      {surchargeMeta && (
                        <p className="text-xs text-[#4B5563] mt-0.5">
                          Phụ thu:{' '}
                          <span className={`font-semibold ${surchargeMeta.percent > 0 ? 'text-[#C83717]' : 'text-[#065F46]'}`}>
                            {surchargeMeta.percent > 0 ? `+${surchargeMeta.percent}%` : '0%'}
                            {surchargeMeta.amount > 0 ? ` (+${formatCurrency(surchargeMeta.amount)})` : ''}
                          </span>
                          {surchargeMeta.summary && <span className="text-[#6B7280]"> · {surchargeMeta.summary}</span>}
                        </p>
                      )}
                      <p className="tabular-nums text-xs text-[#6B7280] mt-0.5">{req.date}</p>
                    </div>
                    <div className="flex md:flex-col items-center md:items-end justify-between gap-1.5 shrink-0">
                      {isCancelled && reqInfo.amount > 0 && (
                        <span className="text-xs text-[#0D8A5E] tabular-nums font-medium">
                          Đã hoàn +{formatCurrency(reqInfo.amount)}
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
                        {isDone ? <CheckCircle2 size={13} aria-hidden="true" /> : isActive ? <Swords size={13} aria-hidden="true" /> : isCancelled ? <RotateCcw size={13} aria-hidden="true" /> : <Clock size={13} aria-hidden="true" />}
                        <span>{req.status || 'Chờ xử lý'}</span>
                      </span>
                    </div>
                  </div>
                );
              })}

              {/* 5. NẠP TIỀN */}
              {historyTab === 'deposit' && visibleData.map(d => {
                const isDone = d.status === 'Thành công';
                const isFail = d.status === 'Từ chối' || d.status === 'Thất bại' || d.status === 'Đã hủy';
                return (
                  <div key={d.id} className="px-4 sm:px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5 hover:bg-[#F6F7F9] transition-colors duration-150">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#0D1117]">
                        {(d.type === 'card' || String(d.id).startsWith('CARD')) ? 'Nạp thẻ cào' : 'Nạp tiền chuyển khoản'}
                      </p>
                      <p className="tabular-nums text-xs text-[#6B7280] mt-1">
                        {new Date(getRecordTime(d) || d.id).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' })}
                      </p>
                    </div>
                    <div className="flex md:flex-col items-center md:items-end justify-between gap-1.5 shrink-0">
                      <span className="tabular-nums text-sm sm:text-[15px] font-semibold text-[#0D8A5E]">
                        +{formatCurrency(d.amount)}
                      </span>
                      {d.bonusAmount > 0 && (
                        <span className="tabular-nums text-xs text-[#8A4B00] font-medium">
                          +{formatCurrency(d.bonusAmount)} (Voucher)
                        </span>
                      )}
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 ${
                            isDone
                              ? 'bg-[#EAF8F2] text-[#065F46]'
                              : isFail
                                ? 'bg-[#FEF2F2] text-[#C81B3A]'
                                : 'bg-[#FEF6E6] text-[#8A4B00]'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${isDone ? 'bg-[#0D8A5E]' : isFail ? 'bg-[#C81B3A]' : 'bg-[#D9820B]'}`} />
                          <span>{d.status}</span>
                        </span>
                        {d.status === 'Chờ duyệt' && (
                          <button
                            type="button"
                            onClick={() => handleCancelDepositClient(d.id)}
                            className="text-xs text-[#C81B3A] hover:underline font-medium min-h-[44px] px-2"
                          >
                            Hủy đơn
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* 6. CHUYỂN TIỀN */}
              {historyTab === 'transfer' && visibleData.map(tx => {
                const isOut = tx.type === 'transfer_out';
                return (
                  <div key={tx.id} className="px-4 sm:px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5 hover:bg-[#F6F7F9] transition-colors duration-150">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#0D1117]">{tx.action}</p>
                      <p className="tabular-nums text-xs text-[#6B7280] mt-1">{tx.date}</p>
                    </div>
                    <div className="flex md:flex-col items-start md:items-end justify-between gap-1.5 shrink-0">
                      <span className={`tabular-nums text-sm sm:text-[15px] font-semibold ${isOut ? 'text-[#C83717]' : 'text-[#0D8A5E]'}`}>
                        {isOut ? '-' : '+'}{formatCurrency(Math.abs(tx.amount))}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#EAF8F2] text-[#065F46] text-xs font-semibold inline-flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#0D8A5E]" />
                        <span>{tx.status}</span>
                      </span>
                      {tx.accDetails && tx.accDetails.balanceAfter !== undefined && (
                        <div className="flex flex-wrap gap-x-3 text-xs text-[#6B7280]">
                          <span>Ví: <span className="tabular-nums font-medium text-[#0D8A5E]">{formatCurrency(tx.accDetails.balanceAfter)}</span></span>
                          {tx.accDetails.fee > 0 && (
                            <span>Phí: <span className="tabular-nums font-medium text-[#C83717]">{formatCurrency(tx.accDetails.fee)}</span></span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>

        {remainingCount > 0 && (
          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => setVisibleHistoryCount(prev => Math.max(prev, 10) + 10)}
              className="btn-ps-secondary-light rounded-full min-h-[44px] px-6 text-xs inline-flex items-center gap-1.5"
            >
              <ChevronDown size={14} aria-hidden="true" />
              <span>Xem thêm {Math.min(remainingCount, 10)} giao dịch (còn {remainingCount})</span>
            </button>
          </div>
        )}
      </main>
      {renderFooter()}
    </div>
  );
};

export const CayThueScreen = ({
  renderNavbar, renderFooter, boostingDb, boostingRequests, currentUser,
  activeBoostingTab, setActiveBoostingTab, activeBoostingGameClient,
  setActiveBoostingGameClient, renderBoostingCard,
  onSubmitCupOrder, onSubmitCupQrOrder, guestBoostOrders = [], isGlobalProcessing, requireAuth, onGoDeposit
}) => {
  const boostingTabs = [
    { id: 'rank', label: 'Cày Rank' },
    { id: 'event', label: 'Cày Sự Kiện' },
    { id: 'cup', label: 'Cày Cup' }
  ];

  const isCupTab = activeBoostingTab === 'cup';
  const cupService = boostingDb.find(b => (b.type || 'rank') === 'cup') || null;

  const getGameName = (gameStr) => {
    if (!gameStr) return '';
    try { return JSON.parse(gameStr).name || gameStr; } catch { return gameStr; }
  };

  const currentTabGames = ['Tất cả', ...new Set(boostingDb.filter(b => (b.type || 'rank') === activeBoostingTab).map(b => getGameName(b.game)))];

  const filteredBoosting = boostingDb.filter(b => {
    const type = b.type || 'rank';
    const matchType = type === activeBoostingTab;
    const gName = getGameName(b.game);
    const matchGame = activeBoostingGameClient === 'Tất cả' || gName === activeBoostingGameClient;
    return matchType && matchGame;
  }).sort((a, b) => {
    let aFeatured = false;
    let bFeatured = false;
    try { aFeatured = JSON.parse(a.game).isFeatured || false; } catch { /* ignore */ }
    try { bFeatured = JSON.parse(b.game).isFeatured || false; } catch { /* ignore */ }
    return (bFeatured === true) - (aFeatured === true);
  });

  const myBoostingOrders = boostingRequests.filter(
    r => !isGameTopupRequest(r) && (r.user === currentUser?.name || (currentUser?.id && parseBoostRequestInfo(r.info)?.userId === currentUser.id))
  );

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#0D1117] font-sans pb-24 md:pb-12">
      {renderNavbar()}
      <main className="w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
        <header className="border-b border-[#E2E6ED] pb-4 mb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-[-0.01em] text-[#0D1117] text-balance">
              Dịch vụ cày thuê
            </h1>
            <p className="text-sm text-[#4B5563] mt-1">
              Chọn gói cày rank, sự kiện hoặc cày cup theo map và theo dõi tiến độ từng đơn.
            </p>
          </div>
          <span className="px-3.5 py-1.5 rounded-full bg-[#FFFFFF] border border-[#E2E6ED] tabular-nums text-xs text-[#4B5563] shrink-0 shadow-[0_1px_2px_rgba(13,17,23,0.04)] self-start sm:self-auto">
            {isCupTab ? (
              <><strong className="text-[#0A58CA] font-semibold">3</strong> mức map · 2k – 6k</>
            ) : (
              <><strong className="text-[#0A58CA] font-semibold">{filteredBoosting.length}</strong> gói dịch vụ</>
            )}
          </span>
        </header>

        {/* DẢI QUY TRÌNH TIN CẬY 3 BƯỚC */}
        <section aria-label="Quy trình cày thuê" className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-6">
          <div className="bg-[#FFFFFF] border border-[#E2E6ED] rounded-xl px-4 py-3 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center shrink-0">
              <Target size={17} className="text-[#0A58CA]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#0D1117]">Đặt đơn &amp; Tính phí tự động</p>
              <p className="text-[11px] text-[#6B7280] mt-0.5">Chọn mốc rank hoặc điểm, báo giá minh bạch ngay.</p>
            </div>
          </div>
          <div className="bg-[#FFFFFF] border border-[#E2E6ED] rounded-xl px-4 py-3 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#EAF8F2] border border-[#A7F3D0] flex items-center justify-center shrink-0">
              <ShieldCheck size={17} className="text-[#0D8A5E]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#0D1117]">Bàn giao bảo mật</p>
              <p className="text-[11px] text-[#6B7280] mt-0.5">Không đụng vật phẩm riêng tư, bảo toàn tài khoản.</p>
            </div>
          </div>
          <div className="bg-[#FFFFFF] border border-[#E2E6ED] rounded-xl px-4 py-3 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#FEF6E6] border border-[#FDE68A] flex items-center justify-center shrink-0">
              <Clock size={17} className="text-[#D9820B]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#0D1117]">Theo dõi tiến độ trực tiếp</p>
              <p className="text-[11px] text-[#6B7280] mt-0.5">Cập nhật trạng thái từng đơn ngay bên dưới.</p>
            </div>
          </div>
        </section>

        {/* BỘ LỌC 2 TẦNG PHẲNG */}
        <div className="mb-6 space-y-4">
          <div role="tablist" aria-label="Loại dịch vụ cày thuê" className="border-b border-[#E2E6ED] flex flex-wrap gap-1 justify-start">
            {boostingTabs.map(tab => {
              const isActive = activeBoostingTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => { setActiveBoostingTab(tab.id); setActiveBoostingGameClient('Tất cả'); }}
                  className={`shrink-0 min-h-[44px] px-3.5 py-2 text-sm font-medium whitespace-nowrap border-b-2 -mb-px transition-colors duration-150 ${
                    isActive
                      ? 'border-[#0A58CA] text-[#0A58CA] font-semibold'
                      : 'border-transparent text-[#6B7280] hover:text-[#0D1117]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {!isCupTab && (
            <div className="flex flex-wrap items-center gap-2">
              {currentTabGames.map(game => {
                let gAvatar = null;
                if (game !== 'Tất cả') {
                  const matchedItem = boostingDb.find(b => getGameName(b.game) === game);
                  if (matchedItem) {
                    try { gAvatar = JSON.parse(matchedItem.game).avatar || null; } catch { /* ignore */ }
                  }
                  if (!gAvatar) gAvatar = findGamePreset(game)?.avatar || null;
                }
                const isSelected = activeBoostingGameClient === game;
                return (
                  <button
                    key={game}
                    type="button"
                    onClick={() => setActiveBoostingGameClient(game)}
                    className={`min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border inline-flex items-center gap-2 active:scale-[0.96] transition-[background-color,border-color,color,box-shadow,transform] duration-150 ${
                      isSelected
                        ? 'bg-[#0D1117] text-white border-[#0D1117] dark:bg-[#0A58CA] dark:border-[#0A58CA] shadow-sm font-semibold'
                        : 'bg-[#FFFFFF] text-[#4B5563] border-[#E2E6ED] hover:text-[#0D1117] hover:border-[#CBD5E1] hover:bg-[#EEF1F5]'
                    }`}
                  >
                    {gAvatar && <img src={gAvatar} alt={game} width={16} height={16} className="w-4 h-4 rounded-full object-cover shrink-0 img-outline-light" />}
                    <span>{game === 'Tất cả' ? 'Tất cả Game' : game}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* SERVICE GRID OR CUP BOOSTING */}
        {isCupTab ? (
          <CupBoostingSection
            cupService={cupService}
            currentUser={currentUser}
            isSubmitting={isGlobalProcessing}
            onSubmitOrder={onSubmitCupOrder}
            onSubmitQrOrder={onSubmitCupQrOrder}
            onRequireLogin={() => (typeof requireAuth === 'function' ? requireAuth('login') : null)}
            onGoDeposit={onGoDeposit}
          />
        ) : (
          <div className="grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
            {filteredBoosting.length === 0 ? (
              <div className="col-span-full py-12 px-4 text-center border border-dashed border-[#CBD5E1] rounded-2xl bg-[#FFFFFF]">
                <p className="text-sm font-semibold text-[#0D1117]">Chưa có gói dịch vụ nào ở mục này.</p>
                <p className="text-xs text-[#6B7280] mt-1">Vui lòng chọn danh mục hoặc game khác.</p>
              </div>
            ) : filteredBoosting.map((b, index) => renderBoostingCard(b, index))}
          </div>
        )}

        {/* ORDER TRACKER */}
        <section className="mt-12 pt-8 border-t border-[#E2E6ED]">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="text-base sm:text-lg font-semibold text-[#0D1117] flex items-center gap-2">
              <History size={17} className="text-[#0A58CA]" aria-hidden="true" />
              <span>Đơn cày thuê của bạn</span>
            </h2>
            <span className="px-3 py-0.5 rounded-full bg-[#EFF6FF] text-[#0A58CA] tabular-nums text-xs font-semibold">
              {currentUser ? myBoostingOrders.length : guestBoostOrders.length} đơn
            </span>
          </div>

          <div className="bg-[#FFFFFF] border border-[#E2E6ED] rounded-2xl shadow-[0_2px_10px_rgba(13,17,23,0.04)] divide-y divide-[#EEF1F5] overflow-hidden">
            {currentUser ? (
              myBoostingOrders.length === 0 ? (
                <div className="px-4 py-10 text-center">
                  <p className="text-sm font-semibold text-[#0D1117]">Bạn chưa đặt đơn cày thuê nào.</p>
                  <p className="text-xs text-[#6B7280] mt-1">Chọn một gói dịch vụ phía trên để bắt đầu.</p>
                </div>
              ) : (
                myBoostingOrders.map(req => {
                  const isDone = req.status === 'Hoàn thành';
                  const isActive = req.status === 'Đang cày';
                  const isCancelled = req.status === 'Đã hủy';
                  const reqInfo = parseBoostRequestInfo(req.info);
                  const urgencyMeta = resolveBoostUrgency(reqInfo);
                  const surchargeMeta = resolveBoostSurcharge(reqInfo);
                  return (
                    <div key={req.id} className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F6F7F9] transition-colors duration-150">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-[#0D1117]">{req.boostingTitle}</span>
                          {(reqInfo.paymentMethod === 'qr' || reqInfo.paymentMethod === 'hybrid') && (
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${reqInfo.paymentMethod === 'hybrid' ? 'bg-[#EAF8F2] border-[#A7F3D0] text-[#065F46]' : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#0A58CA]'}`}>
                              {reqInfo.paymentMethod === 'hybrid' ? 'Ví + QR' : 'Mã QR'}
                            </span>
                          )}
                          <span className="tabular-nums text-xs text-[#6B7280]">{req.date}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-xs text-[#4B5563]">
                          <span>
                            Tài khoản: <span className="text-[#0D1117] font-medium">{reqInfo.username || '—'}</span>
                          </span>
                          <span>
                            Hình thức: <span className="text-[#0D1117] font-medium">{reqInfo.loginMethod || '—'}</span>
                          </span>
                          {urgencyMeta && (
                            <span>
                              Tiến độ:{' '}
                              <span className={`font-semibold ${urgencyMeta.id === 'urgent' ? 'text-[#C83717]' : 'text-[#0A58CA]'}`}>
                                {urgencyMeta.fullLabel}
                              </span>
                            </span>
                          )}
                          {surchargeMeta && (
                            <span>
                              Phụ thu:{' '}
                              <span className={`font-semibold ${surchargeMeta.percent > 0 ? 'text-[#C83717]' : 'text-[#065F46]'}`}>
                                {surchargeMeta.percent > 0 ? `+${surchargeMeta.percent}%` : '0%'}
                                {surchargeMeta.amount > 0 ? ` (+${formatCurrency(surchargeMeta.amount)})` : ''}
                              </span>
                            </span>
                          )}
                          {reqInfo.amount > 0 && (
                            <span className="tabular-nums">
                              Giá trị: <span className="text-[#0D1117] font-semibold">{formatCurrency(reqInfo.amount)}</span>
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="shrink-0 flex items-center justify-between sm:justify-end gap-2">
                        {isCancelled && reqInfo.amount > 0 && (
                          <span className="text-xs text-[#0D8A5E] tabular-nums font-medium">
                            Đã hoàn +{formatCurrency(reqInfo.amount)}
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
                          {isDone ? <CheckCircle2 size={14} aria-hidden="true" /> : isActive ? <Swords size={14} aria-hidden="true" /> : isCancelled ? <RotateCcw size={14} aria-hidden="true" /> : <Clock size={14} aria-hidden="true" />}
                          <span>{req.status || 'Chờ xử lý'}</span>
                        </span>
                      </div>
                    </div>
                  );
                })
              )
            ) : guestBoostOrders.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <p className="text-sm font-semibold text-[#0D1117]">Bạn chưa có đơn cày thuê QR nào trên thiết bị này.</p>
                <p className="text-xs text-[#6B7280] mt-1">
                  Bạn có thể đặt cày thuê / cày cup và thanh toán trực tiếp bằng mã QR không cần đăng nhập; đơn đã thanh toán sẽ lưu tạm ngay tại đây.
                </p>
              </div>
            ) : (
              guestBoostOrders.map(o => {
                const isDone = o.status === 'Hoàn thành';
                const isActive = o.status === 'Đang cày';
                const isCancelled = o.status === 'Đã hủy';
                return (
                  <div key={o.orderCode} className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F6F7F9] transition-colors duration-150">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-[#0D1117]">{o.packageTitle}</span>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold border bg-[#EFF6FF] border-[#BFDBFE] text-[#0A58CA]">
                          Mã QR
                        </span>
                        <span className="tabular-nums text-xs text-[#6B7280]">{o.date}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-xs text-[#4B5563]">
                        {o.username && (
                          <span>
                            Tài khoản: <span className="text-[#0D1117] font-medium">{o.username}</span>
                          </span>
                        )}
                        {o.loginMethod && (
                          <span>
                            Hình thức: <span className="text-[#0D1117] font-medium">{o.loginMethod}</span>
                          </span>
                        )}
                        {o.urgencyLabel && (
                          <span>
                            Tiến độ: <span className="text-[#0A58CA] font-semibold">{o.urgencyLabel}</span>
                          </span>
                        )}
                        {o.amount > 0 && (
                          <span className="tabular-nums">
                            Giá trị: <span className="text-[#0D1117] font-semibold">{formatCurrency(o.amount)}</span>
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="shrink-0 flex items-center justify-between sm:justify-end gap-2">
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
                        {isDone ? <CheckCircle2 size={14} aria-hidden="true" /> : isActive ? <Swords size={14} aria-hidden="true" /> : isCancelled ? <RotateCcw size={14} aria-hidden="true" /> : <Clock size={14} aria-hidden="true" />}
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
};
