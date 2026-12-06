import React, { useState, useEffect, useMemo } from 'react';
import {
  Download,
  Sparkles,
  Flame,
  Shield,
  Swords,
  Wind,
  Target,
  Zap,
  Crown,
  Compass,
  ChevronLeft,
  ChevronRight,
  X,
  ZoomIn,
  Eye,
  EyeOff,
  Star,
  ShieldCheck,
  Mountain,
  Crosshair,
  Scroll,
  Play,
  Pause,
  Award,
  Lock,
  Globe,
} from 'lucide-react';
import {
  MTC_HERO_SLIDES,
  MTC_CLASSES,
  MTC_EVENT_BANNERS,
  MTC_FEATURES_SHOWCASE,
  MTC_WORLD_HIGHLIGHTS,
  MTC_QUICK_PILLARS,
} from '../data/mongThienCuuShowcaseData';

const DEFAULT_NOTICE =
  'Siêu phẩm Tiên Hiệp Huyền Huyễn Hòa Phong — Tứ Đại Hệ Phái tranh bá, săn Đại Yêu Man Hoang, đồng hành cùng Cửu Vĩ Huyền Hồ.';

const CLASS_VISUAL_THEMES = {
  kiemsi: {
    Icon: Swords,
    tabActive: 'border-[#38BDF8] bg-[#1B202C]',
    stageBorder: 'border-[#38BDF8]/30',
    pill: 'bg-[#38BDF8]/15 border-[#38BDF8]/35 text-[#38BDF8]',
    barFill: 'bg-[#38BDF8]',
    titleColor: 'text-[#F8FAFC]',
    skillBadge: 'bg-[#38BDF8]/15 text-[#38BDF8] border-[#38BDF8]/35',
  },
  vuco: {
    Icon: Wind,
    tabActive: 'border-[#C81B3A] bg-[#1B202C]',
    stageBorder: 'border-[#C81B3A]/40',
    pill: 'bg-[#C81B3A]/20 border-[#C81B3A]/45 text-[#FDA4AF]',
    barFill: 'bg-[#C81B3A]',
    titleColor: 'text-[#F8FAFC]',
    skillBadge: 'bg-[#C81B3A]/20 text-[#FDA4AF] border-[#C81B3A]/45',
  },
  thuongsu: {
    Icon: Shield,
    tabActive: 'border-[#F5A623] bg-[#1B202C]',
    stageBorder: 'border-[#F5A623]/35',
    pill: 'bg-[#F5A623]/15 border-[#F5A623]/35 text-[#F5A623]',
    barFill: 'bg-[#F5A623]',
    titleColor: 'text-[#F8FAFC]',
    skillBadge: 'bg-[#F5A623]/15 text-[#F5A623] border-[#F5A623]/35',
  },
  cungthu: {
    Icon: Target,
    tabActive: 'border-[#10B981] bg-[#1B202C]',
    stageBorder: 'border-[#10B981]/30',
    pill: 'bg-[#10B981]/15 border-[#10B981]/35 text-[#10B981]',
    barFill: 'bg-[#10B981]',
    titleColor: 'text-[#F8FAFC]',
    skillBadge: 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/35',
  },
};

const STAT_METRICS = [
  { key: 'atk', label: 'Công Kích', Icon: Swords },
  { key: 'def', label: 'Phòng Thủ', Icon: Shield },
  { key: 'burst', label: 'Bộc Phát', Icon: Zap },
  { key: 'control', label: 'Khống Chế', Icon: Crosshair },
  { key: 'range', label: 'Tầm Đánh', Icon: Target },
];

const FEATURE_FILTERS = [
  { id: 'all', label: 'Tất Cả' },
  { id: 'boss', label: 'Săn Boss Đại Yêu' },
  { id: 'pk', label: 'Chiến Trường PK' },
  { id: 'social', label: 'Nhân Duyên & Thời Trang' },
];

const CATEGORY_BADGE_STYLES = {
  boss: 'bg-[#C81B3A]/20 border-[#C81B3A]/45 text-[#FDA4AF]',
  pk: 'bg-[#F5A623]/15 border-[#F5A623]/35 text-[#F5A623]',
  social: 'bg-[#10B981]/15 border-[#10B981]/35 text-[#10B981]',
};

const PILLAR_ICONS = [Swords, Sparkles, Crown, Flame];

function SectionHeading({ title, subtitle }) {
  return (
    <div className="max-w-3xl space-y-2 mb-8">
      <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.01em] text-[#F8FAFC]">
        {title}
      </h2>
      {subtitle && (
        <p className="text-sm sm:text-base text-[#CBD5E1] leading-relaxed">
          {subtitle}
        </p>
      )}
    </div>
  );
}

