import React, { useState, useEffect, useMemo, useRef } from 'react';
import QRCode from 'qrcode';
import {
  QrCode, CheckCircle2, AlertCircle, Copy, Wallet, Music2, ClipboardPaste, Download, Smartphone,
  ShieldCheck, Clock, Link as LinkIcon, RefreshCw, X, Sparkles, Volume2, Square, Lock, Unlock, Check, ChevronDown, Award
} from 'lucide-react';
import { supabase } from '../supabaseClient';
import {
  DONATE_MSG_BASE_MAX_LEN,
  getDonateMessageMaxLen,
  validateDonateAmount,
  validateDonateMessage
} from '../utils/donateFilter';
import {
  YOUTUBE_SONG_BLOCKED_ERROR,
  YOUTUBE_SONG_MAX_DURATION_SEC,
  YOUTUBE_SONG_MIN_AMOUNT,
  extractBlockedVideoIds,
  extractYouTubeVideoId,
  formatDurationMMSS,
  isYouTubeVideoBlocked
} from '../utils/youtubeSongFilter';
import {
  ANONYMOUS_DONOR_NICKNAME,
  LAST_BANK_DONOR_STORAGE_KEY,
  POPULAR_VIETQR_APPS,
  buildVietQrDeeplink,
  buildVietQrImageUrl,
  extractTikTokUsername,
  filterAndRankDonorSuggestions,
  isAnonymousUid,
  isBlockedAdminDonor,
  parseSavedBankDonor,
  resolveBankDonorIdentity,
  resolveDonatePaymentState,
  sanitizePostgrestIlikeTerm,
  serializeSavedBankDonor
} from '../utils/donatePaymentHelpers';
import { isValidTikTokHandle } from '../utils/tiktokProfileParser';

const QUICK_AMOUNTS = [10000, 20000, 50000, 100000, 200000, 500000];
const DEFAULT_VOICE_ID = 'tt_nu_vn';
const CUSTOM_VOICE_MIN_AMOUNT = 10000;
const VOICE_CATEGORIES = [
  { id: 'all', label: 'Tất cả (82)' },
  { id: 'vn', label: 'Việt Chuẩn (10)' },
  { id: 'gpt', label: 'ChatGPT AI (7)' },
  { id: 'tiktok', label: 'TikTok Hài & Hát (14)' },
  { id: 'animal', label: 'Động Vật 🐾 (8)' },
  { id: 'fun', label: 'Hài & Hiệu Ứng (20)' },
  { id: 'intl', label: 'Quốc Tế (23)' }
];
const DONATE_VOICES = [
  // 1. Việt Chuẩn (10)
  { id: 'tt_nu_vn', label: 'Chị Review Phim', badge: 'Mặc định', category: 'vn', desc: 'Nữ Web TikTok (Mặc định)', previewUrl: '/tts-previews/tt_nu_vn.mp3' },
  { id: 'hoaimy', label: 'Hoài Mỹ x1.2', badge: 'Nữ x1.2', category: 'vn', desc: 'Nữ miền Nam x1.2 dịu dàng', previewUrl: '/tts-previews/hoaimy.mp3' },
  { id: 'namminh', label: 'Nam Minh', badge: 'Nam', category: 'vn', desc: 'Nam trầm ấm rõ chữ', previewUrl: '/tts-previews/namminh.mp3' },
  { id: 'gtts', label: 'Chị Google', badge: 'Google', category: 'vn', desc: 'Kinh điển (+20%)', previewUrl: '/tts-previews/gtts.mp3' },
  { id: 'tt_nam_vn', label: 'Anh Review Phim', badge: 'TikTok VN', category: 'vn', desc: 'Giọng nam Web TikTok TTS', previewUrl: '/tts-previews/tt_nam_vn.mp3' },
  { id: 'hoaimy_hd', label: 'Hoài Mỹ HD', badge: 'AI HD', category: 'vn', desc: 'Dragon AI truyền cảm hơn', previewUrl: '/tts-previews/hoaimy_hd.mp3' },
  { id: 'harper_vn', label: 'Ngọc Hân AI', badge: 'Nữ AI', category: 'vn', desc: 'Nữ trẻ trung hiện đại', previewUrl: '/tts-previews/harper_vn.mp3' },
  { id: 'grant_vn', label: 'Minh Khôi AI', badge: 'Nam AI', category: 'vn', desc: 'Nam thanh niên năng động', previewUrl: '/tts-previews/grant_vn.mp3' },
  { id: 'grant_cskh', label: 'Tổng Đài CSKH', badge: 'Tổng đài', category: 'vn', desc: 'Chuẩn giọng CSKH Việt Nam', previewUrl: '/tts-previews/grant_cskh.mp3' },
  { id: 'grant_narrator', label: 'Nam Kể Chuyện Đêm', badge: 'Kể chuyện', category: 'vn', desc: 'Kể chuyện đêm khuya cuốn hút', previewUrl: '/tts-previews/grant_narrator.mp3' },
  // 2. ChatGPT / OpenAI Web AI (7)
  { id: 'gpt_nova', label: 'ChatGPT Nova', badge: 'OpenAI', category: 'gpt', desc: 'Nữ trẻ năng động kiểu ChatGPT', previewUrl: '/tts-previews/gpt_nova.mp3' },
  { id: 'gpt_shimmer', label: 'ChatGPT Shimmer', badge: 'OpenAI', category: 'gpt', desc: 'Nữ ấm áp nhẹ nhàng OpenAI', previewUrl: '/tts-previews/gpt_shimmer.mp3' },
  { id: 'gpt_alloy', label: 'ChatGPT Alloy', badge: 'OpenAI', category: 'gpt', desc: 'Cân bằng sắc nét kiểu ChatGPT', previewUrl: '/tts-previews/gpt_alloy.mp3' },
  { id: 'gpt_echo', label: 'ChatGPT Echo', badge: 'OpenAI', category: 'gpt', desc: 'Nam mượt mà trợ lý AI', previewUrl: '/tts-previews/gpt_echo.mp3' },
  { id: 'gpt_onyx', label: 'ChatGPT Onyx', badge: 'OpenAI', category: 'gpt', desc: 'Nam siêu trầm sang trọng', previewUrl: '/tts-previews/gpt_onyx.mp3' },
  { id: 'gpt_fable', label: 'ChatGPT Fable', badge: 'OpenAI', category: 'gpt', desc: 'Kể chuyện biểu cảm AI', previewUrl: '/tts-previews/gpt_fable.mp3' },
  { id: 'gpt_ash', label: 'ChatGPT Ash', badge: 'OpenAI', category: 'gpt', desc: 'Nam cá tính kiểu podcast', previewUrl: '/tts-previews/gpt_ash.mp3' },
  // 3. TikTok Meme & Hát (14)
  { id: 'tt_jessie', label: 'Chị TikTok Mỹ (Jessie)', badge: 'Viral', category: 'tiktok', desc: 'Giọng viral Web TikTok TTS', previewUrl: '/tts-previews/tt_jessie.mp3' },
  { id: 'tt_ghostface', label: 'Ma Mặt Nạ Ghostface', badge: 'Kinh dị', category: 'tiktok', desc: 'Giọng Scream ma mị troll live', previewUrl: '/tts-previews/tt_ghostface.mp3' },
  { id: 'tt_stitch', label: 'Quái Thú Stitch', badge: 'Hoạt hình', category: 'tiktok', desc: 'Stitch hoạt hình nhí nhố', previewUrl: '/tts-previews/tt_stitch.mp3' },
  { id: 'tt_rocket', label: 'Chồn Rocket', badge: 'Hài hước', category: 'tiktok', desc: 'Rocket Dải Ngân Hà cực lầy', previewUrl: '/tts-previews/tt_rocket.mp3' },
  { id: 'tt_c3po', label: 'Robot C-3PO', badge: 'Robot', category: 'tiktok', desc: 'Người máy Star Wars lơ lớ', previewUrl: '/tts-previews/tt_c3po.mp3' },
  { id: 'tt_chewbacca', label: 'Chewbacca Gầm Gừ', badge: 'Lầy lội', category: 'tiktok', desc: 'Quái vật gầm gừ phá phòng live', previewUrl: '/tts-previews/tt_chewbacca.mp3' },
  { id: 'tt_grinch', label: 'Yêu Tinh Grinch', badge: 'Quái dị', category: 'tiktok', desc: 'Tinh quái hợp câu troll', previewUrl: '/tts-previews/tt_grinch.mp3' },
  { id: 'tt_opera', label: 'Hát Opera Alto', badge: 'Hát 🎵', category: 'tiktok', desc: 'Hát lời donate kiểu opera', previewUrl: '/tts-previews/tt_opera.mp3' },
  { id: 'tt_lobby', label: 'Hát Nhạc Nền', badge: 'Hát 🎵', category: 'tiktok', desc: 'Hát lời nhắn trên beat vui', previewUrl: '/tts-previews/tt_lobby.mp3' },
  { id: 'tt_silly_sing', label: 'Hát Tấu Hài', badge: 'Hát 🎵', category: 'tiktok', desc: 'Hát câu donate cực bựa', previewUrl: '/tts-previews/tt_silly_sing.mp3' },
  { id: 'tt_funny', label: 'Gã Hề TikTok', badge: 'Hề 🤡', category: 'tiktok', desc: 'Giọng gã hề nhây bựa cực hài', previewUrl: '/tts-previews/tt_funny.mp3' },
  { id: 'tt_wizard', label: 'Phù Thủy Già', badge: 'Phù thủy 🧙', category: 'tiktok', desc: 'Pháp sư già bí ẩn pha trò', previewUrl: '/tts-previews/tt_wizard.mp3' },
  { id: 'tt_glorious', label: 'Hát Hùng Tráng', badge: 'Hát 🎵', category: 'tiktok', desc: 'Hát kiểu dàn đồng ca hoành tráng', previewUrl: '/tts-previews/tt_glorious.mp3' },
  { id: 'tt_disney', label: 'Hát Nhạc Kịch Disney', badge: 'Hát 🎵', category: 'tiktok', desc: 'Hát điệu nhạc kịch vui nhộn', previewUrl: '/tts-previews/tt_disney.mp3' },
  // 4. Giọng Động Vật (8)
  { id: 'animal_lion', label: 'Sư Tử / Hổ Gầm Gừ', badge: 'Gầm 🦁', category: 'animal', desc: 'Gầm gừ uy lực chúa sơn lâm phá live', previewUrl: '/tts-previews/animal_lion.mp3' },
  { id: 'animal_dog', label: 'Chó Sủa Gâu Gâu', badge: 'Gâu 🐶', category: 'animal', desc: 'Sủa gâu gâu ẳng ẳng theo nhịp lời nhắn', previewUrl: '/tts-previews/animal_dog.mp3' },
  { id: 'animal_cat', label: 'Mèo Kêu Meo Meo', badge: 'Meo 🐱', category: 'animal', desc: 'Meo meo nũng nịu gừ gừ cực cưng', previewUrl: '/tts-previews/animal_cat.mp3' },
  { id: 'animal_duck', label: 'Vịt Cạp Cạp', badge: 'Quạc 🦆', category: 'animal', desc: 'Quạc quạc cạp cạp tấu hài cực lầy', previewUrl: '/tts-previews/animal_duck.mp3' },
  { id: 'animal_goat', label: 'Dê Kêu Be Be', badge: 'Bêê 🐐', category: 'animal', desc: 'Be be bêêê hét toáng phòng live siêu hài', previewUrl: '/tts-previews/animal_goat.mp3' },
  { id: 'animal_rooster', label: 'Gà Gáy Ò Ó O', badge: 'Gà 🐓', category: 'animal', desc: 'Ò ó o cục ta cục tác đánh thức phòng live', previewUrl: '/tts-previews/animal_rooster.mp3' },
  { id: 'animal_pig', label: 'Heo Kêu Ụt Ịt', badge: 'Heo 🐷', category: 'animal', desc: 'Ụt ịt éc éc troll chủ live cười xỉu', previewUrl: '/tts-previews/animal_pig.mp3' },
  { id: 'animal_frog', label: 'Ếch Kêu Ộp Ộp', badge: 'Ếch 🐸', category: 'animal', desc: 'Ộp ộp ọt ẹt cực bựa kiểu đầm lầy', previewUrl: '/tts-previews/animal_frog.mp3' },
  // 5. Hài, Biểu Cảm & Hiệu Ứng (20)
  { id: 'fx_chipmunk', label: 'Sóc Chuột Chipmunk', badge: 'Sóc 🐿️', category: 'fun', desc: 'Việt chuẩn biến giọng Minion', previewUrl: '/tts-previews/fx_chipmunk.mp3' },
  { id: 'fx_megaphone', label: 'Loa Phường / Bộ Đàm', badge: 'Loa 📢', category: 'fun', desc: 'Rè rè kiểu loa phường Việt', previewUrl: '/tts-previews/fx_megaphone.mp3' },
  { id: 'fx_fan', label: 'Nói Qua Cánh Quạt', badge: 'Quạt 🌀', category: 'fun', desc: 'Rung giọng cánh quạt tuổi thơ', previewUrl: '/tts-previews/fx_fan.mp3' },
  { id: 'fx_robot', label: 'Robot Biến Hình', badge: 'Robot 🤖', category: 'fun', desc: 'Người máy điện tử tiếng Việt', previewUrl: '/tts-previews/fx_robot.mp3' },
  { id: 'fx_god', label: 'Thượng Đế Phán', badge: 'Thần 🏛️', category: 'fun', desc: 'Vang vọng hang động uy nghiêm', previewUrl: '/tts-previews/fx_god.mp3' },
  { id: 'fx_demon', label: 'Ác Quỷ Khổng Lồ', badge: 'Quỷ 👹', category: 'fun', desc: 'Trầm gầm gừ tiếng Việt chuẩn', previewUrl: '/tts-previews/fx_demon.mp3' },
  { id: 'davis_funny', label: 'Anh Tây Tấu Hài', badge: 'Hài 😂', category: 'fun', desc: 'Pha trò cực nhây chính chủ Azure', previewUrl: '/tts-previews/davis_funny.mp3' },
  { id: 'nancy_funny', label: 'Chị Tây Tấu Hài', badge: 'Hài 🤣', category: 'fun', desc: 'Nữ pha trò cười cợt cực vui', previewUrl: '/tts-previews/nancy_funny.mp3' },
  { id: 'nancy_shy', label: 'Cô Gái Ngại Ngùng', badge: 'E thẹn 🙈', category: 'fun', desc: 'E thẹn bẽn lẽn siêu dễ thương', previewUrl: '/tts-previews/nancy_shy.mp3' },
  { id: 'loli_angry', label: 'Bé Anime Dỗi Hờn', badge: 'Cọc 😡', category: 'fun', desc: 'Em bé nổi cáu nói tiếng Việt', previewUrl: '/tts-previews/loli_angry.mp3' },
  { id: 'loli_sad', label: 'Bé Anime Khóc Nhè', badge: 'Khóc 😭', category: 'fun', desc: 'Mếu máo khóc nhè vừa thương vừa hài', previewUrl: '/tts-previews/loli_sad.mp3' },
  { id: 'phoebe_sad', label: 'Cô Gái Sầu Đời', badge: 'Drama 🥺', category: 'fun', desc: 'Drama sầu thảm chia tay người yêu', previewUrl: '/tts-previews/phoebe_sad.mp3' },
  { id: 'derek_hype', label: 'Nam Quẩy Cực Sung', badge: 'Quẩy 📣', category: 'fun', desc: 'Phấn khích hò reo khuấy động live', previewUrl: '/tts-previews/derek_hype.mp3' },
  { id: 'xiaoxiao_poem', label: 'Ngâm Thơ Cổ Điển', badge: 'Ngâm thơ 📜', category: 'fun', desc: 'Đọc donate như đang ngâm thơ', previewUrl: '/tts-previews/xiaoxiao_poem.mp3' },
  { id: 'chibi_cn', label: 'Bé Gái Chibi Tiểu Học', badge: 'Chibi 👧', category: 'fun', desc: 'Bé tiểu học trong trẻo đáng yêu', previewUrl: '/tts-previews/chibi_cn.mp3' },
  { id: 'be_cute', label: 'Bé Cưng', badge: 'Cute', category: 'fun', desc: 'Nhí nhảnh (+40Hz)', previewUrl: '/tts-previews/be_cute.mp3' },
  { id: 'tram_ngau', label: 'Trầm Bá Đạo', badge: 'Boss', category: 'fun', desc: 'Uy lực (-28Hz)', previewUrl: '/tts-previews/tram_ngau.mp3' },
  { id: 'xiaoyou_loli', label: 'Bé Anime', badge: 'Anime', category: 'fun', desc: 'Em bé anime siêu cưng', previewUrl: '/tts-previews/xiaoyou_loli.mp3' },
  { id: 'rap_nhanh', label: 'Đọc Rap Cấp Tốc', badge: 'Tốc độ', category: 'fun', desc: 'Bắn chữ siêu nhanh (+38%)', previewUrl: '/tts-previews/rap_nhanh.mp3' },
  { id: 'ba_lao', label: 'Kể Chuyện Ma', badge: 'Kinh dị', category: 'fun', desc: 'Siêu chậm (-20%) & trầm (-35Hz)', previewUrl: '/tts-previews/ba_lao.mp3' },
  // 5. Quốc Tế Nói Tiếng Việt (23)
  { id: 'ava_tay', label: 'Chị Tây Mỹ (Ava)', badge: 'Mỹ 🇺🇸', category: 'intl', desc: 'Ava nói Việt đáng yêu', previewUrl: '/tts-previews/ava_tay.mp3' },
  { id: 'andrew_us', label: 'Anh Tây Mỹ (Andrew)', badge: 'Mỹ 🇺🇸', category: 'intl', desc: 'Andrew ấm áp duyên dáng', previewUrl: '/tts-previews/andrew_us.mp3' },
  { id: 'ada_uk', label: 'Quý Cô Anh (Ada)', badge: 'Anh 🇬🇧', category: 'intl', desc: 'Nữ Anh quý tộc sang trọng', previewUrl: '/tts-previews/ada_uk.mp3' },
  { id: 'ryan_uk', label: 'Quý Ông Anh (Ryan)', badge: 'Anh 🇬🇧', category: 'intl', desc: 'Nam Anh lịch lãm chuẩn men', previewUrl: '/tts-previews/ryan_uk.mp3' },
  { id: 'nanami_jp', label: 'Waifu Nhật (Nanami)', badge: 'Nhật 🇯🇵', category: 'intl', desc: 'Nanami ngọt ngào anime', previewUrl: '/tts-previews/nanami_jp.mp3' },
  { id: 'masaru_jp', label: 'Senpai Nhật (Masaru)', badge: 'Nhật 🇯🇵', category: 'intl', desc: 'Masaru trầm ấm cực ngầu', previewUrl: '/tts-previews/masaru_jp.mp3' },
  { id: 'sunhi_kr', label: 'Unnie Hàn Quốc', badge: 'Hàn 🇰🇷', category: 'intl', desc: 'SunHi kiểu K-Drama', previewUrl: '/tts-previews/sunhi_kr.mp3' },
  { id: 'hyunsu_kr', label: 'Oppa Hàn Quốc', badge: 'Hàn 🇰🇷', category: 'intl', desc: 'Hyunsu nhẹ nhàng cuốn hút', previewUrl: '/tts-previews/hyunsu_kr.mp3' },
  { id: 'xiaoxiao_cn', label: 'Tỷ Tỷ Trung Hoa', badge: 'Trung 🇨🇳', category: 'intl', desc: 'Xiaoxiao dịu ngọt êm tai', previewUrl: '/tts-previews/xiaoxiao_cn.mp3' },
  { id: 'yunfan_cn', label: 'Nam Thần Trung Hoa', badge: 'Trung 🇨🇳', category: 'intl', desc: 'Yunfan trầm lãng tử', previewUrl: '/tts-previews/yunfan_cn.mp3' },
  { id: 'hsiaochen_tw', label: 'Em Gái Đài Loan', badge: 'Đài 🇹🇼', category: 'intl', desc: 'HsiaoChen nhỏ nhẹ dễ thương', previewUrl: '/tts-previews/hsiaochen_tw.mp3' },
  { id: 'premwadee_th', label: 'Chị Đẹp Thái Lan', badge: 'Thái 🇹🇭', category: 'intl', desc: 'Premwadee ngân nga duyên', previewUrl: '/tts-previews/premwadee_th.mp3' },
  { id: 'pattara_th', label: 'Anh Trai Thái Lan', badge: 'Thái 🇹🇭', category: 'intl', desc: 'Pattara đọc Việt siêu hài', previewUrl: '/tts-previews/pattara_th.mp3' },
  { id: 'vivienne_fr', label: 'Nàng Thơ Pháp', badge: 'Pháp 🇫🇷', category: 'intl', desc: 'Vivienne sang chảnh Pháp', previewUrl: '/tts-previews/vivienne_fr.mp3' },
  { id: 'remy_fr', label: 'Quý Ông Pháp', badge: 'Pháp 🇫🇷', category: 'intl', desc: 'Remy lãng mạn đầy cảm xúc', previewUrl: '/tts-previews/remy_fr.mp3' },
  { id: 'seraphina_de', label: 'Quý Cô Đức', badge: 'Đức 🇩🇪', category: 'intl', desc: 'Seraphina cá tính sắc sảo', previewUrl: '/tts-previews/seraphina_de.mp3' },
  { id: 'ximena_es', label: 'Cô Nàng Tây Ban Nha', badge: 'TBN 🇪🇸', category: 'intl', desc: 'Ximena sôi nổi cực cuốn', previewUrl: '/tts-previews/ximena_es.mp3' },
  { id: 'arjun_in', label: 'Anh Trai Ấn Độ', badge: 'Ấn Độ 🇮🇳', category: 'intl', desc: 'Arjun đọc Việt siêu giải trí', previewUrl: '/tts-previews/arjun_in.mp3' },
  { id: 'hamed_dubai', label: 'Đại Gia Dubai', badge: 'Dubai 🇦🇪', category: 'intl', desc: 'Giọng đại gia Ả Rập cực hợp nạp to', previewUrl: '/tts-previews/hamed_dubai.mp3' },
  { id: 'giuseppe_it', label: 'Bố Già Mafia Ý', badge: 'Ý 🇮🇹', category: 'intl', desc: 'Đàn anh nước Ý trầm ấm cực chất', previewUrl: '/tts-previews/giuseppe_it.mp3' },
  { id: 'ahmet_tr', label: 'Thánh Rắc Muối Thổ', badge: 'Thổ 🇹🇷', category: 'intl', desc: 'Anh trai Thổ Nhĩ Kỳ siêu giải trí', previewUrl: '/tts-previews/ahmet_tr.mp3' },
  { id: 'perla_hk', label: 'Chị Đại Hồng Kông TVB', badge: 'HK 🇭🇰', category: 'intl', desc: 'Giọng phim TVB Hồng Kông cực ngầu', previewUrl: '/tts-previews/perla_hk.mp3' },
  { id: 'thalita_br', label: 'Cô Nàng Samba Brazil', badge: 'Brazil 🇧🇷', category: 'intl', desc: 'Brazil sôi nổi nói Việt vui tai', previewUrl: '/tts-previews/thalita_br.mp3' }
];
const BANK_NAMES = {
  '970416': 'ACB (Ngân hàng Á Châu)',
  '970452': 'KienlongBank (KLB)',
  '970436': 'Vietcombank',
  '970422': 'MBBank',
  '970415': 'VietinBank',
  '970418': 'BIDV',
  '970407': 'Techcombank',
  '970423': 'TPBank',
  '970432': 'VPBank'
};

