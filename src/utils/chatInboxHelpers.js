export const ADMIN_QUICK_REPLIES = [
  'Chào bạn, shop đang kiểm tra thông tin cho bạn ngay nhé!',
  'Đơn của bạn đang được xử lý rồi ạ, bạn chờ giúp shop một chút nhé!',
  'Bạn gửi giúp shop mã đơn hoặc ảnh chụp màn hình để shop hỗ trợ nhanh hơn nha.',
  'Đơn của bạn đã hoàn thành rồi nhé, bạn vào kiểm tra giúp shop ạ!',
  'Cảm ơn bạn đã tin tưởng và ủng hộ Shop Tiến Gaming!',
];

export const CHAT_SOUND_PREF_KEY = 'shop_chat_sound_enabled';
export const MAX_CHAT_RAW_IMAGE_BYTES = 10 * 1024 * 1024;

const MESSAGE_GROUP_WINDOW_MS = 5 * 60 * 1000;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const CHAT_IMG_PREFIX_RE = /^\[IMG\](https?:\/\/[^\s\]]+)\[\/IMG\](?:\r?\n)?([\s\S]*)$/i;

export const isSafeChatImageUrl = (url) => {
  const trimmed = String(url || '').trim();
  if (!trimmed) return false;
  return /^https?:\/\/\S+$/i.test(trimmed);
};

export const buildChatMessageContent = ({ text = '', imageUrl = '' } = {}) => {
  const cleanText = String(text || '').trim();
  const cleanUrl = String(imageUrl || '').trim();
  if (isSafeChatImageUrl(cleanUrl)) {
    return cleanText ? `[IMG]${cleanUrl}[/IMG]\n${cleanText}` : `[IMG]${cleanUrl}[/IMG]`;
  }
  return cleanText;
};

export const parseChatMessageContent = (content) => {
  const raw = String(content || '');
  const match = raw.match(CHAT_IMG_PREFIX_RE);
  if (match && isSafeChatImageUrl(match[1])) {
    return {
      imageUrl: match[1].trim(),
      text: (match[2] || '').trim(),
    };
  }
  return { imageUrl: null, text: raw };
};

export const extractOnlineUserIdsFromPresence = (presenceState) => {
  const ids = new Set();
  if (!presenceState || typeof presenceState !== 'object') return ids;
  const groups = Object.values(presenceState);
  for (let i = 0; i < groups.length; i++) {
    const metas = groups[i];
    if (!Array.isArray(metas)) continue;
    for (let j = 0; j < metas.length; j++) {
      const uid = metas[j]?.userId;
      if (typeof uid === 'string' && uid.trim()) {
        ids.add(uid.trim());
      } else if (typeof uid === 'number' && Number.isFinite(uid)) {
        ids.add(String(uid));
      }
    }
  }
  return ids;
};

export const resolveUserOnlineStatus = (user, onlineUserIds, fallbackStatusFn) => {
  if (
    user?.id &&
    onlineUserIds &&
    typeof onlineUserIds.has === 'function' &&
    onlineUserIds.has(user.id)
  ) {
    return { text: 'Đang trực tuyến', isOnline: true, isPresenceLive: true };
  }
  if (typeof fallbackStatusFn === 'function') {
    const fallback = fallbackStatusFn(user?.last_active) || { text: 'Ngoại tuyến', isOnline: false };
    return { ...fallback, isPresenceLive: false };
  }
  return { text: 'Ngoại tuyến', isOnline: false, isPresenceLive: false };
};

export const getChatSoundEnabled = (storage) => {
  try {
    const store = storage !== undefined
      ? storage
      : (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store || typeof store.getItem !== 'function') return true;
    const val = store.getItem(CHAT_SOUND_PREF_KEY);
    if (val === '0' || val === 'false') return false;
    return true;
  } catch {
    return true;
  }
};

export const setChatSoundEnabled = (enabled, storage) => {
  try {
    const store = storage !== undefined
      ? storage
      : (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store || typeof store.setItem !== 'function') return;
    store.setItem(CHAT_SOUND_PREF_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
};

let _sharedAudioCtx = null;

export const playChatNotificationSound = () => {
  try {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!_sharedAudioCtx) {
      _sharedAudioCtx = new AudioCtx();
    }
    const ctx = _sharedAudioCtx;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.08);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.07, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  } catch {
    // ignore autoplay / Web Audio restrictions
  }
};

export const readBlobAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh đã chọn.'));
    reader.readAsDataURL(file);
  });

