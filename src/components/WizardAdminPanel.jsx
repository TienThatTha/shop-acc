// -*- coding: utf-8 -*-
import React, { useState, useMemo } from 'react';
import {
  Sparkles, Crown, PlusCircle, Trash2, Edit3, Save, Clock,
  Search, Image as ImageIcon, X, RefreshCw
} from 'lucide-react';
import { supabase } from '../supabaseClient';
import allGameItems from '../all_game_items.json';
import { LEGENDARY_HAT_IMG } from '../hatAsset';

const formatWizardDateTimeLocal = (raw) => {
  if (!raw) return '2026-10-17T05:00';
  const str = String(raw);
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(str) && (str.includes('+07:00') || !str.endsWith('Z'))) {
    return str.slice(0, 16);
  }
  try {
    const d = new Date(str);
    if (!isNaN(d.getTime())) {
      const vn = new Date(d.getTime() + 7 * 60 * 60 * 1000);
      return vn.toISOString().slice(0, 16);
    }
  } catch { /* ignore */ }
  return '2026-10-17T05:00';
};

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

export default function WizardAdminPanel(props) {
  const {
    wizardEventConfig: propConfig,
    config,
    setWizardEventConfig: propSetConfig,
    onSaveConfig,
    wizardItems: propItems,
    rewards,
    setWizardItems: propSetItems,
    onSaveRewards,
    showToast
  } = props;

  const wizardEventConfig = propConfig || config || {};
  const setWizardEventConfig = (newCfg) => {
    if (typeof propSetConfig === 'function') propSetConfig(newCfg);
    if (typeof onSaveConfig === 'function') onSaveConfig(newCfg);
  };

  const initialItems = (Array.isArray(propItems) && propItems.length > 0)
    ? propItems
    : ((Array.isArray(rewards) && rewards.length > 0) ? rewards : DEFAULT_WIZARD_ITEMS);

  const [localWizardItems, setLocalWizardItems] = useState(initialItems);
  const [prevPropItems, setPrevPropItems] = useState(propItems);
  const [prevRewards, setPrevRewards] = useState(rewards);

  if (propItems !== prevPropItems || rewards !== prevRewards) {
    setPrevPropItems(propItems);
    setPrevRewards(rewards);
    if (Array.isArray(propItems) && propItems.length > 0) setLocalWizardItems(propItems);
    else if (Array.isArray(rewards) && rewards.length > 0) setLocalWizardItems(rewards);
  }

  const wizardItems = localWizardItems;

  const setWizardItems = (newList) => {
    setLocalWizardItems(newList);
    if (typeof propSetItems === 'function') propSetItems(newList);
    if (typeof onSaveRewards === 'function') onSaveRewards(newList);
  };

  // Event settings state
  const [eventStatus, setEventStatus] = useState(wizardEventConfig?.status || 'hidden');
  const [startTime, setStartTime] = useState(() =>
    formatWizardDateTimeLocal(wizardEventConfig?.start_time || wizardEventConfig?.startTime)
  );
  const [pityThreshold, setPityThreshold] = useState(wizardEventConfig?.pity_threshold || wizardEventConfig?.pityTarget || 120);
  const [prevConfigSig, setPrevConfigSig] = useState(() => JSON.stringify({
    status: wizardEventConfig?.status,
    start: wizardEventConfig?.start_time || wizardEventConfig?.startTime,
    pity: wizardEventConfig?.pity_threshold ?? wizardEventConfig?.pityTarget
  }));

  const currentConfigSig = JSON.stringify({
    status: wizardEventConfig?.status,
    start: wizardEventConfig?.start_time || wizardEventConfig?.startTime,
    pity: wizardEventConfig?.pity_threshold ?? wizardEventConfig?.pityTarget
  });
  if (currentConfigSig !== prevConfigSig) {
    setPrevConfigSig(currentConfigSig);
    if (wizardEventConfig?.status) {
      setEventStatus(wizardEventConfig.status);
    }
    if (wizardEventConfig?.start_time || wizardEventConfig?.startTime) {
      setStartTime(formatWizardDateTimeLocal(wizardEventConfig.start_time || wizardEventConfig.startTime));
    }
    if (wizardEventConfig?.pity_threshold !== undefined || wizardEventConfig?.pityTarget !== undefined) {
      setPityThreshold(wizardEventConfig.pity_threshold || wizardEventConfig.pityTarget || 120);
    }
  }

  // Item editing modal state
  const [showItemModal, setShowItemModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  // Item form fields
  const [formId, setFormId] = useState('');
  const [formName, setFormName] = useState('');
  const [formType, setFormType] = useState('game_attacks');
  const [formValue, setFormValue] = useState(1);
  const [formRate, setFormRate] = useState('10%');
  const [formQuantity, setFormQuantity] = useState(999);
  const [formColor, setFormColor] = useState('#3b82f6');
  const [formImage, setFormImage] = useState('/game-assets/hat_huyen_thoai.png');
  const [formIsSpecial, setFormIsSpecial] = useState(false);
  const [formNotify, setFormNotify] = useState(false);

  // Visual Item Picker state
  const [showPickerModal, setShowPickerModal] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerCategory, setPickerCategory] = useState('all');

  // Quick image gallery modal state
  const [showImageGallery, setShowImageGallery] = useState(false);

  // Confirm modal state
  const [confirmModal, setConfirmModal] = useState(null);

  // Filtered items in Visual Item Picker
  const filteredCatalog = useMemo(() => {
    return allGameItems.filter(item => {
      const matchSearch = pickerSearch.trim() === '' ||
        item.name.toLowerCase().includes(pickerSearch.toLowerCase()) ||
        item.id.toLowerCase().includes(pickerSearch.toLowerCase());

      if (!matchSearch) return false;

      if (pickerCategory === 'all') return true;
      if (pickerCategory === 'hat') return item.category === 'hat';
      if (pickerCategory === 'equipment') return ['weapon', 'armor', 'pants', 'shoes', 'necklace', 'ring', 'pet'].includes(item.category);
      if (pickerCategory === 'chests') return ['boss_chests', 'royal_chests', 'bonus_attacks', 'exp', 'potion', 'revive', 'reset_boss', 'summon_rabbit'].includes(item.category);
      if (pickerCategory === 'cards') return ['reroll_shoes', 'super_reroll', 'limit_break_shoes', 'weaken_card', 'spin_ticket'].includes(item.category);
      if (pickerCategory === 'materials') return item.category === 'material';
      if (pickerCategory === 'currency') return item.category === 'currency';
      return true;
    });
  }, [pickerSearch, pickerCategory]);

  // Unique images available in project for image gallery
  const availableImagesList = useMemo(() => {
    const set = new Set();
    allGameItems.forEach(it => {
      if (it.image) set.add(it.image);
    });
    set.add(LEGENDARY_HAT_IMG);
    set.add('/game-assets/hat_huyen_thoai.png');
    set.add('/game-assets/hat_wizard_legendary.png');
    set.add('/game-assets/shoes_huyen_thoai.png');
    set.add('/game-assets/spin_ticket.png');
    return Array.from(set);
  }, []);

  // Open item modal for creation
  const handleOpenCreateModal = () => {
    setEditingItem(null);
    setFormId(`WIZ_${Date.now()}`);
    setFormName('');
    setFormType('game_attacks');
    setFormValue(1);
    setFormRate('10%');
    setFormQuantity(999);
    setFormColor('#3b82f6');
    setFormImage('/game-assets/hat_huyen_thoai.png');
    setFormIsSpecial(false);
    setFormNotify(false);
    setShowItemModal(true);
  };

  // Open item modal for editing
  const handleOpenEditModal = (item) => {
    setEditingItem(item);
    setFormId(String(item.id || ''));
    setFormName(String(item.name || ''));
    setFormType(item.type || 'game_attacks');
    setFormValue(item.value !== undefined ? item.value : 1);
    setFormRate(item.rate !== undefined && item.rate !== null ? String(item.rate) : '10%');
    setFormQuantity(item.quantity !== undefined ? item.quantity : 999);
    setFormColor(item.color || '#3b82f6');
    setFormImage(item.image || '');
    setFormIsSpecial(Boolean(item.is_special || item.isLegendary || item.type === 'game_hat_legendary'));
    setFormNotify(Boolean(item.notify_on_win));
    setShowItemModal(true);
  };

  // Handle click on item in Visual Item Picker (AUTO-FILL)
  const handleSelectFromPicker = (item) => {
    const isHat = item.category === 'hat' || (item.name && item.name.toLowerCase().includes('nón'));
    setFormName(String(item.name || ''));
    setFormId(String(item.id || '').toUpperCase());
    setFormType(isHat ? 'game_hat_legendary' : `game_${item.category}`);
    setFormColor(item.color || '#3b82f6');
    setFormImage(item.image || '/game-assets/hat_wizard_legendary.png');
    setFormIsSpecial(isHat);
    setFormNotify(isHat);
    if (isHat) setFormRate('0.5%');
    setShowPickerModal(false);
    if (typeof showToast === 'function') {
      showToast(`Đã tự động điền thông tin: ${item.name}!`, 'success');
    }
  };

  // Save item (add or update)
  const handleSaveItem = async (e) => {
    e.preventDefault();
    const cleanName = String(formName || '').trim();
    if (!cleanName) {
      if (typeof showToast === 'function') showToast("Vui lòng nhập tên phần thưởng!", "error");
      return;
    }

    const cleanId = String(formId || '').trim() || `WIZ_${Date.now()}`;
    const rawRateStr = String(formRate !== undefined && formRate !== null ? formRate : '10').trim();
    const cleanRate = rawRateStr.endsWith('%') ? rawRateStr : `${rawRateStr}%`;

    const itemObj = {
      id: cleanId,
      name: cleanName,
      type: formType,
      value: Number(formValue) || 1,
      rate: cleanRate,
      quantity: Number(formQuantity) || 999,
      color: formColor || '#3b82f6',
      image: formImage || '/game-assets/hat_wizard_legendary.png',
      is_special: Boolean(formIsSpecial),
      isLegendary: Boolean(formIsSpecial),
      notify_on_win: Boolean(formNotify)
    };

    let updatedList = [];
    if (editingItem) {
      updatedList = (wizardItems || []).map(it => it.id === editingItem.id ? itemObj : it);
    } else {
      updatedList = [...(wizardItems || []), itemObj];
    }

    setWizardItems(updatedList);
    localStorage.setItem('shop_wizard_card_items', JSON.stringify(updatedList));
    localStorage.setItem('shop_wizard_items', JSON.stringify(updatedList));

    try {
      await supabase.from('site_config').upsert({ id: 'wizard_card_items', value: updatedList });
    } catch (err) {
      console.warn("Lỗi lưu wizard_card_items:", err);
    }

    setShowItemModal(false);
    if (typeof showToast === 'function') {
      showToast(editingItem ? "Đã cập nhật phần thưởng!" : "Đã thêm phần thưởng mới vào sự kiện!", "success");
    }
  };

  // Delete item
  const handleDeleteItem = (itemId) => {
    setConfirmModal({
      title: 'Xóa phần thưởng',
      message: 'Bạn có chắc chắn muốn xóa phần thưởng này khỏi sự kiện?',
      tone: 'danger',
      confirmLabel: 'Xóa phần thưởng',
      onConfirm: async () => {
        const updatedList = (wizardItems || []).filter(it => it.id !== itemId);
        setWizardItems(updatedList);
        localStorage.setItem('shop_wizard_card_items', JSON.stringify(updatedList));
        localStorage.setItem('shop_wizard_items', JSON.stringify(updatedList));

        try {
          await supabase.from('site_config').upsert({ id: 'wizard_card_items', value: updatedList });
        } catch (err) {
          console.warn("Lỗi lưu wizard_card_items:", err);
        }

        if (typeof showToast === 'function') showToast("Đã xóa phần thưởng thành công!", "success");
      }
    });
  };

  // Save event settings
  const handleSaveEventSettings = async (e) => {
    e.preventDefault();
    const formattedStartTime = startTime.includes('+') ? startTime : `${startTime}:00+07:00`;
    const newConfig = {
      status: eventStatus,
      start_time: formattedStartTime,
      startTime: formattedStartTime,
      pity_threshold: Number(pityThreshold) || 120,
      pityTarget: Number(pityThreshold) || 120,
      updated_at: new Date().toISOString()
    };

    setWizardEventConfig(newConfig);
    localStorage.setItem('shop_wizard_event_config', JSON.stringify(newConfig));
    localStorage.setItem('shop_wizard_config', JSON.stringify(newConfig));

    try {
      await supabase.from('site_config').upsert({ id: 'wizard_event_config', value: newConfig });
    } catch (err) {
      console.warn("Lỗi lưu wizard_event_config:", err);
    }

    if (typeof showToast === 'function') {
      showToast("Đã lưu cài đặt sự kiện Phù Thủy thành công!", "success");
    }
  };

  // 1-Click Sample Setup
  const handleInstallSampleRewards = () => {
    setConfirmModal({
      title: 'Cài đặt 8 phần thưởng mẫu',
      message: 'Bạn có muốn tự động cài đặt 8 phần thưởng mẫu chuẩn cho Sự Kiện Phù Thủy (bao gồm Nón Huyền Thoại 0.5% - Bảo hiểm 120 lượt)?',
      tone: 'primary',
      confirmLabel: 'Cài đặt ngay',
      onConfirm: async () => {
        const sample = [
          { id: 'WIZARD_HAT_LEGENDARY', name: 'Nón Huyền Thoại', type: 'game_hat_legendary', value: 1, rate: '0.5%', quantity: 999, color: '#ffd700', image: LEGENDARY_HAT_IMG, is_special: true, notify_on_win: true },
          { id: 'WIZARD_CRYSTAL', name: '+10 Viên Tinh Thể', type: 'game_ring_crystal', value: 10, rate: '10%', quantity: 999, color: '#ec4899', image: '/game-assets/ring_crystal.png', notify_on_win: false },
          { id: 'WIZARD_STONE', name: '+5 Đá Tinh Hoa', type: 'game_essence_stone', value: 5, rate: '10%', quantity: 999, color: '#a855f7', image: '/game-assets/da_tinh_hoa.png', notify_on_win: false },
          { id: 'WIZARD_ATK', name: '+50.000 Lượt Đánh Boss', type: 'game_attacks', value: 50000, rate: '15%', quantity: 999, color: '#3b82f6', image: '/game-assets/item_attack_turn.png', notify_on_win: false },
          { id: 'WIZARD_CHEST_B', name: '+3 Hòm Boss', type: 'game_boss_chests', value: 3, rate: '20%', quantity: 999, color: '#10b981', image: '/game-assets/mystery_box_closed.png', notify_on_win: false },
          { id: 'WIZARD_CHEST_R', name: '+1 Hòm Hoàng Kim', type: 'game_royal_chests', value: 1, rate: '5%', quantity: 999, color: '#8b5cf6', image: '/game-assets/royal_chest.png', notify_on_win: false },
          { id: 'WIZARD_COINS', name: '+50 Xu Nâng Cấp', type: 'game_coins', value: 50, rate: '10%', quantity: 999, color: '#eab308', image: '/game-assets/gold_coin.png', notify_on_win: false },
          { id: 'WIZARD_NONE', name: 'Chúc may mắn lần sau', type: 'none', value: 0, rate: '29.5%', quantity: 999, color: '#64748b', image: null, notify_on_win: false }
        ];

        setWizardItems(sample);
        localStorage.setItem('shop_wizard_items', JSON.stringify(sample));

        try {
          await supabase.from('site_config').upsert({ id: 'wizard_card_items', value: sample });
        } catch { /* ignore */ }

        if (typeof showToast === 'function') {
          showToast("Đã cài đặt 8 phần thưởng mẫu chuẩn Sự Kiện Phù Thủy thành công!", "success");
        }
      }
    });
  };

  const panelCls = 'bg-white border border-[#E2E6ED] rounded-xl overflow-hidden shadow-sm';
  const inputCls = 'w-full h-9 px-3 input-light text-sm';
  const emeraldBtnCls = 'btn-mint-success rounded-lg !min-h-[36px] text-xs cursor-pointer';

  return (
    <div className="space-y-6 text-[#0D1117]">

      {/* 1. KHỐI CÀI ĐẶT TRẠNG THÁI & HẸN GIỜ SỰ KIỆN */}
      <div className={panelCls}>
        <div className="bg-[#F6F7F9] border-b border-[#E2E6ED] px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[#0D1117] font-semibold flex items-center gap-2 text-sm sm:text-base">
            <Clock size={16} className="text-[#0A58CA]" aria-hidden="true" />
            Cấu hình trạng thái &amp; hẹn giờ mở sự kiện Phù Thủy
          </h3>
          <span className="text-xs tabular-nums text-[#4B5563] bg-white border border-[#E2E6ED] px-2.5 py-1 rounded-lg font-medium">
            Mặc định: 05:00 sáng ngày mai
          </span>
        </div>

        <form onSubmit={handleSaveEventSettings} className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <label htmlFor="wizard-event-status" className="text-xs text-[#4B5563] font-medium block mb-1.5">Trạng thái sự kiện</label>
            <select
              id="wizard-event-status"
              value={eventStatus}
              onChange={(e) => setEventStatus(e.target.value)}
              className={`${inputCls} font-medium`}
            >
              <option value="auto">Tự động theo giờ (Mở vào 05:00 sáng mai)</option>
              <option value="public">Luôn bật (Công khai toàn bộ người chơi)</option>
              <option value="hidden">Đang ẩn (Chỉ Admin thấy để test)</option>
              <option value="closed">Đã kết thúc (Tắt hẳn toàn web)</option>
            </select>
          </div>

          <div>
            <label htmlFor="wizard-start-time" className="text-xs text-[#4B5563] font-medium block mb-1.5">Hẹn giờ mở tự động (UTC+7)</label>
            <input
              id="wizard-start-time"
              type="datetime-local"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className={`${inputCls} tabular-nums`}
              required
            />
          </div>

          <div>
            <label htmlFor="wizard-pity-threshold" className="text-xs text-[#4B5563] font-medium block mb-1.5">Mốc nổ Bảo Hiểm (Nón Huyền Thoại)</label>
            <input
              id="wizard-pity-threshold"
              type="number"
              min="1"
              max="500"
              value={pityThreshold}
              onChange={(e) => setPityThreshold(e.target.value)}
              className={`${inputCls} tabular-nums font-semibold text-[#D9820B]`}
              required
            />
          </div>

          <div className="sm:col-span-3 flex justify-end pt-1">
            <button
              type="submit"
              className="w-full sm:w-auto btn-royal-primary rounded-lg !min-h-[38px] text-xs sm:text-sm cursor-pointer"
            >
              <Save size={15} aria-hidden="true" /> Lưu cài đặt sự kiện
            </button>
          </div>
        </form>
      </div>

      {/* 2. QUẢN LÝ DANH SÁCH PHẦN THƯỞNG */}
      <div className="space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-semibold text-[#0D1117] flex items-center gap-2">
              <Sparkles size={16} className="text-[#D9820B]" aria-hidden="true" />
              Danh sách phần thưởng sự kiện Lật Thẻ
              <span className="text-xs tabular-nums px-2 py-0.5 rounded-md bg-white border border-[#E2E6ED] text-[#4B5563] font-medium">
                {(wizardItems || []).length} món
              </span>
            </h3>
            <p className="text-xs text-[#6B7280] mt-0.5">
              Chọn từ kho vật phẩm game hoặc tùy chỉnh tỉ lệ rơi và mốc bảo hiểm.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleInstallSampleRewards}
              className="w-full sm:w-auto btn-surface-secondary rounded-lg !min-h-[36px] text-xs cursor-pointer"
            >
              <RefreshCw size={14} aria-hidden="true" /> Cài đặt 8 quà mẫu chuẩn
            </button>

            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="w-full sm:w-auto btn-royal-primary rounded-lg !min-h-[36px] text-xs cursor-pointer"
            >
              <PlusCircle size={14} aria-hidden="true" /> Thêm phần thưởng mới
            </button>
          </div>
        </div>

        {/* BẢNG PHẦN THƯỞNG */}
        <div className={panelCls}>
          {/* MOBILE CARDS (< md) */}
          <div className="md:hidden divide-y divide-[#EEF1F5]">
            {(wizardItems || []).map((item, idx) => {
              const isHat = item.is_special || item.type === 'game_hat_legendary' || (item.name && item.name.includes('Nón Huyền Thoại'));
              return (
                <div key={item.id || idx} className={`p-3.5 space-y-2.5 ${isHat ? 'bg-[#FEF6E6]' : 'bg-white'}`}>
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-lg bg-[#F6F7F9] border border-[#E2E6ED] flex items-center justify-center p-1 overflow-hidden shrink-0">
                      {item.image ? (
                        <img
                          src={item.image}
                          alt={item.name}
                          className="w-full h-full object-contain"
                          onError={(e) => { e.target.src = '/game-assets/hat_huyen_thoai.png'; }}
                        />
                      ) : (
                        <ImageIcon size={16} className="text-[#6B7280]" aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm font-semibold truncate ${isHat ? 'text-[#8A4B00]' : 'text-[#0D1117]'}`}>{item.name}</p>
                      <p className="text-[11px] text-[#6B7280] truncate">{item.id} · {item.type || 'item'}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="px-2 py-0.5 rounded-md bg-[#EFF6FF] text-[#0A58CA] border border-[#BFDBFE] font-semibold tabular-nums">
                      Tỉ lệ: {item.rate || '10%'}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#EAF8F2] text-[#0D8A5E] border border-[#A7F3D0] font-semibold tabular-nums">
                      SL: {item.quantity !== undefined ? item.quantity : 999}
                    </span>
                    {isHat && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FEF6E6] text-[#8A4B00] border border-[#FDE68A] font-semibold">
                        <Crown size={11} aria-hidden="true" /> BH 120
                      </span>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenEditModal(item)}
                      className="flex-1 min-h-[36px] px-3 rounded-lg bg-white hover:bg-[#EEF1F5] text-[#0D1117] border border-[#E2E6ED] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Edit3 size={13} /> Chỉnh sửa
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteItem(item.id)}
                      className="flex-1 min-h-[36px] px-3 rounded-lg bg-[#FEF2F2] hover:bg-[#C81B3A] text-[#C81B3A] hover:text-white border border-[#FECACA] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 size={13} /> Xóa
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="hidden md:block overflow-x-auto max-h-[540px] custom-scrollbar">
            <table className="w-full text-left text-xs sm:text-sm border-collapse min-w-[680px]">
              <thead className="sticky top-0 z-10 bg-[#F6F7F9] border-b border-[#E2E6ED] text-[#4B5563] text-xs font-semibold">
                <tr>
                  <th className="p-3.5 font-semibold">Hình ảnh</th>
                  <th className="p-3.5 font-semibold">Tên phần thưởng</th>
                  <th className="p-3.5 font-semibold">Mã ID</th>
                  <th className="p-3.5 font-semibold">Tỉ lệ (%)</th>
                  <th className="p-3.5 font-semibold">Số lượng</th>
                  <th className="p-3.5 font-semibold">Giải đặc biệt</th>
                  <th className="p-3.5 font-semibold text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1F5]">
                {(wizardItems || []).map((item, idx) => {
                  const isHat = item.is_special || item.type === 'game_hat_legendary' || (item.name && item.name.includes('Nón Huyền Thoại'));
                  return (
                    <tr key={item.id || idx} className={`hover:bg-[#F6F7F9] transition-colors duration-150 ${isHat ? 'bg-[#FEF6E6]' : 'bg-white'}`}>
                      <td className="p-3.5">
                        <div className="w-10 h-10 rounded-lg bg-[#F6F7F9] border border-[#E2E6ED] flex items-center justify-center p-1 overflow-hidden">
                          {item.image ? (
                            <img
                              src={item.image}
                              alt={item.name}
                              className="w-full h-full object-contain"
                              onError={(e) => { e.target.src = '/game-assets/hat_huyen_thoai.png'; }}
                            />
                          ) : (
                            <ImageIcon size={16} className="text-[#6B7280]" aria-hidden="true" />
                          )}
                        </div>
                      </td>
                      <td className="p-3.5">
                        <span className={`font-semibold block ${isHat ? 'text-[#8A4B00]' : 'text-[#0D1117]'}`}>
                          {item.name}
                        </span>
                        <span className="text-[11px] text-[#6B7280] block mt-0.5">{item.type || 'item'}</span>
                      </td>
                      <td className="p-3.5 text-xs text-[#4B5563] tabular-nums">{item.id}</td>
                      <td className="p-3.5 tabular-nums font-semibold text-[#D9820B]">{item.rate || '10%'}</td>
                      <td className="p-3.5 tabular-nums text-[#0D1117] font-medium">{item.quantity !== undefined ? item.quantity : 999}</td>
                      <td className="p-3.5">
                        {isHat ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FEF6E6] text-[#8A4B00] border border-[#FDE68A] text-[11px] font-semibold">
                            <Crown size={11} aria-hidden="true" /> Nón Huyền Thoại (BH 120)
                          </span>
                        ) : (
                          <span className="text-[#6B7280] text-xs">Quà thường</span>
                        )}
                      </td>
                      <td className="p-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(item)}
                            aria-label={`Chỉnh sửa ${item.name}`}
                            className="p-2 rounded-lg bg-white hover:bg-[#EEF1F5] text-[#4B5563] hover:text-[#0D1117] border border-[#E2E6ED] transition-colors duration-150 cursor-pointer"
                            title="Chỉnh sửa"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(item.id)}
                            aria-label={`Xóa ${item.name}`}
                            className="p-2 rounded-lg bg-[#FEF2F2] hover:bg-[#C81B3A] text-[#C81B3A] hover:text-white border border-[#FECACA] transition-colors duration-150 cursor-pointer"
                            title="Xóa"
                          >
                            <Trash2 size={14} />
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
      </div>

      {/* MODAL 1: THÊM / CHỈNH SỬA PHẦN THƯỞNG */}
      {showItemModal && (
        <div className="fixed inset-0 bg-[#0D1117]/60 z-50 flex items-center justify-center p-3 sm:p-6">
          <div className="bg-white border border-[#E2E6ED] rounded-2xl shadow-2xl modal-enter text-[#0D1117] overscroll-contain w-full max-w-xl max-h-[90dvh] flex flex-col overflow-hidden">
            <div className="bg-[#F6F7F9] border-b border-[#E2E6ED] px-5 py-3.5 flex items-center justify-between gap-3 shrink-0">
              <div>
                <h3 className="text-base font-semibold text-[#0D1117] flex items-center gap-2">
                  {editingItem ? <Edit3 size={16} className="text-[#0A58CA]" aria-hidden="true" /> : <PlusCircle size={16} className="text-[#0A58CA]" aria-hidden="true" />}
                  {editingItem ? 'Chỉnh sửa phần thưởng' : 'Thêm phần thưởng mới'}
                </h3>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Dùng &quot;Chọn từ kho item&quot; để tự động điền ID, tên và hình ảnh chuẩn.
                </p>
              </div>
              <button
                type="button"
                aria-label="Đóng"
                onClick={() => setShowItemModal(false)}
                className="text-[#6B7280] hover:text-[#0D1117] p-1.5 rounded-lg hover:bg-[#EEF1F5] transition-colors duration-150 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto custom-scrollbar flex-1">
              {/* NÚT MỞ BỘ CHỌN ITEM THÔNG MINH */}
              <div className="p-3.5 bg-[#F6F7F9] border border-[#E2E6ED] rounded-xl flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-[#0D1117] block">Bộ chọn vật phẩm game</span>
                  <span className="text-[11px] text-[#6B7280]">Quét toàn bộ kho vật phẩm &amp; hình ảnh trong game</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPickerModal(true)}
                  className="btn-royal-primary rounded-lg !min-h-[34px] !py-1.5 !px-3 text-xs cursor-pointer"
                >
                  <Search size={14} aria-hidden="true" /> Chọn từ kho item
                </button>
              </div>

              <form onSubmit={handleSaveItem} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="wiz-item-id" className="text-xs text-[#4B5563] font-medium block mb-1.5">Mã ID phần thưởng</label>
                    <input
                      id="wiz-item-id"
                      type="text"
                      value={formId}
                      onChange={(e) => setFormId(e.target.value)}
                      className={`${inputCls} text-xs`}
                      placeholder="WIZARD_HAT_LEGENDARY…"
                      required
                    />
                  </div>

                  <div>
                    <label htmlFor="wiz-item-name" className="text-xs text-[#4B5563] font-medium block mb-1.5">Tên phần thưởng hiển thị</label>
                    <input
                      id="wiz-item-name"
                      type="text"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      className={`${inputCls} text-xs font-medium`}
                      placeholder="Nón Huyền Thoại…"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="wiz-item-rate" className="text-xs text-[#4B5563] font-medium block mb-1.5">Tỉ lệ rơi (%)</label>
                    <input
                      id="wiz-item-rate"
                      type="text"
                      value={formRate}
                      onChange={(e) => setFormRate(e.target.value)}
                      className={`${inputCls} text-xs tabular-nums font-semibold text-[#D9820B]`}
                      placeholder="0.5%"
                      required
                    />
                  </div>

                  <div>
                    <label htmlFor="wiz-item-qty" className="text-xs text-[#4B5563] font-medium block mb-1.5">Số lượng kho</label>
                    <input
                      id="wiz-item-qty"
                      type="number"
                      value={formQuantity}
                      onChange={(e) => setFormQuantity(e.target.value)}
                      className={`${inputCls} text-xs tabular-nums font-semibold`}
                      required
                    />
                  </div>

                  <div>
                    <label htmlFor="wiz-item-val" className="text-xs text-[#4B5563] font-medium block mb-1.5">Giá trị cộng (Value)</label>
                    <input
                      id="wiz-item-val"
                      type="number"
                      value={formValue}
                      onChange={(e) => setFormValue(e.target.value)}
                      className={`${inputCls} text-xs tabular-nums font-semibold`}
                    />
                  </div>
                </div>

                {/* HÌNH ẢNH & PREVIEW */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label htmlFor="wiz-item-img" className="text-xs text-[#4B5563] font-medium">Hình ảnh phần thưởng</label>
                    <button
                      type="button"
                      onClick={() => setShowImageGallery(true)}
                      className="text-xs text-[#0A58CA] hover:underline font-medium flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <ImageIcon size={13} aria-hidden="true" /> <span className="sm:hidden">Chọn từ kho ảnh</span><span className="hidden sm:inline">Đổi ảnh từ kho ảnh có sẵn</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-lg bg-[#F6F7F9] border border-[#E2E6ED] p-1 flex items-center justify-center shrink-0 overflow-hidden">
                      {formImage ? (
                        <img
                          src={formImage}
                          alt="Preview"
                          className="w-full h-full object-contain"
                          onError={(e) => { e.target.src = '/game-assets/hat_huyen_thoai.png'; }}
                        />
                      ) : (
                        <ImageIcon size={18} className="text-[#6B7280]" aria-hidden="true" />
                      )}
                    </div>

                    <input
                      id="wiz-item-img"
                      type="text"
                      value={formImage || ''}
                      onChange={(e) => setFormImage(e.target.value)}
                      className={`${inputCls} flex-1 text-xs`}
                      placeholder="/game-assets/hat_huyen_thoai.png hoặc URL ảnh…"
                    />
                  </div>
                </div>

                {/* CHECKBOXES: BẢO HIỂM & THÔNG BÁO */}
                <div className="p-3.5 bg-[#F6F7F9] border border-[#E2E6ED] rounded-xl space-y-2.5">
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formIsSpecial}
                      onChange={(e) => setFormIsSpecial(e.target.checked)}
                      className="w-4 h-4 accent-[#D9820B] rounded cursor-pointer"
                    />
                    <span className="text-xs font-semibold text-[#8A4B00] flex items-center gap-1.5">
                      <Crown size={14} aria-hidden="true" /> Đặt làm Giải Đặc Biệt / Bảo Hiểm (Nón Huyền Thoại)
                    </span>
                  </label>

                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formNotify}
                      onChange={(e) => setFormNotify(e.target.checked)}
                      className="w-4 h-4 accent-[#0D8A5E] rounded cursor-pointer"
                    />
                    <span className="text-xs font-medium text-[#0D1117]">
                      Phát thông báo chúc mừng trên Discord Bot &amp; Website khi trúng
                    </span>
                  </label>
                </div>

                <div className="flex justify-end gap-2.5 pt-3 border-t border-[#E2E6ED]">
                  <button
                    type="button"
                    onClick={() => setShowItemModal(false)}
                    className="btn-surface-secondary rounded-lg !min-h-[38px] text-xs cursor-pointer"
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="submit"
                    className={`${emeraldBtnCls} !min-h-[38px] text-xs cursor-pointer`}
                  >
                    <Save size={14} aria-hidden="true" /> Lưu phần thưởng
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: VISUAL ITEM PICKER (CHỌN 100% KHO ITEM GAME SẴN CÓ) */}
      {showPickerModal && (
        <div className="fixed inset-0 bg-[#0D1117]/60 z-50 flex items-center justify-center p-3 sm:p-6">
          <div className="bg-white border border-[#E2E6ED] rounded-2xl shadow-2xl modal-enter text-[#0D1117] overscroll-contain w-full max-w-4xl max-h-[90dvh] flex flex-col overflow-hidden">
            <div className="bg-[#F6F7F9] border-b border-[#E2E6ED] px-4 sm:px-5 py-3.5 flex items-start justify-between gap-3 shrink-0">
              <div>
                <h3 className="text-base font-semibold text-[#0D1117] flex items-center gap-2">
                  <Sparkles size={16} className="text-[#D9820B]" aria-hidden="true" />
                  Kho vật phẩm &amp; hình ảnh game
                </h3>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Chọn vật phẩm bất kỳ để tự động điền Mã ID, Tên, Loại và Hình ảnh.
                </p>
              </div>
              <button
                type="button"
                aria-label="Đóng"
                onClick={() => setShowPickerModal(false)}
                className="text-[#6B7280] hover:text-[#0D1117] p-1.5 rounded-lg hover:bg-[#EEF1F5] transition-colors duration-150 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-3.5 sm:p-5 space-y-4 flex-1 flex flex-col min-h-0">
              {/* THANH TÌM KIẾM & BỘ LỌC LOẠI */}
              <div className="flex flex-col sm:flex-row gap-3 shrink-0">
                <div className="relative flex-1">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280]" aria-hidden="true" />
                  <input
                    type="text"
                    aria-label="Tìm kiếm vật phẩm"
                    value={pickerSearch}
                    onChange={(e) => setPickerSearch(e.target.value)}
                    placeholder="Tìm theo tên hoặc mã ID (Nón, Kiếm, Giáp, Đá, Rương…)"
                    className="w-full h-9 pl-9 pr-3 input-light text-xs font-medium"
                  />
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide py-0.5">
                  {[
                    { id: 'all', label: 'Tất cả' },
                    { id: 'hat', label: 'Nón & Bảo Vật' },
                    { id: 'equipment', label: 'Trang Bị' },
                    { id: 'chests', label: 'Rương & Lượt' },
                    { id: 'cards', label: 'Thẻ Chức Năng' },
                    { id: 'materials', label: 'Nguyên Liệu' },
                    { id: 'currency', label: 'Tiền Tệ' }
                  ].map(cat => (
                    <button
                      type="button"
                      key={cat.id}
                      onClick={() => setPickerCategory(cat.id)}
                      className={`shrink-0 h-8 px-2.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer border ${
                        pickerCategory === cat.id
                          ? 'bg-[#EFF6FF] text-[#0A58CA] border-[#BFDBFE] font-semibold'
                          : 'bg-white border-[#E2E6ED] text-[#4B5563] hover:text-[#0D1117] hover:bg-[#F6F7F9]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* DANH SÁCH ITEM GRID */}
              <div className="flex-1 overflow-y-auto custom-scrollbar grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 pr-1">
                {filteredCatalog.map((item, idx) => {
                  const isHat = item.category === 'hat';
                  return (
                    <button
                      type="button"
                      key={item.id || idx}
                      onClick={() => handleSelectFromPicker(item)}
                      className={`p-2.5 rounded-xl border text-left transition-colors duration-150 cursor-pointer flex items-center gap-3 group ${
                        isHat
                          ? 'bg-[#FEF6E6] border-[#FDE68A] hover:border-[#D9820B]'
                          : 'bg-[#F6F7F9] border-[#E2E6ED] hover:border-[#0A58CA] hover:bg-[#EFF6FF]/60'
                      }`}
                    >
                      <div className="w-10 h-10 rounded-lg bg-white border border-[#E2E6ED] p-1 flex items-center justify-center shrink-0">
                        {item.image ? (
                          <img
                            src={item.image}
                            alt={item.name}
                            className="w-full h-full object-contain"
                            onError={(e) => { e.target.src = '/game-assets/hat_huyen_thoai.png'; }}
                          />
                        ) : (
                          <ImageIcon size={16} className="text-[#6B7280]" aria-hidden="true" />
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <span className={`text-xs font-semibold truncate block ${isHat ? 'text-[#8A4B00]' : 'text-[#0D1117]'}`}>
                          {item.name}
                        </span>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-[10px] text-[#6B7280] truncate">{item.id}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-white border border-[#E2E6ED] text-[#4B5563] shrink-0">
                            {item.tier || item.category}
                          </span>
                        </div>
                      </div>

                      <span className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-150 text-[#0A58CA] text-xs font-semibold shrink-0">
                        Chọn
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: KHO ẢNH SẴN CÓ ĐỂ ĐỔI NHANH (IMAGE GALLERY) */}
      {showImageGallery && (
        <div className="fixed inset-0 bg-[#0D1117]/60 z-50 flex items-center justify-center p-3 sm:p-6">
          <div className="bg-white border border-[#E2E6ED] rounded-2xl shadow-2xl modal-enter text-[#0D1117] overscroll-contain w-full max-w-3xl max-h-[90dvh] flex flex-col overflow-hidden">
            <div className="bg-[#F6F7F9] border-b border-[#E2E6ED] px-4 sm:px-5 py-3.5 flex items-start justify-between gap-3 shrink-0">
              <div>
                <h3 className="text-base font-semibold text-[#0D1117] flex items-center gap-2">
                  <ImageIcon size={16} className="text-[#0A58CA]" aria-hidden="true" /> Thư viện ảnh vật phẩm có sẵn
                </h3>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Chọn biểu tượng để đổi ảnh ngay.
                </p>
              </div>
              <button
                type="button"
                aria-label="Đóng"
                onClick={() => setShowImageGallery(false)}
                className="text-[#6B7280] hover:text-[#0D1117] p-1.5 rounded-lg hover:bg-[#EEF1F5] transition-colors duration-150 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-3.5 sm:p-5 flex-1 overflow-y-auto custom-scrollbar grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2.5 sm:gap-3">
              {availableImagesList.map((imgUrl, idx) => (
                <button
                  type="button"
                  key={idx}
                  aria-label={`Chọn ảnh ${imgUrl}`}
                  onClick={() => {
                    setFormImage(imgUrl);
                    setShowImageGallery(false);
                    if (typeof showToast === 'function') showToast("Đã đổi hình ảnh!", "success");
                  }}
                  className={`w-full aspect-square rounded-xl bg-[#F6F7F9] border p-2 flex items-center justify-center cursor-pointer transition-colors duration-150 hover:border-[#0A58CA] ${
                    formImage === imgUrl ? 'border-[#0A58CA] ring-2 ring-[#0A58CA]/25 bg-[#EFF6FF]' : 'border-[#E2E6ED]'
                  }`}
                >
                  <img
                    src={imgUrl}
                    alt="Asset"
                    className="w-full h-full object-contain"
                    onError={(e) => { e.target.style.display = 'none'; }}
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL XÁC NHẬN NỘI BỘ */}
      {confirmModal && (
        <div className="fixed inset-0 bg-[#0D1117]/60 z-[70] flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            className="bg-white border border-[#E2E6ED] rounded-2xl shadow-2xl modal-enter text-[#0D1117] w-full max-w-sm overflow-hidden"
          >
            <div className="bg-[#F6F7F9] border-b border-[#E2E6ED] px-5 py-3.5 flex items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-[#0D1117]">{confirmModal.title}</h4>
              <button
                type="button"
                aria-label="Đóng"
                onClick={() => setConfirmModal(null)}
                className="text-[#6B7280] hover:text-[#0D1117] p-1 rounded-lg hover:bg-[#EEF1F5] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-xs sm:text-sm text-[#4B5563] leading-relaxed">
                {confirmModal.message}
              </p>
              <div className="flex gap-2.5 pt-2 border-t border-[#E2E6ED]">
                <button
                  type="button"
                  onClick={() => setConfirmModal(null)}
                  className="flex-1 btn-surface-secondary rounded-lg !min-h-[38px] text-xs cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const action = confirmModal.onConfirm;
                    setConfirmModal(null);
                    if (typeof action === 'function') action();
                  }}
                  className={`flex-1 rounded-lg !min-h-[38px] text-xs cursor-pointer ${
                    confirmModal.tone === 'danger' ? 'btn-crimson-danger' : 'btn-royal-primary'
                  }`}
                >
                  {confirmModal.confirmLabel || 'Xác nhận'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
