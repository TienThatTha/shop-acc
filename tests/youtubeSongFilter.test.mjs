import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  YOUTUBE_SONG_MAX_DURATION_SEC,
  YOUTUBE_SONG_MIN_AMOUNT,
  extractYouTubeVideoId,
  formatDurationMMSS,
  normalizeYouTubeUrl,
  validateYouTubeSongMetadata,
  validateYouTubeSongTitle,
} from '../src/utils/youtubeSongFilter.js';

describe('1. Constants & YouTube URL extraction', () => {
  it('enforces 5,000 VND minimum and 7 minutes (420s) max duration', () => {
    assert.equal(YOUTUBE_SONG_MIN_AMOUNT, 5000);
    assert.equal(YOUTUBE_SONG_MAX_DURATION_SEC, 420);
  });

  it('extracts valid 11-char video IDs from standard YouTube URL variants and strips playlist params', () => {
    const id = 'dQw4w9WgXcQ';
    assert.equal(extractYouTubeVideoId(`https://www.youtube.com/watch?v=${id}&list=PL123&t=42s`), id);
    assert.equal(extractYouTubeVideoId(`https://youtu.be/${id}?si=abcdef`), id);
    assert.equal(extractYouTubeVideoId(`https://music.youtube.com/watch?v=${id}`), id);
    assert.equal(extractYouTubeVideoId(`https://m.youtube.com/watch?v=${id}`), id);
    assert.equal(extractYouTubeVideoId(`https://www.youtube.com/shorts/${id}`), id);
    assert.equal(extractYouTubeVideoId(`youtube.com/watch?v=${id}`), id);
    assert.equal(normalizeYouTubeUrl(id), `https://www.youtube.com/watch?v=${id}`);
  });

  it('rejects non-YouTube URLs, random strings, and malformed IDs', () => {
    assert.equal(extractYouTubeVideoId(''), '');
    assert.equal(extractYouTubeVideoId('dQw4w9WgXcQ'), '');
    assert.equal(extractYouTubeVideoId('https://vimeo.com/123456789'), '');
    assert.equal(extractYouTubeVideoId('https://www.youtube.com/watch?v=short'), '');
    assert.equal(extractYouTubeVideoId('https://notyoutube.com/watch?v=dQw4w9WgXcQ'), '');
  });

  it('formats durations cleanly', () => {
    assert.equal(formatDurationMMSS(213), '03:33');
    assert.equal(formatDurationMMSS(420), '07:00');
    assert.equal(formatDurationMMSS(3665), '1:01:05');
  });
});

describe('2. Song title & channel moderation (accent-safe)', () => {
  it('allows normal Vietnamese and English song titles without false positives', () => {
    const safeSongs = [
      ['Người Lớn Cô Đơn - Sơn Tùng M-TP', 'Sơn Tùng M-TP Official'],
      ['Dù Cho Mai Về Sau - buitruonglinh', 'buitruonglinh'],
      ['Buổi Chiều Hôm Ấy', 'Nhạc Trẻ Hay'],
      ['Du Dương Phố Cổ', 'Lofi Chill'],
      ['Lớn Rồi Còn Khóc Nhè - Trúc Nhân', 'Trúc Nhân'],
      ['Các Bạn Trẻ Yêu Đời', 'V-Pop Channel'],
      ['Rick Astley - Never Gonna Give You Up (Official Video)', 'Rick Astley'],
    ];
    for (const [title, ch] of safeSongs) {
      const res = validateYouTubeSongTitle(title, ch);
      assert.equal(res.ok, true, `Should allow "${title}" (${ch}), got error: ${res.error}`);
    }
  });

  it('blocks profanity, 18+, earrape/troll, gambling, URLs, and phone numbers in title or channel', () => {
    const badSongs = [
      ['Địt Mẹ Cuộc Đời Remix', 'DJ Channel'],
      ['Nhạc Chế VCL 18+', 'Troll'],
      ['Earrape Bass Boosted 1000%', 'Meme'],
      ['Tiếng Rên Cực Mạnh Troll Live', 'Troll'],
      ['Quảng Cáo Kubet Tài Xỉu Nổ Hũ', 'Casino'],
      ['Bài Hát Hay', 'Link tai go88'],
      ['Nhạc Vui Liên Hệ 0912345678', 'Shop'],
      ['Xem thêm tại https://spam-site.com', 'Music'],
      ['Nhạc S.E.X cực căng', 'Channel'],
    ];
    for (const [title, ch] of badSongs) {
      const res = validateYouTubeSongTitle(title, ch);
      assert.equal(res.ok, false, `Should block "${title}" (${ch})`);
    }
  });
});

describe('3. Full metadata & 7-minute duration boundary validation', () => {
  const baseMeta = {
    videoId: 'dQw4w9WgXcQ',
    playable: true,
    title: 'Người Lớn Cô Đơn',
    channelTitle: 'Official Music',
    durationSeconds: 420,
    isLive: false,
    isFamilySafe: true,
    isAgeRestricted: false,
  };

  it('allows exact 7:00 (420s) duration and rejects 7:01 (421s)', () => {
    assert.equal(validateYouTubeSongMetadata({ ...baseMeta, durationSeconds: 420 }).ok, true);
    const over = validateYouTubeSongMetadata({ ...baseMeta, durationSeconds: 421 });
    assert.equal(over.ok, false);
    assert.match(over.error, /07:01/);
  });

  it('rejects 0s duration, livestreams, private/unplayable, and 18+ age-restricted videos', () => {
    assert.equal(validateYouTubeSongMetadata({ ...baseMeta, durationSeconds: 0 }).ok, false);
    assert.equal(validateYouTubeSongMetadata({ ...baseMeta, isLive: true }).ok, false);
    assert.equal(validateYouTubeSongMetadata({ ...baseMeta, playable: false }).ok, false);
    assert.equal(validateYouTubeSongMetadata({ ...baseMeta, isFamilySafe: false }).ok, false);
    assert.equal(validateYouTubeSongMetadata({ ...baseMeta, isAgeRestricted: true }).ok, false);
  });
});