export const mergeMessagesById = (existing = [], incoming = []) => {
  const byId = new Map();
  for (let i = 0; i < existing.length; i++) {
    const m = existing[i];
    if (m && m.id !== undefined && m.id !== null) {
      byId.set(m.id, m);
    }
  }
  for (let i = 0; i < incoming.length; i++) {
    const m = incoming[i];
    if (!m || m.id === undefined || m.id === null) continue;
    const prev = byId.get(m.id);
    byId.set(m.id, prev ? { ...prev, ...m } : m);
  }
  return Array.from(byId.values()).sort(
    (a, b) => toTimestampMs(a?.timestamp) - toTimestampMs(b?.timestamp)
  );
};

export const normalizeSearchText = (value) => {
  if (value === null || value === undefined) return '';
  return String(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .trim();
};

export const getClearedChatTime = (userId, storage) => {
  if (!userId) return 0;
  try {
    const store = storage !== undefined
      ? storage
      : (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store || typeof store.getItem !== 'function') return 0;
    const raw = parseInt(store.getItem(`admin_cleared_chat_${userId}`) || '0', 10);
    return Number.isFinite(raw) && raw > 0 ? raw : 0;
  } catch {
    return 0;
  }
};

const toTimestampMs = (value) => {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : 0;
};

const toLastActiveMs = (value) => {
  if (!value) return 0;
  const parsed = new Date(value).getTime();
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
};

const getLocalDayStart = (timestamp) => {
  const d = new Date(timestamp);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};

const pad2 = (n) => String(n).padStart(2, '0');

export const createMessageId = () => {
  return `MSG${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
};

export const formatChatRelativeTime = (timestamp, now = Date.now()) => {
  const ts = toTimestampMs(timestamp);
  if (!ts) return '';
  const date = new Date(ts);
  const nowDate = new Date(now);
  const dayDiff = Math.floor((getLocalDayStart(now) - getLocalDayStart(ts)) / MS_PER_DAY);

  if (dayDiff === 0) {
    return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
  }
  if (dayDiff === 1) {
    return 'Hôm qua';
  }
  if (date.getFullYear() === nowDate.getFullYear()) {
    return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}`;
  }
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${String(date.getFullYear()).slice(-2)}`;
};

export const formatChatDateDivider = (timestamp, now = Date.now()) => {
  const ts = toTimestampMs(timestamp);
  if (!ts) return '';
  const date = new Date(ts);
  const dayDiff = Math.floor((getLocalDayStart(now) - getLocalDayStart(ts)) / MS_PER_DAY);

  if (dayDiff === 0) return 'Hôm nay';
  if (dayDiff === 1) return 'Hôm qua';
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()}`;
};

export const getMessagePreviewText = (lastMessage, currentUserId) => {
  if (!lastMessage) {
    return { prefix: '', text: 'Chưa có tin nhắn' };
  }
  const { imageUrl, text } = parseChatMessageContent(lastMessage.content);
  const collapsed = String(text || '').replace(/\s+/g, ' ').trim();
  const isMine = currentUserId !== undefined && currentUserId !== null && lastMessage.senderId === currentUserId;
  let previewText = collapsed || 'Tin nhắn trống';
  if (imageUrl) {
    previewText = collapsed ? `[Hình ảnh] ${collapsed}` : '[Hình ảnh]';
  }
  return {
    prefix: isMine ? 'Bạn: ' : '',
    text: previewText,
  };
};

