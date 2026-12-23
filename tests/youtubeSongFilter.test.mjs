import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  YOUTUBE_SONG_BLOCKED_ERROR,
  YOUTUBE_SONG_MAX_DURATION_SEC,
  YOUTUBE_SONG_MIN_AMOUNT,
  extractBlockedVideoIds,
  extractYouTubeVideoId,
  formatDurationMMSS,
  isYouTubeVideoBlocked,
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
      ['Tiếng đánh rắm Lo-Fi cực chill giúp bạn thư giãn sau 1 ngày dài | TruongDzVcl', 'Trường Nguyễn'],
      ['Tiếng máy cưa, tiếng cưa cây, tiếng cưa gỗ', 'Sunny Giải Trí'],
      ['Tiếng Hóc Xương Lofi Cực Chill', 'Meme Văn Hóa'],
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
      ['Nhạc Chửi Đời Cực Gắt', 'Rap'],
      ['Đậu Má Cuộc Đời', 'Channel'],
      ['Bài Hát DCM Hay Nhất', 'Music'],
      ['Cứt Trôi Sông Remix', 'Meme'],
      ['Địtttt Mẹ Mày', 'Troll'],
      ['Nhạc VCLLLL', 'DJ'],
      ['Đ*t Con Mẹ', 'Channel'],
      ['F*ck You Song', 'Artist'],
      ['ASMR Eating Sounds Relaxing', 'Food Channel'],
      ['Relaxing Sleep Music', 'JaneASMR'],
      ['Tiếng thì thầm A.S.M.R ngủ ngon', 'Chill'],
      ['Nhạc A S M R cực thư giãn', 'Channel'],
      ['Tiếng gõ phím ASMRRR', 'Creator'],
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

describe('4. Manual blocklist helpers & metadata guard', () => {
  it('extracts valid 11-char IDs from video_ids, items, blocked_videos, arrays, and sets', () => {
    const ids = extractBlockedVideoIds({
      video_ids: ['AAAAAAAAAAA', 'short'],
      items: [{ video_id: 'BBBBBBBBBBB', title: 'Song B' }],
      blocked_videos: { CCCCCCCCCCC: { title: 'Song C' } },
    });
    assert.deepEqual([...ids].sort(), ['AAAAAAAAAAA', 'BBBBBBBBBBB', 'CCCCCCCCCCC']);
    assert.equal(isYouTubeVideoBlocked('BBBBBBBBBBB', ids), true);
    assert.equal(isYouTubeVideoBlocked('ZZZZZZZZZZZ', ids), false);
    assert.equal(isYouTubeVideoBlocked('invalid', ['invalid']), false);
    assert.deepEqual([...extractBlockedVideoIds(new Set(['DDDDDDDDDDD']))], ['DDDDDDDDDDD']);
  });

  it('blocks videos present in options.blockedVideoIds with YOUTUBE_SONG_BLOCKED_ERROR', () => {
    const res = validateYouTubeSongMetadata(
      {
        videoId: 'dQw4w9WgXcQ',
        playable: true,
        title: 'Safe Song',
        channelTitle: 'Official',
        durationSeconds: 180,
        isLive: false,
        isFamilySafe: true,
        isAgeRestricted: false,
      },
      { blockedVideoIds: { video_ids: ['dQw4w9WgXcQ'] } }
    );
    assert.equal(res.ok, false);
    assert.equal(res.blocked, true);
    assert.equal(res.error, YOUTUBE_SONG_BLOCKED_ERROR);
  });
});