const formatVND = (val) => `${new Intl.NumberFormat('vi-VN').format(Number(val) || 0)}đ`;

const YouTubeLogo = ({ className = 'w-8 h-[22px]' }) => (
  <svg
    viewBox="0 0 28 20"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={`shrink-0 ${className}`}
  >
    <path
      d="M27.42 3.12a3.52 3.52 0 0 0-2.48-2.49C22.75 0 14 0 14 0S5.25 0 3.06.63A3.52 3.52 0 0 0 .58 3.12C0 5.33 0 10 0 10s0 4.67.58 6.88a3.52 3.52 0 0 0 2.48 2.49C5.25 20 14 20 14 20s8.75 0 10.94-.63a3.52 3.52 0 0 0 2.48-2.49C28 14.67 28 10 28 10s0-4.67-.58-6.88Z"
      fill="#FF0000"
    />
    <path d="M11.2 14.28 18.48 10 11.2 5.72v8.56Z" fill="#FFFFFF" />
  </svg>
);

const fallbackAvatarSvg = (seed) =>
  `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(seed || 'donor')}`;

const sanitizePublicAvatarUrl = (rawUrl) => {
  const u = String(rawUrl || '').trim();
  if (!u || !/^https?:\/\//i.test(u)) return '';
  if (u.includes('api.dicebear.com') || u.includes('ui-avatars.com')) return '';
  const m = u.match(/[?&]x-expires=(\d+)/);
  if (m) {
    const exp = Number(m[1]);
    if (Number.isFinite(exp) && Date.now() / 1000 >= exp) return '';
  }
  return u;
};

const DonateLiveScreen = ({
  renderNavbar,
  renderFooter,
  currentUser,
  isTikTokLinked,
  bossPlayerSummary,
  showToast,
  copyToClipboard,
  setCurrentView,
  onWalletDonateSuccess
}) => {
  const linkedUid = useMemo(() => {
    const raw = (bossPlayerSummary?.user_id || currentUser?.linked_game_id || '').trim().toLowerCase().replace(/^@/, '');
    if (raw && !raw.startsWith('discord_') && isTikTokLinked && !isBlockedAdminDonor(raw, bossPlayerSummary?.nickname)) {
      return raw;
    }
    return '';
  }, [bossPlayerSummary?.user_id, bossPlayerSummary?.nickname, currentUser?.linked_game_id, isTikTokLinked]);

  const [mobileTab, setMobileTab] = useState('donate'); // 'donate' | 'board'
  const [preferredMethod, setPreferredMethod] = useState('auto'); // 'auto' | 'wallet' | 'qr'
  const [tiktokInput, setTiktokInput] = useState('');
  const [knownDonors, setKnownDonors] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [selectedDonor, setSelectedDonor] = useState(null);
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [anonymousName, setAnonymousName] = useState('');
  const [extractedLinkHint, setExtractedLinkHint] = useState('');
  const [shortUrlWarning, setShortUrlWarning] = useState(false);
  const [hasSearchedLookup, setHasSearchedLookup] = useState(false);
  const [submittedDonorNick, setSubmittedDonorNick] = useState('');

  const [amountInput, setAmountInput] = useState('50000');
  const [messageInput, setMessageInput] = useState('');
  const [isYoutubeEnabled, setIsYoutubeEnabled] = useState(false);
  const [youtubeInput, setYoutubeInput] = useState('');
  const [youtubeStatus, setYoutubeStatus] = useState('idle'); // 'idle' | 'checking' | 'valid' | 'invalid'
  const [youtubeInfo, setYoutubeInfo] = useState(null);
  const [youtubePreview, setYoutubePreview] = useState(null);
  const [youtubeError, setYoutubeError] = useState('');
  const [blockedYoutubeIds, setBlockedYoutubeIds] = useState(() => new Set());
  const blockedYoutubeIdsRef = useRef(blockedYoutubeIds);
  const prevBlockedYoutubeIdsRef = useRef(blockedYoutubeIds);
  const [youtubeRecheckNonce, setYoutubeRecheckNonce] = useState(0);
  const [selectedVoice, setSelectedVoice] = useState('tt_nu_vn');
  const [isCustomVoiceEnabled, setIsCustomVoiceEnabled] = useState(false);
  const [voiceCategory, setVoiceCategory] = useState('all');
  const [voiceSearch, setVoiceSearch] = useState('');
  const [playingVoiceId, setPlayingVoiceId] = useState(null);
  const previewAudioRef = useRef(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [payosData, setPayosData] = useState(null);
  const [payosTimeLeft, setPayosTimeLeft] = useState(600);
  const [isSavingQr, setIsSavingQr] = useState(false);
  const [localQrPngUrl, setLocalQrPngUrl] = useState('');
  const [failedBankLogos, setFailedBankLogos] = useState({});
  const [donateSuccessData, setDonateSuccessData] = useState(null);

  const [boardState, setBoardState] = useState({
    season_label: 'Top 5 Ủng Hộ',
    top_donators: [],
    recent_donations: []
  });

  const lookupCacheRef = useRef(new Map());
  const tiktokProfileCacheRef = useRef(new Map());
  const immediateLookupRef = useRef(false);
  const tiktokInputRef = useRef(null);
  const hasRestoredDonorRef = useRef(false);

  const saveLastDonorToStorage = (payload) => {
    try {
      const serialized = serializeSavedBankDonor(payload);
      if (serialized) {
        window.localStorage.setItem(LAST_BANK_DONOR_STORAGE_KEY, serialized);
      }
    } catch { /* ignore storage quota/privacy mode */ }
  };

  const lookupTikTokProfileLive = async (rawQuery) => {
    const key = String(rawQuery || '').trim().toLowerCase();
    if (!key) return null;
    if (tiktokProfileCacheRef.current.has(key)) {
      return tiktokProfileCacheRef.current.get(key);
    }
    try {
      const resp = await fetch('/api/tiktok-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: rawQuery }),
      });
      if (!resp.ok) return null;
      const ct = resp.headers.get('content-type') || '';
      if (!ct.includes('application/json')) return null;
      const data = await resp.json();
      const profile =
        data?.found && data?.profile?.user_id && !isBlockedAdminDonor(data.profile.user_id, data.profile.nickname)
          ? {
              user_id: String(data.profile.user_id).trim(),
              nickname: String(data.profile.nickname || data.profile.user_id).trim(),
              avatar_url: String(data.profile.avatar_url || '').trim(),
              fromTikTok: true,
            }
          : null;
      if (tiktokProfileCacheRef.current.size >= 60) {
        const oldestKey = tiktokProfileCacheRef.current.keys().next().value;
        if (oldestKey !== undefined) tiktokProfileCacheRef.current.delete(oldestKey);
      }
      tiktokProfileCacheRef.current.set(key, profile);
      return profile;
    } catch {
      return null;
    }
  };

  const handleSelectSuggestion = (p) => {
    setSelectedDonor(p);
    setSuggestions([]);
    saveLastDonorToStorage({
      mode: 'tiktok',
      user_id: p.user_id,
      nickname: p.nickname,
      avatar_url: p.avatar_url,
    });
    if (!sanitizePublicAvatarUrl(p?.avatar_url) && isValidTikTokHandle(p?.user_id)) {
      lookupTikTokProfileLive(p.user_id).then((profile) => {
        const freshAv = sanitizePublicAvatarUrl(profile?.avatar_url);
        if (!freshAv) return;
        saveLastDonorToStorage({
          mode: 'tiktok',
          user_id: p.user_id,
          nickname: profile.nickname || p.nickname,
          avatar_url: freshAv,
        });
        setSelectedDonor((cur) =>
          cur && String(cur.user_id || '').toLowerCase() === String(p.user_id || '').toLowerCase()
            ? { ...cur, avatar_url: freshAv }
            : cur
        );
      });
    }
  };

  const handleQuickPaste = async () => {
    try {
      if (!navigator?.clipboard?.readText) {
        tiktokInputRef.current?.focus();
        showToast('Nhấn giữ vào ô nhập rồi chọn Dán nhé!', 'info');
        return;
      }
      const text = String(await navigator.clipboard.readText() || '').trim();
      if (!text) {
        showToast('Bộ nhớ tạm đang trống, hãy copy link hoặc @ID TikTok trước nhé!', 'error');
        tiktokInputRef.current?.focus();
        return;
      }
      handleTiktokInputChange(text);
      tiktokInputRef.current?.blur();
    } catch {
      tiktokInputRef.current?.focus();
      showToast('Nhấn giữ vào ô nhập rồi chọn Dán nhé!', 'info');
    }
  };

  const latestConfirmCtxRef = useRef({
    amount: 0,
    nickname: '',
    message: '',
    songTitle: '',
    showToast: null
  });

  blockedYoutubeIdsRef.current = blockedYoutubeIds;

  useEffect(() => {
    let active = true;
    const applyBlocked = (val) => {
      if (!active) return;
      setBlockedYoutubeIds(extractBlockedVideoIds(val));
    };

    supabase
      .from('site_config')
      .select('value')
      .eq('id', 'youtube_blocked_songs')
      .maybeSingle()
      .then(({ data }) => {
        if (active && data?.value) applyBlocked(data.value);
      })
      .catch(() => {});

    const ch = supabase
      .channel('youtube-blocked-songs-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'site_config', filter: 'id=eq.youtube_blocked_songs' },
        (payload) => applyBlocked(payload?.new?.value)
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(ch);
    };
  }, []);

  useEffect(() => {
    const raw = youtubeInput.trim();
    if (!raw) {
      setYoutubeStatus('idle');
      setYoutubeInfo(null);
      setYoutubePreview(null);
      setYoutubeError('');
      return undefined;
    }

    const vid = extractYouTubeVideoId(raw);
    if (!vid) {
      setYoutubeStatus('invalid');
      setYoutubeInfo(null);
      setYoutubePreview(null);
      setYoutubeError('Link YouTube không hợp lệ. Vui lòng dán link youtube.com hoặc youtu.be.');
      return undefined;
    }

    if (isYouTubeVideoBlocked(vid, blockedYoutubeIdsRef.current)) {
      setYoutubeStatus('invalid');
      setYoutubeInfo(null);
      setYoutubePreview(null);
      setYoutubeError(YOUTUBE_SONG_BLOCKED_ERROR);
      return undefined;
    }

    let cancelled = false;
    setYoutubeStatus('checking');
    setYoutubeInfo(null);
    setYoutubePreview({
      videoId: vid,
      thumbnailUrl: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
      title: '',
      channelTitle: '',
      durationText: ''
    });
    setYoutubeError('');

    const timer = setTimeout(async () => {
      try {
        let result = null;
        try {
          const resp = await fetch('/api/youtube-check', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: raw })
          });
          if (resp.ok) {
            const ct = resp.headers.get('content-type') || '';
            if (ct.includes('application/json')) {
              result = await resp.json();
            }
          }
        } catch {
          result = null;
        }

        if (!result) {
          const { data, error } = await supabase.functions.invoke('payos-create-payment', {
            body: { purpose: 'youtube_preview', youtubeUrl: raw }
          });
          if (!error && data && typeof data === 'object') {
            result = data;
          }
        }

        if (cancelled) return;
        if (result?.ok) {
          setYoutubeStatus('valid');
          setYoutubeInfo(result);
          setYoutubePreview(result);
          setYoutubeError('');
        } else {
          setYoutubeStatus('invalid');
          setYoutubeInfo(null);
          setYoutubePreview(result?.preview || null);
          setYoutubeError(result?.error || 'Không thể kiểm tra video YouTube lúc này. Vui lòng thử lại.');
        }
      } catch {
        if (!cancelled) {
          setYoutubeStatus('invalid');
          setYoutubeInfo(null);
          setYoutubePreview(null);
          setYoutubeError('Lỗi kết nối khi kiểm tra link YouTube. Vui lòng thử lại.');
        }
      }
    }, 500);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [youtubeInput, youtubeRecheckNonce]);

  useEffect(() => {
    const prevBlocked = prevBlockedYoutubeIdsRef.current;
    prevBlockedYoutubeIdsRef.current = blockedYoutubeIds;
    const vid = extractYouTubeVideoId(youtubeInput.trim());
    if (!vid) return;
    if (isYouTubeVideoBlocked(vid, blockedYoutubeIds)) {
      setYoutubeStatus('invalid');
      setYoutubeInfo(null);
      setYoutubePreview(null);
      setYoutubeError(YOUTUBE_SONG_BLOCKED_ERROR);
    } else if (prevBlocked.has(vid)) {
      setYoutubeRecheckNonce((n) => n + 1);
    }
  }, [blockedYoutubeIds, youtubeInput]);

  useEffect(() => {
    return () => {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
        previewAudioRef.current = null;
      }
    };
  }, []);

  const handlePreviewVoice = (e, voice) => {
    e.stopPropagation();
    setSelectedVoice(voice.id);
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current = null;
    }
    if (playingVoiceId === voice.id) {
      setPlayingVoiceId(null);
      return;
    }
    const audio = new Audio(voice.previewUrl);
    previewAudioRef.current = audio;
    setPlayingVoiceId(voice.id);
    audio.onended = () => {
      if (previewAudioRef.current === audio) previewAudioRef.current = null;
      setPlayingVoiceId((cur) => (cur === voice.id ? null : cur));
    };
    audio.onerror = () => {
      if (previewAudioRef.current === audio) previewAudioRef.current = null;
      setPlayingVoiceId(null);
      showToast('Không thể phát file mẫu lúc này.', 'error');
    };
    audio.play().catch(() => {
      setPlayingVoiceId(null);
    });
  };

  useEffect(() => {
    if (!linkedUid || isBlockedAdminDonor(linkedUid, bossPlayerSummary?.nickname)) return;
    setSelectedDonor({
      user_id: linkedUid,
      nickname: bossPlayerSummary?.nickname || linkedUid,
      avatar_url: bossPlayerSummary?.avatar_url || fallbackAvatarSvg(linkedUid),
      verified: true
    });
  }, [linkedUid, bossPlayerSummary?.nickname, bossPlayerSummary?.avatar_url]);

  useEffect(() => {
    if (linkedUid || hasRestoredDonorRef.current) return;
    hasRestoredDonorRef.current = true;
    let saved = null;
    try {
      saved = parseSavedBankDonor(window.localStorage.getItem(LAST_BANK_DONOR_STORAGE_KEY));
    } catch {
      saved = null;
    }
    if (!saved) return;
    if (saved.mode === 'anonymous') {
      setIsAnonymous(true);
      setAnonymousName(saved.anonymousName);
      return;
    }
    setSelectedDonor({
      user_id: saved.user_id,
      nickname: saved.nickname,
      avatar_url: saved.avatar_url || fallbackAvatarSvg(saved.user_id),
    });
    if (!sanitizePublicAvatarUrl(saved.avatar_url) && isValidTikTokHandle(saved.user_id)) {
      fetch('/api/tiktok-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: saved.user_id }),
      })
        .then((resp) => (resp.ok && (resp.headers.get('content-type') || '').includes('application/json') ? resp.json() : null))
        .then((data) => {
          const freshAv = sanitizePublicAvatarUrl(data?.profile?.avatar_url);
          if (!data?.found || !freshAv) return;
          const freshNick = String(data.profile.nickname || saved.nickname).trim();
          saveLastDonorToStorage({ mode: 'tiktok', user_id: saved.user_id, nickname: freshNick, avatar_url: freshAv });
          setSelectedDonor((cur) =>
            cur && String(cur.user_id || '').toLowerCase() === saved.user_id.toLowerCase()
              ? { ...cur, nickname: freshNick, avatar_url: freshAv }
              : cur
          );
        })
        .catch(() => {});
    }
  }, [linkedUid]);

  const parsedTiktokInput = useMemo(() => extractTikTokUsername(tiktokInput), [tiktokInput]);

  const handleTiktokInputChange = (val) => {
    const parsed = extractTikTokUsername(val);
    if (parsed.extractedFromUrl) {
      immediateLookupRef.current = true;
      setTiktokInput(`@${parsed.display}`);
      setExtractedLinkHint(`@${parsed.display}`);
      setShortUrlWarning(false);
    } else {
      immediateLookupRef.current = false;
      setTiktokInput(val);
      setExtractedLinkHint('');
      setShortUrlWarning(parsed.isShortUrl);
    }
    setHasSearchedLookup(false);
  };

  useEffect(() => {
    if (isAnonymous || linkedUid || selectedDonor) {
      setSuggestions([]);
      setIsLookingUp(false);
      return undefined;
    }
    if (parsedTiktokInput.isShortUrl) {
      const shortUrl = tiktokInput.trim();
      let cancelled = false;
      setSuggestions([]);
      setIsLookingUp(true);
      lookupTikTokProfileLive(shortUrl).then((profile) => {
        if (cancelled) return;
        setIsLookingUp(false);
        if (profile && profile.user_id) {
          setTiktokInput(`@${profile.user_id}`);
          setExtractedLinkHint(`@${profile.user_id}`);
          setShortUrlWarning(false);
          setSelectedDonor(profile);
          setSuggestions([]);
          saveLastDonorToStorage({
            mode: 'tiktok',
            user_id: profile.user_id,
            nickname: profile.nickname,
            avatar_url: profile.avatar_url,
          });
        }
      });
      return () => {
        cancelled = true;
      };
    }
    const raw = parsedTiktokInput.uid.trim();
    if (raw.length < 2) {
      setSuggestions([]);
      setIsLookingUp(false);
      setHasSearchedLookup(false);
      return undefined;
    }
    if (isBlockedAdminDonor(raw, parsedTiktokInput.display)) {
      setSuggestions([]);
      setIsLookingUp(false);
      setHasSearchedLookup(true);
      return undefined;
    }

    const localMatches = filterAndRankDonorSuggestions(knownDonors, raw, 6);
    if (localMatches.length > 0) {
      setSuggestions(localMatches.map((r) => ({ ...r, avatar_url: r.avatar_url || fallbackAvatarSvg(r.user_id) })));
    }

    if (lookupCacheRef.current.has(raw)) {
      const merged = filterAndRankDonorSuggestions(
        [...knownDonors, ...lookupCacheRef.current.get(raw)],
        raw,
        6
      );
      setSuggestions(merged.map((r) => ({ ...r, avatar_url: r.avatar_url || fallbackAvatarSvg(r.user_id) })));
      setIsLookingUp(false);
      setHasSearchedLookup(true);
      return undefined;
    }

    const escaped = sanitizePostgrestIlikeTerm(raw);
    if (!escaped) {
      setIsLookingUp(false);
      setHasSearchedLookup(true);
      return undefined;
    }

    let cancelled = false;
    setIsLookingUp(true);
    const delayMs = immediateLookupRef.current ? 0 : 200;
    immediateLookupRef.current = false;

    const timer = setTimeout(async () => {
      try {
        const [prefixRes, subRes] = await Promise.all([
          supabase
            .from('game_players')
            .select('user_id, nickname, avatar_url')
            .not('user_id', 'ilike', 'discord_%')
            .ilike('user_id', `${escaped}%`)
            .order('cp', { ascending: false })
            .limit(6),
          supabase
            .from('game_players')
            .select('user_id, nickname, avatar_url')
            .not('user_id', 'ilike', 'discord_%')
            .or(`user_id.ilike."*${escaped}*",nickname.ilike."*${escaped}*"`)
            .order('cp', { ascending: false })
            .limit(10)
        ]);

        if (cancelled) return;
        const dbRows = [...(prefixRes?.data || []), ...(subRes?.data || [])];
        let rankedDbOnly = filterAndRankDonorSuggestions(dbRows, raw, 10);
        let rankedAll = filterAndRankDonorSuggestions([...knownDonors, ...rankedDbOnly], raw, 6);

        const hasExactMatch = rankedAll.some((r) => String(r.user_id || '').toLowerCase() === raw);
        if (!hasExactMatch && isValidTikTokHandle(raw)) {
          const liveProfile = await lookupTikTokProfileLive(raw);
          if (cancelled) return;
          if (liveProfile) {
            rankedDbOnly = filterAndRankDonorSuggestions([liveProfile, ...rankedDbOnly], raw, 10);
            rankedAll = filterAndRankDonorSuggestions([liveProfile, ...knownDonors, ...rankedDbOnly], raw, 6);
          }
        }

        const withFallback = rankedAll.map((r) => ({
          ...r,
          avatar_url: r.avatar_url || fallbackAvatarSvg(r.user_id)
        }));

        if (lookupCacheRef.current.size >= 60) {
          const oldestKey = lookupCacheRef.current.keys().next().value;
          if (oldestKey !== undefined) lookupCacheRef.current.delete(oldestKey);
        }
        lookupCacheRef.current.set(raw, rankedDbOnly);
        setSuggestions(withFallback);
        setHasSearchedLookup(true);
      } catch {
        if (!cancelled) {
          setSuggestions(localMatches.map((r) => ({ ...r, avatar_url: r.avatar_url || fallbackAvatarSvg(r.user_id) })));
          setHasSearchedLookup(true);
        }
      } finally {
        if (!cancelled) setIsLookingUp(false);
      }
    }, delayMs);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [parsedTiktokInput.uid, parsedTiktokInput.display, parsedTiktokInput.isShortUrl, tiktokInput, knownDonors, isAnonymous, linkedUid, selectedDonor]);

  useEffect(() => {
    let active = true;
    const applyState = (val) => {
      if (!val || !active) return;
      const topList = Array.isArray(val.top_donators) ? val.top_donators.slice(0, 5) : [];
      const recentList = Array.isArray(val.recent_donations) ? val.recent_donations.slice(0, 10) : [];
      setBoardState({
        season_label: val.season_label || 'Top 5 Ủng Hộ',
        top_donators: topList,
        recent_donations: recentList
      });

      const donorList = [];
      if (val.totals_map && typeof val.totals_map === 'object') {
        for (const [k, v] of Object.entries(val.totals_map)) {
          if (!v || typeof v !== 'object') continue;
          const uid = String(v.user_key || k || '').trim();
          if (!uid || uid.toLowerCase().startsWith('discord_') || isAnonymousUid(uid)) continue;
          if (isBlockedAdminDonor(uid, v.nickname)) continue;
          donorList.push({
            user_id: uid,
            nickname: v.nickname || uid,
            avatar_url: sanitizePublicAvatarUrl(v.avatar_url),
            isPastDonor: true
          });
        }
      }
      for (const item of [...topList, ...recentList]) {
        if (!item || typeof item !== 'object') continue;
        const uid = String(item.user_key || '').trim();
        if (!uid || uid.toLowerCase().startsWith('discord_') || isAnonymousUid(uid)) continue;
        if (isBlockedAdminDonor(uid, item.nickname)) continue;
        donorList.push({
          user_id: uid,
          nickname: item.nickname || uid,
          avatar_url: sanitizePublicAvatarUrl(item.avatar_url),
          isPastDonor: true
        });
      }
      setKnownDonors(donorList);
    };

    const loadState = async () => {
      try {
        const { data } = await supabase
          .from('site_config')
          .select('value')
          .eq('id', 'live_bank_donate_state')
          .maybeSingle();
        if (data?.value) applyState(data.value);
      } catch { /* ignore */ }
    };
    loadState();

    const ch = supabase
      .channel('live-bank-donate-board')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'site_config', filter: 'id=eq.live_bank_donate_state' },
        (payload) => applyState(payload?.new?.value)
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(ch);
    };
  }, []);

  useEffect(() => {
    if (!payosData?.orderCode) return undefined;
    const orderId = `PAYOS_${payosData.orderCode}`;
    const createdAtMs = Date.now();

    const timer = setInterval(() => {
      const rem = Math.max(0, 600 - Math.floor((Date.now() - createdAtMs) / 1000));
      setPayosTimeLeft(rem);
      if (rem === 0) {
        clearInterval(timer);
        setPayosData(null);
        latestConfirmCtxRef.current.showToast?.('Mã QR đã hết hạn (10 phút).', 'error');
      }
    }, 1000);

    const markSuccess = (paidAmt) => {
      const ctx = latestConfirmCtxRef.current;
      setDonateSuccessData({
        amount: paidAmt || ctx.amount,
        nickname: ctx.nickname,
        message: ctx.message,
        songTitle: ctx.songTitle
      });
      setPayosData(null);
      setMessageInput('');
      setIsYoutubeEnabled(false);
      setYoutubeInput('');
      setYoutubeStatus('idle');
      setYoutubeInfo(null);
      setYoutubePreview(null);
      setYoutubeError('');
      ctx.showToast?.(
        ctx.songTitle
          ? 'Cảm ơn bạn đã ủng hộ! Lời nhắn và bài hát đã được gửi lên Live.'
          : 'Cảm ơn bạn đã ủng hộ! Lời nhắn đang hiển thị trên Live.',
        'success'
      );
    };

    const ch = supabase
      .channel(`live-donate-order-${payosData.orderCode}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'deposit_requests', filter: `id=eq.${orderId}` },
        (payload) => {
          if (payload?.new?.status === 'Thành công') {
            markSuccess(payload.new.amount);
          }
        }
      )
      .subscribe();

    const poll = setInterval(async () => {
      try {
        const { data } = await supabase
          .from('deposit_requests')
          .select('status, amount')
          .eq('id', orderId)
          .maybeSingle();
        if (data?.status === 'Thành công') {
          markSuccess(data.amount);
        }
      } catch { /* ignore */ }
    }, 10000);

    return () => {
      clearInterval(timer);
      clearInterval(poll);
      supabase.removeChannel(ch);
    };
  }, [payosData?.orderCode]);

  const parsedAmtInfo = validateDonateAmount(amountInput);
  const maxMessageLen = getDonateMessageMaxLen(parsedAmtInfo.ok ? parsedAmtInfo.amount : 0);
  const bonusMessageChars = Math.max(0, maxMessageLen - DONATE_MSG_BASE_MAX_LEN);
  const parsedMsgInfo = validateDonateMessage(messageInput, maxMessageLen);
  const isVipTier = parsedAmtInfo.amount > 50000;
  const isVoiceUnlocked = parsedAmtInfo.ok && parsedAmtInfo.amount >= CUSTOM_VOICE_MIN_AMOUNT;
  const isCustomVoiceExpanded = isVoiceUnlocked && isCustomVoiceEnabled;
  const effectiveVoiceId = isCustomVoiceExpanded ? selectedVoice : DEFAULT_VOICE_ID;
  const filteredVoices = useMemo(() => {
    const q = voiceSearch.trim().toLowerCase();
    return DONATE_VOICES.filter((v) => {
      if (voiceCategory !== 'all' && v.category !== voiceCategory) return false;
      if (!q) return true;
      return `${v.label} ${v.badge} ${v.desc}`.toLowerCase().includes(q);
    });
  }, [voiceCategory, voiceSearch]);
  const selectedVoiceObj = useMemo(
    () => DONATE_VOICES.find((v) => v.id === effectiveVoiceId) || DONATE_VOICES[0],
    [effectiveVoiceId]
  );

  useEffect(() => {
    if (!isCustomVoiceExpanded && previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current = null;
      setPlayingVoiceId(null);
    }
  }, [isCustomVoiceExpanded]);

  const isBlockedAdminInput = useMemo(
    () => !isAnonymous && !selectedDonor && isBlockedAdminDonor(parsedTiktokInput.uid, tiktokInput),
    [isAnonymous, selectedDonor, parsedTiktokInput.uid, tiktokInput]
  );

  const exactSuggestedDonor = useMemo(() => {
    if (isAnonymous || selectedDonor || !parsedTiktokInput.uid) return null;
    return suggestions.find((s) => String(s.user_id || '').toLowerCase() === parsedTiktokInput.uid) || null;
  }, [isAnonymous, selectedDonor, suggestions, parsedTiktokInput.uid]);

  const previewDonor = useMemo(() => resolveBankDonorIdentity({
    isAnonymous,
    selectedDonor,
    matchedDonor: exactSuggestedDonor,
    anonymousName,
    typedName: tiktokInput,
  }), [isAnonymous, selectedDonor, exactSuggestedDonor, anonymousName, tiktokInput]);

  latestConfirmCtxRef.current = {
    amount: payosData?.amount || 0,
    nickname: submittedDonorNick || previewDonor.nickname || 'Bạn',
    message: messageInput.trim(),
    songTitle: isYoutubeEnabled && youtubeStatus === 'valid' ? (youtubeInfo?.title || '') : '',
    showToast
  };

  const paymentState = resolveDonatePaymentState({
    currentUser,
    amount: parsedAmtInfo.amount,
    isAmountValid: parsedAmtInfo.ok,
    preferredMethod
  });

  const resetDonateFormAfterSuccess = () => {
    setMessageInput('');
    setIsYoutubeEnabled(false);
    setYoutubeInput('');
    setYoutubeStatus('idle');
    setYoutubeInfo(null);
    setYoutubePreview(null);
    setYoutubeError('');
  };

  const handleSubmitDonate = async (e) => {
    e.preventDefault();
    if (isAnonymous && isBlockedAdminDonor('', anonymousName)) {
      showToast('Không thể dùng tên Admin của kênh! Vui lòng nhập tên hiển thị khác.', 'error');
      return;
    }
    if (isBlockedAdminInput) {
      showToast('Không thể chọn tài khoản Admin của kênh! Vui lòng nhập @ID TikTok của bạn hoặc tích Donate ẩn danh.', 'error');
      return;
    }
    if (!parsedAmtInfo.ok) {
      showToast(parsedAmtInfo.error, 'error');
      return;
    }
    if (!parsedMsgInfo.ok) {
      showToast(parsedMsgInfo.error, 'error');
      return;
    }
    if (isYoutubeEnabled && youtubeInput.trim()) {
      if (parsedAmtInfo.amount < YOUTUBE_SONG_MIN_AMOUNT) {
        showToast(`Yêu cầu mở nhạc YouTube áp dụng từ ${formatVND(YOUTUBE_SONG_MIN_AMOUNT)} trở lên.`, 'error');
        return;
      }
      if (youtubeStatus === 'checking') {
        showToast('Đang kiểm tra thời lượng và tên bài hát YouTube, vui lòng chờ 1 giây…', 'error');
        return;
      }
      if (youtubeStatus !== 'valid' || !youtubeInfo?.url) {
        showToast(youtubeError || 'Link YouTube chưa hợp lệ hoặc chưa vượt qua kiểm duyệt.', 'error');
        return;
      }
    }
    if (isSubmitting) return;

    const validYoutubeSong = isYoutubeEnabled && youtubeStatus === 'valid' && youtubeInfo?.url ? youtubeInfo : null;
    if (validYoutubeSong && isYouTubeVideoBlocked(validYoutubeSong.videoId, blockedYoutubeIds)) {
      setYoutubeStatus('invalid');
      setYoutubeInfo(null);
      setYoutubePreview(null);
      setYoutubeError(YOUTUBE_SONG_BLOCKED_ERROR);
      showToast(YOUTUBE_SONG_BLOCKED_ERROR, 'error');
      return;
    }

    setIsSubmitting(true);
    let matchedDonor = exactSuggestedDonor;
    if (!isAnonymous && !selectedDonor && !matchedDonor && parsedTiktokInput.uid && !isBlockedAdminDonor(parsedTiktokInput.uid)) {
      const localExact = knownDonors.find(
        (d) => String(d.user_id || '').toLowerCase() === parsedTiktokInput.uid && !isBlockedAdminDonor(d.user_id, d.nickname)
      );
      if (localExact) {
        matchedDonor = localExact;
      } else {
        try {
          const { data: exactRow } = await supabase
            .from('game_players')
            .select('user_id, nickname, avatar_url')
            .ilike('user_id', parsedTiktokInput.uid)
            .limit(1)
            .maybeSingle();
          if (exactRow?.user_id && !isBlockedAdminDonor(exactRow.user_id, exactRow.nickname)) {
            matchedDonor = {
              user_id: exactRow.user_id,
              nickname: exactRow.nickname || exactRow.user_id,
              avatar_url: exactRow.avatar_url || ''
            };
          }
        } catch { /* fallback to TikTok lookup */ }
      }
      if (!matchedDonor && isValidTikTokHandle(parsedTiktokInput.uid)) {
        const liveProfile = await lookupTikTokProfileLive(parsedTiktokInput.uid);
        if (liveProfile) matchedDonor = liveProfile;
      }
    }

    const finalDonor = resolveBankDonorIdentity({
      isAnonymous,
      selectedDonor,
      matchedDonor,
      anonymousName,
      typedName: tiktokInput,
    });
    if (finalDonor.missingName) {
      if (isAnonymous) {
        showToast('Vui lòng nhập tên hiển thị khi Donate ẩn danh để tránh bị trùng tên!', 'error');
      } else if (shortUrlWarning) {
        showToast('Link rút gọn chưa chứa @ID — vui lòng dán link dạng tiktok.com/@ten hoặc nhập tên hiển thị của bạn!', 'error');
      } else {
        showToast('Vui lòng nhập @ID TikTok hoặc tên hiển thị của bạn!', 'error');
      }
      setIsSubmitting(false);
      return;
    }
    const donorUid = finalDonor.uid;
    const donorNick = finalDonor.nickname;
    const donorAvatar = finalDonor.avatarUrl;
    const donorIsAnon = finalDonor.isAnonymous;
    saveLastDonorToStorage(
      donorIsAnon
        ? { mode: 'anonymous', anonymousName: donorNick }
        : { mode: 'tiktok', user_id: donorUid, nickname: donorNick, avatar_url: donorAvatar }
    );
    setSubmittedDonorNick(donorNick);

    if (paymentState.effectiveMethod === 'wallet') {
      setDonateSuccessData(null);
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const accessToken = sessionData?.session?.access_token;
        if (!accessToken) {
          throw new Error('Vui lòng đăng nhập lại để ủng hộ bằng Ví Shop!');
        }

        let walletRes = null;
        let needFallback = false;

        const { data, error } = await supabase.functions.invoke('payos-create-payment', {
          body: {
            purpose: 'live_donate_wallet',
            amount: parsedAmtInfo.amount,
            tiktokUid: donorUid,
            nickname: donorNick,
            avatarUrl: donorAvatar,
            isAnonymous: donorIsAnon,
            donateMessage: parsedMsgInfo.cleaned,
            ttsVoice: effectiveVoiceId,
            youtubeUrl: validYoutubeSong ? validYoutubeSong.url : ''
          },
          headers: { Authorization: `Bearer ${accessToken}` }
        });

        if (error) {
          let errMsg = error.message;
          try {
            const errBody = await error.context?.json?.();
            if (errBody?.error) errMsg = errBody.error;
          } catch { /* ignore */ }
          if (typeof errMsg === 'string' && errMsg.includes('Missing required fields')) {
            needFallback = true;
          } else {
            throw new Error(errMsg);
          }
        } else if (data?.error) {
          if (typeof data.error === 'string' && data.error.includes('Missing required fields')) {
            needFallback = true;
          } else {
            throw new Error(data.error);
          }
        } else if (data?.success && data?.mode === 'wallet') {
          walletRes = data;
        } else {
          needFallback = true;
        }

        if (needFallback) {
          const orderCode = Number(String(Date.now()).slice(-9));
          const orderId = `WALLET_DNT_${orderCode}`;
          const txId = `TX_WALLET_DNT_${orderCode}`;
          const now = new Date();
          const nowDateStr =
            now.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) +
            ' ' +
            now.toLocaleTimeString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
          const balanceAfter = Math.max(0, (Number(currentUser?.balance) || 0) - parsedAmtInfo.amount);

          const txRecord = {
            id: txId,
            user: currentUser?.name || currentUser?.phone || donorNick,
            action: `Donate Live [${donorIsAnon ? donorNick : '@' + donorUid}]${validYoutubeSong ? ' + Nhạc YT' : ''}`,
            amount: parsedAmtInfo.amount,
            date: nowDateStr,
            status: 'Thành công',
            type: 'live_donate',
            accDetails: {
              orderId,
              tiktokUid: donorUid,
              nickname: donorNick,
              isAnonymous: donorIsAnon,
              message: parsedMsgInfo.cleaned,
              songTitle: validYoutubeSong?.title || '',
              balanceAfter,
              fundAfter: Number(currentUser?.rentFund) || 0
            }
          };

          const { data: rpcData, error: rpcError } = await supabase.rpc('rpc_client_spend', {
            p_amount: parsedAmtInfo.amount,
            p_fund_amount: 0,
            p_tx_data: txRecord
          });
          if (rpcError || !rpcData?.success) {
            throw new Error(rpcData?.message || rpcError?.message || 'Số dư ví không đủ!');
          }

          const excludedDonorKeys = ['miyuuuoiii04', '712577762258452500', 'discord_712577762258452500'];
          const excludedWebUserIds = ['f0eab763-ef3f-423f-8ab9-0070e9e552ad', '6fa53f3e-3284-47e4-8bf9-56f7d34b3601'];
          const isBxhExcludedDonor =
            excludedDonorKeys.includes(String(donorUid || '').trim().replace(/^@+/, '').toLowerCase()) ||
            excludedDonorKeys.includes(String(currentUser?.linked_game_id || '').trim().replace(/^@+/, '').toLowerCase()) ||
            excludedWebUserIds.includes(String(currentUser?.id || '').trim().toLowerCase());

          const { error: insertErr } = await supabase.from('game_orders').insert([{
            id: orderId,
            user_id: donorUid,
            nickname: donorNick,
            web_user: currentUser.id,
            package_id: 'live_bank_donate',
            package_name: 'Donate Live (Ví Shop)',
            price: parsedAmtInfo.amount,
            rewards: {
              purpose: 'live_donate',
              payment_method: 'wallet',
              order_code: orderCode,
              transaction_ref: orderId,
              message: parsedMsgInfo.cleaned,
              tts_voice: effectiveVoiceId,
              is_anonymous: donorIsAnon,
              ...(isBxhExcludedDonor ? { bxh_excluded: true } : {}),
              ...(validYoutubeSong ? {
                youtube_song: {
                  video_id: validYoutubeSong.videoId,
                  url: validYoutubeSong.url,
                  title: validYoutubeSong.title,
                  channel_title: validYoutubeSong.channelTitle || '',
                  duration_seconds: Math.max(0, Math.floor(Number(validYoutubeSong.durationSeconds) || 0)),
                  thumbnail_url: validYoutubeSong.thumbnailUrl || `https://i.ytimg.com/vi/${validYoutubeSong.videoId}/hqdefault.jpg`
                }
              } : {}),
              avatar_url: donorAvatar,
              web_user_id: currentUser.id,
              created_ts: Date.now()
            },
            status: 'pending',
            notify: true,
            created_at: new Date().toISOString()
          }]);
          if (insertErr) {
            throw new Error('Đã trừ ví nhưng lỗi gửi lệnh Live: ' + insertErr.message);
          }

          walletRes = {
            success: true,
            mode: 'wallet',
            orderId,
            amount: parsedAmtInfo.amount,
            newBalance: balanceAfter,
            nickname: donorNick,
            message: parsedMsgInfo.cleaned,
            songTitle: validYoutubeSong?.title || '',
            txRecord
          };

          if (!isBxhExcludedDonor) {
            setBoardState((prev) => ({
              ...prev,
              recent_donations: [
                {
                  tx_id: orderId,
                  user_key: donorUid,
                  nickname: donorNick,
                  avatar_url: donorAvatar,
                  delta: parsedAmtInfo.amount,
                  message: parsedMsgInfo.cleaned,
                  ...(validYoutubeSong?.title ? { song_title: validYoutubeSong.title } : {}),
                  timestamp: Date.now() / 1000,
                  type: 'wallet'
                },
                ...prev.recent_donations.filter((r) => r?.tx_id !== orderId)
              ].slice(0, 10)
            }));
          }
        }

        onWalletDonateSuccess?.({
          newBalance: Number(walletRes.newBalance),
          txRecord: walletRes.txRecord
        });
        setDonateSuccessData({
          amount: parsedAmtInfo.amount,
          nickname: donorNick,
          message: parsedMsgInfo.cleaned,
          songTitle: validYoutubeSong?.title || '',
          paymentMethod: 'wallet'
        });
        resetDonateFormAfterSuccess();
        showToast(
          validYoutubeSong?.title
            ? 'Đã trừ Ví Shop! Lời nhắn và bài hát đã được gửi lên Live.'
            : 'Đã trừ Ví Shop! Lời nhắn đang hiển thị trên Live.',
          'success'
        );
      } catch (err) {
        showToast(err?.message || 'Lỗi thanh toán bằng Ví Shop, vui lòng thử lại!', 'error');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    setDonateSuccessData(null);
    try {
      const { data, error } = await supabase.functions.invoke('payos-create-payment', {
        body: {
          purpose: 'live_donate',
          amount: parsedAmtInfo.amount,
          userId: currentUser?.id || 'LIVE_DONATE_GUEST',
          tiktokUid: donorUid,
          nickname: donorNick,
          avatarUrl: donorAvatar,
          isAnonymous: donorIsAnon,
          donateMessage: parsedMsgInfo.cleaned,
          ttsVoice: effectiveVoiceId,
          youtubeUrl: validYoutubeSong ? validYoutubeSong.url : '',
          returnUrl: `${window.location.origin}/donate`,
          cancelUrl: `${window.location.origin}/donate`
        }
      });
      if (error) {
        let errMsg = error.message;
        try {
          const errBody = await error.context?.json?.();
          if (errBody?.error) errMsg = errBody.error;
        } catch { /* ignore */ }
        throw new Error(errMsg);
      }
      if (data?.error) throw new Error(data.error);
      if (!data?.checkoutUrl) throw new Error('Không thể khởi tạo mã QR.');

      setPayosData(data);
      setPayosTimeLeft(600);
      showToast('Đã tạo mã QR! Bạn dùng App Ngân hàng hoặc MoMo quét để hoàn tất.', 'success');
      window.setTimeout(() => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }, 60);
    } catch (err) {
      showToast(err?.message || 'Lỗi tạo mã QR, vui lòng thử lại!', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const vietQrImageUrl = useMemo(() => {
    if (!payosData) return '';
    return buildVietQrImageUrl({
      bin: payosData.bin,
      accountNumber: payosData.accountNumber,
      amount: payosData.amount,
      description: payosData.description,
      accountName: payosData.accountName,
    });
  }, [payosData]);

  useEffect(() => {
    let cancelled = false;
    if (!payosData?.qrCode) {
      setLocalQrPngUrl('');
      return () => { cancelled = true; };
    }
    QRCode.toDataURL(String(payosData.qrCode), {
      width: 640,
      margin: 3,
      errorCorrectionLevel: 'M',
      color: { dark: '#0D1117', light: '#FFFFFF' },
    })
      .then((dataUrl) => {
        if (!cancelled) setLocalQrPngUrl(dataUrl);
      })
      .catch(() => {
        if (!cancelled) setLocalQrPngUrl('');
      });
    return () => { cancelled = true; };
  }, [payosData?.qrCode]);

  const handleSaveQrImage = async () => {
    if (!payosData || (!localQrPngUrl && !vietQrImageUrl) || isSavingQr) return;
    setIsSavingQr(true);
    try {
      if (localQrPngUrl) {
        const res = await fetch(localQrPngUrl);
        const pngBlob = await res.blob();
        const fileName = `QR-Donate-${payosData.orderCode || payosData.amount || 'live'}.png`;
        const objUrl = URL.createObjectURL(pngBlob);
        const link = document.createElement('a');
        link.href = objUrl;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
        showToast('Đã lưu ảnh QR! Mở App Ngân hàng hoặc MoMo chọn Quét QR → Chọn ảnh từ thư viện.', 'success');
        return;
      }
      window.open(vietQrImageUrl, '_blank', 'noopener,noreferrer');
      showToast('Nhấn giữ vào ảnh QR vừa mở để lưu về máy nhé!', 'info');
    } catch {
      if (vietQrImageUrl) {
        window.open(vietQrImageUrl, '_blank', 'noopener,noreferrer');
      }
      showToast('Nhấn giữ vào ảnh QR vừa mở để lưu về máy nhé!', 'info');
    } finally {
      setIsSavingQr(false);
    }
  };

  const formatTimer = (sec) => {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#0D1117] font-sans pb-24 md:pb-12">
      {renderNavbar()}

      <main className="max-w-[1280px] mx-auto px-3 sm:px-6 lg:px-8 pt-3 sm:pt-7">
        <header className={`border-b border-[#E2E6ED] ${payosData ? 'pb-2.5 mb-3 md:pb-4 md:mb-6' : 'pb-3.5 sm:pb-4 mb-4 sm:mb-6'}`}>
          <div className="flex items-center gap-2 mb-1">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[#C81B3A] text-[10px] font-bold tracking-wide uppercase">
              <span className="w-1.5 h-1.5 rounded-full bg-[#F43F5E]" aria-hidden="true"></span>
              LIVE
            </span>
            <h1 className="text-lg sm:text-2xl font-bold tracking-[-0.01em] text-[#0D1117] text-balance">
              Ủng hộ Tiến Gaming
            </h1>
          </div>
          <p className={`${payosData ? 'hidden md:block ' : ''}text-xs sm:text-sm text-[#4B5563] leading-relaxed`}>
            {paymentState.showWalletOption ? (
              <>
                Dùng trực tiếp <strong className="font-semibold text-[#0D1117]">Ví Shop</strong> (nếu đủ số dư) hoặc <strong className="font-semibold text-[#0D1117]">Quét mã QR</strong> — tên và lời nhắn hiển thị ngay trên sóng Live.
              </>
            ) : (
              'Quét mã QR bằng App Ngân hàng hoặc Ví MoMo — tên và lời nhắn hiển thị ngay trên sóng Live.'
            )}
          </p>
        </header>

        {/* Mobile Tab Switcher */}
        <div className={`${payosData ? 'hidden ' : 'lg:hidden grid '}grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#EEF1F5] border border-[#E2E6ED] mb-4`}>
          <button
            type="button"
            onClick={() => setMobileTab('donate')}
            className={`min-h-[40px] px-2.5 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors duration-150 ${
              mobileTab === 'donate'
                ? 'bg-[#FFFFFF] text-[#0A58CA] shadow-sm border border-[#E2E6ED]'
                : 'text-[#4B5563] hover:text-[#0D1117] border border-transparent'
            }`}
          >
            <Sparkles size={14} className="shrink-0" aria-hidden="true" />
            <span>Gửi ủng hộ</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('board')}
            className={`min-h-[40px] px-2.5 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors duration-150 ${
              mobileTab === 'board'
                ? 'bg-[#FFFFFF] text-[#0A58CA] shadow-sm border border-[#E2E6ED]'
                : 'text-[#4B5563] hover:text-[#0D1117] border border-transparent'
            }`}
          >
            <Award size={14} className="shrink-0" aria-hidden="true" />
            <span>Vinh danh</span>
            <span className="px-1.5 py-0.5 rounded-full bg-[#FEF6E6] border border-[#FDE68A] text-[10px] font-bold text-[#8A4B00] leading-none whitespace-nowrap shrink-0">
              Top 5
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
          {/* LEFT (7 cols): CREATOR DONATE STUDIO */}
          <section className={`${mobileTab === 'donate' ? 'block' : 'hidden'} lg:block lg:col-span-7 bg-[#FFFFFF] border border-[#E2E6ED] rounded-2xl shadow-[0_2px_10px_rgba(13,17,23,0.04)] p-4 sm:p-6`}>
            {donateSuccessData && (
              <div role="status" aria-live="polite" className="mb-4 p-3.5 sm:p-4 rounded-xl bg-[#EAF8F2] border border-[#A7F3D0] flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <CheckCircle2 size={18} className="text-[#0D8A5E] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="font-semibold text-[#0D1117] text-xs sm:text-sm leading-snug">
                      Cảm ơn {donateSuccessData.nickname} đã ủng hộ{' '}
                      <span className="tabular-nums text-[#0D8A5E]">{formatVND(donateSuccessData.amount)}</span>
                      {donateSuccessData.paymentMethod === 'wallet' && (
                        <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded bg-[#FFFFFF] border border-[#A7F3D0] text-[10px] font-semibold text-[#065F46] align-middle">
                          Ví Shop
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[#4B5563] mt-0.5 leading-relaxed">
                      {donateSuccessData.songTitle
                        ? `Tên, lời nhắn và bài hát “${donateSuccessData.songTitle}” đã được gửi lên Live.`
                        : 'Tên và lời nhắn của bạn đang hiển thị trên Live.'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Đóng thông báo"
                  onClick={() => setDonateSuccessData(null)}
                  className="w-7 h-7 flex items-center justify-center rounded-lg text-[#6B7280] hover:text-[#0D1117] hover:bg-[#EEF1F5] transition-colors duration-150 shrink-0"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </div>
            )}

            {payosData ? (
              <div className="py-0.5 sm:py-2 space-y-3 sm:space-y-4">
                {/* Mobile quick summary bar */}
                <div className="md:hidden flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-[#EEF1F5]/70 border border-[#E2E6ED]">
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-[#6B7280] leading-none">Số tiền ủng hộ</div>
                    <div className="text-lg font-bold tabular-nums text-[#0D8A5E] leading-tight mt-0.5">
                      {formatVND(payosData.amount)}
                    </div>
                  </div>
                  <div className="px-3 py-1 rounded-full bg-[#FEF6E6] border border-[#FDE68A] text-[#8A4B00] font-semibold tabular-nums text-sm inline-flex items-center gap-1.5 shrink-0">
                    <Clock size={14} className="text-[#D9820B]" aria-hidden="true" />
                    <span>{formatTimer(payosTimeLeft)}</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 md:gap-6 items-start">
                  {/* 1. QR + Save QR */}
                  <div className="order-1 flex flex-col items-center">
                    <div className="qr-preserve-light bg-[#FFFFFF] p-2 sm:p-2.5 rounded-2xl border-2 border-[#E2E6ED] shadow-[0_4px_16px_rgba(13,17,23,0.06)] w-[176px] h-[176px] sm:w-[216px] sm:h-[216px] flex items-center justify-center">
                      <img
                        src={localQrPngUrl || vietQrImageUrl}
                        alt="Mã QR chuyển khoản ủng hộ"
                        width={200}
                        height={200}
                        className="w-full h-full object-contain rounded-lg"
                      />
                    </div>
                    <div className="hidden md:inline-flex mt-3 px-3.5 py-1.5 rounded-full bg-[#FEF6E6] border border-[#FDE68A] text-[#8A4B00] font-semibold tabular-nums text-sm items-center gap-2">
                      <Clock size={14} className="text-[#D9820B]" aria-hidden="true" />
                      <span>{formatTimer(payosTimeLeft)}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleSaveQrImage}
                      disabled={isSavingQr}
                      className="mt-2.5 sm:mt-3 min-h-[44px] sm:min-h-[46px] w-full max-w-[240px] px-4 py-2 rounded-xl bg-[#0A58CA] hover:bg-[#0847A6] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-[background-color,transform] duration-150"
                    >
                      <Download size={16} className="shrink-0" aria-hidden="true" />
                      <span>{isSavingQr ? 'Đang lưu ảnh...' : 'Lưu ảnh QR'}</span>
                    </button>
                  </div>

                  {/* 2. Quick-open bank apps (right below Save QR on mobile, full width below on PC) */}
                  <div className="order-2 md:order-3 md:col-span-2 pt-3 md:pt-4 border-t border-[#E2E6ED]">
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 mb-2">
                      <h3 className="text-xs sm:text-sm font-semibold text-[#0D1117] inline-flex items-center gap-1.5">
                        <Smartphone size={15} className="text-[#0A58CA] shrink-0" aria-hidden="true" />
                        <span>Mở nhanh App Ngân hàng</span>
                      </h3>
                      <span className="text-[11px] text-[#0D8A5E] font-medium">
                        5 ngân hàng đầu tự điền sẵn
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-2.5">
                      {POPULAR_VIETQR_APPS.map((app) => {
                        const deeplink = buildVietQrDeeplink({
                          appId: app.appId,
                          bin: payosData.bin,
                          accountNumber: payosData.accountNumber,
                          amount: payosData.amount,
                          description: payosData.description,
                          accountName: payosData.accountName,
                        });
                        const logoFailed = Boolean(failedBankLogos[app.appId]);
                        return (
                          <a
                            key={app.appId}
                            href={deeplink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="bg-[#F6F7F9] border border-[#E2E6ED] hover:border-[#0A58CA]/60 hover:bg-[#EEF1F5]/70 rounded-xl min-h-[50px] sm:min-h-[54px] px-2 py-1.5 flex items-center gap-2 sm:flex-col sm:items-center sm:justify-center sm:text-center sm:py-3 sm:px-2 sm:gap-1.5 active:scale-[0.98] transition-[border-color,background-color,transform] duration-150"
                          >
                            {logoFailed ? (
                              <span
                                className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl shrink-0 shadow-sm flex items-center justify-center text-[10px] font-bold text-white"
                                style={{ backgroundColor: app.dotColor }}
                                aria-hidden="true"
                              >
                                {app.shortCode}
                              </span>
                            ) : (
                              <img
                                src={app.logoUrl}
                                alt={`Logo ${app.label}`}
                                width={36}
                                height={36}
                                loading="lazy"
                                onError={() =>
                                  setFailedBankLogos((prev) => ({ ...prev, [app.appId]: true }))
                                }
                                className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl object-cover shrink-0 shadow-sm"
                              />
                            )}
                            <div className="min-w-0 flex-1 sm:flex-none">
                              <div className="text-xs font-semibold text-[#0D1117] leading-tight truncate">
                                {app.label}
                              </div>
                              <div
                                className={`text-[10px] leading-tight mt-0.5 truncate ${
                                  app.autofill
                                    ? 'font-semibold text-[#0D8A5E]'
                                    : 'text-[#6B7280]'
                                }`}
                              >
                                {app.autofill ? 'Tự điền sẵn' : 'Mở nhanh'}
                              </div>
                            </div>
                          </a>
                        );
                      })}
                    </div>
                    <p className="mt-2.5 text-[11px] sm:text-xs text-[#6B7280] leading-relaxed">
                      Dùng MoMo hoặc ngân hàng khác? Bấm <strong className="font-semibold text-[#0D1117]">Lưu ảnh QR</strong> ở trên rồi mở app chọn ảnh từ thư viện là quét được ngay.
                    </p>
                  </div>

                  {/* 3. Manual transfer info */}
                  <div className="order-3 md:order-2 space-y-3 text-sm">
                    <h2 className="text-sm sm:text-base font-semibold text-[#0D1117] flex items-center gap-2">
                      <QrCode size={18} className="text-[#0A58CA] shrink-0" aria-hidden="true" />
                      <span className="md:hidden">Chuyển khoản thủ công (nếu cần)</span>
                      <span className="hidden md:inline">Quét mã QR để hoàn tất</span>
                    </h2>
                    <div className="bg-[#EEF1F5]/70 border border-[#E2E6ED] rounded-xl divide-y divide-[#E2E6ED]">
                      <div className="px-3.5 py-2.5 flex justify-between items-center gap-2">
                        <span className="text-[#6B7280] text-xs shrink-0">Ngân hàng</span>
                        <span className="font-medium text-[#0D1117] text-right text-xs sm:text-sm">{BANK_NAMES[payosData.bin] || payosData.bin}</span>
                      </div>
                      <div className="px-3.5 py-2 flex justify-between items-center gap-2">
                        <span className="text-[#6B7280] text-xs shrink-0">Số TK</span>
                        <button
                          type="button"
                          aria-label="Sao chép số tài khoản"
                          onClick={() => copyToClipboard(payosData.accountNumber)}
                          className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#FFFFFF] border border-[#E2E6ED] hover:border-[#0A58CA]/50 tabular-nums font-semibold text-[#0D8A5E] text-xs sm:text-sm inline-flex items-center gap-1.5 active:scale-[0.97] transition-[border-color,transform] duration-150"
                        >
                          <span>{payosData.accountNumber}</span>
                          <Copy size={13} aria-hidden="true" />
                        </button>
                      </div>
                      <div className="px-3.5 py-2 flex justify-between items-center gap-2">
                        <span className="text-[#6B7280] text-xs shrink-0">Nội dung</span>
                        <button
                          type="button"
                          aria-label="Sao chép nội dung chuyển khoản"
                          onClick={() => copyToClipboard(payosData.description)}
                          className="min-h-[36px] min-w-0 max-w-[70%] px-2.5 py-1 rounded-lg bg-[#FFFFFF] border border-[#E2E6ED] hover:border-[#0A58CA]/50 tabular-nums font-semibold text-[#0D1117] text-xs sm:text-sm inline-flex items-center gap-1.5 active:scale-[0.97] transition-[border-color,transform] duration-150"
                        >
                          <span className="truncate">{payosData.description}</span>
                          <Copy size={13} className="shrink-0" aria-hidden="true" />
                        </button>
                      </div>
                      <div className="px-3.5 py-2.5 flex justify-between items-center gap-2">
                        <span className="text-[#4B5563] text-xs font-medium shrink-0">Số tiền</span>
                        <span className="tabular-nums font-bold text-[#0D8A5E] text-base">{formatVND(payosData.amount)}</span>
                      </div>
                    </div>
                    {isYoutubeEnabled && youtubeStatus === 'valid' && youtubeInfo && (
                      <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#EAF8F2] border border-[#A7F3D0]">
                        <div className="relative w-20 aspect-video rounded-lg overflow-hidden shrink-0 border border-[#A7F3D0]">
                          <img
                            src={youtubeInfo.thumbnailUrl}
                            alt={youtubeInfo.title}
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-black/80 text-white text-[10px] font-semibold tabular-nums leading-none">
                            {youtubeInfo.durationText || formatDurationMMSS(youtubeInfo.durationSeconds)}
                          </span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-semibold text-[#0D8A5E] flex items-center gap-1">
                            <YouTubeLogo className="w-4 h-3" />
                            <span>Bài hát sẽ phát trên Live</span>
                          </div>
                          <div className="text-xs font-semibold text-[#0D1117] line-clamp-1 mt-0.5">
                            {youtubeInfo.title}
                          </div>
                        </div>
                      </div>
                    )}
                    <p className="text-xs text-[#4B5563] leading-relaxed">
                      Giữ nguyên màn hình 1–2 giây sau khi chuyển khoản để hệ thống xác nhận tự động lên sóng Live.
                    </p>
                    <button
                      type="button"
                      onClick={() => setPayosData(null)}
                      className="btn-surface-secondary rounded-full w-full min-h-[44px] text-xs font-semibold"
                    >
                      Quay lại chỉnh sửa
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitDonate} className="space-y-4 sm:space-y-5">
                {/* 1. Tài khoản TikTok của bạn */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <label htmlFor="donate-tiktok-id" className="text-xs font-semibold text-[#4B5563]">
                      Tài khoản TikTok của bạn
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      {!linkedUid && currentUser && !isAnonymous && (
                        <button
                          type="button"
                          onClick={() => setCurrentView('bossgame')}
                          className="text-xs text-[#0A58CA] hover:text-[#0847A6] font-medium inline-flex items-center gap-1 transition-colors duration-150"
                        >
                          <LinkIcon size={12} aria-hidden="true" />
                          <span>Liên kết tài khoản</span>
                        </button>
                      )}
                      <label className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer select-none transition-colors duration-150 ${
                        isAnonymous
                          ? 'bg-[#0A58CA] text-white border-[#0A58CA]'
                          : 'bg-[#EEF1F5] text-[#4B5563] border-[#E2E6ED] hover:text-[#0D1117] hover:border-[#0A58CA]/50'
                      }`}>
                        <input
                          type="checkbox"
                          checked={isAnonymous}
                          onChange={(e) => {
                            const next = e.target.checked;
                            setIsAnonymous(next);
                            if (next) setSuggestions([]);
                          }}
                          className="w-3.5 h-3.5 rounded accent-[#0A58CA] cursor-pointer"
                        />
                        <span>Donate ẩn danh</span>
                      </label>
                    </div>
                  </div>

                  {isAnonymous ? (
                    <div className="p-3 rounded-xl bg-[#EEF1F5]/70 border border-[#CBD5E1] space-y-2.5">
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-semibold text-[#0D1117] text-sm truncate">
                            {anonymousName.trim() || 'Chế độ ẩn danh'}
                          </div>
                          <div className="text-xs text-[#6B7280] leading-snug">
                            Không lộ @ID TikTok
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setIsAnonymous(false)}
                          className="btn-surface-secondary rounded-full !min-h-[38px] !px-3.5 !py-1 text-xs shrink-0"
                        >
                          Bỏ ẩn danh
                        </button>
                      </div>
                      <input
                        type="text"
                        required
                        aria-label="Tên hiển thị khi ẩn danh"
                        autoComplete="off"
                        maxLength={60}
                        value={anonymousName}
                        onChange={(e) => setAnonymousName(e.target.value)}
                        placeholder="Nhập tên muốn hiển thị (bắt buộc để tránh trùng)…"
                        className="input-light w-full px-3.5 py-2.5 min-h-[44px] text-base sm:text-sm"
                      />
                      {isBlockedAdminDonor('', anonymousName) ? (
                        <p className="text-[11px] text-[#B45309] font-medium flex items-center gap-1">
                          <AlertCircle size={12} className="shrink-0" aria-hidden="true" />
                          <span>Không thể dùng tên Admin của kênh — vui lòng nhập tên khác.</span>
                        </p>
                      ) : !anonymousName.trim() ? (
                        <p className="text-[11px] text-[#6B7280]">
                          Bắt buộc điền tên hiển thị để tránh gộp nhầm với người ẩn danh khác trên BXH.
                        </p>
                      ) : null}
                    </div>
                  ) : selectedDonor ? (
                    <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#EEF1F5]/70 border border-[#BFDBFE]">
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={sanitizePublicAvatarUrl(selectedDonor.avatar_url) || fallbackAvatarSvg(selectedDonor.user_id)}
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            const fb = fallbackAvatarSvg(selectedDonor.user_id);
                            if (e.currentTarget.src !== fb) e.currentTarget.src = fb;
                          }}
                          alt={selectedDonor.nickname}
                          width={36}
                          height={36}
                          className="w-9 h-9 rounded-full object-cover img-outline-light shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-[#0D1117] text-sm truncate">{selectedDonor.nickname}</span>
                            {selectedDonor.verified && <ShieldCheck size={14} className="text-[#0D8A5E] shrink-0" aria-hidden="true" />}
                          </div>
                          <div className="text-xs text-[#6B7280] truncate" translate="no">@{selectedDonor.user_id}</div>
                        </div>
                      </div>
                      {!linkedUid && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDonor(null);
                            setSuggestions([]);
                            setTimeout(() => tiktokInputRef.current?.focus(), 0);
                          }}
                          className="btn-surface-secondary rounded-full !min-h-[38px] !px-3.5 !py-1 text-xs shrink-0"
                        >
                          Đổi
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex items-stretch gap-2">
                        <div className="relative flex-1 min-w-0">
                          <input
                            ref={tiktokInputRef}
                            id="donate-tiktok-id"
                            type="text"
                            autoComplete="off"
                            spellCheck={false}
                            value={tiktokInput}
                            onChange={(e) => handleTiktokInputChange(e.target.value)}
                            placeholder="@ID hoặc link TikTok…"
                            className="input-light w-full px-3.5 py-2.5 min-h-[44px] text-base sm:text-sm pr-10"
                          />
                          {isLookingUp ? (
                            <RefreshCw size={15} className="animate-spin text-[#0A58CA] absolute right-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                          ) : tiktokInput ? (
                            <button
                              type="button"
                              aria-label="Xóa nội dung"
                              onClick={() => {
                                handleTiktokInputChange('');
                                tiktokInputRef.current?.focus();
                              }}
                              className="w-8 h-8 flex items-center justify-center rounded-lg text-[#6B7280] hover:text-[#0D1117] hover:bg-[#EEF1F5] absolute right-1.5 top-1/2 -translate-y-1/2 transition-colors duration-150"
                            >
                              <X size={15} aria-hidden="true" />
                            </button>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          onClick={handleQuickPaste}
                          className="btn-surface-secondary rounded-xl !min-h-[44px] !px-3.5 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shrink-0 active:scale-[0.96]"
                        >
                          <ClipboardPaste size={15} aria-hidden="true" />
                          <span>Dán</span>
                        </button>
                      </div>

                      {isBlockedAdminInput ? (
                        <p className="text-xs text-[#B45309] font-medium flex items-center gap-1">
                          <AlertCircle size={12} className="shrink-0" aria-hidden="true" />
                          <span>Không thể chọn tài khoản Admin của kênh — vui lòng nhập @ID TikTok của bạn hoặc tích Donate ẩn danh.</span>
                        </p>
                      ) : extractedLinkHint ? (
                        <p className="text-xs text-[#0D8A5E] font-medium flex items-center gap-1">
                          <Check size={12} className="shrink-0" aria-hidden="true" />
                          <span>Đã tự tách <strong translate="no">{extractedLinkHint}</strong> từ link TikTok</span>
                        </p>
                      ) : shortUrlWarning ? (
                        <p className="text-xs text-[#B45309] font-medium flex items-center gap-1">
                          <AlertCircle size={12} className="shrink-0" aria-hidden="true" />
                          <span>Link rút gọn chưa chứa @ID — dán link dạng tiktok.com/@ten hoặc nhập tên hiển thị của bạn.</span>
                        </p>
                      ) : !isLookingUp && hasSearchedLookup && suggestions.length === 0 && parsedTiktokInput.uid.length >= 2 ? (
                        <p className="text-xs text-[#6B7280] font-medium">
                          Không tìm thấy tài khoản TikTok — sẽ tự dùng chế độ ẩn danh với tên <strong className="text-[#0D1117]">“{parsedTiktokInput.display}”</strong>.
                        </p>
                      ) : !tiktokInput.trim() ? (
                        <p className="text-xs text-[#6B7280]">
                          Nếu tìm không ra tài khoản TikTok, hệ thống sẽ tự dùng chế độ ẩn danh theo đúng tên bạn điền.
                        </p>
                      ) : null}

                      {suggestions.length > 0 && (
                        <div className="bg-[#FFFFFF] border border-[#E2E6ED] rounded-xl shadow-[0_4px_16px_rgba(13,17,23,0.08)] divide-y divide-[#EEF1F5] overflow-hidden">
                          <div className="px-3 py-1.5 text-[11px] text-[#6B7280] font-medium bg-[#F6F7F9]">
                            Chọn tài khoản của bạn
                          </div>
                          <div className="max-h-[260px] overflow-y-auto divide-y divide-[#EEF1F5] custom-scrollbar">
                            {suggestions.map((p) => (
                              <button
                                key={p.user_id}
                                type="button"
                                onClick={() => handleSelectSuggestion(p)}
                                className="w-full flex items-center justify-between gap-2.5 min-h-[52px] px-3 py-2.5 hover:bg-[#F6F7F9] active:bg-[#EEF1F5] text-left transition-colors duration-150"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <img
                                    src={sanitizePublicAvatarUrl(p.avatar_url) || fallbackAvatarSvg(p.user_id)}
                                    referrerPolicy="no-referrer"
                                    onError={(e) => {
                                      const fb = fallbackAvatarSvg(p.user_id);
                                      if (e.currentTarget.src !== fb) e.currentTarget.src = fb;
                                    }}
                                    alt={p.nickname}
                                    width={32}
                                    height={32}
                                    className="w-8 h-8 rounded-full object-cover img-outline-light shrink-0"
                                  />
                                  <div className="min-w-0">
                                    <div className="text-xs font-semibold text-[#0D1117] truncate">{p.nickname}</div>
                                    <div className="text-[11px] text-[#6B7280] truncate" translate="no">@{p.user_id}</div>
                                  </div>
                                </div>
                                {p.isPastDonor ? (
                                  <span className="shrink-0 px-2 py-0.5 rounded-full bg-[#EAF8F2] border border-[#A7F3D0] text-[10px] font-semibold text-[#0D8A5E]">
                                    Đã Donate
                                  </span>
                                ) : p.fromTikTok ? (
                                  <span className="shrink-0 px-2 py-0.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[10px] font-semibold text-[#0A58CA]">
                                    TikTok
                                  </span>
                                ) : null}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* 2. Số tiền ủng hộ */}
                <div>
                  <label htmlFor="donate-amount" className="block text-xs font-semibold text-[#4B5563] mb-2">
                    Số tiền ủng hộ
                  </label>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-2.5">
                    {QUICK_AMOUNTS.map((amt) => {
                      const isSel = Number(amountInput) === amt;
                      return (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setAmountInput(String(amt))}
                          className={`min-h-[40px] py-2 rounded-xl tabular-nums text-xs font-semibold border active:scale-[0.96] transition-[background-color,border-color,color,box-shadow,transform] duration-150 ${
                            isSel
                              ? 'bg-[#0A58CA] text-white border-[#0A58CA] shadow-[0_2px_8px_rgba(10,88,202,0.28)]'
                              : 'bg-[#EEF1F5] text-[#0D1117] border-[#E2E6ED] hover:bg-[#E2E6ED] hover:border-[#CBD5E1]'
                          }`}
                        >
                          {amt >= 1000 ? `${amt / 1000}K` : amt}
                        </button>
                      );
                    })}
                  </div>
                  <div className="relative">
                    <input
                      id="donate-amount"
                      type="number"
                      inputMode="numeric"
                      min="5000"
                      step="1000"
                      value={amountInput}
                      onChange={(e) => setAmountInput(e.target.value)}
                      placeholder="Nhập số tiền (tối thiểu 5.000đ)…"
                      className="input-light w-full px-3.5 py-2.5 min-h-[44px] pr-14 tabular-nums text-base font-semibold text-[#0D1117]"
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-medium text-[#6B7280]">
                      VNĐ
                    </span>
                  </div>
                  {!parsedAmtInfo.ok ? (
                    <p className="text-xs text-[#C81B3A] font-medium mt-1.5">{parsedAmtInfo.error}</p>
                  ) : isVipTier ? (
                    <p className="text-xs text-[#8A4B00] font-medium mt-1.5 flex items-center gap-1.5">
                      <Sparkles size={13} className="shrink-0 text-[#D9820B]" aria-hidden="true" />
                      <span>Mức VIP — Hiện hiệu ứng pháo hoa nổi bật trên sóng Live</span>
                    </p>
                  ) : null}
                </div>

                {/* 3. Lời nhắn */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 mb-1">
                    <label htmlFor="donate-message" className="text-xs font-semibold text-[#4B5563]">
                      Lời nhắn gửi lên Live <span className="text-[#6B7280] font-normal">(tùy chọn)</span>
                    </label>
                    <div className="flex items-center gap-2 shrink-0">
                      {bonusMessageChars > 0 && (
                        <span className="tabular-nums text-[11px] font-semibold text-[#0D8A5E]">
                          +{bonusMessageChars} ký tự
                        </span>
                      )}
                      <span className={`tabular-nums text-[11px] ${messageInput.length > maxMessageLen ? 'text-[#C81B3A]' : 'text-[#6B7280]'}`}>
                        {messageInput.length} / {maxMessageLen}
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] sm:text-xs text-[#6B7280] mb-2 leading-relaxed">
                    Mặc định <span className="text-[#0D1117] font-medium tabular-nums">150</span> ký tự — mỗi <span className="text-[#0D1117] font-medium tabular-nums">10.000đ</span> cộng <span className="text-[#0D8A5E] font-semibold tabular-nums">+50</span> ký tự
                    {bonusMessageChars > 0 && (
                      <span> (tối đa <span className="text-[#0D8A5E] font-semibold tabular-nums">{maxMessageLen}</span>)</span>
                    )}
                  </p>
                  <textarea
                    id="donate-message"
                    rows={maxMessageLen > 250 ? 3 : 2}
                    maxLength={maxMessageLen}
                    value={messageInput}
                    onChange={(e) => setMessageInput(e.target.value)}
                    placeholder="Gửi lời nhắn tới Tiến Gaming…"
                    className="input-light w-full px-3.5 py-2.5 text-sm resize-none"
                  />
                  {!parsedMsgInfo.ok && (
                    <p className="text-xs text-[#C81B3A] font-medium mt-1.5 flex items-center gap-1">
                      <AlertCircle size={13} aria-hidden="true" />
                      <span>{parsedMsgInfo.error}</span>
                    </p>
                  )}
                </div>

                {/* 3b. Mở nhạc YouTube theo yêu cầu (2 tầng gọn đẹp trên mobile) */}
                <div className="yt-request-card rounded-2xl overflow-hidden transition-colors duration-150">
                  <label className="block px-3.5 sm:px-4 py-3 sm:py-3.5 select-none cursor-pointer">
                    <div className="flex items-center gap-2.5 sm:gap-3">
                      <input
                        type="checkbox"
                        checked={isYoutubeEnabled}
                        onChange={(e) => setIsYoutubeEnabled(e.target.checked)}
                        className="peer sr-only"
                      />
                      <span
                        aria-hidden="true"
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors duration-150 peer-focus-visible:ring-2 peer-focus-visible:ring-[#EF4444]/40 ${
                          isYoutubeEnabled
                            ? 'bg-[#DC2626] border-[#DC2626] text-white'
                            : 'bg-[#FFFFFF] border-[#FCA5A5] text-transparent'
                        }`}
                      >
                        {isYoutubeEnabled && <Check size={13} strokeWidth={3} />}
                      </span>
                      <YouTubeLogo className="w-6 h-[18px] sm:w-7 sm:h-5 drop-shadow-[0_2px_6px_rgba(255,0,0,0.28)]" />
                      <span className="flex-1 min-w-0 text-sm font-bold text-[#0D1117] leading-snug">
                        Mở nhạc YouTube theo yêu cầu
                      </span>
                      <ChevronDown
                        size={16}
                        aria-hidden="true"
                        className={`text-[#4B5563] shrink-0 transition-transform duration-150 ${isYoutubeEnabled ? 'rotate-180' : ''}`}
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 mt-2 pl-[30px] sm:pl-8">
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums border border-[#FECACA] bg-[#FEF2F2] text-[#C81B3A]">
                        Từ 5K · Tối đa {Math.floor(YOUTUBE_SONG_MAX_DURATION_SEC / 60)} phút
                      </span>
                      <span className="text-[11px] sm:text-xs text-[#4B5563] leading-snug">
                        {isYoutubeEnabled
                          ? 'Dán link bài hát bạn thích bên dưới'
                          : 'Tự phát trực tiếp trên Live sau khi ủng hộ'}
                      </span>
                    </div>
                  </label>

                  {isYoutubeEnabled && (
                    <div className="px-3.5 sm:px-4 pb-3.5 sm:pb-4 pt-3 border-t border-[#FECACA] space-y-2.5">
                      <div className="relative">
                        <input
                          id="donate-youtube-url"
                          type="url"
                          autoComplete="off"
                          spellCheck={false}
                          value={youtubeInput}
                          onChange={(e) => setYoutubeInput(e.target.value)}
                          placeholder="Dán link YouTube muốn phát…"
                          className="input-light w-full px-3.5 py-2.5 min-h-[42px] text-sm pr-10"
                        />
                        {youtubeInput && (
                          <button
                            type="button"
                            aria-label="Xóa link YouTube"
                            onClick={() => setYoutubeInput('')}
                            className="w-7 h-7 flex items-center justify-center rounded-lg text-[#6B7280] hover:text-[#0D1117] hover:bg-[#EEF1F5] absolute right-2 top-1/2 -translate-y-1/2 transition-colors duration-150"
                          >
                            <X size={14} aria-hidden="true" />
                          </button>
                        )}
                      </div>

                      {youtubeStatus === 'checking' && youtubePreview && (
                        <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-xl bg-[#EEF1F5]/70 border border-[#E2E6ED]">
                          <div className="relative w-full sm:w-32 aspect-video rounded-lg overflow-hidden shrink-0 border border-[#E2E6ED] bg-[#0F131B]">
                            <img
                              src={youtubePreview.thumbnailUrl}
                              alt="Đang kiểm tra video YouTube"
                              className="w-full h-full object-cover opacity-80"
                            />
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-2 text-xs text-[#0A58CA] font-semibold">
                              <RefreshCw size={13} className="animate-spin shrink-0" aria-hidden="true" />
                              <span>Đang kiểm tra thời lượng &amp; tên bài hát…</span>
                            </div>
                            <p className="text-[11px] text-[#6B7280]">
                              Hệ thống đang tự động duyệt video trước khi gửi ủng hộ.
                            </p>
                          </div>
                        </div>
                      )}

                      {youtubeStatus === 'invalid' && youtubeError && (
                        youtubePreview ? (
                          <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA]">
                            <div className="relative w-full sm:w-32 aspect-video rounded-lg overflow-hidden shrink-0 border border-[#FECACA] bg-[#0F131B]">
                              <img
                                src={youtubePreview.thumbnailUrl}
                                alt={youtubePreview.title || 'Video YouTube không hợp lệ'}
                                className="w-full h-full object-cover"
                              />
                              {(youtubePreview.durationText || youtubePreview.isLive) && (
                                <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-[#DC2626] text-white text-[10px] font-bold tabular-nums leading-none">
                                  {youtubePreview.isLive ? 'LIVE' : youtubePreview.durationText}
                                </span>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              {youtubePreview.title && (
                                <div className="text-xs sm:text-sm font-bold text-[#0D1117] line-clamp-2 leading-snug">
                                  {youtubePreview.title}
                                </div>
                              )}
                              {youtubePreview.channelTitle && (
                                <div className="text-[11px] text-[#4B5563] truncate mt-0.5">
                                  {youtubePreview.channelTitle}
                                </div>
                              )}
                              <p className="text-xs text-[#C81B3A] font-semibold mt-1.5 flex items-start gap-1">
                                <AlertCircle size={13} className="shrink-0 mt-0.5" aria-hidden="true" />
                                <span>{youtubeError}</span>
                              </p>
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs text-[#C81B3A] font-medium flex items-start gap-1.5">
                            <AlertCircle size={13} className="shrink-0 mt-0.5" aria-hidden="true" />
                            <span>{youtubeError}</span>
                          </p>
                        )
                      )}

                      {youtubeStatus === 'valid' && youtubeInfo && (
                        <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-xl bg-[#EAF8F2] border border-[#A7F3D0]">
                          <div className="relative w-full sm:w-32 aspect-video rounded-lg overflow-hidden shrink-0 border border-[#A7F3D0] bg-[#0F131B]">
                            <img
                              src={youtubeInfo.thumbnailUrl}
                              alt={youtubeInfo.title}
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-white text-[10px] font-semibold tabular-nums leading-none">
                              {youtubeInfo.durationText || formatDurationMMSS(youtubeInfo.durationSeconds)}
                            </span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs sm:text-sm font-bold text-[#0D1117] line-clamp-2 leading-snug">
                              {youtubeInfo.title}
                            </div>
                            {youtubeInfo.channelTitle && (
                              <div className="text-xs text-[#4B5563] truncate mt-0.5">
                                {youtubeInfo.channelTitle}
                              </div>
                            )}
                            <div className="mt-1.5">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFFFFF] border border-[#A7F3D0] text-[11px] font-semibold text-[#0D8A5E] tabular-nums">
                                <CheckCircle2 size={11} aria-hidden="true" />
                                <span>Đã duyệt • Sẵn sàng phát trên Live</span>
                              </span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* 4. Kho 82 giọng đọc lời nhắn (2 tầng gọn đẹp trên mobile) */}
                <div className="rounded-2xl border border-[#E2E6ED] bg-[#EEF1F5]/60 overflow-hidden">
                  <label
                    className={`block px-3.5 sm:px-4 py-3 select-none ${
                      isVoiceUnlocked ? 'cursor-pointer' : 'cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 sm:gap-3">
                      <input
                        type="checkbox"
                        checked={isCustomVoiceExpanded}
                        disabled={!isVoiceUnlocked}
                        onChange={(e) => {
                          if (!isVoiceUnlocked) return;
                          setIsCustomVoiceEnabled(e.target.checked);
                        }}
                        className="peer sr-only"
                      />
                      <span
                        aria-hidden="true"
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors duration-150 peer-focus-visible:ring-2 peer-focus-visible:ring-[#0A58CA]/40 ${
                          !isVoiceUnlocked
                            ? 'bg-[#EEF1F5] border-[#E2E6ED] text-transparent'
                            : isCustomVoiceExpanded
                              ? 'bg-[#0A58CA] border-[#0A58CA] text-white'
                              : 'bg-[#FFFFFF] border-[#CBD5E1] text-transparent'
                        }`}
                      >
                        {isCustomVoiceExpanded && <Check size={13} strokeWidth={3} />}
                      </span>
                      <span className={`flex-1 min-w-0 text-sm font-semibold leading-snug ${isVoiceUnlocked ? 'text-[#0D1117]' : 'text-[#4B5563]'}`}>
                        Đổi giọng đọc lời nhắn
                      </span>
                      {!isCustomVoiceExpanded && (
                        <span className="shrink-0 px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums border border-[#BFDBFE] bg-[#EFF6FF] text-[#0A58CA]">
                          82 giọng
                        </span>
                      )}
                      {!isVoiceUnlocked ? (
                        <span className="shrink-0 px-2 py-0.5 rounded-full bg-[#FEF6E6] border border-[#FDE68A] text-[#8A4B00] text-[11px] font-semibold inline-flex items-center gap-1">
                          <Lock size={11} className="text-[#D9820B]" aria-hidden="true" />
                          <span className="tabular-nums">10K</span>
                        </span>
                      ) : (
                        <ChevronDown
                          size={16}
                          aria-hidden="true"
                          className={`text-[#4B5563] shrink-0 transition-transform duration-150 ${isCustomVoiceExpanded ? 'rotate-180' : ''}`}
                        />
                      )}
                    </div>
                    <p className="text-[11px] sm:text-xs mt-1.5 pl-[30px] sm:pl-8 text-[#6B7280] leading-snug">
                      {!isVoiceUnlocked ? (
                        <>
                          Mặc định: Chị Review Phim — ủng hộ từ{' '}
                          <span className="tabular-nums font-semibold text-[#8A4B00]">10.000đ</span> để mở khóa
                        </>
                      ) : isCustomVoiceExpanded ? (
                        'Đang mở rộng kho 82 giọng — bỏ tích để dùng giọng mặc định'
                      ) : (
                        'Mặc định: Chị Review Phim — tích để chọn trong kho 82 giọng'
                      )}
                    </p>
                  </label>

                  {!isVoiceUnlocked && (
                    <div className="bg-[#FFFFFF] border-t border-[#E2E6ED] px-3.5 sm:px-4 py-2.5 flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2 text-xs text-[#4B5563] min-w-0">
                        <Lock size={13} className="text-[#D9820B] shrink-0" aria-hidden="true" />
                        <span className="leading-snug">Mở khóa từ <strong className="text-[#0D1117] tabular-nums">10.000đ</strong></span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setAmountInput('10000');
                          setIsCustomVoiceEnabled(true);
                        }}
                        className="btn-surface-secondary rounded-full !min-h-[34px] !px-3.5 !py-1 text-xs shrink-0"
                      >
                        Mở khóa 10K
                      </button>
                    </div>
                  )}

                  {isCustomVoiceExpanded && (
                    <div className="px-3.5 sm:px-4 pb-3.5 sm:pb-4 pt-3 border-t border-[#E2E6ED] bg-[#FFFFFF] space-y-3">
                      <div className="flex items-center text-xs text-[#065F46] font-semibold gap-1.5">
                        <Unlock size={13} className="text-[#0D8A5E]" aria-hidden="true" />
                        <span>Đang chọn: {selectedVoiceObj.label}</span>
                      </div>

                      <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
                        {VOICE_CATEGORIES.map((cat) => (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setVoiceCategory(cat.id)}
                            className={`shrink-0 whitespace-nowrap min-h-[34px] px-3 py-1 rounded-full text-xs font-medium border transition-colors duration-150 ${
                              voiceCategory === cat.id
                                ? 'bg-[#0A58CA] text-white border-[#0A58CA] font-semibold'
                                : 'bg-[#F6F7F9] text-[#4B5563] border-[#E2E6ED] hover:text-[#0D1117] hover:border-[#CBD5E1] hover:bg-[#EEF1F5]'
                            }`}
                          >
                            {cat.label}
                          </button>
                        ))}
                      </div>

                      <input
                        type="text"
                        aria-label="Tìm giọng đọc"
                        autoComplete="off"
                        value={voiceSearch}
                        onChange={(e) => setVoiceSearch(e.target.value)}
                        placeholder="Tìm giọng đọc (VD: Review Phim, ChatGPT, Nhật…)…"
                        className="input-light w-full px-3.5 py-2 min-h-[40px] text-xs"
                      />

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[268px] overflow-y-auto pr-1 custom-scrollbar">
                        {filteredVoices.length === 0 ? (
                          <div className="sm:col-span-2 text-center py-6 text-xs text-[#6B7280] bg-[#F6F7F9] rounded-xl border border-[#E2E6ED]">
                            Không tìm thấy giọng đọc phù hợp với từ khóa “{voiceSearch}”.
                          </div>
                        ) : (
                          filteredVoices.map((v) => {
                            const isSel = selectedVoice === v.id;
                            const isPlay = playingVoiceId === v.id;
                            return (
                              <div
                                key={v.id}
                                role="button"
                                tabIndex={0}
                                onClick={() => setSelectedVoice(v.id)}
                                onKeyDown={(ev) => {
                                  if (ev.key === 'Enter' || ev.key === ' ') {
                                    ev.preventDefault();
                                    setSelectedVoice(v.id);
                                  }
                                }}
                                className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border cursor-pointer transition-colors duration-150 ${
                                  isSel
                                    ? 'bg-[#EFF6FF] border-[#0A58CA]'
                                    : 'bg-[#FFFFFF] border-[#E2E6ED] hover:border-[#CBD5E1] hover:bg-[#F6F7F9]'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className={`text-xs font-semibold truncate ${isSel ? 'text-[#0A58CA]' : 'text-[#0D1117]'}`}>
                                      {v.label}
                                    </span>
                                    <span className="shrink-0 px-1.5 py-0.5 rounded bg-[#EEF1F5] border border-[#E2E6ED] text-[10px] text-[#4B5563] font-medium">
                                      {v.badge}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-[#6B7280] truncate mt-0.5">{v.desc}</div>
                                </div>
                                <button
                                  type="button"
                                  aria-label={isPlay ? `Dừng nghe thử ${v.label}` : `Nghe thử ${v.label}`}
                                  onClick={(e) => handlePreviewVoice(e, v)}
                                  className={`shrink-0 min-h-[32px] px-2.5 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1 border active:scale-[0.96] transition-[background-color,border-color,color,transform] duration-150 ${
                                    isPlay
                                      ? 'bg-[#0A58CA] text-white border-[#0A58CA]'
                                      : 'bg-[#F6F7F9] hover:bg-[#EEF1F5] text-[#0D1117] border-[#E2E6ED]'
                                  }`}
                                >
                                  {isPlay ? <Square size={11} className="fill-current" aria-hidden="true" /> : <Volume2 size={12} aria-hidden="true" />}
                                  <span className="sm:hidden">{isPlay ? 'Dừng' : 'Nghe'}</span>
                                  <span className="hidden sm:inline">{isPlay ? 'Dừng' : 'Nghe thử'}</span>
                                </button>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* 5. Phương thức thanh toán: Chỉ hiển thị khi đã đăng nhập và Ví Shop > 0đ */}
                {paymentState.showWalletOption && (
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#4B5563]">Phương thức thanh toán</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={!paymentState.canUseWallet}
                        onClick={() => setPreferredMethod('wallet')}
                        className={`p-3 rounded-xl border text-left transition-colors duration-150 flex flex-col gap-1 ${
                          paymentState.effectiveMethod === 'wallet'
                            ? 'bg-[#EAF8F2] border-[#0D8A5E] shadow-[0_0_0_1px_rgba(13,138,94,0.2)]'
                            : paymentState.canUseWallet
                              ? 'bg-[#F6F7F9] border-[#E2E6ED] hover:border-[#0D8A5E]/50'
                              : 'bg-[#F6F7F9] border-[#E2E6ED] opacity-65 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0D1117]">
                            <Wallet size={14} className={paymentState.effectiveMethod === 'wallet' ? 'text-[#0D8A5E]' : 'text-[#6B7280]'} aria-hidden="true" />
                            Ví Shop
                          </span>
                          {paymentState.effectiveMethod === 'wallet' && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#0D8A5E] text-white font-semibold leading-none">
                              Chọn
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] tabular-nums font-semibold text-[#065F46]">
                          Dư: {formatVND(paymentState.walletBalance)}
                        </div>
                        {paymentState.canUseWallet ? (
                          <div className="text-[10px] text-[#4B5563]">Tức thì · Không cần QR</div>
                        ) : (
                          <div className="text-[10px] text-[#C81B3A] font-medium tabular-nums">
                            {paymentState.shortfall > 0 ? `Thiếu ${formatVND(paymentState.shortfall)}` : 'Chưa đủ số dư'}
                          </div>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setPreferredMethod('qr')}
                        className={`p-3 rounded-xl border text-left transition-colors duration-150 flex flex-col gap-1 ${
                          paymentState.effectiveMethod === 'qr'
                            ? 'bg-[#EFF6FF] border-[#0A58CA] shadow-[0_0_0_1px_rgba(10,88,202,0.2)]'
                            : 'bg-[#F6F7F9] border-[#E2E6ED] hover:border-[#0A58CA]/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0D1117]">
                            <QrCode size={14} className={paymentState.effectiveMethod === 'qr' ? 'text-[#0A58CA]' : 'text-[#6B7280]'} aria-hidden="true" />
                            Quét mã QR
                          </span>
                          {paymentState.effectiveMethod === 'qr' && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#0A58CA] text-white font-semibold leading-none">
                              Chọn
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-medium text-[#4B5563]">Ngân hàng / MoMo</div>
                        <div className="text-[10px] text-[#6B7280]">Xác nhận tự động</div>
                      </button>
                    </div>

                    {paymentState.effectiveMethod === 'wallet' ? (
                      <p className="text-[11px] text-[#065F46] font-medium flex items-center justify-between gap-2 px-1">
                        <span>Trừ trực tiếp Ví Shop — không cần quét QR</span>
                        <span className="tabular-nums shrink-0">Còn lại: {formatVND(paymentState.balanceAfter)}</span>
                      </p>
                    ) : paymentState.shortfall > 0 ? (
                      <div className="flex items-center justify-between gap-2 px-1 text-[11px] text-[#6B7280]">
                        <span>Ví chưa đủ để trừ tự động, bạn có thể quét QR hoặc nạp thêm.</span>
                        <button
                          type="button"
                          onClick={() => setCurrentView('naptien')}
                          className="text-[#0A58CA] font-semibold shrink-0 hover:underline"
                        >
                          Nạp ví
                        </button>
                      </div>
                    ) : null}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={
                    isSubmitting ||
                    !parsedAmtInfo.ok ||
                    !parsedMsgInfo.ok ||
                    (Boolean(isYoutubeEnabled && youtubeInput.trim()) && youtubeStatus !== 'valid')
                  }
                  className={
                    paymentState.effectiveMethod === 'wallet'
                      ? 'btn-mint-success rounded-full w-full min-h-[46px] text-sm'
                      : 'btn-ps-primary !bg-[#0A58CA] hover:!bg-[#0847A6] rounded-full w-full min-h-[46px] text-sm'
                  }
                >
                  {isSubmitting ? (
                    <RefreshCw size={16} className="animate-spin" aria-hidden="true" />
                  ) : paymentState.effectiveMethod === 'wallet' ? (
                    <Wallet size={16} aria-hidden="true" />
                  ) : (
                    <QrCode size={16} aria-hidden="true" />
                  )}
                  <span className="tabular-nums">
                    {isSubmitting
                      ? (paymentState.effectiveMethod === 'wallet' ? 'Đang gửi ủng hộ lên Live…' : 'Đang tạo mã QR…')
                      : paymentState.effectiveMethod === 'wallet'
                        ? `Ủng hộ ${formatVND(parsedAmtInfo.amount)} bằng Ví Shop`
                        : parsedAmtInfo.ok
                          ? `Ủng hộ ${formatVND(parsedAmtInfo.amount)} — Lấy mã QR`
                          : 'Lấy mã QR ủng hộ'}
                  </span>
                </button>
              </form>
            )}
          </section>

          {/* RIGHT (5 cols): BẢNG XẾP HẠNG TOP 5 VINH DANH */}
          <div className={`${mobileTab === 'board' ? 'block' : 'hidden'} lg:block lg:col-span-5 space-y-4 sm:space-y-6`}>
            <section className="bg-[#FFFFFF] border border-[#E2E6ED] rounded-2xl shadow-[0_2px_10px_rgba(13,17,23,0.04)] overflow-hidden">
              <div className="px-4 py-3.5 border-b border-[#E2E6ED] bg-[#F6F7F9] flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#0D1117] flex items-center gap-2">
                  <Award size={16} className="text-[#D9820B]" aria-hidden="true" />
                  <span>{boardState.season_label}</span>
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-[#FEF6E6] border border-[#FDE68A] text-[11px] font-semibold text-[#8A4B00] whitespace-nowrap shrink-0">
                  Top 5
                </span>
              </div>

              {boardState.top_donators.length === 0 ? (
                <div className="px-4 py-8 text-center text-[#6B7280] text-xs">
                  Chưa có lượt ủng hộ nào trong kỳ này.
                </div>
              ) : (
                <div className="divide-y divide-[#EEF1F5] bg-[#FFFFFF]">
                  {boardState.top_donators.map((d, idx) => {
                    const rankBadgeClass =
                      idx === 0
                        ? 'bg-[#FEF6E6] text-[#8A4B00] border-[#F5A623]'
                        : idx === 1
                          ? 'bg-[#EEF1F5] text-[#334155] border-[#94A3B8]'
                          : idx === 2
                            ? 'bg-[#FEF2F0] text-[#9A3412] border-[#FDBA74]'
                            : 'bg-[#F6F7F9] text-[#4B5563] border-[#E2E6ED]';
                    const avatarBorderClass =
                      idx === 0
                        ? 'border-2 border-[#F5A623]'
                        : idx === 1
                          ? 'border-2 border-[#94A3B8]'
                          : idx === 2
                            ? 'border-2 border-[#D9820B]'
                            : 'border border-[#E2E6ED]';
                    return (
                      <div
                        key={d.user_key || idx}
                        className={`px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#F6F7F9] transition-colors duration-150 ${
                          idx === 0 ? 'bg-[#FEF6E6]/60' : ''
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-7 h-7 rounded-lg border flex items-center justify-center tabular-nums text-xs font-bold shrink-0 ${rankBadgeClass}`}
                          >
                            {idx < 3 ? <Award size={14} aria-hidden="true" /> : `#${idx + 1}`}
                          </span>
                          <img
                            src={sanitizePublicAvatarUrl(d.avatar_url) || fallbackAvatarSvg(d.user_key)}
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              const fb = fallbackAvatarSvg(d.user_key);
                              if (e.currentTarget.src !== fb) e.currentTarget.src = fb;
                            }}
                            alt={d.nickname}
                            width={34}
                            height={34}
                            className={`w-[34px] h-[34px] rounded-full object-cover shrink-0 ${avatarBorderClass}`}
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-[#0D1117] text-sm truncate">{d.nickname}</div>
                            <div className="text-[11px] text-[#6B7280] truncate" translate="no">@{d.user_key}</div>
                          </div>
                        </div>
                        <span className={`tabular-nums font-bold text-sm shrink-0 ${idx < 3 ? 'text-[#C83717]' : 'text-[#0D8A5E]'}`}>
                          {formatVND(d.amount)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="bg-[#FFFFFF] border border-[#E2E6ED] rounded-2xl shadow-[0_2px_10px_rgba(13,17,23,0.04)] overflow-hidden">
              <div className="px-4 py-3.5 border-b border-[#E2E6ED] bg-[#F6F7F9] flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[#0D1117]">Ủng hộ gần đây</h2>
                <span className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#0A58CA] text-xs tabular-nums font-semibold">
                  {boardState.recent_donations.length}
                </span>
              </div>
              {boardState.recent_donations.length === 0 ? (
                <div className="px-4 py-6 text-center text-[#6B7280] text-xs bg-[#FFFFFF]">Chưa có lượt ủng hộ gần đây.</div>
              ) : (
                <div className="divide-y divide-[#EEF1F5] max-h-[300px] overflow-y-auto custom-scrollbar bg-[#FFFFFF]">
                  {boardState.recent_donations.map((tx, idx) => (
                    <div key={tx.tx_id || idx} className="px-4 py-3 space-y-1 hover:bg-[#F6F7F9] transition-colors duration-150">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-semibold text-[#0D1117] truncate">{tx.nickname}</span>
                          {tx.type === 'wallet' && (
                            <span className="shrink-0 px-1.5 py-0.5 rounded bg-[#EAF8F2] border border-[#A7F3D0] text-[10px] font-semibold text-[#065F46] leading-none">
                              Ví
                            </span>
                          )}
                        </div>
                        <span className="tabular-nums font-semibold text-[#0D8A5E] shrink-0">+{formatVND(tx.delta)}</span>
                      </div>
                      {tx.message && (
                        <div className="text-xs text-[#4B5563] leading-relaxed">“{tx.message}”</div>
                      )}
                      {tx.song_title && (
                        <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[10px] font-medium text-[#C81B3A] max-w-full">
                          <Music2 size={10} className="shrink-0" aria-hidden="true" />
                          <span className="truncate">{tx.song_title}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </main>

      {renderFooter()}
    </div>
  );
};

export default DonateLiveScreen;
