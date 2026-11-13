"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { Sparkles, ChevronLeft, ChevronRight, Tag, ArrowRight, Check } from "lucide-react";
import { PromoBanner } from "@/lib/api";

interface AutoPromoBannerProps {
  banners?: PromoBanner[];
  onSelectCategory?: (categoryName: string) => void;
  className?: string;
}

export default function AutoPromoBanner({
  banners = [],
  onSelectCategory,
  className = "",
}: AutoPromoBannerProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Touch Swipe State
  const touchStartXRef = useRef<number>(0);
  const touchEndXRef = useRef<number>(0);

  const activeBanners = banners.filter((b) => b.is_active);

  const handleNext = useCallback(() => {
    if (activeBanners.length === 0) return;
    setCurrentIndex((prev) => (prev + 1) % activeBanners.length);
  }, [activeBanners.length]);

  const handlePrev = useCallback(() => {
    if (activeBanners.length === 0) return;
    setCurrentIndex((prev) => (prev - 1 + activeBanners.length) % activeBanners.length);
  }, [activeBanners.length]);

  // Auto-slide effect every 4 seconds
  useEffect(() => {
    if (isPaused || activeBanners.length <= 1) return;

    timerRef.current = setInterval(() => {
      handleNext();
    }, 4000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPaused, activeBanners.length, handleNext]);

  // Touch Handlers for Mobile Swipe
  const handleTouchStart = (e: React.TouchEvent) => {
    setIsPaused(true);
    touchStartXRef.current = e.touches[0].clientX;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    touchEndXRef.current = e.touches[0].clientX;
  };

  const handleTouchEnd = () => {
    setIsPaused(false);
    const diffX = touchStartXRef.current - touchEndXRef.current;
    const minSwipeDistance = 40;

    if (touchEndXRef.current > 0) {
      if (diffX > minSwipeDistance) {
        // Swiped Left -> Next slide
        handleNext();
      } else if (diffX < -minSwipeDistance) {
        // Swiped Right -> Prev slide
        handlePrev();
      }
    }
    touchStartXRef.current = 0;
    touchEndXRef.current = 0;
  };

  // Copy promo code handler
  const handleCopyCode = (e: React.MouseEvent, code: string) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2500);
  };

  if (!activeBanners || activeBanners.length === 0) return null;

  return (
    <div
      id="auto-sliding-promo-banner"
      className={`relative w-full rounded-2xl overflow-hidden shadow-xs border border-[#E3E0DE] bg-[#5C5346] select-none my-1.5 sm:my-2 ${className}`}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Sliding Track */}
      <div
        className="flex transition-transform duration-500 ease-out"
        style={{ transform: `translateX(-${currentIndex * 100}%)` }}
      >
        {activeBanners.map((banner, idx) => {
          return (
            <div
              key={banner.id || idx}
              className="w-full flex-shrink-0 relative h-28 sm:h-36 overflow-hidden cursor-pointer"
              onClick={() => {
                if (banner.target_category && onSelectCategory) {
                  onSelectCategory(banner.target_category);
                }
              }}
            >
              {/* Background Dish / Offer Image */}
              {banner.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={banner.image_url}
                  alt={banner.title}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover object-center"
                  loading="lazy"
                />
              ) : (
                <div
                  className={`absolute inset-0 bg-gradient-to-r ${
                    banner.bg_gradient || "from-[#8C6057] to-[#5C5346]"
                  }`}
                />
              )}

              {/* Contrast Gradient Overlays for High Legibility */}
              <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-transparent" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />

              {/* Content Overlay */}
              <div className="absolute inset-0 p-3.5 sm:p-4 flex flex-col justify-between z-10">
                {/* Top Badge */}
                <div className="flex items-center justify-between">
                  {banner.badge ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#8C6057] text-white text-[10px] font-extrabold uppercase tracking-wider shadow-sm border border-white/20">
                      <Sparkles className="w-2.5 h-2.5" />
                      <span>{banner.badge}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#D9EAD6] text-[#2F4F2F] text-[10px] font-bold uppercase tracking-wider">
                      <span>Chef's Offer 🌟</span>
                    </span>
                  )}

                  {/* Promo Code Chip */}
                  {banner.code && (
                    <button
                      onClick={(e) => handleCopyCode(e, banner.code!)}
                      className="px-2 py-0.5 rounded-lg bg-white/90 backdrop-blur-md text-[#5C5346] hover:bg-white text-[10px] font-bold flex items-center gap-1 transition-all active:scale-95 shadow-xs border border-white/40 cursor-pointer"
                      title="Click to copy promo code"
                    >
                      {copiedCode === banner.code ? (
                        <>
                          <Check className="w-2.5 h-2.5 text-emerald-600 stroke-[3]" />
                          <span className="text-emerald-700 font-extrabold">Copied!</span>
                        </>
                      ) : (
                        <>
                          <Tag className="w-2.5 h-2.5 text-[#8C6057]" />
                          <span>USE: {banner.code}</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                {/* Bottom Headline & Call To Action */}
                <div className="flex items-end justify-between gap-3">
                  <div className="max-w-[75%] min-w-0">
                    <h3 className="text-white font-extrabold text-sm sm:text-base leading-tight drop-shadow-sm truncate">
                      {banner.title}
                    </h3>
                    {banner.subtitle && (
                      <p className="text-[#E3E0DE] text-[11px] sm:text-xs leading-snug line-clamp-1 mt-0.5 drop-shadow-xs font-normal">
                        {banner.subtitle}
                      </p>
                    )}
                  </div>

                  {banner.target_category && (
                    <div className="shrink-0">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white text-[#5C5346] text-[10px] font-extrabold shadow-sm hover:bg-[#D9EAD6] transition-colors">
                        <span>View</span>
                        <ArrowRight className="w-3 h-3 text-[#8C6057]" />
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Manual Arrow Buttons for Desktop */}
      {activeBanners.length > 1 && (
        <>
          <button
            onClick={handlePrev}
            className="hidden sm:flex absolute left-2 top-1/2 -translate-y-1/2 z-20 w-6 h-6 rounded-full bg-black/40 hover:bg-black/70 text-white items-center justify-center backdrop-blur-sm transition-all"
            aria-label="Previous banner"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleNext}
            className="hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 z-20 w-6 h-6 rounded-full bg-black/40 hover:bg-black/70 text-white items-center justify-center backdrop-blur-sm transition-all"
            aria-label="Next banner"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </>
      )}

      {/* Pagination Dot Indicators */}
      {activeBanners.length > 1 && (
        <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5">
          {activeBanners.map((_, idx) => (
            <button
              key={idx}
              onClick={(e) => {
                e.stopPropagation();
                setCurrentIndex(idx);
              }}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                currentIndex === idx
                  ? "w-4 bg-white shadow-xs"
                  : "w-1.5 bg-white/40 hover:bg-white/70"
              }`}
              aria-label={`Go to slide ${idx + 1}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