export default function MongThienCuuShowcase({
  rawApkUrl,
  webPlayUrl,
  version,
  notice,
  isAdmin,
  isMtcGameOpen,
  onTogglePublic,
  isWebPlayPublic = false,
  onToggleWebPlay,
}) {
  const showWebPlayButton = Boolean(isWebPlayPublic || isAdmin);
  const slides = useMemo(() => (Array.isArray(MTC_HERO_SLIDES) ? MTC_HERO_SLIDES : []), []);
  const classes = useMemo(() => (Array.isArray(MTC_CLASSES) ? MTC_CLASSES : []), []);
  const eventBanners = useMemo(() => (Array.isArray(MTC_EVENT_BANNERS) ? MTC_EVENT_BANNERS : []), []);
  const features = useMemo(() => (Array.isArray(MTC_FEATURES_SHOWCASE) ? MTC_FEATURES_SHOWCASE : []), []);
  const worldHighlights = useMemo(() => (Array.isArray(MTC_WORLD_HIGHLIGHTS) ? MTC_WORLD_HIGHLIGHTS : []), []);
  const quickPillars = useMemo(() => (Array.isArray(MTC_QUICK_PILLARS) ? MTC_QUICK_PILLARS : []), []);

  const [slideIdx, setSlideIdx] = useState(0);
  const [isAutoPlay, setIsAutoPlay] = useState(true);
  const [selectedClassId, setSelectedClassId] = useState(() => classes[0]?.id || 'kiemsi');
  const [activeCategory, setActiveCategory] = useState('all');
  const [lightboxFeatureId, setLightboxFeatureId] = useState(null);

  const safeSlideIdx = slides.length > 0 ? slideIdx % slides.length : 0;
  const activeSlide = slides[safeSlideIdx] || {};

  const activeClass = useMemo(
    () => classes.find((cls) => cls.id === selectedClassId) || classes[0] || null,
    [classes, selectedClassId]
  );

  const activeTheme = CLASS_VISUAL_THEMES[activeClass?.id] || CLASS_VISUAL_THEMES.kiemsi;

  const filteredFeatures = useMemo(() => {
    if (activeCategory === 'all') return features;
    return features.filter((item) => item.category === activeCategory);
  }, [features, activeCategory]);

  const lightboxIndex = useMemo(() => {
    if (!lightboxFeatureId) return -1;
    return filteredFeatures.findIndex((item) => item.id === lightboxFeatureId);
  }, [filteredFeatures, lightboxFeatureId]);

  const activeLightboxItem = lightboxIndex >= 0 ? filteredFeatures[lightboxIndex] : null;

  useEffect(() => {
    if (!isAutoPlay || slides.length <= 1) return undefined;
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % slides.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [isAutoPlay, slides.length]);

  useEffect(() => {
    if (lightboxIndex < 0) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setLightboxFeatureId(null);
      } else if (event.key === 'ArrowRight' && filteredFeatures.length > 0) {
        const nextIdx = (lightboxIndex + 1) % filteredFeatures.length;
        setLightboxFeatureId(filteredFeatures[nextIdx].id);
      } else if (event.key === 'ArrowLeft' && filteredFeatures.length > 0) {
        const prevIdx = (lightboxIndex - 1 + filteredFeatures.length) % filteredFeatures.length;
        setLightboxFeatureId(filteredFeatures[prevIdx].id);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxIndex, filteredFeatures]);

  const displayVersion = useMemo(() => {
    const clean =
      String(version || '2.5.9')
        .replace(/[-_]?s0([-_]?beta)?/gi, '')
        .trim() || '2.5.9';
    return clean.startsWith('v') || clean.startsWith('V') ? clean : `v${clean}`;
  }, [version]);

  const resolvedWebPlayUrl = (webPlayUrl && String(webPlayUrl).trim()) || '/play/';

  const displayNotice = (notice && String(notice).trim()) || DEFAULT_NOTICE;

  const stepSlide = (delta) => {
    if (slides.length === 0) return;
    setSlideIdx((prev) => (prev + delta + slides.length) % slides.length);
  };

  const stepLightbox = (delta) => {
    if (filteredFeatures.length === 0 || lightboxIndex < 0) return;
    const nextIdx = (lightboxIndex + delta + filteredFeatures.length) % filteredFeatures.length;
    setLightboxFeatureId(filteredFeatures[nextIdx].id);
  };

  const scrollToClasses = () => {
    const target = document.getElementById('mtc-classes-section');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="overflow-x-clip bg-[#0B0D11] text-[#F8FAFC] font-sans">
      <style>{`
        @keyframes mtcFadeRise {
          0% { opacity: 0; transform: translateY(8px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        .mtc-fade-rise {
          animation: mtcFadeRise 0.28s cubic-bezier(0.23, 1, 0.32, 1) forwards;
        }
      `}</style>

      <main className="w-full">
        {/* 1. ADMIN STATUS BAR */}
        {isAdmin === true && (
          <div className="border-b border-white/[0.09] bg-[#131720]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 grid grid-cols-1 lg:grid-cols-2 gap-3.5">
              {/* Cụm 1: Trang Showcase & Tải APK */}
              <div className="min-w-0 bg-[#0B0D11] border border-white/[0.09] rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
                      isMtcGameOpen
                        ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/35'
                        : 'bg-[#C81B3A]/20 text-[#FDA4AF] border-[#C81B3A]/40'
                    }`}
                  >
                    {isMtcGameOpen ? <Eye size={17} aria-hidden="true" /> : <EyeOff size={17} aria-hidden="true" />}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-display font-semibold text-[#F8FAFC] leading-snug">
                      Trang Showcase &amp; Tải APK:{' '}
                      <span className={isMtcGameOpen ? 'text-[#10B981]' : 'text-[#FDA4AF]'}>
                        {isMtcGameOpen ? 'HIỆN CÔNG KHAI' : 'ĐANG ẨN'}
                      </span>
                    </p>
                    <p className="text-xs text-[#CBD5E1] mt-0.5 leading-snug">
                      Bật hoặc tắt trang giới thiệu &amp; tải APK với khách.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onTogglePublic}
                  className={`w-full sm:w-auto shrink-0 text-xs cursor-pointer ${
                    isMtcGameOpen ? 'btn-crimson-danger rounded-full' : 'btn-royal-primary rounded-full'
                  }`}
                >
                  {isMtcGameOpen ? (
                    <>
                      <EyeOff size={14} aria-hidden="true" />
                      <span>Ẩn Khỏi Khách</span>
                    </>
                  ) : (
                    <>
                      <Eye size={14} aria-hidden="true" />
                      <span>Bật Hiện Công Khai</span>
                    </>
                  )}
                </button>
              </div>

              {/* Cụm 2: Nút Chơi Trên Web (/play/) */}
              <div className="min-w-0 bg-[#0B0D11] border border-white/[0.09] rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
                      isWebPlayPublic
                        ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/35'
                        : 'bg-[#F5A623]/15 text-[#F5A623] border-[#F5A623]/35'
                    }`}
                  >
                    {isWebPlayPublic ? <Globe size={17} aria-hidden="true" /> : <Lock size={17} aria-hidden="true" />}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-display font-semibold text-[#F8FAFC] leading-snug">
                      Nút Chơi Trên Web (/play/):{' '}
                      <span className={isWebPlayPublic ? 'text-[#10B981]' : 'text-[#F5A623]'}>
                        {isWebPlayPublic ? 'ĐANG MỞ CÔNG KHAI' : 'CHỈ NỘI BỘ'}
                      </span>
                    </p>
                    <p className="text-xs text-[#CBD5E1] mt-0.5 leading-snug">
                      {isWebPlayPublic ? 'Khách thường đang thấy nút chơi trên web.' : 'Chỉ Admin thấy nút chơi web nội bộ.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleWebPlay}
                  className={`w-full sm:w-auto shrink-0 text-xs cursor-pointer ${
                    isWebPlayPublic ? 'btn-crimson-danger rounded-full' : 'btn-royal-primary rounded-full'
                  }`}
                >
                  {isWebPlayPublic ? (
                    <>
                      <Lock size={14} aria-hidden="true" />
                      <span>Ẩn Chơi Trên Web</span>
                    </>
                  ) : (
                    <>
                      <Globe size={14} aria-hidden="true" />
                      <span>Bật Chơi Web Công Khai</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 2. EDITORIAL HERO SECTION */}
        <section
          aria-label="Giới thiệu Mộng Thiên Cửu"
          className="relative border-b border-white/[0.09] bg-[#0B0D11] overflow-hidden"
        >
          {/* Full-bleed crisp background slide */}
          <div className="absolute inset-0 overflow-hidden">
            {slides.map((slide, index) => {
              const isActive = index === safeSlideIdx;
              return (
                <div
                  key={slide.id || index}
                  className={`absolute inset-0 transition-opacity duration-700 ${
                    isActive ? 'opacity-100 z-[1]' : 'opacity-0 z-0'
                  }`}
                >
                  <img
                    src={slide.image}
                    alt={slide.title || 'Mộng Thiên Cửu'}
                    className="w-full h-full object-cover object-[center_25%]"
                  />
                </div>
              );
            })}
            {/* Clean flat cinema scrim for sharp WCAG AA legibility */}
            <div className="absolute inset-0 z-[2] bg-[#0B0D11]/80" />
          </div>

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Left Editorial Copy & CTAs */}
            <div className="lg:col-span-7 space-y-5">
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <span className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#131720] border border-white/[0.12] text-[#10B981] font-medium">
                  <span className="w-2 h-2 rounded-full bg-[#10B981]" />
                  <span>Máy Chủ Mới — 24/7</span>
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#131720] border border-white/[0.12] text-[#F8FAFC] tabular-nums font-medium">
                  <Crown size={13} className="text-[#F5A623]" aria-hidden="true" />
                  <span>{displayVersion}</span>
                </span>
                {activeSlide.tag && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#131720] border border-white/[0.12] text-[#CBD5E1] font-medium">
                    <Flame size={13} className="text-[#F5A623]" aria-hidden="true" />
                    <span>{activeSlide.tag}</span>
                  </span>
                )}
              </div>

              <div>
                <img
                  src="/mtc-showcase/logo.png"
                  alt="Mộng Thiên Cửu"
                  className="w-60 sm:w-80 md:w-[22rem] h-auto object-contain"
                />
              </div>

              <div key={activeSlide.id || safeSlideIdx} className="mtc-fade-rise space-y-1.5">
                <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-[-0.01em] text-[#F8FAFC] leading-tight">
                  {activeSlide.title || 'Mộng Thiên Cửu — Huyền Huyễn Hòa Phong'}
                </h1>
                {activeSlide.subtitle && (
                  <p className="text-sm sm:text-base font-medium text-[#F5A623]">
                    {activeSlide.subtitle}
                  </p>
                )}
              </div>

              <div className="space-y-2 max-w-2xl">
                <p className="text-sm sm:text-base text-[#F8FAFC] leading-relaxed">
                  {displayNotice}
                </p>
                {activeSlide.description && (
                  <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
                    {activeSlide.description}
                  </p>
                )}
              </div>

              {/* Primary CTAs */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                {showWebPlayButton && (
                  <a
                    href={resolvedWebPlayUrl}
                    className="btn-royal-primary rounded-full !min-h-[48px] px-6 text-sm sm:text-base"
                  >
                    <Play size={17} className="shrink-0 fill-current" aria-hidden="true" />
                    <span>{isAdmin && !isWebPlayPublic ? 'Chơi Trên Web (Nội Bộ)' : 'Chơi Ngay Trên Web'}</span>
                    <span className="px-2 py-0.5 rounded bg-white/15 border border-white/20 text-white text-xs font-semibold">
                      {isAdmin && !isWebPlayPublic ? 'Nội bộ' : 'PC / iOS / Android'}
                    </span>
                  </a>
                )}

                <a
                  href={rawApkUrl}
                  download="MongThienCuu_s0_beta_online.apk"
                  className="btn-amber-gold rounded-full !min-h-[48px] px-6 text-sm sm:text-base"
                >
                  <Download size={17} className="shrink-0" aria-hidden="true" />
                  <span>Tải APK Android</span>
                  <span className="px-2 py-0.5 rounded bg-[#0D1117]/15 border border-[#0D1117]/25 text-[#0D1117] tabular-nums text-xs font-bold">
                    {displayVersion}
                  </span>
                </a>

                <button
                  type="button"
                  onClick={scrollToClasses}
                  className="btn-cinema-secondary rounded-full !min-h-[48px] px-4 text-sm sm:text-base cursor-pointer"
                >
                  <Compass size={17} aria-hidden="true" />
                  <span>Khám Phá Hệ Phái</span>
                </button>
              </div>

              <div className="space-y-1.5 pt-1 text-xs text-[#CBD5E1]">
                {showWebPlayButton ? (
                  <p className="leading-relaxed">
                    Chơi mượt trực tiếp trên <strong className="text-[#F8FAFC]">PC, iPhone (iOS) &amp; Android</strong> qua{' '}
                    <a href={resolvedWebPlayUrl} className="text-[#38BDF8] underline hover:text-[#F8FAFC] font-medium">
                      shoptiengaming.com/play
                    </a>{' '}
                    đồng bộ Ví ShopTiếnGaming.
                  </p>
                ) : (
                  <p className="leading-relaxed">
                    Cài đặt bộ cài <strong className="text-[#F8FAFC]">APK Android chính thức</strong> — tự động cập nhật OTA &amp; đồng bộ Ví ShopTiếnGaming.
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#CBD5E1]">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck size={14} className="text-[#10B981]" aria-hidden="true" />
                    <span>{showWebPlayButton ? 'Chơi ngay không cần cài đặt' : 'Bộ cài Android chính thức'}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles size={14} className="text-[#F5A623]" aria-hidden="true" />
                    <span>Đồ họa 3D Hòa Phong mượt mà</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Right Crisp Editorial Showcase Frame & Thumbnails */}
            <div className="lg:col-span-5 flex flex-col items-center">
              <div className="relative w-full max-w-[400px] aspect-[4/5] rounded-2xl overflow-hidden border border-white/[0.12] bg-[#131720] shadow-2xl img-outline-dark">
                {slides.map((slide, index) => {
                  const isActive = index === safeSlideIdx;
                  return (
                    <img
                      key={slide.id || index}
                      src={slide.image}
                      alt={slide.title || 'Mộng Thiên Cửu Artwork'}
                      className={`absolute inset-0 w-full h-full object-cover object-[center_25%] transition-opacity duration-500 ${
                        isActive ? 'opacity-100' : 'opacity-0'
                      }`}
                    />
                  );
                })}

                {/* Top Controls */}
                <div className="absolute top-3 inset-x-3 z-20 flex items-center justify-between">
                  <span className="px-2.5 py-1 rounded-full bg-[#0B0D11]/90 border border-white/[0.14] tabular-nums text-xs font-semibold text-[#F8FAFC]">
                    {safeSlideIdx + 1} / {slides.length || 1}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setIsAutoPlay((prev) => !prev)}
                      aria-label={isAutoPlay ? 'Tạm dừng trình chiếu' : 'Tiếp tục trình chiếu'}
                      className="w-8 h-8 rounded-full bg-[#0B0D11]/90 hover:bg-[#1B202C] border border-white/[0.14] text-[#F8FAFC] flex items-center justify-center transition-colors duration-150 cursor-pointer"
                    >
                      {isAutoPlay ? <Pause size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => stepSlide(-1)}
                      aria-label="Ảnh trước"
                      className="w-8 h-8 rounded-full bg-[#0B0D11]/90 hover:bg-[#1B202C] border border-white/[0.14] text-[#F8FAFC] flex items-center justify-center transition-colors duration-150 cursor-pointer"
                    >
                      <ChevronLeft size={15} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => stepSlide(1)}
                      aria-label="Ảnh tiếp theo"
                      className="w-8 h-8 rounded-full bg-[#0B0D11]/90 hover:bg-[#1B202C] border border-white/[0.14] text-[#F8FAFC] flex items-center justify-center transition-colors duration-150 cursor-pointer"
                    >
                      <ChevronRight size={15} aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Bottom Caption Bar (stays clean at bottom without fogging artwork) */}
                <div className="absolute bottom-0 inset-x-0 z-20 bg-[#0B0D11]/95 border-t border-white/[0.09] px-4 py-3 space-y-0.5">
                  <p className="text-[11px] font-semibold text-[#F5A623] truncate">
                    {activeSlide.tag}
                  </p>
                  <p className="font-display text-sm font-bold text-[#F8FAFC] truncate">
                    {activeSlide.title}
                  </p>
                </div>
              </div>

              {/* Interactive Slide Thumbnails */}
              {slides.length > 1 && (
                <div className="grid grid-cols-5 gap-2 w-full max-w-[400px] mt-3">
                  {slides.map((slide, index) => {
                    const isActive = index === safeSlideIdx;
                    return (
                      <button
                        key={slide.id || index}
                        type="button"
                        onClick={() => setSlideIdx(index)}
                        aria-label={`Chọn cảnh ${slide.title || index + 1}`}
                        className={`relative aspect-square rounded-lg overflow-hidden border img-outline-dark transition-[opacity,border-color] duration-150 cursor-pointer ${
                          isActive
                            ? 'border-[#0A58CA] ring-2 ring-[#0A58CA]/45 opacity-100'
                            : 'border-white/[0.12] opacity-65 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={slide.image}
                          alt={slide.title || `Slide ${index + 1}`}
                          className="w-full h-full object-cover object-center"
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Bottom Editorial Specs Strip */}
          {quickPillars.length > 0 && (
            <div className="relative z-10 border-t border-white/[0.09] bg-[#131720]">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.09]">
                {quickPillars.map((pillar, index) => {
                  const PillarIcon = PILLAR_ICONS[index % PILLAR_ICONS.length];
                  return (
                    <div
                      key={pillar.id || index}
                      className="py-4 sm:px-5 first:sm:pl-0 last:sm:pr-0 flex items-start gap-3"
                    >
                      <PillarIcon size={16} className="text-[#F5A623] shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-2 flex-wrap">
                          <span className="font-display text-sm font-bold text-[#F8FAFC]">
                            {pillar.value}
                          </span>
                          <span className="text-xs text-[#94A3B8]">{pillar.title}</span>
                        </div>
                        <p className="text-xs text-[#CBD5E1] leading-snug mt-0.5">
                          {pillar.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* 3. TỨ ĐẠI HỆ PHÁI — THỨC TỈNH HUYẾT MẠCH */}
        {activeClass && (
          <section id="mtc-classes-section" aria-label="Tứ Đại Hệ Phái" className="scroll-mt-20 border-b border-white/[0.09] bg-[#0B0D11] py-12 sm:py-16">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <SectionHeading
                title="Tứ Đại Hệ Phái — Thức Tỉnh Huyết Mạch"
                subtitle="Bốn con đường tu luyện mang sức mạnh ngũ hành và tuyệt kỹ độc tôn, tự do chuyển hóa phong cách chiến đấu."
              />

              {/* Class Selector Tabs */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
                {classes.map((cls) => {
                  const isSelected = cls.id === activeClass.id;
                  const theme = CLASS_VISUAL_THEMES[cls.id] || CLASS_VISUAL_THEMES.kiemsi;
                  const TabIcon = theme.Icon;
                  return (
                    <button
                      key={cls.id}
                      type="button"
                      onClick={() => setSelectedClassId(cls.id)}
                      className={`group text-left rounded-2xl border p-3.5 transition-colors duration-150 cursor-pointer relative overflow-hidden min-h-[68px] ${
                        isSelected
                          ? theme.tabActive
                          : 'bg-[#131720] border-white/[0.09] hover:border-white/[0.18] hover:bg-[#1B202C]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {cls.portraitImg ? (
                            <img
                              src={cls.portraitImg}
                              alt={cls.name}
                              className={`w-10 h-10 rounded-lg object-cover object-top border bg-[#0B0D11] img-outline-dark shrink-0 ${
                                isSelected ? 'border-[#0A58CA]' : 'border-white/[0.12]'
                              }`}
                            />
                          ) : (
                            <div
                              className={`w-9 h-9 rounded-lg flex items-center justify-center border shrink-0 ${
                                isSelected
                                  ? theme.pill
                                  : 'bg-[#0B0D11] border-white/[0.09] text-[#CBD5E1]'
                              }`}
                            >
                              <TabIcon size={17} aria-hidden="true" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-display text-sm sm:text-base font-bold leading-tight truncate text-[#F8FAFC]">
                              {cls.name}
                            </p>
                            <p className="text-xs text-[#CBD5E1] truncate mt-0.5">{cls.roleLabel}</p>
                          </div>
                        </div>
                        <span className="text-[11px] font-medium text-[#94A3B8] self-start shrink-0 hidden sm:inline">
                          {cls.element}
                        </span>
                      </div>
                      {isSelected && (
                        <span className={`absolute bottom-0 inset-x-0 h-0.5 ${theme.barFill}`} />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Active Class Stage */}
              <div className={`bg-[#131720] border border-white/[0.09] rounded-2xl ${activeTheme.stageBorder} overflow-hidden grid grid-cols-1 lg:grid-cols-12`}>
                {/* Left Character Visual + Official Calligraphic PNGs */}
                <div className="lg:col-span-6 relative min-h-[440px] sm:min-h-[520px] flex flex-col justify-between overflow-hidden bg-[#0B0D11]">
                  <img
                    key={`bg-${activeClass.id}`}
                    src={activeClass.artworkImg}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full object-cover object-center opacity-75 transition-opacity duration-300"
                  />

                  <div className="absolute inset-0 bg-[#0B0D11]/35" />

                  {/* Official Full-Body Character Art Centered on Stage */}
                  {activeClass.characterImg && (
                    <div className="absolute inset-x-0 top-6 bottom-12 z-[5] flex items-center justify-center pointer-events-none px-4">
                      <img
                        key={`char-${activeClass.id}`}
                        src={activeClass.characterImg}
                        alt={`Nhân vật ${activeClass.name}`}
                        className="mtc-fade-rise max-h-full max-w-[88%] w-auto h-auto object-contain drop-shadow-[0_18px_36px_rgba(0,0,0,0.85)]"
                      />
                    </div>
                  )}

                  {/* Top Official Calligraphy Layer */}
                  <div className="relative z-10 p-4 sm:p-5 flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2 bg-[#0B0D11]/90 border border-white/[0.12] rounded-xl p-2.5">
                      {activeClass.nameImg && (
                        <div className="w-16 sm:w-20 aspect-square overflow-hidden flex items-start shrink-0">
                          <img
                            src={activeClass.nameImg}
                            alt={`Thư pháp ${activeClass.name}`}
                            className="w-full h-auto -translate-y-[7%] object-contain"
                          />
                        </div>
                      )}
                      {activeClass.roleImg && (
                        <img
                          src={activeClass.roleImg}
                          alt={activeClass.roleLabel}
                          className="h-20 sm:h-24 w-auto object-contain"
                        />
                      )}
                    </div>

                    {activeClass.loreImg && (
                      <div className="bg-[#0B0D11]/90 border border-white/[0.12] rounded-xl px-2.5 py-2.5">
                        <div className="w-20 sm:w-24 aspect-[5/7] overflow-hidden relative">
                          <img
                            src={activeClass.loreImg}
                            alt={`Châm ngôn ${activeClass.name}`}
                            className="w-full h-auto -translate-y-[11%] object-contain"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Bottom Meta Tags on Artwork */}
                  <div className="relative z-10 p-4 sm:p-5 flex flex-wrap items-center gap-2 bg-[#0B0D11]/85 border-t border-white/[0.08]">
                    <span className={`px-2.5 py-1 rounded-lg border text-xs font-semibold ${activeTheme.pill}`}>
                      Hệ: {activeClass.element}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-[#131720] border border-white/[0.12] text-xs font-medium text-[#F8FAFC]">
                      Vũ khí: {activeClass.weapon}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-[#131720] border border-white/[0.12] text-xs font-medium text-[#F5A623] inline-flex items-center gap-1 tabular-nums">
                      <Star size={12} className="fill-[#F5A623] text-[#F5A623]" aria-hidden="true" />
                      <span>Độ khó: {activeClass.difficulty}</span>
                    </span>
                  </div>
                </div>

                {/* Right Details: Lore, 5-Bar Stats & 3 Signature Skills */}
                <div className="lg:col-span-6 p-5 sm:p-7 flex flex-col justify-between gap-6 bg-[#131720]">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[#CBD5E1]">
                          {activeClass.roleLabel}
                        </p>
                        <h3 className={`font-display text-2xl sm:text-3xl font-bold ${activeTheme.titleColor}`}>
                          {activeClass.name}
                        </h3>
                      </div>
                      <span className={`px-2.5 py-1 rounded-lg border text-xs font-semibold ${activeTheme.pill}`}>
                        {activeClass.element}
                      </span>
                    </div>
                    <p className="text-sm text-[#CBD5E1] leading-relaxed">{activeClass.loreText}</p>
                  </div>

                  {/* 5-Bar Combat Stat Meters */}
                  <div className="bg-[#0B0D11] border border-white/[0.09] rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="font-display text-xs font-semibold text-[#F8FAFC] flex items-center gap-1.5">
                        <Award size={14} className="text-[#F5A623]" aria-hidden="true" />
                        <span>Chỉ Số Chiến Đấu</span>
                      </p>
                      <span className="tabular-nums text-[11px] text-[#94A3B8] font-medium">
                        Thang điểm 100
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {STAT_METRICS.map((metric) => {
                        const rawValue = Number(activeClass.stats?.[metric.key] ?? 0);
                        const clamped = Math.max(0, Math.min(100, rawValue));
                        const MetricIcon = metric.Icon;
                        return (
                          <div key={metric.key} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="inline-flex items-center gap-1.5 font-medium text-[#F8FAFC]">
                                <MetricIcon size={13} className="text-[#CBD5E1]" aria-hidden="true" />
                                <span>{metric.label}</span>
                              </span>
                              <span className="font-semibold text-[#F8FAFC] tabular-nums">{clamped}</span>
                            </div>
                            <div className="h-2 w-full rounded-full bg-[#131720] border border-white/[0.09] overflow-hidden">
                              <div
                                className={`h-full rounded-full ${activeTheme.barFill} transition-[width] duration-500 ease-out`}
                                style={{ width: `${clamped}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* 3 Signature Skills */}
                  <div className="space-y-2.5">
                    <p className="font-display text-xs font-semibold text-[#F8FAFC] flex items-center gap-1.5">
                      <Scroll size={14} className="text-[#F5A623]" aria-hidden="true" />
                      <span>Tuyệt Kỹ Trấn Phái</span>
                    </p>
                    <div className="space-y-2">
                      {(activeClass.skills || []).slice(0, 3).map((skill, idx) => (
                        <div
                          key={skill.name || idx}
                          className="bg-[#0B0D11] border border-white/[0.09] rounded-xl p-3 flex items-start gap-3"
                        >
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold shrink-0 ${activeTheme.skillBadge}`}
                          >
                            Chiêu {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#F8FAFC]">{skill.name}</p>
                            <p className="text-xs text-[#CBD5E1] leading-relaxed mt-0.5">{skill.desc}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* 4. HOẠT ĐỘNG & PHÚC LỢI ĐẶC SẮC */}
        {eventBanners.length > 0 && (
          <section aria-label="Hoạt Động Và Phúc Lợi Đặc Sắc" className="border-b border-white/[0.09] bg-[#131720] py-12 sm:py-16">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <SectionHeading
                title="Phúc Lợi Đặc Sắc Khai Mở"
                subtitle="Chuỗi sự kiện tân thủ, thần khí thượng cổ, tọa kỵ huyền thú và long ngọc truyền thuyết đồng hành trên mọi chặng đường."
              />

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {eventBanners.map((banner, index) => (
                  <article
                    key={banner.id || index}
                    className="group bg-[#0B0D11] border border-white/[0.09] hover:border-[#0A58CA]/60 rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5 transition-colors duration-150"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#131720] border border-[#F5A623]/30 text-[#F5A623] text-xs font-semibold">
                        <Sparkles size={12} aria-hidden="true" />
                        <span>{banner.tag}</span>
                      </span>
                      <span className="tabular-nums text-xs font-medium text-[#94A3B8]">
                        #{index + 1}
                      </span>
                    </div>

                    {/* Crisp Official Event Banner */}
                    <div className="relative rounded-xl overflow-hidden bg-[#131720] border border-white/[0.09] img-outline-dark aspect-[18/5] flex items-center justify-center">
                      <img
                        src={banner.image}
                        alt={banner.title}
                        className="w-full h-full object-contain group-hover:scale-[1.02] transition-transform duration-300"
                      />
                    </div>

                    <div className="space-y-2">
                      <div>
                        <h3 className="font-display text-base sm:text-lg font-bold text-[#F8FAFC]">
                          {banner.title}
                        </h3>
                        <p className="text-xs font-medium text-[#F5A623] mt-0.5">
                          {banner.subtitle}
                        </p>
                      </div>
                      {banner.highlight && (
                        <p className="text-xs text-[#CBD5E1] leading-relaxed bg-[#131720] border border-white/[0.09] rounded-lg px-3.5 py-2.5">
                          {banner.highlight}
                        </p>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* 5. VẠN GIỚI KỲ QUAN — LỘ TRÌNH CHINH PHỤC (+ LIGHTBOX) */}
        {features.length > 0 && (
          <section aria-label="Vạn Giới Kỳ Quan" className="border-b border-white/[0.09] bg-[#0B0D11] py-12 sm:py-16">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <SectionHeading
                title="Vạn Giới Kỳ Quan — Lộ Trình Chinh Phục"
                subtitle="Khám phá các cột mốc cảnh giới, săn Đại Yêu Man Hoang, tranh đoạt chiến trường liên server và kết duyên chốn tiên cảnh."
              />

              {/* Underline Filter Tabs */}
              <div className="border-b border-white/[0.09] flex items-center gap-6 overflow-x-auto no-scrollbar mb-8">
                {FEATURE_FILTERS.map((filter) => {
                  const count =
                    filter.id === 'all'
                      ? features.length
                      : features.filter((f) => f.category === filter.id).length;
                  const isActive = activeCategory === filter.id;
                  return (
                    <button
                      key={filter.id}
                      type="button"
                      onClick={() => {
                        setActiveCategory(filter.id);
                        setLightboxFeatureId(null);
                      }}
                      className={`min-h-[42px] py-2.5 text-xs sm:text-sm border-b-2 transition-colors duration-150 inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'border-[#0A58CA] text-[#F8FAFC] font-semibold'
                          : 'border-transparent text-[#CBD5E1] hover:text-[#F8FAFC] font-medium'
                      }`}
                    >
                      <span>{filter.label}</span>
                      <span className="tabular-nums text-xs text-[#94A3B8]">
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Crisp Features Poster Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredFeatures.map((item) => {
                  const badgeClass =
                    CATEGORY_BADGE_STYLES[item.category] ||
                    'bg-[#F5A623]/15 border-[#F5A623]/35 text-[#F5A623]';
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setLightboxFeatureId(item.id)}
                      className="group relative text-left rounded-2xl overflow-hidden bg-[#131720] border border-white/[0.09] hover:border-[#0A58CA]/60 p-2.5 gap-3 transition-colors duration-150 cursor-pointer flex flex-col"
                    >
                      <div className="relative aspect-[3/4] w-full rounded-xl overflow-hidden bg-[#0B0D11] img-outline-dark">
                        <img
                          src={item.image}
                          alt={item.title}
                          className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-500"
                        />

                        {/* Top Badges */}
                        <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2">
                          <span className="px-2 py-0.5 rounded-md bg-[#0B0D11]/90 border border-white/[0.14] text-[#F8FAFC] tabular-nums text-[11px] font-semibold">
                            {item.levelReq}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold bg-[#0B0D11]/90 ${badgeClass}`}
                          >
                            {item.categoryLabel}
                          </span>
                        </div>

                        {/* Zoom Hint */}
                        <div className="absolute bottom-3 right-3 w-8 h-8 rounded-lg bg-[#0B0D11]/90 border border-white/[0.14] text-[#F8FAFC] flex items-center justify-center transition-colors duration-150 group-hover:bg-[#0A58CA] group-hover:border-[#38BDF8]/40 group-hover:text-white">
                          <ZoomIn size={15} aria-hidden="true" />
                        </div>
                      </div>

                      <div className="px-1.5 pb-1.5 space-y-2 flex-1 flex flex-col justify-between">
                        <div className="space-y-1.5">
                          <h3 className="font-display text-base font-bold text-[#F8FAFC]">
                            {item.title}
                          </h3>
                          <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
                            {item.summary}
                          </p>
                        </div>
                        <span className="pt-1 text-xs font-semibold text-[#38BDF8] inline-flex items-center gap-1">
                          <span>Phóng to toàn cảnh</span>
                          <ChevronRight size={13} aria-hidden="true" />
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* 6. THẾ GIỚI SƠN HÀ CỬU CHÂU + GRAND FOOTER DOWNLOAD CTA */}
        <section aria-label="Thế Giới Sơn Hà Cửu Châu" className="bg-[#131720] py-12 sm:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            {worldHighlights.length > 0 && (
              <div>
                <SectionHeading
                  title="Thế Giới Huyền Ảo Cửu Châu"
                  subtitle="Từ hoa anh đào rợp bóng cố đô đến chiến trường Cửu Châu rộng lớn — từng khung cảnh đều thấm đẫm mỹ học Hòa Phong."
                />

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {worldHighlights.map((scene, index) => (
                    <article
                      key={scene.id || index}
                      className="group rounded-2xl overflow-hidden bg-[#0B0D11] border border-white/[0.09] hover:border-[#0A58CA]/60 p-2.5 flex flex-col gap-3 transition-colors duration-150"
                    >
                      <div className="aspect-[3/4] w-full rounded-xl overflow-hidden bg-[#131720] img-outline-dark">
                        <img
                          src={scene.image}
                          alt={scene.title}
                          className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500"
                        />
                      </div>

                      <div className="px-2 pb-2 space-y-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F5A623]">
                          <Mountain size={13} aria-hidden="true" />
                          <span>{scene.subtitle}</span>
                        </span>
                        <h3 className="font-display text-lg font-bold text-[#F8FAFC]">
                          {scene.title}
                        </h3>
                        <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
                          {scene.description}
                        </p>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}

            {/* Grand Footer Download CTA Card */}
            <div className="bg-[#0B0D11] border border-white/[0.09] rounded-2xl p-7 sm:p-12 text-center relative overflow-hidden">
              <div className="max-w-2xl mx-auto space-y-5 relative z-10">
                <img
                  src="/mtc-showcase/logo.png"
                  alt="Mộng Thiên Cửu"
                  className="w-48 sm:w-64 h-auto mx-auto object-contain"
                />

                <div className="flex flex-wrap items-center justify-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-[#10B981]/15 border border-[#10B981]/35 text-[#10B981] text-xs font-semibold">
                    Thế Giới Mở — Trực Tuyến 24/7
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-[#131720] border border-white/[0.12] text-[#F8FAFC] tabular-nums text-xs font-semibold">
                    {displayVersion}
                  </span>
                </div>

                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F8FAFC]">
                  Sẵn Sàng Bước Vào Cõi Mộng Thiên Cửu
                </h2>
                <p className="text-sm sm:text-base text-[#CBD5E1] leading-relaxed">
                  Triệu hồi Cửu Vĩ Huyền Hồ, chọn lựa Tứ Đại Hệ Phái và viết nên truyền kỳ của riêng bạn trong thế giới Tiên Hiệp Hòa Phong.
                </p>

                <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                  {showWebPlayButton && (
                    <a
                      href={resolvedWebPlayUrl}
                      className="btn-royal-primary rounded-full !min-h-[48px] px-7 text-sm sm:text-base"
                    >
                      <Play size={18} className="fill-current" aria-hidden="true" />
                      <span>{isAdmin && !isWebPlayPublic ? 'Chơi Trên Web (Nội Bộ)' : 'Chơi Ngay Trên Web'}</span>
                      {isAdmin && !isWebPlayPublic && (
                        <span className="px-2 py-0.5 rounded bg-white/15 border border-white/20 text-white text-xs font-bold">
                          Nội bộ
                        </span>
                      )}
                    </a>
                  )}
                  <a
                    href={rawApkUrl}
                    download="MongThienCuu_s0_beta_online.apk"
                    className="btn-amber-gold rounded-full !min-h-[48px] px-7 text-sm sm:text-base"
                  >
                    <Download size={18} aria-hidden="true" />
                    <span>Tải APK Android</span>
                  </a>
                </div>
              </div>
            </div>

            {/* Sticky Desktop Quick-Launch Bar */}
            <div className="hidden md:flex sticky bottom-4 z-30 justify-center pointer-events-none">
              <div className="pointer-events-auto bg-[#0B0D11]/95 rounded-xl px-4 py-2.5 flex items-center gap-3 border border-white/[0.12] shadow-2xl">
                <span className="text-xs font-display font-semibold text-[#F8FAFC] px-1">
                  Mộng Thiên Cửu <span className="text-[#CBD5E1]">{displayVersion}</span>
                </span>
                {showWebPlayButton && (
                  <a
                    href={resolvedWebPlayUrl}
                    className="btn-royal-primary rounded-full !min-h-[38px] !py-1.5 !px-3.5 text-xs"
                  >
                    <Play size={13} className="fill-current" aria-hidden="true" />
                    <span>Chơi Web</span>
                  </a>
                )}
                <a
                  href={rawApkUrl}
                  download="MongThienCuu_s0_beta_online.apk"
                  className="btn-amber-gold rounded-full !min-h-[38px] !py-1.5 !px-3.5 text-xs"
                >
                  <Download size={13} aria-hidden="true" />
                  <span>Tải APK Android</span>
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Lightbox Modal for Vạn Giới Kỳ Quan */}
      {activeLightboxItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeLightboxItem.title}
          onClick={() => setLightboxFeatureId(null)}
          className="fixed inset-0 z-[90] bg-[#0B0D11]/90 flex items-center justify-center p-4 sm:p-6 overscroll-contain"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="modal-enter bg-[#131720] border border-white/[0.12] relative w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl p-4 sm:p-6 shadow-2xl"
          >
            {/* Top Toolbar */}
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/[0.09]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-[#0B0D11] border border-white/[0.1] text-[#F5A623] tabular-nums text-xs font-semibold">
                  {activeLightboxItem.levelReq}
                </span>
                <span
                  className={`px-2.5 py-1 rounded-lg border text-xs font-semibold ${
                    CATEGORY_BADGE_STYLES[activeLightboxItem.category] ||
                    'bg-[#1B202C] border-white/[0.1] text-[#F8FAFC]'
                  }`}
                >
                  {activeLightboxItem.categoryLabel}
                </span>
                <span className="tabular-nums text-xs font-medium text-[#CBD5E1]">
                  {lightboxIndex + 1} / {filteredFeatures.length}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setLightboxFeatureId(null)}
                aria-label="Đóng xem ảnh"
                className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.14] text-[#F8FAFC] flex items-center justify-center transition-colors duration-150 cursor-pointer shrink-0"
              >
                <X size={17} aria-hidden="true" />
              </button>
            </div>

            {/* Poster Image + Navigation */}
            <div className="relative my-4 flex items-center justify-center bg-[#0B0D11] border border-white/[0.09] rounded-xl p-2 sm:p-4">
              {filteredFeatures.length > 1 && (
                <button
                  type="button"
                  onClick={() => stepLightbox(-1)}
                  aria-label="Tính năng trước"
                  className="absolute left-2 sm:left-4 z-10 w-9 h-9 rounded-full bg-[#131720] hover:bg-[#1B202C] text-[#F8FAFC] border border-white/[0.14] flex items-center justify-center transition-colors duration-150 cursor-pointer"
                >
                  <ChevronLeft size={18} aria-hidden="true" />
                </button>
              )}

              <img
                src={activeLightboxItem.image}
                alt={activeLightboxItem.title}
                className="max-h-[65vh] w-auto rounded-lg object-contain img-outline-dark"
              />

              {filteredFeatures.length > 1 && (
                <button
                  type="button"
                  onClick={() => stepLightbox(1)}
                  aria-label="Tính năng tiếp theo"
                  className="absolute right-2 sm:right-4 z-10 w-9 h-9 rounded-full bg-[#131720] hover:bg-[#1B202C] text-[#F8FAFC] border border-white/[0.14] flex items-center justify-center transition-colors duration-150 cursor-pointer"
                >
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Caption */}
            <div className="space-y-1.5 text-center max-w-2xl mx-auto">
              <h3 className="font-display text-lg font-bold text-[#F8FAFC]">
                {activeLightboxItem.title}
              </h3>
              <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
                {activeLightboxItem.summary}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
