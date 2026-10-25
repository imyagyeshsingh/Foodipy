"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  X,
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Sparkles,
  QrCode,
  Utensils,
  ShoppingBag,
  Flame,
  CheckCircle2,
  ArrowRight,
  Maximize2,
  Clock,
  Layers,
  ChefHat,
  Bell,
  ExternalLink,
} from "lucide-react";
import { playNotificationChime } from "@/lib/useWebSocket";

interface SystemDemoModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface DemoChapter {
  id: string;
  title: string;
  subtitle: string;
  durationMs: number;
  highlightText: string;
}

const CHAPTERS: DemoChapter[] = [
  {
    id: "qr_scan",
    title: "1. Table QR Scan",
    subtitle: "Customer sits down & scans QR code",
    durationMs: 7000,
    highlightText: "Zero app downloads. Direct instant web experience linked to Table 01.",
  },
  {
    id: "visual_menu",
    title: "2. Visual Food Menu",
    subtitle: "High-resolution photos & chef details",
    durationMs: 8000,
    highlightText: "Eliminates ordering doubt with appetite-inducing photos & dietary tags.",
  },
  {
    id: "cart_dispatch",
    title: "3. 1-Tap Ordering",
    subtitle: "Instant dining cart & direct kitchen dispatch",
    durationMs: 7000,
    highlightText: "Orders sent straight to the chef in 0 seconds without waiting for a waiter.",
  },
  {
    id: "kitchen_kds",
    title: "4. Live Kitchen KDS",
    subtitle: "Chef display system with audio chime",
    durationMs: 8000,
    highlightText: "Real-time ticket arrives instantly with sound alert & preparation timer.",
  },
  {
    id: "owner_studio",
    title: "5. Cafe Owner Studio",
    subtitle: "Table turnover, live orders & menu control",
    durationMs: 7000,
    highlightText: "Complete digital control over tables, pricing, and live floor operations.",
  },
];

