import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  ADMIN_QUICK_REPLIES,
  buildAdminChatThreads,
  buildChatMessageContent,
  CHAT_SOUND_PREF_KEY,
  createMessageId,
  extractOnlineUserIdsFromPresence,
  formatChatDateDivider,
  formatChatRelativeTime,
  getChatSoundEnabled,
  getClearedChatTime,
  getMessagePreviewText,
  groupMessagesWithDividers,
  isSafeChatImageUrl,
  mergeMessagesById,
  normalizeSearchText,
  parseChatMessageContent,
  resolveUserOnlineStatus,
  setChatSoundEnabled,
} from '../src/utils/chatInboxHelpers.js';

const ADMIN_ID = 'admin-1';

describe('1. buildAdminChatThreads sorting & aggregation', () => {
  it('sorts newest message conversation strictly to index 0 regardless of usersDb order', () => {
    const usersDb = [
      { id: 'u-old-1', name: 'Kula Lumper', phone: '0123456789', role: 'user', last_active: '2026-05-01T00:00:00Z' },
      { id: 'u-old-2', name: 'Đoàn Thành', phone: '0365317654', role: 'user', last_active: '2026-05-02T00:00:00Z' },
      { id: 'u-admin', name: 'Admin Phụ', phone: '0999999999', role: 'admin', last_active: '2026-12-19T00:00:00Z' },
      { id: 'u-latest', name: 'DUONG HOANG NHAN', phone: '0329534722', role: 'user', last_active: '2026-12-19T04:00:00Z' },
    ];
    const messagesDb = [
      { id: 'm1', senderId: 'u-old-1', receiverId: ADMIN_ID, content: 'Tin cũ 1', timestamp: 1000, isRead: true },
      { id: 'm2', senderId: 'u-old-2', receiverId: ADMIN_ID, content: 'Tin cũ 2', timestamp: 2000, isRead: true },
      { id: 'm3', senderId: 'u-admin', receiverId: ADMIN_ID, content: 'Admin note', timestamp: 999999, isRead: false },
      { id: 'm4', senderId: 'u-latest', receiverId: ADMIN_ID, content: 'Anh lên xong em book thêm', timestamp: 5000, isRead: false },
      { id: 'm5', senderId: 'u-latest', receiverId: ADMIN_ID, content: 'Vâng', timestamp: 6000, isRead: false },
    ];

    const summary = buildAdminChatThreads({
      usersDb,
      messagesDb,
      currentUserId: ADMIN_ID,
      getClearedTime: () => 0,
    });

    assert.equal(summary.allThreadsCount, 3);
    assert.equal(summary.unreadThreadsCount, 1);
    assert.equal(summary.totalUnreadMessages, 2);
    assert.deepEqual(summary.threads.map((t) => t.user.id), ['u-latest', 'u-old-2', 'u-old-1']);
    assert.equal(summary.threads[0].unreadCount, 2);
    assert.equal(summary.threads[0].lastMessage.content, 'Vâng');
  });

  it('filters unread threads while preserving global badge counts', () => {
    const usersDb = [
      { id: 'u1', name: 'User A', phone: '0111', role: 'user' },
      { id: 'u2', name: 'User B', phone: '0222', role: 'user' },
      { id: 'u3', name: 'User C', phone: '0333', role: 'user' },
    ];
    const messagesDb = [
      { id: 'm1', senderId: 'u1', receiverId: ADMIN_ID, content: 'Read newest', timestamp: 9000, isRead: true },
      { id: 'm2', senderId: 'u2', receiverId: ADMIN_ID, content: 'Unread older', timestamp: 3000, isRead: false },
      { id: 'm3', senderId: 'u3', receiverId: ADMIN_ID, content: 'Unread newer', timestamp: 7000, isRead: false },
      { id: 'm4', senderId: 'u3', receiverId: ADMIN_ID, content: 'Unread newer 2', timestamp: 7100, isRead: false },
    ];

    const summary = buildAdminChatThreads({
      usersDb,
      messagesDb,
      currentUserId: ADMIN_ID,
      filterMode: 'unread',
      getClearedTime: () => 0,
    });

    assert.equal(summary.allThreadsCount, 3);
    assert.equal(summary.unreadThreadsCount, 2);
    assert.equal(summary.totalUnreadMessages, 3);
    assert.deepEqual(summary.threads.map((t) => t.user.id), ['u3', 'u2']);
  });

  it('hides messages at or before clearedTime and resumes when newer messages arrive', () => {
    const usersDb = [
      { id: 'u1', name: 'Khách 1', phone: '0901', role: 'user' },
      { id: 'u2', name: 'Khách 2', phone: '0902', role: 'user' },
    ];
    const messagesDb = [
      { id: 'm1', senderId: 'u1', receiverId: ADMIN_ID, content: 'Old', timestamp: 1000, isRead: false },
      { id: 'm2', senderId: 'u1', receiverId: ADMIN_ID, content: 'At clear', timestamp: 2000, isRead: false },
      { id: 'm3', senderId: 'u2', receiverId: ADMIN_ID, content: 'Before clear', timestamp: 1500, isRead: false },
      { id: 'm4', senderId: 'u2', receiverId: ADMIN_ID, content: 'After clear', timestamp: 2500, isRead: false },
    ];

    const summary = buildAdminChatThreads({
      usersDb,
      messagesDb,
      currentUserId: ADMIN_ID,
      getClearedTime: () => 2000,
    });

    assert.equal(summary.allThreadsCount, 1);
    assert.equal(summary.unreadThreadsCount, 1);
    assert.equal(summary.totalUnreadMessages, 1);
    assert.equal(summary.threads[0].user.id, 'u2');
    assert.equal(summary.threads[0].lastMessage.id, 'm4');
  });

  it('supports accent-insensitive Vietnamese search and ranks active chats ahead of empty users', () => {
    const usersDb = [
      { id: 'u1', name: 'Nguyễn Văn Dũng', phone: '0973089304', email: 'dung@test.com', role: 'user' },
      { id: 'u2', name: 'Đoàn Thành', phone: '0365317654', email: 'thanh@test.com', role: 'user' },
      { id: 'u3', name: 'Đoàn Minh', phone: '0365000000', email: 'minh@test.com', role: 'user' },
    ];
    const messagesDb = [
      { id: 'm1', senderId: 'u3', receiverId: ADMIN_ID, content: 'Chào shop', timestamp: 4000, isRead: true },
    ];

    const byName = buildAdminChatThreads({
      usersDb,
      messagesDb,
      currentUserId: ADMIN_ID,
      searchQuery: 'doan',
      getClearedTime: () => 0,
    });
    assert.deepEqual(byName.threads.map((t) => t.user.id), ['u3', 'u2']);

    const byPhone = buildAdminChatThreads({
      usersDb,
      messagesDb,
      currentUserId: ADMIN_ID,
      searchQuery: '097308',
      getClearedTime: () => 0,
    });
    assert.deepEqual(byPhone.threads.map((t) => t.user.id), ['u1']);

    const byDiacriticStripped = buildAdminChatThreads({
      usersDb,
      messagesDb,
      currentUserId: ADMIN_ID,
      searchQuery: 'nguyen van dung',
      getClearedTime: () => 0,
    });
    assert.deepEqual(byDiacriticStripped.threads.map((t) => t.user.id), ['u1']);
  });
});

