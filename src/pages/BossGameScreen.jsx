import React, { useState, useEffect, useRef } from 'react';
import {
  Lock, ShieldCheck, ArrowRight, CheckCircle2, Wallet, Search, X, Clock,
  Flame, Trash2, Copy, Check, AlertCircle, RefreshCw, Sparkles, Eye,
  Loader2, Swords, Crown, Zap, Package, Link, BarChart2, Star, AlertTriangle, Hammer
} from 'lucide-react';
import { supabase } from '../supabaseClient';
import { getHatImage } from '../hatAsset';
import masterItemsConfig from '../master_items.json';
import { toShopCdnUrl } from '../utils/cdnAsset';
import { DISCORD_INVITE_URL, DiscordIcon } from '../components/DiscordIcon';

const BOSS_GAME_PACKAGES = [
  {
    id: 'pack_monthly_card',
    name: 'Thẻ Tháng Mộng Thiên Huyễn',
    price: 50000,
    badge: '30 Ngày · VIP Discord',
    isMonthlyCard: true,
    durationDays: 30,
    coins: 0,
    royalChests: 0,
    bossChests: 0,
    attacks: 0,
    extraDesc: 'Hiệu lực 30 ngày (UTC+7), cộng dồn ngày khi gia hạn; quên điểm danh mất ngày đó. Đủ 7 quyền lợi VIP trên Discord.',
    image: '/game-assets/pack_monthly_card.png',
    items: []
  },
  {
    id: 'pack_1',
    name: 'Gói 1: Tân Thủ Khởi Đầu',
    price: 20000,
    badge: 'Tân Thủ',
    coins: 200,
    royalChests: 2,
    bossChests: 200,
    attacks: 200000,
    extraDesc: '200 Xu + 2 Rương Hoàng Kim + 200 Rương Boss + 200.000 Lượt Đánh',
    image: '/game-assets/royal_chest.png',
    items: []
  },
  {
    id: 'pack_2',
    name: 'Gói 2: Dũng Sĩ Chiến Trường',
    price: 50000,
    badge: 'Phổ Biến',
    coins: 500,
    royalChests: 5,
    bossChests: 500,
    attacks: 500000,
    extraDesc: '500 Xu + 5 Rương Hoàng Kim + 500 Rương Boss + 500.000 Lượt Đánh',
    image: '/game-assets/royal_chest.png',
    items: []
  },
  {
    id: 'pack_3',
    name: 'Gói 3: Chiến Tướng Oai Vệ',
    price: 100000,
    badge: 'Bán Chạy',
    coins: 1000,
    royalChests: 10,
    bossChests: 1000,
    attacks: 1000000,
    extraDesc: '1.000 Xu + 10 Rương Hoàng Kim + 1.000 Rương Boss + 1.000.000 Lượt Đánh',
    image: '/game-assets/royal_chest.png',
    items: []
  },
  {
    id: 'pack_4',
    name: 'Gói 4: Thần Tướng Trảm Yêu',
    price: 200000,
    badge: 'Siêu Cấp',
    coins: 2000,
    royalChests: 20,
    bossChests: 2000,
    attacks: 2000000,
    extraDesc: '2.000 Xu + 20 Rương Hoàng Kim + 2.000 Rương Boss + 2.000.000 Lượt Đánh',
    image: '/game-assets/royal_chest.png',
    items: []
  },
  {
    id: 'pack_5',
    name: 'Gói 5: Đại Hiệp Xuất Chúng',
    price: 500000,
    badge: 'Khuyến Mãi +20%',
    coins: 6000,
    royalChests: 60,
    bossChests: 6000,
    attacks: 6000000,
    extraDesc: '6.000 Xu Game VIP + 60 Rương Hoàng Kim + 6.000 Rương Boss + 6.000.000 Lượt Đánh (KM +20%)',
    image: '/game-assets/royal_chest.png',
    items: []
  },
  {
    id: 'pack_6',
    name: 'Gói 6: Ma Vương Diệt Thế',
    price: 1000000,
    badge: 'Khuyến Mãi +30%',
    coins: 13000,
    royalChests: 130,
    bossChests: 13000,
    attacks: 13000000,
    extraDesc: '13.000 Xu Game VIP + 130 Rương Hoàng Kim + 13.000 Rương Boss + 13.000.000 Lượt Đánh (KM +30%)',
    image: '/game-assets/royal_chest.png',
    items: []
  },
  {
    id: 'pack_7',
    name: 'Gói 7: Cổ Đại Tôn Giả',
    price: 1500000,
    badge: 'KM +35% · Nhẫn 5 Sao',
    coins: 20000,
    royalChests: 200,
    bossChests: 20000,
    attacks: 20000000,
    extraDesc: '20.000 Xu + 200 Rương HK + 20.000 Rương Boss + 20.000.000 Lượt + 1x Nhẫn Cổ Đại 5 Sao',
    image: '/game-assets/ring_codai.png',
    items: [
      {
        id: 'ring_chaos',
        name: 'Nhẫn Thần Long Chaos',
        category: 'ring',
        tier: 'Cổ Đại',
        stars: 5,
        base_dmg_percent: 80,
        skill_pct: 40.0,
        color: '#00ffaa',
        image: 'ring_codai.png',
        sub_stats: ['+25% Sát Thương Long Tộc'],
        quantity: 1
      }
    ]
  },
  {
    id: 'pack_8',
    name: 'Gói 8: Thượng Cổ Chí Tôn',
    price: 2500000,
    badge: 'VIP +50% · Nhẫn 1 Sao',
    coins: 37500,
    royalChests: 375,
    bossChests: 37500,
    attacks: 37500000,
    extraDesc: '37.500 Xu + 375 Rương HK + 37.500 Rương Boss + 37.500.000 Lượt + 1x Nhẫn Thượng Cổ 1 Sao',
    image: '/game-assets/ring_thuongco.png',
    items: [
      {
        id: 'ring_prim',
        name: 'Bát Hoang Thần Giới Vô Cực',
        category: 'ring',
        tier: 'Thượng Cổ',
        stars: 1,
        base_dmg_percent: 150,
        skill_pct: 50.0,
        color: '#ff0055',
        image: 'ring_thuongco.png',
        sub_stats: ['+50% Sát Thương Vô Cực', '+35% Lực Chiến CP Tổng'],
        quantity: 1
      }
    ]
  }
];

// Sự kiện 11.11: x2 tài nguyên gói nạp (chỉ HIỂN THỊ — server mới là nơi cộng thật). Không x2 nhẫn & Thẻ Tháng.
const EVENT_1111_START_MS = 1794330000000;
const EVENT_1111_END_MS = 1794589200000;
const EVENT_1111_MULT = 2;

const MONTHLY_CARD_PERKS = [
  'Điểm danh hằng ngày cộng thêm +50 Xu',
  'Điểm danh hằng ngày cộng thêm +100.000 Lượt Đánh',
  'Giảm 10% giá mọi shop vật phẩm trên Discord (không giảm gói nạp web)',
  'Tăng +20% điểm Rank PvP',
  'Tăng +20% EXP (Boss, Rương, Tháp, Chat & Shop)',
  'Tăng +10% điểm Vinh Dự',
  'Cộng thêm +1 lượt triệu hồi Boss Thỏ cá nhân mỗi ngày'
];

const BossGameScreen = ({
  renderNavbar, renderFooter, currentUser, requireAuth, showToast, setCurrentView, setHistoryTab,
  bossTargetId, bossPlayerSummary, setBossPlayerSummary, showBossProfileModal, setShowBossProfileModal,
  showBossStatModal, setShowBossStatModal, selectedBossPackage, setSelectedBossPackage,
  isBuyingBossPackage, executeBuyBossPackage, bossSuccessModal, setBossSuccessModal,
  showLinkOtpModal, setShowLinkOtpModal, linkOtpCode, linkOtpCountdown, isGeneratingOtp,
  linkOtpTarget, isDiscordLinked, isTikTokLinked, handleGenerateLinkOtp, handleCheckBossPlayer,
  showBagModal, setShowBagModal, activeBagCategory, setActiveBagCategory,
  bagVisibleCount, setBagVisibleCount, isPerformingBagAction, setIsPerformingBagAction,
  bagActionLoadingItem, setBagActionLoadingItem, showAuctionModal, setShowAuctionModal,
  auctionMarketData, fetchAuctionMarketData, auctionActiveTab, setAuctionActiveTab,
  auctionCategoryFilter, setAuctionCategoryFilter, auctionSearchTerm, setAuctionSearchTerm,
  showListItemModal, setShowListItemModal, selectedItemToList, setSelectedItemToList,
  listingPrice, setListingPrice, listingSellQuantity, setListingSellQuantity,
  listingPassword, setListingPassword, buyingLockedListing, setBuyingLockedListing,
  buyPasscodePrompt, setBuyPasscodePrompt, showForgeModal, setShowForgeModal,
  selectedForgeItemA, setSelectedForgeItemA, selectedForgeItemB, setSelectedForgeItemB,
  showForgeSelectModal, setShowForgeSelectModal, forgeFilterCategory, setForgeFilterCategory,
  forgeFilterLocation, setForgeFilterLocation, forgeSearchQuery, setForgeSearchQuery,
  isHammerStriking, setIsHammerStriking, isPerformingForgeAction, setIsPerformingForgeAction,
  forgeSuccessModal, setForgeSuccessModal
}) => {
  const [event1111Now, setEvent1111Now] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setEvent1111Now(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  // --- STATE ITEM HOVER / INSPECT TOOLTIP & IN-APP CONFIRM DIALOG ---
  const [activeItemTooltip, setActiveItemTooltip] = useState(null);
  const hideTooltipTimerRef = useRef(null);
  const [confirmDialog, setConfirmDialog] = useState(null);

  // --- HÀM THỰC HIỆN HÀNH ĐỘNG TRÊN TÚI ĐỒ (TRANG BỊ / XÓA ĐỒ / DỌN RÁC) ---
  const handleExecuteBagAction = async (actionType, item = null, itemIndex = null, skipConfirm = false) => {
    if (!currentUser) return requireAuth('login');
    if (!bossPlayerSummary) {
      showToast("Vui lòng liên kết tài khoản trước khi quản lý túi đồ!", "error");
      return;
    }
    if (isPerformingBagAction) return;

    if (actionType === 'delete' && item) {
      const itemPlus = parseInt(item.plus || 0);
      const itemStars = parseInt(item.stars || 1);
      const itemSkill = parseInt(item.skill_level || 0);
      const isRing = item.category === 'ring' || (item.name && item.name.toLowerCase().includes('nhẫn'));
      const isEnhanced = itemPlus > 0 || (isRing && (itemStars > 1 || itemSkill > 0));
      if (isEnhanced) {
        showToast(`Trang bị [${item.name}] đã được cường hóa${itemPlus > 0 ? ` (+${itemPlus})` : ''}, không thể phân giải hay xóa!`, "error");
        return;
      }
      if (!skipConfirm) {
        setConfirmDialog({
          title: 'Xác nhận phân giải trang bị',
          description: `Bạn có chắc muốn xóa/phân giải món [${item.name}] không? Bạn sẽ nhận lại lượt đánh boss tương ứng.`,
          confirmLabel: 'Xóa & Nhận Lượt',
          tone: 'danger',
          onConfirm: () => handleExecuteBagAction('delete', item, itemIndex, true)
        });
        return;
      }
    }
    if (actionType === 'dismantle_all' && !skipConfirm) {
      setConfirmDialog({
        title: 'Dọn sạch đồ rác',
        description: 'Hệ thống sẽ bảo vệ toàn bộ đồ đã cường hóa, đồ đang mặc, đồ cùng loại để nâng sao và đồ phẩm cao, chỉ phân giải đồ rác để nhận lượt đánh.',
        confirmLabel: 'Dọn Sạch Đồ Rác',
        tone: 'danger',
        onConfirm: () => handleExecuteBagAction('dismantle_all', null, null, true)
      });
      return;
    }

    setIsPerformingBagAction(true);
    setBagActionLoadingItem(item ? (item.id || item.name || itemIndex) : 'all');

    const actionId = `ACT_${Date.now()}_${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
    const targetUid = bossPlayerSummary.user_id;

    try {
      const { error } = await supabase.from('game_orders').insert([{
        id: actionId,
        user_id: targetUid,
        nickname: bossPlayerSummary.nickname,
        web_user: currentUser.id,
        package_id: `game_action_${actionType}`,
        package_name: actionType === 'equip' ? `Trang bị ${item?.name || ''}` : (actionType === 'unequip' ? `Tháo ${item?.name || itemIndex || ''}` : (actionType === 'delete' ? `Xóa ${item?.name || ''}` : 'Dọn sạch đồ rác')),
        price: 0,
        rewards: {
          action: actionType,
          item_index: (typeof itemIndex === 'number' && itemIndex >= 0) ? itemIndex : (item?._rawIndex ?? null),
          item_name: item?.name,
          item_id: item?.id,
          item_tier: item?.tier,
          item_stars: item?.stars,
          item_plus: item?.plus,
          item_category: item?.category || getCategoryOfItem(item),
          slot: actionType === 'unequip' ? (itemIndex || item?.category || getCategoryOfItem(item)) : (item?.category || getCategoryOfItem(item)),
          item: item
        },
        status: 'pending'
      }]);

      if (error) throw error;

      showToast("Đang gửi yêu cầu vào game, vui lòng đợi giây lát...", "info");

      let attempts = 0;
      const pollAction = setInterval(async () => {
        attempts++;
        try {
          const { data: checkAct } = await supabase
            .from('game_orders')
            .select('*')
            .eq('id', actionId)
            .maybeSingle();

          if (checkAct && checkAct.status === 'completed') {
            clearInterval(pollAction);
            setIsPerformingBagAction(false);
            setBagActionLoadingItem(null);

            const msg = checkAct.result?.message || (actionType === 'equip' ? 'Đã trang bị thành công!' : (actionType === 'unequip' ? 'Đã tháo trang bị cất về túi đồ!' : 'Đã thực thi thành công!'));
            if (checkAct.result && checkAct.result.success === false) {
              showToast(msg, "error");
            } else {
              showToast(msg, "success");
            }

            await handleCheckBossPlayer(targetUid);
          } else if (attempts >= 15) {
            clearInterval(pollAction);
            setIsPerformingBagAction(false);
            setBagActionLoadingItem(null);
            await handleCheckBossPlayer(targetUid);
          }
        } catch (e) {
          console.error("Lỗi poll action:", e);
        }
      }, 1500);

    } catch (err) {
      console.error("Lỗi gửi hành động túi đồ:", err);
      showToast("Có lỗi xảy ra khi thực hiện, vui lòng thử lại!", "error");
      setIsPerformingBagAction(false);
      setBagActionLoadingItem(null);
    }
  };

  // --- HÀM THỰC HIỆN HÀNH ĐỘNG SÀN ĐẤU GIÁ (TREO BÁN / THU HỒI / MUA ĐỒ) ---
  const handleExecuteAuctionAction = async (actionType, payload = {}, skipConfirm = false) => {
    if (!currentUser) return requireAuth('login');
    if (!bossPlayerSummary) {
      showToast("Vui lòng liên kết tài khoản trước khi tham gia Sàn Đấu Giá!", "error");
      return;
    }
    if (isPerformingBagAction) return;

    const targetUid = bossPlayerSummary.user_id;

    if (actionType === 'buy_auction') {
      const listing = payload.listing;
      if (!listing) return;
      if (String(listing.seller_id).toLowerCase() === String(targetUid).toLowerCase()) {
        showToast("Bạn không thể tự mua đồ của chính mình! Hãy dùng nút 'Thu Hồi'.", "error");
        return;
      }
      const myCoins = Number(bossPlayerSummary.bonus_coins || 0);
      if (myCoins < Number(listing.price || 0)) {
        showToast(`Bạn không đủ xu để mua! Cần ${Number(listing.price).toLocaleString()} xu, bạn có ${myCoins.toLocaleString()} xu.`, "error");
        return;
      }
      if (!skipConfirm) {
        setConfirmDialog({
          title: 'Xác nhận mua vật phẩm',
          description: `Xác nhận mua [${listing.item?.name}] với giá ${Number(listing.price).toLocaleString()} xu?`,
          confirmLabel: `Mua (${Number(listing.price).toLocaleString()} Xu)`,
          tone: 'primary',
          onConfirm: () => handleExecuteAuctionAction('buy_auction', payload, true)
        });
        return;
      }
    }

    if (actionType === 'cancel_auction') {
      const listing = payload.listing;
      if (!listing) return;
      if (!skipConfirm) {
        setConfirmDialog({
          title: 'Thu hồi vật phẩm đấu giá',
          description: `Xác nhận thu hồi [${listing.item?.name}] về lại túi đồ?`,
          confirmLabel: 'Thu Hồi Về Túi',
          tone: 'danger',
          onConfirm: () => handleExecuteAuctionAction('cancel_auction', payload, true)
        });
        return;
      }
    }

    setIsPerformingBagAction(true);
    setBagActionLoadingItem(payload.auction_id || payload.itemIndex || 'auction');

    const actionId = `AUC_ACT_${Date.now()}_${Math.random().toString(36).substring(2, 7).toUpperCase()}`;

    try {
      const rewardsPayload = {
        action: actionType,
        ...payload
      };

      let pkgName = 'Hành động đấu giá';
      if (actionType === 'list_auction') pkgName = `Treo bán ${payload.item_name || ''} (${payload.price} xu)`;
      if (actionType === 'cancel_auction') pkgName = `Thu hồi đấu giá #${payload.auction_id || ''}`;
      if (actionType === 'buy_auction') pkgName = `Mua đấu giá #${payload.auction_id || ''} (${payload.price} xu)`;

      const { error } = await supabase.from('game_orders').insert([{
        id: actionId,
        user_id: targetUid,
        nickname: bossPlayerSummary.nickname,
        web_user: currentUser.id,
        package_id: `game_action_${actionType}`,
        package_name: pkgName,
        price: 0,
        rewards: rewardsPayload,
        status: 'pending'
      }]);

      if (error) throw error;

      showToast("Đang gửi yêu cầu tới Sàn Đấu Giá...", "info");

      let attempts = 0;
      const pollAction = setInterval(async () => {
        attempts++;
        try {
          const { data: checkAct } = await supabase
            .from('game_orders')
            .select('*')
            .eq('id', actionId)
            .maybeSingle();

          if (checkAct && (checkAct.status === 'completed' || checkAct.status === 'error')) {
            clearInterval(pollAction);
            setIsPerformingBagAction(false);
            setBagActionLoadingItem(null);

            const isOk = checkAct.status === 'completed' && (checkAct.result?.success !== false);
            const msg = checkAct.result?.message || (isOk ? 'Giao dịch thành công!' : (checkAct.result?.error || 'Giao dịch không thành công!'));
            showToast(msg, isOk ? "success" : "error");

            await handleCheckBossPlayer(targetUid);
            await fetchAuctionMarketData();
            if (isOk) {
              setShowListItemModal(false);
            }
          } else if (attempts >= 15) {
            clearInterval(pollAction);
            setIsPerformingBagAction(false);
            setBagActionLoadingItem(null);
            showToast("Hệ thống đang xử lý, vui lòng tải lại trang để kiểm tra kết quả!", "info");
            await handleCheckBossPlayer(targetUid);
            await fetchAuctionMarketData();
          }
        } catch (e) {
          console.error("Lỗi poll auction action:", e);
        }
      }, 1500);

    } catch (err) {
      console.error("Lỗi gửi action đấu giá:", err);
      showToast("Có lỗi xảy ra khi thực hiện, vui lòng thử lại!", "error");
      setIsPerformingBagAction(false);
      setBagActionLoadingItem(null);
    }
  };

  // --- ÂM THANH TIẾNG ĐE & BÚA RÈN (WEB AUDIO API TỰ ĐỘNG CHUẨN XÁC) ---
  const playAnvilClankSound = () => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();

      // Tiếng chuông đe ngân vang kim loại
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(1150, ctx.currentTime);
      osc1.frequency.exponentialRampToValueAtTime(760, ctx.currentTime + 0.35);
      gain1.gain.setValueAtTime(0.4, ctx.currentTime);
      gain1.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(ctx.currentTime);
      osc1.stop(ctx.currentTime + 0.6);

      // Tiếng búa thép nện uy lực xuống mặt đe
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(280, ctx.currentTime);
      osc2.frequency.exponentialRampToValueAtTime(75, ctx.currentTime + 0.28);
      gain2.gain.setValueAtTime(0.65, ctx.currentTime);
      gain2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.38);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(ctx.currentTime);
      osc2.stop(ctx.currentTime + 0.38);

      // Tiếng xèo tia lửa điện nổ rực lửa
      const bufferSize = Math.floor(ctx.sampleRate * 0.16);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.04));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 3400;
      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.3, ctx.currentTime);
      noiseGain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.16);
      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      noise.start(ctx.currentTime);
    } catch (e) {
      console.warn("Audio clank error:", e);
    }
  };

  // --- HÀM TỔNG HỢP TOÀN BỘ TRANG BỊ CHO LÒ RÈN (ĐANG MẶC + TRONG TÚI ĐỒ) ---
  const getAllForgeSelectableItems = (mode = 'A') => {
    if (!bossPlayerSummary) return [];
    const items = [];
    const slotNamesVi = {
      weapon: 'Vũ Khí',
      armor: 'Áo Giáp',
      pants: 'Quần',
      shoes: 'Giày',
      necklace: 'Dây Chuyền',
      ring: 'Nhẫn',
      pet: 'Linh Thú'
    };

    // 1. Quét các món đang mặc
    ['weapon', 'armor', 'pants', 'shoes', 'necklace', 'ring', 'pet'].forEach(s => {
      const it = bossPlayerSummary[s];
      if (it && typeof it === 'object' && it.name) {
        items.push({
          ...it,
          _isEquipped: true,
          _sourceSlot: s,
          slot: s,
          _locationLabel: `Đang Mặc (${slotNamesVi[s] || s})`
        });
      }
    });

    // 2. Quét các món trong túi đồ
    const inv = Array.isArray(bossPlayerSummary.inventory)
      ? bossPlayerSummary.inventory
      : (Array.isArray(bossPlayerSummary.weapon?.inventory) ? bossPlayerSummary.weapon.inventory : []);

    inv.forEach((it, idx) => {
      if (it && typeof it === 'object' && it.name) {
        const cat = it.category || getCategoryOfItem(it);
        // Loại bỏ các vật phẩm không thể cường hóa như máu, phù, đá... trừ khi có sẵn cấp plus > 0
        if (!['potion', 'revive', 'material'].includes(cat) || Number(it.plus || 0) > 0) {
          items.push({
            ...it,
            _isEquipped: false,
            _rawIndex: idx,
            _sourceIndex: idx,
            _locationLabel: `Túi Đồ (Ô ${idx + 1})`
          });
        }
      }
    });

    if (mode === 'A') {
      // Slot A: Chỉ hiển thị những món CÓ CẤP CƯỜNG HÓA (+1 trở lên)
      return items.filter(it => Number(it.plus || 0) > 0);
    } else {
      // Slot B: Phải khác món A và có cấp cường hóa thấp hơn món A
      const plusA = Number(selectedForgeItemA?.plus || 0);
      return items.filter(it => {
        if (selectedForgeItemA) {
          if (selectedForgeItemA._isEquipped && it._isEquipped && selectedForgeItemA._sourceSlot === it._sourceSlot) return false;
          if (!selectedForgeItemA._isEquipped && !it._isEquipped && selectedForgeItemA._rawIndex === it._rawIndex) return false;
          if (selectedForgeItemA.id && it.id && selectedForgeItemA.id === it.id && selectedForgeItemA.name === it.name) return false;
        }
        const itPlus = Number(it.plus || 0);
        return selectedForgeItemA ? itPlus < plusA : true;
      });
    }
  };

  // --- HÀM THỰC THI CHUYỂN CẤP LÒ RÈN LONG TỘC ---
  const handleExecuteForgeTransfer = async () => {
    if (!currentUser) return requireAuth('login');
    if (!bossPlayerSummary) {
      showToast("Vui lòng liên kết tài khoản trước khi dùng Lò Rèn!", "error");
      return;
    }
    if (!selectedForgeItemA) {
      showToast("Vui lòng chọn Món Đồ Nguồn A (có Cường Hóa) trước!", "error");
      return;
    }
    if (!selectedForgeItemB) {
      showToast("Vui lòng chọn Món Đồ Đích B nhận cấp!", "error");
      return;
    }
    const plusA = Number(selectedForgeItemA.plus || 0);
    const plusB = Number(selectedForgeItemB.plus || 0);
    if (plusA <= 0) {
      showToast(`Món Đồ A [${selectedForgeItemA.name}] chưa có Cấp Cường Hóa (+1 trở lên) để chuyển!`, "error");
      return;
    }
    if (plusB >= plusA) {
      showToast(`Món Đồ B [${selectedForgeItemB.name}] đã có Cường Hóa (+${plusB}) cao hơn hoặc bằng Món A (+${plusA})!`, "error");
      return;
    }
    const currentCoins = Number(bossPlayerSummary.bonus_coins || 0);
    if (currentCoins < 100) {
      showToast(`Đại hiệp không đủ 100 Xu! (Hiện có: ${currentCoins.toLocaleString()} Xu). Cần tối thiểu 100 Xu.`, "error");
      return;
    }

    if (isPerformingForgeAction) return;

    // Kích hoạt hiệu ứng gõ búa 3D & âm thanh đe kenggg rực lửa
    setIsHammerStriking(true);
    playAnvilClankSound();
    setIsPerformingForgeAction(true);

    const actionId = `FORGE_ACT_${Date.now()}_${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
    const targetUid = bossPlayerSummary.user_id;

    try {
      const { error } = await supabase.from('game_orders').insert([{
        id: actionId,
        user_id: targetUid,
        nickname: bossPlayerSummary.nickname,
        web_user: currentUser.id,
        package_id: 'game_action_forge_transfer',
        package_name: `Chuyển cấp lò rèn [${selectedForgeItemA.name} +${plusA}] ➔ [${selectedForgeItemB.name}]`,
        price: 0,
        rewards: {
          action: 'forge_transfer',
          item_a: selectedForgeItemA,
          item_b: selectedForgeItemB,
          item_a_ref: selectedForgeItemA,
          item_b_ref: selectedForgeItemB,
          item_a_name: selectedForgeItemA.name,
          item_b_name: selectedForgeItemB.name,
          transfer_plus: plusA
        },
        status: 'pending'
      }]);

      if (error) throw error;

      showToast("Long Tộc Thợ Rèn đang vung búa rèn chuyển cấp...", "info");

      let attempts = 0;
      const pollAction = setInterval(async () => {
        attempts++;
        try {
          const { data: checkAct } = await supabase
            .from('game_orders')
            .select('*')
            .eq('id', actionId)
            .maybeSingle();

          if (checkAct && (checkAct.status === 'completed' || checkAct.status === 'error')) {
            clearInterval(pollAction);
            setIsPerformingForgeAction(false);
            setTimeout(() => setIsHammerStriking(false), 800);

            const isOk = checkAct.status === 'completed' && (checkAct.result?.success !== false);
            if (isOk) {
              playAnvilClankSound(); // Âm vang ăn mừng thắng lợi
              const resMsg = checkAct.result?.message || `Chuyển cấp thành công! [${selectedForgeItemB.name}] nhận +${plusA}!`;
              showToast(resMsg, "success");

              // Mở modal chúc mừng chuyển cấp thành công
              setForgeSuccessModal({
                itemA: { ...selectedForgeItemA, oldPlus: plusA, newPlus: 0 },
                itemB: { ...selectedForgeItemB, oldPlus: plusB, newPlus: plusA },
                coinsSpent: 100
              });

              // Cập nhật state cục bộ ngay lập tức để không độ trễ
              setBossPlayerSummary(prev => {
                if (!prev) return prev;
                const updated = { ...prev };
                updated.bonus_coins = Math.max(0, Number(prev.bonus_coins || 0) - 100);

                if (selectedForgeItemA._isEquipped && selectedForgeItemA._sourceSlot) {
                  if (updated[selectedForgeItemA._sourceSlot]) {
                    updated[selectedForgeItemA._sourceSlot] = { ...updated[selectedForgeItemA._sourceSlot], plus: 0 };
                  }
                }
                if (selectedForgeItemB._isEquipped && selectedForgeItemB._sourceSlot) {
                  if (updated[selectedForgeItemB._sourceSlot]) {
                    updated[selectedForgeItemB._sourceSlot] = { ...updated[selectedForgeItemB._sourceSlot], plus: plusA };
                  }
                }

                if (Array.isArray(updated.inventory)) {
                  updated.inventory = updated.inventory.map((invItem, idx) => {
                    if (!invItem) return invItem;
                    if (!selectedForgeItemA._isEquipped && (selectedForgeItemA._rawIndex === idx || selectedForgeItemA.id === invItem.id)) {
                      return { ...invItem, plus: 0 };
                    }
                    if (!selectedForgeItemB._isEquipped && (selectedForgeItemB._rawIndex === idx || selectedForgeItemB.id === invItem.id)) {
                      return { ...invItem, plus: plusA };
                    }
                    return invItem;
                  });
                }
                return updated;
              });

              // Reset lựa chọn
              setSelectedForgeItemA(null);
              setSelectedForgeItemB(null);

              // Tải lại dữ liệu đầy đủ từ Supabase
              await handleCheckBossPlayer(targetUid);
            } else {
              const errMsg = checkAct.result?.error || checkAct.result?.message || 'Chuyển cấp thất bại, vui lòng kiểm tra lại!';
              showToast(errMsg, "error");
            }
          } else if (attempts >= 15) {
            clearInterval(pollAction);
            setIsPerformingForgeAction(false);
            setIsHammerStriking(false);
            showToast("Đang đồng bộ dữ liệu lò rèn, vui lòng tải lại trang!", "info");
            await handleCheckBossPlayer(targetUid);
          }
        } catch (e) {
          console.error("Lỗi poll forge transfer:", e);
        }
      }, 1500);

    } catch (err) {
      console.error("Lỗi gửi yêu cầu chuyển cấp:", err);
      showToast("Có lỗi xảy ra khi thực hiện chuyển cấp, vui lòng thử lại!", "error");
      setIsPerformingForgeAction(false);
      setIsHammerStriking(false);
    }
  };

  // --- RENDER MODAL XƯỞNG RÈN LONG TỘC (CHUYỂN CẤP CƯỜNG HÓA) ---
  const renderDragonForgeModal = () => {
    if (!showForgeModal) return null;
    const isLinked = Boolean(bossPlayerSummary);
    const currentCoins = Number(bossPlayerSummary?.bonus_coins || 0);
    const hasEnoughCoins = isLinked && currentCoins >= 100;
    const plusA = Number(selectedForgeItemA?.plus || 0);
    const plusB = Number(selectedForgeItemB?.plus || 0);

    return (
      <div
        className="fixed inset-0 z-[105] flex items-center justify-center p-3 sm:p-4 bg-[#0B0D11]/85 overscroll-contain overflow-y-auto"
        onClick={(e) => { if (e.target === e.currentTarget) setShowForgeModal(false); }}
      >
        <div className="bg-[#131720] border border-white/[0.1] rounded-2xl modal-enter shadow-[0_24px_60px_rgba(0,0,0,0.7)] w-full max-w-5xl max-h-[92vh] flex flex-col relative overflow-hidden my-auto text-[#F8FAFC]">
          {/* HEADER MODAL */}
          <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-white/[0.08] shrink-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-display text-base sm:text-lg font-semibold text-[#FFFFFF] tracking-[-0.01em]">
                  Lò Rèn Long Tộc
                </h3>
                <span className="text-[11px] px-2 py-0.5 rounded-md bg-[#10B981]/10 text-[#10B981] border border-[#10B981]/25 font-medium">
                  Tỷ lệ 100% thành công
                </span>
              </div>
              <p className="text-xs text-[#CBD5E1] mt-0.5">
                Chuyển toàn bộ cấp cường hóa từ Món Nguồn [A] sang Món Đích [B] (không mất trang bị)
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowForgeModal(false)}
              className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.14] text-white flex items-center justify-center transition-colors duration-150 shrink-0 cursor-pointer"
              aria-label="Đóng"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>

          {/* NỘI DUNG 2 CỘT MODAL: TRÁI (3D ANIMATED NPC) + PHẢI (BÀN RÈN 2 ĐE & NÚT GÕ BÚA) */}
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar overscroll-contain p-4 sm:p-5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              {/* CỘT TRÁI (COL-5): 3D DRAGON BLACKSMITH NPC STAGE */}
              <div className="lg:col-span-5 flex flex-col">
                <div
                  className={`relative w-full flex-1 min-h-[300px] sm:min-h-[420px] rounded-xl overflow-hidden border border-white/[0.1] bg-[#0B0D11] flex items-center justify-center ${
                    isHammerStriking ? 'forge-flame-glow' : ''
                  }`}
                >
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D11] via-transparent to-transparent z-10 pointer-events-none" />

                  {/* Hạt lửa tàn tro trên sân khấu rèn */}
                  <div className="absolute top-1/3 left-1/4 w-1.5 h-1.5 rounded-full bg-[#F5A623] pointer-events-none animate-ember-1 z-10" />
                  <div className="absolute top-2/3 right-1/3 w-2 h-2 rounded-full bg-[#F43F5E] pointer-events-none animate-ember-2 z-10" />

                  <img
                    src="/dragon_blacksmith_cinematic.jpg"
                    alt="Thợ Rèn Long Tộc"
                    className={`w-full h-full object-cover object-center transition-[transform,filter,opacity] duration-300 select-none ${
                      isHammerStriking ? 'animate-npc-3d-strike' : 'animate-npc-3d-idle'
                    }`}
                  />

                  {/* Sparks & Hammer strike khi gõ búa */}
                  {isHammerStriking && (
                    <div className="absolute inset-0 z-30 pointer-events-none flex flex-col items-center justify-center gap-2 animate-anvil-sparks bg-[#F5A623]/15">
                      <Hammer size={36} className="text-[#F5A623] animate-hammer-strike" aria-hidden="true" />
                      <span className="font-display text-2xl sm:text-3xl font-bold text-[#F5A623] tracking-widest uppercase">
                        KENGGG!
                      </span>
                    </div>
                  )}

                  {/* Badge định danh đính đáy */}
                  <div className="absolute bottom-2.5 left-2.5 right-2.5 z-20 bg-[#131720]/95 rounded-lg px-3 py-2 border border-white/[0.1] flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="text-xs font-semibold text-[#FFFFFF] flex items-center gap-1.5">
                        <span>Lò Luyện Thần Binh</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#F5A623]/10 text-[#F5A623] border border-[#F5A623]/25 font-medium">
                          Long Tộc
                        </span>
                      </h4>
                      <p className="text-[11px] text-[#CBD5E1] mt-0.5">Đúc rèn · Chuyển cấp bảo toàn món</p>
                    </div>
                    <span className="text-[11px] tabular-nums font-semibold text-[#10B981] shrink-0">
                      100% OK
                    </span>
                  </div>
                </div>
              </div>

              {/* CỘT PHẢI (COL-7): BÀN RÈN 2 CÁI ĐE & ĐIỀU KHIỂN CHUYỂN CẤP */}
              <div className="lg:col-span-7 flex flex-col justify-between gap-4">
                <div className="rounded-xl bg-[#0B0D11] border border-white/[0.09] p-4 sm:p-5 flex-1 flex flex-col justify-center">
                  <div className="grid grid-cols-1 sm:grid-cols-11 gap-3 items-center">
                    {/* ĐE NGUỒN (A) */}
                    <div className="sm:col-span-5 flex flex-col">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-xs font-semibold text-[#FFFFFF]">Đe Nguồn (A)</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-[#F5A623]/10 text-[#F5A623] font-medium border border-[#F5A623]/25">
                          Chuyển đi
                        </span>
                      </div>

                      {!selectedForgeItemA ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (!isLinked) {
                              showToast("Vui lòng liên kết tài khoản game qua mã OTP trước khi sử dụng Lò Rèn!", "info");
                              setShowForgeModal(false);
                              handleGenerateLinkOtp('all');
                              return;
                            }
                            setForgeFilterCategory('all');
                            setForgeFilterLocation('all');
                            setForgeSearchQuery('');
                            setShowForgeSelectModal('A');
                          }}
                          className="w-full h-36 sm:h-40 rounded-lg border border-dashed border-white/[0.16] bg-[#171A21] hover:bg-[#1F242E] hover:border-[#F5A623]/50 flex flex-col items-center justify-center gap-1.5 text-[#FFFFFF] transition-[border-color,background-color] duration-150 cursor-pointer relative overflow-hidden"
                        >
                          <div
                            className="absolute inset-0 opacity-10 pointer-events-none bg-center bg-cover"
                            style={{ backgroundImage: `url('${toShopCdnUrl('/dragon_anvil.jpg')}')` }}
                          />
                          <span className="w-9 h-9 rounded-md bg-[#1F242E] border border-white/[0.12] flex items-center justify-center text-[#F5A623] text-lg font-semibold relative z-10">
                            +
                          </span>
                          <span className="text-xs sm:text-sm font-semibold text-[#FFFFFF] relative z-10">
                            Đặt Đồ Nguồn A
                          </span>
                          <span className="text-[11px] tabular-nums text-[#CBD5E1] relative z-10">
                            Cường hóa &ge; +1
                          </span>
                        </button>
                      ) : (
                        <div className="w-full h-36 sm:h-40 rounded-lg border border-white/[0.12] border-l-2 border-l-[#F5A623] bg-[#171A21] p-3 flex flex-col justify-between relative">
                          <button
                            type="button"
                            onClick={() => setSelectedForgeItemA(null)}
                            className="w-7 h-7 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.14] text-white flex items-center justify-center transition-colors duration-150 absolute top-2 right-2 text-xs z-10 cursor-pointer"
                            aria-label="Gỡ món A"
                          >
                            <X size={13} aria-hidden="true" />
                          </button>

                          <div className="flex items-center gap-2.5">
                            <div
                              className="relative w-12 h-12 rounded-md overflow-hidden shrink-0 border bg-[#12151C]"
                              style={{ borderColor: getBossTierStyle(selectedForgeItemA.tier).color }}
                            >
                              <img
                                src={getBossItemAsset(selectedForgeItemA, getCategoryOfItem(selectedForgeItemA))}
                                alt={selectedForgeItemA.name}
                                className="w-full h-full object-contain p-0.5"
                              />
                              <span className="absolute top-0 right-0 bg-[#1F242E] text-[#F5A623] tabular-nums font-semibold text-[10px] px-1 rounded-bl border-l border-b border-white/[0.12]">
                                +{selectedForgeItemA.plus}
                              </span>
                            </div>

                            <div className="min-w-0 flex-1 pr-7">
                              <h4 className="text-xs sm:text-sm font-semibold text-[#FFFFFF] truncate" title={selectedForgeItemA.name}>
                                {selectedForgeItemA.name}
                              </h4>
                              <div className="text-[11px] text-[#F5A623] tabular-nums">
                                {'★'.repeat(Math.max(1, Math.min(5, Number(selectedForgeItemA.stars || 1))))}
                              </div>
                              <p className="text-[11px] text-[#CBD5E1] truncate">
                                {selectedForgeItemA._locationLabel}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.08]">
                            <span className="text-[11px] text-[#CBD5E1]">
                              Sau chuyển: <strong className="tabular-nums text-[#FFFFFF]">+0</strong>
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setForgeFilterCategory('all');
                                setForgeFilterLocation('all');
                                setForgeSearchQuery('');
                                setShowForgeSelectModal('A');
                              }}
                              className="btn-ps-secondary-dark rounded-full min-h-[28px] px-2.5 py-1 text-[11px] cursor-pointer"
                            >
                              Đổi món
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* MŨI TÊN TRUYỀN NĂNG LƯỢNG */}
                    <div className="sm:col-span-1 flex sm:flex-col items-center justify-center gap-1.5 py-1">
                      <div className="w-8 h-8 rounded-md bg-[#171A21] border border-white/[0.12] flex items-center justify-center text-[#F5A623] overflow-hidden">
                        <ArrowRight
                          size={16}
                          aria-hidden="true"
                          className={`rotate-90 sm:rotate-0 ${isHammerStriking ? 'animate-transfer-beam' : ''}`}
                        />
                      </div>
                      <span className="text-[11px] tabular-nums font-semibold text-[#F5A623] leading-none">
                        {selectedForgeItemA ? `+${plusA}` : '100%'}
                      </span>
                    </div>

                    {/* ĐE ĐÍCH (B) */}
                    <div className="sm:col-span-5 flex flex-col">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-xs font-semibold text-[#FFFFFF]">Đe Đích (B)</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-[#38BDF8]/10 text-[#38BDF8] font-medium border border-[#38BDF8]/25">
                          Nhận cấp
                        </span>
                      </div>

                      {!selectedForgeItemB ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (!isLinked) {
                              showToast("Vui lòng liên kết tài khoản game qua mã OTP trước khi sử dụng Lò Rèn!", "info");
                              setShowForgeModal(false);
                              handleGenerateLinkOtp('all');
                              return;
                            }
                            if (!selectedForgeItemA) {
                              showToast("Mẹo: Hãy chọn Món Đồ Nguồn A trước để lọc danh sách món B chính xác!", "info");
                            }
                            setForgeFilterCategory('all');
                            setForgeFilterLocation('all');
                            setForgeSearchQuery('');
                            setShowForgeSelectModal('B');
                          }}
                          className="w-full h-36 sm:h-40 rounded-lg border border-dashed border-white/[0.16] bg-[#171A21] hover:bg-[#1F242E] hover:border-[#38BDF8]/50 flex flex-col items-center justify-center gap-1.5 text-[#FFFFFF] transition-[border-color,background-color] duration-150 cursor-pointer relative overflow-hidden"
                        >
                          <div
                            className="absolute inset-0 opacity-10 pointer-events-none bg-center bg-cover"
                            style={{ backgroundImage: `url('${toShopCdnUrl('/dragon_anvil.jpg')}')` }}
                          />
                          <span className="w-9 h-9 rounded-md bg-[#1F242E] border border-white/[0.12] flex items-center justify-center text-[#38BDF8] text-lg font-semibold relative z-10">
                            +
                          </span>
                          <span className="text-xs sm:text-sm font-semibold text-[#FFFFFF] relative z-10">
                            Đặt Đồ Đích B
                          </span>
                          <span className="text-[11px] tabular-nums text-[#CBD5E1] relative z-10">
                            {selectedForgeItemA ? `Cường hóa < +${plusA}` : 'Nhận cấp'}
                          </span>
                        </button>
                      ) : (
                        <div className="w-full h-36 sm:h-40 rounded-lg border border-white/[0.12] border-l-2 border-l-[#38BDF8] bg-[#171A21] p-3 flex flex-col justify-between relative">
                          <button
                            type="button"
                            onClick={() => setSelectedForgeItemB(null)}
                            className="w-7 h-7 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.14] text-white flex items-center justify-center transition-colors duration-150 absolute top-2 right-2 text-xs z-10 cursor-pointer"
                            aria-label="Gỡ món B"
                          >
                            <X size={13} aria-hidden="true" />
                          </button>

                          <div className="flex items-center gap-2.5">
                            <div
                              className="relative w-12 h-12 rounded-md overflow-hidden shrink-0 border bg-[#12151C]"
                              style={{ borderColor: getBossTierStyle(selectedForgeItemB.tier).color }}
                            >
                              <img
                                src={getBossItemAsset(selectedForgeItemB, getCategoryOfItem(selectedForgeItemB))}
                                alt={selectedForgeItemB.name}
                                className="w-full h-full object-contain p-0.5"
                              />
                              <span className="absolute top-0 right-0 bg-[#1F242E] text-[#38BDF8] tabular-nums font-semibold text-[10px] px-1 rounded-bl border-l border-b border-white/[0.12]">
                                +{plusB}
                              </span>
                            </div>

                            <div className="min-w-0 flex-1 pr-7">
                              <h4 className="text-xs sm:text-sm font-semibold text-[#FFFFFF] truncate" title={selectedForgeItemB.name}>
                                {selectedForgeItemB.name}
                              </h4>
                              <div className="text-[11px] text-[#38BDF8] tabular-nums">
                                {'★'.repeat(Math.max(1, Math.min(5, Number(selectedForgeItemB.stars || 1))))}
                              </div>
                              <p className="text-[11px] text-[#CBD5E1] truncate">
                                {selectedForgeItemB._locationLabel}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.08]">
                            <span className="text-[11px] text-[#CBD5E1]">
                              Nhận cấp: <strong className="tabular-nums text-[#10B981]">+{plusA || '?'}</strong>
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setForgeFilterCategory('all');
                                setForgeFilterLocation('all');
                                setForgeSearchQuery('');
                                setShowForgeSelectModal('B');
                              }}
                              className="btn-ps-secondary-dark rounded-full min-h-[28px] px-2.5 py-1 text-[11px] cursor-pointer"
                            >
                              Đổi món
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* FOOTER ĐIỀU KHIỂN: CHI PHÍ & NÚT GÕ BÚA */}
                <div className="bg-[#12151C] rounded-lg p-4 border border-white/[0.08] space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="text-[#CBD5E1]">Phí chuyển cấp:</span>
                      <span className="px-2 py-0.5 rounded-md bg-[#171A21] border border-white/[0.08] text-[#F5A623] tabular-nums font-semibold">
                        100 Xu
                      </span>
                    </div>
                    <div className="text-xs text-[#CBD5E1]">
                      Số dư ví:{' '}
                      <strong className={`tabular-nums font-semibold ${!isLinked ? 'text-[#F5A623]' : hasEnoughCoins ? 'text-[#10B981]' : 'text-[#F43F5E]'}`}>
                        {!isLinked ? 'Chưa liên kết' : `${currentCoins.toLocaleString()} Xu`}
                      </strong>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={!isLinked ? () => { setShowForgeModal(false); handleGenerateLinkOtp('all'); } : handleExecuteForgeTransfer}
                    disabled={isLinked && (!selectedForgeItemA || !selectedForgeItemB || isPerformingForgeAction || !hasEnoughCoins)}
                    className={`${isLinked ? 'btn-ps-gold !bg-[#F5A623] hover:!bg-[#EE8E00] !text-[#0D1117] rounded-full' : 'btn-ps-primary !bg-[#0A58CA] hover:!bg-[#0847A6] rounded-full'} w-full text-xs sm:text-sm cursor-pointer`}
                  >
                    {!isLinked ? (
                      <>
                        <Link size={15} aria-hidden="true" />
                        <span>Liên Kết Tài Khoản Để Dùng Lò Rèn (OTP)</span>
                      </>
                    ) : isPerformingForgeAction ? (
                      <>
                        <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                        <span>Đang Gõ Búa Chuyển Cấp…</span>
                      </>
                    ) : (
                      <>
                        <Flame size={15} aria-hidden="true" />
                        <span>Gõ Búa Chuyển Cấp (100 Xu)</span>
                      </>
                    )}
                  </button>

                  <p className="text-[11px] text-[#94A3B8] text-center leading-relaxed">
                    Món B nhận toàn bộ cấp cường hóa của Món A. Món A sau khi chuyển trở về +0 và được bảo toàn nguyên vẹn.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Cấu hình Bậc Rank PvP và Giao diện
  const PVP_RANKS_CONFIG = [
    { tier_name: "Đồng", color: "#cd7f32", icon: "🥉", sub_tiers: ["V", "IV", "III", "II", "I"] },
    { tier_name: "Bạc", color: "#cbd5e1", icon: "🥈", sub_tiers: ["V", "IV", "III", "II", "I"] },
    { tier_name: "Vàng", color: "#ffd700", icon: "🥇", sub_tiers: ["V", "IV", "III", "II", "I"] },
    { tier_name: "Kim Cương", color: "#38bdf8", icon: "💎", sub_tiers: ["V", "IV", "III", "II", "I"] },
    { tier_name: "Cao Thủ", color: "#a855f7", icon: "🔮", sub_tiers: ["V", "IV", "III", "II", "I"] },
    { tier_name: "Đại Cao Thủ", color: "#f43f5e", icon: "🔥", sub_tiers: ["V", "IV", "III", "II", "I"] }
  ];

  const calculatePvpRank = (points) => {
    const pts = Math.max(0, Number(points !== undefined && points !== null ? points : 500));
    let curBase = 500;
    const ranks = [];
    for (const t of PVP_RANKS_CONFIG) {
      for (const sub of t.sub_tiers) {
        ranks.push({
          tier_name: t.tier_name,
          sub_tier: sub,
          full_name: `${t.tier_name} ${sub}`,
          base: curBase,
          color: t.color,
          icon: t.icon
        });
        curBase += 1000;
      }
    }
    const vodichRank = {
      tier_name: "Vô Địch",
      sub_tier: "",
      full_name: "Vô Địch",
      base: curBase,
      color: "#ff0055",
      icon: "👑"
    };

    if (pts >= vodichRank.base) {
      return {
        tier_name: vodichRank.tier_name,
        tier: vodichRank.tier_name,
        name: vodichRank.full_name,
        sub_tier: "",
        full_name: vodichRank.full_name,
        badge_color: vodichRank.color,
        icon: vodichRank.icon,
        points: pts,
        next_rank_points: null,
        points_in_tier: pts - vodichRank.base,
        tier_span: 1000,
        pct: 100
      };
    }

    if (pts < ranks[0].base) {
      const first = ranks[0];
      const span = first.base;
      return {
        tier_name: first.tier_name,
        tier: first.tier_name,
        name: first.full_name,
        sub_tier: first.sub_tier,
        full_name: first.full_name,
        badge_color: first.color,
        icon: first.icon,
        points: pts,
        next_rank_points: ranks[1].base,
        points_in_tier: pts,
        tier_span: span,
        pct: Math.min(100, Math.max(0, (pts / span) * 100))
      };
    }

    let currentRank = ranks[0];
    let nextThreshold = ranks[1].base;
    for (let i = 0; i < ranks.length; i++) {
      if (pts >= ranks[i].base) {
        currentRank = ranks[i];
        nextThreshold = (i + 1 < ranks.length) ? ranks[i + 1].base : vodichRank.base;
      } else {
        break;
      }
    }

    const rankBase = currentRank.base;
    const ptsInRank = pts - rankBase;
    const tierSpan = Math.max(1, nextThreshold - rankBase);
    const pct = Math.min(100, Math.max(0, (ptsInRank / tierSpan) * 100));

    return {
      tier_name: currentRank.tier_name,
      tier: currentRank.tier_name,
      name: currentRank.full_name,
      sub_tier: currentRank.sub_tier,
      full_name: currentRank.full_name,
      badge_color: currentRank.color,
      icon: currentRank.icon,
      points: pts,
      next_rank_points: nextThreshold,
      points_in_tier: ptsInRank,
      tier_span: tierSpan,
      pct: pct
    };
  };

  const getPvpRankTheme = (pvpInfo) => {
    const tier = (pvpInfo && (pvpInfo.tier_name || pvpInfo.tier)) || "Đồng";
    const rankImgMap = {
      "Đồng": "rank_dong.png",
      "Bạc": "rank_bac.png",
      "Vàng": "rank_vang.png",
      "Kim Cương": "rank_kimcuong.png",
      "Cao Thủ": "rank_caothu.png",
      "Đại Cao Thủ": "rank_daicaothu.png",
      "Vô Địch": "rank_vodich.png"
    };

    const themes = {
      "Đồng": {
        card_bg: "radial-gradient(circle at 25% 50%, rgba(205, 127, 50, 0.28) 0%, rgba(18, 12, 10, 0.95) 70%)",
        border: "1.8px solid #cd7f32",
        box_shadow: "0 0 18px rgba(205, 127, 50, 0.5), inset 0 0 14px rgba(205, 127, 50, 0.25)",
        emblem_filter: "drop-shadow(0 0 10px rgba(205, 127, 50, 0.9)) drop-shadow(0 0 16px rgba(0, 0, 0, 0.95))",
        title_style: "color: #ffffff; text-shadow: 0 2px 4px #000, 0 0 10px #f59e0b, 0 0 20px #b45309;",
        rank_title: (pvpInfo && pvpInfo.full_name) || "ĐỒNG",
        tag_label: "⚔️ RANK PVP",
        tag_style: "background: rgba(0, 0, 0, 0.65); border: 1.2px solid #cd7f32; color: #fbbf24;",
        bar_gradient: "linear-gradient(90deg, #b45309, #f59e0b)",
        bar_glow: "0 0 8px rgba(245, 158, 11, 0.8)"
      },
      "Bạc": {
        card_bg: "radial-gradient(circle at 25% 50%, rgba(203, 213, 225, 0.28) 0%, rgba(15, 20, 32, 0.95) 70%)",
        border: "1.8px solid #cbd5e1",
        box_shadow: "0 0 22px rgba(203, 213, 225, 0.5), inset 0 0 14px rgba(255, 255, 255, 0.2)",
        emblem_filter: "drop-shadow(0 0 10px #ffffff) drop-shadow(0 0 20px rgba(56, 189, 248, 0.6))",
        title_style: "color: #ffffff; text-shadow: 0 2px 4px #000, 0 0 10px #cbd5e1, 0 0 20px #38bdf8;",
        rank_title: (pvpInfo && pvpInfo.full_name) || "BẠC",
        tag_label: "⚔️ RANK PVP",
        tag_style: "background: rgba(0, 0, 0, 0.65); border: 1.2px solid #cbd5e1; color: #f8fafc;",
        bar_gradient: "linear-gradient(90deg, #64748b, #cbd5e1)",
        bar_glow: "0 0 8px rgba(226, 232, 240, 0.8)"
      },
      "Vàng": {
        card_bg: "radial-gradient(circle at 25% 50%, rgba(255, 215, 0, 0.3) 0%, rgba(25, 18, 5, 0.95) 70%)",
        border: "1.8px solid #ffd700",
        box_shadow: "0 0 26px rgba(255, 215, 0, 0.6), inset 0 0 16px rgba(255, 215, 0, 0.3)",
        emblem_filter: "drop-shadow(0 0 12px #ffd700) drop-shadow(0 0 24px rgba(245, 158, 11, 0.7))",
        title_style: "color: #ffffff; text-shadow: 0 2px 4px #000, 0 0 10px #ffd700, 0 0 22px #d97706;",
        rank_title: (pvpInfo && pvpInfo.full_name) || "HOÀNG KIM",
        tag_label: "⚔️ RANK PVP",
        tag_style: "background: rgba(0, 0, 0, 0.65); border: 1.2px solid #ffd700; color: #ffd700;",
        bar_gradient: "linear-gradient(90deg, #d97706, #ffd700)",
        bar_glow: "0 0 8px rgba(255, 215, 0, 0.9)"
      },
      "Kim Cương": {
        card_bg: "radial-gradient(circle at 25% 50%, rgba(0, 229, 255, 0.3) 0%, rgba(8, 20, 42, 0.95) 70%)",
        border: "2px solid #00f0ff",
        box_shadow: "0 0 28px rgba(0, 240, 255, 0.75), inset 0 0 16px rgba(0, 229, 255, 0.35)",
        emblem_filter: "drop-shadow(0 0 14px #00f0ff) drop-shadow(0 0 26px rgba(56, 189, 248, 0.9))",
        title_style: "color: #ffffff; text-shadow: 0 2px 4px #000, 0 0 10px #00f0ff, 0 0 22px #0284c7;",
        rank_title: (pvpInfo && pvpInfo.full_name) || "KIM CƯƠNG",
        tag_label: "⚔️ RANK PVP",
        tag_style: "background: rgba(0, 0, 0, 0.65); border: 1.2px solid #00e5ff; color: #38bdf8;",
        bar_gradient: "linear-gradient(90deg, #0284c7, #00f0ff)",
        bar_glow: "0 0 8px rgba(0, 240, 255, 0.9)"
      },
      "Cao Thủ": {
        card_bg: "radial-gradient(circle at 25% 50%, rgba(168, 85, 247, 0.32) 0%, rgba(25, 8, 45, 0.95) 70%)",
        border: "2px solid #c084fc",
        box_shadow: "0 0 30px rgba(168, 85, 247, 0.8), inset 0 0 18px rgba(192, 132, 252, 0.4)",
        emblem_filter: "drop-shadow(0 0 14px #c084fc) drop-shadow(0 0 30px rgba(168, 85, 247, 0.95))",
        title_style: "color: #ffffff; text-shadow: 0 2px 4px #000, 0 0 12px #c084fc, 0 0 24px #9333ea;",
        rank_title: (pvpInfo && pvpInfo.full_name) || "CAO THỦ",
        tag_label: "⚔️ RANK PVP",
        tag_style: "background: rgba(0, 0, 0, 0.65); border: 1.2px solid #c084fc; color: #e879f9;",
        bar_gradient: "linear-gradient(90deg, #9333ea, #e879f9)",
        bar_glow: "0 0 8px rgba(232, 121, 249, 0.9)"
      },
      "Đại Cao Thủ": {
        card_bg: "radial-gradient(circle at 25% 50%, rgba(244, 63, 94, 0.35) 0%, rgba(35, 8, 16, 0.95) 70%)",
        border: "2px solid #ff0055",
        box_shadow: "0 0 34px rgba(255, 0, 85, 0.85), inset 0 0 20px rgba(244, 63, 94, 0.45)",
        emblem_filter: "drop-shadow(0 0 14px #ff0055) drop-shadow(0 0 32px rgba(239, 68, 68, 0.95))",
        title_style: "color: #ffffff; text-shadow: 0 2px 4px #000, 0 0 12px #ff0055, 0 0 24px #dc2626;",
        rank_title: (pvpInfo && pvpInfo.full_name) || "ĐẠI CAO THỦ",
        tag_label: "⚔️ RANK PVP",
        tag_style: "background: rgba(0, 0, 0, 0.65); border: 1.2px solid #ff0055; color: #ff6b8b;",
        bar_gradient: "linear-gradient(90deg, #dc2626, #ff0055)",
        bar_glow: "0 0 8px rgba(255, 0, 85, 0.9)"
      },
      "Vô Địch": {
        card_bg: "radial-gradient(circle at 25% 50%, rgba(255, 0, 85, 0.38) 0%, rgba(28, 8, 35, 0.96) 70%)",
        border: "2.2px solid #ffd700",
        box_shadow: "0 0 38px rgba(255, 0, 85, 0.9), 0 0 22px rgba(255, 215, 0, 0.8), inset 0 0 22px rgba(255, 215, 0, 0.4)",
        emblem_filter: "drop-shadow(0 0 16px #ffd700) drop-shadow(0 0 32px #ff0055)",
        title_style: "color: #ffffff; text-shadow: 0 2px 4px #000, 0 0 12px #ffd700, 0 0 24px #ff0055;",
        rank_title: "VÔ ĐỊCH",
        tag_label: "👑 ĐỈNH PHONG",
        tag_style: "background: rgba(0, 0, 0, 0.7); border: 1.2px solid #ffd700; color: #ffd700; font-weight: 900;",
        bar_gradient: "linear-gradient(90deg, #ff0055, #ffd700, #00f0ff)",
        bar_glow: "0 0 10px rgba(255, 215, 0, 0.9)"
      }
    };

    const theme = (themes[tier] || themes["Đồng"]);
    return {
      ...theme,
      img_file: rankImgMap[tier] || "rank_dong.png",
      pct: (pvpInfo && pvpInfo.pct !== undefined) ? pvpInfo.pct : 100
    };
  };

  const renderPvpRankHeaderBadge = (playerObj) => {
    if (!playerObj) return null;
    const pvpPts = Number(playerObj.pvp_points !== undefined ? playerObj.pvp_points : 500);
    const pvpInfo = calculatePvpRank(pvpPts);
    const rankThm = getPvpRankTheme(pvpInfo);
    return (
      <div
        className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 shrink-0 bg-[#12151C] border border-white/[0.12] border-l-2"
        style={{ borderLeftColor: pvpInfo.badge_color }}
      >
        <img
          src={`/${rankThm.img_file}`}
          alt={pvpInfo.full_name}
          className="w-8 h-7 object-contain shrink-0"
        />
        <div className="flex flex-col justify-center gap-0.5 text-right min-w-[72px]">
          <div className="text-[11px] font-semibold tracking-[-0.01em] text-[#FFFFFF] whitespace-nowrap leading-tight">
            {rankThm.rank_title || pvpInfo.full_name}
          </div>
          <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
            <span className="text-[11px] tabular-nums font-medium text-[#CBD5E1]">
              {pvpPts.toLocaleString()}đ
            </span>
            {pvpInfo.next_rank_points ? (
              <div
                className="w-8 h-1 bg-[#1F242E] rounded-full overflow-hidden border border-white/[0.08]"
                title={`Tiến trình Rank: ${pvpInfo.pct.toFixed(0)}%`}
              >
                <div
                  className="h-full rounded-full transition-[width] duration-300"
                  style={{
                    width: `${Math.min(100, Math.max(0, pvpInfo.pct))}%`,
                    background: pvpInfo.badge_color
                  }}
                />
              </div>
            ) : null}
          </div>
        </div>
      </div>
    );
  };

  // Helpers cho Modal Profile & Trang bị Mộng Thiên Huyễn
  const getRingSkillProcStr = (item) => {
    if (!item) return '0.1%';
    const lvl = Number(item.skill_level || 0);
    const rateMap = { 1: '0.2%', 2: '0.4%', 3: '0.8%', 4: '1.6%', 5: '3.2%', 6: '6.4%', 7: '12.8%', 8: '25.6%', 9: '50%' };
    if (lvl > 0 && rateMap[lvl]) return rateMap[lvl];
    if (item.skill_proc_rate) {
      const p = Number(item.skill_proc_rate) * 100;
      return p >= 1 ? `${p.toFixed(1).replace(/\.0$/, '')}%` : `${p.toFixed(1)}%`;
    }
    return '0.1%';
  };

  const isEnhancementStone = (itemOrTier, optionalItem) => {
    const it = (typeof itemOrTier === 'object' && itemOrTier !== null)
      ? itemOrTier
      : (typeof optionalItem === 'object' && optionalItem !== null ? optionalItem : null);
    const str = (typeof itemOrTier === 'string' ? itemOrTier : '').toLowerCase();
    const itName = it ? String(it.name || it.id || '').toLowerCase() : '';
    const itCat = it ? String(it.category || '').toLowerCase() : '';

    const textToMatch = `${str} ${itName} ${itCat}`;
    return (
      textToMatch.includes('đá tinh hoa') ||
      textToMatch.includes('da tinh hoa') ||
      textToMatch.includes('tinh thể cường hóa') ||
      textToMatch.includes('tinh the cuong hoa') ||
      textToMatch.includes('đá cường hóa') ||
      textToMatch.includes('da cuong hoa') ||
      textToMatch.includes('item_essence_stone') ||
      textToMatch.includes('item_ring_crystal') ||
      textToMatch.includes('tinh hoa') ||
      textToMatch.includes('tinh thể') ||
      textToMatch.includes('tinh the') ||
      itCat === 'material' ||
      itCat === 'crystal'
    );
  };

  const getBossTierStyle = (tierStr, item) => {
    if (isEnhancementStone(tierStr, item)) {
      return { color: '#EC4899', border: 'rgba(236, 72, 153, 0.45)', bg: 'rgba(236, 72, 153, 0.12)', label: 'THƯỢNG CỔ' };
    }
    const t = (typeof tierStr === 'string' ? tierStr : (item && item.tier) || '').toLowerCase();
    if (t.includes('thượng cổ')) return { color: '#EC4899', border: 'rgba(236, 72, 153, 0.45)', bg: 'rgba(236, 72, 153, 0.12)', label: 'THƯỢNG CỔ' };
    if (t.includes('cổ đại')) return { color: '#10B981', border: 'rgba(34, 197, 94, 0.45)', bg: 'rgba(34, 197, 94, 0.12)', label: 'CỔ ĐẠI' };
    if (t.includes('tối thượng')) return { color: '#F43F5E', border: 'rgba(244, 63, 94, 0.45)', bg: 'rgba(244, 63, 94, 0.12)', label: 'TỐI THƯỢNG' };
    if (t.includes('thần thoại')) return { color: '#F5A623', border: 'rgba(245, 158, 11, 0.45)', bg: 'rgba(245, 158, 11, 0.12)', label: 'THẦN THOẠI' };
    if (t.includes('huyền thoại') || t.includes('legendary') || t.includes('thần tốc')) return { color: '#FBBF24', border: 'rgba(251, 191, 36, 0.5)', bg: 'rgba(251, 191, 36, 0.12)', label: 'HUYỀN THOẠI' };
    if (t.includes('sử thi') || t.includes('epic')) return { color: '#A855F7', border: 'rgba(168, 85, 247, 0.45)', bg: 'rgba(168, 85, 247, 0.12)', label: 'SỬ THI' };
    if (t.includes('hiếm') || t.includes('rare')) return { color: '#38BDF8', border: 'rgba(56, 189, 248, 0.45)', bg: 'rgba(56, 189, 248, 0.12)', label: 'HIẾM' };
    return { color: '#CBD5E1', border: 'rgba(255, 255, 255, 0.14)', bg: 'rgba(255, 255, 255, 0.06)', label: 'THƯỜNG' };
  };

  const getItemTierWeight = (item) => {
    if (!item) return 0;
    if (isEnhancementStone(null, item)) return 900; // Tất cả đá dùng để cường hóa đều là Tier Thượng Cổ (trọng số cao nhất 900)!

    const rawTier = String(item.tier || '').toLowerCase();
    if (rawTier.includes('thượng cổ')) return 900;
    if (rawTier.includes('cổ đại')) return 800;
    if (rawTier.includes('tối thượng')) return 700;
    if (rawTier.includes('thần thoại')) return 600;
    if (rawTier.includes('huyền thoại')) return 550;
    if (rawTier.includes('cực phẩm')) return 500;
    if (rawTier.includes('sử thi') || rawTier.includes('epic')) return 400;
    if (rawTier.includes('hiếm') || rawTier.includes('rare')) return 300;
    if (rawTier.includes('thường') || rawTier.includes('common')) return 100;

    const numTier = Number(item.tier);
    if (!isNaN(numTier) && numTier > 0) {
      return numTier * 100;
    }

    const name = String(item.name || '').toLowerCase();
    if (name.includes('thượng cổ') || name.includes('bát hoang') || name.includes('nữ oa') || name.includes('bá vương') || name.includes('tinh hoa') || name.includes('tinh thể') || name.includes('đá')) return 900;
    if (name.includes('cổ đại') || name.includes('chaos') || name.includes('long vương')) return 800;
    if (name.includes('tối thượng') || name.includes('vô cực') || name.includes('phượng hoàng') || name.includes('hắc ma vương') || name.includes('hắc ám ma vương')) return 700;
    if (name.includes('thần thoại') || name.includes('diệt tộc') || name.includes('kim cương') || name.includes('rồng thần tí hon') || name.includes('hoàng kim')) return 600;
    if (name.includes('sử thi') || name.includes('hỏa thần') || name.includes('thánh quang') || name.includes('rồng con') || name.includes('tử tinh') || name.includes('huyết ma')) return 400;
    if (name.includes('hiếm') || name.includes('trảm ma') || name.includes('giáp rồng') || name.includes('cáo tuyết') || name.includes('lam ngọc')) return 300;
    if (name.includes('gỗ') || name.includes('sắt') || name.includes('mèo') || name.includes('bạc') || name.includes('hắc thiết')) return 100;

    return 0;
  };

  const ITEM_CANONICAL_ASSETS = {
    // Vũ khí (Weapons)
    "kiếm gỗ": "/game-assets/weapon_wooden_sword.png",
    "trảm ma kiếm": "/game-assets/weapon_tram_ma.png",
    "song đao hỏa thần": "/game-assets/weapon_song_dao.png",
    "song đao hoả thần": "/game-assets/weapon_song_dao.png",
    "thần đao diệt tộc": "/game-assets/weapon_than_dao.png",
    "huyền thoại ma vương": "/game-assets/weapon_ma_vuong.png",
    "ma vương": "/game-assets/weapon_ma_vuong.png",
    "thần kiếm cổ đại chaos": "/game-assets/weapon_chaos.png",
    "thần kiếm chaos": "/game-assets/weapon_chaos.png",
    "bá vương thần đao thượng cổ": "/game-assets/weapon_ba_vuong.png",
    "bá vương thần đao": "/game-assets/weapon_ba_vuong.png",

    // Áo giáp (Armors)
    "giáp sắt": "/game-assets/armor_giap_sat.png",
    "giáp rồng": "/game-assets/armor_giap_rong.png",
    "giáp thánh quang": "/game-assets/armor_thanh_quang.png",
    "giáp kim cương": "/game-assets/armor_kim_cuong.png",
    "giáp vô cực tối thượng": "/game-assets/armor_vo_cuc.png",
    "giáp vô cực": "/game-assets/armor_vo_cuc.png",
    "giáp cổ đại long vương": "/game-assets/armor_long_vuong.png",
    "giáp long vương": "/game-assets/armor_long_vuong.png",
    "thần giáp thượng cổ nữ oa": "/game-assets/armor_nu_oa.png",
    "thần giáp nữ oa": "/game-assets/armor_nu_oa.png",
    "giáp nữ oa": "/game-assets/armor_nu_oa.png",

    // Linh thú (Pets)
    "mèo béo": "/game-assets/pet_meo_beo.png",
    "cáo tuyết": "/game-assets/pet_cao_tuyet.png",
    "rồng con": "/game-assets/pet_rong_con.png",
    "rồng thần tí hon": "/game-assets/pet_rong_than.png",
    "phượng hoàng tối thượng": "/game-assets/pet_phuong_hoang.png",
    "phượng hoàng": "/game-assets/pet_phuong_hoang.png",
    "thần rồng cổ đại chaos": "/game-assets/pet_rong_chaos.png",
    "thần rồng chaos": "/game-assets/pet_rong_chaos.png",
    "bát hoang thần rồng thượng cổ": "/game-assets/pet_rong_thuong_co.png",
    "bát hoang thần rồng": "/game-assets/pet_rong_thuong_co.png",
    "rồng thượng cổ": "/game-assets/pet_rong_thuong_co.png",

    // Dây chuyền (Necklaces)
    "quần thiết giáp": "/game-assets/pants_thuong.png",
    "quần lam ngọc": "/game-assets/pants_hiem.png",
    "quần thánh quang": "/game-assets/pants_epic.png",
    "quần kim cương": "/game-assets/pants_thanthoai.png",
    "quần vô cực tối thượng": "/game-assets/pants_toithuong.png",
    "quần cổ đại long vương": "/game-assets/pants_codai.png",
    "thần quần thượng cổ nữ oa": "/game-assets/pants_thuongco.png",
    "dây chuyền bạc": "/game-assets/necklace_thuong.png",
    "dây chuyền lam ngọc": "/game-assets/necklace_hiem.png",
    "dây chuyền tử tinh": "/game-assets/necklace_epic.png",
    "dây chuyền hoàng kim": "/game-assets/necklace_thanthoai.png",
    "dây chuyền hắc ma vương": "/game-assets/necklace_toithuong.png",
    "dây chuyền cổ đại chaos": "/game-assets/necklace_codai.png",
    "dây chuyền chaos": "/game-assets/necklace_codai.png",
    "thần dây chuyền thượng cổ vô cực": "/game-assets/necklace_thuongco.png",
    "thần dây chuyền vô cực": "/game-assets/necklace_thuongco.png",

    // Nhẫn (Rings)
    "nhẫn hắc thiết": "/game-assets/ring_thuong.png",
    "nhẫn lam ngọc tinh": "/game-assets/ring_hiem.png",
    "nhẫn huyết ma thạch": "/game-assets/ring_epic.png",
    "nhẫn hoàng kim diệt thế": "/game-assets/ring_thanthoai.png",
    "nhẫn hắc ám ma vương": "/game-assets/ring_toithuong.png",
    "nhẫn thần long chaos": "/game-assets/ring_codai.png",
    "nhẫn chaos": "/game-assets/ring_codai.png",
    "bát hoang thần giới vô cực": "/game-assets/ring_thuongco.png",
    "nhẫn bát hoang thần giới vô cực": "/game-assets/ring_thuongco.png",
    "nhẫn bát hoang": "/game-assets/ring_thuongco.png",

    // Nguyên liệu (Materials)
    "tinh thể cường hóa": "/game-assets/ring_crystal.png",
    "tinh thể cường hoá": "/game-assets/ring_crystal.png",
    "tinh thể": "/game-assets/ring_crystal.png",
    "đá tinh hoa": "/game-assets/da_tinh_hoa.png",
    "bùa reset boss": "/game-assets/item_reset_boss.png",
    "bình huyết dược": "/game-assets/item_health_potion.png",
    "bình máu": "/game-assets/item_health_potion.png",
    "item_health_potion": "/game-assets/item_health_potion.png",
    "bùa phục sinh": "/game-assets/item_revive_amulet.png",
    "bùa hồi sinh": "/game-assets/item_revive_amulet.png",
    "item_revive_amulet": "/game-assets/item_revive_amulet.png",

    // Bảo Vật Đôi Giày (Shoes)
    "giày thần tốc": "/game-assets/shoes_huyen_thoai.png",
    "giày huyền thoại": "/game-assets/shoes_huyen_thoai.png",
    "giày huyền thoại thần tốc": "/game-assets/shoes_huyen_thoai.png",
    "giày thần tốc (huyền thoại)": "/game-assets/shoes_huyen_thoai.png",
    "giày da": "/game-assets/shoes_thuong.png",
    "giày thường": "/game-assets/shoes_thuong.png"
  };

  const getBossItemAsset = (itemOrName, maybeCategory) => {
    let name = '';
    let category = '';
    let directImg = '';

    if (itemOrName && typeof itemOrName === 'object') {
      name = itemOrName.name || '';
      category = itemOrName.category || maybeCategory || '';
      directImg = itemOrName.image || '';
    } else {
      name = String(itemOrName || '');
      category = String(maybeCategory || '');
    }

    // 0. NGUYÊN TẮC DNA TỰ THÂN: Nếu item đã có trường image hợp lệ trong database -> DÙNG NGAY 100%!
    if (directImg && typeof directImg === 'string') {
      const cleanImg = directImg.split('/').pop().split('?')[0];
      if (cleanImg && !cleanImg.includes('none') && (cleanImg.endsWith('.png') || cleanImg.endsWith('.jpg'))) {
        return `/game-assets/${cleanImg}`;
      }
    }

    const rawName = (name || '').trim();
    // Bỏ qua cấp cường hóa như +1, +2, +15, sao và ngoặc đơn
    const n = rawName.replace(/[⭐★]/g, '').replace(/\s*\([^)]*\).*$/, '').replace(/\s*\[[^\]]*\].*$/, '').replace(/\s*\+\d+$/, '').trim().toLowerCase();
    
    // 1. Tra cứu trực tiếp từ Master Items Registry (Đồng bộ từ configs/game_items.json)
    if (masterItemsConfig && masterItemsConfig[n] && masterItemsConfig[n].image) {
      return `/game-assets/${masterItemsConfig[n].image}`;
    }

    // 2. Tra cứu từ điển tên chuẩn (Canonical SSOT)
    if (ITEM_CANONICAL_ASSETS[n]) {
      return ITEM_CANONICAL_ASSETS[n];
    }

    // 2. Tra cứu từ khóa đặc trưng (Keyword Pattern Matching)
    // Thần Dược Máu & Bùa Phục Sinh
    if (n.includes('huyết dược') || n.includes('bình máu') || n.includes('binh mau') || n.includes('health_potion') || n.includes('potion')) return '/game-assets/item_health_potion.png';
    if (n.includes('phục sinh') || n.includes('hồi sinh') || n.includes('revive_amulet') || n.includes('amulet') || n.includes('revive')) return '/game-assets/item_revive_amulet.png';

    // Nguyên liệu
    if (n.includes('tinh hoa') || n.includes('essence') || n.includes('da_tinh_hoa')) return '/game-assets/da_tinh_hoa.png';
    if (n.includes('tinh thể') || n.includes('tinh the') || n.includes('crystal') || n.includes('ring_crystal')) return '/game-assets/ring_crystal.png';
    if (n.includes('reset') || n.includes('bùa reset')) return '/game-assets/item_reset_boss.png';
    if (category === 'material') {
      if (n.includes('tinh hoa') || n.includes('essence')) return '/game-assets/da_tinh_hoa.png';
      return '/game-assets/ring_crystal.png';
    }

    // Linh thú (Pets) - Ưu tiên chim Phượng Hoàng, Cáo, Mèo trước Rồng
    if (category === 'pet' || n.includes('phượng') || n.includes('phuong') || n.includes('cáo') || n.includes('cao') || n.includes('mèo') || n.includes('meo') || n.includes('rồng') || n.includes('rong') || n.includes('linh thú')) {
      if (n.includes('phượng') || n.includes('phuong')) return '/game-assets/pet_phuong_hoang.png';
      if (n.includes('cáo') || n.includes('cao')) return '/game-assets/pet_cao_tuyet.png';
      if (n.includes('mèo') || n.includes('meo')) return '/game-assets/pet_meo_beo.png';
      if (n.includes('bát hoang') || n.includes('bat hoang') || n.includes('thuong co') || n.includes('thượng cổ')) return '/game-assets/pet_rong_thuong_co.png';
      if (n.includes('chaos') || n.includes('cổ đại') || n.includes('co dai')) return '/game-assets/pet_rong_chaos.png';
      if (n.includes('tí hon') || n.includes('ti hon') || n.includes('thần') || n.includes('than')) return '/game-assets/pet_rong_than.png';
      if (n.includes('con')) return '/game-assets/pet_rong_con.png';
      return '/game-assets/pet_rong_chaos.png';
    }

    // Quần Chiến (Pants)
    if (category === 'pants' || n.includes('quần') || n.includes('quan') || n.includes('giáp chân') || n.includes('pants')) {
      if (n.includes('nữ oa') || n.includes('thượng cổ') || n.includes('vô cực')) return '/game-assets/pants_thuongco.png';
      if (n.includes('long vương') || n.includes('chaos') || n.includes('cổ đại')) return '/game-assets/pants_codai.png';
      if (n.includes('hắc ma') || n.includes('tối thượng')) return '/game-assets/pants_toithuong.png';
      if (n.includes('kim cương') || n.includes('hoàng kim') || n.includes('thần thoại')) return '/game-assets/pants_thanthoai.png';
      if (n.includes('thánh quang') || n.includes('tử tinh') || n.includes('epic')) return '/game-assets/pants_epic.png';
      if (n.includes('lam ngọc') || n.includes('hiếm')) return '/game-assets/pants_hiem.png';
      return '/game-assets/pants_thuong.png';
    }

    // Áo giáp (Armors)
    if (category === 'armor' || n.includes('giáp') || n.includes('giap') || n.includes('armor')) {
      if (n.includes('nữ oa') || n.includes('nu oa')) return '/game-assets/armor_nu_oa.png';
      if (n.includes('vô cực') || n.includes('vo cuc')) return '/game-assets/armor_vo_cuc.png';
      if (n.includes('long vương') || n.includes('long vuong')) return '/game-assets/armor_long_vuong.png';
      if (n.includes('kim cương') || n.includes('kim cuong')) return '/game-assets/armor_kim_cuong.png';
      if (n.includes('thánh quang') || n.includes('thanh quang')) return '/game-assets/armor_thanh_quang.png';
      if (n.includes('giáp rồng') || n.includes('giap rong')) return '/game-assets/armor_giap_rong.png';
      if (n.includes('giáp sắt') || n.includes('giap sat')) return '/game-assets/armor_giap_sat.png';
      if (n.includes('thượng cổ')) return '/game-assets/armor_nu_oa.png';
      if (n.includes('cổ đại')) return '/game-assets/armor_long_vuong.png';
      if (n.includes('tối thượng')) return '/game-assets/armor_vo_cuc.png';
      return '/game-assets/armor_long_vuong.png';
    }

    // Vũ khí (Weapons)
    if (category === 'weapon' || n.includes('kiếm') || n.includes('kiem') || n.includes('đao') || n.includes('dao') || n.includes('vũ khí')) {
      if (n.includes('bá vương') || n.includes('ba vuong')) return '/game-assets/weapon_ba_vuong.png';
      if (n.includes('chaos') || n.includes('cổ đại')) return '/game-assets/weapon_chaos.png';
      if (n.includes('ma vương') || n.includes('huyền thoại')) return '/game-assets/weapon_ma_vuong.png';
      if (n.includes('thần đao') || n.includes('diệt tộc')) return '/game-assets/weapon_than_dao.png';
      if (n.includes('song đao') || n.includes('hỏa thần') || n.includes('hoả thần')) return '/game-assets/weapon_song_dao.png';
      if (n.includes('trảm ma')) return '/game-assets/weapon_tram_ma.png';
      if (n.includes('kiếm gỗ') || n.includes('kiem go')) return '/game-assets/weapon_wooden_sword.png';
      if (n.includes('thượng cổ')) return '/game-assets/weapon_ba_vuong.png';
      return '/game-assets/weapon_tram_ma.png';
    }

    // Nhẫn (Rings)
    if (category === 'ring' || n.includes('nhẫn') || n.includes('nhan') || n.includes('ring')) {
      if (n.includes('bát hoang') || n.includes('thượng cổ')) return '/game-assets/ring_thuongco.png';
      if (n.includes('thần long') || n.includes('chaos') || n.includes('cổ đại')) return '/game-assets/ring_codai.png';
      if (n.includes('hắc ám') || n.includes('ma vương') || n.includes('tối thượng')) return '/game-assets/ring_toithuong.png';
      if (n.includes('hoàng kim') || n.includes('thần thoại')) return '/game-assets/ring_thanthoai.png';
      if (n.includes('huyết ma') || n.includes('epic')) return '/game-assets/ring_epic.png';
      if (n.includes('lam ngọc') || n.includes('hiếm')) return '/game-assets/ring_hiem.png';
      return '/game-assets/ring_thuong.png';
    }

    // Dây chuyền (Necklaces)
    if (category === 'necklace' || n.includes('dây chuyền') || n.includes('chuyền') || n.includes('necklace')) {
      if (n.includes('thần dây chuyền') || n.includes('thượng cổ')) return '/game-assets/necklace_thuongco.png';
      if (n.includes('chaos') || n.includes('cổ đại')) return '/game-assets/necklace_codai.png';
      if (n.includes('hắc ma') || n.includes('tối thượng')) return '/game-assets/necklace_toithuong.png';
      if (n.includes('hoàng kim') || n.includes('thần thoại')) return '/game-assets/necklace_thanthoai.png';
      if (n.includes('tử tinh') || n.includes('epic')) return '/game-assets/necklace_epic.png';
      if (n.includes('lam ngọc') || n.includes('hiếm')) return '/game-assets/necklace_hiem.png';
      return '/game-assets/necklace_thuong.png';
    }

    // Nón (Hats)
    if (category === 'hat' || n.includes('nón') || n.includes('non') || n.includes('mũ') || n.includes('mu') || n.includes('hat')) {
      return getHatImage(directImg) || '/game-assets/hat_huyen_thoai.png';
    }

    // Giày (Shoes)
    const tierStr = String(itemOrName?.tier || '').toLowerCase();
    if (category === 'shoes' || n.includes('giày') || n.includes('giay') || n.includes('shoes') || n.includes('boot')) {
      if (
        tierStr.includes('huyền thoại') ||
        tierStr.includes('legendary') ||
        n.includes('huyền thoại') ||
        n.includes('legendary') ||
        n.includes('thần tốc') ||
        n.includes('thất sắc') ||
        n.includes('cầu vồng') ||
        n.includes('bảo vật') ||
        n.includes('tối thượng') ||
        n.includes('thượng cổ')
      ) {
        return '/game-assets/shoes_huyen_thoai.png';
      }
      return '/game-assets/shoes_thuong.png';
    }

    return '/game-assets/ring_crystal.png';
  };

  const getCategoryOfItem = (item) => {
    if (!item) return 'weapon';
    if (item.category) return item.category;
    if (item.type) {
      const t = String(item.type).toLowerCase();
      if (['material', 'ring', 'necklace', 'pants', 'armor', 'weapon', 'pet', 'shoes', 'hat'].includes(t)) {
        return t;
      }
    }
    const n = (item.name || '').toLowerCase();
    if (n.includes('huyết dược') || n.includes('bình máu') || n.includes('potion')) return 'potion';
    if (n.includes('phục sinh') || n.includes('hồi sinh') || n.includes('amulet') || n.includes('revive')) return 'revive';
    if (n.includes('tinh hoa') || n.includes('tinh thể') || n.includes('essence') || n.includes('crystal') || n.includes('đá')) return 'material';
    if (n.includes('quần') || n.includes('pants') || n.includes('giáp chân') || n.includes('giap chan')) return 'pants';
    if (n.includes('nhẫn') || n.includes('ring')) return 'ring';
    if (n.includes('dây chuyền') || n.includes('necklace')) return 'necklace';
    if (n.includes('giáp') || n.includes('armor')) return 'armor';
    if (n.includes('giày') || n.includes('giay') || n.includes('shoes')) return 'shoes';
    if (n.includes('nón') || n.includes('non') || n.includes('mũ') || n.includes('mu') || n.includes('hat')) return 'hat';
    if (n.includes('rồng') || n.includes('phượng') || n.includes('pet') || n.includes('thú')) return 'pet';
    return 'weapon';
  };

  // --- RENDER THUMBNAIL TRANG BỊ ĐỒNG BỘ 100% VỚI DISCORD PROFILE RENDERER ---
  const renderUniversalItemThumb = (item, category, options = {}) => {
    if (!item) return null;
    const cat = category || getCategoryOfItem(item);
    const isShoes = (cat === 'shoes') || String(item.category || '').toLowerCase() === 'shoes' || String(item.name || '').toLowerCase().includes('giày');
    const isHat = (cat === 'hat') || String(item.category || '').toLowerCase() === 'hat' || String(item.name || '').toLowerCase().includes('nón') || String(item.name || '').toLowerCase().includes('mũ');
    const isRing = (cat === 'ring') || String(item.category || '').toLowerCase() === 'ring' || String(item.name || '').toLowerCase().includes('nhẫn');
    const isPet = (cat === 'pet') || String(item.category || '').toLowerCase() === 'pet';
    const isWeapon = (cat === 'weapon') || String(item.category || '').toLowerCase() === 'weapon';
    const isMaterial = cat === 'material' || (typeof isEnhancementStone === 'function' && isEnhancementStone(null, item));

    const tierStr = String(item.tier || '').toLowerCase();
    const isHT = (isShoes || isHat) && (tierStr.includes('huyền thoại') || tierStr.includes('legendary') || String(item.name || '').toLowerCase().includes('thần tốc') || String(item.name || '').toLowerCase().includes('nón'));
    const tierStyle = getBossTierStyle(item.tier, item);

    const sizeClass = options.sizeClass || 'w-14 h-14 sm:w-16 sm:h-16';
    const imgSizeClass = options.imgSizeClass || 'w-10 h-10 sm:w-12 sm:h-12';

    const starsCount = (!isShoes && !isHat && !isMaterial) ? Math.max(0, Number(item.stars != null ? item.stars : 1)) : 0;
    const showBac = (!isShoes && !isHat && !isMaterial);
    const tierStep = Number(item.tier_step || 0);

    let badgeLabel = '';
    let badgeColor = '#FFFFFF';

    if (isRing) {
      const rLvl = Number(item.skill_level || 0);
      if (rLvl > 0) {
        badgeLabel = `Lv.${rLvl}`;
        badgeColor = rLvl >= 9 ? '#EC4899' : '#A855F7';
      }
    } else if (isPet) {
      const pLvl = Number(item.level || 1);
      if (pLvl > 0) {
        badgeLabel = (pLvl >= 100) ? 'MAX' : `Lv.${pLvl}`;
        badgeColor = '#10B981';
      }
    } else {
      const plusVal = Number(item.plus || 0);
      if (plusVal > 0) {
        badgeLabel = `+${plusVal}`;
        badgeColor = plusVal >= 20 ? '#EC4899' : '#F5A623';
      }
    }

    let hatSkillBadgeLabel = '';
    if (isHat) {
      let hSkillLvl = Number(item.skill_level || 0);
      if (!hSkillLvl && (isHT || Number(item.skill_proc_rate || 0) > 0)) {
        hSkillLvl = 1;
      }
      if (hSkillLvl > 0) {
        hatSkillBadgeLabel = `Lv.${hSkillLvl}`;
      }
    }

    const imgUrl = getBossItemAsset(item, cat);
    const rotStyle = isWeapon ? { transform: 'rotate(15deg) scale(1.08)' } : {};
    const gradId = `goldGrad_web_${cat}_${Math.abs(String(item.name || '').split('').reduce((a, b) => (a << 5) - a + b.charCodeAt(0), 0)) % 10000}`;

    return (
      <div
        className={`${sizeClass} aspect-square rounded-lg flex items-center justify-center relative shrink-0 self-start select-none bg-[#12151C] border`}
        style={{
          borderColor: tierStyle.border,
          borderLeftWidth: '2px',
          borderLeftColor: tierStyle.color
        }}
      >
        {imgUrl ? (
          <img
            src={imgUrl}
            alt={item.name}
            className={`${imgSizeClass} object-contain`}
            style={rotStyle}
          />
        ) : (
          <span className="text-xl">{options.defaultIcon || '📦'}</span>
        )}

        {/* CỘT SAO DỌC */}
        {starsCount > 0 && (() => {
          const isLargeBox = sizeClass.includes('w-16') || sizeClass.includes('w-18') || sizeClass.includes('w-20') || sizeClass.includes('70px') || sizeClass.includes('72px');
          const isSmallBox = sizeClass.includes('w-10') || sizeClass.includes('w-12');
          const starSz = isLargeBox ? 8.2 : (isSmallBox ? 5.6 : 7);
          const starGap = isLargeBox ? 3.8 : (isSmallBox ? 2.2 : 3);
          const starTop = isLargeBox ? 3 : (isSmallBox ? 2 : 2.5);
          const starLeft = isLargeBox ? 3.5 : (isSmallBox ? 2 : 2.8);

          return (
            <div
              className="absolute z-10 pointer-events-none flex flex-col"
              style={{
                top: `${starTop}px`,
                left: `${starLeft}px`,
                gap: `${starGap}px`
              }}
            >
              {Array.from({ length: starsCount }).map((_, sI) => (
                <svg
                  key={sI}
                  width={starSz}
                  height={starSz}
                  viewBox="0 0 24 24"
                  className="shrink-0"
                >
                  <path
                    fill="#F5A623"
                    stroke="#0F1115"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                    d="M 12.00,1.50 L 15.20,7.80 L 22.20,8.80 L 17.10,13.75 L 18.30,20.70 L 12.00,17.40 L 5.70,20.70 L 6.90,13.75 L 1.80,8.80 L 8.80,7.80 Z"
                  />
                </svg>
              ))}
            </div>
          );
        })()}

        {/* CHỮ {tier_step} BẬC Ở ĐÁY KHUNG */}
        {showBac && (
          <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 z-15 whitespace-nowrap pointer-events-none">
            <svg width="48" height="16" viewBox="0 0 48 16" className="overflow-visible">
              <defs>
                <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="100%" stopColor="#F5A623" />
                </linearGradient>
              </defs>
              <text
                x="24"
                y="12"
                textAnchor="middle"
                fontFamily="'Be Vietnam Pro', system-ui, sans-serif"
                fontWeight="700"
                fontSize="10"
                fill={`url(#${gradId})`}
                stroke="#0F1115"
                strokeWidth="2.5"
                strokeLinejoin="round"
                paintOrder="stroke fill"
              >
                {tierStep} Bậc
              </text>
            </svg>
          </div>
        )}

        {/* MÁC GÓC TRÊN BÊN PHẢI (CƯỜNG HÓA HOẶC LEVEL NHẪN/PET) */}
        {badgeLabel && (
          <div
            className="absolute -top-1.5 -right-1.5 z-25 bg-[#171A21] text-[9.5px] tabular-nums font-semibold px-1.5 py-0.5 rounded-md leading-none border border-white/[0.16] whitespace-nowrap"
            style={{ color: badgeColor }}
          >
            {badgeLabel}
          </div>
        )}

        {/* MÁC KỸ NĂNG MIỄN NHIỄM GÓC DƯỚI BÊN PHẢI */}
        {hatSkillBadgeLabel && (
          <div className="absolute -bottom-1.5 -right-1.5 z-25 bg-[#171A21] text-[#A855F7] text-[9.5px] tabular-nums font-semibold px-1.5 py-0.5 rounded-md leading-none border border-white/[0.16] whitespace-nowrap pointer-events-none">
            {hatSkillBadgeLabel}
          </div>
        )}

        {/* VƯƠNG MIỆN CÁNH KIM RIÊNG CHO GIÀY & NÓN HUYỀN THOẠI */}
        {isHT && (
          <img
            src="/game-assets/frame_banana_wings_slim.png"
            className="absolute -top-1.5 -left-1 w-[calc(100%+8px)] h-[calc(100%+8px)] max-w-none pointer-events-none z-20"
            alt="Winged Frame"
          />
        )}
      </div>
    );
  };

  // --- BẢNG THÔNG SỐ CHUẨN CỦA VẬT PHẨM (ĐỒNG BỘ 100% VỚI CONFIGS/GAME_ITEMS.JSON) ---
  const getWeaponStats = (it) => {
    let baseDmg = (it?.base_dmg != null && Number(it.base_dmg) > 0) ? Number(it.base_dmg) : 0;
    if (baseDmg < 500) {
      const n = (it?.name || '').toLowerCase();
      const t = (it?.tier || '').toLowerCase();
      if (n.includes('bá vương') || t.includes('thượng cổ')) baseDmg = 150000;
      else if (n.includes('chaos') || t.includes('cổ đại')) baseDmg = 60000;
      else if (n.includes('ma vương') || t.includes('tối thượng')) baseDmg = 30000;
      else if (n.includes('thần đao') || t.includes('thần thoại')) baseDmg = 15000;
      else if (n.includes('song đao') || t.includes('epic')) baseDmg = 5000;
      else if (n.includes('trảm ma') || t.includes('hiếm')) baseDmg = 2000;
      else baseDmg = 500;
    }
    return { baseDmg };
  };

  const getArmorStats = (it) => {
    let baseHp = (it?.base_hp != null && Number(it.base_hp) > 0) ? Number(it.base_hp) : 0;
    let baseDef = (it?.base_def != null && Number(it.base_def) > 0) ? Number(it.base_def) : 0;
    if (!baseHp || !baseDef) {
      const n = (it?.name || '').toLowerCase();
      const t = (it?.tier || '').toLowerCase();
      if (n.includes('nữ oa') || t.includes('thượng cổ')) { baseHp = 450000; baseDef = 45000; }
      else if (n.includes('long vương') || t.includes('cổ đại')) { baseHp = 180000; baseDef = 18000; }
      else if (n.includes('vô cực') || t.includes('tối thượng')) { baseHp = 75000; baseDef = 7500; }
      else if (n.includes('kim cương') || t.includes('thần thoại')) { baseHp = 30000; baseDef = 3000; }
      else if (n.includes('thánh quang') || t.includes('epic')) { baseHp = 12000; baseDef = 1200; }
      else if (n.includes('giáp rồng') || t.includes('hiếm')) { baseHp = 4500; baseDef = 450; }
      else { baseHp = 1500; baseDef = 150; }
    }
    return { baseHp, baseDef };
  };

  const getPantsStats = (it) => {
    let baseHp = (it?.base_hp != null && Number(it.base_hp) > 0) ? Number(it.base_hp) : 0;
    let baseDef = (it?.base_def != null && Number(it.base_def) > 0) ? Number(it.base_def) : 0;
    let hpPercent = (it?.hp_percent != null && Number(it.hp_percent) > 0) ? Number(it.hp_percent) : 0;
    let defPercent = (it?.def_percent != null && Number(it.def_percent) > 0) ? Number(it.def_percent) : 0;

    const n = (it?.name || '').toLowerCase();
    const t = (it?.tier || '').toLowerCase();

    if (!baseHp || !baseDef) {
      if (n.includes('nữ oa') || t.includes('thượng cổ')) { baseHp = 240000; baseDef = 24000; }
      else if (n.includes('long vương') || t.includes('cổ đại')) { baseHp = 105000; baseDef = 10500; }
      else if (n.includes('vô cực') || t.includes('tối thượng')) { baseHp = 45000; baseDef = 4500; }
      else if (n.includes('kim cương') || t.includes('thần thoại')) { baseHp = 18000; baseDef = 1800; }
      else if (n.includes('thánh quang') || t.includes('epic')) { baseHp = 7500; baseDef = 750; }
      else if (n.includes('lam ngọc') || t.includes('hiếm')) { baseHp = 3000; baseDef = 300; }
      else { baseHp = 900; baseDef = 90; }
    }

    if (!hpPercent || !defPercent) {
      if (n.includes('nữ oa') || t.includes('thượng cổ')) { hpPercent = 900; defPercent = 900; }
      else if (n.includes('long vương') || t.includes('cổ đại')) { hpPercent = 450; defPercent = 450; }
      else if (n.includes('vô cực') || t.includes('tối thượng')) { hpPercent = 270; defPercent = 270; }
      else if (n.includes('kim cương') || t.includes('thần thoại')) { hpPercent = 150; defPercent = 150; }
      else if (n.includes('thánh quang') || t.includes('epic')) { hpPercent = 75; defPercent = 75; }
      else if (n.includes('lam ngọc') || t.includes('hiếm')) { hpPercent = 36; defPercent = 36; }
      else { hpPercent = 15; defPercent = 15; }
    }
    return { baseHp, baseDef, hpPercent, defPercent };
  };

  const getNecklaceStats = (it) => {
    let dmgPercent = (it?.dmg_percent != null && Number(it.dmg_percent) > 0) ? Number(it.dmg_percent) : 0;
    if (!dmgPercent) {
      const n = (it?.name || '').toLowerCase();
      const t = (it?.tier || '').toLowerCase();
      if (n.includes('vô cực') || t.includes('thượng cổ')) dmgPercent = 300;
      else if (n.includes('chaos') || t.includes('cổ đại')) dmgPercent = 150;
      else if (n.includes('hắc ma') || t.includes('tối thượng')) dmgPercent = 90;
      else if (n.includes('hoàng kim') || t.includes('thần thoại')) dmgPercent = 50;
      else if (n.includes('tử tinh') || t.includes('epic')) dmgPercent = 25;
      else if (n.includes('lam ngọc') || t.includes('hiếm')) dmgPercent = 12;
      else dmgPercent = 5;
    }
    return { dmgPercent };
  };

  const getRingStats = (it) => {
    let baseDmgPercent = (it?.base_dmg_percent != null && Number(it.base_dmg_percent) > 0) ? Number(it.base_dmg_percent) : 0;
    let baseHpPercent = (it?.base_hp_percent != null && Number(it.base_hp_percent) > 0) ? Number(it.base_hp_percent) : (it?.hp_percent != null && Number(it.hp_percent) > 0 ? Number(it.hp_percent) : 0);
    let baseDefPercent = (it?.base_def_percent != null && Number(it.base_def_percent) > 0) ? Number(it.base_def_percent) : (it?.def_percent != null && Number(it.def_percent) > 0 ? Number(it.def_percent) : 0);
    let skillPct = (it?.skill_pct != null && Number(it.skill_pct) > 0) ? Number(it.skill_pct) : 0;
    let capMult = (it?.cap_mult != null && Number(it.cap_mult) > 0) ? Number(it.cap_mult) : 0;

    if (!baseDmgPercent) {
      const n = (it?.name || '').toLowerCase();
      const t = (it?.tier || '').toLowerCase();
      if (n.includes('bát hoang') || n.includes('vô cực') || t.includes('thượng cổ')) { baseDmgPercent = 150; skillPct = 50.0; capMult = 2000; }
      else if (n.includes('thần long') || n.includes('chaos') || t.includes('cổ đại')) { baseDmgPercent = 80; skillPct = 40.0; capMult = 1000; }
      else if (n.includes('hắc ám') || n.includes('ma vương') || t.includes('tối thượng')) { baseDmgPercent = 50; skillPct = 30.0; capMult = 500; }
      else if (n.includes('hoàng kim') || t.includes('thần thoại')) { baseDmgPercent = 30; skillPct = 25.0; capMult = 400; }
      else if (n.includes('huyết ma') || t.includes('epic')) { baseDmgPercent = 18; skillPct = 20.0; capMult = 300; }
      else if (n.includes('lam ngọc') || t.includes('hiếm')) { baseDmgPercent = 10; skillPct = 15.0; capMult = 200; }
      else { baseDmgPercent = 5; skillPct = 10.0; capMult = 100; }
    }
    if (!baseHpPercent) baseHpPercent = baseDmgPercent;
    if (!baseDefPercent) baseDefPercent = baseDmgPercent;

    return {
      baseDmgPercent,
      baseHpPercent,
      baseDefPercent,
      skillPct: skillPct || Number(it?.skill_pct || 10.0),
      capMult: capMult || Number(it?.cap_mult || 100)
    };
  };

  const getPetStats = (it) => {
    let bonusDmg = (it?.bonus_dmg != null && Number(it.bonus_dmg) > 0) ? Number(it.bonus_dmg) : 0;
    let baseHp = (it?.base_hp != null && Number(it.base_hp) > 0) ? Number(it.base_hp) : (it?.bonus_hp != null && Number(it.bonus_hp) > 0 ? Number(it.bonus_hp) : 0);
    let baseDef = (it?.base_def != null && Number(it.base_def) > 0) ? Number(it.base_def) : (it?.bonus_def != null && Number(it.bonus_def) > 0 ? Number(it.bonus_def) : 0);
    let critRate = (it?.crit_rate != null && Number(it.crit_rate) > 0) ? Number(it.crit_rate) : 0;

    if (bonusDmg < 400 || !baseHp) {
      const n = (it?.name || '').toLowerCase();
      const t = (it?.tier || '').toLowerCase();
      if (n.includes('bát hoang') || t.includes('thượng cổ')) { bonusDmg = 80000; baseHp = 2000000; baseDef = 200000; critRate = 0.5; }
      else if (n.includes('thần rồng') || n.includes('chaos') || t.includes('cổ đại')) { bonusDmg = 35000; baseHp = 800000; baseDef = 80000; critRate = 0.35; }
      else if (n.includes('phượng hoàng') || t.includes('tối thượng')) { bonusDmg = 18000; baseHp = 360000; baseDef = 36000; critRate = 0.25; }
      else if (n.includes('rồng thần') || t.includes('thần thoại')) { bonusDmg = 8000; baseHp = 150000; baseDef = 15000; critRate = 0.2; }
      else if (n.includes('rồng con') || t.includes('epic')) { bonusDmg = 3500; baseHp = 60000; baseDef = 6000; critRate = 0.15; }
      else if (n.includes('cáo tuyết') || t.includes('hiếm')) { bonusDmg = 1200; baseHp = 20000; baseDef = 2000; critRate = 0.1; }
      else { bonusDmg = 400; baseHp = 6000; baseDef = 600; critRate = 0.05; }
    }
    return { bonusDmg, baseHp, baseDef, critRate: critRate || 0.05 };
  };

  // --- CHỈ SỐ HIỂN THỊ LINH THÚ CHUẨN DISCORD /profile (SSOT: display_stats do server game_core tính) ---
  const PET_GROWTH_JS = [
    ['thượng cổ', { dmg: 15000, hp: 35000, def: 9750, cdmg: 0.03, every: 2, crit: 0.50, tcdmg: 0.45 }],
    ['cổ đại', { dmg: 7000, hp: 15000, def: 4550, cdmg: 0.025, every: 3, crit: 0.35, tcdmg: 0.15 }],
    ['tối thượng', { dmg: 3500, hp: 7000, def: 2275, cdmg: 0.02, every: 4, crit: 0.25, tcdmg: 0 }],
    ['thần thoại', { dmg: 1500, hp: 3000, def: 975, cdmg: 0.015, every: 5, crit: 0.20, tcdmg: 0 }],
    ['epic', { dmg: 600, hp: 1200, def: 390, cdmg: 0.01, every: 6, crit: 0.15, tcdmg: 0 }],
    ['hiếm', { dmg: 250, hp: 450, def: 165, cdmg: 0.008, every: 8, crit: 0.10, tcdmg: 0 }],
  ];
  const getPetDisplay = (it) => {
    if (!it) return null;
    const ds = it.display_stats;
    if (ds && ds.dmg != null) {
      const lv = Math.min(100, Math.max(1, Number(ds.level || it.level || 1)));
      return {
        dmg: Number(ds.dmg || 0), hp: Number(ds.hp || 0), def: Number(ds.def || 0),
        critPct: Number(ds.crit_pct || 0), critDmgPct: Number(ds.crit_dmg_pct || 0),
        level: lv, isMax: lv >= 100, exp: Number(ds.exp || it.exp || 0),
        reqExp: Number(ds.req_exp || (lv < 100 ? Math.floor(50 * Math.pow(lv, 1.3)) : 0))
      };
    }
    // Fallback (bản ghi cũ chưa có display_stats): sao chép công thức game_core.get_pet_display_stats
    const t = String(it.tier || '').toLowerCase();
    const g = (PET_GROWTH_JS.find(([k]) => t.includes(k)) || [null, { dmg: 100, hp: 150, def: 65, cdmg: 0.005, every: 10, crit: 0.05, tcdmg: 0 }])[1];
    const lv = Math.min(100, Math.max(1, Number(it.level || 1)));
    const extra = lv - 1;
    const stars = Math.min(5, Math.max(1, Number(it.stars || 1)));
    const starMult = 1 + (stars - 1) * 0.5;
    const stepMult = 1 + Math.max(0, Number(it.tier_step || 0));
    const base = getPetStats(it);
    const baseDmg = Number(it.bonus_dmg || 0) >= 400 ? Number(it.bonus_dmg) : base.bonusDmg;
    const baseHp = Number(it.base_hp || 0) >= 6000 ? Number(it.base_hp) : base.baseHp;
    const baseDef = Number(it.base_hp || 0) >= 6000 ? Number(it.base_def || Math.floor(Number(it.base_hp) / 10)) : base.baseDef;
    let crit = g.crit + (stars - 1) * 0.03 + Math.floor(extra / g.every) * 0.01;
    if (Number(it.crit_rate || 0) > 0) crit = Math.max(crit, Number(it.crit_rate));
    return {
      dmg: Math.round(baseDmg * starMult * stepMult + Math.floor(extra * g.dmg * starMult)),
      hp: Math.round(baseHp * starMult * stepMult + Math.floor(extra * g.hp * starMult)),
      def: Math.round(baseDef * starMult * stepMult + Math.floor(extra * g.def * starMult)),
      critPct: Math.round(crit * 100),
      critDmgPct: Math.round((g.tcdmg + extra * g.cdmg) * 100),
      level: lv, isMax: lv >= 100, exp: Number(it.exp || 0),
      reqExp: lv < 100 ? Math.floor(50 * Math.pow(lv, 1.3)) : 0
    };
  };

  // Badge chỉ số Linh Thú dùng chung (Profile / Túi Đồ / Sàn Đấu Giá)
  const renderPetStatBadges = (item, opts = {}) => {
    const d = getPetDisplay(item);
    if (!d) return null;
    const cls = opts.small ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]';
    return (
      <div className="flex flex-wrap items-center gap-1 tabular-nums">
        <span className={`font-medium text-[#F5A623] bg-[#12151C] border border-white/[0.08] rounded-md ${cls}`}>+{d.dmg.toLocaleString()} DMG</span>
        <span className={`font-medium text-[#10B981] bg-[#12151C] border border-white/[0.08] rounded-md ${cls}`}>+{d.hp.toLocaleString()} HP</span>
        <span className={`font-medium text-[#38BDF8] bg-[#12151C] border border-white/[0.08] rounded-md ${cls}`}>+{d.def.toLocaleString()} DEF</span>
        <span className={`font-medium text-[#FFFFFF] bg-[#12151C] border border-white/[0.08] rounded-md ${cls}`}>+{d.critPct.toLocaleString()}% Crit</span>
        {d.critDmgPct > 0 && (
          <span className={`font-medium text-[#F43F5E] bg-[#12151C] border border-white/[0.08] rounded-md ${cls}`}>+{d.critDmgPct.toLocaleString()}% ST Crit</span>
        )}
        {!d.isMax && (
          <span className={`font-medium text-[#CBD5E1] bg-[#12151C] border border-white/[0.08] rounded-md ${cls}`}>EXP {d.exp.toLocaleString()}/{d.reqExp.toLocaleString()}</span>
        )}
      </div>
    );
  };

  // --- HÀM TÍNH TOÁN VỊ TRÍ & ĐIỀU KHIỂN POPUP TOOLTIP CHI TIẾT VẬT PHẨM THÔNG MINH ---
  const calculateTooltipPosition = (clientX, clientY) => {
    if (typeof window === 'undefined') {
      return { x: clientX, topStyle: `${clientY}px`, bottomStyle: undefined, isAbove: false, maxHeight: 500 };
    }

    const winW = window.innerWidth;
    const winH = window.innerHeight;
    const isMobile = winW < 640;
    const tooltipWidth = isMobile ? Math.min(winW - 24, 340) : 350;

    // 1. Tính toán tọa độ X (Ngang) - tự động lật sang trái nếu sát mép phải
    let posX = clientX + 16;
    if (posX + tooltipWidth > winW - 12) {
      posX = clientX - tooltipWidth - 16;
    }
    if (posX < 12) {
      posX = 12;
    }
    if (posX + tooltipWidth > winW - 12) {
      posX = Math.max(12, winW - tooltipWidth - 12);
    }

    // 2. Tính toán Y (Dọc): Tự động lật lên trên (Flip-Up) nếu không gian phía dưới bị hẹp
    const spaceBelow = winH - clientY - 16;
    const spaceAbove = clientY - 16;
    const neededHeight = 460; // Chiều cao thoải mái để hiển thị cả thông số & hướng dẫn chi tiết

    // Nếu phía dưới nhỏ hơn 460px và phía trên thoáng hơn -> LẬT LÊN TRÊN
    const isAbove = spaceBelow < neededHeight && spaceAbove > spaceBelow;

    let maxHeight = 500;
    let topStyle = undefined;
    let bottomStyle = undefined;

    if (isAbove) {
      // Đáy của popup cách con trỏ chuột 12px về phía trên (tính từ đáy viewport)
      const bottomPx = winH - clientY + 12;
      bottomStyle = `${bottomPx}px`;
      // Giới hạn chiều cao tối đa không vượt qua mép trên màn hình (để lề 16px)
      maxHeight = Math.max(220, clientY - 28);
    } else {
      // Đỉnh của popup cách con trỏ chuột 14px về phía dưới (tính từ đỉnh viewport)
      const topPx = clientY + 14;
      topStyle = `${topPx}px`;
      // Giới hạn chiều cao tối đa không vượt qua mép dưới màn hình (để lề 16px)
      maxHeight = Math.max(220, winH - topPx - 16);
    }

    return {
      x: posX,
      topStyle,
      bottomStyle,
      isAbove,
      maxHeight
    };
  };

  // --- HÀM LOẠI BỎ ICON LẶP THỪA TRONG THUỘC TÍNH PHỤ ---
  const formatSubStatText = (sub) => {
    if (!sub) return '';
    let str = String(sub).trim();
    // Loại bỏ các icon ✨ đứng trước một emoji khác (ví dụ: "✨ ⚡" -> "⚡", "✨ 💥" -> "💥")
    str = str.replace(/^(?:✨\s*)+(?=[\p{Extended_Pictographic}\u2600-\u27bf])/u, '').trim();
    // Rút gọn "Tốc Độ Đôi Giày" -> "Tốc Độ" cho ngắn gọn, đồng bộ thẩm mỹ
    str = str.replace(/Tốc\s*Độ\s*Đôi\s*Giày/gi, 'Tốc Độ');
    return str;
  };

  // --- HỆ THỐNG BỘ TRANG BỊ & KÍCH HOẠT HIỆU ỨNG SET (SET BONUSES 2 - 4 - 6) ĐỒNG BỘ 100% VỚI GAME_CORE.PY ---
  const SET_TIER_RANKS = {
    thuong_co: 70,
    co_dai: 60,
    toi_thuong: 50,
    than_thoai: 40,
    epic: 30,
    hiem: 20,
    thuong: 10
  };

  const SET_DEFINITIONS = {
    thuong_co: {
      name: 'Bộ Thần Trang Thượng Cổ',
      tier: 'Thượng Cổ',
      color: '#ff0055',
      icon: '👑',
      badge: 'CỰC PHẨM THƯỢNG CỔ',
      pieces: [
        { slot: 'weapon', label: 'Vũ Khí', name: 'Bá Vương Thần Đao Thượng Cổ', slotIcon: '⚔️' },
        { slot: 'armor', label: 'Áo Giáp', name: 'Thần Giáp Thượng Cổ Nữ Oa', slotIcon: '🛡️' },
        { slot: 'pants', label: 'Quần Chiến', name: 'Thần Quần Thượng Cổ Nữ Oa', slotIcon: '👖' },
        { slot: 'necklace', label: 'Dây Chuyền', name: 'Thần Dây Chuyền Thượng Cổ Vô Cực', slotIcon: '📿' },
        { slot: 'ring', label: 'Nhẫn Thần', name: 'Bát Hoang Thần Nhẫn Thượng Cổ', slotIcon: '💍' },
        { slot: 'pet', label: 'Linh Thú', name: 'Bát Hoang Thần Rồng Thượng Cổ', slotIcon: '🐾' }
      ],
      bonuses: [
        { count: 2, desc: '🛡️ Set 2 Món: +75% Máu (HP) & +50% Phòng Thủ (DEF)' },
        { count: 4, desc: '⚔️ Set 4 Món: +160% Máu (HP), +110% Phòng Thủ (DEF) & +50% Sát Thương (ATK)' },
        { count: 6, desc: '👑 Full Set 6 Món: +280% HP, +180% DEF, +90% ATK, +220% Sát Thương Bạo Kích, Kháng 20% Phản Đòn & 🌈 +60% ALL THUỘC TÍNH' }
      ]
    },
    co_dai: {
      name: 'Bộ Chiến Binh Cổ Đại',
      tier: 'Cổ Đại',
      color: '#00ffaa',
      icon: '🐉',
      badge: 'CHIẾN BINH CỔ ĐẠI',
      pieces: [
        { slot: 'weapon', label: 'Vũ Khí', name: 'Thần Kiếm Cổ Đại Chaos', slotIcon: '⚔️' },
        { slot: 'armor', label: 'Áo Giáp', name: 'Giáp Cổ Đại Long Vương', slotIcon: '🛡️' },
        { slot: 'pants', label: 'Quần Chiến', name: 'Quần Cổ Đại Long Vương', slotIcon: '👖' },
        { slot: 'necklace', label: 'Dây Chuyền', name: 'Dây Chuyền Cổ Đại Chaos', slotIcon: '📿' },
        { slot: 'ring', label: 'Nhẫn Thần', name: 'Nhẫn Thần Long Chaos', slotIcon: '💍' },
        { slot: 'pet', label: 'Linh Thú', name: 'Thần Rồng Cổ Đại Chaos', slotIcon: '🐾' }
      ],
      bonuses: [
        { count: 2, desc: '🛡️ Set 2 Món: +40% Máu (HP) & +30% Phòng Thủ (DEF)' },
        { count: 4, desc: '⚔️ Set 4 Món: +85% Máu (HP), +55% Phòng Thủ (DEF) & +30% Sát Thương (ATK)' },
        { count: 6, desc: '👑 Full Set 6 Món: +140% HP, +95% DEF, +45% ATK, +120% Sát Thương Bạo Kích, Kháng 12% Phản Đòn & 🌈 +40% ALL THUỘC TÍNH' }
      ]
    },
    toi_thuong: {
      name: 'Bộ Hắc Ma Tối Thượng',
      tier: 'Tối Thượng',
      color: '#e53e3e',
      icon: '🌌',
      badge: 'HẮC MA TỐI THƯỢNG',
      pieces: [
        { slot: 'weapon', label: 'Vũ Khí', name: 'Huyền Thoại Ma Vương', slotIcon: '⚔️' },
        { slot: 'armor', label: 'Áo Giáp', name: 'Giáp Vô Cực Tối Thượng', slotIcon: '🛡️' },
        { slot: 'pants', label: 'Quần Chiến', name: 'Quần Vô Cực Tối Thượng', slotIcon: '👖' },
        { slot: 'necklace', label: 'Dây Chuyền', name: 'Dây Chuyền Hắc Ma Vương', slotIcon: '📿' },
        { slot: 'ring', label: 'Nhẫn Thần', name: 'Nhẫn Hắc Ám Ma Vương', slotIcon: '💍' },
        { slot: 'pet', label: 'Linh Thú', name: 'Phượng Hoàng Tối Thượng', slotIcon: '🐾' }
      ],
      bonuses: [
        { count: 2, desc: '🛡️ Set 2 Món: +30% Máu (HP) & +20% Phòng Thủ (DEF)' },
        { count: 4, desc: '⚔️ Set 4 Món: +60% Máu (HP), +40% Phòng Thủ (DEF) & +22% Sát Thương (ATK)' },
        { count: 6, desc: '👑 Full Set 6 Món: +100% HP, +65% DEF, +35% ATK, +80% Sát Thương Bạo Kích, Kháng 8% Phản Đòn & 🌈 +25% ALL THUỘC TÍNH' }
      ]
    },
    than_thoai: {
      name: 'Bộ Hoàng Kim Thần Thoại',
      tier: 'Thần Thoại',
      color: '#d69e2e',
      icon: '✨',
      badge: 'HOÀNG KIM THẦN THOẠI',
      pieces: [
        { slot: 'weapon', label: 'Vũ Khí', name: 'Thần Đao Diệt Tộc', slotIcon: '⚔️' },
        { slot: 'armor', label: 'Áo Giáp', name: 'Giáp Kim Cương', slotIcon: '🛡️' },
        { slot: 'pants', label: 'Quần Chiến', name: 'Quần Kim Cương', slotIcon: '👖' },
        { slot: 'necklace', label: 'Dây Chuyền', name: 'Dây Chuyền Hoàng Kim', slotIcon: '📿' },
        { slot: 'ring', label: 'Nhẫn Thần', name: 'Nhẫn Hoàng Kim Diệt Thế', slotIcon: '💍' },
        { slot: 'pet', label: 'Linh Thú', name: 'Rồng Thần Tí Hon', slotIcon: '🐾' }
      ],
      bonuses: [
        { count: 2, desc: '🛡️ Set 2 Món: +20% Máu (HP) & +15% Phòng Thủ (DEF)' },
        { count: 4, desc: '⚔️ Set 4 Món: +40% Máu (HP), +28% Phòng Thủ (DEF) & +18% Sát Thương (ATK)' },
        { count: 6, desc: '👑 Full Set 6 Món: +65% HP, +45% DEF, +25% ATK, +50% Sát Thương Bạo Kích, Kháng 4% Phản Đòn & 🌈 +15% ALL THUỘC TÍNH' }
      ]
    },
    epic: {
      name: 'Bộ Thánh Quang Sử Thi',
      tier: 'Epic',
      color: '#805ad5',
      icon: '🌟',
      badge: 'THÁNH QUANG SỬ THI',
      pieces: [
        { slot: 'weapon', label: 'Vũ Khí', name: 'Song Đao Hỏa Thần', slotIcon: '⚔️' },
        { slot: 'armor', label: 'Áo Giáp', name: 'Giáp Thánh Quang', slotIcon: '🛡️' },
        { slot: 'pants', label: 'Quần Chiến', name: 'Quần Thánh Quang', slotIcon: '👖' },
        { slot: 'necklace', label: 'Dây Chuyền', name: 'Dây Chuyền Tử Tinh', slotIcon: '📿' },
        { slot: 'ring', label: 'Nhẫn Thần', name: 'Nhẫn Huyết Ma Thạch', slotIcon: '💍' },
        { slot: 'pet', label: 'Linh Thú', name: 'Rồng Con', slotIcon: '🐾' }
      ],
      bonuses: [
        { count: 2, desc: '🛡️ Set 2 Món: +15% Máu (HP) & +10% Phòng Thủ (DEF)' },
        { count: 4, desc: '⚔️ Set 4 Món: +28% Máu (HP), +18% Phòng Thủ (DEF) & +12% Sát Thương (ATK)' },
        { count: 6, desc: '👑 Full Set 6 Món: +45% HP, +30% DEF, +20% ATK, +35% Sát Thương Bạo Kích & 🌈 +10% ALL THUỘC TÍNH' }
      ]
    },
    hiem: {
      name: 'Bộ Lam Tinh Hiếm',
      tier: 'Hiếm',
      color: '#3182ce',
      icon: '🔷',
      badge: 'LAM TINH HIẾM',
      pieces: [
        { slot: 'weapon', label: 'Vũ Khí', name: 'Trảm Ma Kiếm', slotIcon: '⚔️' },
        { slot: 'armor', label: 'Áo Giáp', name: 'Giáp Rồng', slotIcon: '🛡️' },
        { slot: 'pants', label: 'Quần Chiến', name: 'Quần Lam Ngọc', slotIcon: '👖' },
        { slot: 'necklace', label: 'Dây Chuyền', name: 'Dây Chuyền Lam Ngọc', slotIcon: '📿' },
        { slot: 'ring', label: 'Nhẫn Thần', name: 'Nhẫn Lam Ngọc Tinh', slotIcon: '💍' },
        { slot: 'pet', label: 'Linh Thú', name: 'Cáo Tuyết', slotIcon: '🐾' }
      ],
      bonuses: [
        { count: 2, desc: '🛡️ Set 2 Món: +10% Máu (HP) & +6% Phòng Thủ (DEF)' },
        { count: 4, desc: '⚔️ Set 4 Món: +20% Máu (HP), +12% Phòng Thủ (DEF) & +8% Sát Thương (ATK)' },
        { count: 6, desc: '👑 Full Set 6 Món: +30% HP, +20% DEF, +15% ATK, +20% Sát Thương Bạo Kích & 🌈 +5% ALL THUỘC TÍNH' }
      ]
    },
    thuong: {
      name: 'Bộ Tân Thủ Cơ Bản',
      tier: 'Thường',
      color: '#a0aec0',
      icon: '🗡️',
      badge: 'TÂN THỦ CƠ BẢN',
      pieces: [
        { slot: 'weapon', label: 'Vũ Khí', name: 'Kiếm Gỗ', slotIcon: '⚔️' },
        { slot: 'armor', label: 'Áo Giáp', name: 'Giáp Sắt', slotIcon: '🛡️' },
        { slot: 'pants', label: 'Quần Chiến', name: 'Quần Thiết Giáp', slotIcon: '👖' },
        { slot: 'necklace', label: 'Dây Chuyền', name: 'Dây Chuyền Bạc', slotIcon: '📿' },
        { slot: 'ring', label: 'Nhẫn Thần', name: 'Nhẫn Hắc Thiết', slotIcon: '💍' },
        { slot: 'pet', label: 'Linh Thú', name: 'Mèo Béo', slotIcon: '🐾' }
      ],
      bonuses: [
        { count: 2, desc: '🛡️ Set 2 Món: +5% Máu (HP) & +5% Phòng Thủ (DEF)' },
        { count: 4, desc: '⚔️ Set 4 Món: +10% Máu (HP), +10% DEF & +5% Sát Thương (ATK)' },
        { count: 6, desc: '👑 Full Set 6 Món: +15% Máu (HP), +15% DEF, +10% ATK & 🌈 +3% ALL THUỘC TÍNH' }
      ]
    }
  };

  const getItemSetInfo = (it) => {
    if (!it) return null;
    const cat = String(it.category || '').toLowerCase();
    if (cat === 'material' || cat === 'nguyenlieu' || cat === 'crystal' || cat === 'shoes') return null;
    const name = String(it.name || '').toLowerCase();
    if (name.includes('giày') || name.includes('bảo vật')) return null;
    const tier = String(it.tier || '').toLowerCase();

    // Bỏ qua nếu là nguyên liệu đá
    if (name.includes('tinh hoa') || name.includes('tinh thể') || name.includes('đá') || name.includes('bùa')) return null;

    let setKey = null;
    if (tier.includes('thượng cổ') || name.includes('thượng cổ') || name.includes('bá vương') || name.includes('nữ oa') || name.includes('bát hoang') || tier.includes('huyền thoại') || name.includes('huyền thoại') || tier.includes('legendary')) {
      setKey = 'thuong_co';
    } else if (tier.includes('cổ đại') || name.includes('cổ đại') || name.includes('long vương') || name.includes('chaos')) {
      setKey = 'co_dai';
    } else if (tier.includes('tối thượng') || name.includes('tối thượng') || name.includes('ma vương') || name.includes('vô cực')) {
      setKey = 'toi_thuong';
    } else if (tier.includes('thần thoại') || name.includes('thần thoại') || name.includes('diệt tộc') || name.includes('kim cương') || name.includes('hoàng kim')) {
      setKey = 'than_thoai';
    } else if (tier.includes('epic') || tier.includes('sử thi') || name.includes('hỏa thần') || name.includes('thánh quang') || name.includes('tử tinh')) {
      setKey = 'epic';
    } else if (tier.includes('hiếm') || tier.includes('rare') || name.includes('trảm ma') || name.includes('giáp rồng') || name.includes('lam ngọc') || name.includes('cáo tuyết')) {
      setKey = 'hiem';
    } else if (tier.includes('thường') || tier.includes('common') || name.includes('kiếm gỗ') || name.includes('giáp sắt') || name.includes('thiết giáp') || name.includes('bạc') || name.includes('hắc thiết') || name.includes('mèo béo')) {
      setKey = 'thuong';
    }

    if (!setKey || !SET_DEFINITIONS[setKey]) return null;
    return { setKey, ...SET_DEFINITIONS[setKey] };
  };

  const getEquippedSetStatus = (setKey, playerSummary) => {
    if (!setKey || !playerSummary) return { equippedCount: 0, equippedSlots: [] };
    const slots = ['weapon', 'armor', 'pants', 'necklace', 'ring', 'pet'];
    let count = 0;
    const equippedSlots = [];
    const targetRank = SET_TIER_RANKS[setKey] || 0;

    slots.forEach(slotKey => {
      const eq = playerSummary[slotKey] || playerSummary[`boss_${slotKey}`];
      if (eq && (eq.name || eq.tier)) {
        const eqSet = getItemSetInfo(eq);
        if (eqSet) {
          const eqRank = SET_TIER_RANKS[eqSet.setKey] || 0;
          if (eqRank >= targetRank) {
            count++;
            equippedSlots.push({ slot: slotKey, item: eq });
          }
        }
      }
    });
    return { equippedCount: count, equippedSlots };
  };

  const getPlayerActiveSets = (playerSummary) => {
    if (!playerSummary) return [];
    const slots = ['weapon', 'armor', 'pants', 'necklace', 'ring', 'pet'];
    const validItems = [];
    slots.forEach(s => {
      const eq = playerSummary[s] || playerSummary[`boss_${s}`];
      if (eq && (eq.name || eq.tier)) {
        const eqSet = getItemSetInfo(eq);
        if (eqSet) {
          validItems.push({ ...eq, setKey: eqSet.setKey, rank: SET_TIER_RANKS[eqSet.setKey] || 0 });
        }
      }
    });

    const activeList = [];
    const tierKeys = ['thuong_co', 'co_dai', 'toi_thuong', 'than_thoai', 'epic', 'hiem'];

    // 1. Full Set 6 món cao nhất
    let best6Rank = 0;
    for (const key of tierKeys) {
      const r = SET_TIER_RANKS[key];
      const count = validItems.filter(it => it.rank >= r).length;
      if (count >= 6) {
        best6Rank = r;
        const setDef = SET_DEFINITIONS[key];
        const b6 = setDef?.bonuses?.find(b => b.count === 6);
        if (b6) activeList.push({ key, name: setDef.name, tier: setDef.tier, color: setDef.color, count: 6, desc: b6.desc });
        break;
      }
    }

    // 2. Set 4 món cao hơn
    let best4Rank = 0;
    for (const key of tierKeys) {
      const r = SET_TIER_RANKS[key];
      if (r <= best6Rank) break;
      const count = validItems.filter(it => it.rank >= r).length;
      if (count >= 4) {
        best4Rank = r;
        const setDef = SET_DEFINITIONS[key];
        const b4 = setDef?.bonuses?.find(b => b.count === 4);
        if (b4) activeList.push({ key, name: setDef.name, tier: setDef.tier, color: setDef.color, count: 4, desc: b4.desc });
        break;
      }
    }

    // 3. Set 2 món cao hơn
    const minRankFor2 = Math.max(best6Rank, best4Rank);
    for (const key of tierKeys) {
      const r = SET_TIER_RANKS[key];
      if (minRankFor2 > 0 && r <= minRankFor2) break;
      const count = validItems.filter(it => it.rank >= r).length;
      if (count >= 2) {
        const setDef = SET_DEFINITIONS[key];
        const b2 = setDef?.bonuses?.find(b => b.count === 2);
        if (b2) activeList.push({ key, name: setDef.name, tier: setDef.tier, color: setDef.color, count: 2, desc: b2.desc });
        break;
      }
    }

    return activeList;
  };

  // SSOT: TÍNH TOÁN FULL THUỘC TÍNH CHIẾN ĐẤU & SÁT THƯƠNG CHUẨN DISCORD / GAME_CORE (KHÔNG BỊ PHÔ TRƯƠNG)
  const calculatePlayerFullStats = (p) => {
    if (!p) return {
      totalAttack: 150,
      displayCp: 0,
      calculatedCp: 0,
      maxHp: 1000,
      currentHp: 1000,
      hpPct: 100,
      totalDef: 0,
      rawGearReducPct: '0.0',
      effectiveGearReducPct: 0,
      rawCritPct: 15,
      effectiveCritPct: 15,
      critDamageMultiplier: 1.8,
      critTotalPct: 180,
      armorPenDisplay: '0.0',
      rawCritResPctDisplay: '0.0',
      effectiveCritResPct: 0,
      totalAgility: 80,
      dodgePct: '0.0',
      ringSkillProcRate: 0.001
    };

    const lvl = Number(p.level || 1);
    const getStarMult = (stars) => 1.0 + (Math.max(1, Math.min(5, Number(stars || 1))) - 1) * 0.50;
    const getRingStarMult = (stars) => Math.pow(3, Math.max(1, Math.min(5, Number(stars || 1))) - 1);
    const getPlusMult = (plus) => 1.0 + (Number(plus || 0) * 0.25);
    const getStepMult = (it) => 1.0 + ((Number(it?.tier_step || it?.step || 0) || 0) * 0.10);

    const baseUserDmg = 100 + (lvl * 25);
    const baseUserHp = 1000 + (lvl * 150);

    let gearDmgPctBonus = 0.0;
    let critDamageMultiplier = 1.8;
    let gearCritChanceBonus = 0.0;
    let armorPenPct = 0.0;
    let extraGearHpPct = 0.0;
    let extraGearDefPct = 0.0;
    let rawGearDmgReduc = 0.0;
    let rawCritResPct = 0.0;
    let necklaceCpMult = 1.0;
    let armorCpMult = 1.0;
    let ringCpMult = 1.0;
    let hatCpMult = 1.0;
    let gearCpMult = 0.0;

    const parseSubs = (it) => {
      if (!it) return [];
      let subs = [];
      if (Array.isArray(it.sub_stats)) subs.push(...it.sub_stats);
      else if (typeof it.sub_stats === 'string' && it.sub_stats.trim()) {
        try { const j = JSON.parse(it.sub_stats); if (Array.isArray(j)) subs.push(...j); else subs.push(it.sub_stats); } catch { subs.push(it.sub_stats); }
      }
      if (Array.isArray(it.star_sub_stats)) subs.push(...it.star_sub_stats);
      else if (typeof it.star_sub_stats === 'string' && it.star_sub_stats.trim()) {
        try { const j = JSON.parse(it.star_sub_stats); if (Array.isArray(j)) subs.push(...j); else subs.push(it.star_sub_stats); } catch { subs.push(it.star_sub_stats); }
      }
      return subs.filter(Boolean);
    };

    // 1. WEAPON
    let weaponDmg = 0;
    const w = p.weapon || p.boss_weapon;
    if (w && w.name) {
      const wStats = getWeaponStats(w);
      const wBase = Number(w.base_dmg || wStats.baseDmg || 300000);
      const wStarMult = getStarMult(w.stars);
      const wStepMult = getStepMult(w);
      const wPlusMult = getPlusMult(w.plus);
      weaponDmg = Math.round(wBase * wPlusMult * wStarMult * wStepMult);
      const wTier = String(w.tier || '').toLowerCase();
      if (wTier.includes('thượng cổ')) {
        gearDmgPctBonus += 60.0;
        critDamageMultiplier = 2.5;
      } else if (wTier.includes('cổ đại')) {
        gearDmgPctBonus += 20.0;
      }
      parseSubs(w).forEach(sub => {
        const m = String(sub).match(/\+(\d+)%/);
        const val = m ? parseInt(m[1], 10) : 20;
        const sLow = String(sub).toLowerCase();
        if (sLow.includes('st chí mạng') || sLow.includes('st bạo kích') || sLow.includes('sát thương bạo kích') || sLow.includes('sát thương chí mạng')) {
          critDamageMultiplier += val / 100.0;
        } else if (sLow.includes('chí mạng') || sLow.includes('bạo kích') || sLow.includes('crit')) {
          gearCritChanceBonus += val / 100.0;
        } else if (sLow.includes('xuyên giáp') || sLow.includes('phá giáp')) {
          gearDmgPctBonus += val;
          armorPenPct += val / 100.0;
        } else {
          gearDmgPctBonus += val;
        }
      });
    }

    // 2. ARMOR
    let armorDmg = 0;
    let armorHp = 0;
    let armorDef = 0;
    const a = p.armor || p.boss_armor;
    if (a && a.name) {
      const aStats = getArmorStats(a);
      const aBaseDmg = Number(a.base_dmg || 30);
      const aBaseHp = Number(a.base_hp || aStats.baseHp || (String(a.tier || '').toLowerCase().includes('thượng cổ') ? 900000 : 30000));
      const aBaseDef = Number(a.base_def || aStats.baseDef || (String(a.tier || '').toLowerCase().includes('thượng cổ') ? 90000 : 3000));
      const aStarMult = getStarMult(a.stars);
      const aStepMult = getStepMult(a);
      const aPlusMult = getPlusMult(a.plus);
      armorDmg = Math.round(aBaseDmg * aPlusMult * aStarMult * aStepMult);
      armorHp = Math.round(aBaseHp * aPlusMult * aStarMult * aStepMult);
      armorDef = Math.round(aBaseDef * aPlusMult * aStarMult * aStepMult);
      const aTier = String(a.tier || '').toLowerCase();
      if (aTier.includes('thượng cổ')) {
        gearDmgPctBonus += 50.0;
      } else if (aTier.includes('cổ đại')) {
        gearDmgPctBonus += 15.0;
      }
      parseSubs(a).forEach(sub => {
        const m = String(sub).match(/\+(\d+)%/);
        const val = m ? parseInt(m[1], 10) : 20;
        const sLow = String(sub).toLowerCase();
        if (sLow.includes('giảm sát thương') || sLow.includes('giảm st') || sLow.includes('kháng phản đòn')) {
          rawGearDmgReduc += val / 100.0;
        } else if (sLow.includes('phòng thủ') || sLow.includes('def') || sLow.includes('giáp') || sLow.includes('kim cang')) {
          extraGearDefPct += val / 100.0;
        } else if (sLow.includes('sinh lực') || sLow.includes('hp') || sLow.includes('máu')) {
          extraGearHpPct += val / 100.0;
        } else if (sLow.includes('kháng sát thương bạo kích') || sLow.includes('kháng bạo kích') || sLow.includes('kháng chí mạng')) {
          rawCritResPct += val / 100.0;
        } else if (sLow.includes('sát thương') || sLow.includes('công phá') || sLow.includes('phản kích')) {
          gearDmgPctBonus += val;
        }
      });
    }

    // 3. PANTS
    let pantsHp = 0;
    let pantsDef = 0;
    let pantsHpPct = 0.0;
    let pantsDefPct = 0.0;
    const pn = p.pants || p.boss_pants;
    if (pn && pn.name) {
      const pStats = getPantsStats(pn);
      const pnBaseHp = Number(pn.base_hp || pStats.baseHp || (String(pn.tier || '').toLowerCase().includes('thượng cổ') ? 480000 : 20000));
      const pnBaseDef = Number(pn.base_def || pStats.baseDef || (String(pn.tier || '').toLowerCase().includes('thượng cổ') ? 48000 : 2000));
      const pnStarMult = getStarMult(pn.stars);
      const pnStepMult = getStepMult(pn);
      const pnPlusMult = getPlusMult(pn.plus);
      pantsHp = Math.round(pnBaseHp * pnPlusMult * pnStarMult * pnStepMult);
      pantsDef = Math.round(pnBaseDef * pnPlusMult * pnStarMult * pnStepMult);
      const pnBaseHpPct = Number(pn.base_hp_percent || pn.hp_percent || pStats.hpPercent || (String(pn.tier || '').toLowerCase().includes('thượng cổ') ? 200 : 15));
      const pnBaseDefPct = Number(pn.base_def_percent || pn.def_percent || pStats.defPercent || (String(pn.tier || '').toLowerCase().includes('thượng cổ') ? 200 : 15));
      pantsHpPct = pnBaseHpPct * pnPlusMult * pnStarMult * pnStepMult;
      pantsDefPct = pnBaseDefPct * pnPlusMult * pnStarMult * pnStepMult;
      parseSubs(pn).forEach(sub => {
        const m = String(sub).match(/\+(\d+)%/);
        const val = m ? parseInt(m[1], 10) : 20;
        const sLow = String(sub).toLowerCase();
        if (sLow.includes('giảm sát thương') || sLow.includes('giảm st')) {
          rawGearDmgReduc += val / 100.0;
        } else if (sLow.includes('phòng thủ') || sLow.includes('def')) {
          extraGearDefPct += val / 100.0;
        } else if (sLow.includes('sinh lực') || sLow.includes('hp') || sLow.includes('máu')) {
          extraGearHpPct += val / 100.0;
        } else if (sLow.includes('kháng sát thương bạo kích') || sLow.includes('kháng bạo kích') || sLow.includes('kháng chí mạng')) {
          rawCritResPct += val / 100.0;
        }
      });
    }

    // 4. PET
    let petDmg = 0;
    let petHp = 0;
    let petDef = 0;
    let petCritBonus = 0.0;
    let petLevelCritDmg = 0.0;
    let petLevelCp = 0;
    const pt = p.pet || p.boss_pet;
    if (pt && pt.name) {
      // SSOT: dùng chỉ số hiển thị chuẩn Discord (display_stats từ server, fallback công thức game_core)
      const pd = getPetDisplay(pt);
      const ptTierLow = String(pt.tier || '').toLowerCase();
      const ptLvl = pd.level;
      const ptTierCdmg = ptTierLow.includes('thượng cổ') ? 0.45 : (ptTierLow.includes('cổ đại') ? 0.15 : 0);
      const ptCpPerLvl = ptTierLow.includes('thượng cổ') ? 1500 : ptTierLow.includes('cổ đại') ? 700 : ptTierLow.includes('tối thượng') ? 350 : ptTierLow.includes('thần thoại') ? 150 : ptTierLow.includes('epic') ? 60 : ptTierLow.includes('hiếm') ? 20 : 10;

      petDmg = pd.dmg;
      petHp = pd.hp;
      petDef = pd.def;
      petCritBonus = pd.critPct / 100;
      petLevelCritDmg = Math.max(0, pd.critDmgPct / 100 - ptTierCdmg); // phần nội tại Tier được cộng riêng bên dưới
      petLevelCp = Number(pt.level_bonus_cp || ((ptLvl - 1) * ptCpPerLvl));

      const ptTier = String(pt.tier || '').toLowerCase();
      if (ptTier.includes('thượng cổ')) {
        critDamageMultiplier += 0.45;
        rawCritResPct += 0.25;
      } else if (ptTier.includes('cổ đại')) {
        critDamageMultiplier += 0.15;
        rawCritResPct += 0.15;
      }
      parseSubs(pt).forEach(sub => {
        const m = String(sub).match(/\+(\d+)%/);
        const val = m ? parseInt(m[1], 10) : 20;
        const sLow = String(sub).toLowerCase();
        if (sLow.includes('st chí mạng') || sLow.includes('st bạo kích') || sLow.includes('sát thương bạo kích') || sLow.includes('sát thương chí mạng')) {
          if ((ptTier.includes('thượng cổ') && val === 45) || (ptTier.includes('cổ đại') && val === 15)) {
            // Đã tính ở nội tại tier
          } else {
            critDamageMultiplier += val / 100.0;
          }
        } else if (sLow.includes('kháng sát thương bạo kích') || sLow.includes('kháng bạo kích') || sLow.includes('kháng chí mạng') || sLow.includes('kháng crit')) {
          if ((ptTier.includes('thượng cổ') && val === 25) || (ptTier.includes('cổ đại') && val === 15)) {
            // Đã tính ở nội tại tier
          } else {
            rawCritResPct += val / 100.0;
          }
        } else if (sLow.includes('chí mạng') || sLow.includes('bạo kích') || sLow.includes('crit')) {
          gearCritChanceBonus += val / 100.0;
        } else if (sLow.includes('xuyên giáp') || sLow.includes('phá giáp')) {
          gearDmgPctBonus += val;
          armorPenPct += val / 100.0;
        } else if (sLow.includes('exp') || sLow.includes('kinh nghiệm')) {
          // Bỏ qua chỉ số EXP khi tính sát thương (tránh cộng nhầm vào gearDmgPctBonus)
        } else {
          gearDmgPctBonus += val;
        }
      });
    }
    critDamageMultiplier += petLevelCritDmg;

    // 5. NECKLACE
    let necklaceDmgPct = 0;
    let necklaceHpPct = 0;
    let necklaceDefPct = 0;
    const nk = p.necklace || p.boss_necklace;
    if (nk && nk.name) {
      const nStats = getNecklaceStats(nk);
      const nStarMult = getStarMult(nk.stars);
      const nStepMult = getStepMult(nk);
      const nPlus = Number(nk.plus || 0);
      const nBasePct = Number(nk.dmg_percent || nStats.dmgPercent || (String(nk.tier || '').toLowerCase().includes('thượng cổ') ? 300 : 50));
      const baseUpgradePct = nBasePct + Math.max(nPlus, Math.round(nBasePct * (getPlusMult(nPlus) - 1.0)));
      necklaceDmgPct = Math.round(baseUpgradePct * nStarMult * nStepMult);
      necklaceHpPct = necklaceDmgPct;
      necklaceDefPct = necklaceDmgPct;
      const nTier = String(nk.tier || '').toLowerCase();
      if (nTier.includes('thượng cổ')) {
        critDamageMultiplier = Math.max(critDamageMultiplier, 3.0);
        necklaceCpMult += 0.35;
      } else if (nTier.includes('cổ đại')) {
        critDamageMultiplier = Math.max(critDamageMultiplier, 2.2);
        necklaceCpMult += 0.20;
      }
      parseSubs(nk).forEach(sub => {
        const m = String(sub).match(/\+(\d+)%/);
        const val = m ? parseInt(m[1], 10) : 20;
        const sLow = String(sub).toLowerCase();
        if (sLow.includes('st chí mạng') || sLow.includes('st bạo kích') || sLow.includes('sát thương bạo kích') || sLow.includes('sát thương chí mạng')) {
          critDamageMultiplier += val / 100.0;
        } else if (sLow.includes('chí mạng') || sLow.includes('bạo kích') || sLow.includes('crit')) {
          gearCritChanceBonus += val / 100.0;
        } else if (sLow.includes('xuyên giáp') || sLow.includes('phá giáp')) {
          necklaceDmgPct += val;
          armorPenPct += val / 100.0;
        } else if (sLow.includes('lực chiến cp')) {
          necklaceCpMult += val / 100.0;
        } else {
          necklaceDmgPct += val;
        }
      });
    }

    // 6. RING
    let ringDmgPct = 0;
    let ringHpPct = 0;
    let ringDefPct = 0;
    let ringSkillProcRate = 0.001;
    const rg = p.ring || p.boss_ring;
    if (rg && rg.name) {
      const rStats = getRingStats(rg);
      const rStarMult = getRingStarMult(rg.stars);
      const rStep = Number(rg.tier_step || rg.step || 0) || 0;
      const rBasePct = Number(rg.base_dmg_percent || rStats.baseDmgPercent || (String(rg.tier || '').toLowerCase().includes('thượng cổ') ? 150 : 30));
      ringDmgPct = Math.round(rBasePct * rStarMult) + (rStep * 1000);
      ringHpPct = ringDmgPct;
      ringDefPct = ringDmgPct;
      ringSkillProcRate = Number(rg.skill_proc_rate || (rg.skill_level ? rg.skill_level * 0.05 : 0.5));
      const rTier = String(rg.tier || '').toLowerCase();
      if (rTier.includes('thượng cổ')) ringCpMult += 0.50;
      else if (rTier.includes('cổ đại')) ringCpMult += 0.30;
      else if (rTier.includes('tối thượng')) ringCpMult += 0.20;

      parseSubs(rg).forEach(sub => {
        const m = String(sub).match(/\+(\d+)%/);
        const val = m ? parseInt(m[1], 10) : 20;
        const sLow = String(sub).toLowerCase();
        if (sLow.includes('st chí mạng') || sLow.includes('st bạo kích') || sLow.includes('sát thương bạo kích') || sLow.includes('sát thương chí mạng')) {
          critDamageMultiplier += val / 100.0;
        } else if (sLow.includes('chí mạng') || sLow.includes('bạo kích') || sLow.includes('crit')) {
          gearCritChanceBonus += val / 100.0;
        } else if (sLow.includes('xuyên giáp') || sLow.includes('phá giáp')) {
          ringDmgPct += val;
          armorPenPct += val / 100.0;
        } else if (sLow.includes('lực chiến cp')) {
          ringCpMult += val / 100.0;
        } else if (!sLow.includes('sinh lực') && !sLow.includes('hp') && !sLow.includes('phòng thủ') && !sLow.includes('def') && !sLow.includes('kháng')) {
          ringDmgPct += val;
        }
      });
    }

    // 7. SHOES (Bảo Vật Đôi Giày)
    let totalAgility = 80;
    let shoeBonusPct = 0.0;
    const sh = p.shoes || p.boss_shoes;
    if (sh && sh.name) {
      const sPlus = Number(sh.plus || 0);
      const shBaseAgi = Number(sh.base_agility || (String(sh.tier || '').toLowerCase().includes('huyền thoại') ? 300 : 80));
      parseSubs(sh).forEach(sub => {
        const m = String(sub).match(/\+(\d+)%/);
        if (m) shoeBonusPct += parseFloat(m[1]);
      });
      const agiPlusMult = getPlusMult(sPlus);
      const sStepMult = getStepMult(sh);
      totalAgility = Math.round(shBaseAgi * agiPlusMult * (1.0 + (shoeBonusPct / 100.0)) * sStepMult);
    }

    // 8. HAT (Bảo Vật Nón)
    const ht = p.hat || p.boss_hat;
    if (ht && ht.name) {
      const hPlus = Number(ht.plus || 0);
      const basePen = Number(ht.base_armor_pen_pct || 300.0);
      armorPenPct += (basePen / 100.0) * getPlusMult(hPlus);
      hatCpMult += 0.50;
      parseSubs(ht).forEach(sub => {
        const m = String(sub).match(/\+(\d+)%/);
        const val = m ? parseInt(m[1], 10) : 20;
        const sLow = String(sub).toLowerCase();
        if (sLow.includes('st chí mạng') || sLow.includes('st bạo kích') || sLow.includes('sát thương bạo kích') || sLow.includes('sát thương chí mạng')) {
          critDamageMultiplier += val / 100.0;
        } else if (sLow.includes('chí mạng') || sLow.includes('bạo kích') || sLow.includes('crit')) {
          gearCritChanceBonus += val / 100.0;
        } else if (sLow.includes('xuyên giáp') || sLow.includes('phá giáp')) {
          gearDmgPctBonus += val;
          armorPenPct += val / 100.0;
        } else {
          gearDmgPctBonus += val;
        }
      });
    }

    // 9. SET BONUSES
    let setAtkPct = 0.0;
    let setHpPct = 0.0;
    let setDefPct = 0.0;
    let setCritDmgPct = 0.0;
    let allStatsBonus = 0.0;

    const slots6 = [w, a, pn, nk, rg, pt];
    const tcCount = slots6.filter(it => it && String(it.tier || '').toLowerCase().includes('thượng cổ')).length;
    if (tcCount >= 6) {
      setAtkPct = 0.90;
      setHpPct = 2.80;
      setDefPct = 1.80;
      setCritDmgPct = 2.20;
      allStatsBonus = 0.60;
    } else if (tcCount >= 4) {
      setAtkPct = 0.50;
      setHpPct = 1.60;
      setDefPct = 1.10;
    } else if (tcCount >= 2) {
      setHpPct = 0.75;
      setDefPct = 0.50;
    }
    critDamageMultiplier += setCritDmgPct;

    // 10. CÔNG THỨC SÁT THƯƠNG BUFF MỚI (ADDITIVE)
    const rawGearDmg = weaponDmg + armorDmg + petDmg;
    const totalDmgPct = (gearDmgPctBonus / 100.0)
      + (necklaceDmgPct / 100.0)
      + (ringDmgPct / 100.0)
      + setAtkPct
      + allStatsBonus;

    const totalGearMultiplier = 1.0 + totalDmgPct;
    const effectiveGearDmg = rawGearDmg * totalGearMultiplier;
    let totalAttack = baseUserDmg + Math.round(effectiveGearDmg);
    if (p.has_buff) totalAttack *= 2;

    // 11. CRIT & CRIT DMG
    const rawCritChance = 0.15 + petCritBonus + gearCritChanceBonus;
    const effectiveCritChance = Math.min(0.95, Math.max(0.05, rawCritChance));
    const rawCritPct = Math.round(rawCritChance * 1000) / 10;
    const effectiveCritPct = Math.round(effectiveCritChance * 1000) / 10;
    const critTotalPct = Math.round(critDamageMultiplier * 100);

    // 12. XUYÊN GIÁP
    const effectiveArmorPen = Math.min(0.70, Math.max(0.0, armorPenPct));
    const armorPenDisplay = (Math.round(effectiveArmorPen * 1000) / 10).toFixed(1);

    // 13. HP & DEF
    const totalHpBonusPct = (extraGearHpPct / 100.0) + (pantsHpPct / 100.0) + (necklaceHpPct / 100.0) + (ringHpPct / 100.0) + setHpPct + allStatsBonus;
    const totalDefBonusPct = (extraGearDefPct / 100.0) + (pantsDefPct / 100.0) + (necklaceDefPct / 100.0) + (ringDefPct / 100.0) + setDefPct + allStatsBonus;
    const rawHp = baseUserHp + armorHp + pantsHp + petHp;
    const rawDef = armorDef + pantsDef + petDef;
    const maxHp = Number(p.max_hp !== undefined && p.max_hp > 0 ? p.max_hp : Math.round(rawHp * (1.0 + totalHpBonusPct)));
    const totalDef = Number(p.total_def !== undefined && p.total_def > 0 ? p.total_def : Math.round(rawDef * (1.0 + totalDefBonusPct)));
    const currentHp = Number(p.current_hp !== undefined ? p.current_hp : maxHp);
    const hpPct = Math.min(100, Math.max(0, (currentHp / Math.max(1, maxHp)) * 100));

    // Giảm ST
    const effectiveGearReducPct = Math.min(80.0, Math.round(rawGearDmgReduc * 1000) / 10);
    const rawGearReducPct = (Math.round(rawGearDmgReduc * 1000) / 10).toFixed(1);

    // Kháng chí mạng
    const effectiveCritResPct = Math.min(95.0, Math.round(rawCritResPct * 1000) / 10);
    const rawCritResPctDisplay = (Math.round(rawCritResPct * 1000) / 10).toFixed(1);

    // Tốc độ & Né đòn
    const dodgeRate = totalAgility > 0 ? Math.min(0.60, totalAgility / (totalAgility + 800.0)) : 0.0;
    const dodgePct = (Math.round(dodgeRate * 1000) / 10).toFixed(1);

    // 14. LỰC CHIẾN (CP)
    const cpBonusMult = 1.0
      + Math.max(0.0, necklaceCpMult - 1.0)
      + Math.max(0.0, armorCpMult - 1.0)
      + Math.max(0.0, ringCpMult - 1.0)
      + Math.max(0.0, hatCpMult - 1.0)
      + gearCpMult;
    const atkCp = Math.round(totalAttack * (1.0 + effectiveCritChance) * cpBonusMult) + petLevelCp;
    const critResCpMult = 1.0 + (effectiveCritResPct / 100.0);
    const defCp = Math.round((maxHp * 0.5 + totalDef * 3.0) * critResCpMult);
    const agiCp = Math.round(totalAgility * 6.0);
    const calculatedCp = atkCp + defCp + agiCp;
    const displayCp = (p.cp && Number(p.cp) > 0) ? Number(p.cp) : calculatedCp;

    return {
      totalAttack,
      displayCp,
      calculatedCp,
      maxHp,
      currentHp,
      hpPct,
      totalDef,
      rawGearReducPct,
      effectiveGearReducPct,
      rawCritPct,
      effectiveCritPct,
      critDamageMultiplier,
      critTotalPct,
      armorPenDisplay,
      rawCritResPctDisplay,
      effectiveCritResPct,
      totalAgility,
      dodgePct,
      ringSkillProcRate
    };
  };

  const showItemTooltip = (item, e, customCat, isPinned = false) => {
    if (!item) return;
    if (hideTooltipTimerRef.current) clearTimeout(hideTooltipTimerRef.current);
    const cat = customCat || getCategoryOfItem(item);
    const clientX = e?.clientX ?? (e?.touches?.[0]?.clientX || (typeof window !== 'undefined' ? window.innerWidth / 2 : 200));
    const clientY = e?.clientY ?? (e?.touches?.[0]?.clientY || (typeof window !== 'undefined' ? window.innerHeight / 2 : 200));
    const pos = calculateTooltipPosition(clientX, clientY);

    setActiveItemTooltip({
      item,
      category: cat,
      x: pos.x,
      topStyle: pos.topStyle,
      bottomStyle: pos.bottomStyle,
      isAbove: pos.isAbove,
      maxHeight: pos.maxHeight,
      isPinned
    });
  };

  const updateItemTooltipPos = (e) => {
    if (!activeItemTooltip || activeItemTooltip.isPinned) return;
    const clientX = e?.clientX;
    const clientY = e?.clientY;
    if (clientX == null || clientY == null) return;
    const pos = calculateTooltipPosition(clientX, clientY);
    setActiveItemTooltip(prev => prev ? {
      ...prev,
      x: pos.x,
      topStyle: pos.topStyle,
      bottomStyle: pos.bottomStyle,
      isAbove: pos.isAbove,
      maxHeight: pos.maxHeight
    } : null);
  };

  const hideItemTooltip = () => {
    if (activeItemTooltip && activeItemTooltip.isPinned) return;
    if (hideTooltipTimerRef.current) clearTimeout(hideTooltipTimerRef.current);
    hideTooltipTimerRef.current = setTimeout(() => {
      setActiveItemTooltip(null);
    }, 140);
  };

  // --- HÀM BẤM TRỰC TIẾP VÀO Ô ĐỒ ĐỂ GHIM / MỞ POPUP CHI TIẾT ---
  const handleItemCardClick = (item, e, customCat) => {
    if (e && e.stopPropagation) e.stopPropagation();
    if (!item) return;

    // Nếu popup đang mở và đang ghim (pinned) chính món này -> bấm lần nữa để đóng (toggle)
    if (activeItemTooltip && activeItemTooltip.isPinned && (
      (activeItemTooltip.item?.id && item.id && activeItemTooltip.item?.id === item.id) ||
      (activeItemTooltip.item?.name && activeItemTooltip.item?.name === item.name)
    )) {
      setActiveItemTooltip(null);
      return;
    }

    // Mở và ghim popup chi tiết (isPinned = true)
    showItemTooltip(item, e, customCat, true);
  };

  // Tự động đóng popup đã ghim khi bấm ra ngoài khoảng trống
  useEffect(() => {
    if (!activeItemTooltip || !activeItemTooltip.isPinned) return;
    const handleOutsideClick = (e) => {
      const tooltipEl = document.getElementById('active-item-tooltip-popup');
      if (tooltipEl && tooltipEl.contains(e.target)) return;
      setActiveItemTooltip(null);
    };

    const timer = setTimeout(() => {
      window.addEventListener('click', handleOutsideClick);
      window.addEventListener('touchstart', handleOutsideClick);
    }, 60);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('click', handleOutsideClick);
      window.removeEventListener('touchstart', handleOutsideClick);
    };
  }, [activeItemTooltip]);

  // --- RENDER POPUP CHI TIẾT VẬT PHẨM (TOOLTIP / HOVER CARD) ---
  const renderItemDetailedTooltip = () => {
    if (!activeItemTooltip || !activeItemTooltip.item) return null;
    const { item, category: rawCat, x, topStyle, bottomStyle, maxHeight: activeMaxH, isPinned } = activeItemTooltip;
    const category = rawCat || getCategoryOfItem(item);
    const tier = getBossTierStyle(item.tier);
    const isMaterial = category === 'material';
    const starsCount = Math.max(1, Math.min(5, Number(item.stars || 1)));
    const plusVal = Number(item.plus || 0);

    const itemName = String(item.name || '').trim();
    const lowerName = itemName.toLowerCase();
    const itemId = String(item.id || '').toLowerCase();
    const isShoes = (category === 'shoes') || String(item.category || '').toLowerCase() === 'shoes' || lowerName.includes('giày');
    const isHat = (category === 'hat') || String(item.category || '').toLowerCase() === 'hat' || lowerName.includes('nón') || lowerName.includes('mũ');

    // DÀNH CHO NGUYÊN LIỆU (MATERIAL)
    let matInfo = null;
    if (isMaterial) {
      if (itemId === 'item_essence_stone' || lowerName.includes('tinh hoa') || lowerName.includes('essence')) {
        matInfo = {
          title: 'Đá Tinh Hoa Thần Binh',
          badge: 'ĐÁ THƯỢNG CỔ',
          badgeColor: '#ff00ff',
          badgeBg: 'rgba(255, 0, 255, 0.15)',
          badgeBorder: '#ff00ff',
          icon: '💎',
          purpose: [
            'Nâng cấp Level Kỹ Năng Nhẫn Thần Binh (từ Lv.1 lên tối đa Lv.9 tối thượng).',
            'Tăng vọt tỉ lệ phát động đòn đánh chém % Máu Tối Đa Boss (từ 0.2% lên đến 50.0% HP Boss mỗi đòn đánh!).',
            'Gia tăng chỉ số Lực Chiến (CP) toàn diện và kích hoạt hiệu ứng chém Boss màu Thần Binh trên Overlay live stream.'
          ],
          howToUse: [
            'Dùng lệnh [/cuonghoa mon_do:✨ Kỹ Năng Nhẫn] hoặc [mcuonghoa nhan skill] trên Discord/TikTok.',
            'Cơ chế Bảo Hiểm Pity: Không bao giờ bị rớt cấp kỹ năng khi thất bại. Xịt càng nhiều lần thì lần sau tỉ lệ thành công càng tăng (đạt 100% khi đủ mốc).',
            'Có thể bấm nút [Treo Đấu Giá] ở Túi Đồ để bán lấy Xu từ người chơi khác.'
          ],
          whereToGet: 'Săn Boss Thế Giới Lv50+ / Mở Rương Hoàng Kim / Mua tại Shop Xu (/shop) / Mua lại trên Sàn Đấu Giá.'
        };
      } else if (itemId === 'item_ring_crystal' || lowerName.includes('tinh thể') || lowerName.includes('crystal')) {
        matInfo = {
          title: 'Tinh Thể Cường Hóa',
          badge: 'ĐÁ THƯỢNG CỔ',
          badgeColor: '#ff00ff',
          badgeBg: 'rgba(255, 0, 255, 0.15)',
          badgeBorder: '#ff00ff',
          icon: '🔮',
          purpose: [
            'Cường hóa nâng Sao cho Nhẫn Thần Binh (từ 1⭐ lên tối đa 5⭐).',
            'Đột phá Bậc Nhẫn lên phẩm cấp cao hơn: Thường ➔ Hiếm ➔ Sử Thi ➔ Thần Thoại ➔ Tối Thượng ➔ Thượng Cổ.',
            'Nhân bội % Sát Thương Toàn Bộ của Nhẫn và mở khóa thêm các dòng thuộc tính ẩn (Sub-stats).'
          ],
          howToUse: [
            'Gõ lệnh [/dap nhan] trên livestream TikTok khi đang đeo Nhẫn Thần Binh.',
            'Hệ thống tự động ưu tiên tiêu Tinh Thể trong túi đồ (hoặc dùng nhẫn trùng cùng loại thay thế).',
            'Nếu thiếu Tinh Thể, có thể quy đổi trực tiếp 20 Xu = 1 Tinh Thể.',
            'Có thể treo bán lấy Xu trên Sàn Đấu Giá cho người chơi khác.'
          ],
          whereToGet: 'Rơi từ Boss Thế Giới / Mở Rương Boss & Hoàng Kim / Mua tại Shop Xu (/shop 20 xu) / Mua trên Sàn Đấu Giá.'
        };
      } else if (itemId === 'royal_chest' || lowerName.includes('hoàng kim') || lowerName.includes('royal')) {
        matInfo = {
          title: 'Rương Hoàng Kim',
          badge: 'RƯƠNG BÁU VẬT THẦN THOẠI',
          badgeColor: '#facc15',
          badgeBg: 'rgba(250, 204, 21, 0.15)',
          badgeBorder: '#eab308',
          icon: '👑',
          purpose: [
            'Mở nhận các trang bị cực phẩm Thần Thoại & Tối Thượng (Vũ Khí, Áo Giáp, Dây Chuyền, Nhẫn, Linh Thú).',
            'Cơ hội nhận Đá Tinh Hoa, Tinh Thể Cường Hóa, Lượng lớn Xu và Lượt Đánh Boss tích lũy.'
          ],
          howToUse: [
            'Mở trực tiếp trên Website ở mục Rương Báu hoặc gõ lệnh [/mohop] trên livestream TikTok.',
            'Có thể mở lẻ từng rương hoặc mở nhiều rương cùng lúc để gom trang bị khủng.'
          ],
          whereToGet: 'Nạp Gói Ưu Đãi Chiến Thần trên web / Đạt Top Donate / Thưởng sự kiện Boss.'
        };
      } else if (itemId === 'boss_chest' || lowerName.includes('rương boss') || lowerName.includes('rương')) {
        matInfo = {
          title: 'Rương Chiến Lợi Phẩm Boss',
          badge: 'RƯƠNG CHIẾN LỢI PHẨM',
          badgeColor: '#fb923c',
          badgeBg: 'rgba(251, 146, 60, 0.15)',
          badgeBorder: '#f97316',
          icon: '📦',
          purpose: [
            'Mở nhận trang bị ngẫu nhiên (từ Thường đến Sử Thi) để tăng lực chiến hoặc làm phôi ghép sao.',
            'Nhận Xu và Lượt đánh miễn phí để tiếp tục săn Boss.'
          ],
          howToUse: [
            'Mở ngay trên Website hoặc gõ lệnh [/mohop] trên live TikTok.'
          ],
          whereToGet: 'Tiêu diệt Boss Thế Giới trên livestream / Thưởng mốc sát thương Boss.'
        };
      } else {
        matInfo = {
          title: itemName || 'Nguyên Liệu Đặc Biệt',
          badge: 'NGUYÊN LIỆU VẬT PHẨM',
          badgeColor: '#38bdf8',
          badgeBg: 'rgba(56, 189, 248, 0.15)',
          badgeBorder: '#0284c7',
          icon: '💎',
          purpose: [
            'Vật phẩm hỗ trợ nâng cấp sức mạnh, cường hóa trang bị hoặc tham gia tính năng đặc biệt.',
            'Có thể lưu giữ trong Túi Đồ hoặc niêm yết bán lấy Xu trên Sàn Đấu Giá.'
          ],
          howToUse: [
            'Sử dụng theo các lệnh tương ứng trên livestream TikTok hoặc quản lý tại Túi Đồ.',
            'Bấm [Treo Đấu Giá] để bán lại cho người chơi khác kiếm Xu.'
          ],
          whereToGet: 'Săn Boss / Sự Kiện / Sàn Đấu Giá.'
        };
      }
    }

    // DÀNH CHO TRANG BỊ (EQUIPMENT)
    const armorStats = getArmorStats(item);
    const pantsStats = getPantsStats(item);
    const necklaceStats = getNecklaceStats(item);
    const ringStats = getRingStats(item);
    const petStats = getPetStats(item);
    const weaponStats = getWeaponStats(item);

    const starMultMath = Math.pow(2, Math.max(0, starsCount - 1));
    const totalEstHp = Math.round(armorStats.baseHp * (1 + 0.25 * plusVal) * starMultMath);
    const totalEstDef = Math.round(armorStats.baseDef * (1 + 0.25 * plusVal) * starMultMath);
    const estDmgReduc = Math.min(80, Math.round((totalEstDef / (totalEstDef + 2500)) * 100));

    const totalEstPantsHp = Math.round(pantsStats.baseHp * (1 + 0.25 * plusVal) * starMultMath);
    const totalEstPantsDef = Math.round(pantsStats.baseDef * (1 + 0.25 * plusVal) * starMultMath);
    const estPantsDmgReduc = Math.min(80, Math.round((totalEstPantsDef / (totalEstPantsDef + 2500)) * 100));

    const baseDmg = weaponStats.baseDmg;
    const plusBonus = Math.round(baseDmg * plusVal * 0.25);
    const totalBasePlus = baseDmg + plusBonus;
    const starMult = (starsCount === 5 ? 2.5 : (starsCount === 4 ? 2.0 : (starsCount === 3 ? 1.6 : (starsCount === 2 ? 1.3 : 1.0))));
    const totalEstDmg = Math.round(totalBasePlus * starMult);
    const petDisp = (category === 'pet') ? (getPetDisplay(item) || {}) : {};
    const bonusDmg = Number(petDisp.dmg ?? petStats.bonusDmg);
    const petHp = Number(petDisp.hp ?? petStats.baseHp);
    const petDef = Number(petDisp.def ?? petStats.baseDef);
    const critRatePct = Number(petDisp.critPct ?? Math.round(petStats.critRate * 100));
    const petCritDmgPct = Number(petDisp.critDmgPct || 0);
    const dmgPercent = necklaceStats.dmgPercent;
    const baseDmgPercent = ringStats.baseDmgPercent;
    const baseHpPercent = ringStats.baseHpPercent || baseDmgPercent;
    const baseDefPercent = ringStats.baseDefPercent || baseDmgPercent;
    const ringStarsCount = Math.max(1, Math.min(5, Number(item.stars || 1)));
    const ringStarMult = Math.pow(3, ringStarsCount - 1);
    const totalEstRingDmg = Math.round(baseDmgPercent * ringStarMult);
    const totalEstRingHp = Math.round(baseHpPercent * ringStarMult);
    const totalEstRingDef = Math.round(baseDefPercent * ringStarMult);
    const skillPct = ringStats.skillPct;
    const skillLevel = Number(item.skill_level || 0);
    const skillProcStr = getRingSkillProcStr(item);
    const petLevel = Number(item.level || 1);

    const rawSub1 = Array.isArray(item?.sub_stats) ? item.sub_stats : (typeof item?.sub_stats === 'string' ? [item.sub_stats] : []);
    const rawSub2 = Array.isArray(item?.star_sub_stats) ? item.star_sub_stats : (typeof item?.star_sub_stats === 'string' ? [item.star_sub_stats] : []);
    const allSubStats = Array.from(new Set([...rawSub1, ...rawSub2].filter(Boolean)));

    const getCatBadgeInfo = () => {
      if (category === 'weapon') return { label: 'VŨ KHÍ TẤN CÔNG', icon: '⚔️', color: '#10B981' };
      if (category === 'armor') return { label: 'ÁO GIÁP PHÒNG HỘ', icon: '🛡️', color: '#38BDF8' };
      if (category === 'pants') return { label: 'QUẦN CHIẾN BẢO HỘ', icon: '👖', color: '#10B981' };
      if (category === 'necklace') return { label: 'DÂY CHUYỀN THẦN LỰC', icon: '📿', color: '#F5A623' };
      if (category === 'ring') return { label: 'NHẪN THẦN BINH', icon: '💍', color: '#A855F7' };
      if (category === 'pet') return { label: 'LINH THÚ TRỢ CHIẾN', icon: '🐾', color: '#F43F5E' };
      if (category === 'shoes') return { label: 'GIÀY THẦN TỐC', icon: '👟', color: '#EC4899' };
      if (category === 'hat') return { label: 'BẢO VẬT NÓN', icon: '👑', color: '#F5A623' };
      return { label: 'TRANG BỊ', icon: '🛡️', color: '#38BDF8' };
    };

    const catBadge = getCatBadgeInfo();
    const maxHeight = activeMaxH || 480;

    return (
      <div
        id="active-item-tooltip-popup"
        className="fixed z-[999999] pointer-events-auto"
        style={{
          left: `${x}px`,
          top: topStyle,
          bottom: bottomStyle,
        }}
        onClick={(e) => e.stopPropagation()}
        onMouseEnter={() => {
          if (hideTooltipTimerRef.current) clearTimeout(hideTooltipTimerRef.current);
        }}
        onMouseLeave={() => {
          if (!isPinned) hideItemTooltip();
        }}
      >
        <div
          className="w-[350px] sm:w-[420px] max-w-[95vw] overflow-y-auto custom-scrollbar overscroll-contain rounded-2xl p-3.5 sm:p-4 bg-[#131720] border border-white/[0.1] border-t-2 text-[#F8FAFC] shadow-[0_20px_50px_rgba(0,0,0,0.75)] modal-enter relative"
          style={{
            borderTopColor: isMaterial ? matInfo.badgeColor : tier.color,
            maxHeight: `${maxHeight}px`
          }}
        >
          {/* Nút đóng nếu là chế độ Pinned (mobile/click) */}
          {isPinned && (
            <button
              type="button"
              onClick={() => setActiveItemTooltip(null)}
              className="w-7 h-7 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.14] text-white flex items-center justify-center transition-colors duration-150 absolute top-2.5 right-2.5 text-xs z-20 cursor-pointer"
              aria-label="Đóng"
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}

          {/* HEADER VẬT PHẨM */}
          <div className="flex items-start gap-3 pb-3 border-b border-white/[0.08]">
            {renderUniversalItemThumb(item, category, {
              sizeClass: 'w-14 h-14',
              imgSizeClass: 'w-11 h-11',
              defaultIcon: isMaterial ? matInfo.icon : catBadge.icon
            })}

            <div className="flex-1 min-w-0 pr-6">
              <div className="font-semibold text-sm text-[#FFFFFF] truncate leading-tight">
                {item.name}{plusVal > 0 ? <span className="text-[#F5A623] tabular-nums"> +{plusVal}</span> : ''}
              </div>

              <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                {isMaterial ? (
                  <>
                    <span
                      className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md border uppercase shrink-0"
                      style={{ color: tier.color, background: tier.bg, borderColor: tier.border }}
                    >
                      {tier.label}
                    </span>
                    <span className="text-[10px] font-medium text-[#CBD5E1] bg-[#12151C] border border-white/[0.08] px-1.5 py-0.5 rounded-md">
                      {matInfo.badge}
                    </span>
                    <span className="text-[10px] tabular-nums font-medium text-[#38BDF8] bg-[#12151C] border border-white/[0.08] px-1.5 py-0.5 rounded-md">
                      x{Number(item.quantity || 1).toLocaleString()} {itemId === 'item_essence_stone' || lowerName.includes('tinh hoa') ? 'Viên' : (itemId === 'item_ring_crystal' || lowerName.includes('tinh thể') ? 'Tinh Thể' : 'Cái')}
                    </span>
                  </>
                ) : (
                  <>
                    <span
                      className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md border uppercase shrink-0"
                      style={{ color: tier.color, background: tier.bg, borderColor: tier.border }}
                    >
                      {tier.label}
                    </span>
                    <span
                      className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-[#12151C] border border-white/[0.08] uppercase shrink-0"
                      style={{ color: catBadge.color }}
                    >
                      {catBadge.label}
                    </span>
                    {!isShoes && !isHat && starsCount > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] tabular-nums font-semibold text-[#F5A623] bg-[#0B0D11] border border-white/[0.09] px-1.5 py-0.5 rounded-md">
                        <Star size={10} className="fill-current" aria-hidden="true" />
                        <span>{starsCount} Sao</span>
                      </span>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          {/* NỘI DUNG CHI TIẾT */}
          {isMaterial ? (
            <div className="mt-3 space-y-2.5 text-xs">
              <div className="bg-[#12151C] border border-white/[0.08] rounded-lg p-3">
                <div className="text-[11px] font-semibold text-[#F5A623] mb-1.5">
                  Công dụng
                </div>
                <ul className="space-y-1 text-[11px] text-[#CBD5E1] leading-relaxed">
                  {matInfo.purpose.map((p, pIdx) => (
                    <li key={pIdx} className="flex items-start gap-1.5">
                      <span className="text-[#F5A623] shrink-0">•</span>
                      <span>{p}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-[#12151C] border border-white/[0.08] rounded-lg p-3">
                <div className="text-[11px] font-semibold text-[#38BDF8] mb-1.5">
                  Cách sử dụng
                </div>
                <ul className="space-y-1 text-[11px] text-[#CBD5E1] leading-relaxed">
                  {matInfo.howToUse.map((h, hIdx) => (
                    <li key={hIdx} className="flex items-start gap-1.5">
                      <span className="text-[#10B981] shrink-0">✓</span>
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="text-[11px] text-[#CBD5E1] bg-[#12151C] border border-white/[0.08] rounded-lg p-2.5 flex items-start gap-1.5">
                <span className="text-[#FFFFFF] font-medium shrink-0">Nguồn kiếm:</span>
                <span>{matInfo.whereToGet}</span>
              </div>
            </div>
          ) : (
            <div className="mt-3 space-y-2.5 text-xs">
              {/* CHỈ SỐ CHÍNH */}
              <div className="bg-[#12151C] border border-white/[0.08] rounded-lg p-3">
                <div className="text-[11px] font-semibold text-[#10B981] mb-2">
                  Thông số chiến đấu
                </div>

                <div className="divide-y divide-white/[0.06] text-[11px] tabular-nums">
                  {category === 'weapon' && (
                    <>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-[#CBD5E1] font-sans">Sát thương gốc (Base DMG)</span>
                        <span className="font-semibold text-[#FFFFFF]">+{baseDmg.toLocaleString()} DMG</span>
                      </div>
                      {plusVal > 0 && (
                        <div className="flex justify-between items-center py-1">
                          <span className="text-[#F5A623] font-sans">Cường hóa (+{plusVal})</span>
                          <span className="font-semibold text-[#F5A623]">+{plusBonus.toLocaleString()} DMG (+{plusVal * 25}%)</span>
                        </div>
                      )}
                      <div className="flex justify-between items-center py-1">
                        <span className="text-[#CBD5E1] font-sans">Hệ số Sao ({starsCount} Sao)</span>
                        <span className="font-semibold text-[#FFFFFF]">x{starMult.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between items-center pt-1.5">
                        <span className="text-[#10B981] font-sans font-semibold">Tổng sát thương dự tính</span>
                        <span className="font-semibold text-[#10B981]">+{totalEstDmg.toLocaleString()} DMG</span>
                      </div>
                    </>
                  )}

                  {category === 'armor' && (
                    <>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-[#CBD5E1] font-sans">Sinh lực gốc</span>
                        <span className="font-semibold text-[#10B981]">+{armorStats.baseHp.toLocaleString()} HP</span>
                      </div>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-[#CBD5E1] font-sans">Phòng thủ gốc</span>
                        <span className="font-semibold text-[#38BDF8]">+{armorStats.baseDef.toLocaleString()} DEF</span>
                      </div>
                      {plusVal > 0 && (
                        <div className="flex justify-between items-center py-1">
                          <span className="text-[#F5A623] font-sans">Cường hóa (+{plusVal})</span>
                          <span className="font-semibold text-[#F5A623]">+{plusVal * 25}% HP · +{plusVal * 20}% DEF</span>
                        </div>
                      )}
                      <div className="flex justify-between items-center py-1">
                        <span className="text-[#CBD5E1] font-sans">Hệ số Sao ({starsCount} Sao)</span>
                        <span className="font-semibold text-[#FFFFFF]">x{starMultMath}</span>
                      </div>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-[#10B981] font-sans font-semibold">Tổng sinh lực (HP)</span>
                        <span className="font-semibold text-[#10B981]">+{totalEstHp.toLocaleString()} HP</span>
                      </div>
                      <div className="flex justify-between items-center pt-1.5">
                        <span className="text-[#38BDF8] font-sans font-semibold">Tổng phòng thủ (DEF)</span>
                        <span className="font-semibold text-[#38BDF8]">+{totalEstDef.toLocaleString()} DEF (~{estDmgReduc}%)</span>
                      </div>
                    </>
                  )}

                  {category === 'pants' && (
                    <>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-[#10B981] font-sans font-semibold">Tăng % Máu</span>
                        <span className="font-semibold text-[#10B981]">+{pantsStats.hpPercent}% HP</span>
                      </div>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-[#38BDF8] font-sans font-semibold">Tăng % Thủ</span>
                        <span className="font-semibold text-[#38BDF8]">+{pantsStats.defPercent}% DEF</span>
                      </div>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-[#CBD5E1] font-sans">Sinh lực gốc</span>
                        <span className="font-semibold text-[#FFFFFF]">+{pantsStats.baseHp.toLocaleString()} HP</span>
                      </div>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-[#CBD5E1] font-sans">Phòng thủ gốc</span>
                        <span className="font-semibold text-[#FFFFFF]">+{pantsStats.baseDef.toLocaleString()} DEF</span>
                      </div>
                      {plusVal > 0 && (
                        <div className="flex justify-between items-center py-1">
                          <span className="text-[#F5A623] font-sans">Cường hóa (+{plusVal})</span>
                          <span className="font-semibold text-[#F5A623]">+{plusVal * 25}% HP · +{plusVal * 20}% DEF</span>
                        </div>
                      )}
                      <div className="flex justify-between items-center py-1">
                        <span className="text-[#10B981] font-sans font-semibold">Tổng HP thêm</span>
                        <span className="font-semibold text-[#10B981]">+{totalEstPantsHp.toLocaleString()} HP</span>
                      </div>
                      <div className="flex justify-between items-center pt-1.5">
                        <span className="text-[#38BDF8] font-sans font-semibold">Tổng DEF thêm</span>
                        <span className="font-semibold text-[#38BDF8]">+{totalEstPantsDef.toLocaleString()} DEF (~{estPantsDmgReduc}%)</span>
                      </div>
                    </>
                  )}

                  {category === 'necklace' && (
                    <>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-[#CBD5E1] font-sans">Khuếch đại sát thương</span>
                        <span className="font-semibold text-[#F5A623]">+{dmgPercent}% DMG</span>
                      </div>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-[#CBD5E1] font-sans">Hiệu quả Sao ({starsCount} Sao)</span>
                        <span className="font-semibold text-[#FFFFFF]">x{starMult.toFixed(2)}</span>
                      </div>
                      <div className="text-[10.5px] font-sans text-[#94A3B8] pt-1.5">
                        Tăng trực tiếp phần trăm sát thương cho tất cả các đòn đánh Boss.
                      </div>
                    </>
                  )}

                  {category === 'ring' && (
                    <>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-[#CBD5E1] font-sans">Chỉ số gốc (1 Sao)</span>
                        <span className="font-semibold text-[#FFFFFF]">+{baseDmgPercent}% DMG · +{baseHpPercent}% HP · +{baseDefPercent}% DEF</span>
                      </div>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-[#CBD5E1] font-sans">Hệ số Sao ({ringStarsCount} Sao)</span>
                        <span className="font-semibold text-[#F5A623]">x{ringStarMult} (x3/sao)</span>
                      </div>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-[#CBD5E1] font-sans">Tổng Sát Thương</span>
                        <span className="font-semibold text-[#F5A623]">+{totalEstRingDmg.toLocaleString()}% DMG</span>
                      </div>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-[#CBD5E1] font-sans">Tổng Sinh Lực</span>
                        <span className="font-semibold text-[#10B981]">+{totalEstRingHp.toLocaleString()}% HP</span>
                      </div>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-[#CBD5E1] font-sans">Tổng Phòng Thủ</span>
                        <span className="font-semibold text-[#38BDF8]">+{totalEstRingDef.toLocaleString()}% DEF</span>
                      </div>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-[#CBD5E1] font-sans">Tuyệt kỹ rút máu Boss</span>
                        <span className="font-semibold text-[#F43F5E]">Rút {skillPct}% HP tối đa</span>
                      </div>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-[#CBD5E1] font-sans">Kỹ năng &amp; Tỉ lệ</span>
                        <span className="font-semibold text-[#F5A623]">Lv.{skillLevel}/9 ({skillProcStr})</span>
                      </div>
                      <div className="flex justify-between items-center pt-1.5">
                        <span className="text-[#CBD5E1] font-sans">Giới hạn sát thương (Cap)</span>
                        <span className="font-semibold text-[#FFFFFF]">x{item.cap_mult || 100} ST gốc</span>
                      </div>
                    </>
                  )}

                  {category === 'pet' && (
                    <>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-[#CBD5E1] font-sans">Sát thương Linh Thú</span>
                        <span className="font-semibold text-[#F5A623]">+{bonusDmg.toLocaleString()} DMG</span>
                      </div>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-[#CBD5E1] font-sans">Sinh lực Linh Thú</span>
                        <span className="font-semibold text-[#10B981]">+{petHp.toLocaleString()} HP</span>
                      </div>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-[#CBD5E1] font-sans">Phòng thủ Linh Thú</span>
                        <span className="font-semibold text-[#38BDF8]">+{petDef.toLocaleString()} DEF</span>
                      </div>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-[#CBD5E1] font-sans">Cấp độ Linh Thú</span>
                        <span className="font-semibold text-[#FFFFFF]">{petLevel >= 100 ? 'MAX' : `Cấp ${petLevel} / 100`}</span>
                      </div>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-[#CBD5E1] font-sans">Tỉ lệ Chí Mạng</span>
                        <span className="font-semibold text-[#F5A623]">+{critRatePct}% Crit</span>
                      </div>
                      {petCritDmgPct > 0 && (
                        <div className="flex justify-between items-center pt-1.5">
                          <span className="text-[#CBD5E1] font-sans">ST Chí Mạng</span>
                          <span className="font-semibold text-[#F43F5E]">+{petCritDmgPct.toLocaleString()}%</span>
                        </div>
                      )}
                    </>
                  )}

                  {category === 'shoes' && (() => {
                    const agi = Number(item.agility || item.base_agility || 300);
                    return (
                      <>
                        <div className="flex justify-between items-center py-1">
                          <span className="text-[#CBD5E1] font-sans">Tốc độ đánh Boss</span>
                          <span className="font-semibold text-[#38BDF8]">+{agi.toLocaleString()} Tốc Độ</span>
                        </div>
                        <div className="text-[10.5px] font-sans text-[#94A3B8] pt-1.5">
                          Tăng tốc độ xuất chiêu và tỷ lệ né đòn khi săn Boss Thế Giới.
                        </div>
                      </>
                    );
                  })()}

                  {category === 'hat' && (() => {
                    const hPlus = Number(item.plus || 0);
                    const hEnhMult = 1.0 + 0.25 * hPlus;
                    const basePen = Number(item.base_armor_pen_pct || 300);
                    const baseReduc = Number(item.base_dmg_reduction_pct || 300);
                    const baseDefPct = Number(item.base_def_pct || 3000);
                    const totPen = Math.round(basePen * hEnhMult);
                    const totReduc = Math.round(baseReduc * hEnhMult);
                    const totDefPct = Math.round(baseDefPct * hEnhMult);
                    const hSkillLvl = Number(item.skill_level || 0) || (item.tier?.toLowerCase().includes('huyền thoại') ? 1 : 0);
                    const hSkillProc = Number(item.skill_proc_rate || 0) || (item.tier?.toLowerCase().includes('huyền thoại') ? 0.01 : 0);
                    const hSkillPct = Math.round(hSkillProc * 100);
                    return (
                      <>
                        <div className="flex justify-between items-center py-1">
                          <span className="text-[#CBD5E1] font-sans">Xuyên Giáp &amp; Giảm ST</span>
                          <span className="font-semibold text-[#FFFFFF]">+{totPen.toLocaleString()}% / +{totReduc.toLocaleString()}%</span>
                        </div>
                        <div className="flex justify-between items-center py-1">
                          <span className="text-[#CBD5E1] font-sans">Tăng Phòng Thủ (DEF)</span>
                          <span className="font-semibold text-[#38BDF8]">+{totDefPct.toLocaleString()}% DEF</span>
                        </div>
                        {(hSkillPct > 0 || hSkillLvl > 0) && (
                          <div className="flex justify-between items-center pt-1.5">
                            <span className="text-[#CBD5E1] font-sans">Kỹ năng Miễn Nhiễm</span>
                            <span className="font-semibold text-[#F5A623]">Lv.{hSkillLvl || 1} ({hSkillPct || 1}%)</span>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* DÒNG THUỘC TÍNH PHỤ */}
              <div className="bg-[#12151C] border border-white/[0.08] rounded-lg p-3">
                <div className="text-[11px] font-semibold text-[#FFFFFF] flex items-center justify-between mb-1.5">
                  <span>Thuộc tính phụ &amp; Dòng sao</span>
                  <span className="text-[10px] tabular-nums text-[#94A3B8]">{allSubStats.length} dòng</span>
                </div>

                {allSubStats.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {allSubStats.map((sub, sIdx) => {
                      const cleanSub = formatSubStatText(sub);
                      return (
                        <span
                          key={sIdx}
                          className="text-[10.5px] font-medium text-[#FFFFFF] bg-[#171A21] border border-white/[0.08] px-2 py-0.5 rounded-md"
                        >
                          {cleanSub}
                        </span>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-[11px] text-[#94A3B8]">
                    Chưa mở khóa dòng phụ. Nâng sao hoặc đột phá bậc để mở khóa thêm thuộc tính.
                  </div>
                )}
              </div>

              {/* HIỆU ỨNG BỘ TRANG BỊ */}
              {(() => {
                const setInfo = getItemSetInfo(item);
                if (!setInfo) return null;
                const { equippedCount, equippedSlots } = getEquippedSetStatus(setInfo.setKey, bossPlayerSummary);
                const totalPieces = setInfo.pieces.length;
                const isSetFull = equippedCount >= totalPieces;

                return (
                  <div className="bg-[#12151C] border border-white/[0.08] rounded-lg p-3">
                    <div className="flex items-center justify-between pb-1.5 border-b border-white/[0.08] mb-2">
                      <span className="font-semibold text-[11px]" style={{ color: setInfo.color }}>
                        {setInfo.name}
                      </span>
                      <span className={`text-[10px] tabular-nums font-semibold px-1.5 py-0.5 rounded-md border ${
                        equippedCount >= 2
                          ? 'bg-[#F5A623]/10 border-[#F5A623]/30 text-[#F5A623]'
                          : 'bg-[#171A21] border-white/[0.08] text-[#CBD5E1]'
                      }`}>
                        {equippedCount}/{totalPieces} món
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5 mb-2.5">
                      {setInfo.pieces.map((piece, pIdx) => {
                        const isEquipped = equippedSlots.some(s => s.slot === piece.slot);
                        return (
                          <span
                            key={pIdx}
                            className={`text-[10px] font-medium px-2 py-0.5 rounded-md flex items-center gap-1 ${
                              isEquipped
                                ? 'bg-[#1F242E] border border-white/[0.16] text-[#FFFFFF]'
                                : 'bg-[#171A21] border border-dashed border-white/[0.08] text-[#94A3B8]'
                            }`}
                          >
                            <span className="break-words leading-tight">{piece.name}</span>
                            {isEquipped && <span className="text-[#10B981] font-semibold shrink-0">✓</span>}
                          </span>
                        );
                      })}
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-[11px] font-medium text-[#CBD5E1] flex items-center justify-between">
                        <span>Mốc kích hoạt bộ:</span>
                        {isSetFull && <span className="text-[10px] text-[#10B981] font-semibold">Đủ trọn bộ</span>}
                      </div>

                      {setInfo.bonuses.map((bonus, bIdx) => {
                        const isUnlocked = equippedCount >= bonus.count;
                        return (
                          <div
                            key={bIdx}
                            className={`p-2 rounded-md border text-[11px] flex flex-col gap-1 ${
                              isUnlocked
                                ? 'bg-[#171A21] border-[#F5A623]/35'
                                : 'bg-[#171A21] border-dashed border-white/[0.08] text-[#94A3B8]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md border ${
                                isUnlocked
                                  ? 'bg-[#F5A623]/10 border-[#F5A623]/30 text-[#F5A623]'
                                  : 'bg-[#1F242E] border-white/[0.08] text-[#94A3B8]'
                              }`}>
                                Bộ {bonus.count} Món
                              </span>
                              <span className={`text-[10px] font-medium ${isUnlocked ? 'text-[#10B981]' : 'text-[#94A3B8]'}`}>
                                {isUnlocked ? 'Đã kích hoạt' : 'Chưa đủ'}
                              </span>
                            </div>
                            <div className="text-[11px] leading-snug break-words">
                              <span className={isUnlocked ? 'text-[#FFFFFF]' : 'text-[#94A3B8]'}>
                                {bonus.desc}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* HƯỚNG DẪN */}
              <div className="bg-[#12151C] border border-white/[0.08] rounded-lg p-3 space-y-1 text-[11px] text-[#CBD5E1]">
                <div className="font-semibold text-[#FFFFFF] mb-1">
                  Hướng dẫn sử dụng
                </div>
                <div>• Bấm <strong className="text-[#FFFFFF]">Mặc</strong> ở Túi Đồ để trang bị trực tiếp vào nhân vật.</div>
                {category === 'weapon' ? (
                  <div>• Gõ <code className="px-1 py-0.5 rounded bg-[#171A21] border border-white/[0.08] text-[#F5A623] font-mono">/dap kiem</code> trên Live TikTok hoặc Discord để cường hóa.</div>
                ) : category === 'armor' ? (
                  <div>• Gõ <code className="px-1 py-0.5 rounded bg-[#171A21] border border-white/[0.08] text-[#F5A623] font-mono">/dap giap</code> trên Live TikTok hoặc Discord để cường hóa.</div>
                ) : category === 'pants' ? (
                  <div>• Gõ <code className="px-1 py-0.5 rounded bg-[#171A21] border border-white/[0.08] text-[#10B981] font-mono">/dap quan</code> trên Live TikTok hoặc Discord để cường hóa.</div>
                ) : category === 'necklace' ? (
                  <div>• Gõ <code className="px-1 py-0.5 rounded bg-[#171A21] border border-white/[0.08] text-[#F5A623] font-mono">/dap chuyen</code> trên Live TikTok hoặc Discord để cường hóa.</div>
                ) : category === 'ring' ? (
                  <div>• Gõ <code className="px-1 py-0.5 rounded bg-[#171A21] border border-white/[0.08] text-[#F5A623] font-mono">/dap nhan</code> để tăng sao/bậc, hoặc <code className="px-1 py-0.5 rounded bg-[#171A21] border border-white/[0.08] text-[#F5A623] font-mono">/cuonghoa nhan skill</code> để nâng kỹ năng.</div>
                ) : category === 'pet' ? (
                  <div>• Gõ <code className="px-1 py-0.5 rounded bg-[#171A21] border border-white/[0.08] text-[#38BDF8] font-mono">/feed</code> trên Live TikTok hoặc Discord để cho ăn tăng cấp Linh Thú.</div>
                ) : (
                  <div>• Gõ <code className="px-1 py-0.5 rounded bg-[#171A21] border border-white/[0.08] text-[#F5A623] font-mono">/dap</code> trên Live TikTok hoặc Discord để cường hóa.</div>
                )}
                <div>• Có thể bấm <strong className="text-[#FFFFFF]">Treo bán</strong> để giao dịch lấy Xu trên Sàn Đấu Giá.</div>
              </div>
            </div>
          )}

          {/* FOOTER TIP */}
          <div className="mt-3 pt-2 border-t border-white/[0.08] flex items-center justify-between text-[10px] text-[#94A3B8]">
            <span>Mộng Thiên Huyễn</span>
            <span className="text-[#CBD5E1] tabular-nums">#{String(item.id || item.name || '').slice(-6)}</span>
          </div>
        </div>
      </div>
    );
  };

  const renderBossBody = () => {
    const isEvent1111 = event1111Now >= EVENT_1111_START_MS && event1111Now < EVENT_1111_END_MS;
    const rem1111 = Math.max(0, EVENT_1111_END_MS - event1111Now);
    const evDays = Math.floor(rem1111 / (1000 * 60 * 60 * 24));
    const evHours = Math.floor((rem1111 / (1000 * 60 * 60)) % 24);
    const evMins = Math.floor((rem1111 / (1000 * 60)) % 60);
    const evSecs = Math.floor((rem1111 / 1000) % 60);
    const hubStats = bossPlayerSummary ? calculatePlayerFullStats(bossPlayerSummary) : null;
    const isMcActive = Boolean(
      bossPlayerSummary?.monthly_card_active &&
      Number(bossPlayerSummary?.monthly_card_expires_at || 0) * 1000 > Date.now()
    );
    const mcDaysLeft = isMcActive
      ? Math.ceil((Number(bossPlayerSummary.monthly_card_expires_at) * 1000 - Date.now()) / 86400000)
      : 0;

    return (
    <div className="min-h-screen bg-[#0B0D11] text-[#F8FAFC] font-sans pb-24 md:pb-16">
      {renderNavbar()}

      <main className="w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-7 space-y-6">
        {/* BOSS HUB HEADER & ĐIỀU HƯỚNG NHÂN VẬT */}
        <section className="bg-[#131720] border border-white/[0.09] rounded-2xl overflow-hidden">
          <div className="px-4 sm:px-6 py-4 border-b border-white/[0.09] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-bold tracking-[-0.01em] text-[#F8FAFC] text-balance">
                Boss Hub Mộng Thiên Huyễn
              </h1>
              <p className="text-xs sm:text-sm text-[#CBD5E1] mt-0.5">
                Nạp gói tài nguyên tự động, quản lý túi đồ, giao dịch Chợ Xu và rèn chuyển cấp trang bị.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {currentUser && (
                <div className="bg-[#0B0D11] border border-white/[0.09] rounded-lg px-3 py-1.5 flex items-center gap-2 text-xs">
                  <span className="text-[#94A3B8]">Ví web:</span>
                  <span className="tabular-nums text-[#10B981] font-semibold">
                    {new Intl.NumberFormat('vi-VN').format(currentUser.balance || 0)}đ
                  </span>
                </div>
              )}
              <a
                href={DISCORD_INVITE_URL}
                target="_blank"
                rel="noreferrer"
                className="btn-ps-secondary-dark rounded-full min-h-[40px] px-3.5 py-1.5 text-xs"
              >
                <DiscordIcon className="w-3.5 h-3.5 text-[#5865F2] shrink-0" />
                <span>Server Discord</span>
              </a>
            </div>
          </div>

          <div className="p-4 sm:p-6">
            {bossPlayerSummary ? (
              <div className="space-y-4">
                {/* Hàng trên: Trạng thái liên kết + Danh tính + Nút liên kết bổ sung */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="relative shrink-0">
                      <img
                        src={bossPlayerSummary.avatar_url || currentUser?.avatar_url || `https://api.dicebear.com/7.x/bottts/png?seed=${encodeURIComponent(bossPlayerSummary.user_id)}`}
                        alt={bossPlayerSummary.nickname || 'Avatar'}
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = currentUser?.avatar_url || `https://api.dicebear.com/7.x/bottts/png?seed=${encodeURIComponent(bossPlayerSummary.user_id || 'player')}`;
                        }}
                        onClick={() => setShowBossProfileModal(true)}
                        className="w-14 h-14 rounded-xl border border-white/[0.14] object-cover bg-[#0B0D11] cursor-pointer"
                      />
                      <span className="absolute -bottom-1.5 -right-1.5 bg-[#1B202C] text-[#F5A623] tabular-nums font-semibold text-[10px] px-1.5 py-0.5 rounded-md border border-white/[0.14]">
                        Lv.{bossPlayerSummary.level || 1}
                      </span>
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setShowBossProfileModal(true)}
                          className="min-h-[40px] inline-flex items-center px-2.5 py-1.5 rounded-lg hover:bg-white/[0.06] max-w-full font-display text-base sm:text-lg font-semibold text-[#F8FAFC] hover:text-[#F5A623] transition-colors duration-150 cursor-pointer text-left"
                        >
                          <span className="truncate">{bossPlayerSummary.nickname}</span>
                        </button>
                        <span className="text-xs text-[#94A3B8] tabular-nums">
                          @{bossPlayerSummary.user_id}
                        </span>
                        {isDiscordLinked && isTikTokLinked ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#10B981]/15 border border-[#10B981]/30 text-[#34D399] text-[11px] font-medium">
                            <CheckCircle2 size={12} aria-hidden="true" />
                            <span>Discord &amp; TikTok</span>
                          </span>
                        ) : isDiscordLinked ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#5865F2]/15 border border-[#5865F2]/30 text-[#F8FAFC] text-[11px] font-medium">
                            <CheckCircle2 size={12} className="text-[#5865F2]" aria-hidden="true" />
                            <span>Discord</span>
                          </span>
                        ) : isTikTokLinked ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#C81B3A]/15 border border-[#F43F5E]/30 text-[#F8FAFC] text-[11px] font-medium">
                            <CheckCircle2 size={12} className="text-[#F43F5E]" aria-hidden="true" />
                            <span>TikTok Live</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#10B981]/15 border border-[#10B981]/30 text-[#34D399] text-[11px] font-medium">
                            <CheckCircle2 size={12} aria-hidden="true" />
                            <span>Đã liên kết</span>
                          </span>
                        )}
                        {isMcActive && (
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F5A623]/15 border border-[#F5A623]/40 text-[#F5A623] text-[11px] font-medium tabular-nums"
                            title={bossPlayerSummary.monthly_card_expires_at_vn ? `HSD: ${bossPlayerSummary.monthly_card_expires_at_vn}` : undefined}
                          >
                            <Crown size={12} aria-hidden="true" />
                            <span>Thẻ Tháng · Còn {mcDaysLeft} ngày</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Link nền tảng bổ sung nếu thiếu */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {!isDiscordLinked && (
                      <button
                        type="button"
                        onClick={() => handleGenerateLinkOtp('discord')}
                        className="btn-ps-secondary-dark rounded-full min-h-[40px] px-3 py-1.5 text-xs cursor-pointer"
                      >
                        <DiscordIcon className="w-3.5 h-3.5 text-[#5865F2] shrink-0" />
                        <span>Liên kết Discord (OTP)</span>
                      </button>
                    )}
                    {!isTikTokLinked && (
                      <button
                        type="button"
                        onClick={() => handleGenerateLinkOtp('tiktok')}
                        className="btn-ps-secondary-dark rounded-full min-h-[40px] px-3 py-1.5 text-xs cursor-pointer"
                      >
                        <span>Liên kết TikTok (OTP)</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Telemetry Strip: 6 ô chỉ số đồng đều, không tràn trên 390px và 1440px */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  <div className="bg-[#0B0D11] border border-white/[0.09] rounded-xl px-3 py-2 min-w-0">
                    <div className="text-[11px] text-[#94A3B8]">Xu Game</div>
                    <div className="tabular-nums text-xs sm:text-sm font-semibold text-[#F5A623] truncate mt-0.5">
                      {new Intl.NumberFormat('vi-VN').format(bossPlayerSummary.bonus_coins || 0)}
                    </div>
                  </div>
                  <div className="bg-[#0B0D11] border border-white/[0.09] rounded-xl px-3 py-2 min-w-0">
                    <div className="text-[11px] text-[#94A3B8]">Sinh lực (HP)</div>
                    <div
                      className="tabular-nums leading-tight mt-0.5"
                      title={`${new Intl.NumberFormat('vi-VN').format(hubStats?.currentHp || 0)}/${new Intl.NumberFormat('vi-VN').format(hubStats?.maxHp || 0)}`}
                    >
                      <div className="text-xs sm:text-sm font-semibold text-[#10B981]">
                        {new Intl.NumberFormat('vi-VN').format(hubStats?.currentHp || 0)}
                      </div>
                      <div className="text-[11px] text-[#94A3B8] font-medium">
                        / {new Intl.NumberFormat('vi-VN').format(hubStats?.maxHp || 0)}
                      </div>
                    </div>
                  </div>
                  <div className="bg-[#0B0D11] border border-white/[0.09] rounded-xl px-3 py-2 min-w-0">
                    <div className="text-[11px] text-[#94A3B8]">Lực chiến</div>
                    <div className="tabular-nums text-xs sm:text-sm font-semibold text-[#F8FAFC] truncate mt-0.5">
                      {new Intl.NumberFormat('vi-VN').format(hubStats?.displayCp || bossPlayerSummary.cp || 0)} CP
                    </div>
                  </div>
                  <div className="bg-[#0B0D11] border border-white/[0.09] rounded-xl px-3 py-2 min-w-0">
                    <div className="text-[11px] text-[#94A3B8]">Lượt đánh</div>
                    <div className="tabular-nums text-xs sm:text-sm font-semibold text-[#38BDF8] truncate mt-0.5">
                      {new Intl.NumberFormat('vi-VN').format(bossPlayerSummary.bonus_attacks || 0)}
                    </div>
                  </div>
                  <div className="bg-[#0B0D11] border border-white/[0.09] rounded-xl px-3 py-2 min-w-0">
                    <div className="text-[11px] text-[#94A3B8]">Rương VIP</div>
                    <div className="tabular-nums text-xs sm:text-sm font-semibold text-[#F8FAFC] truncate mt-0.5">
                      {new Intl.NumberFormat('vi-VN').format(bossPlayerSummary.royal_chests || 0)}
                    </div>
                  </div>
                  <div className="bg-[#0B0D11] border border-white/[0.09] rounded-xl px-3 py-2 min-w-0">
                    <div className="text-[11px] text-[#94A3B8]">Vinh dự</div>
                    <div className="tabular-nums text-xs sm:text-sm font-semibold text-[#F8FAFC] truncate mt-0.5">
                      {new Intl.NumberFormat('vi-VN').format(bossPlayerSummary.honor_points || 0)}
                    </div>
                  </div>
                </div>

                {/* Thanh hành động chính */}
                <div className="pt-3 border-t border-white/[0.09] flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      fetchAuctionMarketData();
                      setShowAuctionModal(true);
                    }}
                    className="btn-ps-primary !bg-[#0A58CA] hover:!bg-[#0847A6] rounded-full text-xs cursor-pointer"
                  >
                    <Wallet size={14} aria-hidden="true" />
                    <span>Sàn Đấu Giá (Chợ Xu)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowForgeModal(true)}
                    className="btn-ps-gold !bg-[#F5A623] hover:!bg-[#EE8E00] !text-[#0D1117] rounded-full text-xs cursor-pointer"
                    title="Mở Lò Rèn Long Tộc chuyển cấp cường hóa"
                  >
                    <Flame size={14} className="text-[#0D1117]" aria-hidden="true" />
                    <span>Lò Rèn Long Tộc</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowBagModal(true)}
                    className="btn-ps-secondary-dark rounded-full text-xs cursor-pointer"
                  >
                    <Package size={14} aria-hidden="true" />
                    <span>Túi Đồ &amp; Trang Bị</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowBossStatModal(true)}
                    className="btn-ps-secondary-dark rounded-full text-xs cursor-pointer"
                  >
                    <BarChart2 size={14} className="text-[#10B981]" aria-hidden="true" />
                    <span>Bảng Stat</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowBossProfileModal(true)}
                    className="btn-ps-secondary-dark rounded-full text-xs cursor-pointer"
                  >
                    <Eye size={14} className="text-[#38BDF8]" aria-hidden="true" />
                    <span>Hồ Sơ &amp; 8 Trang Bị</span>
                  </button>
                </div>
              </div>
            ) : (
              /* KHÁCH CHƯA LIÊN KẾT */
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-semibold text-[#F8FAFC]">
                    Liên kết nhân vật qua mã OTP 6 số
                  </h2>
                  <p className="text-xs sm:text-sm text-[#CBD5E1] mt-0.5 max-w-2xl">
                    Xác nhận 1 lần để nạp gói tự động, mở Túi Đồ, giao dịch trên Sàn Đấu Giá và dùng Lò Rèn Long Tộc.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleGenerateLinkOtp('discord')}
                    disabled={isGeneratingOtp}
                    className="btn-ps-primary !bg-[#0A58CA] hover:!bg-[#0847A6] rounded-full text-xs cursor-pointer"
                  >
                    <DiscordIcon className="w-4 h-4 shrink-0" />
                    <span>Liên Kết Discord</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowForgeModal(true)}
                    className="btn-ps-gold !bg-[#F5A623] hover:!bg-[#EE8E00] !text-[#0D1117] rounded-full text-xs cursor-pointer"
                  >
                    <Flame size={14} className="text-[#0D1117]" aria-hidden="true" />
                    <span>Lò Rèn Long Tộc</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGenerateLinkOtp('tiktok')}
                    disabled={isGeneratingOtp}
                    className="btn-ps-secondary-dark rounded-full text-xs cursor-pointer"
                  >
                    <span>Liên Kết TikTok Live</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* BANNER ĐẾM NGƯỢC SỰ KIỆN 11.11 X2 (CHỈ HIỆN KHI TRONG THỜI GIAN SỰ KIỆN) */}
        {isEvent1111 && (
          <section className="bg-[#131720] border border-white/[0.09] rounded-2xl border-l-2 border-l-[#C81B3A] px-4 sm:px-5 py-3.5">
            <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className="px-2 py-0.5 rounded-md bg-[#C81B3A] text-white font-semibold text-[11px]">
                    Sự kiện 11.11 · x2 Tài Nguyên
                  </span>
                  <span className="text-[#F5A623] tabular-nums font-medium text-xs">
                    00:00 11/11 – 23:59 13/11
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[#CBD5E1]">
                  Nhân đôi Xu Game, Rương Hoàng Kim, Rương Boss và Lượt Đánh (giá nạp, Thẻ Tháng và Nhẫn tặng kèm giữ nguyên).
                </p>
              </div>

              <div className="bg-[#0B0D11] rounded-lg border border-white/[0.09] px-3 py-2 flex items-center gap-3 shrink-0 w-full lg:w-auto justify-between lg:justify-end">
                <span className="flex items-center gap-1.5 text-xs text-[#CBD5E1]">
                  <Clock size={14} className="text-[#F43F5E]" aria-hidden="true" />
                  <span>Còn lại</span>
                </span>
                <div className="flex items-center gap-1 tabular-nums text-xs font-semibold text-[#F8FAFC]">
                  <span className="bg-[#131720] px-2 py-1 rounded border border-white/[0.09]">{String(evDays).padStart(2, '0')}d</span>
                  <span className="text-[#94A3B8]">:</span>
                  <span className="bg-[#131720] px-2 py-1 rounded border border-white/[0.09]">{String(evHours).padStart(2, '0')}h</span>
                  <span className="text-[#94A3B8]">:</span>
                  <span className="bg-[#131720] px-2 py-1 rounded border border-white/[0.09]">{String(evMins).padStart(2, '0')}m</span>
                  <span className="text-[#94A3B8]">:</span>
                  <span className="bg-[#131720] px-2 py-1 rounded border border-white/[0.09] text-[#F43F5E]">{String(evSecs).padStart(2, '0')}s</span>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* TIÊU ĐỀ DANH SÁCH GÓI NẠP */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-semibold text-[#F8FAFC] text-balance">
              Bảng Gói Nạp Mộng Thiên Huyễn
            </h2>
            <p className="text-[#CBD5E1] text-xs sm:text-sm mt-0.5">
              Chuyển thẳng tài nguyên vào nhân vật ngay sau khi xác nhận thanh toán bằng ví.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#94A3B8]">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#131720] border border-white/[0.09]">
              <span className="w-2 h-2 rounded-full bg-[#0A58CA]" />
              <span>Gói tiêu chuẩn</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#131720] border border-[#10B981]/35 text-[#34D399]">
              <span className="w-2 h-2 rounded-full bg-[#10B981]" />
              <span>Khuyến mãi VIP</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#131720] border border-[#F5A623]/40 text-[#F5A623]">
              <Crown size={11} aria-hidden="true" />
              <span>Kèm Nhẫn Thần Binh</span>
            </span>
          </div>
        </div>

        {/* LƯỚI GÓI NẠP (BOSS_GAME_PACKAGES) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {BOSS_GAME_PACKAGES.map((pkg) => {
            const isMonthlyCard = Boolean(pkg.isMonthlyCard);
            const hasRing = pkg.items && pkg.items.length > 0;
            const isVipPack = hasRing;
            const isPromoPack = !isVipPack && !isMonthlyCard && (pkg.id === 'pack_5' || pkg.id === 'pack_6');
            const pkgIsEvent1111 = isEvent1111 && !isMonthlyCard;
            const baseBossChests = pkg.bossChests || (pkg.royalChests ? pkg.royalChests * 100 : 0);
            const coinsVal = pkgIsEvent1111 ? pkg.coins * EVENT_1111_MULT : pkg.coins;
            const royalVal = pkgIsEvent1111 ? pkg.royalChests * EVENT_1111_MULT : pkg.royalChests;
            const bossVal = pkgIsEvent1111 ? baseBossChests * EVENT_1111_MULT : baseBossChests;
            const attacksVal = pkgIsEvent1111 ? pkg.attacks * EVENT_1111_MULT : pkg.attacks;
            const packCodeLabel = isMonthlyCard ? 'Thẻ VIP' : pkg.id.replace('pack_', 'Gói 0');

            const cardBorderClass = isMonthlyCard
              ? 'border-[#F5A623]/50 hover:border-[#F5A623]/85 shadow-[0_8px_24px_rgba(245,166,35,0.10)]'
              : isVipPack
              ? 'border-[#F5A623]/45 hover:border-[#F5A623]/80 shadow-[0_8px_24px_rgba(245,166,35,0.08)]'
              : isPromoPack
              ? 'border-[#10B981]/35 hover:border-[#10B981]/65'
              : 'border-white/[0.09] hover:border-[#0A58CA]/65';
            const stageBgClass = isMonthlyCard || isVipPack
              ? 'bg-[#0B0D11] border-[#F5A623]/25'
              : isPromoPack
              ? 'bg-[#0B0D11] border-[#10B981]/25'
              : 'bg-[#0B0D11] border-white/[0.09]';

            return (
              <div
                key={pkg.id}
                className={`bg-[#131720] border rounded-2xl flex flex-col justify-between overflow-hidden transition-[border-color,box-shadow] duration-150 ${cardBorderClass}`}
              >
                <div className="p-5 flex-1 flex flex-col">
                  {/* Top Row */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-[11px] tabular-nums font-medium text-[#94A3B8]">
                      {pkgIsEvent1111 ? 'x2 11.11' : packCodeLabel}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-[10.5px] font-semibold px-2.5 py-0.5 rounded-full border ${
                        isMonthlyCard || isVipPack
                          ? 'bg-[#F5A623]/15 text-[#F5A623] border-[#F5A623]/40'
                          : isPromoPack
                          ? 'bg-[#10B981]/15 text-[#34D399] border-[#10B981]/35'
                          : 'bg-[#0A58CA]/15 text-[#60A5FA] border-[#0A58CA]/35'
                      }`}
                    >
                      {(isMonthlyCard || isVipPack) && <Crown size={11} aria-hidden="true" />}
                      {isPromoPack && <Sparkles size={11} aria-hidden="true" />}
                      <span>{pkg.badge}</span>
                    </span>
                  </div>

                  {/* Hình ảnh gói */}
                  <div
                    className={`w-full h-24 rounded-xl border flex items-center justify-center relative mb-3 overflow-hidden ${stageBgClass}`}
                  >
                    <img
                      src={pkg.image}
                      alt={pkg.name}
                      className="max-h-20 max-w-[78%] object-contain rounded-lg img-outline-dark"
                    />
                    {isMonthlyCard && (
                      <span className="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded-md bg-[#131720] border border-[#F5A623]/40 text-[10px] tabular-nums font-semibold text-[#F5A623]">
                        {pkg.durationDays || 30} Ngày · UTC+7
                      </span>
                    )}
                    {hasRing && (
                      <span className="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded-md bg-[#131720] border border-[#F5A623]/40 text-[10px] tabular-nums font-semibold text-[#F5A623] inline-flex items-center gap-1">
                        <Star size={10} className="fill-current" aria-hidden="true" />
                        <span>x1 · {pkg.items[0].stars || 1} Sao</span>
                      </span>
                    )}
                  </div>

                  {/* Tên & Giá */}
                  <h3 className="text-sm font-semibold text-[#F8FAFC] mb-1">
                    {pkg.name}
                  </h3>
                  <div className={`tabular-nums text-lg font-bold mb-3 ${isMonthlyCard || isVipPack ? 'text-[#F5A623]' : 'text-[#10B981]'}`}>
                    {new Intl.NumberFormat('vi-VN').format(pkg.price)}đ
                  </div>

                  {/* Bảng tài nguyên / Quyền lợi trong gói */}
                  {isMonthlyCard ? (
                    <div className="border-t border-white/[0.09] pt-2.5 text-[11px] space-y-2 flex-1">
                      <div className="rounded-lg bg-[#0B0D11] border border-[#F5A623]/25 px-2.5 py-2 space-y-1 text-[#CBD5E1]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#94A3B8]">Thời hạn</span>
                          <span className="font-semibold text-[#F5A623] tabular-nums">30 ngày (UTC+7) · Cộng dồn</span>
                        </div>
                        <p className="text-[10.5px] text-[#94A3B8] leading-snug">
                          Áp dụng trên Discord. Quên điểm danh ngày nào mất ngày đó, không cộng bù.
                        </p>
                      </div>
                      <ul className="space-y-1 text-[#CBD5E1] leading-snug">
                        {MONTHLY_CARD_PERKS.map((perk, idx) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <Check size={12} className="text-[#10B981] shrink-0 mt-0.5" aria-hidden="true" />
                            <span>{perk}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <div className="divide-y divide-white/[0.06] border-t border-white/[0.09] text-xs flex-1">
                      <div className="py-1.5 flex items-center justify-between gap-2">
                        <span className="text-[#CBD5E1]">Xu Game</span>
                        <div className="tabular-nums text-right">
                          <span className="font-semibold text-[#F5A623]">
                            +{new Intl.NumberFormat('vi-VN').format(coinsVal)}
                          </span>
                          {pkgIsEvent1111 && (
                            <span className="text-[11px] line-through text-[#94A3B8] ml-1.5">
                              {new Intl.NumberFormat('vi-VN').format(pkg.coins)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="py-1.5 flex items-center justify-between gap-2">
                        <span className="text-[#CBD5E1]">Rương Hoàng Kim</span>
                        <span className="tabular-nums font-medium text-[#F8FAFC]">
                          +{royalVal}
                          {pkgIsEvent1111 && (
                            <span className="text-[11px] line-through text-[#94A3B8] ml-1">({pkg.royalChests})</span>
                          )}
                        </span>
                      </div>

                      <div className="py-1.5 flex items-center justify-between gap-2">
                        <span className="text-[#CBD5E1]">Rương Boss</span>
                        <span className="tabular-nums font-medium text-[#F8FAFC]">
                          +{new Intl.NumberFormat('vi-VN').format(bossVal)}
                          {pkgIsEvent1111 && (
                            <span className="text-[11px] line-through text-[#94A3B8] ml-1">({new Intl.NumberFormat('vi-VN').format(baseBossChests)})</span>
                          )}
                        </span>
                      </div>

                      <div className="py-1.5 flex items-center justify-between gap-2">
                        <span className="text-[#CBD5E1]">Lượt Đánh</span>
                        <span className="tabular-nums font-medium text-[#38BDF8]">
                          +{new Intl.NumberFormat('vi-VN').format(attacksVal)}
                          {pkgIsEvent1111 && (
                            <span className="text-[11px] line-through text-[#94A3B8] ml-1">({new Intl.NumberFormat('vi-VN').format(pkg.attacks)})</span>
                          )}
                        </span>
                      </div>

                      {hasRing && (
                        <div className="mt-2 pt-2 px-2.5 py-2 rounded-lg bg-[#F5A623]/10 border border-[#F5A623]/25 text-[11px] text-[#F5A623] font-medium flex items-center gap-1.5">
                          <Crown size={12} className="shrink-0" aria-hidden="true" />
                          <span className="truncate">Tặng: x1 {pkg.items[0].name} ({pkg.items[0].stars} Sao)</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Nút mua gói */}
                <div className="p-5 pt-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (!currentUser) return requireAuth('login');
                      if (!bossPlayerSummary) {
                        showToast("Vui lòng liên kết tài khoản game trước khi nạp!", "info");
                        handleGenerateLinkOtp();
                        return;
                      }
                      setSelectedBossPackage(pkg);
                    }}
                    className={`${isMonthlyCard || isVipPack ? 'btn-ps-gold !bg-[#F5A623] hover:!bg-[#EE8E00] !text-[#0D1117] rounded-full' : 'btn-ps-primary !bg-[#0A58CA] hover:!bg-[#0847A6] rounded-full'} w-full text-xs cursor-pointer`}
                  >
                    <Zap size={14} aria-hidden="true" />
                    <span>{isMonthlyCard ? 'Mua Thẻ Tháng' : 'Nạp Ngay Bằng Ví'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* QUY TRÌNH 3 BƯỚC GỌN PHẲNG */}
        <section className="bg-[#131720] border border-white/[0.09] rounded-2xl grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-white/[0.09] text-xs">
          <div className="p-4">
            <p className="font-semibold text-[#F8FAFC] mb-1">1. Liên kết 1 lần qua OTP</p>
            <p className="text-[#CBD5E1] leading-relaxed">Tài khoản web gắn cố định với nhân vật Discord / TikTok Live, không cần nhập lại ID mỗi lần nạp.</p>
          </div>
          <div className="p-4">
            <p className="font-semibold text-[#F8FAFC] mb-1">2. Giao tài nguyên tức thì</p>
            <p className="text-[#CBD5E1] leading-relaxed">Hệ thống trừ số dư ví web và bot game cộng thẳng Xu, Lượt đánh, Rương và Trang bị sau 1 giây.</p>
          </div>
          <div className="p-4">
            <p className="font-semibold text-[#F8FAFC] mb-1">3. Vinh danh trên Livestream</p>
            <p className="text-[#CBD5E1] leading-relaxed">Kênh livestream tự động đọc tên vinh danh khi bạn hoàn tất gói nạp.</p>
          </div>
        </section>
      </main>

      {/* MODAL XÁC NHẬN THANH TOÁN GÓI */}
      {selectedBossPackage && (
        <div
          className="fixed inset-0 bg-[#0B0D11]/85 z-50 flex items-center justify-center p-3 sm:p-4 overscroll-contain"
          onClick={(e) => { if (e.target === e.currentTarget) setSelectedBossPackage(null); }}
        >
          <div className="bg-[#131720] border border-white/[0.1] rounded-2xl modal-enter shadow-[0_24px_60px_rgba(0,0,0,0.7)] w-full max-w-md max-h-[92vh] flex flex-col overflow-hidden text-left text-[#F8FAFC]">
            <div className="px-4 sm:px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between shrink-0">
              <h3 className="font-display text-base font-semibold text-[#FFFFFF]">
                Xác Nhận Mua Gói Nạp
              </h3>
              <button
                type="button"
                onClick={() => setSelectedBossPackage(null)}
                className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.14] text-white flex items-center justify-center transition-colors duration-150 shrink-0 cursor-pointer"
                aria-label="Đóng"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar overscroll-contain p-4 sm:p-5 space-y-4">
              {/* Thông tin người nhận */}
              <div className="bg-[#12151C] border border-white/[0.08] p-3.5 rounded-lg">
                <span className="text-xs text-[#CBD5E1] block mb-1">Nhân vật nhận quà</span>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <span className="text-[#FFFFFF] font-semibold text-sm">{bossPlayerSummary?.nickname || bossTargetId}</span>
                    <span className="text-[#94A3B8] text-xs ml-2 tabular-nums">(@{bossPlayerSummary?.user_id || bossTargetId.trim().replace(/^@/, '')})</span>
                  </div>
                  <span className="text-[#10B981] text-xs font-medium flex items-center gap-1">
                    <CheckCircle2 size={13} aria-hidden="true" />
                    {isDiscordLinked && isTikTokLinked
                      ? 'Discord & TikTok'
                      : isDiscordLinked
                      ? 'Discord'
                      : isTikTokLinked
                      ? 'TikTok'
                      : 'Đã liên kết'}
                  </span>
                </div>
              </div>

              {/* Thông tin gói */}
              {(() => {
                const selIsMonthlyCard = Boolean(selectedBossPackage.isMonthlyCard);
                const selIsEvent1111 = isEvent1111 && !selIsMonthlyCard;
                const baseBossChests = selectedBossPackage.bossChests || (selectedBossPackage.royalChests ? selectedBossPackage.royalChests * 100 : 0);
                const coinsVal = selIsEvent1111 ? selectedBossPackage.coins * EVENT_1111_MULT : selectedBossPackage.coins;
                const royalVal = selIsEvent1111 ? selectedBossPackage.royalChests * EVENT_1111_MULT : selectedBossPackage.royalChests;
                const bossVal = selIsEvent1111 ? baseBossChests * EVENT_1111_MULT : baseBossChests;
                const attacksVal = selIsEvent1111 ? selectedBossPackage.attacks * EVENT_1111_MULT : selectedBossPackage.attacks;

                return (
                  <div className="bg-[#12151C] border border-white/[0.08] p-3.5 rounded-lg">
                    <div className="flex items-center justify-between gap-2 mb-2.5 pb-2 border-b border-white/[0.08]">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[#FFFFFF] font-semibold text-sm">{selectedBossPackage.name}</span>
                        {selIsEvent1111 && (
                          <span className="text-[10px] tabular-nums font-semibold px-1.5 py-0.5 rounded bg-[#E11D48] text-white">
                            x2 11.11
                          </span>
                        )}
                      </div>
                      <span className="tabular-nums text-[#10B981] font-semibold text-sm shrink-0">
                        {new Intl.NumberFormat('vi-VN').format(selectedBossPackage.price)}đ
                      </span>
                    </div>
                    {selIsMonthlyCard ? (
                      <div className="text-xs text-[#CBD5E1] space-y-2">
                        <div className="rounded-md bg-[#0B0D11] border border-[#F5A623]/25 px-2.5 py-2 space-y-1">
                          <p className="text-[#F5A623] font-semibold">
                            • Hiệu lực: +30 ngày (giờ VN UTC+7), cộng dồn số ngày còn lại khi gia hạn
                          </p>
                          <p className="text-[11px] text-[#94A3B8]">
                            • Quên điểm danh ngày nào mất quà ngày đó (không cộng bù).
                          </p>
                          <p className="text-[11px] text-[#94A3B8]">
                            • Áp dụng trên Discord (không giảm 10% gói nạp web, không áp dụng TikTok Live).
                          </p>
                        </div>
                        <ul className="space-y-1 text-[11.5px]">
                          {MONTHLY_CARD_PERKS.map((perk, idx) => (
                            <li key={idx} className="flex items-start gap-1.5">
                              <Check size={12} className="text-[#10B981] shrink-0 mt-0.5" aria-hidden="true" />
                              <span>{perk}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : (
                      <div className="text-xs text-[#CBD5E1] space-y-1.5 tabular-nums">
                        <p className="text-[#F5A623] font-semibold">
                          +{new Intl.NumberFormat('vi-VN').format(coinsVal)} Xu Game
                          {selIsEvent1111 && (
                            <span className="text-[11px] line-through text-[#94A3B8] ml-1.5">
                              {new Intl.NumberFormat('vi-VN').format(selectedBossPackage.coins)}
                            </span>
                          )}
                        </p>
                        <p className="text-[#FFFFFF]">
                          • +{royalVal} Rương Hoàng Kim VIP
                          {selIsEvent1111 && (
                            <span className="text-[#94A3B8] line-through ml-1.5">({selectedBossPackage.royalChests})</span>
                          )}
                        </p>
                        <p className="text-[#FFFFFF]">
                          • +{new Intl.NumberFormat('vi-VN').format(bossVal)} Rương Boss
                          {selIsEvent1111 && (
                            <span className="text-[#94A3B8] line-through ml-1.5">({new Intl.NumberFormat('vi-VN').format(baseBossChests)})</span>
                          )}
                        </p>
                        <p className="text-[#38BDF8]">
                          • +{new Intl.NumberFormat('vi-VN').format(attacksVal)} Lượt Đánh Boss
                          {selIsEvent1111 && (
                            <span className="text-[#94A3B8] line-through ml-1.5">({new Intl.NumberFormat('vi-VN').format(selectedBossPackage.attacks)})</span>
                          )}
                        </p>
                        {selectedBossPackage.items && selectedBossPackage.items.length > 0 && (
                          <p className="text-[#F5A623] font-semibold font-sans pt-1">
                            • Tặng kèm: x1 {selectedBossPackage.items[0].name} ({selectedBossPackage.items[0].stars} Sao)
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Kiểm tra số dư */}
              <div className="bg-[#12151C] border border-white/[0.08] p-3.5 rounded-lg text-xs space-y-1.5">
                <div className="flex justify-between text-[#CBD5E1]">
                  <span>Số dư hiện tại:</span>
                  <span className="tabular-nums font-semibold text-[#FFFFFF]">{new Intl.NumberFormat('vi-VN').format(currentUser?.balance || 0)}đ</span>
                </div>
                <div className="flex justify-between text-[#CBD5E1]">
                  <span>Số tiền cần thanh toán:</span>
                  <span className="tabular-nums font-semibold text-[#F43F5E]">-{new Intl.NumberFormat('vi-VN').format(selectedBossPackage.price)}đ</span>
                </div>
                <div className="border-t border-white/[0.08] pt-2 flex justify-between font-semibold">
                  <span className="text-[#FFFFFF]">Số dư còn lại:</span>
                  <span className={`tabular-nums ${(currentUser?.balance || 0) >= selectedBossPackage.price ? 'text-[#10B981]' : 'text-[#F43F5E]'}`}>
                    {new Intl.NumberFormat('vi-VN').format((currentUser?.balance || 0) - selectedBossPackage.price)}đ
                  </span>
                </div>
              </div>

              {(currentUser?.balance || 0) < selectedBossPackage.price && (
                <div className="p-3 rounded-lg bg-[#F43F5E]/10 border border-[#F43F5E]/30 text-xs text-[#FFFFFF] flex items-center justify-between gap-2">
                  <span>Số dư ví không đủ để thanh toán.</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBossPackage(null);
                      setCurrentView('naptien');
                    }}
                    className="btn-ps-danger rounded-full text-xs px-3 py-1.5 min-h-[34px] shrink-0 cursor-pointer"
                  >
                    Nạp Tiền
                  </button>
                </div>
              )}
            </div>

            <div className="px-4 sm:px-5 py-3 border-t border-white/[0.08] bg-[#12151C] flex gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setSelectedBossPackage(null)}
                className="btn-ps-secondary-dark rounded-full flex-1 text-xs cursor-pointer"
              >
                Hủy Bỏ
              </button>
              <button
                type="button"
                disabled={isBuyingBossPackage || (currentUser?.balance || 0) < selectedBossPackage.price}
                onClick={() => executeBuyBossPackage(selectedBossPackage)}
                className="btn-ps-primary !bg-[#0A58CA] hover:!bg-[#0847A6] rounded-full flex-1 text-xs cursor-pointer"
              >
                {isBuyingBossPackage ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Check size={15} aria-hidden="true" />}
                <span>Xác Nhận Thanh Toán</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL NẠP THÀNH CÔNG */}
      {bossSuccessModal && (
        <div
          className="fixed inset-0 bg-[#0B0D11]/85 z-50 flex items-center justify-center p-3 sm:p-4 overscroll-contain"
          onClick={(e) => { if (e.target === e.currentTarget) setBossSuccessModal(null); }}
        >
          <div className="bg-[#131720] border border-white/[0.1] rounded-2xl modal-enter shadow-[0_24px_60px_rgba(0,0,0,0.7)] w-full max-w-md overflow-hidden text-center p-5 sm:p-6 text-[#F8FAFC]">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setBossSuccessModal(null)}
                className="w-8 h-8 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.14] text-white flex items-center justify-center transition-colors duration-150 cursor-pointer"
                aria-label="Đóng"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>

            <CheckCircle2 size={36} className="text-[#10B981] mx-auto mb-3" aria-hidden="true" />

            <h3 className="font-display text-lg sm:text-xl font-semibold text-[#FFFFFF] mb-1">
              Nạp Gói Thành Công
            </h3>
            <p className="text-[#F5A623] font-semibold text-sm mb-4 tabular-nums">
              {bossSuccessModal.pkg.name} ({new Intl.NumberFormat('vi-VN').format(bossSuccessModal.pkg.price)}đ)
            </p>

            <div className="bg-[#12151C] border border-white/[0.08] p-3.5 rounded-lg text-xs text-[#CBD5E1] space-y-1.5 mb-5 text-left">
              <p>ID người nhận: <strong className="text-[#FFFFFF]">@{bossSuccessModal.targetId}</strong></p>
              <p>Mã giao dịch: <strong className="text-[#F5A623] tabular-nums">{bossSuccessModal.orderId}</strong></p>
              {bossSuccessModal.pkg?.isMonthlyCard ? (
                <div className="border-t border-white/[0.08] pt-2 space-y-1.5">
                  <p className="text-[#10B981] font-medium">
                    Thẻ Tháng (+30 ngày theo giờ VN UTC+7, cộng dồn ngày còn lại) đã được kích hoạt vào nhân vật Discord của bạn.
                  </p>
                  <p className="text-[11px] text-[#94A3B8]">
                    Nhớ điểm danh trên Discord mỗi ngày để nhận +50 Xu &amp; +100.000 Lượt Đánh (quên ngày nào mất ngày đó).
                  </p>
                </div>
              ) : (
                <div className="border-t border-white/[0.08] pt-2 text-[#10B981] font-medium">
                  Vật phẩm đã được chuyển trực tiếp vào nhân vật trong game.
                </div>
              )}
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setBossSuccessModal(null);
                  setHistoryTab('bossgame');
                  setCurrentView('lichsu');
                }}
                className="btn-ps-secondary-dark rounded-full flex-1 text-xs cursor-pointer"
              >
                Xem Lịch Sử
              </button>
              <button
                type="button"
                onClick={() => setBossSuccessModal(null)}
                className="btn-ps-primary !bg-[#0A58CA] hover:!bg-[#0847A6] rounded-full flex-1 text-xs cursor-pointer"
              >
                Tiếp Tục Nạp
              </button>
            </div>
          </div>
        </div>
      )}

      {/* HELPER TÍNH TOÁN FULL THUỘC TÍNH CHIẾN ĐẤU & SÁT THƯƠNG CHUẨN DISCORD / GAME_CORE */}
      {(() => {
        // Placeholder for inline helper attachment if needed
        return null;
      })()}

      {/* MODAL PROFILE & TRANG BỊ NGƯỜI CHƠI */}
      {showBossProfileModal && bossPlayerSummary && (() => {
        const p = bossPlayerSummary;
        const lvl = Number(p.level || 1);
        const exp = Number(p.exp || 0);
        const expNeeded = Math.floor(500 * Math.pow(2, Math.max(0, lvl - 1)));
        const expPct = Math.min(100, Math.max(0, (exp / Math.max(1, expNeeded)) * 100));

        const st = calculatePlayerFullStats(p);
        const allAttack = st.totalAttack;

        const renderEquipSlot = (item, category, defaultIcon, defaultTitle, slotCmd = '') => {
          if (!item || !item.name) {
            return (
              <div className="bg-[#12151C] border border-dashed border-white/[0.12] rounded-lg p-3 flex flex-col gap-2">
                <div className="flex items-center justify-between pb-1.5 border-b border-white/[0.06] w-full">
                  <span className="text-[11px] font-medium text-[#CBD5E1]">{defaultTitle}</span>
                  <span className="text-[10px] text-[#94A3B8]">{slotCmd}</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-md bg-[#171A21] border border-dashed border-white/[0.1] flex items-center justify-center text-lg shrink-0 text-[#94A3B8]">
                    {defaultIcon}
                  </div>
                  <div>
                    <div className="text-[#CBD5E1] text-xs font-medium">{defaultTitle}</div>
                    <div className="text-[#94A3B8] text-[11px]">Chưa trang bị</div>
                  </div>
                </div>
              </div>
            );
          }

          const tier = getBossTierStyle(item.tier);
          const plusText = (item.plus && item.plus > 0) ? ` +${item.plus}` : '';
          const isShoes = (category === 'shoes') || String(item.category || '').toLowerCase() === 'shoes' || String(item.name || '').toLowerCase().includes('giày');
          const isHat = (category === 'hat') || String(item.category || '').toLowerCase() === 'hat' || String(item.name || '').toLowerCase().includes('nón') || String(item.name || '').toLowerCase().includes('mũ');
          const isRing = (category === 'ring');
          const isPet = (category === 'pet');
          const isHT = (isShoes || isHat) && (String(item.tier || '').toLowerCase().includes('huyền thoại') || String(item.tier || '').toLowerCase().includes('legendary') || String(item.name || '').toLowerCase().includes('thần tốc') || String(item.name || '').toLowerCase().includes('huyền thoại'));

          return (
            <div
              role="button"
              tabIndex={0}
              className="bg-[#12151C] border border-white/[0.08] hover:border-white/[0.16] border-l-2 rounded-lg p-3 flex items-start gap-3 relative transition-[border-color] duration-150 cursor-pointer"
              style={{ borderLeftColor: tier.color }}
              onMouseEnter={(e) => showItemTooltip(item, e, category)}
              onMouseMove={updateItemTooltipPos}
              onMouseLeave={hideItemTooltip}
              onClick={(e) => handleItemCardClick(item, e, category)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleItemCardClick(item, e, category);
                }
              }}
            >
              {renderUniversalItemThumb(item, category, { sizeClass: 'w-14 h-14 sm:w-16 sm:h-16', imgSizeClass: 'w-11 h-11 sm:w-12 sm:h-12', defaultIcon })}

              <div className="flex-1 min-w-0 flex flex-col justify-start">
                <div className="flex items-center justify-between pb-1 mb-1.5 border-b border-white/[0.06] w-full">
                  <span className="text-[11px] font-medium text-[#CBD5E1]">{defaultTitle}</span>
                  <span className="text-[10px] text-[#94A3B8]">{slotCmd}</span>
                </div>
                <div className="flex items-center justify-between gap-1.5 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                    <span className="font-semibold text-xs sm:text-sm leading-snug text-[#FFFFFF]" title={item.name}>
                      {item.name}{isRing || isPet ? '' : plusText}
                    </span>
                    <span
                      className="text-[10px] font-medium px-1.5 py-0.5 rounded-md border uppercase shrink-0"
                      style={{ color: tier.color, background: tier.bg, borderColor: tier.border }}
                    >
                      {tier.label}
                    </span>
                    {!isShoes && !isHat && !isPet && (item.stars || 1) > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] tabular-nums font-medium text-[#F5A623] bg-[#131720] border border-white/[0.09] px-1.5 py-0.5 rounded-md shrink-0">
                        <Star size={10} className="fill-current" aria-hidden="true" />
                        <span>{Math.max(1, Math.min(5, Number(item.stars || 1)))} Sao</span>
                      </span>
                    )}
                  </div>
                  {bossPlayerSummary && String(bossPlayerSummary.user_id).toLowerCase() === String(p.user_id).toLowerCase() && (
                    <button
                      type="button"
                      disabled={isPerformingBagAction}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleExecuteBagAction('unequip', item, category);
                      }}
                      className="btn-ps-secondary-dark rounded-full min-h-[28px] px-2 py-1 text-[11px] shrink-0 ml-auto cursor-pointer"
                      title={`Tháo ${defaultTitle} cất vào túi đồ`}
                    >
                      {isPerformingBagAction && bagActionLoadingItem === category ? <Loader2 size={11} className="animate-spin" aria-hidden="true" /> : null}
                      <span>Tháo</span>
                    </button>
                  )}
                </div>

                {/* Stats row */}
                <div className="flex items-center gap-1.5 mt-1.5 flex-wrap text-[10.5px] tabular-nums">
                  {category === 'weapon' && (() => {
                    const wStats = getWeaponStats(item);
                    const baseDmg = wStats.baseDmg;
                    const plusVal = Number(item.plus || 0);
                    const plusBonus = Math.round(baseDmg * plusVal * 0.25);
                    return (
                      <>
                        <span className="font-medium text-[#10B981] bg-[#171A21] border border-white/[0.08] px-1.5 py-0.5 rounded-md">
                          +{baseDmg.toLocaleString()} DMG
                        </span>
                        {plusVal > 0 && (
                          <span className="font-medium text-[#F5A623] bg-[#171A21] border border-white/[0.08] px-1.5 py-0.5 rounded-md">
                            +{plusBonus.toLocaleString()} CH
                          </span>
                        )}
                      </>
                    );
                  })()}
                  {category === 'armor' && (() => {
                    const bHp = Number(item.base_hp || (item.tier?.toLowerCase().includes('thượng cổ') ? 450000 : (item.tier?.toLowerCase().includes('cổ đại') ? 180000 : (item.tier?.toLowerCase().includes('tối thượng') ? 75000 : (item.tier?.toLowerCase().includes('thần thoại') ? 30000 : (item.tier?.toLowerCase().includes('epic') ? 12000 : 4500))))));
                    const bDef = Number(item.base_def || (item.tier?.toLowerCase().includes('thượng cổ') ? 45000 : (item.tier?.toLowerCase().includes('cổ đại') ? 18000 : (item.tier?.toLowerCase().includes('tối thượng') ? 7500 : (item.tier?.toLowerCase().includes('thần thoại') ? 3000 : (item.tier?.toLowerCase().includes('epic') ? 1200 : 450))))));
                    const sMult = Math.pow(2, Math.max(0, (item.stars || 1) - 1));
                    const totHp = Math.round(bHp * (1 + 0.25 * (item.plus || 0)) * sMult);
                    const totDef = Math.round(bDef * (1 + 0.25 * (item.plus || 0)) * sMult);
                    return (
                      <>
                        <span className="font-medium text-[#10B981] bg-[#171A21] border border-white/[0.08] px-1.5 py-0.5 rounded-md">
                          +{totHp.toLocaleString()} HP
                        </span>
                        <span className="font-medium text-[#38BDF8] bg-[#171A21] border border-white/[0.08] px-1.5 py-0.5 rounded-md">
                          +{totDef.toLocaleString()} DEF
                        </span>
                      </>
                    );
                  })()}
                  {category === 'pants' && (() => {
                    const pStats = getPantsStats(item);
                    const sMult = Math.pow(2, Math.max(0, (item.stars || 1) - 1));
                    const totHp = Math.round(pStats.baseHp * (1 + 0.25 * (item.plus || 0)) * sMult);
                    const totDef = Math.round(pStats.baseDef * (1 + 0.25 * (item.plus || 0)) * sMult);
                    return (
                      <>
                        <span className="font-medium text-[#10B981] bg-[#171A21] border border-white/[0.08] px-1.5 py-0.5 rounded-md">
                          +{totHp.toLocaleString()} HP (+{pStats.hpPercent}%)
                        </span>
                        <span className="font-medium text-[#38BDF8] bg-[#171A21] border border-white/[0.08] px-1.5 py-0.5 rounded-md">
                          +{totDef.toLocaleString()} DEF (+{pStats.defPercent}%)
                        </span>
                      </>
                    );
                  })()}
                  {category === 'necklace' && (() => {
                    const nStats = getNecklaceStats(item);
                    return (
                      <span className="font-medium text-[#F5A623] bg-[#171A21] border border-white/[0.08] px-1.5 py-0.5 rounded-md">
                        +{nStats.dmgPercent}% DMG
                      </span>
                    );
                  })()}
                  {category === 'ring' && (() => {
                    const rStats = getRingStats(item);
                    const rStars = Math.max(1, Math.min(5, Number(item.stars || 1)));
                    const starMult = Math.pow(3, rStars - 1);
                    const totRingDmg = Math.round(rStats.baseDmgPercent * starMult);
                    const totRingHp = Math.round((rStats.baseHpPercent || rStats.baseDmgPercent) * starMult);
                    const totRingDef = Math.round((rStats.baseDefPercent || rStats.baseDmgPercent) * starMult);
                    const skPct = rStats.skillPct;
                    return (
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="font-medium text-[#F5A623] bg-[#171A21] border border-white/[0.08] px-1.5 py-0.5 rounded-md">
                          +{totRingDmg.toLocaleString()}% DMG
                        </span>
                        <span className="font-medium text-[#10B981] bg-[#171A21] border border-white/[0.08] px-1.5 py-0.5 rounded-md">
                          +{totRingHp.toLocaleString()}% HP
                        </span>
                        <span className="font-medium text-[#38BDF8] bg-[#171A21] border border-white/[0.08] px-1.5 py-0.5 rounded-md">
                          +{totRingDef.toLocaleString()}% DEF
                        </span>
                        {skPct ? (
                          <span className="font-medium text-[#F43F5E] bg-[#171A21] border border-white/[0.08] px-1.5 py-0.5 rounded-md">
                            Rút {skPct}% HP
                          </span>
                        ) : null}
                        <span className="font-medium text-[#CBD5E1] bg-[#171A21] border border-white/[0.08] px-1.5 py-0.5 rounded-md">
                          {item.skill_level > 0 ? `Lv.${item.skill_level} (${getRingSkillProcStr(item)})` : `${getRingSkillProcStr(item)}`}
                        </span>
                      </div>
                    );
                  })()}
                  {category === 'pet' && renderPetStatBadges(item, { small: true })}
                  {category === 'shoes' && (() => {
                    const sTier = (item.tier || '').toLowerCase();
                    const sPlus = Number(item.plus || 0);
                    let baseAgi = Number(item.base_agility || (sTier.includes('huyền thoại') || sTier.includes('legendary') ? 300 : 80));
                    if ((sTier.includes('thường') || (item.name || '').toLowerCase().includes('thường')) && baseAgi < 80) baseAgi = 80;
                    let shoeBonusPct = 0;
                    const subs = item.sub_stats || [];
                    for (const sub of subs) {
                      if (sub && (sub.includes('Nhanh Nhẹn') || sub.includes('Nhanh Nhen') || sub.includes('Agility') || sub.includes('Tốc Độ'))) {
                        const m = sub.match(/(\d+)%/);
                        if (m) shoeBonusPct += parseInt(m[1], 10);
                      }
                    }
                    const enhanceBonusAgi = Math.round(baseAgi * sPlus * 0.25);
                    const totAgi = Math.round((baseAgi + enhanceBonusAgi) * (1.0 + shoeBonusPct / 100.0));
                    return (
                      <div className="flex items-center gap-1 flex-wrap">
                        <span className="font-medium text-[#38BDF8] bg-[#171A21] border border-white/[0.08] px-1.5 py-0.5 rounded-md">
                          +{totAgi.toLocaleString()} Tốc độ
                        </span>
                        <span className="font-medium text-[#10B981] bg-[#171A21] border border-white/[0.08] px-1.5 py-0.5 rounded-md">
                          Né 60.0%
                        </span>
                        <span className="font-medium text-[#F5A623] bg-[#171A21] border border-white/[0.08] px-1.5 py-0.5 rounded-md">
                          Kháng 100%
                        </span>
                      </div>
                    );
                  })()}
                  {category === 'hat' && (() => {
                    const hPlus = Number(item.plus || 0);
                    const hEnhMult = 1.0 + 0.25 * hPlus;
                    const basePen = Number(item.base_armor_pen_pct || 300);
                    const baseReduc = Number(item.base_dmg_reduction_pct || 300);
                    const baseDefPct = Number(item.base_def_pct || 3000);
                    const totPen = Math.round(basePen * hEnhMult);
                    const totReduc = Math.round(baseReduc * hEnhMult);
                    const totDefPct = Math.round(baseDefPct * hEnhMult);
                    const hSkillLvl = Number(item.skill_level || 0) || ((isHT || Number(item.skill_proc_rate || 0) > 0) ? 1 : 0);
                    const hSkillProc = Number(item.skill_proc_rate || 0) || (isHT ? 0.01 : 0);
                    const hSkillPct = Math.round(hSkillProc * 100);
                    return (
                      <div className="flex items-center gap-1 flex-wrap">
                        <span className="font-medium text-[#F43F5E] bg-[#171A21] border border-white/[0.08] px-1.5 py-0.5 rounded-md">
                          +{totPen.toLocaleString()}% Xuyên
                        </span>
                        <span className="font-medium text-[#10B981] bg-[#171A21] border border-white/[0.08] px-1.5 py-0.5 rounded-md">
                          +{totReduc.toLocaleString()}% Giảm ST
                        </span>
                        <span className="font-medium text-[#38BDF8] bg-[#171A21] border border-white/[0.08] px-1.5 py-0.5 rounded-md">
                          +{totDefPct.toLocaleString()}% DEF
                        </span>
                        {(hSkillPct > 0 || hSkillLvl > 0) && (
                          <span className="font-medium text-[#F5A623] bg-[#171A21] border border-white/[0.08] px-1.5 py-0.5 rounded-md">
                            Miễn nhiễm {hSkillPct || 1}% (Lv.{hSkillLvl || 1})
                          </span>
                        )}
                      </div>
                    );
                  })()}
                </div>

                {/* Sub-stats */}
                {(() => {
                  let itemSubs = [];
                  if (Array.isArray(item.sub_stats)) itemSubs = item.sub_stats;
                  else if (typeof item.sub_stats === 'string' && item.sub_stats.trim()) {
                    try { const pJson = JSON.parse(item.sub_stats); if (Array.isArray(pJson)) itemSubs = pJson; else itemSubs = [item.sub_stats]; } catch { itemSubs = [item.sub_stats]; }
                  }
                  let itemStarSubs = [];
                  if (Array.isArray(item.star_sub_stats)) itemStarSubs = item.star_sub_stats;
                  else if (typeof item.star_sub_stats === 'string' && item.star_sub_stats.trim()) {
                    try { const pJson = JSON.parse(item.star_sub_stats); if (Array.isArray(pJson)) itemStarSubs = pJson; else itemStarSubs = [item.star_sub_stats]; } catch { itemStarSubs = [item.star_sub_stats]; }
                  }
                  const allSubs = Array.from(new Set([...itemSubs, ...itemStarSubs].filter(Boolean)));
                  if (allSubs.length === 0) return null;
                  return (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {allSubs.map((sub, sIdx) => (
                        <span
                          key={sIdx}
                          className="text-[10px] font-medium text-[#CBD5E1] bg-[#171A21] border border-white/[0.08] px-1.5 py-0.5 rounded-md whitespace-nowrap"
                        >
                          {formatSubStatText(sub)}
                        </span>
                      ))}
                    </div>
                  );
                })()}
              </div>
            </div>
          );
        };

        return (
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-[#0B0D11]/85 overscroll-contain"
            onClick={(e) => { if (e.target === e.currentTarget) setShowBossProfileModal(false); }}
          >
            <div className="bg-[#131720] border border-white/[0.1] rounded-2xl modal-enter shadow-[0_24px_60px_rgba(0,0,0,0.7)] w-full max-w-3xl max-h-[92vh] flex flex-col relative text-[#F8FAFC] overflow-hidden">
              {/* Header */}
              <div className="flex flex-wrap justify-between items-center gap-3 px-4 sm:px-5 py-3.5 border-b border-white/[0.08] shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative shrink-0">
                    <img
                      src={p.avatar_url || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(p.user_id)}`}
                      alt={p.nickname || 'Avatar'}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(p.user_id || 'player')}`;
                      }}
                      className="w-12 h-12 sm:w-14 sm:h-14 rounded-lg border border-white/[0.14] object-cover bg-[#12151C]"
                    />
                    <span className="absolute -bottom-1.5 -right-1.5 bg-[#1F242E] text-[#F5A623] tabular-nums font-semibold text-[10px] px-1.5 py-0.5 rounded-md border border-white/[0.14]">
                      Lv.{lvl}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-display font-semibold text-base sm:text-lg text-[#FFFFFF] truncate max-w-[190px] sm:max-w-[260px]">
                        {p.nickname}
                      </h3>
                      <span className="text-[11px] font-medium text-[#CBD5E1] bg-[#12151C] border border-white/[0.08] rounded-md px-2 py-0.5">
                        {isDiscordLinked && isTikTokLinked ? 'Discord & TikTok' : isDiscordLinked ? 'Discord' : 'TikTok Live'}
                      </span>
                      {p.has_x2_rate && (
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-[#F5A623]/10 text-[#F5A623] border border-[#F5A623]/30">
                          x2 Tỉ Lệ VIP
                        </span>
                      )}
                      {isMcActive && (
                        <span
                          className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md bg-[#F5A623]/15 text-[#F5A623] border border-[#F5A623]/35 tabular-nums"
                          title={p.monthly_card_expires_at_vn ? `HSD: ${p.monthly_card_expires_at_vn}` : undefined}
                        >
                          <Crown size={11} aria-hidden="true" />
                          <span>Thẻ Tháng · Còn {mcDaysLeft} ngày</span>
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[#94A3B8] tabular-nums mt-0.5 truncate">
                      @{p.user_id}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  {renderPvpRankHeaderBadge(p)}
                  <button
                    type="button"
                    onClick={() => { setShowBossProfileModal(false); setShowBossStatModal(true); }}
                    className="btn-ps-secondary-dark rounded-full min-h-[36px] px-3 py-1.5 text-xs cursor-pointer"
                  >
                    <BarChart2 size={14} className="text-[#10B981]" aria-hidden="true" />
                    <span className="hidden sm:inline">Xem Stat</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowBossProfileModal(false)}
                    className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.14] text-white flex items-center justify-center transition-colors duration-150 shrink-0 cursor-pointer"
                    aria-label="Đóng"
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Scrollable Content */}
              <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar overscroll-contain p-4 sm:p-5 space-y-4">
                {/* 1. BẢNG TÀI NGUYÊN & LỰC CHIẾN */}
                <div className="bg-[#12151C] border border-white/[0.08] rounded-lg grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.08]">
                  <div className="p-3">
                    <span className="text-[11px] text-[#94A3B8] block">Lực chiến (CP)</span>
                    <span className="tabular-nums text-sm sm:text-base font-semibold text-[#FFFFFF] mt-0.5 block">
                      {new Intl.NumberFormat('vi-VN').format(st.displayCp)}
                    </span>
                  </div>
                  <div className="p-3">
                    <span className="text-[11px] text-[#94A3B8] block">Sát thương (All DMG)</span>
                    <span className="tabular-nums text-sm sm:text-base font-semibold text-[#10B981] mt-0.5 block">
                      {new Intl.NumberFormat('vi-VN').format(allAttack)}
                    </span>
                  </div>
                  <div className="p-3">
                    <span className="text-[11px] text-[#94A3B8] block">Xu / Lượt đánh</span>
                    <span className="tabular-nums text-xs sm:text-sm font-semibold text-[#F5A623] mt-0.5 block">
                      {new Intl.NumberFormat('vi-VN').format(p.bonus_coins || 0)} · {new Intl.NumberFormat('vi-VN').format(p.bonus_attacks || 0)}
                    </span>
                  </div>
                  <div className="p-3">
                    <span className="text-[11px] text-[#94A3B8] block">Vinh dự PvP</span>
                    <span className="tabular-nums text-sm sm:text-base font-semibold text-[#38BDF8] mt-0.5 block">
                      {new Intl.NumberFormat('vi-VN').format(p.honor_points || 0)}
                    </span>
                  </div>
                </div>

                {/* EXP BAR */}
                <div className="bg-[#12151C] border border-white/[0.08] rounded-lg p-3">
                  <div className="flex justify-between items-center mb-1.5 text-xs gap-2">
                    <span className="text-[#CBD5E1] font-medium">Kinh nghiệm (EXP)</span>
                    <span className="tabular-nums font-medium text-[#FFFFFF] text-[11px]">
                      {exp.toLocaleString()} / {expNeeded.toLocaleString()} ({expPct.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[#1F242E] rounded-full overflow-hidden border border-white/[0.08]">
                    <div
                      className="h-full bg-[#38BDF8] rounded-full transition-[width] duration-300"
                      style={{ width: `${expPct}%` }}
                    />
                  </div>
                </div>

                {/* KÍCH HOẠT HIỆU ỨNG SET ĐỒ */}
                {(() => {
                  const activeSets = getPlayerActiveSets(p);
                  if (!activeSets || activeSets.length === 0) return null;
                  return (
                    <div className="bg-[#12151C] border border-white/[0.08] rounded-lg overflow-hidden">
                      <div className="px-3.5 py-2.5 border-b border-white/[0.08] flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#FFFFFF]">
                          Hiệu Ứng Bộ Trang Bị ({activeSets.length} Mốc)
                        </span>
                        <span className="text-[11px] text-[#94A3B8]">Bộ 2 / 4 / 6 món</span>
                      </div>
                      <div className="divide-y divide-white/[0.06]">
                        {activeSets.map((act, aIdx) => (
                          <div key={aIdx} className="p-3 flex items-start gap-2.5 border-l-2" style={{ borderLeftColor: act.color }}>
                            <span
                              className="text-[10px] font-semibold px-2 py-0.5 rounded-md border shrink-0 mt-0.5"
                              style={{ color: act.color, backgroundColor: `${act.color}18`, borderColor: `${act.color}40` }}
                            >
                              Set {act.count}
                            </span>
                            <div className="text-xs leading-snug">
                              <span className="font-semibold" style={{ color: act.color }}>{act.name}: </span>
                              <span className="text-[#CBD5E1]">{act.desc.replace(/^.*?:\s*/, '')}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* 8 Ô TRANG BỊ */}
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-xs font-semibold text-[#FFFFFF]">
                      Trang Bị Đang Mặc (8 Ô)
                    </span>
                    <span className="text-[11px] text-[#94A3B8] hidden sm:inline">
                      Chạm hoặc di chuột để xem chi tiết thuộc tính
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {renderEquipSlot(p.weapon, 'weapon', '⚔️', 'Vũ Khí', '/dap khi')}
                    {renderEquipSlot(p.armor, 'armor', '🛡️', 'Áo Giáp', '/dap giap')}
                    {renderEquipSlot(p.pants, 'pants', '👖', 'Quần Chiến', '/dap quan')}
                    {renderEquipSlot(p.necklace, 'necklace', '📿', 'Dây Chuyền', '/dap chuyen')}
                    {renderEquipSlot(p.ring, 'ring', '💍', 'Nhẫn Thần Binh', '/dap nhan')}
                    {renderEquipSlot(p.pet, 'pet', '🐾', 'Linh Thú', '/feed')}
                    {renderEquipSlot(p.shoes, 'shoes', '👟', 'Bảo Vật Đôi Giày', '/dap giay')}
                    {renderEquipSlot(p.hat, 'hat', '👑', 'Bảo Vật Nón', '/dap non')}
                  </div>
                </div>
              </div>

              {/* Footer Action */}
              <div className="px-4 sm:px-5 py-3 border-t border-white/[0.08] bg-[#12151C] flex justify-between items-center shrink-0 flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => { setShowBossProfileModal(false); setShowBossStatModal(true); }}
                  className="btn-ps-primary !bg-[#0A58CA] hover:!bg-[#0847A6] rounded-full text-xs cursor-pointer"
                >
                  <BarChart2 size={14} aria-hidden="true" />
                  <span>Xem Bảng Stat</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowBossProfileModal(false)}
                  className="btn-ps-secondary-dark rounded-full text-xs cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL STAT CHI TIẾT THUỘC TÍNH CHIẾN ĐẤU */}
      {showBossStatModal && bossPlayerSummary && (() => {
        const p = bossPlayerSummary;
        const lvl = Number(p.level || 1);
        const st = calculatePlayerFullStats(p);
        const isDead = Boolean(p.is_dead) || st.currentHp <= 0;

        let potionCount = Number(p.potions !== undefined ? p.potions : 0);
        let reviveCount = Number(p.revives !== undefined ? p.revives : 0);
        if (p.inventory && Array.isArray(p.inventory) && (p.potions === undefined || p.revives === undefined)) {
          potionCount = 0;
          reviveCount = 0;
          for (const it of p.inventory) {
            const id = String(it.id || '').toLowerCase();
            const name = String(it.name || '').toLowerCase();
            const cat = String(it.category || '').toLowerCase();
            const qty = Number(it.quantity || 1) || 1;
            if (id === 'item_health_potion' || name.includes('huyết dược') || name.includes('bình máu') || cat === 'potion') {
              potionCount += qty;
            } else if (id === 'item_revive_amulet' || name.includes('phục sinh') || name.includes('hồi sinh') || cat === 'revive') {
              reviveCount += qty;
            }
          }
        }

        return (
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-[#0B0D11]/85 overscroll-contain"
            onClick={(e) => { if (e.target === e.currentTarget) setShowBossStatModal(false); }}
          >
            <div className="bg-[#131720] border border-white/[0.1] rounded-2xl modal-enter shadow-[0_24px_60px_rgba(0,0,0,0.7)] w-full max-w-3xl max-h-[92vh] flex flex-col relative text-[#F8FAFC] overflow-hidden">
              {/* HEADER */}
              <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-white/[0.08] shrink-0 gap-3 flex-wrap">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative shrink-0">
                    <img
                      src={p.avatar_url || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(p.user_id)}`}
                      alt={p.nickname || 'Avatar'}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(p.user_id || 'player')}`;
                      }}
                      className="w-12 h-12 rounded-lg border border-white/[0.14] object-cover bg-[#12151C]"
                    />
                    <span className="absolute -bottom-1.5 -right-1.5 bg-[#1F242E] text-[#F5A623] tabular-nums font-semibold text-[10px] px-1.5 py-0.5 rounded-md border border-white/[0.14]">
                      Lv.{lvl}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-display font-semibold text-base sm:text-lg text-[#FFFFFF] truncate max-w-[180px] sm:max-w-[240px]">
                        {p.nickname}
                      </h3>
                      {isDead && (
                        <span className="text-[11px] font-medium text-[#F43F5E] bg-[#F43F5E]/10 border border-[#F43F5E]/30 rounded-md px-1.5 py-0.5 shrink-0">
                          Gục Ngã
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-[#94A3B8] tabular-nums mt-0.5">
                      <span>@{p.user_id}</span>
                      <span>·</span>
                      <span className="text-[#F5A623] font-semibold">{new Intl.NumberFormat('vi-VN').format(st.displayCp)} CP</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  {renderPvpRankHeaderBadge(p)}
                  <button
                    type="button"
                    onClick={() => { setShowBossStatModal(false); setShowBossProfileModal(true); }}
                    className="btn-ps-secondary-dark rounded-full min-h-[36px] px-3 py-1.5 text-xs cursor-pointer shrink-0"
                  >
                    <Eye size={14} aria-hidden="true" />
                    <span className="hidden sm:inline">Profile</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowBossStatModal(false)}
                    className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.14] text-white flex items-center justify-center transition-colors duration-150 shrink-0 cursor-pointer"
                    aria-label="Đóng"
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* SCROLLABLE CONTENT */}
              <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar overscroll-contain p-4 sm:p-5 space-y-4">
                {/* 1. SINH MỆNH (HP) & VẬT PHẨM SINH TỒN */}
                <div className="bg-[#12151C] border border-white/[0.08] rounded-lg p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#FFFFFF]">Sinh Mệnh (HP)</span>
                      <span className="text-[11px] tabular-nums font-semibold text-[#10B981] bg-[#10B981]/10 border border-[#10B981]/25 px-2 py-0.5 rounded-md">
                        {st.hpPct.toFixed(1)}%
                      </span>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap text-xs tabular-nums">
                      <span className="bg-[#171A21] border border-white/[0.08] px-2.5 py-1 rounded-md text-[#CBD5E1]">
                        Máu: <strong className="text-[#FFFFFF]">{potionCount.toLocaleString()}</strong>
                      </span>
                      <span className="bg-[#171A21] border border-white/[0.08] px-2.5 py-1 rounded-md text-[#CBD5E1]">
                        Hồi sinh: <strong className="text-[#F5A623]">{reviveCount.toLocaleString()}</strong>
                      </span>
                    </div>
                  </div>

                  <div className="text-lg sm:text-xl tabular-nums font-semibold text-[#FFFFFF]">
                    {new Intl.NumberFormat('vi-VN').format(st.currentHp)} <span className="text-sm text-[#94A3B8]">/</span> {new Intl.NumberFormat('vi-VN').format(st.maxHp)}
                  </div>

                  <div className="w-full h-2 bg-[#1F242E] rounded-full overflow-hidden border border-white/[0.08]">
                    <div
                      className="h-full bg-[#F43F5E] rounded-full transition-[width] duration-300"
                      style={{ width: `${st.hpPct}%` }}
                    />
                  </div>
                </div>

                {/* 2. NHÓM CÔNG KÍCH & XUYÊN PHÁ */}
                <div>
                  <div className="text-xs font-semibold text-[#FFFFFF] mb-2">
                    Công Kích &amp; Đột Phá
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="bg-[#12151C] border border-white/[0.08] rounded-lg p-3">
                      <div className="text-[11px] text-[#CBD5E1]">Tấn Công</div>
                      <div className="text-sm sm:text-base tabular-nums font-semibold text-[#10B981] my-0.5 truncate" title={`${new Intl.NumberFormat('vi-VN').format(st.totalAttack)} DMG`}>
                        {new Intl.NumberFormat('vi-VN').format(st.totalAttack)}
                      </div>
                      <div className="text-[10.5px] text-[#94A3B8]">Sát thương / đòn</div>
                    </div>

                    <div className="bg-[#12151C] border border-white/[0.08] rounded-lg p-3">
                      <div className="text-[11px] text-[#CBD5E1]">Xuyên Giáp</div>
                      <div className="text-sm sm:text-base tabular-nums font-semibold text-[#F5A623] my-0.5">
                        {st.armorPenDisplay}%
                      </div>
                      <div className="text-[10.5px] text-[#94A3B8] tabular-nums">Max 70%</div>
                    </div>

                    <div className="bg-[#12151C] border border-white/[0.08] rounded-lg p-3">
                      <div className="text-[11px] text-[#CBD5E1]">Chí Mạng</div>
                      <div className="text-sm sm:text-base tabular-nums font-semibold text-[#FFFFFF] my-0.5">
                        {st.rawCritPct}%
                      </div>
                      <div className="text-[10.5px] text-[#94A3B8] tabular-nums">Thực {st.effectiveCritPct}% · Max 95%</div>
                    </div>

                    <div className="bg-[#12151C] border border-white/[0.08] rounded-lg p-3">
                      <div className="text-[11px] text-[#CBD5E1]">ST Chí Mạng</div>
                      <div className="text-sm sm:text-base tabular-nums font-semibold text-[#F5A623] my-0.5">
                        {st.critTotalPct}%
                      </div>
                      <div className="text-[10.5px] text-[#94A3B8] tabular-nums">Hệ số x{st.critDamageMultiplier.toFixed(2)}</div>
                    </div>
                  </div>
                </div>

                {/* 3. NHÓM PHÒNG THỦ & CƠ ĐỘNG */}
                <div>
                  <div className="text-xs font-semibold text-[#FFFFFF] mb-2">
                    Phòng Thủ &amp; Cơ Động
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="bg-[#12151C] border border-white/[0.08] rounded-lg p-3">
                      <div className="text-[11px] text-[#CBD5E1]">Phòng Thủ</div>
                      <div className="text-sm sm:text-base tabular-nums font-semibold text-[#38BDF8] my-0.5 truncate" title={`${new Intl.NumberFormat('vi-VN').format(st.totalDef)} DEF`}>
                        {new Intl.NumberFormat('vi-VN').format(st.totalDef)}
                      </div>
                      <div className="text-[10.5px] text-[#94A3B8]">DEF giảm sát thương</div>
                    </div>

                    <div className="bg-[#12151C] border border-white/[0.08] rounded-lg p-3">
                      <div className="text-[11px] text-[#CBD5E1]">Giảm ST</div>
                      <div className="text-sm sm:text-base tabular-nums font-semibold text-[#38BDF8] my-0.5">
                        {st.rawGearReducPct}%
                      </div>
                      <div className="text-[10.5px] text-[#94A3B8] tabular-nums">Thực {st.effectiveGearReducPct}% · Max 80%</div>
                    </div>

                    <div className="bg-[#12151C] border border-white/[0.08] rounded-lg p-3">
                      <div className="text-[11px] text-[#CBD5E1]">Kháng CM</div>
                      <div className="text-sm sm:text-base tabular-nums font-semibold text-[#FFFFFF] my-0.5">
                        {st.rawCritResPctDisplay}%
                      </div>
                      <div className="text-[10.5px] text-[#94A3B8] tabular-nums">Thực {st.effectiveCritResPct}% · Max 95%</div>
                    </div>

                    <div className="bg-[#12151C] border border-white/[0.08] rounded-lg p-3">
                      <div className="text-[11px] text-[#CBD5E1]">Tốc Độ</div>
                      <div className="text-sm sm:text-base tabular-nums font-semibold text-[#10B981] my-0.5">
                        {new Intl.NumberFormat('vi-VN').format(st.totalAgility)}
                      </div>
                      <div className="text-[10.5px] text-[#94A3B8] tabular-nums">Né {st.dodgePct}%</div>
                    </div>
                  </div>
                </div>

                {/* 4. KÍCH HOẠT SET ĐỒ */}
                {(() => {
                  const activeSets = getPlayerActiveSets(p);
                  return (
                    <div className="bg-[#12151C] border border-white/[0.08] rounded-lg overflow-hidden">
                      <div className="px-3.5 py-2.5 border-b border-white/[0.08] flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#FFFFFF]">Hiệu Ứng Set Đồ (Set Bonus)</span>
                        {activeSets.length > 0 && (
                          <span className="text-[11px] tabular-nums text-[#F5A623]">
                            {activeSets.length} mốc kích hoạt
                          </span>
                        )}
                      </div>
                      {activeSets.length > 0 ? (
                        <div className="divide-y divide-white/[0.06]">
                          {activeSets.map((s, sIdx) => {
                            const badgeCol = s.color || '#F5A623';
                            return (
                              <div key={sIdx} className="p-3 flex items-start gap-2.5 border-l-2" style={{ borderLeftColor: badgeCol }}>
                                <span
                                  className="text-[10px] tabular-nums font-semibold px-2 py-0.5 rounded-md border shrink-0 mt-0.5"
                                  style={{ color: badgeCol, backgroundColor: `${badgeCol}18`, borderColor: `${badgeCol}40` }}
                                >
                                  Set {s.count}
                                </span>
                                <div className="text-xs leading-snug">
                                  <div className="font-semibold" style={{ color: badgeCol }}>{s.name}</div>
                                  <div className="text-[11px] text-[#CBD5E1] mt-0.5">{s.desc ? s.desc.replace(/^.*?:\s*/, '') : ''}</div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="p-3.5 text-xs text-[#94A3B8]">
                          Chưa kích hoạt hiệu ứng Set nào. Mặc từ 2, 4 hoặc 6 món cùng hệ để kích hoạt thuộc tính bộ.
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* FOOTER ACTIONS */}
              <div className="px-4 sm:px-5 py-3 border-t border-white/[0.08] bg-[#12151C] flex justify-between items-center shrink-0 flex-wrap gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => { setShowBossStatModal(false); setShowBossProfileModal(true); }}
                    className="btn-ps-primary !bg-[#0A58CA] hover:!bg-[#0847A6] rounded-full text-xs cursor-pointer"
                  >
                    <Eye size={14} aria-hidden="true" />
                    <span>Profile &amp; 8 Trang Bị</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setShowBossStatModal(false); setShowBagModal(true); }}
                    className="btn-ps-secondary-dark rounded-full text-xs cursor-pointer"
                  >
                    <Package size={14} aria-hidden="true" />
                    <span>Mở Túi Đồ</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBossStatModal(false)}
                  className="btn-ps-secondary-dark rounded-full text-xs cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL OTP LIÊN KẾT TÀI KHOẢN GAME & WEB */}
      {showLinkOtpModal && (
        <div
          className="fixed inset-0 bg-[#0B0D11]/85 z-50 flex items-center justify-center p-3 sm:p-4 overscroll-contain"
          onClick={(e) => { if (e.target === e.currentTarget) setShowLinkOtpModal(false); }}
        >
          <div className="bg-[#131720] border border-white/[0.1] rounded-2xl modal-enter shadow-[0_24px_60px_rgba(0,0,0,0.7)] w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden text-left text-[#F8FAFC]">
            {/* Header */}
            <div className="px-4 sm:px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
              <div>
                <h3 className="font-display text-base font-semibold text-[#FFFFFF]">
                  Liên Kết Tài Khoản Game (OTP)
                </h3>
                <p className="text-xs text-[#CBD5E1] mt-0.5">Xác nhận 1 lần duy nhất · Hiệu lực 2 phút</p>
              </div>
              <button
                type="button"
                onClick={() => setShowLinkOtpModal(false)}
                className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.14] text-white flex items-center justify-center transition-colors duration-150 shrink-0 cursor-pointer"
                aria-label="Đóng"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar overscroll-contain p-4 sm:p-5 space-y-4">
              {/* Khung mã OTP */}
              <div className={`bg-[#12151C] border border-dashed rounded-lg p-5 text-center ${linkOtpCountdown > 0 ? 'border-white/[0.2]' : 'border-[#F43F5E]/50'}`}>
                <span className={`text-xs font-medium block mb-2 ${linkOtpCountdown > 0 ? 'text-[#CBD5E1]' : 'text-[#F43F5E]'}`}>
                  {linkOtpCountdown > 0 ? 'Mã OTP liên kết của bạn' : 'Mã OTP đã hết hạn'}
                </span>
                <div className={`text-4xl sm:text-5xl font-bold tabular-nums tracking-[0.22em] pl-[0.22em] my-1 ${
                  linkOtpCountdown > 0 ? 'text-[#F5A623]' : 'text-[#94A3B8] line-through opacity-60'
                }`}>
                  {linkOtpCode || '------'}
                </div>

                <div className="flex items-center justify-center gap-3 mt-4 flex-wrap">
                  <button
                    type="button"
                    disabled={linkOtpCountdown <= 0}
                    onClick={() => {
                      if (linkOtpCode && linkOtpCountdown > 0) {
                        navigator.clipboard.writeText(linkOtpCode);
                        showToast("Đã sao chép mã OTP!", "success");
                      }
                    }}
                    className="btn-ps-primary !bg-[#0A58CA] hover:!bg-[#0847A6] rounded-full min-h-[36px] px-3.5 py-1.5 text-xs cursor-pointer"
                  >
                    <Copy size={13} aria-hidden="true" />
                    <span>Sao Chép Mã</span>
                  </button>
                  <span className="text-xs text-[#CBD5E1] tabular-nums">
                    Còn lại:{' '}
                    <strong className={`font-semibold ${linkOtpCountdown > 30 ? 'text-[#10B981]' : linkOtpCountdown > 0 ? 'text-[#F5A623]' : 'text-[#F43F5E]'}`}>
                      {Math.floor(linkOtpCountdown / 60)}:{(linkOtpCountdown % 60).toString().padStart(2, '0')}
                    </strong>
                  </span>
                </div>
              </div>

              {/* Cảnh báo nền tảng đích */}
              {linkOtpTarget === 'discord' && (
                <div className="p-3 rounded-lg bg-[#5865F2]/10 border border-[#5865F2]/30 text-[#FFFFFF] text-xs flex items-start gap-2.5">
                  <AlertCircle size={15} className="text-[#5865F2] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <strong className="block font-semibold mb-0.5">Mã OTP dành riêng cho Discord</strong>
                    <span className="text-[#CBD5E1]">
                      Mở Discord và gõ <code className="bg-[#12151C] px-1.5 py-0.5 rounded text-[#F5A623] font-mono">/link {linkOtpCode}</code> hoặc <code className="bg-[#12151C] px-1.5 py-0.5 rounded text-[#F5A623] font-mono">mlink {linkOtpCode}</code>.
                    </span>
                  </div>
                </div>
              )}
              {linkOtpTarget === 'tiktok' && (
                <div className="p-3 rounded-lg bg-[#F43F5E]/10 border border-[#F43F5E]/30 text-[#FFFFFF] text-xs flex items-start gap-2.5">
                  <AlertCircle size={15} className="text-[#F43F5E] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <strong className="block font-semibold mb-0.5">Mã OTP dành cho TikTok Live</strong>
                    <span className="text-[#CBD5E1]">
                      Vào livestream đang phát và bình luận: <code className="bg-[#12151C] px-1.5 py-0.5 rounded text-[#F5A623] font-mono">link {linkOtpCode}</code>.
                    </span>
                  </div>
                </div>
              )}

              {/* 2 Cách xác nhận */}
              <div className="bg-[#12151C] border border-white/[0.08] rounded-lg divide-y divide-white/[0.06]">
                <div className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <DiscordIcon className="w-4 h-4 text-[#5865F2] shrink-0 mt-0.5" />
                    <div className="min-w-0 text-xs text-[#CBD5E1]">
                      <p className="font-semibold text-[#FFFFFF] mb-0.5">Cách 1: Gõ lệnh trong Discord</p>
                      <p className="leading-relaxed">
                        Vào{' '}
                        <a href={DISCORD_INVITE_URL} target="_blank" rel="noreferrer" className="text-[#38BDF8] hover:underline font-medium">
                          Server Discord
                        </a>
                        , gõ <code className="px-1.5 py-0.5 rounded bg-[#171A21] text-[#F5A623] font-mono border border-white/[0.08]">/link {linkOtpCode}</code> hoặc <code className="px-1.5 py-0.5 rounded bg-[#171A21] text-[#F5A623] font-mono border border-white/[0.08]">mlink {linkOtpCode}</code>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={linkOtpCountdown <= 0}
                    onClick={() => {
                      if (linkOtpCode && linkOtpCountdown > 0) {
                        navigator.clipboard.writeText(`/link ${linkOtpCode}`);
                        showToast(`Đã sao chép: /link ${linkOtpCode}`, "success");
                      }
                    }}
                    className="btn-ps-secondary-dark rounded-full min-h-[34px] px-3 py-1.5 text-xs shrink-0 cursor-pointer"
                  >
                    <Copy size={13} aria-hidden="true" />
                    <span>Chép Lệnh</span>
                  </button>
                </div>

                <div className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Zap size={15} className="text-[#F43F5E] shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="min-w-0 text-xs text-[#CBD5E1]">
                      <p className="font-semibold text-[#FFFFFF] mb-0.5">Cách 2: Bình luận trên Live TikTok</p>
                      <p className="leading-relaxed">
                        Bình luận trên live: <code className="px-1.5 py-0.5 rounded bg-[#171A21] text-[#F5A623] font-mono border border-white/[0.08]">link {linkOtpCode}</code> hoặc <code className="px-1.5 py-0.5 rounded bg-[#171A21] text-[#F5A623] font-mono border border-white/[0.08]">lk {linkOtpCode}</code>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={linkOtpCountdown <= 0}
                    onClick={() => {
                      if (linkOtpCode && linkOtpCountdown > 0) {
                        navigator.clipboard.writeText(`link ${linkOtpCode}`);
                        showToast(`Đã sao chép: link ${linkOtpCode}`, "success");
                      }
                    }}
                    className="btn-ps-secondary-dark rounded-full min-h-[34px] px-3 py-1.5 text-xs shrink-0 cursor-pointer"
                  >
                    <Copy size={13} aria-hidden="true" />
                    <span>Chép Lệnh</span>
                  </button>
                </div>
              </div>

              {/* Trạng thái chờ */}
              {linkOtpCountdown > 0 ? (
                <div className="bg-[#12151C] border border-white/[0.08] p-3 rounded-lg flex items-center justify-center gap-2 text-xs text-[#CBD5E1]">
                  <Loader2 size={14} className="animate-spin text-[#F5A623] shrink-0" aria-hidden="true" />
                  <span>Đang chờ xác nhận liên kết từ hệ thống…</span>
                </div>
              ) : (
                <div className="p-3 rounded-lg bg-[#F43F5E]/10 border border-[#F43F5E]/30 flex items-center justify-center gap-2 text-xs text-[#F43F5E] font-medium">
                  <AlertCircle size={14} className="shrink-0" aria-hidden="true" />
                  <span>Mã OTP đã hết hạn. Bấm &ldquo;Lấy Mã Mới&rdquo; để tạo mã khác.</span>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-4 sm:px-5 py-3 border-t border-white/[0.08] bg-[#12151C] flex justify-between items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleGenerateLinkOtp}
                disabled={isGeneratingOtp}
                className={linkOtpCountdown <= 0 ? 'btn-ps-primary !bg-[#0A58CA] hover:!bg-[#0847A6] rounded-full text-xs cursor-pointer' : 'btn-ps-secondary-dark rounded-full text-xs cursor-pointer'}
              >
                <RefreshCw size={13} className={isGeneratingOtp ? 'animate-spin' : ''} aria-hidden="true" />
                <span>{linkOtpCountdown <= 0 ? 'Lấy Mã Mới' : 'Đổi Mã Khác'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowLinkOtpModal(false)}
                className="btn-ps-secondary-dark rounded-full text-xs cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL TÚI ĐỒ & QUẢN LÝ TRANG BỊ (INVENTORY) */}
      {showBagModal && bossPlayerSummary && (() => {
        const p = bossPlayerSummary;
        const rawInv = Array.isArray(p.inventory) ? p.inventory : (Array.isArray(p.weapon?.inventory) ? p.weapon.inventory : []);

        const equippedIds = new Set([
          p.weapon?.id,
          p.armor?.id,
          p.pants?.id,
          p.pet?.id,
          p.ring?.id,
          p.necklace?.id,
          p.shoes?.id
        ].filter(Boolean));

        const rawInvWithIndex = rawInv.map((item, originalIdx) => ({
          ...item,
          _rawIndex: originalIdx
        }));

        const unequippedInventory = rawInvWithIndex.filter(item => {
          if (!item) return false;
          if (item.is_equipped || item.equipped) return false;
          if (item.id && equippedIds.has(item.id)) return false;
          return true;
        }).sort((a, b) => {
          const weightA = getItemTierWeight(a);
          const weightB = getItemTierWeight(b);
          if (weightB !== weightA) return weightB - weightA;

          const starsA = Number(a.stars || 1);
          const starsB = Number(b.stars || 1);
          if (starsB !== starsA) return starsB - starsA;

          const plusA = Number(a.plus || 0);
          const plusB = Number(b.plus || 0);
          if (plusB !== plusA) return plusB - plusA;

          const skillLvlA = Number(a.skill_level || 1);
          const skillLvlB = Number(b.skill_level || 1);
          if (skillLvlB !== skillLvlA) return skillLvlB - skillLvlA;

          const qtyA = Number(a.quantity || 1);
          const qtyB = Number(b.quantity || 1);
          if (qtyB !== qtyA) return qtyB - qtyA;

          return 0;
        });

        const filteredInventory = unequippedInventory.filter(item => {
          if (activeBagCategory === 'all') return true;
          return getCategoryOfItem(item) === activeBagCategory;
        });

        return (
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-[#0B0D11]/85 overscroll-contain"
            onClick={(e) => { if (e.target === e.currentTarget) setShowBagModal(false); }}
          >
            <div className="bg-[#131720] border border-white/[0.1] rounded-2xl modal-enter shadow-[0_24px_60px_rgba(0,0,0,0.7)] w-full max-w-4xl max-h-[92vh] flex flex-col relative text-[#F8FAFC] overflow-hidden">
              {/* Header */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 px-4 sm:px-5 py-3.5 border-b border-white/[0.08] shrink-0">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-display font-semibold text-base sm:text-lg text-[#FFFFFF]">
                      Túi Đồ &amp; Kho Trang Bị
                    </h3>
                    <span className="text-[11px] font-medium text-[#CBD5E1] bg-[#12151C] border border-white/[0.08] rounded-md px-2 py-0.5">
                      {p.nickname}
                    </span>
                  </div>
                  <p className="text-xs text-[#CBD5E1] mt-0.5 tabular-nums">
                    Trong túi: <strong className="text-[#F5A623]">{unequippedInventory.length}</strong> món · Lực chiến: <strong className="text-[#FFFFFF]">{new Intl.NumberFormat('vi-VN').format(p.cp || 0)} CP</strong>
                  </p>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto justify-end flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      setShowBagModal(false);
                      fetchAuctionMarketData();
                      setShowAuctionModal(true);
                    }}
                    className="btn-ps-primary !bg-[#0A58CA] hover:!bg-[#0847A6] rounded-full min-h-[36px] px-3 py-1.5 text-xs cursor-pointer"
                  >
                    <span>Sàn Đấu Giá</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowBagModal(false);
                      setShowForgeModal(true);
                    }}
                    className="btn-ps-secondary-dark rounded-full min-h-[36px] px-3 py-1.5 text-xs cursor-pointer"
                  >
                    <span>Lò Rèn</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleExecuteBagAction('dismantle_all')}
                    disabled={isPerformingBagAction || unequippedInventory.length === 0}
                    className="btn-ps-danger rounded-full min-h-[36px] px-3 py-1.5 text-xs cursor-pointer"
                    title="Phân giải các món đồ rác không dùng để nhận lượt đánh boss"
                  >
                    <Trash2 size={13} aria-hidden="true" />
                    <span>Dọn Rác</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowBagModal(false)}
                    className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.14] text-white flex items-center justify-center transition-colors duration-150 shrink-0 cursor-pointer"
                    aria-label="Đóng"
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Filter Tabs Bar */}
              <div className="px-4 sm:px-5 border-b border-white/[0.08] bg-[#12151C] flex items-center gap-1 overflow-x-auto scrollbar-hide shrink-0">
                {[
                  { id: 'all', label: `Tất Cả (${unequippedInventory.length})` },
                  { id: 'weapon', label: 'Vũ Khí' },
                  { id: 'armor', label: 'Áo Giáp' },
                  { id: 'pants', label: 'Quần Chiến' },
                  { id: 'necklace', label: 'Dây Chuyền' },
                  { id: 'ring', label: 'Nhẫn' },
                  { id: 'shoes', label: 'Giày' },
                  { id: 'hat', label: 'Nón' },
                  { id: 'pet', label: 'Linh Thú' },
                  { id: 'material', label: 'Nguyên Liệu' },
                ].map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveBagCategory(tab.id);
                      setBagVisibleCount(30);
                    }}
                    className={`py-2.5 px-3 text-xs font-medium border-b-2 transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                      activeBagCategory === tab.id
                        ? 'border-[#0A58CA] text-[#F8FAFC]'
                        : 'border-transparent text-[#94A3B8] hover:text-[#CBD5E1]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Content Scrollable */}
              <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar overscroll-contain p-4 sm:p-5">
                {filteredInventory.length === 0 ? (
                  <div className="p-10 text-center bg-[#12151C] rounded-lg border border-dashed border-white/[0.12]">
                    <p className="text-[#FFFFFF] font-semibold text-sm">Không có trang bị nào trong mục này</p>
                    <p className="text-[#CBD5E1] text-xs mt-1">Săn Boss trên Live hoặc mở Rương Hoàng Kim để nhận trang bị.</p>
                  </div>
                ) : (() => {
                  const displayedInventory = filteredInventory.slice(0, bagVisibleCount);
                  return (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {displayedInventory.map((item, idx) => {
                        const category = getCategoryOfItem(item);
                        const isShoes = (category === 'shoes') || String(item?.category || '').toLowerCase() === 'shoes' || String(item?.name || '').toLowerCase().includes('giày');
                        const isHat = (category === 'hat') || String(item?.category || '').toLowerCase() === 'hat' || String(item?.name || '').toLowerCase().includes('nón') || String(item?.name || '').toLowerCase().includes('mũ');
                        const tier = getBossTierStyle(item.tier);
                        const starsCount = Math.max(1, Math.min(5, Number(item.stars || 1)));
                        const isLoadingThis = isPerformingBagAction && (bagActionLoadingItem === (item.id || item.name || idx) || bagActionLoadingItem === 'all');

                        return (
                          <div
                            key={idx}
                            role="button"
                            tabIndex={0}
                            className="bg-[#12151C] border border-white/[0.08] hover:border-white/[0.16] border-l-2 rounded-lg p-3 flex flex-col justify-between transition-[border-color] duration-150 relative cursor-pointer"
                            style={{ borderLeftColor: tier.color }}
                            onMouseEnter={(e) => showItemTooltip(item, e, category)}
                            onMouseMove={updateItemTooltipPos}
                            onMouseLeave={hideItemTooltip}
                            onClick={(e) => handleItemCardClick(item, e, category)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                handleItemCardClick(item, e, category);
                              }
                            }}
                          >
                            <div className="flex items-start gap-3">
                              {renderUniversalItemThumb(item, category, { sizeClass: 'w-14 h-14', imgSizeClass: 'w-11 h-11', defaultIcon: '⚔️' })}

                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-1.5">
                                  <span className="font-semibold text-xs sm:text-sm text-[#FFFFFF] truncate">
                                    {item.name}{item.plus ? <span className="text-[#F5A623]"> +{item.plus}</span> : ''}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); handleItemCardClick(item, e, category); }}
                                    className="w-5 h-5 rounded-md bg-[#171A21] hover:bg-[#1F242E] text-[#CBD5E1] hover:text-[#FFFFFF] flex items-center justify-center text-[10px] border border-white/[0.08] shrink-0 cursor-pointer"
                                    aria-label="Xem thông số chi tiết"
                                  >
                                    i
                                  </button>
                                </div>

                                <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                                  <span
                                    className="text-[10px] font-medium px-1.5 py-0.5 rounded-md border uppercase shrink-0"
                                    style={{ color: tier.color, background: tier.bg, borderColor: tier.border }}
                                  >
                                    {tier.label}
                                  </span>
                                  {!isShoes && !isHat && category !== 'material' && starsCount > 0 && (
                                    <span className="inline-flex items-center gap-0.5 text-[10px] tabular-nums font-medium text-[#F5A623] bg-[#131720] border border-white/[0.09] px-1.5 py-0.5 rounded-md shrink-0">
                                      <Star size={10} className="fill-current" aria-hidden="true" />
                                      <span>{starsCount} Sao</span>
                                    </span>
                                  )}
                                </div>

                                {/* Stats */}
                                <div className="text-[11px] text-[#CBD5E1] tabular-nums mt-1.5 space-y-0.5">
                                  {category === 'weapon' && (() => {
                                    const wStats = getWeaponStats(item);
                                    const baseDmg = wStats.baseDmg;
                                    const plusVal = Number(item.plus || 0);
                                    return (
                                      <span className="text-[#10B981] block">
                                        +{baseDmg.toLocaleString()} DMG {plusVal ? `(+${Math.round(baseDmg * plusVal * 0.25).toLocaleString()})` : ''}
                                      </span>
                                    );
                                  })()}
                                  {category === 'armor' && (() => {
                                    const bHp = Number(item.base_hp || (item.tier?.toLowerCase().includes('thượng cổ') ? 450000 : (item.tier?.toLowerCase().includes('cổ đại') ? 180000 : (item.tier?.toLowerCase().includes('tối thượng') ? 75000 : (item.tier?.toLowerCase().includes('thần thoại') ? 30000 : (item.tier?.toLowerCase().includes('epic') ? 12000 : 4500))))));
                                    const bDef = Number(item.base_def || (item.tier?.toLowerCase().includes('thượng cổ') ? 45000 : (item.tier?.toLowerCase().includes('cổ đại') ? 18000 : (item.tier?.toLowerCase().includes('tối thượng') ? 7500 : (item.tier?.toLowerCase().includes('thần thoại') ? 3000 : (item.tier?.toLowerCase().includes('epic') ? 1200 : 450))))));
                                    const sMult = Math.pow(2, Math.max(0, (item.stars || 1) - 1));
                                    const totHp = Math.round(bHp * (1 + 0.25 * (item.plus || 0)) * sMult);
                                    const totDef = Math.round(bDef * (1 + 0.25 * (item.plus || 0)) * sMult);
                                    return (
                                      <span className="text-[#10B981] block">
                                        +{totHp.toLocaleString()} HP · <span className="text-[#38BDF8]">+{totDef.toLocaleString()} DEF</span>
                                      </span>
                                    );
                                  })()}
                                  {category === 'pants' && (() => {
                                    const pStats = getPantsStats(item);
                                    const sMult = Math.pow(2, Math.max(0, (item.stars || 1) - 1));
                                    const totHp = Math.round(pStats.baseHp * (1 + 0.25 * (item.plus || 0)) * sMult);
                                    const totDef = Math.round(pStats.baseDef * (1 + 0.25 * (item.plus || 0)) * sMult);
                                    return (
                                      <span className="text-[#10B981] block">
                                        +{pStats.defPercent}% DEF · +{pStats.hpPercent}% HP (+{totHp.toLocaleString()} / +{totDef.toLocaleString()})
                                      </span>
                                    );
                                  })()}
                                  {category === 'necklace' && (() => {
                                    const nStats = getNecklaceStats(item);
                                    return <span className="text-[#F5A623] block">+{nStats.dmgPercent}% DMG toàn bộ</span>;
                                  })()}
                                  {category === 'ring' && (() => {
                                    const rStats = getRingStats(item);
                                    const rStars = Math.max(1, Math.min(5, Number(item.stars || 1)));
                                    const starMult = Math.pow(3, rStars - 1);
                                    const totRingDmg = Math.round(rStats.baseDmgPercent * starMult);
                                    const totRingHp = Math.round((rStats.baseHpPercent || rStats.baseDmgPercent) * starMult);
                                    const totRingDef = Math.round((rStats.baseDefPercent || rStats.baseDmgPercent) * starMult);
                                    const skPct = rStats.skillPct;
                                    return (
                                      <>
                                        <span className="text-[#F5A623] block">
                                          +{totRingDmg.toLocaleString()}% DMG · <span className="text-[#10B981]">+{totRingHp.toLocaleString()}% HP</span> · <span className="text-[#38BDF8]">+{totRingDef.toLocaleString()}% DEF</span> {skPct ? `· ${skPct}%` : ''}
                                        </span>
                                        <span className="text-[#94A3B8] block text-[10px]">
                                          {item.skill_level > 0 ? `Tuyệt kỹ Lv.${item.skill_level} (${getRingSkillProcStr(item)})` : `Tỉ lệ ${getRingSkillProcStr(item)}`}
                                        </span>
                                      </>
                                    );
                                  })()}
                                  {category === 'pet' && <div className="mt-0.5">{renderPetStatBadges(item, { small: true })}</div>}
                                  {category === 'shoes' && (() => {
                                    const sTier = (item.tier || '').toLowerCase();
                                    const sPlus = Number(item.plus || 0);
                                    let baseAgi = Number(item.base_agility || (sTier.includes('huyền thoại') || sTier.includes('legendary') ? 300 : 80));
                                    const enhanceBonusAgi = Math.round(baseAgi * sPlus * 0.25);
                                    return (
                                      <span className="text-[#38BDF8] block">
                                        +{baseAgi.toLocaleString()} Tốc Độ {sPlus > 0 ? `(+${enhanceBonusAgi.toLocaleString()})` : ''}
                                      </span>
                                    );
                                  })()}
                                  {category === 'hat' && (() => {
                                    const hPlus = Number(item.plus || 0);
                                    const hEnhMult = 1.0 + 0.25 * hPlus;
                                    const basePen = Number(item.base_armor_pen_pct || 300);
                                    const baseReduc = Number(item.base_dmg_reduction_pct || 300);
                                    const baseDefPct = Number(item.base_def_pct || 3000);
                                    const totPen = Math.round(basePen * hEnhMult);
                                    const totReduc = Math.round(baseReduc * hEnhMult);
                                    const totDefPct = Math.round(baseDefPct * hEnhMult);
                                    const hSkillLvl = Number(item.skill_level || 0) || (item.tier?.toLowerCase().includes('huyền thoại') ? 1 : 0);
                                    const hSkillProc = Number(item.skill_proc_rate || 0) || (item.tier?.toLowerCase().includes('huyền thoại') ? 0.01 : 0);
                                    const hSkillPct = Math.round(hSkillProc * 100);
                                    return (
                                      <>
                                        <span className="text-[#F43F5E] block">
                                          +{totPen.toLocaleString()}% Xuyên · +{totReduc.toLocaleString()}% Giảm ST · +{totDefPct.toLocaleString()}% DEF
                                        </span>
                                        {(hSkillPct > 0 || hSkillLvl > 0) && (
                                          <span className="text-[#F5A623] block text-[10px]">
                                            Miễn nhiễm {hSkillPct || 1}% (Lv.{hSkillLvl || 1})
                                          </span>
                                        )}
                                      </>
                                    );
                                  })()}
                                  {category === 'material' && (
                                    <span className="text-[#38BDF8] block">
                                      Số lượng: x{Number(item.quantity || 1).toLocaleString()} {item.id === 'item_essence_stone' || (item.name || '').toLowerCase().includes('tinh hoa') ? 'Viên' : 'Tinh Thể'}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Nút hành động */}
                            <div className="flex items-center gap-1.5 mt-3 pt-2.5 border-t border-white/[0.06]">
                              {category === 'material' ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={isPerformingBagAction}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedItemToList({ ...item, originalIndex: item._rawIndex !== undefined ? item._rawIndex : idx });
                                      setListingPrice(100);
                                      setListingSellQuantity(Math.min(item.quantity || 1, 1));
                                      setListingPassword('');
                                      setShowListItemModal(true);
                                    }}
                                    className="btn-ps-primary !bg-[#0A58CA] hover:!bg-[#0847A6] rounded-full flex-1 min-h-[36px] py-1.5 px-2.5 text-xs cursor-pointer"
                                  >
                                    <span>Treo Đấu Giá</span>
                                  </button>
                                  <span className="py-1.5 px-2.5 bg-[#171A21] border border-white/[0.08] rounded-md text-[10.5px] text-[#F5A623] whitespace-nowrap">
                                    Lệnh: /dap nhan
                                  </span>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    disabled={isPerformingBagAction}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleExecuteBagAction('equip', item, item._rawIndex !== undefined ? item._rawIndex : idx);
                                    }}
                                    className="btn-ps-primary !bg-[#0A58CA] hover:!bg-[#0847A6] rounded-full flex-1 min-h-[36px] py-1.5 px-2.5 text-xs cursor-pointer"
                                  >
                                    {isLoadingThis ? <Loader2 size={13} className="animate-spin" aria-hidden="true" /> : <Swords size={13} aria-hidden="true" />}
                                    <span>Mặc</span>
                                  </button>

                                  <button
                                    type="button"
                                    disabled={isPerformingBagAction}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedItemToList({ ...item, originalIndex: item._rawIndex !== undefined ? item._rawIndex : idx });
                                      setListingPrice(100);
                                      setListingSellQuantity(1);
                                      setListingPassword('');
                                      setShowListItemModal(true);
                                    }}
                                    className="btn-ps-secondary-dark rounded-full min-h-[36px] px-2.5 py-1.5 text-xs cursor-pointer"
                                  >
                                    <span>Treo Bán</span>
                                  </button>

                                  {(() => {
                                    const itemPlus = parseInt(item.plus || 0);
                                    const itemStars = parseInt(item.stars || 1);
                                    const itemSkill = parseInt(item.skill_level || 0);
                                    const isRing = item.category === 'ring' || (item.name && item.name.toLowerCase().includes('nhẫn'));
                                    const isEnhanced = itemPlus > 0 || (isRing && (itemStars > 1 || itemSkill > 0));
                                    return (
                                      <button
                                        type="button"
                                        disabled={isPerformingBagAction || isEnhanced}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          if (isEnhanced) {
                                            showToast(`Trang bị [${item.name}] đã được cường hóa, không thể phân giải hay xóa!`, "error");
                                            return;
                                          }
                                          handleExecuteBagAction('delete', item, item._rawIndex !== undefined ? item._rawIndex : idx);
                                        }}
                                        className={`min-h-[36px] px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors duration-150 flex items-center justify-center border ${
                                          isEnhanced
                                            ? 'bg-[#171A21] text-[#94A3B8] border-white/[0.06] cursor-not-allowed opacity-40'
                                            : 'bg-[#F43F5E]/10 hover:bg-[#F43F5E] text-[#F43F5E] hover:text-[#FFFFFF] border-[#F43F5E]/30 cursor-pointer disabled:opacity-50'
                                        }`}
                                        aria-label="Xóa trang bị"
                                        title={isEnhanced ? `Trang bị đã cường hóa${itemPlus > 0 ? ` (+${itemPlus})` : ''}, được bảo vệ không thể xóa` : "Xóa trang bị và nhận lượt đánh boss"}
                                      >
                                        <Trash2 size={13} aria-hidden="true" />
                                      </button>
                                    );
                                  })()}
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}

                      {filteredInventory.length > bagVisibleCount && (
                        <div className="col-span-full py-3 flex flex-col sm:flex-row items-center justify-center gap-3 bg-[#12151C] border border-white/[0.08] rounded-lg p-3.5 mt-1">
                          <span className="text-xs text-[#CBD5E1] tabular-nums">
                            Hiển thị <strong className="text-[#FFFFFF]">{displayedInventory.length}</strong> / <strong className="text-[#FFFFFF]">{filteredInventory.length}</strong> món
                          </span>
                          <button
                            type="button"
                            onClick={() => setBagVisibleCount(prev => prev + 30)}
                            className="btn-ps-secondary-dark rounded-full min-h-[36px] px-4 py-1.5 text-xs cursor-pointer"
                          >
                            <span>Xem thêm ({filteredInventory.length - bagVisibleCount} món)</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* Footer Action */}
              <div className="px-4 sm:px-5 py-3 border-t border-white/[0.08] bg-[#12151C] flex justify-between items-center shrink-0 gap-2 flex-wrap">
                <span className="text-xs text-[#94A3B8]">
                  Trang bị hoặc xóa đồ sẽ tự động đồng bộ vào nhân vật.
                </span>
                <button
                  type="button"
                  onClick={() => setShowBagModal(false)}
                  className="btn-ps-secondary-dark rounded-full text-xs cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL CON: TREO BÁN LÊN SÀN ĐẤU GIÁ */}
      {showListItemModal && selectedItemToList && (() => {
        const item = selectedItemToList;
        const category = getCategoryOfItem(item);
        const isShoes = (category === 'shoes') || String(item?.category || '').toLowerCase() === 'shoes' || String(item?.name || '').toLowerCase().includes('giày');
        const isHat = (category === 'hat') || String(item?.category || '').toLowerCase() === 'hat' || String(item?.name || '').toLowerCase().includes('nón') || String(item?.name || '').toLowerCase().includes('mũ');
        const tier = getBossTierStyle(item?.tier);
        const numStars = Number(item?.stars);
        const starsCount = Math.max(1, Math.min(5, isNaN(numStars) || numStars < 1 ? 1 : numStars));
        const isStackable = category === 'material' || (item?.quantity && item.quantity > 1);
        const maxQty = item?.quantity || 1;
        const safePrice = Math.max(1, Number(listingPrice) || 0);
        const feeCoins = Math.round(safePrice * 0.20);
        const netReceive = safePrice - feeCoins;

        return (
          <div
            className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4 bg-[#0B0D11]/85 overscroll-contain overflow-y-auto"
            onClick={(e) => { if (e.target === e.currentTarget) setShowListItemModal(false); }}
          >
            <div className="bg-[#131720] border border-white/[0.1] rounded-2xl modal-enter shadow-[0_24px_60px_rgba(0,0,0,0.7)] w-full max-w-md max-h-[92vh] text-[#F8FAFC] relative flex flex-col my-auto overflow-hidden">
              {/* Header */}
              <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-white/[0.08] shrink-0">
                <div>
                  <h3 className="font-display font-semibold text-base text-[#FFFFFF]">
                    Đăng Bán Chợ Xu
                  </h3>
                  <p className="text-xs text-[#CBD5E1] mt-0.5">
                    Giao dịch bằng Xu · Phí sàn 20% khi khớp lệnh
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowListItemModal(false)}
                  className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.14] text-white flex items-center justify-center transition-colors duration-150 shrink-0 cursor-pointer"
                  aria-label="Đóng"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </div>

              {/* Body */}
              <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar overscroll-contain p-4 sm:p-5 space-y-4">
                {/* Preview vật phẩm */}
                <div
                  role="button"
                  tabIndex={0}
                  className="bg-[#12151C] rounded-lg p-3 border border-white/[0.08] border-l-2 flex items-center gap-3 cursor-pointer hover:border-white/[0.16] transition-[border-color] duration-150"
                  style={{ borderLeftColor: tier.color }}
                  onMouseEnter={(e) => showItemTooltip(item, e, category)}
                  onMouseMove={updateItemTooltipPos}
                  onMouseLeave={hideItemTooltip}
                  onClick={(e) => handleItemCardClick(item, e, category)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleItemCardClick(item, e, category);
                    }
                  }}
                >
                  {renderUniversalItemThumb(item, category, { sizeClass: 'w-12 h-12 sm:w-14 sm:h-14', imgSizeClass: 'w-10 h-10 sm:w-11 sm:h-11' })}
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-sm text-[#FFFFFF] truncate" title={item.name}>
                      {item.name}
                    </div>
                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                      <span
                        className="text-[10px] font-medium px-1.5 py-0.5 rounded-md border uppercase"
                        style={{ color: tier.color, background: tier.bg, borderColor: tier.border }}
                      >
                        {tier.label}
                      </span>
                      {!isShoes && !isHat && category !== 'material' && starsCount > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] tabular-nums font-medium text-[#F5A623] bg-[#131720] border border-white/[0.09] px-1.5 py-0.5 rounded-md">
                          <Star size={10} className="fill-current" aria-hidden="true" />
                          <span>{starsCount} Sao</span>
                        </span>
                      )}
                      {isStackable && (
                        <span className="text-[10px] tabular-nums font-medium text-[#38BDF8] bg-[#171A21] border border-white/[0.08] px-1.5 py-0.5 rounded-md">
                          Túi có: x{Number(maxQty).toLocaleString()}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Form thiết lập giá & số lượng */}
                <div className="space-y-3">
                  {isStackable && maxQty > 1 && (
                    <div>
                      <label htmlFor="listing-quantity-input" className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                        Số lượng treo bán (Tối đa: <span className="tabular-nums text-[#FFFFFF]">{maxQty}</span>)
                      </label>
                      <input
                        id="listing-quantity-input"
                        name="listing_quantity"
                        type="number"
                        inputMode="numeric"
                        min="1"
                        max={maxQty}
                        value={listingSellQuantity}
                        onChange={(e) => {
                          const v = Math.max(1, Math.min(maxQty, parseInt(e.target.value) || 1));
                          setListingSellQuantity(v);
                        }}
                        className="input-dark w-full px-3 py-2 rounded-md tabular-nums font-semibold text-sm"
                      />
                    </div>
                  )}

                  <div>
                    <label htmlFor="listing-price-input" className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                      Giá treo đấu giá (Xu)
                    </label>
                    <div className="relative">
                      <input
                        id="listing-price-input"
                        name="listing_price"
                        type="number"
                        inputMode="numeric"
                        min="1"
                        max="1000000"
                        value={listingPrice}
                        onChange={(e) => setListingPrice(Math.max(1, parseInt(e.target.value) || 0))}
                        className="input-dark w-full px-3 py-2 rounded-md text-[#F5A623] tabular-nums font-semibold text-sm pr-12"
                        placeholder="Nhập số xu…"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#94A3B8]">
                        XU
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {[50, 100, 200, 500, 1000, 2000].map(pVal => (
                        <button
                          key={pVal}
                          type="button"
                          onClick={() => setListingPrice(pVal)}
                          className={`px-2.5 py-1 rounded-md text-[11px] tabular-nums font-medium border transition-colors duration-150 cursor-pointer ${
                            listingPrice === pVal
                              ? 'bg-[#0A58CA] text-white border-[#38BDF8]/40 shadow-[0_2px_10px_-2px_rgba(10,88,202,0.45)]'
                              : 'bg-[#12151C] hover:bg-[#1F242E] text-[#CBD5E1] border-white/[0.08]'
                          }`}
                        >
                          {pVal.toLocaleString()} xu
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Mật mã */}
                  <div className="bg-[#12151C] border border-white/[0.08] p-3 rounded-lg">
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="listing-password-input" className="text-xs font-medium text-[#FFFFFF] flex items-center gap-1.5">
                        <Lock size={13} className="text-[#F5A623]" aria-hidden="true" />
                        <span>Mật mã mua hàng (Tùy chọn)</span>
                      </label>
                      <span className={`text-[10px] font-medium px-2 py-0.5 rounded-md ${listingPassword.trim() ? 'bg-[#F5A623]/10 text-[#F5A623] border border-[#F5A623]/25' : 'text-[#94A3B8]'}`}>
                        {listingPassword.trim() ? 'Đã cài pass' : 'Bán công khai'}
                      </span>
                    </div>
                    <input
                      id="listing-password-input"
                      name="listing_password"
                      type="text"
                      maxLength={30}
                      autoComplete="off"
                      spellCheck={false}
                      value={listingPassword}
                      onChange={(e) => setListingPassword(e.target.value)}
                      className="input-dark w-full px-3 py-2 rounded-md text-xs"
                      placeholder="Bỏ trống nếu bán tự do…"
                    />
                  </div>

                  {/* Bảng tính chi phí */}
                  <div className="bg-[#12151C] border border-white/[0.08] p-3 rounded-lg text-xs divide-y divide-white/[0.06]">
                    <div className="pb-1.5 flex justify-between items-center text-[#CBD5E1]">
                      <span>Giá niêm yết</span>
                      <strong className="text-[#F5A623] tabular-nums">{safePrice.toLocaleString()} Xu</strong>
                    </div>
                    <div className="py-1.5 flex justify-between items-center text-[#CBD5E1]">
                      <span>Phí sàn giao dịch (20%)</span>
                      <span className="text-[#F43F5E] tabular-nums">-{feeCoins.toLocaleString()} Xu</span>
                    </div>
                    <div className="pt-1.5 flex justify-between items-center">
                      <span className="font-semibold text-[#FFFFFF]">Thực nhận về ví (80%)</span>
                      <strong className="text-[#10B981] tabular-nums text-sm">+{netReceive.toLocaleString()} Xu</strong>
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="px-4 sm:px-5 py-3 border-t border-white/[0.08] bg-[#12151C] flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowListItemModal(false)}
                  className="btn-ps-secondary-dark rounded-full flex-1 text-xs cursor-pointer"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="button"
                  disabled={isPerformingBagAction || safePrice <= 0}
                  onClick={() => {
                    handleExecuteAuctionAction('list_auction', {
                      item: item,
                      item_name: item.name,
                      price: safePrice,
                      quantity: listingSellQuantity,
                      password: listingPassword.trim()
                    });
                  }}
                  className="btn-ps-primary !bg-[#0A58CA] hover:!bg-[#0847A6] rounded-full flex-[2] text-xs cursor-pointer"
                >
                  {isPerformingBagAction ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : null}
                  <span className="tabular-nums">Treo Đấu Giá ({safePrice.toLocaleString()} Xu)</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL SÀN ĐẤU GIÁ (AUCTION MARKET) */}
      {showAuctionModal && (() => {
        const rawActive = Array.isArray(auctionMarketData.active_listings) ? auctionMarketData.active_listings : [];
        const rawSold = Array.isArray(auctionMarketData.recent_sold) ? auctionMarketData.recent_sold : [];
        const myUid = (bossPlayerSummary?.user_id || '').toLowerCase();

        const filteredMarketListings = rawActive.filter(l => {
          const item = l.item || {};
          const cat = getCategoryOfItem(item);
          if (auctionCategoryFilter !== 'all' && cat !== auctionCategoryFilter) return false;
          if (auctionSearchTerm.trim()) {
            const q = auctionSearchTerm.toLowerCase();
            const nameMatch = (item.name || '').toLowerCase().includes(q);
            const sellerMatch = (l.seller_name || '').toLowerCase().includes(q);
            if (!nameMatch && !sellerMatch) return false;
          }
          return true;
        }).sort((a, b) => {
          const itemA = a.item || {};
          const itemB = b.item || {};
          const weightA = getItemTierWeight(itemA);
          const weightB = getItemTierWeight(itemB);
          if (weightB !== weightA) return weightB - weightA;

          const starsA = Number(itemA.stars || 1);
          const starsB = Number(itemB.stars || 1);
          if (starsB !== starsA) return starsB - starsA;

          const plusA = Number(itemA.plus || 0);
          const plusB = Number(itemB.plus || 0);
          if (plusB !== plusA) return plusB - plusA;

          return (b.created_at || 0) - (a.created_at || 0);
        });

        const myListings = rawActive
          .filter(l => String(l.seller_id).toLowerCase() === myUid)
          .sort((a, b) => {
            const weightA = getItemTierWeight(a.item || {});
            const weightB = getItemTierWeight(b.item || {});
            if (weightB !== weightA) return weightB - weightA;
            return (b.created_at || 0) - (a.created_at || 0);
          });

        return (
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-[#0B0D11]/85 overscroll-contain"
            onClick={(e) => { if (e.target === e.currentTarget) setShowAuctionModal(false); }}
          >
            <div className="bg-[#131720] border border-white/[0.1] rounded-2xl modal-enter shadow-[0_24px_60px_rgba(0,0,0,0.7)] w-full max-w-5xl max-h-[92vh] flex flex-col relative text-[#F8FAFC] overflow-hidden">
              {/* Header */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 px-4 sm:px-5 py-3.5 border-b border-white/[0.08] shrink-0">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-display font-semibold text-base sm:text-lg text-[#FFFFFF]">
                      Sàn Đấu Giá (Chợ Xu)
                    </h3>
                    <span className="text-[11px] font-medium text-[#CBD5E1] bg-[#12151C] border border-white/[0.08] rounded-md px-2 py-0.5">
                      Phí sàn 20%
                    </span>
                  </div>
                  <p className="text-xs text-[#CBD5E1] mt-0.5">
                    Giao dịch bằng Xu · Người bán thực nhận 80% giá trị
                  </p>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto justify-end flex-wrap">
                  {bossPlayerSummary && (
                    <div className="flex items-center gap-2 text-xs tabular-nums bg-[#12151C] border border-white/[0.08] px-3 py-1.5 rounded-md">
                      <span className="text-[#F5A623] font-semibold">
                        {new Intl.NumberFormat('vi-VN').format(bossPlayerSummary.bonus_coins || 0)} Xu
                      </span>
                      <span className="text-[#94A3B8]">·</span>
                      <span className="text-[#38BDF8] font-semibold">
                        {new Intl.NumberFormat('vi-VN').format(bossPlayerSummary.honor_points || 0)} Vinh dự
                      </span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={fetchAuctionMarketData}
                    className="btn-ps-secondary-dark rounded-full min-h-[36px] px-3 py-1.5 text-xs cursor-pointer"
                  >
                    <RefreshCw size={13} aria-hidden="true" />
                    <span>Làm mới</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowAuctionModal(false)}
                    className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.14] text-white flex items-center justify-center transition-colors duration-150 shrink-0 cursor-pointer"
                    aria-label="Đóng"
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* 3 Tab Điều Hướng */}
              <div className="px-4 sm:px-5 border-b border-white/[0.08] bg-[#12151C] flex items-center justify-between gap-2 shrink-0 overflow-x-auto scrollbar-hide">
                <div className="flex items-center gap-1">
                  {[
                    { id: 'market', label: `Chợ Server (${rawActive.length})` },
                    { id: 'my_listings', label: `Đang Bán (${myListings.length})` },
                    { id: 'history', label: `Lịch Sử (${rawSold.length})` },
                  ].map(tab => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setAuctionActiveTab(tab.id)}
                      className={`py-2.5 px-3 text-xs font-medium border-b-2 transition-colors duration-150 whitespace-nowrap cursor-pointer tabular-nums ${
                        auctionActiveTab === tab.id
                          ? 'border-[#0A58CA] text-[#F8FAFC]'
                          : 'border-transparent text-[#94A3B8] hover:text-[#CBD5E1]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setShowAuctionModal(false);
                    setShowBagModal(true);
                  }}
                  className="btn-ps-secondary-dark rounded-full min-h-[30px] px-2.5 py-1 text-[11px] whitespace-nowrap shrink-0 cursor-pointer my-1"
                >
                  <span>Mở Túi Đồ Để Treo Bán</span>
                </button>
              </div>

              {/* TAB 1: CHỢ TOÀN SERVER */}
              {auctionActiveTab === 'market' && (
                <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
                  <div className="px-4 sm:px-5 py-3 border-b border-white/[0.06] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 shrink-0">
                    <div className="flex items-center gap-1 overflow-x-auto scrollbar-hide max-w-full">
                      {[
                        { id: 'all', label: 'Tất Cả' },
                        { id: 'weapon', label: 'Vũ Khí' },
                        { id: 'armor', label: 'Áo Giáp' },
                        { id: 'pants', label: 'Quần Chiến' },
                        { id: 'necklace', label: 'Dây Chuyền' },
                        { id: 'ring', label: 'Nhẫn' },
                        { id: 'shoes', label: 'Giày' },
                        { id: 'hat', label: 'Nón' },
                        { id: 'pet', label: 'Linh Thú' },
                        { id: 'material', label: 'Nguyên Liệu' },
                      ].map(f => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setAuctionCategoryFilter(f.id)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors duration-150 whitespace-nowrap cursor-pointer border ${
                            auctionCategoryFilter === f.id
                              ? 'bg-[#0A58CA] text-white border-[#38BDF8]/40 shadow-[0_2px_10px_-2px_rgba(10,88,202,0.45)]'
                              : 'bg-[#12151C] hover:bg-[#1F242E] text-[#CBD5E1] border-white/[0.08]'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    <div className="relative w-full sm:w-56 shrink-0">
                      <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8]" aria-hidden="true" />
                      <input
                        name="auction_search"
                        aria-label="Tìm vật phẩm hoặc người bán"
                        type="text"
                        value={auctionSearchTerm}
                        onChange={(e) => setAuctionSearchTerm(e.target.value)}
                        placeholder="Tìm món đồ, người bán…"
                        className="input-dark w-full pl-8 pr-3 py-1.5 rounded-md text-xs"
                      />
                    </div>
                  </div>

                  {/* Lưới vật phẩm chợ */}
                  <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar overscroll-contain p-4 sm:p-5">
                    {filteredMarketListings.length === 0 ? (
                      <div className="p-10 text-center bg-[#12151C] rounded-lg border border-dashed border-white/[0.12]">
                        <p className="text-[#FFFFFF] font-semibold text-sm">Chưa có vật phẩm nào phù hợp trên sàn</p>
                        <p className="text-[#CBD5E1] text-xs mt-1">Mở Túi Đồ và bấm &ldquo;Treo Bán&rdquo; để niêm yết vật phẩm.</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {filteredMarketListings.map((listing) => {
                          const item = listing.item || {};
                          const category = getCategoryOfItem(item);
                          const isShoes = (category === 'shoes') || String(item?.category || '').toLowerCase() === 'shoes' || String(item?.name || '').toLowerCase().includes('giày');
                          const isHat = (category === 'hat') || String(item?.category || '').toLowerCase() === 'hat' || String(item?.name || '').toLowerCase().includes('nón') || String(item?.name || '').toLowerCase().includes('mũ');
                          const tier = getBossTierStyle(item.tier);
                          const starsCount = Math.max(1, Math.min(5, Number(item.stars || 1)));
                          const isMine = String(listing.seller_id).toLowerCase() === myUid;
                          const isLoadingThis = isPerformingBagAction && bagActionLoadingItem === listing.id;

                          return (
                            <div
                              key={listing.id}
                              role="button"
                              tabIndex={0}
                              className="bg-[#12151C] border border-white/[0.08] hover:border-white/[0.16] border-l-2 rounded-lg p-3 flex flex-col justify-between relative transition-[border-color] duration-150 cursor-pointer"
                              style={{ borderLeftColor: isMine ? '#F5A623' : tier.color }}
                              onMouseEnter={(e) => showItemTooltip(item, e, category)}
                              onMouseMove={updateItemTooltipPos}
                              onMouseLeave={hideItemTooltip}
                              onClick={(e) => handleItemCardClick(item, e, category)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  handleItemCardClick(item, e, category);
                                }
                              }}
                            >
                              <div>
                                <div className="flex items-center justify-between gap-1 text-[10.5px] text-[#94A3B8] mb-2 pb-1.5 border-b border-white/[0.06] tabular-nums">
                                  <span className="text-[#CBD5E1]">#{listing.id.slice(-6)}</span>
                                  <span>{new Date(listing.created_at * 1000).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</span>
                                </div>

                                <div className="flex items-start gap-3">
                                  {renderUniversalItemThumb(item, category, { sizeClass: 'w-14 h-14', imgSizeClass: 'w-11 h-11' })}

                                  <div className="min-w-0 flex-1">
                                    <div className="font-semibold text-xs text-[#FFFFFF] truncate flex items-center justify-between gap-1" title={item.name}>
                                      <span className="truncate">{item.name} {item.plus ? <span className="text-[#F5A623]">+{item.plus}</span> : ''}</span>
                                      <button
                                        type="button"
                                        onClick={(e) => { e.stopPropagation(); handleItemCardClick(item, e, category); }}
                                        className="w-5 h-5 rounded-md bg-[#171A21] hover:bg-[#1F242E] text-[#CBD5E1] hover:text-[#FFFFFF] flex items-center justify-center text-[10px] border border-white/[0.08] shrink-0 cursor-pointer"
                                        aria-label="Xem thông số chi tiết"
                                      >
                                        i
                                      </button>
                                    </div>

                                    <div className="flex items-center gap-1 mt-1 flex-wrap">
                                      <span
                                        className="text-[10px] font-medium px-1.5 py-0.5 rounded-md border uppercase"
                                        style={{ color: tier.color, background: tier.bg, borderColor: tier.border }}
                                      >
                                        {tier.label}
                                      </span>

                                      {!isShoes && !isHat && category !== 'material' && starsCount > 0 && (
                                        <span className="inline-flex items-center gap-0.5 text-[10px] tabular-nums font-medium text-[#F5A623] bg-[#131720] border border-white/[0.09] px-1.5 py-0.5 rounded-md">
                                          <Star size={10} className="fill-current" aria-hidden="true" />
                                          <span>{starsCount} Sao</span>
                                        </span>
                                      )}

                                      {item.skill_level > 0 && (
                                        <span className="text-[10px] font-medium text-[#A855F7] bg-[#171A21] border border-white/[0.08] px-1.5 py-0.5 rounded-md">
                                          Lv.{item.skill_level}
                                        </span>
                                      )}

                                      {(listing.has_password || listing.password) && (
                                        <span className="text-[10px] font-medium text-[#F5A623] bg-[#F5A623]/10 border border-[#F5A623]/25 px-1.5 py-0.5 rounded-md inline-flex items-center gap-1">
                                          <Lock size={9} aria-hidden="true" /> Pass
                                        </span>
                                      )}
                                    </div>

                                    {/* Stats tóm tắt */}
                                    <div className="text-[10.5px] text-[#CBD5E1] tabular-nums mt-1.5">
                                      {category === 'weapon' && (() => {
                                        const wStats = getWeaponStats(item);
                                        const plusVal = Number(item.plus || 0);
                                        return (
                                          <span className="text-[#10B981]">
                                            +{wStats.baseDmg.toLocaleString()} DMG{plusVal > 0 ? ` (+${Math.round(wStats.baseDmg * plusVal * 0.25).toLocaleString()})` : ''}
                                          </span>
                                        );
                                      })()}
                                      {category === 'armor' && (() => {
                                        const aStats = getArmorStats(item);
                                        const sMult = Math.pow(2, Math.max(0, (item.stars || 1) - 1));
                                        const totHp = Math.round(aStats.baseHp * (1 + 0.25 * (item.plus || 0)) * sMult);
                                        const totDef = Math.round(aStats.baseDef * (1 + 0.25 * (item.plus || 0)) * sMult);
                                        return (
                                          <span className="text-[#10B981]">+{totHp.toLocaleString()} HP · <span className="text-[#38BDF8]">+{totDef.toLocaleString()} DEF</span></span>
                                        );
                                      })()}
                                      {category === 'pants' && (() => {
                                        const pStats = getPantsStats(item);
                                        const sMult = Math.pow(2, Math.max(0, (item.stars || 1) - 1));
                                        const totHp = Math.round(pStats.baseHp * (1 + 0.25 * (item.plus || 0)) * sMult);
                                        const totDef = Math.round(pStats.baseDef * (1 + 0.25 * (item.plus || 0)) * sMult);
                                        return (
                                          <span className="text-[#38BDF8]">+{totHp.toLocaleString()} HP · +{totDef.toLocaleString()} DEF (+{pStats.hpPercent}%)</span>
                                        );
                                      })()}
                                      {category === 'necklace' && (() => {
                                        const nStats = getNecklaceStats(item);
                                        return <span className="text-[#F5A623]">+{nStats.dmgPercent}% DMG</span>;
                                      })()}
                                      {category === 'ring' && (() => {
                                        const rStats = getRingStats(item);
                                        const rStars = Math.max(1, Math.min(5, Number(item.stars || 1)));
                                        const starMult = Math.pow(3, rStars - 1);
                                        const totRingDmg = Math.round(rStats.baseDmgPercent * starMult);
                                        const totRingHp = Math.round((rStats.baseHpPercent || rStats.baseDmgPercent) * starMult);
                                        const totRingDef = Math.round((rStats.baseDefPercent || rStats.baseDmgPercent) * starMult);
                                        const skPct = rStats.skillPct;
                                        return (
                                          <span className="text-[#F5A623]">
                                            +{totRingDmg.toLocaleString()}% DMG · <span className="text-[#10B981]">+{totRingHp}% HP</span> · <span className="text-[#38BDF8]">+{totRingDef}% DEF</span> {skPct ? `· ${skPct}%` : ''}
                                            {item.skill_level > 0 ? ` · Lv.${item.skill_level} (${getRingSkillProcStr(item)})` : ''}
                                          </span>
                                        );
                                      })()}
                                      {category === 'pet' && <div className="mt-0.5">{renderPetStatBadges(item, { small: true })}</div>}
                                      {category === 'shoes' && (() => {
                                        const agi = Number(item.agility || item.base_agility || 300);
                                        return <span className="text-[#38BDF8]">+{agi.toLocaleString()} Tốc Độ</span>;
                                      })()}
                                      {category === 'hat' && (() => {
                                        const hPlus = Number(item.plus || 0);
                                        const hEnhMult = 1.0 + 0.25 * hPlus;
                                        const basePen = Number(item.base_armor_pen_pct || 300);
                                        const baseReduc = Number(item.base_dmg_reduction_pct || 300);
                                        const baseDefPct = Number(item.base_def_pct || 3000);
                                        const totPen = Math.round(basePen * hEnhMult);
                                        const totReduc = Math.round(baseReduc * hEnhMult);
                                        const totDefPct = Math.round(baseDefPct * hEnhMult);
                                        const hSkillLvl = Number(item.skill_level || 0) || (item.tier?.toLowerCase().includes('huyền thoại') ? 1 : 0);
                                        const hSkillProc = Number(item.skill_proc_rate || 0) || (item.tier?.toLowerCase().includes('huyền thoại') ? 0.01 : 0);
                                        const hSkillPct = Math.round(hSkillProc * 100);
                                        return (
                                          <div className="space-y-0.5">
                                            <span className="text-[#F43F5E] block">
                                              +{totPen.toLocaleString()}% Xuyên · +{totReduc.toLocaleString()}% Giảm ST · +{totDefPct.toLocaleString()}% DEF
                                            </span>
                                            {(hSkillPct > 0 || hSkillLvl > 0) && (
                                              <span className="text-[#F5A623] block text-[10px]">
                                                Miễn nhiễm {hSkillPct || 1}% (Lv.{hSkillLvl || 1})
                                              </span>
                                            )}
                                          </div>
                                        );
                                      })()}
                                      {category === 'material' && (
                                        <span className="text-[#38BDF8]">x{Number(item.quantity || 1).toLocaleString()} {item.id === 'item_essence_stone' || (item.name || '').toLowerCase().includes('tinh hoa') ? 'Viên' : 'Tinh Thể'}</span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                {/* Người bán */}
                                <div className="flex items-center gap-2 mt-2.5 pt-2 border-t border-white/[0.06] text-[11px] text-[#CBD5E1]">
                                  <img
                                    src={listing.seller_avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(listing.seller_id)}`}
                                    alt={listing.seller_name || 'Seller'}
                                    className="w-4 h-4 rounded-full bg-[#171A21] object-cover shrink-0"
                                  />
                                  <span className="truncate min-w-0">
                                    Bán: <strong className={isMine ? 'text-[#F5A623]' : 'text-[#FFFFFF]'}>{listing.seller_name}</strong>
                                  </span>
                                  {isMine && (
                                    <span className="ml-auto text-[10px] font-medium text-[#F5A623] bg-[#F5A623]/10 px-1.5 py-0.5 rounded-md shrink-0">
                                      Của bạn
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Khung giá & Nút mua / thu hồi */}
                              <div className="mt-3 pt-2.5 border-t border-white/[0.06] flex items-center justify-between gap-2">
                                <div>
                                  <div className="text-[10px] text-[#94A3B8]">Giá niêm yết</div>
                                  <div className="text-sm tabular-nums font-semibold text-[#F5A623]">
                                    {Number(listing.price || 0).toLocaleString()} Xu
                                  </div>
                                </div>

                                {isMine ? (
                                  <button
                                    type="button"
                                    disabled={isPerformingBagAction}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleExecuteAuctionAction('cancel_auction', { auction_id: listing.id, listing });
                                    }}
                                    className="btn-ps-danger rounded-full min-h-[36px] px-3 py-1.5 text-xs cursor-pointer"
                                  >
                                    {isLoadingThis ? <Loader2 size={12} className="animate-spin" aria-hidden="true" /> : null}
                                    <span>Thu Hồi</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isPerformingBagAction}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (listing.has_password || listing.password) {
                                        setBuyingLockedListing(listing);
                                        setBuyPasscodePrompt('');
                                      } else {
                                        handleExecuteAuctionAction('buy_auction', { auction_id: listing.id, listing, price: listing.price });
                                      }
                                    }}
                                    className="btn-ps-primary !bg-[#0A58CA] hover:!bg-[#0847A6] rounded-full min-h-[36px] px-3.5 py-1.5 text-xs cursor-pointer"
                                  >
                                    {isLoadingThis ? <Loader2 size={12} className="animate-spin" aria-hidden="true" /> : ((listing.has_password || listing.password) ? <Lock size={12} aria-hidden="true" /> : <Wallet size={12} aria-hidden="true" />)}
                                    <span>{(listing.has_password || listing.password) ? 'Mua (Pass)' : 'Mua Ngay'}</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: ĐỒ CỦA TÔI ĐANG BÁN */}
              {auctionActiveTab === 'my_listings' && (
                <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar overscroll-contain p-4 sm:p-5">
                  {myListings.length === 0 ? (
                    <div className="p-10 text-center bg-[#12151C] rounded-lg border border-dashed border-white/[0.12]">
                      <p className="text-[#FFFFFF] font-semibold text-sm">Bạn chưa có món đồ nào đang treo bán</p>
                      <p className="text-[#CBD5E1] text-xs mt-1">Mở Túi Đồ và bấm &ldquo;Treo Bán&rdquo; để niêm yết trang bị lên Chợ Xu.</p>
                    </div>
                  ) : (
                    <div className="bg-[#12151C] border border-white/[0.08] rounded-lg divide-y divide-white/[0.06]">
                      {myListings.map(listing => {
                        const item = listing.item || {};
                        const category = getCategoryOfItem(item);
                        const tier = getBossTierStyle(item.tier);
                        const safePrice = Number(listing.price || 0);
                        const feeCoins = Number(listing.fee_coins || Math.round(safePrice * 0.20));
                        const netReceive = Number(listing.net_receive || (safePrice - feeCoins));
                        const isLoadingThis = isPerformingBagAction && bagActionLoadingItem === listing.id;

                        return (
                          <div
                            key={listing.id}
                            role="button"
                            tabIndex={0}
                            className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.025] transition-colors duration-150 cursor-pointer"
                            onMouseEnter={(e) => showItemTooltip(item, e, category)}
                            onMouseMove={updateItemTooltipPos}
                            onMouseLeave={hideItemTooltip}
                            onClick={(e) => handleItemCardClick(item, e, category)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                handleItemCardClick(item, e, category);
                              }
                            }}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              {renderUniversalItemThumb(item, category, { sizeClass: 'w-12 h-12', imgSizeClass: 'w-10 h-10' })}

                              <div className="min-w-0">
                                <div className="font-semibold text-xs sm:text-sm text-[#FFFFFF] truncate">
                                  {item.name}
                                </div>
                                <div className="flex items-center gap-2 text-[11px] text-[#CBD5E1] mt-0.5 flex-wrap tabular-nums">
                                  <span style={{ color: tier.color }}>{tier.label}</span>
                                  <span>· #{listing.id.slice(-6)}</span>
                                  <span>· {new Date(listing.created_at * 1000).toLocaleTimeString('vi-VN')}</span>
                                  {(listing.has_password || listing.password) && (
                                    <span className="text-[10px] font-medium text-[#F5A623] bg-[#F5A623]/10 border border-[#F5A623]/25 px-1.5 py-0.5 rounded-md inline-flex items-center gap-1 font-sans">
                                      <Lock size={9} aria-hidden="true" /> Pass
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center justify-between sm:justify-end gap-4 border-t sm:border-t-0 pt-2.5 sm:pt-0 border-white/[0.06]">
                              <div className="text-left sm:text-right text-xs tabular-nums">
                                <div>
                                  Giá: <strong className="text-[#F5A623]">{safePrice.toLocaleString()} Xu</strong>
                                </div>
                                <div className="text-[11px] text-[#CBD5E1]">
                                  Phí 20%: -{feeCoins.toLocaleString()} · Nhận: <span className="text-[#10B981] font-semibold">+{netReceive.toLocaleString()} Xu</span>
                                </div>
                              </div>

                              <button
                                type="button"
                                disabled={isPerformingBagAction}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleExecuteAuctionAction('cancel_auction', { auction_id: listing.id, listing });
                                }}
                                className="btn-ps-danger rounded-full min-h-[36px] px-3.5 py-1.5 text-xs cursor-pointer"
                              >
                                {isLoadingThis ? <Loader2 size={13} className="animate-spin" aria-hidden="true" /> : null}
                                <span>Thu Hồi</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: LỊCH SỬ GIAO DỊCH */}
              {auctionActiveTab === 'history' && (
                <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar overscroll-contain p-4 sm:p-5">
                  {rawSold.length === 0 ? (
                    <div className="p-10 text-center bg-[#12151C] rounded-lg border border-dashed border-white/[0.12]">
                      <p className="text-[#FFFFFF] font-semibold text-sm">Chưa có giao dịch nào hoàn tất</p>
                      <p className="text-[#CBD5E1] text-xs mt-1">Các món đồ mua bán thành công trên sàn sẽ hiển thị tại đây.</p>
                    </div>
                  ) : (
                    <div className="bg-[#12151C] border border-white/[0.08] rounded-lg divide-y divide-white/[0.06]">
                      {rawSold.map((listing, sIdx) => {
                        const item = listing.item || {};
                        const category = getCategoryOfItem(item);
                        const soldTime = listing.sold_at ? new Date(listing.sold_at * 1000).toLocaleString('vi-VN') : 'Gần đây';

                        return (
                          <div
                            key={listing.id || sIdx}
                            role="button"
                            tabIndex={0}
                            className="p-3 flex items-center justify-between gap-3 text-xs hover:bg-white/[0.025] transition-colors duration-150 cursor-pointer"
                            onMouseEnter={(e) => showItemTooltip(item, e, category)}
                            onMouseMove={updateItemTooltipPos}
                            onMouseLeave={hideItemTooltip}
                            onClick={(e) => handleItemCardClick(item, e, category)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                handleItemCardClick(item, e, category);
                              }
                            }}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              {renderUniversalItemThumb(item, category, { sizeClass: 'w-10 h-10', imgSizeClass: 'w-8 h-8' })}
                              <div className="min-w-0">
                                <div className="font-semibold text-[#FFFFFF] truncate">
                                  {item.name}
                                </div>
                                <div className="text-[11px] text-[#CBD5E1] mt-0.5">
                                  Bán: <span className="text-[#FFFFFF] font-medium">{listing.seller_name}</span> · Mua: <span className="text-[#10B981] font-medium">{listing.buyer_name}</span>
                                </div>
                              </div>
                            </div>

                            <div className="text-right shrink-0 tabular-nums">
                              <div className="text-[#F5A623] font-semibold">
                                {Number(listing.price || 0).toLocaleString()} Xu
                              </div>
                              <div className="text-[10.5px] text-[#94A3B8] mt-0.5">
                                {soldTime}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Footer Modal */}
              <div className="px-4 sm:px-5 py-3 border-t border-white/[0.08] bg-[#12151C] flex justify-between items-center shrink-0 gap-2 flex-wrap">
                <span className="text-xs text-[#94A3B8]">
                  Đấu giá realtime · Tự động trừ Xu và nhận đồ ngay khi khớp lệnh.
                </span>
                <button
                  type="button"
                  onClick={() => setShowAuctionModal(false)}
                  className="btn-ps-secondary-dark rounded-full text-xs cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL NHẬP MẬT MÃ MUA HÀNG ĐẤU GIÁ */}
      {buyingLockedListing && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-[#0B0D11]/85 overscroll-contain overflow-y-auto"
          onClick={(e) => { if (e.target === e.currentTarget) { setBuyingLockedListing(null); setBuyPasscodePrompt(''); } }}
        >
          <div className="bg-[#131720] border border-white/[0.1] rounded-2xl modal-enter shadow-[0_24px_60px_rgba(0,0,0,0.7)] w-full max-w-sm p-4 sm:p-5 text-[#F8FAFC] relative my-auto">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3 mb-4">
              <div>
                <h3 className="font-display font-semibold text-sm sm:text-base text-[#FFFFFF]">Nhập Mật Mã Mua Hàng</h3>
                <p className="text-xs text-[#CBD5E1] mt-0.5">Vật phẩm được bảo vệ bằng mật khẩu</p>
              </div>
              <button
                type="button"
                onClick={() => { setBuyingLockedListing(null); setBuyPasscodePrompt(''); }}
                className="w-8 h-8 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.14] text-white flex items-center justify-center transition-colors duration-150 shrink-0 cursor-pointer"
                aria-label="Đóng"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>

            <div className="bg-[#12151C] border border-white/[0.08] rounded-lg p-3 mb-4 space-y-1.5 text-xs">
              <div className="text-[#FFFFFF] font-semibold truncate">
                {buyingLockedListing.item_name || buyingLockedListing.item?.name}
              </div>
              <div className="flex justify-between text-[11px] text-[#CBD5E1] gap-2">
                <span>Người bán: <strong className="text-[#FFFFFF]">{buyingLockedListing.seller_name}</strong></span>
                <span className="text-[#F5A623] tabular-nums font-semibold">{Number(buyingLockedListing.price || 0).toLocaleString()} Xu</span>
              </div>
            </div>

            <div className="space-y-1.5 mb-4">
              <label htmlFor="auction-passcode-input" className="block text-xs font-medium text-[#CBD5E1]">
                Mật mã giao dịch
              </label>
              <input
                id="auction-passcode-input"
                name="auction_passcode"
                type="text"
                autoComplete="off"
                spellCheck={false}
                value={buyPasscodePrompt}
                onChange={(e) => setBuyPasscodePrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && buyPasscodePrompt.trim()) {
                    const pass = buyPasscodePrompt.trim();
                    const l = buyingLockedListing;
                    setBuyingLockedListing(null);
                    setBuyPasscodePrompt('');
                    handleExecuteAuctionAction('buy_auction', { auction_id: l.id, listing: l, price: l.price, password: pass });
                  }
                }}
                placeholder="Nhập mật mã từ người bán…"
                className="input-dark w-full px-3 py-2 rounded-md text-[#F5A623] font-semibold text-sm"
              />
              <p className="text-[11px] text-[#94A3B8] leading-normal">
                Liên hệ người bán để lấy mật mã mở khóa trước khi xác nhận mua.
              </p>
            </div>

            <div className="flex items-center gap-2.5 pt-3 border-t border-white/[0.08]">
              <button
                type="button"
                onClick={() => { setBuyingLockedListing(null); setBuyPasscodePrompt(''); }}
                className="btn-ps-secondary-dark rounded-full flex-1 text-xs cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="button"
                disabled={!buyPasscodePrompt.trim() || isPerformingBagAction}
                onClick={() => {
                  const pass = buyPasscodePrompt.trim();
                  const l = buyingLockedListing;
                  setBuyingLockedListing(null);
                  setBuyPasscodePrompt('');
                  handleExecuteAuctionAction('buy_auction', { auction_id: l.id, listing: l, price: l.price, password: pass });
                }}
                className="btn-ps-primary !bg-[#0A58CA] hover:!bg-[#0847A6] rounded-full flex-[2] text-xs cursor-pointer"
              >
                Xác Nhận Mua
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CHỌN TRANG BỊ CHO LÒ RÈN (SLOT A HOẶC SLOT B) */}
      {showForgeSelectModal && (() => {
        const isSlotA = showForgeSelectModal === 'A';
        const allItems = getAllForgeSelectableItems(showForgeSelectModal);

        const filteredItems = allItems.filter(item => {
          if (forgeFilterCategory !== 'all') {
            const cat = item.category || getCategoryOfItem(item);
            if (cat !== forgeFilterCategory) return false;
          }
          if (forgeFilterLocation === 'equipped' && !item._isEquipped) return false;
          if (forgeFilterLocation === 'inventory' && item._isEquipped) return false;
          if (forgeSearchQuery.trim()) {
            const q = forgeSearchQuery.toLowerCase().trim();
            if (!String(item.name || '').toLowerCase().includes(q)) return false;
          }
          return true;
        });

        const categories = [
          { id: 'all', label: 'Tất Cả' },
          { id: 'weapon', label: 'Vũ Khí' },
          { id: 'armor', label: 'Áo Giáp' },
          { id: 'pants', label: 'Quần' },
          { id: 'shoes', label: 'Giày' },
          { id: 'necklace', label: 'Dây Chuyền' },
          { id: 'ring', label: 'Nhẫn' },
          { id: 'pet', label: 'Linh Thú' }
        ];

        return (
          <div
            className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4 bg-[#0B0D11]/85 overscroll-contain"
            onClick={(e) => { if (e.target === e.currentTarget) setShowForgeSelectModal(null); }}
          >
            <div className="bg-[#131720] border border-white/[0.1] rounded-2xl modal-enter shadow-[0_24px_60px_rgba(0,0,0,0.7)] w-full max-w-4xl max-h-[92vh] flex flex-col relative text-[#F8FAFC] overflow-hidden">
              {/* Header Modal */}
              <div className="flex items-start sm:items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-white/[0.08] shrink-0">
                <div>
                  <h3 className="font-display font-semibold text-base sm:text-lg text-[#FFFFFF] flex items-center gap-2 flex-wrap">
                    <span>{isSlotA ? 'Chọn Món Đồ Nguồn (A)' : 'Chọn Món Đồ Đích (B)'}</span>
                    <span className="text-[11px] tabular-nums px-2 py-0.5 rounded-md bg-[#F5A623]/10 text-[#F5A623] font-medium border border-[#F5A623]/25">
                      {isSlotA ? 'Cường hóa >= +1' : `Cường hóa < +${selectedForgeItemA?.plus || 'A'}`}
                    </span>
                  </h3>
                  <p className="text-xs text-[#CBD5E1] mt-0.5">
                    {isSlotA
                      ? 'Chọn trang bị có cấp cường hóa để chuyển đi (món này về +0 sau khi rèn)'
                      : 'Chọn trang bị nhận toàn bộ cấp cường hóa từ món A'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowForgeSelectModal(null)}
                  className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.14] text-white flex items-center justify-center transition-colors duration-150 shrink-0 cursor-pointer"
                  aria-label="Đóng"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </div>

              {/* Filter Controls */}
              <div className="px-4 sm:px-5 py-3 border-b border-white/[0.08] bg-[#12151C] space-y-2.5 shrink-0">
                <div className="flex items-center gap-1 overflow-x-auto scrollbar-hide">
                  {categories.map(cat => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setForgeFilterCategory(cat.id)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors duration-150 whitespace-nowrap cursor-pointer border ${
                        forgeFilterCategory === cat.id
                          ? 'bg-[#0A58CA] text-white border-[#38BDF8]/40 shadow-[0_2px_10px_-2px_rgba(10,88,202,0.45)]'
                          : 'bg-[#171A21] text-[#CBD5E1] hover:text-[#FFFFFF] border-white/[0.08]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-1 bg-[#171A21] border border-white/[0.08] p-1 rounded-md shrink-0">
                    {[
                      { id: 'all', label: 'Tất Cả' },
                      { id: 'equipped', label: 'Đang Mặc' },
                      { id: 'inventory', label: 'Trong Túi' }
                    ].map(loc => (
                      <button
                        key={loc.id}
                        type="button"
                        onClick={() => setForgeFilterLocation(loc.id)}
                        className={`px-2.5 py-1 rounded text-xs font-medium transition-colors duration-150 cursor-pointer ${
                          forgeFilterLocation === loc.id
                            ? 'bg-[#0A58CA]/20 text-[#60A5FA] border border-[#0A58CA]/45'
                            : 'text-[#94A3B8] hover:text-[#CBD5E1]'
                        }`}
                      >
                        {loc.label}
                      </button>
                    ))}
                  </div>

                  <div className="relative flex-1">
                    <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" aria-hidden="true" />
                    <input
                      name="forge_search"
                      aria-label="Tìm trang bị trong lò rèn"
                      type="text"
                      value={forgeSearchQuery}
                      onChange={(e) => setForgeSearchQuery(e.target.value)}
                      placeholder="Tìm theo tên trang bị…"
                      className="input-dark w-full rounded-md pl-8 pr-3 py-1.5 text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Danh sách trang bị có thể chọn */}
              <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar overscroll-contain p-4 sm:p-5">
                {filteredItems.length === 0 ? (
                  <div className="py-10 text-center bg-[#12151C] rounded-lg border border-dashed border-white/[0.12]">
                    <p className="text-sm font-semibold text-[#FFFFFF]">Không tìm thấy trang bị phù hợp</p>
                    <p className="text-xs text-[#CBD5E1] mt-1">
                      {isSlotA
                        ? 'Cần trang bị có cấp cường hóa (+1 trở lên) để đặt vào Đe Nguồn A.'
                        : 'Cần trang bị có cường hóa thấp hơn món A để đặt vào Đe Đích B.'}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
                    {filteredItems.map((item, idx) => {
                      const cat = item.category || getCategoryOfItem(item);
                      const tier = getBossTierStyle(item.tier);
                      const img = getBossItemAsset(item, cat);
                      const starsCount = Math.max(1, Math.min(5, Number(item.stars || 1)));
                      const plusVal = Number(item.plus || 0);

                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            if (isSlotA) {
                              setSelectedForgeItemA(item);
                              if (selectedForgeItemB && Number(selectedForgeItemB.plus || 0) >= plusVal) {
                                setSelectedForgeItemB(null);
                                showToast(`Đã chọn [${item.name} +${plusVal}]. Món B đã được làm mới để chọn món phù hợp!`, "info");
                              } else {
                                showToast(`Đã chọn [${item.name} +${plusVal}] vào Đe Nguồn A!`, "success");
                              }
                            } else {
                              setSelectedForgeItemB(item);
                              showToast(`Đã chọn [${item.name} +${plusVal}] vào Đe Đích B!`, "success");
                            }
                            setShowForgeSelectModal(null);
                          }}
                          className="bg-[#12151C] border border-white/[0.08] hover:border-white/[0.16] border-l-2 rounded-lg p-2.5 flex flex-col justify-between transition-[border-color] duration-150 relative cursor-pointer text-left"
                          style={{ borderLeftColor: tier.color }}
                        >
                          <div className="flex items-start gap-2 mb-2">
                            <div
                              className="w-11 h-11 rounded-md overflow-hidden shrink-0 border relative bg-[#171A21]"
                              style={{ borderColor: tier.border }}
                            >
                              <img src={img} alt={item.name} className="w-full h-full object-contain p-0.5" />
                              {plusVal > 0 && (
                                <span className="absolute top-0 right-0 bg-[#1F242E] text-[#F5A623] tabular-nums font-semibold text-[9px] px-1 rounded-bl border-l border-b border-white/[0.12]">
                                  +{plusVal}
                                </span>
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <h4 className="text-xs font-semibold text-[#FFFFFF] truncate" title={item.name}>
                                {item.name}
                              </h4>
                              <div className="text-[10px] text-[#F5A623]">
                                {'★'.repeat(starsCount)}
                              </div>
                              <span
                                className="inline-block text-[9.5px] font-medium uppercase px-1.5 py-0.5 rounded-md mt-0.5"
                                style={{ color: tier.color, backgroundColor: tier.bg }}
                              >
                                {tier.label}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-1.5 border-t border-white/[0.06] text-[10.5px] w-full">
                            <span className={`font-medium truncate ${item._isEquipped ? 'text-[#10B981]' : 'text-[#38BDF8]'}`}>
                              {item._locationLabel}
                            </span>
                            <span className="text-[#FFFFFF] font-semibold shrink-0 ml-1">
                              Chọn
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Footer Modal */}
              <div className="px-4 sm:px-5 py-3 border-t border-white/[0.08] bg-[#12151C] flex items-center justify-between gap-3 shrink-0 text-xs">
                <span className="text-[#CBD5E1] tabular-nums">
                  Hiển thị <strong className="text-[#FFFFFF]">{filteredItems.length}</strong> trang bị hợp lệ
                </span>
                <button
                  type="button"
                  onClick={() => setShowForgeSelectModal(null)}
                  className="btn-ps-secondary-dark rounded-full text-xs cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL CHÚC MỪNG CHUYỂN CẤP LÒ RÈN THÀNH CÔNG */}
      {forgeSuccessModal && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-[#0B0D11]/85 overscroll-contain"
          onClick={(e) => { if (e.target === e.currentTarget) setForgeSuccessModal(null); }}
        >
          <div className="bg-[#131720] border border-white/[0.1] rounded-2xl modal-enter shadow-[0_24px_60px_rgba(0,0,0,0.7)] w-full max-w-md p-5 sm:p-6 text-[#F8FAFC] text-center relative overflow-hidden">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setForgeSuccessModal(null)}
                className="w-8 h-8 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.14] text-white flex items-center justify-center transition-colors duration-150 cursor-pointer"
                aria-label="Đóng"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>

            <CheckCircle2 size={36} className="text-[#10B981] mx-auto mb-3" aria-hidden="true" />

            <h3 className="font-display text-lg sm:text-xl font-semibold text-[#FFFFFF] mb-1">
              Chuyển Cấp Thành Công
            </h3>
            <p className="text-xs text-[#CBD5E1] mb-4">
              Cấp cường hóa đã được chuyển toàn bộ sang Món Đích [B]
            </p>

            {/* So sánh Before / After */}
            <div className="bg-[#12151C] border border-white/[0.08] rounded-lg divide-y divide-white/[0.06] mb-4 text-left">
              <div className="p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-md overflow-hidden shrink-0 border border-[#38BDF8]/40 bg-[#171A21]">
                    <img
                      src={getBossItemAsset(forgeSuccessModal.itemB, getCategoryOfItem(forgeSuccessModal.itemB))}
                      alt={forgeSuccessModal.itemB.name}
                      className="w-full h-full object-contain p-0.5"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] text-[#38BDF8] font-medium">Món Đích [B] nhận cấp</p>
                    <h4 className="text-xs font-semibold text-[#FFFFFF] truncate">{forgeSuccessModal.itemB.name}</h4>
                  </div>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <span className="text-xs text-[#94A3B8] line-through">+{forgeSuccessModal.itemB.oldPlus}</span>
                  <span className="text-base font-semibold text-[#10B981] ml-2">
                    +{forgeSuccessModal.itemB.newPlus}
                  </span>
                </div>
              </div>

              <div className="p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-md overflow-hidden shrink-0 border border-white/[0.12] bg-[#171A21]">
                    <img
                      src={getBossItemAsset(forgeSuccessModal.itemA, getCategoryOfItem(forgeSuccessModal.itemA))}
                      alt={forgeSuccessModal.itemA.name}
                      className="w-full h-full object-contain p-0.5"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] text-[#CBD5E1] font-medium">Món Nguồn [A] bảo toàn</p>
                    <h4 className="text-xs font-semibold text-[#CBD5E1] truncate">{forgeSuccessModal.itemA.name}</h4>
                  </div>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <span className="text-xs text-[#94A3B8] line-through">+{forgeSuccessModal.itemA.oldPlus}</span>
                  <span className="text-sm font-semibold text-[#FFFFFF] ml-2">+0</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-[#CBD5E1] mb-5 px-1">
              <span>Chi phí tiêu hao:</span>
              <span className="text-[#F5A623] tabular-nums font-semibold">-100 Xu nâng cấp</span>
            </div>

            <button
              type="button"
              onClick={() => setForgeSuccessModal(null)}
              className="btn-ps-primary !bg-[#0A58CA] hover:!bg-[#0847A6] rounded-full w-full text-xs cursor-pointer"
            >
              Xác Nhận &amp; Tiếp Tục Rèn
            </button>
          </div>
        </div>
      )}

      {/* MODAL XƯỞNG RÈN LONG TỘC (CHUYỂN CẤP CƯỜNG HÓA) */}
      {renderDragonForgeModal()}

      {/* MODAL XÁC NHẬN HÀNH ĐỘNG NỘI BỘ (THAY THẾ WINDOW.CONFIRM) */}
      {confirmDialog && (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center p-3 sm:p-4 bg-[#0B0D11]/85 overscroll-contain"
          onClick={(e) => { if (e.target === e.currentTarget) setConfirmDialog(null); }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="boss-confirm-title"
            className="bg-[#131720] border border-white/[0.12] rounded-2xl modal-enter shadow-[0_24px_60px_rgba(0,0,0,0.75)] w-full max-w-md overflow-hidden text-left text-[#F8FAFC]"
          >
            <div className="px-4 sm:px-5 py-3.5 border-b border-white/[0.09] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
                  confirmDialog.tone === 'danger'
                    ? 'bg-[#C81B3A]/15 border-[#C81B3A]/35 text-[#FDA4AF]'
                    : 'bg-[#0A58CA]/15 border-[#0A58CA]/35 text-[#60A5FA]'
                }`}>
                  <AlertTriangle size={16} aria-hidden="true" />
                </div>
                <h3 id="boss-confirm-title" className="font-display text-sm sm:text-base font-semibold text-[#F8FAFC] truncate">
                  {confirmDialog.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="w-8 h-8 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.14] text-white flex items-center justify-center transition-colors duration-150 shrink-0 cursor-pointer"
                aria-label="Đóng"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>

            <div className="p-4 sm:p-5">
              <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
                {confirmDialog.description}
              </p>
            </div>

            <div className="px-4 sm:px-5 py-3 border-t border-white/[0.09] bg-[#0B0D11] flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="btn-ps-secondary-dark rounded-full flex-1 text-xs cursor-pointer"
              >
                Hủy Bỏ
              </button>
              <button
                type="button"
                onClick={() => {
                  const fn = confirmDialog.onConfirm;
                  setConfirmDialog(null);
                  if (typeof fn === 'function') fn();
                }}
                className={`${
                  confirmDialog.tone === 'danger'
                    ? 'btn-ps-danger !bg-[#C81B3A] hover:!bg-[#E11D48]'
                    : 'btn-ps-primary !bg-[#0A58CA] hover:!bg-[#0847A6]'
                } rounded-full flex-1 text-xs cursor-pointer`}
              >
                {confirmDialog.confirmLabel || 'Xác Nhận'}
              </button>
            </div>
          </div>
        </div>
      )}

      {renderFooter()}
    </div>
  );
  };

  return (
    <>
      {renderBossBody()}
      {renderItemDetailedTooltip()}
    </>
  );
};

export default BossGameScreen;