export default function SystemDemoModal({ isOpen, onClose }: SystemDemoModalProps) {
  const [currentChapterIndex, setCurrentChapterIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [progressPercent, setProgressPercent] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [interactiveCartCount, setInteractiveCartCount] = useState(0);

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const startTimeRef = useRef<number>(Date.now());
  const elapsedBeforePauseRef = useRef<number>(0);

  const activeChapter = CHAPTERS[currentChapterIndex];

  // Auto-play timer logic
  useEffect(() => {
    if (!isOpen) {
      setCurrentChapterIndex(0);
      setProgressPercent(0);
      setInteractiveCartCount(0);
      return;
    }

    if (!isPlaying) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    startTimeRef.current = Date.now() - elapsedBeforePauseRef.current;

    timerRef.current = setInterval(() => {
      const elapsed = Date.now() - startTimeRef.current;
      const duration = activeChapter.durationMs;
      const pct = Math.min((elapsed / duration) * 100, 100);
      setProgressPercent(pct);

      if (elapsed >= duration) {
        // Move to next chapter
        elapsedBeforePauseRef.current = 0;
        if (currentChapterIndex < CHAPTERS.length - 1) {
          setCurrentChapterIndex((prev) => prev + 1);
          setProgressPercent(0);
        } else {
          // Loop back or finish
          setCurrentChapterIndex(0);
          setProgressPercent(0);
        }
      }
    }, 50);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isOpen, isPlaying, currentChapterIndex, activeChapter.durationMs]);

  // Sound alert on Kitchen KDS arrival (Chapter 3 to 4)
  useEffect(() => {
    if (isOpen && currentChapterIndex === 3 && soundEnabled) {
      try {
        playNotificationChime();
      } catch {
        // Audio policy fallback
      }
    }
  }, [isOpen, currentChapterIndex, soundEnabled]);

  // Handle escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSelectChapter = (index: number) => {
    elapsedBeforePauseRef.current = 0;
    setCurrentChapterIndex(index);
    setProgressPercent(0);
    setIsPlaying(true);
  };

  const handleRestart = () => {
    elapsedBeforePauseRef.current = 0;
    setCurrentChapterIndex(0);
    setProgressPercent(0);
    setIsPlaying(true);
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-6 bg-[#433C32]/75 backdrop-blur-md animate-fadeIn">
      {/* Main Cinema Player Card */}
      <div className="w-full max-w-5xl bg-[#1E1C1A] text-white rounded-3xl overflow-hidden border border-white/10 shadow-2xl flex flex-col max-h-[92vh]">
        
        {/* Top Header Bar */}
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between bg-black/40">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-[#8C6057] flex items-center justify-center shadow-sm">
              <ChefHat className="w-4 h-4 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm text-white tracking-tight">
                  Foodipy End-to-End Walkthrough
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-bold text-[10px] border border-emerald-500/30">
                  LIVE DEMO
                </span>
              </div>
              <p className="text-xs text-white/60 hidden sm:block">
                Table QR Scan &bull; Visual Gastronomy &bull; 1-Tap Ordering &bull; Kitchen KDS
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setSoundEnabled(!soundEnabled)}
              title={soundEnabled ? "Mute chimes" : "Enable sound chimes"}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/80 transition-colors"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-rose-400" />}
            </button>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80 hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Chapter Tabs Bar */}
        <div className="bg-black/20 border-b border-white/10 px-4 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {CHAPTERS.map((ch, idx) => {
            const isActive = idx === currentChapterIndex;
            return (
              <button
                key={ch.id}
                onClick={() => handleSelectChapter(idx)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-2 ${
                  isActive
                    ? "bg-[#8C6057] text-white shadow-sm"
                    : "bg-white/5 text-white/60 hover:text-white hover:bg-white/10"
                }`}
              >
                <span>{ch.title}</span>
                {isActive && (
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-ping" />
                )}
              </button>
            );
          })}
        </div>

        {/* Center Screen: Interactive Visual Display Arena */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-8 flex flex-col items-center justify-center bg-gradient-to-b from-[#1E1C1A] to-[#141312] min-h-[360px] sm:min-h-[440px]">
          
          {/* SCENE 1: Table QR Scan */}
          {activeChapter.id === "qr_scan" && (
            <div className="w-full max-w-2xl flex flex-col sm:flex-row items-center gap-6 sm:gap-10 animate-fadeIn">
              {/* QR Standee Simulator */}
              <div className="w-56 p-5 rounded-2xl bg-white text-stone-900 border-4 border-amber-500/30 shadow-2xl flex flex-col items-center text-center relative group">
                <div className="text-[10px] uppercase font-bold tracking-widest text-[#8C6057] mb-1">
                  Finix Cafe &bull; Table 01
                </div>
                <div className="relative w-36 h-36 p-2 bg-stone-50 rounded-xl border border-stone-200 flex items-center justify-center my-2">
                  <QrCode className="w-full h-full text-stone-900" />
                  {/* Scanning Laser Animation */}
                  <div className="absolute inset-x-2 h-1 bg-rose-500 shadow-lg shadow-rose-500/50 rounded-full animate-scanTopBottom" />
                </div>
                <div className="text-xs font-bold text-stone-800">Scan for Visual Menu</div>
                <div className="text-[10px] text-stone-500">No App Download Needed</div>
              </div>

              {/* Customer Mobile Device Connecting */}
              <div className="flex-1 space-y-3 text-center sm:text-left">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-semibold">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>Instant Mobile Onboarding</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                  Guest Sits at Table 01
                </h3>
                <p className="text-xs sm:text-sm text-stone-300 leading-relaxed font-normal">
                  Guest points their phone camera at the QR code. Within <strong>0.3 seconds</strong>, the browser opens the interactive visual dining menu mapped directly to Table 01.
                </p>
                <div className="pt-2 flex items-center gap-2 justify-center sm:justify-start">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-xs text-emerald-400 font-medium">Session Verified: Finix Cafe (Table 1)</span>
                </div>
              </div>
            </div>
          )}

          {/* SCENE 2: Visual Food Menu & Photos */}
          {activeChapter.id === "visual_menu" && (
            <div className="w-full max-w-3xl flex flex-col sm:flex-row items-center gap-6 sm:gap-8 animate-fadeIn">
              {/* Phone Mockup Screen */}
              <div className="w-64 bg-stone-950 rounded-[32px] p-2.5 border-4 border-stone-800 shadow-2xl shrink-0">
                <div className="bg-white text-stone-900 rounded-[24px] overflow-hidden p-3 space-y-3">
                  <div className="flex items-center justify-between border-b pb-2">
                    <span className="text-xs font-bold text-[#8C6057]">Finix Cafe</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[9px] font-bold">Table 01</span>
                  </div>

                  {/* Dish Card 1: Mango Shake */}
                  <div className="rounded-xl border border-stone-200 overflow-hidden shadow-xs hover:border-[#8C6057] transition-all">
                    <div className="h-24 w-full bg-amber-50 overflow-hidden relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="https://www.cookclickndevour.com/wp-content/uploads/2017/05/mango-mastani-recipe-a.jpg"
                        alt="Mango Shake"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded-full bg-black/60 text-white text-[8px] font-bold">₹199</span>
                    </div>
                    <div className="p-2">
                      <div className="text-xs font-bold text-stone-800">Mango Shake</div>
                      <div className="text-[10px] text-stone-500">Fresh mango pulp & jaggery</div>
                    </div>
                  </div>

                  {/* Dish Card 2: Crispy Paneer Burger */}
                  <div className="rounded-xl border border-stone-200 overflow-hidden shadow-xs">
                    <div className="h-20 w-full bg-stone-100 overflow-hidden relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&q=80"
                        alt="Burger"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded-full bg-black/60 text-white text-[8px] font-bold">₹240</span>
                    </div>
                    <div className="p-1.5">
                      <div className="text-xs font-bold text-stone-800">Crispy Paneer Burger</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Description */}
              <div className="space-y-3 text-center sm:text-left flex-1">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs font-semibold">
                  <Utensils className="w-3.5 h-3.5 text-rose-400" />
                  <span>Visual Appetite Architecture</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                  High-Resolution Food Photography & Reels
                </h3>
                <p className="text-xs sm:text-sm text-stone-300 leading-relaxed font-normal">
                  Customers see rich visuals of every dish before ordering. No more confusing text descriptions or PDF zooming. Embedded preparation reels and dietary flags (Vegetarian, Bestseller, Chef Special) boost customer confidence.
                </p>
                <div className="text-xs text-amber-300 font-semibold bg-amber-500/10 border border-amber-500/20 p-2.5 rounded-xl">
                  🚀 <strong>Proven Impact:</strong> Visual menus drive a <strong>+23% average order check lift</strong> from impulse cravings.
                </div>
              </div>
            </div>
          )}

          {/* SCENE 3: 1-Tap Ordering */}
          {activeChapter.id === "cart_dispatch" && (
            <div className="w-full max-w-2xl flex flex-col sm:flex-row items-center gap-6 sm:gap-8 animate-fadeIn">
              {/* Order Cart Drawer Simulator */}
              <div className="w-72 bg-white text-stone-900 rounded-3xl p-4 border border-stone-200 shadow-2xl space-y-3 shrink-0">
                <div className="flex items-center justify-between border-b pb-2">
                  <div className="flex items-center gap-2">
                    <ShoppingBag className="w-4 h-4 text-[#8C6057]" />
                    <span className="font-bold text-xs text-stone-800">Table 01 &bull; Order (2 items)</span>
                  </div>
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">Ready</span>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex justify-between items-center bg-stone-50 p-2 rounded-xl">
                    <span className="font-medium text-stone-700">1x Mango Shake</span>
                    <span className="font-bold text-stone-900">₹199.00</span>
                  </div>
                  <div className="flex justify-between items-center bg-stone-50 p-2 rounded-xl">
                    <span className="font-medium text-stone-700">1x Finix Crispy Burger</span>
                    <span className="font-bold text-stone-900">₹240.00</span>
                  </div>
                </div>

                <div className="border-t pt-2 flex justify-between font-bold text-sm">
                  <span>Total Payable:</span>
                  <span className="text-[#8C6057]">₹439.00</span>
                </div>

                <div className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#8C6057] to-[#70483F] text-white text-xs font-bold text-center shadow-md animate-pulse flex items-center justify-center gap-1.5">
                  <Flame className="w-3.5 h-3.5" />
                  <span>Dispatching to Kitchen Display...</span>
                </div>
              </div>

              {/* Description */}
              <div className="space-y-3 text-center sm:text-left flex-1">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs font-semibold">
                  <ShoppingBag className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Zero Lag Ordering</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                  Direct Table-to-Kitchen Dispatch
                </h3>
                <p className="text-xs sm:text-sm text-stone-300 leading-relaxed font-normal">
                  Guests review their bill total and tap dispatch. No waiting 10 minutes for floor staff to find a pen and notepad. Orders bypass front-of-house bottleneck and hit the chef instantly.
                </p>
              </div>
            </div>
          )}

          {/* SCENE 4: Real-time Kitchen KDS */}
          {activeChapter.id === "kitchen_kds" && (
            <div className="w-full max-w-3xl flex flex-col sm:flex-row items-center gap-6 sm:gap-8 animate-fadeIn">
              {/* KDS Screen Simulator */}
              <div className="w-full sm:w-80 bg-stone-900 border-2 border-amber-500/50 rounded-2xl p-3.5 shadow-2xl text-white space-y-3 shrink-0 relative overflow-hidden">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping" />
                    <span className="font-bold text-xs text-amber-300">NEW TICKET</span>
                  </div>
                  <span className="text-[10px] font-mono text-stone-400">00:14 ago</span>
                </div>

                <div className="bg-black/40 p-2.5 rounded-xl border border-white/5 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-white">Table 01 (Finix)</span>
                    <span className="text-xs text-[#8C6057] font-bold">₹439.00</span>
                  </div>
                  <div className="text-xs text-stone-300 font-medium">
                    &bull; 1x Mango Shake <br />
                    &bull; 1x Finix Crispy Paneer Burger
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button className="py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-[10px] hover:bg-emerald-500 flex items-center justify-center gap-1 shadow-sm">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Acknowledge</span>
                  </button>
                  <button className="py-1.5 rounded-lg bg-amber-600 text-white font-bold text-[10px] hover:bg-amber-500 flex items-center justify-center gap-1 shadow-sm">
                    <Flame className="w-3 h-3" />
                    <span>Preparing</span>
                  </button>
                </div>
              </div>

              {/* Description */}
              <div className="space-y-3 text-center sm:text-left flex-1">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-semibold">
                  <Bell className="w-3.5 h-3.5 text-amber-400" />
                  <span>Live Audio Chime & Display</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                  Kitchen Display System (KDS)
                </h3>
                <p className="text-xs sm:text-sm text-stone-300 leading-relaxed font-normal">
                  Chefs hear an immediate kitchen bell chime whenever an order is submitted. Chefs update the cooking state from <strong>NEW &rarr; PREPARING &rarr; READY</strong> with 1 tap, updating customer screens synchronously.
                </p>
              </div>
            </div>
          )}

          {/* SCENE 5: Cafe Owner Studio & Tables */}
          {activeChapter.id === "owner_studio" && (
            <div className="w-full max-w-3xl flex flex-col sm:flex-row items-center gap-6 sm:gap-8 animate-fadeIn">
              {/* Owner Dashboard Simulator */}
              <div className="w-full sm:w-80 bg-white text-stone-900 rounded-2xl p-4 border border-stone-200 shadow-2xl space-y-3 shrink-0">
                <div className="flex items-center justify-between border-b pb-2">
                  <span className="font-bold text-xs text-stone-800">Finix Cafe Floor Overview</span>
                  <span className="text-[10px] text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded-full">6 Tables Active</span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {[
                    { t: "T1", status: "Active (₹439)", bg: "bg-amber-50 border-amber-200 text-amber-800" },
                    { t: "T2", status: "Occupied", bg: "bg-emerald-50 border-emerald-200 text-emerald-800" },
                    { t: "T3", status: "Available", bg: "bg-stone-50 border-stone-200 text-stone-600" },
                    { t: "T4", status: "Available", bg: "bg-stone-50 border-stone-200 text-stone-600" },
                    { t: "T5", status: "Billed", bg: "bg-blue-50 border-blue-200 text-blue-800" },
                    { t: "T6", status: "Available", bg: "bg-stone-50 border-stone-200 text-stone-600" },
                  ].map((table) => (
                    <div
                      key={table.t}
                      className={`p-2 rounded-xl border text-center font-bold text-xs ${table.bg}`}
                    >
                      <div>{table.t}</div>
                      <div className="text-[8px] font-normal mt-0.5 truncate">{table.status}</div>
                    </div>
                  ))}
                </div>

                <div className="pt-2 border-t flex items-center justify-between text-xs text-stone-600">
                  <span>Today&apos;s Revenue:</span>
                  <span className="font-extrabold text-[#8C6057] text-sm">₹24,850</span>
                </div>
              </div>

              {/* Description */}
              <div className="space-y-3 text-center sm:text-left flex-1">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-300 text-xs font-semibold">
                  <Layers className="w-3.5 h-3.5 text-blue-400" />
                  <span>Cafe Owner Studio</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                  Complete Floor &amp; Menu Governance
                </h3>
                <p className="text-xs sm:text-sm text-stone-300 leading-relaxed font-normal">
                  Cafe owners add and toggle tables in seconds, print high-resolution QR codes, update dish pricing, and attach preparation media on the fly from any browser.
                </p>
                <div className="pt-1">
                  <a
                    href="https://foodipy.online/menu/HLqkLZcrw5HTnywSbAL_cQ"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white text-xs font-bold transition-all shadow-md"
                  >
                    <span>Launch Live Interactive Table 01</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Dynamic Highlight Pill */}
        <div className="px-6 py-2 bg-black/40 border-t border-white/5 text-center text-xs text-white/70 flex items-center justify-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-[#8C6057] shrink-0" />
          <span>{activeChapter.highlightText}</span>
        </div>

        {/* Bottom Timeline & Playback Controller */}
        <div className="p-4 bg-black/60 border-t border-white/10 flex flex-col sm:flex-row items-center gap-4 justify-between">
          
          {/* Progress Bar */}
          <div className="w-full sm:flex-1 space-y-1">
            <div className="flex items-center justify-between text-[11px] text-white/50 font-mono">
              <span>{activeChapter.title}</span>
              <span>{Math.round((progressPercent / 100) * (activeChapter.durationMs / 1000))}s / {Math.round(activeChapter.durationMs / 1000)}s</span>
            </div>
            <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden cursor-pointer">
              <div
                className="h-full bg-gradient-to-r from-[#8C6057] to-amber-500 transition-all duration-75 ease-linear rounded-full"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => setIsPlaying(!isPlaying)}
              className="px-4 py-2 rounded-xl bg-white text-stone-900 font-bold text-xs hover:bg-stone-200 transition-colors flex items-center gap-1.5 shadow-sm"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5 fill-current" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Resume</span>
                </>
              )}
            </button>

            <button
              onClick={handleRestart}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
              title="Restart walkthrough"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <a
              href="https://foodipy.online/menu/HLqkLZcrw5HTnywSbAL_cQ"
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white font-bold text-xs transition-colors flex items-center gap-1.5 shadow-sm"
            >
              <span>Test Live System</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>

        </div>

      </div>
    </div>
  );
}
