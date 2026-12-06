import React from 'react';
import {
  CheckCircle2, Wallet, X, Flame, History, Gift, Sparkles, Ticket, Crown, Clock, Swords, Coins, Gem
} from 'lucide-react';
import { supabase } from '../supabaseClient';
import { LEGENDARY_SHOES_IMG, getShoesImage } from '../shoesAsset';
import { getWheelNotifyFallback, getRecordTime } from '../utils/shopHelpers';
import { isLegendaryShoes, isGameItem } from '../utils/wheelHelpers';

const VongQuayScreen = ({
  renderNavbar, renderFooter, currentUser, currentUserRef, setCurrentUser, setUsersDb,
  setCurrentView, requireAuth, showToast, playMode, setPlayMode,
  wheelItemsMoneyDb, wheelItemsSpinDb, wheelConfig, wheelCountdown, isWheelEventExpired,
  isSpinning, setIsSpinning, isSpinningRef, rotation, setRotation,
  shoesPity, setShoesPity, giftModalData, setGiftModalData, isGiftOpened, setIsGiftOpened,
  spin10ModalData, setSpin10ModalData, isSpin10Opened, setIsSpin10Opened,
  spinActionType, setSpinActionType, bossPlayerSummary, setBossPlayerSummary,
  setShowLinkOtpModal, transactionsDb, setTransactionsDb, visibleSpinsClient, setVisibleSpinsClient
}) => {
  const [activeInfoTab, setActiveInfoTab] = React.useState('prizes');

  // CHỈ LẤY NHỮNG QUÀ CÓ SỐ LƯỢNG LỚN HƠN 0 VÀ SẮP XẾP ĐỒNG BỘ TUYỆT ĐỐI THEO ID
  let activeDb = (playMode === 'money' ? wheelItemsMoneyDb : wheelItemsSpinDb)
    .filter(item => item.quantity === undefined || item.quantity > 0)
    .sort((a, b) => String(a.id).localeCompare(String(b.id)));
  // 1. Chống sập khi F5 (Đang tải dữ liệu) hoặc Admin chưa cài bất kỳ quà nào
  if (wheelItemsMoneyDb.length === 0 && wheelItemsSpinDb.length === 0) {
    return (
      <div className="min-h-screen bg-[#0B0D11] text-[#F8FAFC] font-sans flex flex-col">
        {renderNavbar()}
        <div className="flex-1 flex flex-col items-center justify-center text-center px-4 py-16">
          <div className="bg-[#131720] border border-white/[0.09] rounded-2xl p-8 max-w-md w-full flex flex-col items-center">
            <div className="w-14 h-14 rounded-xl bg-[#0B0D11] border border-white/[0.09] flex items-center justify-center mb-4">
              <Gift size={28} className="text-[#F5A623]" aria-hidden="true" />
            </div>
            <h2 className="font-display text-xl font-bold text-[#F8FAFC] mb-2">
              Vòng Quay Đang Bảo Trì
            </h2>
            <p className="text-sm text-[#CBD5E1] leading-relaxed">
              Dữ liệu đang tải hoặc quản trị viên chưa thiết lập phần thưởng. Vui lòng quay lại sau.
            </p>
            <button
              type="button"
              onClick={() => setCurrentView('dashboard')}
              className="btn-royal-primary rounded-full mt-6 px-6 cursor-pointer"
            >
              Về Trang Chủ
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. Nếu khách chọn quay Tiền mà Tiền trống (nhưng Lượt có quà), thì lấy tạm Lượt để không sập web
  if (activeDb.length === 0) {
    activeDb = (playMode === 'money' ? wheelItemsSpinDb : wheelItemsMoneyDb)
      .slice()
      .sort((a, b) => String(a.id).localeCompare(String(b.id)));
  }

  const handleSpin = async () => {
    if (isWheelEventExpired) {
      showToast("Sự kiện Vòng Quay Giày Thần Tốc đã chính thức kết thúc vào 23h59 ngày 16/10!", "error");
      setCurrentView('dashboard');
      return;
    }

    if (!currentUser) {
      showToast("Vui lòng đăng nhập tài khoản để tham gia Vòng Quay!", 'error');
      setCurrentView('login');
      return;
    }

    if (isSpinning) return;
    setIsSpinning(true); // Khóa nút bấm ngay lập tức
    isSpinningRef.current = true;
    setSpinActionType('x1');

    const isUsingMoney = playMode === 'money';
    const requiredCost = isUsingMoney ? wheelConfig.moneyCost : wheelConfig.spinCost;

    // Kiểm tra số lượt quay hoặc số dư trước khi kích hoạt
    if (!isUsingMoney && (currentUser.spins || 0) < requiredCost) {
      setIsSpinning(false);
      isSpinningRef.current = false;
      showToast("Bạn đã hết lượt quay! Cứ mỗi 20.000đ nạp tiền sẽ được tặng 1 lượt quay miễn phí. Nạp ngay để quay tiếp nhé!", "info");
      setCurrentView('naptien');
      return;
    }

    if (isUsingMoney && (currentUser.balance || 0) < requiredCost) {
      setIsSpinning(false);
      isSpinningRef.current = false;
      showToast("Số dư ví không đủ để quay! Vui lòng nạp tiền vào ví.", "error");
      setCurrentView('naptien');
      return;
    }

    // Mở nhạc vòng quay
    const spinAudio = document.getElementById('spinSound');
    if (spinAudio) {
      spinAudio.currentTime = 0; spinAudio.volume = 0.5;
      spinAudio.play().catch(e => console.log("Trình duyệt chặn:", e));
    }

    // 1. GIAO MỌI QUYỀN SINH SÁT CHO SERVER (Trừ tiền + Quay quà + Phát thưởng diễn ra trong 0.1s)
    const { data, error } = await supabase.rpc('m_spin_wheel', {
      khach_id: currentUser.id,
      p_wheel_type: playMode,
      p_cost: requiredCost
    });

    // Nếu khách hack code sửa giá tiền thành 0, Server sẽ từ chối và báo lỗi
    if (error || !data?.success) {
      setIsSpinning(false);
      isSpinningRef.current = false;
      if (spinAudio) spinAudio.pause();
      return showToast(error?.message || data?.message || "Lỗi vòng quay!", 'error');
    }

    // 2. ĐỌC KẾT QUẢ TỪ SERVER TRẢ VỀ ĐỂ DỰNG HIỆU ỨNG (Animation)
    const isServerShoesWin = Boolean(
      data.is_shoes ||
      data.is_pity_trigger ||
      data.item_id === 'WHEEL_SHOES_LEGENDARY' ||
      (data.item_name && data.item_name.toLowerCase().includes('giày'))
    );

    // Định vị chính xác nan quạt trúng thưởng trên mâm bánh xe (activeDb)
    let winningIndex = -1;
    if (isServerShoesWin) {
      // Chỉ khi SERVER thực sự công nhận trúng Giày (quay trúng tự nhiên hoặc nổ bảo hiểm trên Server)
      winningIndex = activeDb.findIndex(isLegendaryShoes);
    }
    if (winningIndex === -1 && data.item_id) {
      winningIndex = activeDb.findIndex(item => item.id === data.item_id);
    }
    if (winningIndex === -1 && data.item_name) {
      winningIndex = activeDb.findIndex(item => item.name === data.item_name);
    }
    if (winningIndex === -1) {
      winningIndex = 0;
    }

    let winningItem = {
      ...activeDb[winningIndex],
      ...(data.item_name ? { name: data.item_name } : {}),
      ...(data.item_value !== undefined ? { value: data.item_value } : {}),
      ...(data.item_type ? { type: data.item_type } : {})
    };

    // Tính góc quay sao cho kim chỉ đúng vào ô trúng
    const N = activeDb.length;
    const sliceAngle = 360 / N;
    const centerAngle = winningIndex * sliceAngle + (sliceAngle / 2);
    const currentBase = rotation % 360;
    // Giới hạn độ lệch an toàn trong ±8% nan quạt để kim luôn nằm ngay ngắn ở trung tâm ô trúng, không chạm biên giới
    const safeRandomOffset = (Math.random() * 0.16 - 0.08) * sliceAngle;
    const targetRotation = rotation + (360 - currentBase) + 1800 + (360 - centerAngle) + safeRandomOffset;

    // CẬP NHẬT CHỈ SỐ BẢO HIỂM GIÀY HUYỀN THOẠI (PITY) & ĐỒNG BỘ TIỀN NGAY LẬP TỨC
    const wonShoes = isLegendaryShoes(winningItem) || isServerShoesWin;
    let nextPity = Number(shoesPity) || 0;
    if (playMode === 'spin') {
      if (wonShoes) {
        nextPity = 0;
      } else if (data.shoes_pity !== undefined && data.shoes_pity !== null) {
        nextPity = Number(data.shoes_pity);
      } else {
        nextPity = (Number(shoesPity) || 0) + 1;
      }
      setShoesPity(nextPity);
      if (currentUser?.id) {
        try { localStorage.setItem(`shop_shoes_pity_${currentUser.id}`, nextPity.toString()); } catch { /* ignore */ }
        try {
          supabase.from('users').update({ shoes_pity: nextPity }).eq('id', currentUser.id).then(() => {});
        } catch { /* ignore */ }
      }
    }

    // Đồng bộ lại tiền từ Server trả về lên giao diện Web
    const latestMe = currentUserRef.current || currentUser;
    const currentLinked = latestMe?.linked_game_id || localStorage.getItem(`shop_linked_game_id_${latestMe?.id}`);
    const finalPityForUser = (playMode === 'spin' ? nextPity : (latestMe?.shoes_pity ?? currentUser?.shoes_pity ?? 0));
    const updatedUser = {
      ...latestMe,
      balance: data.new_balance,
      spins: data.new_spins,
      rentFund: data.new_fund,
      shoes_pity: finalPityForUser,
      linked_game_id: currentLinked
    };
    setCurrentUser(updatedUser);
    localStorage.setItem('shop_cached_user', JSON.stringify(updatedUser));
    setUsersDb(prev => prev.map(u => u.id === (latestMe?.id || currentUser?.id) ? updatedUser : u));

    // TỰ ĐỘNG GỬI VẬT PHẨM GAME VÀO SUPABASE GAME_ORDERS NGAY LẬP TỨC
    // (Bảo đảm an toàn tuyệt đối: Không chờ 4s animation, dù khách tắt browser/chuyển tab vẫn nhận đủ quà & thông báo)
    const isGameReward = isGameItem(winningItem) || wonShoes;
    const targetGameUid = currentLinked
      || (currentUser?.name ? currentUser.name.trim() : null)
      || currentUser?.id;

    if (isGameReward && targetGameUid) {
      const orderId = `WO_WHEEL_${Date.now()}_${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
      let orderRewards = {};
      let pkgId = `wheel_${winningItem.type || 'reward'}`;
      let pkgName = 'Vòng Quay May Mắn (Gói x1 Lượt)';

      if (wonShoes || winningItem.type === 'game_shoes_legendary') {
        pkgId = 'wheel_shoes_legendary';
        orderRewards = {
          items: [{
            id: `SHOES_LEGENDARY_${Date.now()}`,
            name: 'Giày Thần Tốc',
            category: 'shoes',
            type: 'shoes',
            tier: 'Huyền Thoại',
            base_agility: 300,
            agility: 300,
            stars: 0,
            plus: 0,
            sub_stats: ['⚡ +30% Tốc Độ Đôi Giày'],
            description: 'Giày Huyền Thoại Thần Tốc (+300 Tốc độ) nhận từ Vòng Quay May Mắn (Bảo hiểm 121)'
          }],
          auto_equip: false
        };
        if (bossPlayerSummary) {
          const newShoesObj = {
            id: `SHOES_LEGENDARY_${Date.now()}`,
            name: 'Giày Thần Tốc',
            category: 'shoes',
            type: 'shoes',
            tier: 'Huyền Thoại',
            base_agility: 300,
            agility: 300,
            stars: 0,
            plus: 0,
            sub_stats: ['⚡ +30% Tốc Độ Đôi Giày']
          };
          setBossPlayerSummary(prev => {
            if (!prev) return prev;
            return { ...prev, inventory: [newShoesObj, ...(prev.inventory || [])] };
          });
        }
      } else if (winningItem.type === 'game_essence_stone' || winningItem.name?.toLowerCase().includes('tinh hoa')) {
        pkgId = 'wheel_game_essence_stone';
        orderRewards = {
          items: [{
            id: 'item_essence_stone',
            name: 'Đá Tinh Hoa',
            category: 'material',
            type: 'material',
            tier: 'Thượng Cổ',
            quantity: Number(winningItem.value) || 5,
            image: 'da_tinh_hoa.png',
            desc: 'Đá quý thăng cấp kỹ năng Nhẫn Thần Binh'
          }]
        };
      } else if (winningItem.type === 'game_ring_crystal' || winningItem.name?.toLowerCase().includes('tinh thể')) {
        pkgId = 'wheel_game_ring_crystal';
        orderRewards = {
          items: [{
            id: 'item_ring_crystal',
            name: 'Tinh Thể Cường Hóa',
            category: 'material',
            type: 'material',
            tier: 'Thượng Cổ',
            quantity: Number(winningItem.value) || 10,
            image: 'ring_crystal.png',
            desc: 'Tinh thể cường hóa, nâng sao và đột phá Nhẫn Thần Binh'
          }]
        };
      } else if (winningItem.type === 'game_attacks' || winningItem.name?.toLowerCase().includes('lượt đánh')) {
        pkgId = 'wheel_game_attacks';
        orderRewards = { attacks: Number(winningItem.value) || 5 };
      } else if (winningItem.type === 'game_boss_chests' || winningItem.name?.toLowerCase().includes('hòm boss')) {
        pkgId = 'wheel_game_boss_chests';
        orderRewards = { boss_chests: Number(winningItem.value) || 3 };
      } else if (winningItem.type === 'game_royal_chests' || winningItem.name?.toLowerCase().includes('hoàng kim')) {
        pkgId = 'wheel_game_royal_chests';
        orderRewards = { royal_chests: Number(winningItem.value) || 1 };
      } else if (winningItem.type === 'game_coins' || winningItem.type === 'coins' || winningItem.type === 'xu' || winningItem.name?.toLowerCase().includes('xu')) {
        pkgId = 'wheel_game_coins';
        orderRewards = { coins: Number(winningItem.value) || 20 };
      } else if (winningItem.type?.startsWith('game_')) {
        pkgId = `wheel_${winningItem.type}`;
        orderRewards = {
          items: [{
            id: winningItem.type.replace(/^game_/, 'item_'),
            name: winningItem.name,
            category: 'material',
            quantity: Number(winningItem.value) || 1
          }]
        };
      }

      const shouldNotify = Boolean(
        winningItem.notify_on_win 
        ?? getWheelNotifyFallback(winningItem.id) 
        ?? (wonShoes || winningItem.type === 'game_shoes_legendary')
      );

      supabase.from('game_orders').insert([{
        id: orderId,
        user_id: targetGameUid,
        nickname: currentUser.name,
        web_user: currentUser.id,
        package_id: pkgId,
        package_name: pkgName,
        price: 0,
        notify: shouldNotify,
        rewards: {
          ...orderRewards,
          notify: shouldNotify,
          source_type: 'wheel'
        },
        status: 'pending'
      }]).then(({ error: gErr }) => {
        if (gErr) console.warn("Lỗi đồng bộ game_orders:", gErr);
      }).catch(e => {
        console.warn("Lỗi dispatch game_order:", e);
      });
    }

    setRotation(targetRotation); // Bắt đầu xoay hình ảnh

    // Đợi 4 giây cho hình ảnh xoay xong thì tung Pop-up chúc mừng & âm thanh
    setTimeout(async () => {
      setIsSpinning(false);
      isSpinningRef.current = false;
      if (spinAudio) { spinAudio.pause(); spinAudio.currentTime = 0; }

      const winAudio = document.getElementById('winSound');
      const loseAudio = document.getElementById('loseSound');
      if (winningItem.type !== 'none') {
        if (winAudio) { winAudio.currentTime = 0; winAudio.volume = 0.8; winAudio.play().catch(() => {}); }
      } else {
        if (loseAudio) { loseAudio.currentTime = 0; loseAudio.volume = 0.8; loseAudio.play().catch(() => {}); }
      }

      try {
        // Kéo 2 dòng lịch sử mới nhất (Vé quay & Trúng thưởng) để hiển thị bên phải
        const { data: newTxs } = await supabase.from('transactions').select('*').eq('user', currentUser.name).order('created_at', { ascending: false }).limit(2);
        if (newTxs) {
          setTransactionsDb(prev => {
            const filtered = prev.filter(p => !newTxs.find(n => n.id === p.id));
            return [...newTxs, ...filtered];
          });
        }
      } catch { /* ignore */ }

      // Hiển thị bảng chúc mừng
      setGiftModalData({
        item: winningItem,
        prizeValue: Number(winningItem.value) || 0,
        prizeType: winningItem.type,
        isLost: winningItem.type === 'none',
        isShoes: wonShoes,
        isGameReward: isGameReward,
        isPityWin: Boolean(data?.is_pity_trigger),
        pityCount: nextPity,
        hasLinkedGame: Boolean(currentLinked)
      });
      setIsGiftOpened(true);
    }, 4000);
  };

  // =========================================================================
  // HÀM QUAY X10 (10 LƯỢT LIÊN TIẾP) & SỔ ĐỦ 10 MÓN TRÚNG THƯỞNG
  // =========================================================================
  const handleSpinX10 = async () => {
    if (isWheelEventExpired) {
      showToast("Sự kiện Vòng Quay Giày Thần Tốc đã chính thức kết thúc vào 23h59 ngày 16/10!", "error");
      setCurrentView('dashboard');
      return;
    }

    if (!currentUser) {
      showToast("Vui lòng đăng nhập tài khoản để tham gia Vòng Quay!", 'error');
      setCurrentView('login');
      return;
    }

    if (isSpinning) return;

    const isUsingMoney = playMode === 'money';
    const unitCost = isUsingMoney ? wheelConfig.moneyCost : wheelConfig.spinCost;
    const totalCost = unitCost * 10;

    // Kiểm tra số lượt quay hoặc số dư trước khi kích hoạt x10
    if (!isUsingMoney && (currentUser.spins || 0) < totalCost) {
      setIsSpinning(false);
      isSpinningRef.current = false;
      showToast(`Bạn chưa đủ 10 lượt quay! Hiện có ${currentUser.spins || 0} lượt. Cứ mỗi 20.000đ nạp tiền sẽ được tặng 1 lượt quay miễn phí.`, "info");
      setCurrentView('naptien');
      return;
    }

    if (isUsingMoney && (currentUser.balance || 0) < totalCost) {
      setIsSpinning(false);
      isSpinningRef.current = false;
      showToast(`Số dư ví không đủ 10 lượt quay (${new Intl.NumberFormat('vi-VN').format(totalCost)}đ)! Vui lòng nạp tiền vào ví.`, "error");
      setCurrentView('naptien');
      return;
    }

    setIsSpinning(true);
    isSpinningRef.current = true;
    setSpinActionType('x10');

    // Mở nhạc vòng quay
    const spinAudio = document.getElementById('spinSound');
    if (spinAudio) {
      spinAudio.currentTime = 0; spinAudio.volume = 0.6;
      spinAudio.play().catch(e => console.log("Trình duyệt chặn:", e));
    }

    let itemsResult = [];
    let finalNewBalance = currentUser.balance;
    let finalNewSpins = currentUser.spins;
    let finalNewFund = currentUser.rentFund || 0;
    let finalPity = Number(shoesPity || 0);
    let shoesWonCount = 0;

    try {
      // 1. Thử gọi RPC m_spin_wheel_x10 trên Supabase
      const { data: rpcData, error: rpcErr } = await supabase.rpc('m_spin_wheel_x10', {
        khach_id: currentUser.id,
        p_wheel_type: playMode,
        p_cost: unitCost
      });

      if (!rpcErr && rpcData?.success && Array.isArray(rpcData.items) && rpcData.items.length === 10) {
        itemsResult = rpcData.items.map((it, idx) => {
          const rawItem = activeDb.find(dbIt => dbIt.id === it.id) || it;
          const wonShoes = isLegendaryShoes(rawItem) || it.is_shoes;
          return {
            index: idx + 1,
            id: it.id,
            name: it.name || rawItem.name,
            type: it.type || rawItem.type,
            value: Number(it.value ?? rawItem.value) || 0,
            image: rawItem.image || it.image,
            color: rawItem.color || it.color,
            isShoes: wonShoes,
            isGameReward: isGameItem(rawItem) || wonShoes,
            isPityWin: Boolean(it.is_pity_trigger)
          };
        });
        finalNewBalance = rpcData.new_balance;
        finalNewSpins = rpcData.new_spins;
        finalNewFund = rpcData.new_fund;
        finalPity = rpcData.new_pity;
        shoesWonCount = rpcData.shoes_won_count || 0;
        if (finalPity !== undefined && finalPity !== null) {
          setShoesPity(Number(finalPity));
          const myUid = currentUserRef.current?.id || currentUser?.id;
          if (myUid) {
            try { localStorage.setItem(`shop_shoes_pity_${myUid}`, Number(finalPity).toString()); } catch { /* ignore */ }
          }
        }
      } else {
        // 2. Chế độ Fallback tự động: Xử lý 10 lượt quay tuần tự
        console.warn("Dùng chế độ Fallback x10:", rpcErr?.message);
        let tempPity = Number(shoesPity || 0);
        let simulatedBalance = Number(currentUser.balance || 0);
        let simulatedSpins = Number(currentUser.spins || 0);

        if (isUsingMoney) simulatedBalance -= totalCost;
        else simulatedSpins -= totalCost;

        for (let i = 0; i < 10; i++) {
          let singleWin = null;
          let singlePityWin = false;

          if (playMode === 'spin' && tempPity >= 120) {
            const shoesItem = activeDb.find(isLegendaryShoes);
            if (shoesItem) {
              singleWin = shoesItem;
              singlePityWin = true;
            }
          }

          if (!singleWin) {
            const { data: sData, error: sErr } = await supabase.rpc('m_spin_wheel', {
              khach_id: currentUser.id,
              p_wheel_type: playMode,
              p_cost: unitCost
            });
            if (!sErr && sData?.success) {
              singleWin = activeDb.find(it => it.id === sData.item_id) || activeDb[0];
              simulatedBalance = sData.new_balance;
              simulatedSpins = sData.new_spins;
              finalNewFund = sData.new_fund;
            } else {
              const rand = Math.random() * 100;
              let cum = 0;
              for (const it of activeDb) {
                const rateVal = parseFloat((it.rate || '10%').toString().replace('%', '').replace(',', '.')) || 10;
                cum += rateVal;
                if (rand <= cum) {
                  singleWin = it;
                  break;
                }
              }
              if (!singleWin) singleWin = activeDb[0];
              if (singleWin.type === 'money') simulatedBalance += Number(singleWin.value);
              else if (singleWin.type === 'spin') simulatedSpins += Number(singleWin.value);
            }
          }

          const wonShoes = isLegendaryShoes(singleWin);
          if (playMode === 'spin') {
            if (wonShoes) {
              tempPity = 0;
              shoesWonCount++;
            } else {
              tempPity++;
            }
          }

          itemsResult.push({
            index: i + 1,
            id: singleWin.id,
            name: singleWin.name,
            type: singleWin.type,
            value: Number(singleWin.value) || 0,
            image: singleWin.image,
            color: singleWin.color,
            isShoes: wonShoes,
            isGameReward: isGameItem(singleWin) || wonShoes,
            isPityWin: singlePityWin
          });
        }

        finalNewBalance = simulatedBalance;
        finalNewSpins = simulatedSpins;
        finalPity = tempPity;
        if (finalPity !== undefined && finalPity !== null) {
          setShoesPity(Number(finalPity));
          const myUid = currentUserRef.current?.id || currentUser?.id;
          if (myUid) {
            try { localStorage.setItem(`shop_shoes_pity_${myUid}`, Number(finalPity).toString()); } catch { /* ignore */ }
          }
        }

        if (currentUser?.id) {
          try {
            await supabase.from('users').update({
              balance: finalNewBalance,
              spins: finalNewSpins,
              shoes_pity: finalPity
            }).eq('id', currentUser.id);
          } catch { /* ignore */ }
        }
      }
    } catch (err) {
      console.error("Lỗi thực thi vòng quay x10:", err);
    }

    // Xác định món quà tiêu biểu nhất trong 10 món trúng để kim dừng chính xác vào ô đó
    let targetItemIndex = -1;
    const wonShoesItem = itemsResult.find(it => it.isShoes || String(it.type || '').toLowerCase() === 'game_shoes_legendary' || String(it.name || '').toLowerCase().includes('giày'));
    if (wonShoesItem) {
      targetItemIndex = activeDb.findIndex(isLegendaryShoes);
    } else {
      // Nếu không trúng Giày, chọn món tiêu biểu theo độ ưu tiên
      // ĐẢM BẢO TUYỆT ĐỐI KHÔNG BAO GIỜ DỪNG VÀO Ô GIÀY THẦN TỐC KHI KHÔNG TRÚNG GIÀY!
      const nonShoesItems = itemsResult.filter(it => !isLegendaryShoes(it) && !String(it.name || '').toLowerCase().includes('giày'));
      const priorityOrder = ['game_essence_stone', 'game_ring_crystal', 'game_royal_chests', 'game_boss_chests', 'game_attacks', 'game_coins', 'money', 'spin'];
      let chosenItem = null;
      for (const pType of priorityOrder) {
        chosenItem = nonShoesItems.find(it => String(it.type || '').toLowerCase() === pType || String(it.name || '').toLowerCase().includes(pType));
        if (chosenItem) break;
      }
      if (!chosenItem && nonShoesItems.length > 0) {
        chosenItem = nonShoesItems[0];
      }
      if (chosenItem) {
        targetItemIndex = activeDb.findIndex(it => it.id === chosenItem.id);
        if (targetItemIndex === -1) {
          targetItemIndex = activeDb.findIndex(it => it.name === chosenItem.name);
        }
      }
    }

    // Tránh dừng vào ô giày nếu không trúng giày
    if (!wonShoesItem) {
      const shoesIdx = activeDb.findIndex(isLegendaryShoes);
      if (targetItemIndex === shoesIdx || targetItemIndex === -1) {
        targetItemIndex = activeDb.findIndex((it, idx) => idx !== shoesIdx);
        if (targetItemIndex === -1) targetItemIndex = 0;
      }
    }

    if (targetItemIndex === -1) targetItemIndex = 0;

    // Xoay bánh xe x10 (6 vòng = 2160 độ) và kim dừng chuẩn xác vào nan quạt của món tiêu biểu
    const N = activeDb.length;
    const sliceAngle = 360 / N;
    const centerAngle = targetItemIndex * sliceAngle + (sliceAngle / 2);
    const currentBase = rotation % 360;
    const safeRandomOffset = (Math.random() * 0.16 - 0.08) * sliceAngle;
    const targetRotation = rotation + (360 - currentBase) + 2160 + (360 - centerAngle) + safeRandomOffset;
    // CẬP NHẬT USER VÀ PITY NGAY LẬP TỨC
    const latestMe = currentUserRef.current || currentUser;
    const currentLinked = latestMe?.linked_game_id || localStorage.getItem(`shop_linked_game_id_${latestMe?.id}`);
    const resolvedPity = (finalPity !== undefined && finalPity !== null) ? Number(finalPity) : (latestMe?.shoes_pity ?? currentUser?.shoes_pity ?? 0);
    const updatedUser = {
      ...latestMe,
      balance: finalNewBalance,
      spins: finalNewSpins,
      rentFund: finalNewFund,
      shoes_pity: resolvedPity,
      linked_game_id: currentLinked
    };
    setCurrentUser(updatedUser);
    localStorage.setItem('shop_cached_user', JSON.stringify(updatedUser));
    setUsersDb(prev => prev.map(u => u.id === (latestMe?.id || currentUser?.id) ? updatedUser : u));

    // Cập nhật bảo hiểm Pity
    setShoesPity(resolvedPity);
    const myUid = latestMe?.id || currentUser?.id;
    if (myUid) {
      try {
        localStorage.setItem(`shop_shoes_pity_${myUid}`, resolvedPity.toString());
      } catch { /* ignore */ }
    }

    // TỔNG KẾT VẬT PHẨM TRÚNG TỪ 10 LƯỢT
    let sumAttacks = 0;
    let sumBossChests = 0;
    let sumRoyalChests = 0;
    let sumCoins = 0;
    let sumMoney = 0;
    let sumSpins = 0;
    let sumFund = 0;
    let sumEssenceStones = 0;
    let sumRingCrystals = 0;
    let hasShoes = false;

    itemsResult.forEach(it => {
      const itType = String(it.type || '').toLowerCase();
      const itName = String(it.name || '').toLowerCase();
      if (it.isShoes || itType === 'game_shoes_legendary' || itName.includes('giày')) hasShoes = true;
      else if (itType === 'game_essence_stone' || itName.includes('tinh hoa')) sumEssenceStones += (Number(it.value) || 5);
      else if (itType === 'game_ring_crystal' || itName.includes('tinh thể')) sumRingCrystals += (Number(it.value) || 10);
      else if (itType === 'game_attacks' || itName.includes('lượt đánh')) sumAttacks += (Number(it.value) || 5);
      else if (itType === 'game_boss_chests' || itName.includes('hòm boss')) sumBossChests += (Number(it.value) || 3);
      else if (itType === 'game_royal_chests' || itName.includes('hoàng kim')) sumRoyalChests += (Number(it.value) || 1);
      else if (itType === 'game_coins' || itType === 'coins' || itType === 'xu' || itName.includes('xu')) sumCoins += (Number(it.value) || 20);
      else if (itType === 'money') sumMoney += (Number(it.value) || 0);
      else if (itType === 'spin') sumSpins += (Number(it.value) || 0);
      else if (itType === 'fund') sumFund += (Number(it.value) || 0);
    });

    // TỰ ĐỘNG GỬI VẬT PHẨM GAME VÀO GAME_ORDERS NGAY LẬP TỨC
    // (Không chờ 4s animation để tránh mất đơn nếu tắt trình duyệt)
    const hasAnyGameReward = hasShoes || sumAttacks > 0 || sumBossChests > 0 || sumRoyalChests > 0 || sumCoins > 0 || sumEssenceStones > 0 || sumRingCrystals > 0;
    const targetGameUid = currentLinked
      || (currentUser?.name ? currentUser.name.trim() : null)
      || currentUser?.id;

    if (hasAnyGameReward && targetGameUid) {
      const orderId = `WO_X10_${Date.now()}_${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
      const orderRewards = {};
      const itemsList = [];

      if (hasShoes) {
        itemsList.push({
          id: `SHOES_LEGENDARY_${Date.now()}`,
          name: 'Giày Thần Tốc',
          category: 'shoes',
          type: 'shoes',
          tier: 'Huyền Thoại',
          base_agility: 300,
          agility: 300,
          stars: 0,
          plus: 0,
          sub_stats: ['⚡ +30% Tốc Độ Đôi Giày'],
          description: 'Giày Huyền Thoại Thần Tốc (+300 Tốc độ) nhận từ Vòng Quay x10'
        });
        orderRewards.auto_equip = false;
        if (bossPlayerSummary) {
          const newShoesObj = {
            id: `SHOES_LEGENDARY_${Date.now()}`,
            name: 'Giày Thần Tốc',
            category: 'shoes',
            type: 'shoes',
            tier: 'Huyền Thoại',
            base_agility: 300,
            agility: 300,
            stars: 0,
            plus: 0,
            sub_stats: ['⚡ +30% Tốc Độ Đôi Giày']
          };
          setBossPlayerSummary(prev => {
            if (!prev) return prev;
            return { ...prev, inventory: [newShoesObj, ...(prev.inventory || [])] };
          });
        }
      }
      if (sumEssenceStones > 0) {
        itemsList.push({
          id: 'item_essence_stone',
          name: 'Đá Tinh Hoa',
          category: 'material',
          type: 'material',
          tier: 'Thượng Cổ',
          quantity: sumEssenceStones,
          image: 'da_tinh_hoa.png',
          desc: 'Đá quý thăng cấp kỹ năng Nhẫn Thần Binh'
        });
      }
      if (sumRingCrystals > 0) {
        itemsList.push({
          id: 'item_ring_crystal',
          name: 'Tinh Thể Cường Hóa',
          category: 'material',
          type: 'material',
          tier: 'Thượng Cổ',
          quantity: sumRingCrystals,
          image: 'ring_crystal.png',
          desc: 'Tinh thể cường hóa, nâng sao và đột phá Nhẫn Thần Binh'
        });
      }
      if (itemsList.length > 0) orderRewards.items = itemsList;
      if (sumAttacks > 0) orderRewards.attacks = sumAttacks;
      if (sumBossChests > 0) orderRewards.boss_chests = sumBossChests;
      if (sumRoyalChests > 0) orderRewards.royal_chests = sumRoyalChests;
      if (sumCoins > 0) orderRewards.coins = sumCoins;

      const shouldNotifyX10 = itemsResult.some(it => {
        const rawItem = activeDb.find(dbIt => dbIt.id === it.id) || it;
        return Boolean(
          rawItem?.notify_on_win 
          ?? getWheelNotifyFallback(rawItem?.id)
          ?? (rawItem?.isShoes || rawItem?.type === 'game_shoes_legendary' || it?.isShoes)
        );
      });

      supabase.from('game_orders').insert([{
        id: orderId,
        user_id: targetGameUid,
        nickname: currentUser.name,
        web_user: currentUser.id,
        package_id: 'wheel_spin_x10',
        package_name: 'Vòng Quay May Mắn (Gói x10 Lượt)',
        price: 0,
        notify: shouldNotifyX10,
        rewards: {
          ...orderRewards,
          notify: shouldNotifyX10,
          source_type: 'wheel'
        },
        status: 'pending'
      }]).then(({ error: gErr }) => {
        if (gErr) console.warn("Lỗi đồng bộ game_orders x10:", gErr);
      }).catch(e => {
        console.warn("Lỗi dispatch game_orders x10:", e);
      });
    }

    setRotation(targetRotation);

    // Đợi 4 giây cho vòng quay quay xong
    setTimeout(async () => {
      setIsSpinning(false);
      isSpinningRef.current = false;
      if (spinAudio) { spinAudio.pause(); spinAudio.currentTime = 0; }

      const winAudio = document.getElementById('winSound');
      if (winAudio) { winAudio.currentTime = 0; winAudio.volume = 0.85; winAudio.play().catch(() => {}); }

      try {
        const { data: newTxs } = await supabase.from('transactions').select('*').eq('user', currentUser.name).order('created_at', { ascending: false }).limit(5);
        if (newTxs) {
          // Nếu có trúng vật phẩm in-game quan trọng trong lượt x10, cập nhật mô tả chi tiết để cộng đồng thấy trên ticker
          const wonPrizesList = [];
          if (hasShoes) wonPrizesList.push('Giày Thần Tốc');
          if (sumEssenceStones > 0) wonPrizesList.push(`${sumEssenceStones} Đá Tinh Hoa`);
          if (sumRingCrystals > 0) wonPrizesList.push(`${sumRingCrystals} Viên Tinh Thể`);
          if (sumBossChests > 0) wonPrizesList.push(`${sumBossChests} Hòm Boss`);
          if (sumRoyalChests > 0) wonPrizesList.push(`${sumRoyalChests} Hòm Hoàng Kim`);
          if (sumAttacks > 0) wonPrizesList.push(`+${sumAttacks} Lượt Boss`);
          if (sumCoins > 0) wonPrizesList.push(`+${sumCoins} Xu`);

          if (wonPrizesList.length > 0) {
            const x10Tx = newTxs.find(t => t.id?.startsWith('SPIN10_') || t.action?.includes('Quay Vòng Quay x10'));
            if (x10Tx) {
              const updatedAction = `Trúng phần thưởng (Quay x10): ${wonPrizesList.join(', ')}`;
              x10Tx.action = updatedAction;
              supabase.from('transactions').update({ action: updatedAction }).eq('id', x10Tx.id).then(() => {});
            }
          }

          setTransactionsDb(prev => {
            const filtered = prev.filter(p => !newTxs.find(n => n.id === p.id));
            return [...newTxs, ...filtered];
          });
        }
      } catch { /* ignore */ }

      // HIỂN THỊ MODAL SỔ ĐỦ 10 MÓN TRÚNG
      setSpin10ModalData({
        items: itemsResult,
        summary: {
          hasShoes,
          shoesWonCount,
          sumAttacks,
          sumBossChests,
          sumRoyalChests,
          sumCoins,
          sumMoney,
          sumSpins,
          sumFund,
          sumEssenceStones,
          sumRingCrystals,
          totalCost,
          finalPity,
          hasLinkedGame: Boolean(currentLinked),
          linkedGameId: currentLinked
        }
      });
      setIsSpin10Opened(true);
    }, 4000);
  };
  // HELPER: Xác định bảng màu & phong cách thị giác Hoàng Kim cho từng loại giải thưởng
  const getPrizeVisual = (w) => {
    const isShoes = isLegendaryShoes(w) || w.type === 'game_shoes_legendary';
    const itType = String(w.type || '').toLowerCase();
    const itName = String(w.name || '').toLowerCase();

    let displayImg = w.image;
    if (displayImg === 'null' || displayImg === 'undefined' || !displayImg) {
      displayImg = null;
    }
    if (isShoes || itType === 'game_shoes_legendary' || itName.includes('giày')) {
      displayImg = getShoesImage(displayImg);
    } else if (!displayImg) {
      if (itType === 'game_boss_chests' || itName.includes('hòm boss')) displayImg = '/game-assets/mystery_box_closed.png';
      else if (itType === 'game_royal_chests' || itName.includes('hoàng kim')) displayImg = '/game-assets/royal_chest.png';
      else if (itType === 'game_essence_stone' || itName.includes('tinh hoa')) displayImg = '/game-assets/da_tinh_hoa.png';
      else if (itType === 'game_ring_crystal' || itName.includes('tinh thể')) displayImg = '/game-assets/ring_crystal.png';
      else if (itType === 'game_coins' || itType === 'coins' || itType === 'xu' || itName.includes('xu')) displayImg = '/game-assets/gold_coin.png';
      else if (itType === 'game_attacks' || itName.includes('lượt đánh') || itName.includes('đánh boss')) displayImg = '/game-assets/weapon_song_dao.png';
    }

    if (isShoes || itName.includes('giày')) {
      return {
        theme: 'legendary',
        fillGrad: 'url(#grad-slice-shoes)',
        stroke: '#fef08a',
        strokeGlow: 'rgba(245, 158, 11, 0.85)',
        glowColor: '#f59e0b',
        tag: 'HUYỀN THOẠI',
        tagBg: 'rgba(245, 158, 11, 0.3)',
        tagBorder: '#f59e0b',
        tagText: '#fde047',
        displayImg,
        shortTitle: 'GIÀY THẦN TỐC',
        valText: '+300 TỐC ĐỘ'
      };
    }
    if (itType === 'game_essence_stone' || itName.includes('tinh hoa')) {
      return {
        theme: 'essence_stone',
        fillGrad: 'url(#grad-slice-royal)',
        stroke: '#c084fc',
        strokeGlow: 'rgba(168, 85, 247, 0.85)',
        glowColor: '#a855f7',
        tag: 'ĐÁ TINH HOA',
        tagBg: 'rgba(168, 85, 247, 0.35)',
        tagBorder: '#a855f7',
        tagText: '#f3e8ff',
        displayImg: displayImg || '/game-assets/da_tinh_hoa.png',
        shortTitle: 'ĐÁ TINH HOA',
        valText: `+${w.value || 5} VIÊN`
      };
    }
    if (itType === 'game_ring_crystal' || itName.includes('tinh thể')) {
      return {
        theme: 'ring_crystal',
        fillGrad: 'url(#grad-slice-shoes)',
        stroke: '#f472b6',
        strokeGlow: 'rgba(236, 72, 153, 0.85)',
        glowColor: '#ec4899',
        tag: 'VIÊN TINH THỂ',
        tagBg: 'rgba(236, 72, 153, 0.35)',
        tagBorder: '#ec4899',
        tagText: '#fce7f3',
        displayImg: displayImg || '/game-assets/ring_crystal.png',
        shortTitle: 'VIÊN TINH THỂ',
        valText: `+${w.value || 10} VIÊN`
      };
    }
    if (itType === 'game_royal_chests' || itName.includes('hoàng kim')) {
      return {
        theme: 'royal',
        fillGrad: 'url(#grad-slice-royal)',
        stroke: '#e879f9',
        strokeGlow: 'rgba(168, 85, 247, 0.85)',
        glowColor: '#a855f7',
        tag: 'RƯƠNG HK',
        tagBg: 'rgba(168, 85, 247, 0.3)',
        tagBorder: '#a855f7',
        tagText: '#f0abfc',
        displayImg,
        shortTitle: 'HÒM HOÀNG KIM',
        valText: `+${w.value || 1} RƯƠNG`
      };
    }
    if (itType === 'game_boss_chests' || itName.includes('hòm boss')) {
      return {
        theme: 'boss',
        fillGrad: 'url(#grad-slice-boss)',
        stroke: '#4ade80',
        strokeGlow: 'rgba(34, 197, 94, 0.85)',
        glowColor: '#22c55e',
        tag: 'HÒM BOSS',
        tagBg: 'rgba(34, 197, 94, 0.3)',
        tagBorder: '#22c55e',
        tagText: '#86efac',
        displayImg,
        shortTitle: 'HÒM BOSS',
        valText: `+${w.value || 3} HÒM`
      };
    }
    if (itType === 'game_attacks' || itName.includes('lượt đánh')) {
      return {
        theme: 'attack',
        fillGrad: 'url(#grad-slice-attack)',
        stroke: '#60a5fa',
        strokeGlow: 'rgba(59, 130, 246, 0.85)',
        glowColor: '#3b82f6',
        tag: 'LƯỢT ĐÁNH',
        tagBg: 'rgba(59, 130, 246, 0.3)',
        tagBorder: '#3b82f6',
        tagText: '#93c5fd',
        displayImg: displayImg || '/game-assets/weapon_song_dao.png',
        shortTitle: 'LƯỢT ĐÁNH BOSS',
        valText: `+${w.value || 5} LƯỢT`
      };
    }
    if (itType === 'game_coins' || itType === 'coins' || itType === 'xu' || itName.includes('xu')) {
      return {
        theme: 'coins',
        fillGrad: 'url(#grad-slice-coins)',
        stroke: '#facc15',
        strokeGlow: 'rgba(234, 179, 8, 0.85)',
        glowColor: '#eab308',
        tag: 'XU GAME',
        tagBg: 'rgba(234, 179, 8, 0.3)',
        tagBorder: '#eab308',
        tagText: '#fef08a',
        displayImg: displayImg || '/game-assets/gold_coin.png',
        shortTitle: 'XU NÂNG CẤP',
        valText: `+${Number(w.value) >= 1000 ? (Number(w.value) / 1000) + 'K' : w.value} XU`
      };
    }
    if (itType === 'none' || itName.includes('may mắn') || itName.includes('trượt')) {
      return {
        theme: 'miss',
        fillGrad: 'url(#grad-slice-miss)',
        stroke: '#64748b',
        strokeGlow: 'rgba(100, 116, 139, 0.5)',
        glowColor: '#64748b',
        tag: 'CHÚC MAY MẮN',
        tagBg: 'rgba(100, 116, 139, 0.25)',
        tagBorder: '#475569',
        tagText: '#94a3b8',
        displayImg: null,
        shortTitle: 'CHÚC MAY MẮN',
        valText: 'LẦN SAU'
      };
    }
    if (itType === 'money') {
      return {
        theme: 'money',
        fillGrad: 'url(#grad-slice-money)',
        stroke: '#34d399',
        strokeGlow: 'rgba(16, 185, 129, 0.85)',
        glowColor: '#10b981',
        tag: 'TIỀN VÍ',
        tagBg: 'rgba(16, 185, 129, 0.3)',
        tagBorder: '#10b981',
        tagText: '#a7f3d0',
        displayImg,
        shortTitle: 'CỘNG TIỀN VÍ',
        valText: `+${Number(w.value) >= 1000 ? (Number(w.value) / 1000) + 'K' : w.value} VNĐ`
      };
    }
    if (itType === 'spin') {
      return {
        theme: 'spin',
        fillGrad: 'url(#grad-slice-spin)',
        stroke: '#f472b6',
        strokeGlow: 'rgba(236, 72, 153, 0.85)',
        glowColor: '#ec4899',
        tag: 'THẺ MAY MẮN',
        tagBg: 'rgba(236, 72, 153, 0.3)',
        tagBorder: '#ec4899',
        tagText: '#fbcfe8',
        displayImg,
        shortTitle: 'THẺ MAY MẮN',
        valText: `+${w.value || 1} LƯỢT`
      };
    }

    // Default fallback
    return {
      theme: 'default',
      fillGrad: w.color || '#1e293b',
      stroke: '#94a3b8',
      strokeGlow: 'rgba(148, 163, 184, 0.5)',
      glowColor: '#64748b',
      tag: 'PHẦN THƯỞNG',
      tagBg: 'rgba(255, 255, 255, 0.1)',
      tagBorder: '#94a3b8',
      tagText: '#e2e8f0',
      displayImg,
      shortTitle: w.name || 'QUÀ TẶNG',
      valText: `${w.rate || ''}`
    };
  };

  // THUẬT TOÁN TÍNH TỌA ĐỘ NAN QUẠT SVG CHO MẶT BÁNH XE
  const N = activeDb.length || 1;
  const sliceAngle = 360 / N;
  const cx = 260;
  const cy = 260;
  const rOuter = 216;

  // LỌC RA NHỮNG NGƯỜI QUAY TRÚNG VẬT PHẨM IN-GAME MỚI NHẤT ĐỂ CHẠY CHỮ
  // (Bỏ qua hoàn toàn các quà tiền mặt VNĐ cũ như Sunnalucy 20k VNĐ và lượt trượt; nếu chưa ai trúng vật phẩm game thì để trống)
  const isGameRewardTx = (t) => {
    if (!t) return false;
    const tType = t.type || '';
    if (tType !== 'spin_win' && !t.id?.startsWith('WO_WHEEL')) return false;

    const act = (t.action || t.package_name || '').trim();
    const actLower = act.toLowerCase();

    // Loại bỏ hoàn toàn kết quả trượt
    if (actLower.includes('chúc may mắn') || actLower.includes('không trúng') || actLower.includes('that bai')) {
      return false;
    }

    // Trước 5h00 sáng 17/10 (giai đoạn test/bí mật): Tuyệt đối không cho phép lộ sự kiện Phù Thủy lên Marquee
    // Từ 5h00 sáng 17/10 trở đi: Tự động cho phép người chơi trúng Nón / Quà hiển thị trên thanh vinh danh bình thường!
    const WIZARD_OPEN_MS = new Date('2026-10-17T05:00:00+07:00').getTime();
    const isBeforeEventOpen = Date.now() < WIZARD_OPEN_MS;
    if (isBeforeEventOpen) {
      if (tType === 'wizard_card_win' || String(t.id || '').toLowerCase().includes('wiz') || actLower.includes('phù thủy') || actLower.includes('nón')) {
        return false;
      }
    }

    // Loại bỏ hoàn toàn tiền mặt / VNĐ cũ (như Sunnalucy vừa nhận 20k VNĐ, 10k VNĐ...)
    if (actLower.includes('vnđ') || actLower.includes('vnd') || actLower.includes('tiền') || actLower.includes('quỹ')) {
      return false;
    }

    // Loại bỏ lượt quay web thông thường (+1 Lượt, +2 Lượt) trừ khi là lượt đánh boss
    if ((actLower.includes('cộng 1 lượt') || actLower.includes('cộng 2 lượt') || actLower.includes('lượt quay')) &&
        !actLower.includes('đánh') && !actLower.includes('boss')) {
      return false;
    }

    // Nhận diện các phần thưởng vật phẩm Game:
    // - Giày Thần Tốc / Giày Huyền Thoại
    // - Đá Tinh Hoa
    // - Viên Tinh Thể / Tinh Thể Cường Hóa
    // - Lượt Đánh Boss
    // - Hòm Boss / Rương Boss
    // - Hòm Hoàng Kim / Rương Hoàng Kim
    // - Xu Nâng Cấp
    // - Hoặc bất kỳ item nào bắt đầu bằng game_
    const isGameItem =
      actLower.includes('giày') ||
      actLower.includes('thần tốc') ||
      actLower.includes('huyền thoại') ||
      actLower.includes('tinh hoa') ||
      actLower.includes('tinh thể') ||
      actLower.includes('boss') ||
      actLower.includes('hoàng kim') ||
      actLower.includes('lượt đánh') ||
      actLower.includes('xu nâng cấp') ||
      actLower.includes('hòm') ||
      actLower.includes('rương') ||
      (t.item_type && String(t.item_type).startsWith('game_'));

    return isGameItem;
  };

  const recentWinners = [...transactionsDb]
    .filter(isGameRewardTx)
    .sort((a, b) => getRecordTime(b) - getRecordTime(a))
    .slice(0, 5);

  // 24 ĐÈN LED CHẠY VIỀN KHUNG HOÀNG GIA
  const numLeds = 24;
  const ledsSvg = Array.from({ length: numLeds }).map((_, idx) => {
    const ang = idx * (360 / numLeds);
    const rad = (ang * Math.PI) / 180;
    const lx = cx + 242 * Math.sin(rad);
    const ly = cy - 242 * Math.cos(rad);
    const isAlt = idx % 2 === 0;

    return (
      <circle
        key={idx}
        cx={lx.toFixed(2)}
        cy={ly.toFixed(2)}
        r="4.5"
        className={isSpinning ? (isAlt ? 'wheel-led-a' : 'wheel-led-b') : ''}
        fill={isAlt ? '#fef08a' : '#f43f5e'}
        stroke="#451a03"
        strokeWidth="1.5"
        style={{
          filter: isAlt
            ? 'drop-shadow(0 0 6px rgba(254, 240, 138, 0.9))'
            : 'drop-shadow(0 0 6px rgba(244, 63, 94, 0.9))'
        }}
      />
    );
  });

  const userSpinHistory = transactionsDb.filter(t => t.type === 'spin_win' && t.user === currentUser?.name);

  return (
    <div className="min-h-screen bg-[#0B0D11] text-[#F8FAFC] font-sans pb-24 md:pb-12 overflow-x-clip">
      {renderNavbar()}

      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 mt-4 md:mt-8">

        {/* HEADER VÒNG QUAY MAY MẮN */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6 border-b border-white/[0.09] pb-4">
          <div className="space-y-1">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.01em] text-[#F8FAFC] flex items-center gap-2.5">
              <Gift className="text-[#F5A623] w-6 h-6 sm:w-7 sm:h-7 shrink-0" aria-hidden="true" />
              <span>Vòng Quay May Mắn</span>
            </h1>
            <p className="text-xs sm:text-sm text-[#CBD5E1] max-w-xl">
              Tích lũy lượt quay nhận quà in-game trực tiếp. Bảo hiểm{' '}
              <span className="tabular-nums text-[#F5A623] font-semibold">121</span> lần nhận Giày Huyền Thoại Thần Tốc.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#131720] border border-[#F5A623]/35 text-xs tabular-nums text-[#F5A623] font-semibold self-start sm:self-auto shrink-0">
            <Crown size={13} aria-hidden="true" />
            <span>Bảo hiểm 121 lượt</span>
          </span>
        </header>

        {/* BẢNG ĐIỀU KHIỂN: CHẾ ĐỘ + TÀI KHOẢN + BẢO HIỂM + ĐẾM NGƯỢC */}
        <section className="w-full bg-[#131720] border border-white/[0.09] rounded-2xl overflow-hidden mb-6 text-left divide-y divide-white/[0.09]">

          {/* TẦNG 1: CHẾ ĐỘ QUAY, ID GAME & VÍ LƯỢT */}
          <div className="px-4 py-3.5 bg-[#0B0D11]/60 flex flex-wrap items-center justify-between gap-3">

            {/* Bên trái: Tab Chế độ & ID Game */}
            <div className="flex items-center gap-3 flex-wrap">
              {wheelItemsMoneyDb.length > 0 ? (
                <div className="bg-[#0B0D11] border border-white/[0.09] flex p-1 rounded-full shrink-0 gap-1">
                  {wheelItemsSpinDb.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setPlayMode('spin')}
                      className={`min-h-[36px] px-3.5 py-1.5 text-xs font-semibold rounded-full transition-[background-color,border-color,color] duration-150 flex items-center gap-1.5 cursor-pointer ${
                        playMode === 'spin'
                          ? 'bg-[#0A58CA] text-white border border-[#0A58CA]'
                          : 'text-[#CBD5E1] hover:text-[#F8FAFC] hover:bg-white/[0.06] border border-transparent'
                      }`}
                    >
                      <Ticket size={13} aria-hidden="true" />
                      <span>Vòng Quay Lượt</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPlayMode('money')}
                    className={`min-h-[36px] px-3.5 py-1.5 text-xs font-semibold rounded-full transition-[background-color,border-color,color] duration-150 flex items-center gap-1.5 cursor-pointer ${
                      playMode === 'money'
                        ? 'bg-[#0A58CA] text-white border border-[#0A58CA]'
                        : 'text-[#CBD5E1] hover:text-[#F8FAFC] hover:bg-white/[0.06] border border-transparent'
                    }`}
                  >
                    <Wallet size={13} aria-hidden="true" />
                    <span>Vòng Quay Tiền</span>
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 bg-[#1B202C] text-[#F8FAFC] border border-white/[0.09] px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0">
                  <Ticket size={13} className="text-[#F5A623]" aria-hidden="true" />
                  <span>Vòng Quay Lượt</span>
                </div>
              )}

              {/* ID Game liên kết & Tài nguyên */}
              {playMode === 'spin' && (
                currentUser?.linked_game_id ? (
                  <div className="bg-[#0B0D11] border border-white/[0.09] flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs">
                    <span className="text-[#10B981] font-medium flex items-center gap-1.5">
                      <span>ID:</span>
                      <span className="text-[#F8FAFC] font-semibold">@{currentUser.linked_game_id}</span>
                    </span>
                    <span className="text-[#94A3B8]">|</span>
                    <span className="tabular-nums text-[#F5A623] font-semibold">
                      {new Intl.NumberFormat('vi-VN').format(bossPlayerSummary?.bonus_coins || 0)}{' '}
                      <span className="font-sans text-[11px] text-[#CBD5E1] font-normal">Xu</span>
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (!currentUser) return requireAuth('login');
                      setShowLinkOtpModal(true);
                    }}
                    className="btn-cinema-secondary rounded-full !min-h-[36px] !py-1.5 !px-3 text-xs cursor-pointer"
                  >
                    Liên kết ID Game
                  </button>
                )
              )}
            </div>

            {/* Bên phải: Cụm Số Vé Hiện Có & Nút Nạp Lượt */}
            <div className="flex items-center gap-3 shrink-0">
              <div className="bg-[#0B0D11] border border-[#F5A623]/30 rounded-lg px-3 py-1.5 flex items-center gap-1.5">
                <Ticket size={14} className="text-[#F5A623]" aria-hidden="true" />
                <span className="text-xs text-[#CBD5E1] font-medium">Lượt:</span>
                <span className="text-[#F5A623] tabular-nums font-bold text-sm">
                  {currentUser ? (currentUser.spins || 0) : 0}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!currentUser) return requireAuth('login');
                  setCurrentView('naptien');
                }}
                className="btn-royal-primary rounded-full !min-h-[36px] !py-1.5 !px-3.5 text-xs shrink-0 cursor-pointer"
              >
                <Wallet size={13} aria-hidden="true" />
                <span>Nạp Lượt</span>
                <span className="tabular-nums bg-white/15 text-white text-[10px] px-1.5 py-0.5 rounded font-bold">
                  20k
                </span>
              </button>
            </div>
          </div>

          {/* TẦNG 2: THẺ TIẾN TRÌNH BẢO HIỂM GIÀY THẦN TỐC */}
          {playMode === 'spin' && (() => {
            const pityLimit = Number(wheelConfig?.pityTarget) || 120;
            return (
              <div className="px-4 py-3.5 space-y-2.5 bg-[#131720]">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-[#0B0D11] border border-[#F5A623]/35 flex items-center justify-center shrink-0 p-1 img-outline-dark">
                      <img
                        src={LEGENDARY_SHOES_IMG}
                        alt="Giày Thần Tốc"
                        className="w-full h-full object-contain"
                        onError={(e) => { e.target.style.display = 'none'; }}
                      />
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-display font-semibold text-[#F8FAFC] text-sm">
                        Bảo Hiểm Giày Thần Tốc
                      </span>
                      <span className="tabular-nums text-[11px] text-[#F5A623] font-semibold bg-[#F5A623]/15 border border-[#F5A623]/35 px-2 py-0.5 rounded-md">
                        +300 Tốc độ
                      </span>
                      <span className="text-[11px] text-[#CBD5E1] font-medium bg-[#1B202C] border border-white/[0.09] px-2 py-0.5 rounded-md">
                        Huyền Thoại
                      </span>
                    </div>
                  </div>

                  <div className="text-xs shrink-0 flex items-center gap-1.5">
                    <span className="text-[#CBD5E1]">Tiến độ:</span>
                    <strong className="tabular-nums font-semibold text-[#F5A623] text-sm">
                      {shoesPity} <span className="text-[#94A3B8] font-normal">/ {pityLimit}</span>
                    </strong>
                  </div>
                </div>

                <div className="w-full h-3 bg-[#0B0D11] rounded-full overflow-hidden border border-white/[0.09] p-0.5">
                  <div
                    className={`h-full rounded-full transition-[width] duration-500 ${
                      shoesPity >= pityLimit ? 'bg-[#C81B3A]' : 'bg-[#F5A623]'
                    }`}
                    style={{
                      width: `${Math.min(100, Math.max(2, Math.round((shoesPity / pityLimit) * 100)))}%`
                    }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
                  <span className="tabular-nums">0 – {pityLimit} lượt</span>
                  <div>
                    {shoesPity >= pityLimit ? (
                      <span className="text-[#F5A623] font-semibold flex items-center gap-1 tabular-nums">
                        <Flame size={13} aria-hidden="true" />
                        <span>LẦN {pityLimit + 1}: 100% TRÚNG GIÀY!</span>
                      </span>
                    ) : (
                      <span className="text-[#CBD5E1]">
                        Còn{' '}
                        <strong className="tabular-nums font-semibold text-[#F5A623]">
                          {Math.max(0, pityLimit - shoesPity)}
                        </strong>{' '}
                        lượt{' '}
                        <span className="text-[#10B981] font-medium tabular-nums hidden sm:inline">
                          (Lần {pityLimit + 1} chắc chắn trúng)
                        </span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* TẦNG 3: ĐẾM NGƯỢC HẠN CHÓT SỰ KIỆN */}
          <div className="px-4 py-2.5 bg-[#0B0D11]/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 text-xs">
              <Clock size={14} className="text-[#F5A623] shrink-0" aria-hidden="true" />
              <span className="font-semibold text-[#F8FAFC]">Sự kiện Giày Thần Tốc</span>
              <span className="bg-[#C81B3A]/20 text-[#FDA4AF] text-[11px] tabular-nums font-semibold px-2 py-0.5 rounded-md border border-[#C81B3A]/40">
                {wheelConfig?.endTime ? (
                  `Hạn chót: ${new Date(wheelConfig.endTime).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} ${new Date(wheelConfig.endTime).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })}`
                ) : 'Hạn chót: 23h59 31/10'}
              </span>
            </div>

            <div className="flex items-center gap-1.5 tabular-nums text-xs shrink-0">
              <span className="text-[#94A3B8] font-sans mr-1 hidden md:inline">Kết thúc sau:</span>
              <span className="bg-[#131720] border border-white/[0.09] rounded-md px-2 py-1 text-[#F8FAFC] font-semibold">
                {wheelCountdown.days}<span className="text-[#94A3B8] ml-0.5 font-sans">n</span>
              </span>
              <span className="text-[#94A3B8]">:</span>
              <span className="bg-[#131720] border border-white/[0.09] rounded-md px-2 py-1 text-[#F8FAFC] font-semibold">
                {wheelCountdown.hours}<span className="text-[#94A3B8] ml-0.5 font-sans">g</span>
              </span>
              <span className="text-[#94A3B8]">:</span>
              <span className="bg-[#131720] border border-white/[0.09] rounded-md px-2 py-1 text-[#F8FAFC] font-semibold">
                {wheelCountdown.minutes}<span className="text-[#94A3B8] ml-0.5 font-sans">p</span>
              </span>
              <span className="text-[#94A3B8]">:</span>
              <span className="bg-[#131720] border border-[#C81B3A]/45 rounded-md px-2 py-1 text-[#FDA4AF] font-semibold">
                {wheelCountdown.seconds}<span className="text-[#FDA4AF] ml-0.5 font-sans">s</span>
              </span>
            </div>
          </div>
        </section>

        {/* BỐ CỤC 2 CỘT: TRÁI LÀ VÒNG QUAY & BÀN ĐIỀU KHIỂN - PHẢI LÀ GIẢI THƯỞNG / LỊCH SỬ */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start mb-10">

          {/* CỘT TRÁI (8/12 phần): CHỨA VÒNG QUAY & BÀN ĐIỀU KHIỂN */}
          <div className="lg:col-span-8 flex flex-col items-center">

            {/* THANH VINH DANH NGƯỜI TRÚNG VẬT PHẨM GAME MỚI NHẤT */}
            {recentWinners.length > 0 && (
              <div className="w-full overflow-hidden bg-[#131720] border border-white/[0.09] rounded-xl py-2.5 px-3 mb-4 relative flex items-center group">
                <div className="flex whitespace-nowrap animate-marquee w-max group-hover:pause">
                  {recentWinners.concat(recentWinners).map((tx, idx) => {
                    let cleanPrizeName = (tx.action || tx.package_name || '')
                      .replace(/^Quay Vòng Quay x10 \(10 Lượt\)\s*-\s*/gi, '')
                      .replace(/^Trúng phần thưởng \(Quay x10\):\s*/gi, '')
                      .replace(/^Trúng phần thưởng:\s*/gi, '')
                      .replace(/^Trúng thưởng:\s*/gi, '')
                      .replace(/^Cộng\s+/gi, '')
                      .trim();

                    const lowerPrize = cleanPrizeName.toLowerCase();
                    const isShoesWin = lowerPrize.includes('giày') || lowerPrize.includes('thần tốc');

                    return (
                      <span key={idx} className="text-[#F8FAFC] text-xs mx-6 inline-flex items-center gap-2">
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isShoesWin ? 'bg-[#F5A623]' : 'bg-[#10B981]'}`} />
                        <span className="tabular-nums text-[#94A3B8]">[{tx.date}]</span>
                        <span className="font-semibold text-[#F5A623]">{tx.user || tx.nickname || 'Người chơi'}</span>
                        <span className="text-[#CBD5E1]">vừa nhận</span>
                        <span className="font-semibold text-[#F8FAFC]">{cleanPrizeName}</span>
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            {/* KHUNG SÂN KHẤU VÒNG QUAY (GIỮ NGUYÊN 100% SVG, ROTATION, LED, NEEDLE) */}
            <div className="bg-[#131720] border border-white/[0.09] rounded-2xl p-4 sm:p-6 w-full flex flex-col items-center relative overflow-hidden">
              <div className="relative shrink-0 w-[290px] h-[290px] sm:w-[390px] sm:h-[390px] md:w-[450px] md:h-[450px] lg:w-[470px] lg:h-[470px] mx-auto flex items-center justify-center p-2 mb-5">
                {/* VÒNG QUAY CHÍNH DẠNG SVG HOÀNG KIM */}
                <svg
                  viewBox="0 0 520 520"
                  className="w-full h-full select-none overflow-visible filter drop-shadow-[0_20px_40px_rgba(0,0,0,0.9)]"
                >
                <defs>
                  {/* Radial gradient khung viền mạ vàng Hoàng Kim 3D */}
                  <radialGradient id="rim-gold-gradient" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#fef08a" />
                    <stop offset="35%" stopColor="#f59e0b" />
                    <stop offset="70%" stopColor="#b45309" />
                    <stop offset="100%" stopColor="#78350f" />
                  </radialGradient>

                  {/* Gradient kim chỉ vàng 3D */}
                  <linearGradient id="needle-gold-3d" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#ffffff" />
                    <stop offset="30%" stopColor="#fef08a" />
                    <stop offset="65%" stopColor="#f59e0b" />
                    <stop offset="100%" stopColor="#78350f" />
                  </linearGradient>

                  {/* Lõi ngọc Ruby đỏ */}
                  <radialGradient id="ruby-core" cx="35%" cy="30%" r="70%">
                    <stop offset="0%" stopColor="#f87171" />
                    <stop offset="35%" stopColor="#ef4444" />
                    <stop offset="75%" stopColor="#991b1b" />
                    <stop offset="100%" stopColor="#450a0a" />
                  </radialGradient>

                  <linearGradient id="core-gold" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#ffffff" />
                    <stop offset="40%" stopColor="#fef08a" />
                    <stop offset="80%" stopColor="#eab308" />
                    <stop offset="100%" stopColor="#a16207" />
                  </linearGradient>

                  {/* 1. Giày Huyền Thoại: Vàng Ánh Kim Solar */}
                  <linearGradient id="grad-slice-shoes" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#78350f" />
                    <stop offset="40%" stopColor="#b45309" />
                    <stop offset="80%" stopColor="#f59e0b" />
                    <stop offset="100%" stopColor="#fef08a" />
                  </linearGradient>

                  {/* 2. Rương Hoàng Kim: Tím Huyền Bí Velvet */}
                  <linearGradient id="grad-slice-royal" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#3b0764" />
                    <stop offset="50%" stopColor="#6b21a8" />
                    <stop offset="100%" stopColor="#9333ea" />
                  </linearGradient>

                  {/* 3. Rương Boss: Xanh Lục Bảo Jade */}
                  <linearGradient id="grad-slice-boss" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#064e3b" />
                    <stop offset="50%" stopColor="#047857" />
                    <stop offset="100%" stopColor="#10b981" />
                  </linearGradient>

                  {/* 4. Lượt Đánh: Xanh Lam Điện Cobalt */}
                  <linearGradient id="grad-slice-attack" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#1e3a8a" />
                    <stop offset="50%" stopColor="#1d4ed8" />
                    <stop offset="100%" stopColor="#3b82f6" />
                  </linearGradient>

                  {/* 5. Xu Nâng Cấp: Hoàng Hổ Phách Citrine */}
                  <linearGradient id="grad-slice-coins" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#78350f" />
                    <stop offset="50%" stopColor="#b45309" />
                    <stop offset="100%" stopColor="#eab308" />
                  </linearGradient>

                  {/* 6. Chúc May Mắn / Trượt: Hắc Thạch Obsidian */}
                  <linearGradient id="grad-slice-miss" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#0f172a" />
                    <stop offset="55%" stopColor="#1e293b" />
                    <stop offset="100%" stopColor="#334155" />
                  </linearGradient>

                  {/* 7. Tiền Ví: Ngọc Lục Tiền */}
                  <linearGradient id="grad-slice-money" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#064e3b" />
                    <stop offset="55%" stopColor="#059669" />
                    <stop offset="100%" stopColor="#34d399" />
                  </linearGradient>

                  {/* 8. Thêm Vé Quay: Hồng Thạch Ruby */}
                  <linearGradient id="grad-slice-spin" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#831843" />
                    <stop offset="55%" stopColor="#db2777" />
                    <stop offset="100%" stopColor="#f472b6" />
                  </linearGradient>
                </defs>

                {/* VỎ NGOÀI KHUNG BÁNH XE MẠ VÀNG 3D */}
                <circle cx={cx} cy={cy} r="255" fill="#0A0A0B" stroke="url(#rim-gold-gradient)" strokeWidth="18" />
                <circle cx={cx} cy={cy} r="245" fill="none" stroke="#451a03" strokeWidth="2.5" />
                <circle cx={cx} cy={cy} r="236" fill="none" stroke="#fef08a" strokeWidth="1.5" opacity="0.6" />
                <circle cx={cx} cy={cy} r="226" fill="#0D0D0F" stroke="#78350f" strokeWidth="3" />

                {/* 24 BÓNG ĐÈN LED CHẠY VIỀN CASINO */}
                {ledsSvg}

                {/* BÁNH XE XOAY (ROTOR WHEEL) */}
                <g
                  id="wheel-rotor"
                  style={{
                    transform: `rotate(${rotation}deg)`,
                    transformOrigin: `${cx}px ${cy}px`,
                    transition: isSpinning ? 'transform 4s cubic-bezier(0.15, 0.9, 0.2, 1.0)' : 'none'
                  }}
                >
                  {/* CÁC NAN QUẠT VÀ NỘI DUNG VẬT PHẨM */}
                  {activeDb.map((item, idx) => {
                    const startDeg = idx * sliceAngle;
                    const endDeg = (idx + 1) * sliceAngle;
                    const midDeg = startDeg + sliceAngle / 2;
                    const rad1 = (startDeg * Math.PI) / 180;
                    const rad2 = (endDeg * Math.PI) / 180;

                    const x1 = cx + rOuter * Math.sin(rad1);
                    const y1 = cy - rOuter * Math.cos(rad1);
                    const x2 = cx + rOuter * Math.sin(rad2);
                    const y2 = cy - rOuter * Math.cos(rad2);

                    const pathD = `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${rOuter} ${rOuter} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
                    const vis = getPrizeVisual(item, idx);

                    return (
                      <g key={item.id || idx}>
                        {/* Nan quạt */}
                        <path
                          d={pathD}
                          fill={vis.fillGrad}
                          stroke="#facc15"
                          strokeWidth="1.2"
                          strokeOpacity="0.35"
                        />

                        {/* Đường viền nan vàng hoàng gia */}
                        <line
                          x1={cx}
                          y1={cy}
                          x2={x1.toFixed(2)}
                          y2={y1.toFixed(2)}
                          stroke="url(#rim-gold-gradient)"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          style={{ filter: 'drop-shadow(0 0 2px rgba(250,204,21,0.6))' }}
                        />

                        {/* Nội dung nan quạt: Tên, Ảnh, Giá trị */}
                        <g transform={`rotate(${midDeg} ${cx} ${cy})`}>
                          {/* Tên vật phẩm */}
                          <text
                            x={cx}
                            y={72}
                            textAnchor="middle"
                            fill="#FFFFFF"
                            fontSize={N >= 8 ? "10" : "12"}
                            fontWeight="900"
                            style={{
                              fontFamily: 'system-ui, -apple-system, sans-serif',
                              letterSpacing: '0.3px',
                              filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.95))'
                            }}
                          >
                            {vis.shortTitle}
                          </text>

                          {/* Ảnh hoặc Icon biểu trưng */}
                          {vis.displayImg ? (
                            <image
                              href={vis.displayImg}
                              xlinkHref={vis.displayImg}
                              x={cx - (N >= 8 ? 20 : 24)}
                              y={86}
                              width={N >= 8 ? 40 : 48}
                              height={N >= 8 ? 40 : 48}
                              style={{
                                filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.85))'
                              }}
                            />
                          ) : (
                            <g transform={`translate(${cx}, 110)`}>
                              <circle cx="0" cy="0" r="15" fill="rgba(0,0,0,0.45)" stroke={vis.stroke} strokeWidth="1.2" />
                              <path
                                d={vis.theme === 'miss' ? 'M -5 -5 L 5 5 M 5 -5 L -5 5' : 'M 0 -7 L 2 -2 L 7 0 L 2 2 L 0 7 L -2 2 L -7 0 L -2 -2 Z'}
                                fill={vis.theme === 'miss' ? 'none' : vis.tagText}
                                stroke={vis.theme === 'miss' ? vis.tagText : 'none'}
                                strokeWidth="2"
                                strokeLinecap="round"
                              />
                            </g>
                          )}

                          {/* Badge giá trị/phần thưởng */}
                          <g transform={`translate(${cx}, ${N >= 8 ? 146 : 152})`}>
                            <rect
                              x="-36"
                              y="-9"
                              width="72"
                              height="18"
                              rx="9"
                              fill="rgba(11, 17, 32, 0.85)"
                              stroke={vis.stroke}
                              strokeWidth="1.2"
                              style={{ filter: `drop-shadow(0 0 4px ${vis.strokeGlow})` }}
                            />
                            <text
                              x="0"
                              y="3.5"
                              textAnchor="middle"
                              fill={vis.tagText}
                              fontSize={N >= 8 ? "8.5" : "9.5"}
                              fontWeight="900"
                              style={{ letterSpacing: '0.2px' }}
                            >
                              {vis.valText}
                            </text>
                          </g>
                        </g>
                      </g>
                    );
                  })}
                </g>

                {/* TÂM VÒNG QUAY HOÀNG GIA 3D (CỐ ĐỊNH, KHÔNG QUAY) */}
                <g style={{ filter: 'drop-shadow(0 6px 14px rgba(0,0,0,0.95))' }}>
                  <circle cx={cx} cy={cy} r="48" fill="url(#rim-gold-gradient)" stroke="#78350f" strokeWidth="2.5" />
                  <circle cx={cx} cy={cy} r="41" fill="#0b1120" stroke="#facc15" strokeWidth="1.5" />
                  <circle cx={cx} cy={cy} r="34" fill="url(#ruby-core)" stroke="#fde047" strokeWidth="1.8" />
                  {/* Vương miện hoàng kim ở trung tâm */}
                  <g transform={`translate(${cx - 14}, ${cy - 12})`}>
                    <path
                      d="M4 16L6 6L11 11L14 4L17 11L22 6L24 16H4Z"
                      fill="url(#core-gold)"
                      stroke="#451a03"
                      strokeWidth="1"
                      style={{ filter: 'drop-shadow(0 0 4px rgba(254,240,138,0.9))' }}
                    />
                  </g>
                  <circle cx={cx - 8} cy={cy - 10} r="3.5" fill="#ffffff" opacity="0.6" />
                </g>

                {/* KIM CHỈ VÀNG HOÀNG GIA (POINTER 3D TẠI 12H) */}
                <g
                  className={isSpinning ? 'animate-needle-tick' : ''}
                  style={{
                    transformOrigin: `${cx}px 24px`,
                    filter: 'drop-shadow(0 8px 14px rgba(0,0,0,0.95))'
                  }}
                >
                  {/* Thân kim tam giác nhọn 3D */}
                  <polygon
                    points={`${cx},60 ${cx - 18},16 ${cx},22 ${cx + 18},16`}
                    fill="url(#needle-gold-3d)"
                    stroke="#78350f"
                    strokeWidth="2"
                  />
                  {/* Sống lưng kim sáng chói */}
                  <line x1={cx} y1="22" x2={cx} y2="58" stroke="#fef08a" strokeWidth="2" strokeLinecap="round" />
                  {/* Chốt ngọc Ruby đỏ */}
                  <circle cx={cx} cy="18" r="9" fill="url(#ruby-core)" stroke="#fde047" strokeWidth="2" />
                  <circle cx={cx - 2} cy="15" r="2.5" fill="#ffffff" opacity="0.8" />
                </g>
              </svg>
              </div>

              {/* BÀN PHÍM ĐIỀU KHIỂN QUAY X1 & QUAY X10 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-lg mx-auto">
                {/* NÚT QUAY X1 */}
                <button
                  type="button"
                  onClick={handleSpin}
                  disabled={isSpinning}
                  className="btn-amber-gold rounded-full !min-h-[54px] !py-2.5 !px-4 flex-col !gap-1 leading-tight cursor-pointer"
                >
                  <span className="flex items-center gap-2 text-sm font-display font-bold">
                    <Sparkles size={16} aria-hidden="true" />
                    <span>{isSpinning && spinActionType === 'x1' ? 'Đang quay…' : 'Quay x1 (1 Lần)'}</span>
                  </span>
                  <span className="text-xs text-[#0D1117]/85 tabular-nums font-semibold">
                    {playMode === 'money' ? new Intl.NumberFormat('vi-VN').format(wheelConfig.moneyCost) + 'đ' : (wheelConfig.spinCost || 1) + ' Lượt'}
                  </span>
                </button>

                {/* NÚT QUAY X10 */}
                <button
                  type="button"
                  onClick={handleSpinX10}
                  disabled={isSpinning}
                  className="btn-royal-primary rounded-full !min-h-[54px] !py-2.5 !px-4 flex-col !gap-1 leading-tight cursor-pointer"
                >
                  <span className="flex items-center gap-2 text-sm font-display font-bold">
                    <Flame size={16} className="text-[#F5A623]" aria-hidden="true" />
                    <span>{isSpinning && spinActionType === 'x10' ? 'Đang sổ 10 món…' : 'Quay x10 (Sổ 10 Món)'}</span>
                  </span>
                  <span className="text-xs text-white/90 tabular-nums font-semibold">
                    {playMode === 'money'
                      ? new Intl.NumberFormat('vi-VN').format((wheelConfig.moneyCost || 20000) * 10) + 'đ'
                      : (((wheelConfig.spinCost || 1) * 10) + ' Lượt')}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* CỘT PHẢI (4/12 phần): UNDERLINE TABS GIẢI THƯỞNG / LỊCH SỬ */}
          <div className="lg:col-span-4 flex flex-col bg-[#131720] border border-white/[0.09] rounded-2xl overflow-hidden h-[500px] lg:h-[630px] w-full">
            <div className="border-b border-white/[0.09] bg-[#0B0D11]/60 px-4 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-5" role="tablist" aria-label="Thông tin vòng quay">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeInfoTab === 'prizes'}
                  onClick={() => setActiveInfoTab('prizes')}
                  className={`py-3 text-xs sm:text-sm border-b-2 transition-colors duration-150 flex items-center gap-1.5 cursor-pointer ${
                    activeInfoTab === 'prizes'
                      ? 'border-[#0A58CA] text-[#F8FAFC] font-semibold'
                      : 'border-transparent text-[#CBD5E1] hover:text-[#F8FAFC] font-medium'
                  }`}
                >
                  <Gift size={14} className="text-[#F5A623]" aria-hidden="true" />
                  <span>Giải Thưởng</span>
                  <span className="tabular-nums text-[11px] text-[#94A3B8]">({activeDb.length})</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeInfoTab === 'history'}
                  onClick={() => setActiveInfoTab('history')}
                  className={`py-3 text-xs sm:text-sm border-b-2 transition-colors duration-150 flex items-center gap-1.5 cursor-pointer ${
                    activeInfoTab === 'history'
                      ? 'border-[#0A58CA] text-[#F8FAFC] font-semibold'
                      : 'border-transparent text-[#CBD5E1] hover:text-[#F8FAFC] font-medium'
                  }`}
                >
                  <History size={14} className={activeInfoTab === 'history' ? 'text-[#38BDF8]' : ''} aria-hidden="true" />
                  <span>Lịch Sử</span>
                  <span className="tabular-nums text-[11px] text-[#94A3B8]">({userSpinHistory.length})</span>
                </button>
              </div>
            </div>

            {activeInfoTab === 'prizes' ? (
              <div className="flex-1 overflow-y-auto custom-scrollbar divide-y divide-white/[0.09]">
                {activeDb.map((w, idx) => {
                  const isShoes = isLegendaryShoes(w);
                  const isGame = isGameItem(w) || isShoes;
                  const vis = getPrizeVisual(w, idx);

                  return (
                    <div
                      key={w.id || idx}
                      className={`px-4 py-3 flex items-center justify-between gap-3 transition-colors duration-150 hover:bg-[#1B202C] ${
                        isShoes ? 'bg-[#F5A623]/[0.06]' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-lg flex items-center justify-center bg-[#0B0D11] border shrink-0 p-1 ${
                            isShoes ? 'border-[#F5A623]/70' : 'border-white/[0.09]'
                          }`}
                        >
                          {vis.displayImg ? (
                            <img
                              src={vis.displayImg}
                              className="w-full h-full object-contain"
                              alt={w.name}
                              onError={(e) => {
                                if (isShoes || w.type === 'game_shoes_legendary') {
                                  e.target.src = LEGENDARY_SHOES_IMG;
                                } else {
                                  e.target.style.display = 'none';
                                }
                              }}
                            />
                          ) : (
                            <Gift size={16} className="text-[#94A3B8]" aria-hidden="true" />
                          )}
                        </div>

                        <div className="min-w-0 text-left">
                          <p className={`text-xs sm:text-sm font-semibold truncate ${isShoes ? 'text-[#F5A623]' : 'text-[#F8FAFC]'}`}>
                            {w.name}
                          </p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            {isShoes ? (
                              <span className="text-[10px] font-semibold text-[#F5A623]">
                                Bảo hiểm 121
                              </span>
                            ) : isGame ? (
                              <span className="text-[10px] font-medium text-[#38BDF8]">
                                Vật phẩm game
                              </span>
                            ) : (
                              <span className="text-[10px] font-medium text-[#94A3B8]">
                                Quà tặng
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0 tabular-nums text-[11px]">
                        <div className="text-[#F8FAFC] font-semibold">{w.rate}</div>
                        <div className="text-[#94A3B8]">Còn {w.quantity ?? 999}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div
                className="flex-1 overflow-y-auto custom-scrollbar divide-y divide-white/[0.09]"
                onScroll={(e) => {
                  const { scrollTop, scrollHeight, clientHeight } = e.target;
                  if (scrollTop + clientHeight >= scrollHeight - 10) setVisibleSpinsClient(prev => prev + 5);
                }}
              >
                {userSpinHistory.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center text-[#CBD5E1] text-sm p-6">
                    <Gift size={32} className="text-[#94A3B8] mb-2" aria-hidden="true" />
                    <span className="font-semibold text-[#F8FAFC]">Bạn chưa có lượt quay nào.</span>
                    <span className="text-xs text-[#94A3B8] mt-1">Nhấn Quay x1 hoặc Quay x10 để nhận vật phẩm.</span>
                  </div>
                ) : (
                  userSpinHistory.slice(0, visibleSpinsClient).map((tx, idx) => {
                    let displayAction = tx.action;
                    displayAction = displayAction.replace(/Quay vong quay - Khong trung/gi, 'Chúc may mắn lần sau');
                    displayAction = displayAction.replace(/Quay vòng quay - Không trúng/gi, 'Chúc may mắn lần sau');
                    displayAction = displayAction.replace(/Trung phan thuong:/gi, 'Trúng phần thưởng:');
                    displayAction = displayAction.replace(/Trung thuong:/gi, 'Trúng thưởng:');
                    displayAction = displayAction.replace(/Cong /gi, 'Cộng ');
                    displayAction = displayAction.replace(/Luot/gi, 'Lượt');

                    const isWin = displayAction.includes('Trúng');
                    const isShoes = displayAction.toLowerCase().includes('giày');
                    const isRoyal = displayAction.toLowerCase().includes('hoàng kim');
                    const isBoss = displayAction.toLowerCase().includes('hòm boss');
                    const isAttacks = displayAction.toLowerCase().includes('lượt đánh') || displayAction.toLowerCase().includes('lượt boss') || displayAction.toLowerCase().includes('đánh boss');
                    const isCoins = displayAction.toLowerCase().includes('xu') && !displayAction.toLowerCase().includes('chợ xu');
                    const isStone = displayAction.toLowerCase().includes('tinh hoa');
                    const isCrystal = displayAction.toLowerCase().includes('tinh thể');
                    const isSpins = tx.isSpinCost || displayAction.toLowerCase().includes('lượt quay') || displayAction.toLowerCase().includes('vé quay');
                    const isX10 = displayAction.includes('Quay x10');

                    let resultLabel = 'Trượt';
                    let resultColor = 'text-[#94A3B8]';

                    if (isShoes) {
                      resultLabel = 'GIÀY HT';
                      resultColor = 'text-[#F5A623] font-bold';
                    } else if (isRoyal) {
                      resultLabel = 'HÒM HK';
                      resultColor = 'text-[#F5A623] font-semibold';
                    } else if (isBoss) {
                      resultLabel = 'HÒM BOSS';
                      resultColor = 'text-[#10B981] font-semibold';
                    } else if (isAttacks) {
                      const amountStr = tx.amount ? new Intl.NumberFormat('vi-VN').format(Math.abs(tx.amount)) : '';
                      resultLabel = `${amountStr ? `+${amountStr} ` : ''}LƯỢT`;
                      resultColor = 'text-[#38BDF8] font-semibold';
                    } else if (isCoins) {
                      const amountStr = tx.amount ? new Intl.NumberFormat('vi-VN').format(Math.abs(tx.amount)) : '';
                      resultLabel = `${amountStr ? `+${amountStr} ` : ''}XU`;
                      resultColor = 'text-[#F5A623] font-semibold';
                    } else if (isStone) {
                      resultLabel = `+${Math.abs(tx.amount || 1)} ĐÁ`;
                      resultColor = 'text-[#38BDF8] font-semibold';
                    } else if (isCrystal) {
                      resultLabel = `+${Math.abs(tx.amount || 1)} TINH THỂ`;
                      resultColor = 'text-[#FDA4AF] font-semibold';
                    } else if (isSpins) {
                      resultLabel = `+${Math.abs(tx.amount || 1)} Vé`;
                      resultColor = 'text-[#F5A623] font-semibold';
                    } else if (isX10) {
                      resultLabel = 'x10 Quà';
                      resultColor = 'text-[#F5A623] font-semibold';
                    } else if (tx.amount === 0 || !isWin) {
                      resultLabel = 'Trượt';
                      resultColor = 'text-[#94A3B8]';
                    } else {
                      resultLabel = `+${new Intl.NumberFormat('vi-VN').format(Math.abs(tx.amount))}đ`;
                      resultColor = 'text-[#10B981] font-semibold';
                    }

                    return (
                      <div
                        key={idx}
                        className="px-4 py-3 flex justify-between items-center transition-colors duration-150 hover:bg-[#1B202C] text-left gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <p className={`font-medium text-xs sm:text-sm truncate ${isWin ? (isShoes ? 'text-[#F5A623]' : 'text-[#F8FAFC]') : 'text-[#CBD5E1]'}`}>
                            {displayAction}
                          </p>
                          <p className="text-[11px] text-[#94A3B8] mt-0.5 tabular-nums">{tx.date}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <span className={`tabular-nums text-xs ${resultColor}`}>
                            {resultLabel}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>

        </div>
      </div>

      {giftModalData && isGiftOpened && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0B0D11]/85 p-4 overscroll-contain">
          <div
            role="dialog"
            aria-modal="true"
            className={`w-full max-w-sm bg-[#131720] border rounded-2xl p-6 text-center modal-enter relative z-10 shadow-2xl ${
              giftModalData.isLost ? 'border-white/[0.12]' : 'border-[#F5A623]/60'
            }`}
          >
            <div
              className={`w-20 h-20 mx-auto mb-4 rounded-xl flex items-center justify-center border bg-[#0B0D11] ${
                giftModalData.isLost ? 'border-white/[0.09]' : 'border-[#F5A623]/50'
              }`}
            >
              {(() => {
                const isShoesReward = Boolean(
                  giftModalData.isShoes ||
                  isLegendaryShoes(giftModalData.item) ||
                  giftModalData.item?.type === 'game_shoes_legendary' ||
                  giftModalData.item?.name?.toLowerCase().includes('giày')
                );
                const modalImg = isShoesReward
                  ? (getShoesImage(giftModalData.item?.image) || LEGENDARY_SHOES_IMG)
                  : (giftModalData.item?.image || (
                      (giftModalData.prizeType === 'game_coins' || giftModalData.item?.name?.toLowerCase().includes('xu')) ? '/game-assets/gold_coin.png' :
                      (giftModalData.prizeType === 'game_attacks' || giftModalData.item?.name?.toLowerCase().includes('lượt đánh')) ? '/game-assets/weapon_song_dao.png' :
                      (giftModalData.prizeType === 'game_boss_chests' || giftModalData.item?.name?.toLowerCase().includes('hòm boss')) ? '/game-assets/mystery_box_closed.png' :
                      (giftModalData.prizeType === 'game_royal_chests' || giftModalData.item?.name?.toLowerCase().includes('hoàng kim')) ? '/game-assets/royal_chest.png' :
                      (giftModalData.prizeType === 'game_essence_stone' || giftModalData.item?.name?.toLowerCase().includes('tinh hoa')) ? '/game-assets/da_tinh_hoa.png' :
                      (giftModalData.prizeType === 'game_ring_crystal' || giftModalData.item?.name?.toLowerCase().includes('tinh thể')) ? '/game-assets/ring_crystal.png' : null
                    ));
                if (modalImg && !giftModalData.isLost) {
                  return (
                    <img
                      src={isShoesReward ? (getShoesImage(modalImg) || LEGENDARY_SHOES_IMG) : modalImg}
                      className="w-12 h-12 object-contain"
                      alt={giftModalData.item?.name || 'Vật phẩm'}
                      onError={(e) => {
                        if (isShoesReward) {
                          e.target.src = LEGENDARY_SHOES_IMG;
                        } else {
                          e.target.style.display = 'none';
                        }
                      }}
                    />
                  );
                }
                return (
                  <Gift className={`w-10 h-10 ${giftModalData.isLost ? 'text-[#94A3B8]' : 'text-[#F5A623]'}`} aria-hidden="true" />
                );
              })()}
            </div>

            <h3 className={`font-display text-xl font-bold mb-1 ${giftModalData.isLost ? 'text-[#CBD5E1]' : 'text-[#F8FAFC]'}`}>
              {giftModalData.isLost ? 'Rất Tiếc' : 'Chúc Mừng!'}
            </h3>

            <p className="text-[#CBD5E1] mb-4 text-sm">
              {giftModalData.isLost ? 'Bạn mở hộp và nhận được…' : 'Bạn đã mở hộp quà và trúng'}
            </p>

            <div className="bg-[#0B0D11] border border-white/[0.09] rounded-lg p-4 mb-5">
              <p className={`font-display text-lg font-bold ${giftModalData.isLost ? 'text-[#CBD5E1]' : 'text-[#F8FAFC]'}`}>
                {giftModalData.item.name}
              </p>
              {giftModalData.prizeValue > 0 && giftModalData.prizeType === 'money' && (
                <p className="tabular-nums text-[#10B981] font-bold text-lg mt-2">
                  + {new Intl.NumberFormat('vi-VN').format(giftModalData.prizeValue)}đ (Ví)
                </p>
              )}
              {giftModalData.prizeValue > 0 && giftModalData.prizeType === 'fund' && (
                <p className="tabular-nums text-[#F5A623] font-bold text-lg mt-2">
                  + {new Intl.NumberFormat('vi-VN').format(giftModalData.prizeValue)}đ (Quỹ Thuê)
                </p>
              )}
              {giftModalData.prizeValue > 0 && giftModalData.prizeType === 'spin' && (
                <p className="tabular-nums text-[#38BDF8] font-bold text-lg mt-2">
                  + {giftModalData.prizeValue} Lượt Quay
                </p>
              )}

              {/* HIỂN THỊ PHẦN THƯỞNG IN-GAME */}
              {(giftModalData.isShoes || isLegendaryShoes(giftModalData.item) || giftModalData.item?.name?.toLowerCase().includes('giày')) && (
                <div className="mt-3 p-3 bg-[#F5A623]/10 border border-[#F5A623]/40 rounded-lg text-center">
                  <p className="tabular-nums text-[#F5A623] font-bold text-base inline-flex items-center justify-center gap-1.5">
                    <Crown size={16} aria-hidden="true" />
                    <span>+300 TỐC ĐỘ</span>
                  </p>
                  <p className="text-xs text-[#F8FAFC] mt-1">Giày Huyền Thoại Thần Tốc tăng tốc độ vượt trội trong mọi trận đấu!</p>
                  <p className="text-[11px] text-[#10B981] tabular-nums font-semibold mt-1">Bảo hiểm vòng quay đã làm mới: 0/120</p>
                </div>
              )}
              {!giftModalData.isShoes && (giftModalData.prizeType === 'game_essence_stone' || giftModalData.item?.name?.toLowerCase().includes('tinh hoa')) && (
                <p className="tabular-nums text-[#38BDF8] font-bold text-lg mt-2 inline-flex items-center justify-center gap-1.5">
                  <Gem size={16} aria-hidden="true" />
                  <span>+{giftModalData.prizeValue} Đá Tinh Hoa</span>
                </p>
              )}
              {!giftModalData.isShoes && (giftModalData.prizeType === 'game_ring_crystal' || giftModalData.item?.name?.toLowerCase().includes('tinh thể')) && (
                <p className="tabular-nums text-[#FDA4AF] font-bold text-lg mt-2 inline-flex items-center justify-center gap-1.5">
                  <Sparkles size={16} aria-hidden="true" />
                  <span>+{giftModalData.prizeValue} Viên Tinh Thể</span>
                </p>
              )}
              {!giftModalData.isShoes && giftModalData.prizeType === 'game_attacks' && (
                <p className="tabular-nums text-[#38BDF8] font-bold text-lg mt-2 inline-flex items-center justify-center gap-1.5">
                  <Swords size={16} aria-hidden="true" />
                  <span>+{giftModalData.prizeValue} Lượt Đánh Boss</span>
                </p>
              )}
              {!giftModalData.isShoes && giftModalData.prizeType === 'game_boss_chests' && (
                <p className="tabular-nums text-[#10B981] font-bold text-lg mt-2 inline-flex items-center justify-center gap-1.5">
                  <Gift size={16} aria-hidden="true" />
                  <span>+{giftModalData.prizeValue} Hòm Boss</span>
                </p>
              )}
              {!giftModalData.isShoes && giftModalData.prizeType === 'game_royal_chests' && (
                <p className="tabular-nums text-[#F5A623] font-bold text-lg mt-2 inline-flex items-center justify-center gap-1.5">
                  <Crown size={16} aria-hidden="true" />
                  <span>+{giftModalData.prizeValue} Hòm Hoàng Kim</span>
                </p>
              )}
              {!giftModalData.isShoes && giftModalData.prizeType === 'game_coins' && (
                <p className="tabular-nums text-[#F5A623] font-bold text-lg mt-2 inline-flex items-center justify-center gap-1.5">
                  <Coins size={16} aria-hidden="true" />
                  <span>+{new Intl.NumberFormat('vi-VN').format(giftModalData.prizeValue)} Xu Nâng Cấp</span>
                </p>
              )}

              {/* THÔNG BÁO TÌNH TRẠNG LIÊN KẾT GAME */}
              {giftModalData.isGameReward && (
                <div className="mt-4 pt-3 border-t border-white/[0.09] text-xs">
                  {currentUser?.linked_game_id ? (
                    <p className="text-[#10B981] font-medium flex items-center justify-center gap-1.5 flex-wrap">
                      <span>Đã chuyển tự động vào ID Game:</span>
                      <span className="bg-[#131720] px-2 py-0.5 rounded text-[#F8FAFC] border border-white/[0.1]">
                        @{currentUser.linked_game_id}
                      </span>
                    </p>
                  ) : (
                    <div className="bg-[#F5A623]/10 border border-[#F5A623]/30 p-3 rounded-lg text-[#F5A623]">
                      <p className="font-semibold mb-1">Bạn chưa liên kết ID Game</p>
                      <p className="text-[11px] text-[#CBD5E1] mb-2">Vui lòng liên kết tài khoản để nhận vật phẩm vào túi đồ nhân vật.</p>
                      <button
                        type="button"
                        onClick={() => {
                          setGiftModalData(null);
                          setIsGiftOpened(false);
                          setShowLinkOtpModal(true);
                        }}
                        className="btn-royal-primary rounded-full !min-h-[34px] !py-1 !px-3 text-xs cursor-pointer"
                      >
                        Liên Kết ID Game Ngay
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setGiftModalData(null);
                setIsGiftOpened(false);
              }}
              className={`w-full cursor-pointer ${giftModalData.isLost ? 'btn-cinema-secondary rounded-full' : 'btn-amber-gold rounded-full'}`}
            >
              {giftModalData.isLost ? 'Đóng Lại' : 'Nhận Quà Xong'}
            </button>
          </div>
        </div>
      )}

      {/* MODAL SỔ ĐỦ 10 MÓN TRÚNG THƯỞNG KHI QUAY X10 */}
      {spin10ModalData && isSpin10Opened && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0B0D11]/85 p-3 sm:p-4 overscroll-contain">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-4xl max-h-[92vh] flex flex-col bg-[#131720] border border-white/[0.12] rounded-2xl overflow-hidden modal-enter relative z-10 shadow-2xl"
          >
            {/* Header */}
            <div className="bg-[#0B0D11]/60 p-4 sm:p-5 border-b border-white/[0.09] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-[#1B202C] border border-white/[0.09] flex items-center justify-center text-[#F5A623]">
                  <Flame size={20} aria-hidden="true" />
                </div>
                <div className="text-left">
                  <h3 className="font-display text-base sm:text-lg font-bold text-[#F8FAFC]">
                    Kết Quả Quay x10 Lượt
                  </h3>
                  <p className="text-xs text-[#CBD5E1]">
                    Chi tiết 10 phần quà trúng thưởng của bạn
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSpin10Opened(false)}
                aria-label="Đóng kết quả x10"
                className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.14] text-[#F8FAFC] flex items-center justify-center transition-colors duration-150 cursor-pointer shrink-0"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 custom-scrollbar text-left">
              {spin10ModalData.summary.hasShoes && (
                <div className="p-4 rounded-xl bg-[#F5A623]/10 border border-[#F5A623]/60 flex items-center gap-4">
                  <img
                    src={LEGENDARY_SHOES_IMG}
                    alt="Giày Thần Tốc"
                    className="w-14 h-14 rounded-lg object-contain border border-[#F5A623] bg-[#0B0D11] p-1 shrink-0"
                  />
                  <div>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[#F5A623] text-[#0D1117] inline-block mb-1">
                      Cực Phẩm Nổ Hũ
                    </span>
                    <h4 className="font-display text-base font-bold text-[#F5A623]">
                      Chúc mừng bạn đã trúng Giày Thần Tốc (Huyền Thoại)!
                    </h4>
                    <p className="text-xs text-[#F8FAFC]">
                      Cộng <strong className="text-[#F5A623]">+300 Tốc Độ</strong> tạo Tiên Cơ xuất chiêu đầu tiên trong mọi trận PvP.
                    </p>
                  </div>
                </div>
              )}

              {/* Lưới 10 ô phần thưởng */}
              <div>
                <h4 className="text-xs font-semibold text-[#CBD5E1] mb-2.5 flex items-center gap-1.5">
                  <Sparkles size={14} className="text-[#F5A623]" aria-hidden="true" />
                  <span>Danh sách 10 lượt quay</span>
                </h4>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 sm:gap-3">
                  {spin10ModalData.items.map((it, idx) => {
                    const isShoes = it.isShoes || it.type === 'game_shoes_legendary';
                    const isRoyal = it.type === 'game_royal_chests';
                    const isLost = it.type === 'none';

                    let badgeText = 'Quà Tặng';
                    let badgeColor = 'bg-[#1B202C] text-[#CBD5E1]';
                    let cardBorder = 'border-white/[0.09] bg-[#0B0D11]';

                    if (isShoes) {
                      badgeText = 'HUYỀN THOẠI';
                      badgeColor = 'bg-[#F5A623] text-[#0D1117] font-bold';
                      cardBorder = 'border-[#F5A623] bg-[#1B202C]';
                    } else if (it.type === 'game_essence_stone' || it.name?.toLowerCase().includes('tinh hoa')) {
                      badgeText = 'ĐÁ TINH HOA';
                      badgeColor = 'bg-[#38BDF8]/15 text-[#38BDF8] font-semibold';
                    } else if (it.type === 'game_ring_crystal' || it.name?.toLowerCase().includes('tinh thể')) {
                      badgeText = 'TINH THỂ';
                      badgeColor = 'bg-[#C81B3A]/20 text-[#FDA4AF] font-semibold';
                    } else if (isRoyal) {
                      badgeText = 'HOÀNG KIM';
                      badgeColor = 'bg-[#F5A623]/15 text-[#F5A623] font-semibold';
                    } else if (it.type === 'game_attacks') {
                      badgeText = 'ĐÁNH BOSS';
                      badgeColor = 'bg-[#38BDF8]/15 text-[#38BDF8] font-semibold';
                    } else if (it.type === 'game_boss_chests') {
                      badgeText = 'HÒM BOSS';
                      badgeColor = 'bg-[#10B981]/15 text-[#10B981] font-semibold';
                    } else if (it.type === 'game_coins') {
                      badgeText = 'XU GAME';
                      badgeColor = 'bg-[#F5A623]/15 text-[#F5A623] font-semibold';
                    } else if (isLost) {
                      badgeText = 'TRƯỢT';
                      badgeColor = 'bg-[#131720] text-[#94A3B8]';
                      cardBorder = 'border-white/[0.06] bg-[#0B0D11] opacity-75';
                    }

                    let displayImg = it.image;
                    if (isShoes) {
                      displayImg = getShoesImage(displayImg);
                    } else if (!displayImg) {
                      if (isRoyal) displayImg = '/game-assets/royal_chest.png';
                      else if (it.type === 'game_boss_chests') displayImg = '/game-assets/mystery_box_closed.png';
                      else if (it.type === 'game_essence_stone' || it.name?.toLowerCase().includes('tinh hoa')) displayImg = '/game-assets/da_tinh_hoa.png';
                      else if (it.type === 'game_ring_crystal' || it.name?.toLowerCase().includes('tinh thể')) displayImg = '/game-assets/ring_crystal.png';
                    }

                    return (
                      <div
                        key={`spin10-item-${idx}`}
                        className={`relative rounded-lg p-3 border flex flex-col justify-between text-center ${cardBorder}`}
                      >
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <span className="text-[10px] tabular-nums font-bold px-1.5 py-0.5 rounded bg-[#131720] text-[#CBD5E1] border border-white/[0.09]">
                            #{idx + 1}
                          </span>
                          <span className={`text-[9px] uppercase px-1.5 py-0.5 rounded ${badgeColor}`}>
                            {badgeText}
                          </span>
                        </div>

                        <div className="w-full h-14 flex items-center justify-center my-1.5">
                          {displayImg && !isLost ? (
                            <img
                              src={displayImg}
                              alt={it.name}
                              className="max-h-full max-w-[85%] object-contain"
                              onError={(e) => {
                                if (isShoes) e.target.src = LEGENDARY_SHOES_IMG;
                                else e.target.style.display = 'none';
                              }}
                            />
                          ) : (
                            <Gift className={`w-8 h-8 ${isLost ? 'text-[#94A3B8]' : 'text-[#F5A623]'}`} aria-hidden="true" />
                          )}
                        </div>

                        <div className="mt-1">
                          <h5 className={`text-xs font-semibold truncate ${isShoes ? 'text-[#F5A623]' : isLost ? 'text-[#94A3B8]' : 'text-[#F8FAFC]'}`}>
                            {it.name}
                          </h5>
                          {isShoes && (
                            <p className="tabular-nums text-[10px] text-[#F5A623] font-semibold mt-0.5">+300 Tốc Độ</p>
                          )}
                          {!isShoes && it.value > 0 && (it.type === 'game_essence_stone' || it.name?.toLowerCase().includes('tinh hoa')) && (
                            <p className="tabular-nums text-[10px] text-[#38BDF8] font-semibold mt-0.5">+{it.value} Đá Tinh Hoa</p>
                          )}
                          {!isShoes && it.value > 0 && (it.type === 'game_ring_crystal' || it.name?.toLowerCase().includes('tinh thể')) && (
                            <p className="tabular-nums text-[10px] text-[#FDA4AF] font-semibold mt-0.5">+{it.value} Tinh Thể</p>
                          )}
                          {!isShoes && it.value > 0 && it.type === 'game_attacks' && (
                            <p className="tabular-nums text-[10px] text-[#38BDF8] font-semibold mt-0.5">+{it.value} Lượt Đánh</p>
                          )}
                          {!isShoes && it.value > 0 && it.type === 'game_boss_chests' && (
                            <p className="tabular-nums text-[10px] text-[#10B981] font-semibold mt-0.5">+{it.value} Hòm Boss</p>
                          )}
                          {!isShoes && it.value > 0 && it.type === 'game_royal_chests' && (
                            <p className="tabular-nums text-[10px] text-[#F5A623] font-semibold mt-0.5">+{it.value} Hòm HK</p>
                          )}
                          {!isShoes && it.value > 0 && it.type === 'game_coins' && (
                            <p className="tabular-nums text-[10px] text-[#F5A623] font-semibold mt-0.5">+{new Intl.NumberFormat('vi-VN').format(it.value)} Xu</p>
                          )}
                          {!isShoes && it.value > 0 && it.type === 'money' && (
                            <p className="tabular-nums text-[10px] text-[#10B981] font-semibold mt-0.5">+{new Intl.NumberFormat('vi-VN').format(it.value)}đ</p>
                          )}
                          {!isShoes && it.value > 0 && it.type === 'spin' && (
                            <p className="tabular-nums text-[10px] text-[#FDA4AF] font-semibold mt-0.5">+{it.value} Lượt</p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* BẢNG TỔNG KẾT QUÀ & TRẠNG THÁI GIAO HÀNG */}
              <div className="p-4 rounded-xl bg-[#0B0D11] border border-white/[0.09] space-y-3">
                <h4 className="text-xs font-semibold text-[#F8FAFC] flex items-center gap-1.5">
                  <Crown size={14} className="text-[#F5A623]" aria-hidden="true" />
                  <span>Tổng kết vật phẩm đạt được (10 lượt)</span>
                </h4>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs tabular-nums">
                  {spin10ModalData.summary.hasShoes && (
                    <div className="p-2 rounded-lg bg-[#F5A623]/15 border border-[#F5A623] text-[#F5A623] font-bold flex items-center gap-1.5">
                      <Crown size={13} className="shrink-0" aria-hidden="true" />
                      <span>Giày Huyền Thoại: +{spin10ModalData.summary.shoesWonCount}</span>
                    </div>
                  )}
                  {spin10ModalData.summary.sumEssenceStones > 0 && (
                    <div className="p-2 rounded-lg bg-[#131720] border border-white/[0.09] text-[#38BDF8] font-semibold flex items-center gap-1.5">
                      <Gem size={13} className="shrink-0" aria-hidden="true" />
                      <span>Đá Tinh Hoa: +{spin10ModalData.summary.sumEssenceStones}</span>
                    </div>
                  )}
                  {spin10ModalData.summary.sumRingCrystals > 0 && (
                    <div className="p-2 rounded-lg bg-[#131720] border border-white/[0.09] text-[#FDA4AF] font-semibold flex items-center gap-1.5">
                      <Sparkles size={13} className="shrink-0" aria-hidden="true" />
                      <span>Viên Tinh Thể: +{spin10ModalData.summary.sumRingCrystals}</span>
                    </div>
                  )}
                  {spin10ModalData.summary.sumAttacks > 0 && (
                    <div className="p-2 rounded-lg bg-[#131720] border border-white/[0.09] text-[#38BDF8] font-semibold flex items-center gap-1.5">
                      <Swords size={13} className="shrink-0" aria-hidden="true" />
                      <span>Lượt Đánh Boss: +{spin10ModalData.summary.sumAttacks}</span>
                    </div>
                  )}
                  {spin10ModalData.summary.sumRoyalChests > 0 && (
                    <div className="p-2 rounded-lg bg-[#131720] border border-white/[0.09] text-[#F5A623] font-semibold flex items-center gap-1.5">
                      <Crown size={13} className="shrink-0" aria-hidden="true" />
                      <span>Hòm Hoàng Kim: +{spin10ModalData.summary.sumRoyalChests}</span>
                    </div>
                  )}
                  {spin10ModalData.summary.sumBossChests > 0 && (
                    <div className="p-2 rounded-lg bg-[#131720] border border-white/[0.09] text-[#10B981] font-semibold flex items-center gap-1.5">
                      <Gift size={13} className="shrink-0" aria-hidden="true" />
                      <span>Hòm Boss: +{spin10ModalData.summary.sumBossChests}</span>
                    </div>
                  )}
                  {spin10ModalData.summary.sumCoins > 0 && (
                    <div className="p-2 rounded-lg bg-[#131720] border border-white/[0.09] text-[#F5A623] font-semibold flex items-center gap-1.5">
                      <Coins size={13} className="shrink-0" aria-hidden="true" />
                      <span>Xu Game: +{new Intl.NumberFormat('vi-VN').format(spin10ModalData.summary.sumCoins)}</span>
                    </div>
                  )}
                  {spin10ModalData.summary.sumMoney > 0 && (
                    <div className="p-2 rounded-lg bg-[#131720] border border-white/[0.09] text-[#10B981] font-semibold flex items-center gap-1.5">
                      <Wallet size={13} className="shrink-0" aria-hidden="true" />
                      <span>Tiền Ví: +{new Intl.NumberFormat('vi-VN').format(spin10ModalData.summary.sumMoney)}đ</span>
                    </div>
                  )}
                  {spin10ModalData.summary.sumSpins > 0 && (
                    <div className="p-2 rounded-lg bg-[#131720] border border-white/[0.09] text-[#FDA4AF] font-semibold flex items-center gap-1.5">
                      <Ticket size={13} className="shrink-0" aria-hidden="true" />
                      <span>Lượt Quay: +{spin10ModalData.summary.sumSpins}</span>
                    </div>
                  )}
                </div>

                {/* Đồng bộ game & Pity */}
                <div className="pt-3 border-t border-white/[0.09] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div>
                    {currentUser?.linked_game_id ? (
                      <span className="text-[#10B981] font-medium flex items-center gap-1.5 flex-wrap">
                        <CheckCircle2 size={14} aria-hidden="true" />
                        <span>Đã chuyển tự động vào ID Game:</span>
                        <strong className="bg-[#131720] px-2 py-0.5 rounded text-[#F8FAFC] border border-white/[0.1]">
                          @{currentUser.linked_game_id}
                        </strong>
                      </span>
                    ) : (
                      <span className="text-[#F5A623] font-medium flex items-center gap-1.5 flex-wrap">
                        <span>Chưa liên kết ID Game.</span>
                        <button
                          type="button"
                          onClick={() => {
                            setIsSpin10Opened(false);
                            setShowLinkOtpModal(true);
                          }}
                          className="text-[#F5A623] underline font-semibold hover:text-[#F8FAFC] cursor-pointer"
                        >
                          Liên kết ngay
                        </button>
                      </span>
                    )}
                  </div>

                  <div className="text-[#CBD5E1] font-medium">
                    Bảo hiểm Giày Huyền Thoại:{' '}
                    <span className="text-[#F5A623] font-semibold tabular-nums">
                      {spin10ModalData.summary.finalPity}/120
                    </span>
                    {spin10ModalData.summary.hasShoes && (
                      <span className="text-[#10B981] ml-1.5 font-semibold">(Đã Reset 0/120)</span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-white/[0.09] bg-[#0B0D11]/60 flex flex-col sm:flex-row gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setIsSpin10Opened(false)}
                className="btn-cinema-secondary rounded-full sm:w-32 text-xs cursor-pointer"
              >
                Đóng Lại
              </button>
              <button
                type="button"
                disabled={isSpinning}
                onClick={() => {
                  setIsSpin10Opened(false);
                  setTimeout(() => handleSpin(), 200);
                }}
                className="btn-amber-gold rounded-full flex-1 text-xs cursor-pointer"
              >
                Quay Tiếp x1
              </button>
              <button
                type="button"
                disabled={isSpinning}
                onClick={() => {
                  setIsSpin10Opened(false);
                  setTimeout(() => handleSpinX10(), 200);
                }}
                className="btn-royal-primary rounded-full flex-1 text-xs cursor-pointer"
              >
                <Flame size={14} className="text-[#F5A623]" aria-hidden="true" />
                <span>Quay Tiếp x10 (Sổ 10 Món)</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {renderFooter()}
    </div>
  );
};

export default VongQuayScreen;