describe('2. Grouping, formatting, and helpers', () => {
  it('groups messages without mutating input array and inserts date dividers', () => {
    const d1 = new Date(2026, 11, 18, 10, 0).getTime();
    const d1Later = new Date(2026, 11, 18, 10, 2).getTime();
    const d1Gap = new Date(2026, 11, 18, 10, 20).getTime();
    const d2 = new Date(2026, 11, 19, 9, 5).getTime();
    const now = new Date(2026, 11, 19, 11, 0).getTime();

    const input = [
      { id: 'm4', senderId: 'u1', content: 'Today', timestamp: d2 },
      { id: 'm2', senderId: 'u1', content: 'Group 1b', timestamp: d1Later },
      { id: 'm1', senderId: 'u1', content: 'Group 1a', timestamp: d1 },
      { id: 'm3', senderId: 'u1', content: 'Group 2', timestamp: d1Gap },
    ];
    const originalOrder = input.map((m) => m.id);

    const grouped = groupMessagesWithDividers(input, now);

    assert.deepEqual(input.map((m) => m.id), originalOrder);
    assert.deepEqual(grouped.map((g) => g.message.id), ['m1', 'm2', 'm3', 'm4']);
    assert.equal(grouped[0].showDateDivider, true);
    assert.equal(grouped[0].dateLabel, 'Hôm qua');
    assert.equal(grouped[0].isFirstInGroup, true);
    assert.equal(grouped[0].isLastInGroup, false);

    assert.equal(grouped[1].showDateDivider, false);
    assert.equal(grouped[1].isFirstInGroup, false);
    assert.equal(grouped[1].isLastInGroup, true);

    assert.equal(grouped[2].showDateDivider, false);
    assert.equal(grouped[2].isFirstInGroup, true);
    assert.equal(grouped[2].isLastInGroup, true);

    assert.equal(grouped[3].showDateDivider, true);
    assert.equal(grouped[3].dateLabel, 'Hôm nay');
  });

  it('formats relative timestamps and date dividers properly', () => {
    const now = new Date(2026, 11, 19, 11, 15).getTime();
    const sameDay = new Date(2026, 11, 19, 9, 5).getTime();
    const yesterday = new Date(2026, 11, 18, 22, 30).getTime();
    const earlierSameYear = new Date(2026, 10, 27, 13, 21).getTime();
    const prevYear = new Date(2025, 11, 31, 23, 59).getTime();

    assert.equal(formatChatRelativeTime(sameDay, now), '09:05');
    assert.equal(formatChatRelativeTime(yesterday, now), 'Hôm qua');
    assert.equal(formatChatRelativeTime(earlierSameYear, now), '27/11');
    assert.equal(formatChatRelativeTime(prevYear, now), '31/12/25');
    assert.equal(formatChatDateDivider(earlierSameYear, now), '27/11/2026');
    assert.equal(formatChatRelativeTime(0, now), '');
  });

  it('creates clean previews, normalized search text, cleared timestamps, unique ids, and quick replies', () => {
    assert.deepEqual(getMessagePreviewText(null, ADMIN_ID), { prefix: '', text: 'Chưa có tin nhắn' });
    assert.deepEqual(
      getMessagePreviewText({ senderId: ADMIN_ID, content: '  Xin   chào\n bạn  ' }, ADMIN_ID),
      { prefix: 'Bạn: ', text: 'Xin chào bạn' }
    );
    assert.equal(normalizeSearchText('Đoàn Thành'), 'doan thanh');
    assert.equal(
      getClearedChatTime('u1', { getItem: (k) => (k === 'admin_cleared_chat_u1' ? '12345' : null) }),
      12345
    );
    assert.equal(getClearedChatTime('u1', null), 0);
    assert.notEqual(createMessageId(), createMessageId());
    assert.equal(ADMIN_QUICK_REPLIES.length, 5);
  });
});

