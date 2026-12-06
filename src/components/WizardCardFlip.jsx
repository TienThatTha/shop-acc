// -*- coding: utf-8 -*-
import React, { useState, useRef, useMemo } from 'react';
import { 
  Sparkles, Gift, Crown, Shield, Zap, Clock, Flame, Check, X, 
  ChevronRight, Info, History, Trophy, RefreshCw, AlertCircle, ArrowRight
} from 'lucide-react';
import { supabase } from '../supabaseClient';
import { LEGENDARY_HAT_IMG } from '../hatAsset';

const DEFAULT_WIZARD_ITEMS = [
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
    is_special: true,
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

const pickRandomIndex = (length) => Math.floor(Math.random() * length);
const createWizardTxId = () => `WIZ_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
const createWizardOrderId = () => `WO_WIZ_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

// Helper phân tích và ánh xạ hình ảnh vật phẩm chuẩn xác cho từng bản ghi lịch sử lật bài
const getRewardInfo = (actionStr, customReward = null, wizardItemsList = []) => {
  if (customReward && customReward.image) {
    return {
      name: customReward.name || 'Phần thưởng',
      image: customReward.image,
      color: customReward.color || '#a855f7',
      badge: customReward.is_special ? 'BẢO VẬT HUYỀN THOẠI' : (customReward.type || 'Vật phẩm'),
      isHat: !!(customReward.is_special || customReward.is_hat || customReward.type === 'game_hat_legendary' || (customReward.name && customReward.name.includes('Nón'))),
      subText: customReward.desc || 'Đã nhận vào túi đồ'
    };
  }

  const act = (actionStr || '').trim();
  const lower = act.toLowerCase();

  // 1. Nón Huyền Thoại (Bảo vật tối thượng)
  if (lower.includes('nón') || lower.includes('mũ') || lower.includes('legendary') || lower.includes('trúng nón')) {
    return {
      name: 'Nón Phù Thủy Huyền Thoại',
      image: LEGENDARY_HAT_IMG,
      color: '#ffd700',
      badge: 'BẢO VẬT HUYỀN THOẠI',
      isHat: true,
      subText: act.includes('120') ? 'Nổ Bảo Hiểm 120/120' : 'Bảo Vật Độc Nhất (+450 Phép & +250 Kháng)'
    };
  }

  // 2. Hồng Thạch (Ruby)
  if (lower.includes('hồng thạch') || lower.includes('ruby')) {
    const matchQty = act.match(/(\d+[.\d]*)\s*hồng thạch/i);
    const qty = matchQty ? matchQty[1] : '500';
    return {
      name: `${qty} Hồng Thạch (Ruby)`,
      image: '/game-assets/gem_ruby.png',
      color: '#f43f5e',
      badge: 'Tiền Tệ Quý',
      isHat: false,
      subText: 'Đã cộng thẳng vào hòm đồ game'
    };
  }

  // 3. Xu Nâng Cấp
  if (lower.includes('xu nâng cấp') || (lower.includes('xu') && !lower.includes('hồng thạch'))) {
    const matchQty = act.match(/(\d+[.\d]*)\s*xu/i);
    const qty = matchQty ? matchQty[1] : '50.000';
    return {
      name: `${qty} Xu Nâng Cấp`,
      image: '/game-assets/gold_coin.png',
      color: '#eab308',
      badge: 'Tiền Tệ Cường Hóa',
      isHat: false,
      subText: 'Dùng nâng cấp kỹ năng & trang bị'
    };
  }

  // 4. Lượt Đánh Boss
  if (lower.includes('lượt đánh') || lower.includes('đánh boss') || lower.includes('atk')) {
    const matchQty = act.match(/(\d+[.\d]*)\s*lượt/i);
    const qty = matchQty ? `+${matchQty[1]}` : '+50.000';
    return {
      name: `${qty} Lượt Đánh Boss`,
      image: '/game-assets/item_attack_turn.png',
      color: '#10b981',
      badge: 'Khiêu Chiến Boss',
      isHat: false,
      subText: 'Tăng lượt khiêu chiến Boss Thế Giới'
    };
  }

  // 5. Rương Hoàng Gia VIP / Hòm Hoàng Kim
  if (lower.includes('hoàng gia') || lower.includes('hoàng kim')) {
    return {
      name: act.includes('3') ? '3 Rương Hoàng Gia VIP' : 'Rương Hoàng Gia VIP',
      image: '/game-assets/royal_chest_closed_trans.png',
      color: '#8b5cf6',
      badge: 'Kho Báu Hoàng Gia',
      isHat: false,
      subText: 'Mở ra cơ hội nhận trang bị Thần Thoại'
    };
  }

  // 6. Rương Boss / Rương Chiến Tích Boss
  if (lower.includes('chiến tích') || lower.includes('hòm boss') || lower.includes('rương boss')) {
    return {
      name: act.includes('5') ? '5 Rương Chiến Tích Boss' : (act.includes('3') ? '3 Rương Chiến Tích Boss' : 'Rương Chiến Tích Boss'),
      image: '/game-assets/boss_chest_closed_trans.png',
      color: '#3b82f6',
      badge: 'Rương Boss',
      isHat: false,
      subText: 'Chứa trang bị boss và tinh thể'
    };
  }

  // 7. Thẻ Reroll Siêu Cấp
  if (lower.includes('reroll siêu cấp') || lower.includes('siêu cấp')) {
    return {
      name: 'Thẻ Reroll Siêu Cấp',
      image: '/game-assets/item_the_reroll_sieucap.png',
      color: '#ec4899',
      badge: 'Tẩy Tối Thượng',
      isHat: false,
      subText: 'Đảm bảo ít nhất 2 dòng Cam/Đỏ'
    };
  }

  // 8. Thẻ Đột Phá Giày
  if (lower.includes('đột phá')) {
    return {
      name: 'Thẻ Đột Phá Giày Thần Tốc',
      image: '/game-assets/item_the_dotpha_giay.png',
      color: '#a855f7',
      badge: 'Đột Phá Bậc',
      isHat: false,
      subText: 'Nâng bậc & mở khóa hiệu ứng ẩn'
    };
  }

  // 9. Thẻ Reroll / Thẻ Tẩy Luyện
  if (lower.includes('reroll') || lower.includes('tẩy luyện')) {
    return {
      name: 'Thẻ Tẩy Luyện Thường',
      image: '/game-assets/item_the_reroll.png',
      color: '#06b6d4',
      badge: 'Tẩy Trang Bị',
      isHat: false,
      subText: 'Tẩy lại 1 dòng chỉ số bất kỳ'
    };
  }

  // 10. Tinh Thể Cường Hóa
  if (lower.includes('tinh thể')) {
    return {
      name: 'Tinh Thể Cường Hóa',
      image: '/game-assets/ring_crystal.png',
      color: '#38bdf8',
      badge: 'Nguyên Liệu',
      isHat: false,
      subText: 'Cường hóa trang bị nhẫn & dây chuyền'
    };
  }

  // 11. Đá Tinh Hoa
  if (lower.includes('tinh hoa')) {
    return {
      name: 'Đá Tinh Hoa Ma Thuật',
      image: '/game-assets/da_tinh_hoa.png',
      color: '#c084fc',
      badge: 'Nguyên Liệu Hiếm',
      isHat: false,
      subText: 'Dùng tôi luyện trang bị tối thượng'
    };
  }

  // 12. 5 Thẻ may mắn
  if (lower.includes('thẻ may mắn') || lower.includes('spin ticket')) {
    return {
      name: '5 Thẻ May Mắn (Lượt Chơi)',
      image: '/game-assets/item_spin_ticket_5.png',
      color: '#60a5fa',
      badge: 'Vé May Mắn',
      isHat: false,
      subText: 'Lượt chơi chung Vòng Quay & Lật Thẻ'
    };
  }

  // 13. Bùa Reset Boss
  if (lower.includes('reset boss')) {
    return {
      name: 'Bùa Reset Boss Thế Giới',
      image: '/game-assets/item_reset_boss.png',
      color: '#38bdf8',
      badge: 'Bùa Ma Thuật',
      isHat: false,
      subText: 'Hồi sinh Boss để khiêu chiến tiếp'
    };
  }

  // 14. Lật Thẻ x10
  if (lower.includes('x10') || lower.includes('10 thẻ')) {
    return {
      name: 'Lật Bộ 10 Thẻ Phù Thủy',
      image: '/game-assets/wizard_card_back.png',
      color: '#c084fc',
      badge: 'Bộ 10 Lá Bài',
      isHat: false,
      subText: 'Đã mở trọn vẹn 10 phần quà ma thuật trên bàn'
    };
  }

  // 15. Check matching wizard items
  if (Array.isArray(wizardItemsList)) {
    const matched = wizardItemsList.find(it => it && it.name && lower.includes(it.name.toLowerCase()));
    if (matched) {
      return {
        name: matched.name,
        image: matched.image || '/game-assets/wizard_card_back.png',
        color: matched.color || '#a855f7',
        badge: matched.category || matched.type || 'Vật phẩm',
        isHat: !!(matched.is_special || matched.type === 'game_hat_legendary'),
        subText: matched.desc || 'Phần thưởng sự kiện Phù Thủy'
      };
    }
  }

  return {
    name: act || 'Phần thưởng Phù Thủy',
    image: '/game-assets/wizard_card_back.png',
    color: '#a855f7',
    badge: 'Phù Thủy',
    isHat: false,
    subText: 'Sự Kiện Lật Thẻ Bài'
  };
};

export default function WizardCardFlip(props) {
  const {
    currentUser,
    wizardEventConfig: propConfig,
    config,
    wizardItems: propItems,
    rewards,
    wizardPity: propPity,
    setWizardPity,
    requireAuth: propRequireAuth,
    onRequireAuth,
    showToast,
    setCurrentView = () => {},
    transactionsDb = [],
    setTransactionsDb = () => {},
    onAddTransaction,
    setUsersDb = () => {},
    onUpdateUser
  } = props;

  const wizardPity = Number(propPity !== undefined && propPity !== null ? propPity : (currentUser?.wizard_pity || 0));
  const requireAuth = propRequireAuth || onRequireAuth;
  const wizardEventConfig = propConfig || config || {};
  const wizardItems = useMemo(() => {
    if (Array.isArray(propItems) && propItems.length > 0) return propItems;
    if (Array.isArray(rewards) && rewards.length > 0) return rewards;
    return DEFAULT_WIZARD_ITEMS;
  }, [propItems, rewards]);

  const [isFlipping, setIsFlipping] = useState(false);
  const isFlippingRef = useRef(false);
  const [activeTab, setActiveTab] = useState('arena'); // 'arena' | 'rules' | 'history' | 'winners'
  
  const CARD_BACK_IMG = '/wizard_card_back.jpg';

  // 10 Cards Arena State (Bàn Bài 10 Lá Ma Thuật)
  const [tableCards, setTableCards] = useState(() => 
    Array.from({ length: 10 }, (_, i) => ({
      id: i,
      isFlipped: false,
      item: null,
      isHat: false,
      isPityTrigger: false
    }))
  );

  // Function to reset / reshuffle all 10 cards face-down
  const handleResetTable = () => {
    if (isFlippingRef.current) return;
    playSound('chestOpenSound');
    setTableCards(Array.from({ length: 10 }, (_, i) => ({
      id: i,
      isFlipped: false,
      item: null,
      isHat: false,
      isPityTrigger: false
    })));
    if (typeof showToast === 'function') {
      showToast('Đã xáo và úp lại toàn bộ 10 lá bài ma thuật!', 'success');
    }
  };

  // Sound effects
  const playSound = (soundId) => {
    try {
      const audio = document.getElementById(soundId);
      if (audio) {
        audio.currentTime = 0;
        audio.volume = 0.6;
        audio.play().catch(() => {});
      }
    } catch { /* ignore */ }
  };

  const pityThreshold = wizardEventConfig?.pity_threshold || wizardEventConfig?.pityTarget || 120;
  const currentSpins = Number(currentUser?.spins || 0);

  // Recent flip history from transactions
  const currentUserName = currentUser?.name;
  const currentUserRole = currentUser?.role;
  const personalHistory = useMemo(() => {
    if (!currentUserName) return [];
    return (transactionsDb || [])
      .filter(t => {
        if (!t || t.user !== currentUserName) return false;
        const isWizardTx = t.type === 'wizard_card_win' || (t.action && t.action.includes('Lật Thẻ Phù Thủy'));
        if (!isWizardTx) return false;
        // Loại bỏ triệt để mọi bản ghi test cũ của Admin nếu còn lưu trong local cache trình duyệt
        if (currentUserRole === 'admin' || currentUserName === 'Admin') {
          if (t.id?.startsWith('WIZ_179213') || t.id?.startsWith('WIZ10') || t.date?.includes('16/10/2026')) {
            return false;
          }
        }
        return true;
      })
      .slice(0, 50);
  }, [transactionsDb, currentUserName, currentUserRole]);

  // Legendary hat winners leaderboard
  const specialWinners = useMemo(() => {
    return (transactionsDb || [])
      .filter(t => {
        if (!t) return false;
        const isHat = (
          t.isHatWin ||
          (t.action && (t.action.includes('Nón Huyền Thoại') || t.action.includes('Mũ Huyền Thoại'))) ||
          (t.reward_name && t.reward_name.includes('Nón Huyền Thoại'))
        );
        if (!isHat) return false;
        // Tuyệt đối không cho phép tài khoản Admin hiển thị trên bảng vinh danh
        if (t.user === 'Admin' || (t.user && t.user.toLowerCase() === 'admin')) {
          return false;
        }
        return true;
      })
      .slice(0, 20);
  }, [transactionsDb]);

  // Execute Card Flip (1 or 10 cards)
  const handleFlip = async (count, targetCardIndex = null) => {
    if (!currentUser) {
      if (typeof requireAuth === 'function') requireAuth('wizard');
      return;
    }

    if (isFlippingRef.current) return;

    if (currentSpins < count) {
      if (typeof showToast === 'function') {
        showToast(`Bạn cần có ít nhất ${count} Thẻ may mắn để lật bài! Vui lòng nạp thêm lượt.`, 'error');
      }
      return;
    }

    // Determine target index for 1 card flip
    let chosenIdx = targetCardIndex;
    if (count === 1) {
      if (chosenIdx === null || chosenIdx === undefined) {
        // Nút ấn mở thẻ random: lấy ngẫu nhiên 1 trong các thẻ đang úp
        const unflippedIndices = tableCards
          .map((c, i) => (!c.isFlipped ? i : null))
          .filter(i => i !== null);

        if (unflippedIndices.length === 0) {
          // Cả 10 thẻ đều đã mở -> reset lại cả 10 thẻ úp mặt rồi chọn ngẫu nhiên 1 thẻ
          setTableCards(Array.from({ length: 10 }, (_, i) => ({
            id: i,
            isFlipped: false,
            item: null,
            isHat: false,
            isPityTrigger: false
          })));
          chosenIdx = pickRandomIndex(10);
        } else {
          // Chọn ngẫu nhiên trong danh sách thẻ đang úp
          chosenIdx = unflippedIndices[pickRandomIndex(unflippedIndices.length)];
        }
      } else {
        // Bấm trực tiếp vào thẻ
        if (tableCards[chosenIdx]?.isFlipped) {
          if (typeof showToast === 'function') {
            showToast(`Lá bài #${chosenIdx + 1} này đã được lật rồi! Hãy chọn lá bài khác hoặc bấm Xáo Bài.`, 'info');
          }
          return;
        }
      }
    } else {
      // Khi lật 10 thẻ: úp lại toàn bộ các thẻ trước để chuẩn bị hiệu ứng mở mới đồng loạt
      setTableCards(Array.from({ length: 10 }, (_, i) => ({
        id: i,
        isFlipped: false,
        item: null,
        isHat: false,
        isPityTrigger: false
      })));
    }

    isFlippingRef.current = true;
    setIsFlipping(true);

    playSound('chestOpenSound');

    try {
      // 1. GIAO MỌI QUYỀN SINH SÁT CHO SERVER (Trừ lượt quay + Check bảo hiểm 120 + Chọn quà)
      let rpcResult = null;
      if (count === 1) {
        const { data, error } = await supabase.rpc('m_flip_wizard_card', {
          khach_id: currentUser.id,
          p_cost: 1
        });
        if (error || !data?.success) {
          setIsFlipping(false);
          isFlippingRef.current = false;
          return showToast(error?.message || data?.message || "Lỗi lật thẻ! Vui lòng thử lại sau.", 'error');
        }
        rpcResult = data;
      } else {
        const { data, error } = await supabase.rpc('m_flip_wizard_card_x10', {
          khach_id: currentUser.id,
          p_cost: 10
        });
        if (error || !data?.success) {
          setIsFlipping(false);
          isFlippingRef.current = false;
          return showToast(error?.message || data?.message || "Lỗi lật 10 thẻ! Vui lòng thử lại sau.", 'error');
        }
        rpcResult = data;
      }

      const finalNewSpins = rpcResult.new_spins;
      const finalPity = rpcResult.new_pity;
      const wonItems = count === 1 ? [rpcResult.item] : (rpcResult.items || []);
      const hadHatWin = count === 1 ? Boolean(rpcResult.is_hat) : ((rpcResult.hat_won_count || 0) > 0);

      // 2. GHI NHẬN LỊCH SỬ GIAO DỊCH LÊN GIAO DIỆN CLIENT
      const nowStr = new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
      const txId = createWizardTxId();
      const txAction = count === 1 
        ? `Lật Thẻ Phù Thủy: ${wonItems[0]?.name || 'Vật phẩm'}${wonItems[0]?.is_pity_trigger ? ' (Nổ Bảo Hiểm 120/120!)' : ''}`
        : `Lật Thẻ Phù Thủy x10 (10 Thẻ)${hadHatWin ? ' - Trúng Nón Huyền Thoại!' : ''}`;

      const newTx = {
        id: txId,
        user: currentUser.name || 'Khách hàng',
        action: txAction,
        amount: -count,
        date: nowStr,
        status: 'Thành công',
        type: 'wizard_card_win',
        isSpinCost: true,
        reward_name: count === 1 ? wonItems[0]?.name : (hadHatWin ? 'Nón Huyền Thoại' : 'Bộ 10 Lá Ma Thuật'),
        reward_image: count === 1 ? wonItems[0]?.image : (hadHatWin ? LEGENDARY_HAT_IMG : '/game-assets/wizard_card_back.png'),
        reward_color: count === 1 ? wonItems[0]?.color : (hadHatWin ? '#ffd700' : '#c084fc'),
        isHatWin: hadHatWin
      };

      if (typeof onAddTransaction === 'function') {
        onAddTransaction(newTx);
      } else if (typeof setTransactionsDb === 'function') {
        setTransactionsDb(prev => [newTx, ...(Array.isArray(prev) ? prev : [])]);
      }

      // 3. TỰ ĐỘNG GỬI VẬT PHẨM VÀO SUPABASE GAME_ORDERS CHO IN-GAME (main.py -> game_core.py)
      const targetGameUid = currentUser.linked_game_id || currentUser.game_id || currentUser.name;
      if (targetGameUid) {
        const orderId = createWizardOrderId();
        const orderRewards = {
          source_type: 'wizard_card_flip',
          is_wizard: true,
          is_wheel: false,
          is_card_flip: true,
          silent: false,
          notify: hadHatWin,
          notify_discord: hadHatWin,
          items: []
        };

        wonItems.forEach(it => {
          if (!it) return;
          const isThisHat = Boolean(
            it.is_hat ||
            it.type === 'hat' ||
            it.type === 'game_hat_legendary' ||
            it.id === 'hat_wizard_legendary' ||
            (it.name && (it.name.toLowerCase().includes('nón') || it.name.toLowerCase().includes('phù thủy')))
          );
          if (isThisHat) {
            orderRewards.items.push({
              id: 'game_hat_legendary',
              name: 'Nón Huyền Thoại',
              category: 'hat',
              tier: 'Huyền Thoại',
              quantity: 1,
              image: 'hat_huyen_thoai.png'
            });
          } else if (it.type === 'game_attacks' || it.id === 'item_attack_turn') {
            orderRewards.attacks = (orderRewards.attacks || 0) + (Number(it.value) || 50000);
          } else if (it.type === 'game_boss_chests' || it.id === 'CHEST_BOSS_5') {
            orderRewards.boss_chests = (orderRewards.boss_chests || 0) + (Number(it.value) || 5);
          } else if (it.type === 'game_royal_chests' || it.id === 'CHEST_ROYAL_3') {
            orderRewards.royal_chests = (orderRewards.royal_chests || 0) + (Number(it.value) || 3);
          } else if (it.type === 'game_coins' || it.type === 'game_currency' || it.id === 'GAME_COINS') {
            orderRewards.coins = (orderRewards.coins || 0) + (Number(it.value) || 10);
          } else if (it.type === 'game_material' || it.id === 'ITEM_ESSENCE_STONE') {
            orderRewards.items.push({
              id: 'item_essence_stone',
              name: 'Đá Tinh Hoa',
              category: 'material',
              quantity: Number(it.value) || 1,
              image: 'da_tinh_hoa.png'
            });
          } else if (it.type === 'game_material' || it.id === 'ITEM_RING_CRYSTAL') {
            orderRewards.items.push({
              id: 'item_ring_crystal',
              name: 'Tinh Thể Cường Hóa',
              category: 'material',
              quantity: Number(it.value) || 1,
              image: 'ring_crystal.png'
            });
          } else if (it.id === 'item_the_reroll_sieucap') {
            orderRewards.items.push({
              id: 'item_the_reroll_sieucap',
              name: 'Thẻ Reroll Siêu Cấp',
              category: 'consumable',
              quantity: Number(it.value) || 1,
              image: 'item_the_reroll_sieucap.png'
            });
          } else if (it.id === 'item_the_dotpha_giay') {
            orderRewards.items.push({
              id: 'item_the_dotpha_giay',
              name: 'Thẻ Đột Phá',
              category: 'consumable',
              quantity: Number(it.value) || 1,
              image: 'item_the_dotpha_giay.png'
            });
          } else if (it.id === 'item_the_reroll') {
            orderRewards.items.push({
              id: 'item_the_reroll',
              name: 'Thẻ Reroll',
              category: 'consumable',
              quantity: Number(it.value) || 1,
              image: 'item_the_reroll.png'
            });
          } else if (it.id === 'ITEM_RESET_BOSS') {
            orderRewards.items.push({
              id: 'item_reset_boss',
              name: 'Bùa Reset Boss',
              category: 'item_reset_boss',
              quantity: Number(it.value) || 1,
              image: 'item_reset_boss.png'
            });
          }
        });

        try {
          await supabase.from('game_orders').insert([{
            id: orderId,
            user_id: targetGameUid,
            nickname: currentUser.name,
            web_user: currentUser.id,
            package_id: count === 1 ? 'wizard_flip_x1' : 'wizard_flip_x10',
            package_name: count === 1 ? 'Lật Thẻ Bài Phù Thủy (x1)' : 'Lật Thẻ Bài Phù Thủy (x10)',
            price: 0,
            notify: hadHatWin,
            rewards: {
              ...orderRewards,
              notify: hadHatWin,
              notify_discord: hadHatWin,
              silent: false,
              is_hat_win: hadHatWin,
              source_type: 'wizard_card_flip',
              is_wizard: true
            },
            status: 'pending'
          }]);
        } catch (ordErr) {
          console.warn("Lỗi gửi game_orders lật bài:", ordErr);
        }
      }

      // 4. ĐỒNG BỘ TIỀN & PITY LÊN GIAO DIỆN NGƯỜI DÙNG
      if (typeof setWizardPity === 'function') setWizardPity(finalPity);
      try { localStorage.setItem(`shop_wizard_pity_${currentUser.id}`, finalPity.toString()); } catch { /* ignore */ }

      const updatedUser = {
        ...currentUser,
        spins: finalNewSpins,
        wizard_pity: finalPity
      };
      if (typeof onUpdateUser === 'function') {
        onUpdateUser(updatedUser);
      } else {
        try { localStorage.setItem('shop_cached_user', JSON.stringify(updatedUser)); } catch { /* ignore */ }
        if (typeof setUsersDb === 'function') {
          setUsersDb(prev => prev.map(u => u.id === currentUser.id ? updatedUser : u));
        }
      }

      // Animate 3D Card Flips on Table
      if (count === 1) {
        setTimeout(() => {
          setIsFlipping(false);
          isFlippingRef.current = false;

          const win = wonItems[0];
          setTableCards(prev => prev.map((c, cIdx) => cIdx === chosenIdx ? {
            ...c,
            isFlipped: true,
            item: win,
            isHat: win.is_hat,
            isPityTrigger: win.is_pity_trigger
          } : c));

          if (win.is_hat || win.is_pity_trigger) {
            playSound('celebrationSound');
            if (typeof showToast === 'function') {
              showToast('XUẤT SẮC! BẠN ĐÃ LẬT TRÚNG NÓN PHÙ THỦY HUYỀN THOẠI!', 'success');
            }
          } else {
            playSound('winSound');
          }
        }, 500);
      } else {
        // count === 10: Toàn bộ 10 thẻ mở ra ngay trên bàn hiển thị phần quà luôn
        wonItems.forEach((wonItem, idx) => {
          setTimeout(() => {
            setTableCards(prev => prev.map((c, cIdx) => cIdx === idx ? {
              ...c,
              isFlipped: true,
              item: wonItem,
              isHat: wonItem.is_hat,
              isPityTrigger: wonItem.is_pity_trigger
            } : c));
          }, 80 + idx * 50);
        });

        setTimeout(() => {
          setIsFlipping(false);
          isFlippingRef.current = false;
          if (hadHatWin) {
            playSound('celebrationSound');
            if (typeof showToast === 'function') {
              showToast('TUYỆT VỜI! BẠN ĐÃ LẬT TRÚNG NÓN HUYỀN THOẠI TRÊN BÀN BÀI!', 'success');
            }
          } else {
            playSound('winSound');
            if (typeof showToast === 'function') {
              showToast('Đã mở toàn bộ 10 thẻ ma thuật trực tiếp trên bàn!', 'success');
            }
          }
        }, 80 + 10 * 50 + 200);
      }

    } catch {
      setIsFlipping(false);
      isFlippingRef.current = false;
      if (typeof showToast === 'function') {
        showToast("Đã xảy ra lỗi trong quá trình lật thẻ. Số lượt quay của bạn được giữ nguyên!", "error");
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0D11] text-[#F8FAFC] font-sans pb-24 sm:pb-28 pt-4 sm:pt-8 px-4 sm:px-6 overflow-x-clip">
      <div className="w-full max-w-6xl mx-auto space-y-5 sm:space-y-6">

        {/* HEADER SỰ KIỆN PHÙ THỦY */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-white/[0.09] pb-4">
          <div className="space-y-1">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.01em] text-[#F8FAFC]">
              Lật Thẻ Bài Phù Thủy
            </h1>
            <p className="text-[#CBD5E1] text-xs sm:text-sm max-w-2xl leading-relaxed">
              Chạm mốc bảo hiểm{' '}
              <span className="tabular-nums text-[#F5A623] font-semibold">
                {pityThreshold}/{pityThreshold} thẻ
              </span>{' '}
              chắc chắn 100% nổ Nón Phù Thủy Huyền Thoại.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#131720] border border-[#F5A623]/35 text-xs tabular-nums text-[#F5A623] font-semibold self-start sm:self-auto shrink-0">
            <Crown size={13} aria-hidden="true" />
            <span>Bảo hiểm {pityThreshold} lượt</span>
          </span>
        </header>

        {/* STATS BAR: THẺ MAY MẮN & THANH BẢO HIỂM */}
        <section className="bg-[#131720] border border-white/[0.09] rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-white/[0.09]">

          {/* Số Thẻ May Mắn hiện có */}
          <div className="md:col-span-4 p-4 flex items-center justify-between gap-3 bg-[#0B0D11]/60">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-lg bg-[#131720] border border-[#F5A623]/30 flex items-center justify-center shrink-0">
                <Gift className="w-5 h-5 text-[#F5A623]" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-medium text-[#CBD5E1] block truncate">
                  Thẻ may mắn hiện có
                </span>
                <div className="tabular-nums text-xl font-bold text-[#F8FAFC] flex items-baseline gap-1.5 leading-tight">
                  <span>{currentSpins.toLocaleString('vi-VN')}</span>
                  <span className="text-xs font-sans text-[#94A3B8] font-medium">thẻ</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (typeof setCurrentView === 'function') setCurrentView('naptien');
              }}
              className="btn-royal-primary rounded-full !min-h-[38px] !py-1.5 !px-3.5 text-xs shrink-0 cursor-pointer"
            >
              Nạp Thẻ
            </button>
          </div>

          {/* Thanh Tiến Trình Bảo Hiểm */}
          <div className="md:col-span-8 p-4 flex flex-col justify-center space-y-2 bg-[#131720]">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-medium">
              <span className="flex items-center gap-1.5 text-[#F8FAFC]">
                <Shield size={15} className="text-[#38BDF8] shrink-0" aria-hidden="true" />
                <span>Tiến độ bảo hiểm Nón Huyền Thoại</span>
              </span>
              <span className="tabular-nums text-[#F5A623] font-semibold text-sm">
                {wizardPity} / {pityThreshold} thẻ
              </span>
            </div>

            <div className="w-full h-3 bg-[#0B0D11] rounded-full border border-white/[0.09] overflow-hidden p-0.5">
              <div
                className="h-full rounded-full transition-[width] duration-500 bg-[#F5A623]"
                style={{
                  width: `${Math.min(100, Math.max(2, (wizardPity / pityThreshold) * 100))}%`
                }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
              <span className="tabular-nums">
                Lượt 1 – {pityThreshold - 1}: Rơi quà theo tỉ lệ
              </span>
              <span className="text-[#CBD5E1] font-medium flex items-center gap-1">
                <Crown size={12} className="text-[#F5A623] shrink-0" aria-hidden="true" />
                <span className="tabular-nums">Lượt {pityThreshold}: 100% nổ Nón</span>
              </span>
            </div>
          </div>
        </section>

        {/* NAVIGATION TABS — UNDERLINE TABS */}
        <nav aria-label="Điều hướng Lật Thẻ Phù Thủy" className="border-b border-white/[0.09] flex items-center gap-5 sm:gap-7 overflow-x-auto no-scrollbar">
          {[
            { id: 'arena', label: 'Bàn Bài Ma Thuật', icon: <Sparkles size={15} aria-hidden="true" /> },
            { id: 'rules', label: 'Thể Lệ & Tỉ Lệ', icon: <Info size={15} aria-hidden="true" /> },
            { id: 'history', label: 'Lịch Sử Của Bạn', icon: <History size={15} aria-hidden="true" /> },
            { id: 'winners', label: 'Vinh Danh Nổ Nón', icon: <Trophy size={15} aria-hidden="true" /> }
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[42px] flex items-center gap-2 py-2.5 text-xs sm:text-sm border-b-2 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === tab.id
                  ? 'border-[#0A58CA] text-[#F8FAFC] font-semibold'
                  : 'border-transparent text-[#CBD5E1] hover:text-[#F8FAFC] font-medium'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </nav>

        {/* TAB 1: BÀN BÀI MA THUẬT (THE ARENA) */}
        {activeTab === 'arena' && (
          <div className="space-y-6">

            {/* VÙNG BÀN BÀI TRUNG TÂM (MAGIC CARD TABLE: 10 THẺ SẴN SÀNG) */}
            <div className="bg-[#131720] border border-white/[0.09] rounded-2xl p-3 sm:p-6 relative flex flex-col items-center justify-center overflow-hidden">

              {/* Thanh điều khiển Bàn Bài: Tiêu đề & Nút Xáo/Úp Bài */}
              <div className="w-full flex items-center justify-between gap-2 mb-4 sm:mb-5">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-[#10B981] shrink-0" />
                  <h2 className="font-display text-sm sm:text-base font-semibold text-[#F8FAFC] truncate">
                    Bàn Bài Ma Thuật (10 Lá Sẵn Sàng)
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={handleResetTable}
                  disabled={isFlipping}
                  className="btn-cinema-secondary rounded-full !min-h-[36px] !py-1.5 !px-3 text-xs shrink-0 cursor-pointer"
                  title="Úp lại toàn bộ 10 thẻ bài"
                >
                  <RefreshCw size={13} className={isFlipping ? 'animate-spin' : ''} aria-hidden="true" />
                  <span className="hidden sm:inline">Xáo / Úp Lại Bài</span>
                  <span className="sm:hidden">Úp Lại</span>
                </button>
              </div>

              {/* BỐ CỤC 10 LÁ BÀI MA THUẬT (2 hàng x 5 cột — GIỮ NGUYÊN 100% LẬT 3D) */}
              <div className="grid grid-cols-5 gap-1.5 sm:gap-3.5 w-full max-w-5xl mb-5 sm:mb-6">
                {tableCards.map((card, idx) => {
                  const isCardHat =
                    card.isHat ||
                    card.item?.is_hat ||
                    card.item?.type === 'game_hat_legendary' ||
                    (card.item?.name && card.item?.name.includes('Nón Huyền Thoại'));
                  return (
                    <div
                      key={card.id}
                      className="perspective-1000 aspect-[2/3] w-full"
                      onClick={() => {
                        if (!isFlipping && !card.isFlipped) {
                          handleFlip(1, idx);
                        }
                      }}
                    >
                      <div
                        className={`w-full h-full relative rounded-lg sm:rounded-xl transition-transform duration-700 transform-style-3d cursor-pointer select-none ${
                          card.isFlipped ? 'rotate-y-180' : 'hover:-translate-y-1'
                        }`}
                      >
                        {/* MẶT SAU: ẢNH LÁ BÀI PHÙ THỦY (/wizard_card_back.jpg) */}
                        <div className="absolute inset-0 backface-hidden rounded-lg sm:rounded-xl overflow-hidden border border-white/[0.14] hover:border-[#F5A623] bg-[#0B0D11] img-outline-dark group">
                          <img
                            src={CARD_BACK_IMG}
                            alt="Mặt sau thẻ bài Phù Thủy"
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                            onError={(e) => { e.target.src = '/game-assets/wizard_card_back.jpg'; }}
                          />

                          {/* Số thứ tự thẻ */}
                          <div className="absolute top-1 left-1 sm:top-2 sm:left-2 px-1 sm:px-1.5 py-0.5 rounded bg-[#0B0D11]/90 border border-white/[0.14] text-[8px] sm:text-[10px] font-bold tabular-nums text-[#F8FAFC]">
                            #{idx + 1}
                          </div>

                          {/* Nhãn hướng dẫn lật */}
                          <div className="absolute bottom-1 inset-x-1 sm:bottom-2 sm:inset-x-2 text-center pointer-events-none">
                            <span className="text-[7.5px] sm:text-[10px] font-display font-semibold text-[#F8FAFC] tracking-wider uppercase block bg-[#0B0D11]/90 py-0.5 sm:py-1 rounded border border-white/[0.14] truncate">
                              Lật Thẻ
                            </span>
                          </div>
                        </div>

                        {/* MẶT TRƯỚC: PHẦN THƯỞNG KHI ĐÃ LẬT */}
                        <div
                          className={`absolute inset-0 backface-hidden rotate-y-180 rounded-lg sm:rounded-xl border p-1 sm:p-2.5 flex flex-col items-center justify-between overflow-hidden ${
                            isCardHat
                              ? 'bg-[#1B202C] border-[#F5A623]'
                              : 'bg-[#131720] border-white/[0.14]'
                          }`}
                        >
                          {/* Header bên trong thẻ đã lật */}
                          <div className="w-full flex justify-between items-center text-[7.5px] sm:text-[10px] font-semibold leading-none gap-1">
                            <span className={`flex items-center gap-0.5 sm:gap-1 truncate tabular-nums ${isCardHat ? 'text-[#F5A623]' : 'text-[#CBD5E1]'}`}>
                              {isCardHat && <Crown className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#F5A623] shrink-0" aria-hidden="true" />}
                              <span>{isCardHat ? 'NÓN VÀNG' : `#${idx + 1}`}</span>
                            </span>
                            {card.isPityTrigger ? (
                              <span className="bg-[#F5A623] text-[#0D1117] px-1 py-0.5 rounded font-bold tabular-nums text-[7px] sm:text-[9px] shrink-0">
                                120/120
                              </span>
                            ) : (
                              <span className="text-[#10B981] text-[7px] sm:text-[9px] shrink-0 font-semibold">
                                ĐÃ MỞ
                              </span>
                            )}
                          </div>

                          {/* Hình ảnh & Tên phần thưởng */}
                          <div className="flex flex-col items-center justify-center my-auto w-full py-0.5">
                            <div
                              className={`w-7 h-7 sm:w-14 sm:h-14 rounded-lg flex items-center justify-center p-1 relative overflow-hidden ${
                                isCardHat
                                  ? 'bg-[#0B0D11] border border-[#F5A623]/55'
                                  : 'bg-[#0B0D11] border border-white/[0.09]'
                              }`}
                            >
                              {card.item?.image ? (
                                <img
                                  src={card.item.image}
                                  alt={card.item.name}
                                  className="w-full h-full object-contain"
                                  onError={(e) => { e.target.src = '/game-assets/hat_huyen_thoai.png'; }}
                                />
                              ) : (
                                <Sparkles className="w-4 h-4 sm:w-6 sm:h-6 text-[#F5A623]" aria-hidden="true" />
                              )}
                            </div>

                            <span
                              className={`text-[7.5px] sm:text-xs font-semibold text-center line-clamp-2 px-0.5 leading-tight mt-1 ${
                                isCardHat ? 'text-[#F5A623]' : 'text-[#F8FAFC]'
                              }`}
                            >
                              {card.item?.name || 'Phần thưởng'}
                            </span>
                          </div>

                          {/* Huy hiệu trạng thái dưới chân thẻ */}
                          <div
                            className={`w-full text-center py-0.5 sm:py-1 rounded text-[6.5px] sm:text-[10px] font-semibold leading-none truncate ${
                              isCardHat
                                ? 'bg-[#F5A623] text-[#0D1117]'
                                : 'bg-[#0B0D11] border border-white/[0.09] text-[#10B981]'
                            }`}
                          >
                            {isCardHat ? (
                              <>
                                <span className="sm:hidden">BẢO VẬT</span>
                                <span className="hidden sm:inline">BẢO VẬT TỐI THƯỢNG</span>
                              </>
                            ) : (
                              <>
                                <span className="sm:hidden">Đã nhận</span>
                                <span className="hidden sm:inline">Đã nhận vào túi</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* NÚT BẤM LẬT THẺ: LẬT 1 THẺ & LẬT 10 THẺ */}
              <div className="grid grid-cols-2 gap-3 w-full max-w-xl">
                <button
                  type="button"
                  disabled={isFlipping}
                  onClick={() => handleFlip(1)}
                  className="btn-cinema-secondary rounded-full !min-h-[48px] !py-2.5 !px-3 sm:!px-5 text-xs sm:text-sm whitespace-nowrap select-none cursor-pointer"
                  title="Lật ngẫu nhiên 1 lá bài đang úp hoặc bấm trực tiếp vào lá bài muốn mở"
                >
                  <Sparkles className="w-4 h-4 text-[#F5A623] shrink-0" aria-hidden="true" />
                  <span>Lật 1 Thẻ</span>
                  <span className="tabular-nums text-[11px] sm:text-xs text-[#F5A623] font-semibold bg-[#0B0D11] px-2 py-0.5 rounded border border-white/[0.09] shrink-0">
                    -1 Thẻ
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isFlipping}
                  onClick={() => handleFlip(10)}
                  className="btn-amber-gold rounded-full !min-h-[48px] !py-2.5 !px-3 sm:!px-5 text-xs sm:text-sm whitespace-nowrap select-none cursor-pointer"
                  title="Mở toàn bộ 10 thẻ bài trực tiếp trên bàn"
                >
                  <Flame className="w-4 h-4 text-[#0D1117] shrink-0" aria-hidden="true" />
                  <span>Lật 10 Thẻ</span>
                  <span className="tabular-nums text-[11px] sm:text-xs text-[#0D1117] font-bold bg-[#0D1117]/15 px-2 py-0.5 rounded shrink-0">
                    -10 Thẻ
                  </span>
                </button>
              </div>

              {/* TÓM TẮT KẾT QUẢ VỪA LẬT TRÊN BÀN */}
              {tableCards.some(c => c.isFlipped && c.item) && (
                <div className="w-full max-w-5xl mt-5 pt-4 border-t border-white/[0.09]">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <span className="text-xs font-semibold text-[#F8FAFC] flex items-center gap-1.5">
                      <Check size={14} className="text-[#10B981]" aria-hidden="true" />
                      <span className="tabular-nums">
                        Kết quả đã mở trên bàn ({tableCards.filter(c => c.isFlipped).length}/10 lá)
                      </span>
                    </span>
                    <span className="text-xs text-[#94A3B8]">
                      Quà đã được gửi thẳng vào hòm đồ game
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {tableCards
                      .filter(c => c.isFlipped && c.item)
                      .map((c) => {
                        const isHatCard = c.isHat || c.item?.is_hat || c.item?.type === 'game_hat_legendary';
                        return (
                          <div
                            key={`flipped-summary-${c.id}`}
                            className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs ${
                              isHatCard
                                ? 'bg-[#1B202C] border-[#F5A623] text-[#F5A623] font-semibold'
                                : 'bg-[#0B0D11] border-white/[0.09] text-[#F8FAFC]'
                            }`}
                          >
                            <span className="tabular-nums text-[11px] text-[#94A3B8]">#{c.id + 1}</span>
                            {c.item?.image && (
                              <img src={c.item.image} alt={c.item.name} className="w-4 h-4 object-contain" />
                            )}
                            <span className="truncate max-w-[160px]">{c.item?.name}</span>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>

            {/* PANEL TỈ LỆ RƠI & KHO PHẦN THƯỞNG GỌN */}
            <div className="bg-[#131720] border border-white/[0.09] rounded-2xl overflow-hidden divide-y divide-white/[0.09]">
              <div className="px-4 py-3 bg-[#0B0D11]/60 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm sm:text-base font-semibold text-[#F8FAFC] flex items-center gap-2">
                  <Crown size={16} className="text-[#F5A623]" aria-hidden="true" />
                  <span>Kho Phần Thưởng &amp; Tỉ Lệ Rơi</span>
                </h3>
                <span className="tabular-nums text-xs text-[#CBD5E1]">
                  {wizardItems.length} vật phẩm
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:gap-px bg-white/[0.09]">
                {wizardItems.map((item, idx) => {
                  const isHat =
                    item.is_special ||
                    item.type === 'game_hat_legendary' ||
                    (item.name && item.name.includes('Nón Huyền Thoại'));
                  return (
                    <div
                      key={item.id || idx}
                      className={`p-3.5 flex items-center gap-3 hover:bg-[#1B202C] transition-colors duration-150 ${
                        isHat ? 'bg-[#1B202C]' : 'bg-[#131720]'
                      }`}
                    >
                      <div className={`w-11 h-11 rounded-lg bg-[#0B0D11] border flex items-center justify-center p-1 shrink-0 ${isHat ? 'border-[#F5A623]/60' : 'border-white/[0.09]'}`}>
                        {item.image ? (
                          <img
                            src={item.image}
                            alt={item.name}
                            className="w-full h-full object-contain"
                            onError={(e) => { e.target.src = '/game-assets/mystery_box_closed.png'; }}
                          />
                        ) : (
                          <Gift size={18} className="text-[#94A3B8]" aria-hidden="true" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className={`text-xs font-semibold truncate ${isHat ? 'text-[#F5A623]' : 'text-[#F8FAFC]'}`}>
                            {item.name}
                          </span>
                          {isHat && (
                            <span className="bg-[#F5A623] text-[#0D1117] text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0">
                              TOP 1
                            </span>
                          )}
                        </div>
                        <span className="tabular-nums text-xs text-[#CBD5E1] block mt-0.5">
                          Tỉ lệ: {item.rate || '10%'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: THỂ LỆ & TỈ LỆ (%) */}
        {activeTab === 'rules' && (
          <div className="bg-[#131720] border border-white/[0.09] rounded-2xl overflow-hidden divide-y divide-white/[0.09]">
            <div className="px-4 py-3.5 bg-[#0B0D11]/60 flex items-center gap-2">
              <Info size={18} className="text-[#F5A623]" aria-hidden="true" />
              <h3 className="font-display text-base sm:text-lg font-semibold text-[#F8FAFC]">
                Thể Lệ Sự Kiện &amp; Cơ Chế Bảo Hiểm 120 Thẻ
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-white/[0.09] text-sm text-[#CBD5E1] leading-relaxed">
              <div className="p-4 sm:p-5 space-y-2">
                <h4 className="font-display font-semibold text-[#F8FAFC] text-sm flex items-center gap-2">
                  <Crown size={16} className="text-[#F5A623] shrink-0" aria-hidden="true" />
                  <span>1. Bảo Hiểm 120 Thẻ</span>
                </h4>
                <p>
                  Mỗi lần lật không trúng <strong className="text-[#F8FAFC]">Nón Huyền Thoại</strong>, bộ đếm bảo hiểm tăng 1 điểm (<span className="tabular-nums text-[#F8FAFC]">X / 120</span>).
                </p>
                <p>
                  Đạt mốc <strong className="tabular-nums text-[#F5A623]">120/120 Thẻ</strong> sẽ chắc chắn 100% nổ Nón Huyền Thoại và reset bộ đếm về <strong className="text-[#F8FAFC]">0</strong>.
                </p>
              </div>

              <div className="p-4 sm:p-5 space-y-2">
                <h4 className="font-display font-semibold text-[#F8FAFC] text-sm flex items-center gap-2">
                  <Flame size={16} className="text-[#F5A623] shrink-0" aria-hidden="true" />
                  <span>2. Lật 10 Thẻ Liên Hoàn</span>
                </h4>
                <p>
                  Khi chọn <strong className="text-[#F8FAFC]">Lật 10 Thẻ</strong>, máy chủ xử lý tuần tự từ thẻ 1 đến 10. Nếu chạm mốc 120 ở bất kỳ thẻ nào, thẻ đó nổ ngay Nón Huyền Thoại và các thẻ sau tiếp tục tích lũy từ 1.
                </p>
              </div>

              <div className="p-4 sm:p-5 space-y-2">
                <h4 className="font-display font-semibold text-[#F8FAFC] text-sm flex items-center gap-2">
                  <Gift size={16} className="text-[#10B981] shrink-0" aria-hidden="true" />
                  <span>3. Đồng Bộ Túi Đồ Game</span>
                </h4>
                <p>
                  Toàn bộ vật phẩm, lượt đánh, rương và Nón Huyền Thoại trúng từ sự kiện được chuyển tự động vào túi đồ nhân vật trong Game và hệ thống đồng bộ ngay lập tức.
                </p>
              </div>
            </div>

            {/* BẢNG TỈ LỆ RƠI CHI TIẾT */}
            <div>
              <div className="px-4 py-3 bg-[#0B0D11]/60 border-b border-white/[0.09]">
                <h4 className="font-display font-semibold text-[#F8FAFC] text-sm">
                  Bảng Tỉ Lệ Rơi Chi Tiết
                </h4>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr className="bg-[#1B202C] border-b border-white/[0.09] text-[#CBD5E1] text-xs font-semibold">
                      <th className="p-3.5">Phần Thưởng</th>
                      <th className="p-3.5">Loại Quà</th>
                      <th className="p-3.5">Tỉ Lệ Rơi (%)</th>
                      <th className="p-3.5">Bảo Hiểm</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.09]">
                    {wizardItems.map((it, idx) => {
                      const isHat =
                        it.is_special ||
                        it.type === 'game_hat_legendary' ||
                        (it.name && it.name.includes('Nón Huyền Thoại'));
                      return (
                        <tr key={it.id || idx} className="hover:bg-[#1B202C] transition-colors duration-150">
                          <td className="p-3.5 flex items-center gap-2.5">
                            {it.image ? (
                              <img src={it.image} alt={it.name} className="w-6 h-6 object-contain shrink-0" />
                            ) : (
                              <Gift size={16} className="text-[#94A3B8] shrink-0" aria-hidden="true" />
                            )}
                            <span className={isHat ? 'text-[#F5A623] font-semibold' : 'text-[#F8FAFC]'}>{it.name}</span>
                          </td>
                          <td className="p-3.5 text-[#CBD5E1]">{it.category || it.type || 'Vật phẩm'}</td>
                          <td className="p-3.5 tabular-nums text-[#F8FAFC] font-semibold">
                            {it.rate || '10%'}
                          </td>
                          <td className="p-3.5">
                            {isHat ? (
                              <span className="tabular-nums text-[#F5A623] font-semibold">
                                100% tại lượt {pityThreshold}
                              </span>
                            ) : (
                              <span className="text-[#94A3B8]">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: LỊCH SỬ CỦA BẠN */}
        {activeTab === 'history' && (
          <div className="bg-[#131720] border border-white/[0.09] rounded-2xl overflow-hidden divide-y divide-white/[0.09]">
            <div className="px-4 py-3.5 bg-[#0B0D11]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="font-display text-base sm:text-lg font-semibold text-[#F8FAFC] flex items-center gap-2">
                <History size={18} className="text-[#38BDF8]" aria-hidden="true" />
                <span>Lịch Sử Lật Thẻ Cá Nhân</span>
              </h3>
              <span className="tabular-nums text-xs text-[#CBD5E1] bg-[#131720] border border-white/[0.09] px-2.5 py-1 rounded-lg self-start sm:self-auto">
                {personalHistory.length} lượt gần nhất
              </span>
            </div>

            {personalHistory.length === 0 ? (
              <div className="text-center py-14 px-4 space-y-3">
                <div className="w-12 h-12 rounded-xl bg-[#0B0D11] border border-white/[0.09] flex items-center justify-center mx-auto text-[#F5A623]">
                  <Sparkles size={22} aria-hidden="true" />
                </div>
                <h4 className="font-display text-base font-semibold text-[#F8FAFC]">Chưa có lịch sử lật thẻ</h4>
                <p className="text-[#CBD5E1] text-sm max-w-md mx-auto">
                  Bạn chưa có lượt lật thẻ nào trong sự kiện. Hãy chọn lá bài trên Bàn Bài Ma Thuật để bắt đầu săn Nón Huyền Thoại.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr className="bg-[#1B202C] border-b border-white/[0.09] text-[#CBD5E1] text-xs font-semibold">
                      <th className="p-3.5 whitespace-nowrap">
                        <span className="flex items-center gap-1.5"><Clock size={13} aria-hidden="true" /> Thời Gian</span>
                      </th>
                      <th className="p-3.5 min-w-[260px]">
                        <span className="flex items-center gap-1.5"><Gift size={13} aria-hidden="true" /> Phần Thưởng Nhận Được</span>
                      </th>
                      <th className="p-3.5 whitespace-nowrap">
                        <span className="flex items-center gap-1.5"><Zap size={13} aria-hidden="true" /> Chi Phí</span>
                      </th>
                      <th className="p-3.5 whitespace-nowrap text-right">
                        <span className="inline-flex items-center gap-1.5"><Shield size={13} aria-hidden="true" /> Trạng Thái</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.09]">
                    {personalHistory.map((t, idx) => {
                      const info = getRewardInfo(t.action, t, wizardItems);
                      return (
                        <tr
                          key={t.id || idx}
                          className="transition-colors duration-150 hover:bg-[#1B202C]"
                        >
                          <td className="p-3.5 text-[#CBD5E1] whitespace-nowrap tabular-nums text-xs">
                            {t.date}
                          </td>

                          <td className="p-3.5">
                            <div className="flex items-center gap-3">
                              <div
                                className={`relative w-10 h-10 rounded-lg p-1 shrink-0 flex items-center justify-center bg-[#0B0D11] border ${
                                  info.isHat ? 'border-[#F5A623]' : 'border-white/[0.09]'
                                }`}
                              >
                                <img
                                  src={info.image}
                                  alt={info.name}
                                  className="w-full h-full object-contain"
                                  onError={(e) => { e.currentTarget.src = '/game-assets/wizard_card_back.png'; }}
                                />
                              </div>

                              <div className="space-y-0.5 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className={`font-semibold text-sm ${info.isHat ? 'text-[#F5A623]' : 'text-[#F8FAFC]'}`}>
                                    {info.name}
                                  </span>
                                  <span
                                    className={`text-[10px] px-1.5 py-0.5 rounded font-semibold border ${
                                      info.isHat
                                        ? 'bg-[#F5A623]/15 text-[#F5A623] border-[#F5A623]/35'
                                        : 'bg-[#0B0D11] text-[#CBD5E1] border-white/[0.09]'
                                    }`}
                                  >
                                    {info.badge}
                                  </span>
                                </div>
                                <p className="text-xs text-[#94A3B8]">
                                  {info.subText}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="p-3.5 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#0B0D11] text-[#CBD5E1] border border-white/[0.09] tabular-nums font-semibold text-xs">
                              {t.amount} Thẻ
                            </span>
                          </td>

                          <td className="p-3.5 whitespace-nowrap text-right">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/30 text-xs font-semibold">
                              <Check size={12} className="stroke-[3]" aria-hidden="true" />
                              <span>{t.status || 'Thành công'}</span>
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: BẢNG VINH DANH NỔ NÓN */}
        {activeTab === 'winners' && (
          <div className="bg-[#131720] border border-white/[0.09] rounded-2xl overflow-hidden divide-y divide-white/[0.09]">
            <div className="px-4 py-4 bg-[#0B0D11]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h3 className="font-display text-base sm:text-lg font-semibold text-[#F8FAFC] flex items-center gap-2">
                  <Trophy size={18} className="text-[#F5A623]" aria-hidden="true" />
                  <span>Bảng Vinh Danh Người Trúng Nón Huyền Thoại</span>
                </h3>
                <p className="text-xs text-[#CBD5E1]">
                  Ghi danh những người chơi may mắn đã lật trúng Bảo Vật Nón Huyền Thoại
                </p>
              </div>
              <span className="inline-flex items-center gap-2 text-xs text-[#10B981] bg-[#10B981]/15 px-2.5 py-1 rounded-lg border border-[#10B981]/30 font-medium self-start sm:self-auto">
                <span className="w-2 h-2 rounded-full bg-[#10B981]" />
                <span>Cập nhật trực tiếp</span>
              </span>
            </div>

            {specialWinners.length === 0 ? (
              <div className="text-center py-14 px-4 space-y-4">
                <div className="w-24 h-24 mx-auto rounded-xl bg-[#0B0D11] border border-white/[0.1] p-3 flex items-center justify-center">
                  <img
                    src={LEGENDARY_HAT_IMG}
                    alt="Nón Huyền Thoại"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="space-y-1.5 max-w-lg mx-auto">
                  <h4 className="font-display text-lg font-semibold text-[#F8FAFC]">
                    Chưa có ai nổ Nón Huyền Thoại
                  </h4>
                  <p className="text-[#CBD5E1] text-xs sm:text-sm leading-relaxed">
                    Tham gia lật thẻ bài phù thủy ngay hôm nay. Tiến độ bảo hiểm{' '}
                    <strong className="tabular-nums text-[#F5A623]">120/120 thẻ</strong>{' '}
                    chắc chắn 100% nổ Nón Huyền Thoại và lưu danh trên bảng vàng này.
                  </p>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-white/[0.09]">
                {specialWinners.map((win, idx) => (
                  <div
                    key={win.id || idx}
                    className="p-4 sm:p-5 hover:bg-[#1B202C] transition-colors duration-150 flex flex-col sm:flex-row items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3.5 w-full sm:w-auto min-w-0">
                      <div className="w-11 h-11 rounded-full bg-[#0B0D11] border border-[#F5A623] flex items-center justify-center overflow-hidden shrink-0">
                        {win.avatar_url ? (
                          <img src={win.avatar_url} alt={win.user} className="w-full h-full object-cover" />
                        ) : (
                          <span className="font-display text-base font-bold text-[#F5A623]">
                            {win.user ? win.user.charAt(0).toUpperCase() : 'W'}
                          </span>
                        )}
                      </div>

                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-display text-sm sm:text-base font-semibold text-[#F8FAFC] truncate">
                            {win.user || 'Đại Pháp Sư'}
                          </span>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#F5A623]/15 text-[#F5A623] border border-[#F5A623]/35">
                            Nổ Bảo Vật
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-[#94A3B8] tabular-nums">
                          <Clock size={12} aria-hidden="true" />
                          <span>{win.date || 'Vừa xong'}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 bg-[#0B0D11] border border-white/[0.09] rounded-lg p-2.5 px-3.5 w-full sm:w-auto justify-between sm:justify-end shrink-0">
                      <div className="w-10 h-10 shrink-0 flex items-center justify-center bg-[#131720] rounded-md p-1 border border-white/[0.09]">
                        <img
                          src={LEGENDARY_HAT_IMG}
                          alt="Nón Huyền Thoại"
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div className="text-right">
                        <div className="inline-flex items-center gap-1 text-xs font-display font-semibold text-[#F5A623]">
                          <Crown size={12} aria-hidden="true" />
                          <span>Nón Huyền Thoại</span>
                        </div>
                        <p className="text-[11px] tabular-nums text-[#CBD5E1] mt-0.5">
                          +450 Phép / +250 Kháng
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}