export const buildAdminChatThreads = ({
  usersDb = [],
  messagesDb = [],
  currentUserId,
  searchQuery = '',
  filterMode = 'all',
  getClearedTime,
}) => {
  const resolveCleared = typeof getClearedTime === 'function'
    ? (id) => {
        const val = Number(getClearedTime(id) || 0);
        return Number.isFinite(val) && val > 0 ? val : 0;
      }
    : (id) => getClearedChatTime(id);

  const clearedCache = new Map();
  const getCachedCleared = (id) => {
    if (!clearedCache.has(id)) {
      clearedCache.set(id, resolveCleared(id));
    }
    return clearedCache.get(id);
  };

  // Single-pass aggregation over messagesDb
  const statsMap = new Map();
  for (let i = 0; i < messagesDb.length; i++) {
    const m = messagesDb[i];
    if (!m) continue;
    const isSentByMe = m.senderId === currentUserId;
    const isReceivedByMe = m.receiverId === currentUserId;
    if (!isSentByMe && !isReceivedByMe) continue;

    const otherId = isSentByMe ? m.receiverId : m.senderId;
    if (!otherId || otherId === currentUserId) continue;

    const ts = toTimestampMs(m.timestamp);
    if (ts <= getCachedCleared(otherId)) continue;

    let entry = statsMap.get(otherId);
    if (!entry) {
      entry = {
        lastMessage: m,
        lastMessageTime: ts,
        unreadCount: 0,
        totalMessages: 0,
      };
      statsMap.set(otherId, entry);
    } else if (ts >= entry.lastMessageTime) {
      entry.lastMessage = m;
      entry.lastMessageTime = ts;
    }

    entry.totalMessages += 1;
    if (isReceivedByMe && !isSentByMe && !m.isRead) {
      entry.unreadCount += 1;
    }
  }

  let allThreadsCount = 0;
  let unreadThreadsCount = 0;
  let totalUnreadMessages = 0;

  const trimmedQuery = String(searchQuery || '').trim();
  const isSearchMode = trimmedQuery !== '';
  const normQuery = isSearchMode ? normalizeSearchText(trimmedQuery) : '';
  const rawQueryLower = isSearchMode ? trimmedQuery.toLowerCase() : '';

  const threads = [];
  for (let i = 0; i < usersDb.length; i++) {
    const user = usersDb[i];
    if (!user || user.id === currentUserId) continue;
    if (String(user.role || '').toLowerCase() === 'admin') continue;

    const stats = statsMap.get(user.id) || {
      lastMessage: null,
      lastMessageTime: 0,
      unreadCount: 0,
      totalMessages: 0,
    };

    if (stats.totalMessages > 0) {
      allThreadsCount += 1;
      if (stats.unreadCount > 0) {
        unreadThreadsCount += 1;
        totalUnreadMessages += stats.unreadCount;
      }
    }

    if (isSearchMode) {
      const nameNorm = normalizeSearchText(user.name);
      const phoneStr = String(user.phone || '').toLowerCase();
      const emailNorm = normalizeSearchText(user.email);
      const matched =
        nameNorm.includes(normQuery) ||
        phoneStr.includes(rawQueryLower) ||
        phoneStr.replace(/\D/g, '').includes(rawQueryLower.replace(/\D/g, '') || '__no_digits__') ||
        emailNorm.includes(normQuery);
      if (!matched) continue;
      if (filterMode === 'unread' && stats.unreadCount <= 0) continue;
    } else {
      if (stats.totalMessages <= 0) continue;
      if (filterMode === 'unread' && stats.unreadCount <= 0) continue;
    }

    threads.push({
      user,
      lastMessage: stats.lastMessage,
      lastMessageTime: stats.lastMessageTime,
      unreadCount: stats.unreadCount,
      totalMessages: stats.totalMessages,
    });
  }

  threads.sort((a, b) => {
    if (b.lastMessageTime !== a.lastMessageTime) {
      return b.lastMessageTime - a.lastMessageTime;
    }
    if (b.unreadCount !== a.unreadCount) {
      return b.unreadCount - a.unreadCount;
    }
    const activeDiff = toLastActiveMs(b.user.last_active) - toLastActiveMs(a.user.last_active);
    if (activeDiff !== 0) return activeDiff;
    return String(a.user.name || '').localeCompare(String(b.user.name || ''), 'vi');
  });

  return {
    threads,
    allThreadsCount,
    unreadThreadsCount,
    totalUnreadMessages,
  };
};

export const groupMessagesWithDividers = (messages = [], now = Date.now()) => {
  const sorted = [...messages].sort((a, b) => toTimestampMs(a?.timestamp) - toTimestampMs(b?.timestamp));
  const result = [];

  for (let i = 0; i < sorted.length; i++) {
    const msg = sorted[i];
    const prev = i > 0 ? sorted[i - 1] : null;
    const next = i < sorted.length - 1 ? sorted[i + 1] : null;

    const ts = toTimestampMs(msg?.timestamp);
    const prevTs = prev ? toTimestampMs(prev?.timestamp) : 0;
    const nextTs = next ? toTimestampMs(next?.timestamp) : 0;

    const dayKey = getLocalDayStart(ts);
    const prevDayKey = prev ? getLocalDayStart(prevTs) : -1;
    const nextDayKey = next ? getLocalDayStart(nextTs) : -1;

    const showDateDivider = !prev || dayKey !== prevDayKey;
    const samePrevGroup = Boolean(
      prev &&
      !showDateDivider &&
      prev.senderId === msg.senderId &&
      ts - prevTs <= MESSAGE_GROUP_WINDOW_MS
    );
    const sameNextGroup = Boolean(
      next &&
      dayKey === nextDayKey &&
      next.senderId === msg.senderId &&
      nextTs - ts <= MESSAGE_GROUP_WINDOW_MS
    );

    result.push({
      message: msg,
      showDateDivider,
      dateLabel: showDateDivider ? formatChatDateDivider(ts, now) : '',
      isFirstInGroup: !samePrevGroup,
      isLastInGroup: !sameNextGroup,
    });
  }

  return result;
};