describe('3. Image codec, presence, sound pref, and pagination merge', () => {
  it('validates chat image URLs strictly and rejects data/javascript/blob URLs', () => {
    assert.equal(isSafeChatImageUrl('https://cdn.shoptiengaming.com/shop-uploads/chat/2026-12/a.webp'), true);
    assert.equal(isSafeChatImageUrl('http://example.com/bill.jpg'), true);
    assert.equal(isSafeChatImageUrl('data:image/png;base64,AAAA'), false);
    assert.equal(isSafeChatImageUrl('javascript:alert(1)'), false);
    assert.equal(isSafeChatImageUrl('blob:https://shoptiengaming.com/123'), false);
    assert.equal(isSafeChatImageUrl(''), false);
  });

  it('round-trips image + caption content safely and blocks forged data URIs', () => {
    const imgUrl = 'https://cdn.shoptiengaming.com/shop-uploads/chat/2026-12/bill.webp';

    const onlyImg = buildChatMessageContent({ imageUrl: imgUrl });
    assert.deepEqual(parseChatMessageContent(onlyImg), { imageUrl: imgUrl, text: '' });
    assert.deepEqual(
      getMessagePreviewText({ senderId: 'u1', content: onlyImg }, ADMIN_ID),
      { prefix: '', text: '[Hình ảnh]' }
    );

    const imgWithCaption = buildChatMessageContent({ text: 'Em gửi bill\nnhờ anh check', imageUrl: imgUrl });
    assert.deepEqual(parseChatMessageContent(imgWithCaption), {
      imageUrl: imgUrl,
      text: 'Em gửi bill\nnhờ anh check',
    });
    assert.deepEqual(
      getMessagePreviewText({ senderId: ADMIN_ID, content: imgWithCaption }, ADMIN_ID),
      { prefix: 'Bạn: ', text: '[Hình ảnh] Em gửi bill nhờ anh check' }
    );

    const textOnly = buildChatMessageContent({ text: 'Chỉ có chữ', imageUrl: 'data:image/png;base64,AAAA' });
    assert.equal(textOnly, 'Chỉ có chữ');
    assert.deepEqual(parseChatMessageContent('[IMG]data:image/png;base64,AAAA[/IMG]\nhi'), {
      imageUrl: null,
      text: '[IMG]data:image/png;base64,AAAA[/IMG]\nhi',
    });
  });

  it('extracts online user IDs from Supabase Presence and overrides stale last_active', () => {
    const onlineSet = extractOnlineUserIdsFromPresence({
      key1: [{ userId: 'u1', role: 'user' }, { userId: 'u1', role: 'user' }],
      key2: [{ userId: 'admin-1', role: 'admin' }, { role: 'guest' }],
      bad: 'not-an-array',
    });
    assert.deepEqual([...onlineSet].sort(), ['admin-1', 'u1']);

    const live = resolveUserOnlineStatus(
      { id: 'u1', last_active: '2020-01-01T00:00:00Z' },
      onlineSet,
      () => ({ text: '99 ngày trước', isOnline: false })
    );
    assert.deepEqual(live, { text: 'Đang trực tuyến', isOnline: true, isPresenceLive: true });

    const offline = resolveUserOnlineStatus(
      { id: 'u2', last_active: '2026-12-19T00:00:00Z' },
      onlineSet,
      () => ({ text: '10 phút trước', isOnline: false })
    );
    assert.deepEqual(offline, { text: '10 phút trước', isOnline: false, isPresenceLive: false });
  });

  it('merges paginated messages without mutating inputs and persists sound pref', () => {
    const existing = [
      { id: 'm3', timestamp: 300, content: 'old 3', isRead: false },
      { id: 'm4', timestamp: 400, content: 'msg 4', isRead: true },
    ];
    const incoming = [
      { id: 'm1', timestamp: 100, content: 'msg 1', isRead: true },
      { id: 'm3', timestamp: 300, content: 'old 3', isRead: true },
      { id: 'm2', timestamp: 200, content: 'msg 2', isRead: true },
    ];
    const merged = mergeMessagesById(existing, incoming);
    assert.deepEqual(existing.map((m) => m.id), ['m3', 'm4']);
    assert.deepEqual(merged.map((m) => m.id), ['m1', 'm2', 'm3', 'm4']);
    assert.equal(merged.find((m) => m.id === 'm3').isRead, true);

    const storeData = new Map();
    const mockStorage = {
      getItem: (k) => (storeData.has(k) ? storeData.get(k) : null),
      setItem: (k, v) => storeData.set(k, String(v)),
    };
    assert.equal(getChatSoundEnabled(mockStorage), true);
    setChatSoundEnabled(false, mockStorage);
    assert.equal(storeData.get(CHAT_SOUND_PREF_KEY), '0');
    assert.equal(getChatSoundEnabled(mockStorage), false);
    setChatSoundEnabled(true, mockStorage);
    assert.equal(getChatSoundEnabled(mockStorage), true);
  });
});
