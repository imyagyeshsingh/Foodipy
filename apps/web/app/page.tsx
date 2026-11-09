"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import {
  ChefHat,
  Sparkles,
  Play,
  Flame,
  CheckCircle2,
  Clock,
  ArrowRight,
  ShieldCheck,
  TrendingUp,
  Smartphone,
  Zap,
  Star,
  Users,
  Utensils,
  Layers,
  Check,
  X,
  ChevronDown,
  Volume2,
  VolumeX,
  DollarSign,
  QrCode,
  LayoutDashboard,
  Image as ImageIcon,
} from "lucide-react";
import { playNotificationChime } from "@/lib/useWebSocket";
import dynamic from "next/dynamic";

const SystemDemoModal = dynamic(() => import("@/components/demo/SystemDemoModal"), {
  ssr: false,
});

// Interactive Simulation Order Steps
const SIMULATION_STEPS = [
  { key: "NEW", title: "Order Placed", time: "12:45 PM", desc: "Ticket dispatched to kitchen display", icon: Clock, color: "text-blue-400" },
  { key: "ACCEPTED", title: "Kitchen Acknowledged", time: "12:46 PM", desc: "Chef confirmed table order", icon: CheckCircle2, color: "text-amber-400" },
  { key: "PREPARING", title: "Sizzling on Grill", time: "12:48 PM", desc: "Chef is crafting dish with fresh ingredients", icon: Flame, color: "text-amber-500 animate-pulse" },
  { key: "READY", title: "Plated & Ready", time: "12:54 PM", desc: "Floor staff notified for table delivery", icon: Sparkles, color: "text-emerald-400" },
  { key: "SERVED", title: "Delivered to Table", time: "12:56 PM", desc: "Guest enjoying fresh meal & ready to rate", icon: ChefHat, color: "text-emerald-500" },
];

export default function LandingPage() {
  // --- System Demo Walkthrough Modal State ---
  const [isSystemDemoOpen, setIsSystemDemoOpen] = useState(false);

  // --- Zomato Parallax Scroll State ---
  const [scrollY, setScrollY] = useState(0);

  useEffect(() => {
    let ticking = false;
    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          setScrollY(window.scrollY);
          ticking = false;
        });
        ticking = true;
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // --- Interactive Phone Mockup State ---
  const [activePhoneTab, setActivePhoneTab] = useState<"PHOTO" | "VIDEO" | "ORDER">("PHOTO");
  const [selectedDemoDish, setSelectedDemoDish] = useState<"truffle_pizza" | "mango_shake" | "smoke_mocktail">("truffle_pizza");
  const [isPlayingReel, setIsPlayingReel] = useState(false);
  const videoIframeRef = useRef<HTMLIFrameElement>(null);
  const [isReelMuted, setIsReelMuted] = useState(true);

  const toggleReelSound = () => {
    const nextMuted = !isReelMuted;
    setIsReelMuted(nextMuted);
    if (videoIframeRef.current?.contentWindow) {
      videoIframeRef.current.contentWindow.postMessage(
        JSON.stringify({
          event: "command",
          func: nextMuted ? "mute" : "unMute",
          args: [],
        }),
        "*"
      );
      if (!nextMuted) {
        videoIframeRef.current.contentWindow.postMessage(
          JSON.stringify({
            event: "command",
            func: "setVolume",
            args: [100],
          }),
          "*"
        );
      }
    }
  };

  // --- Interactive Order Pipeline Simulator State ---
  const [activeStepIndex, setActiveStepIndex] = useState(2); // default to PREPARING

  // --- Interactive ROI Calculator State ---
  const [dailyTables, setDailyTables] = useState<number>(85);
  const [averageCheck, setAverageCheck] = useState<number>(850); // in INR or equivalent

  // --- Interactive FAQ Accordion State ---
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Calculations
  const currentMonthlyRevenue = dailyTables * averageCheck * 30;
  const projectedLiftPercent = 23; // +23% average lift from visual food menus & upsells
  const additionalMonthlyRevenue = Math.round(currentMonthlyRevenue * (projectedLiftPercent / 100));
  const savedWaiterHoursPerMonth = Math.round(dailyTables * 30 * 0.04); // ~2.4 mins saved per table in ordering back-and-forth

  const dishes = {
    truffle_pizza: {
      name: "Truffle Burrata Pizza",
      price: "₹649",
      prep: "12 mins",
      rating: 4.9,
      reviews: 42,
      diet: "Vegetarian",
      tag: "Chef's Signature",
      desc: "San Marzano tomatoes, fresh pugliese burrata, black truffle oil & basil.",
      badgeColor: "from-amber-500 to-yellow-400",
      image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=800&q=80",
      videoEmbedId: "1-SJGQ2HLp8", // Gennaro Contaldo woodfired pizza preparation
      craftStep: "Wood-Fired Oven • Chef Gennaro",
    },
    mango_shake: {
      name: "Alphonso Velvet Shake",
      price: "₹249",
      prep: "6 mins",
      rating: 4.8,
      reviews: 68,
      diet: "Vegetarian",
      tag: "Best Seller",
      desc: "Pure Ratnagiri Alphonso mango pulp, condensed cream & roasted pistachios.",
      badgeColor: "from-orange-500 to-amber-400",
      image: "https://images.unsplash.com/photo-1546173159-315724a31696?w=800&q=80",
      videoEmbedId: "1-SJGQ2HLp8",
      craftStep: "Fresh Alphonso Whip • Pistachio Dust",
    },
    smoke_mocktail: {
      name: "Smoked Hibiscus Fizz",
      price: "₹319",
      prep: "5 mins",
      rating: 4.7,
      reviews: 31,
      diet: "Vegan",
      tag: "House Special",
      desc: "Cold-infused wild hibiscus, elderflower botanicals & rosemary applewood smoke.",
      badgeColor: "from-rose-500 to-pink-400",
      image: "https://images.unsplash.com/photo-1551024709-8f23befc6f87?w=800&q=80",
      videoEmbedId: "1-SJGQ2HLp8",
      craftStep: "Applewood Smoke Infusion • Botanicals",
    },
  };

  const activeDish = dishes[selectedDemoDish];

  return (
    <div className="min-h-screen bg-[#F0F2EF] text-[#5C5346] selection:bg-[#E3E0DE] selection:text-[#5C5346] font-sans w-full max-w-full overflow-x-hidden">
      {/* --- Sticky Navigation Bar --- */}
      <header className="sticky top-0 z-50 w-full border-b border-[#E3E0DE] backdrop-blur-md bg-[#F0F2EF]/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 sm:h-18 flex items-center justify-between">
          {/* Brand Logo */}
          <Link href="/" className="flex items-center gap-2 sm:gap-3.5 group shrink-0">
            <div className="w-8 h-8 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-gradient-to-br from-[#8C6057] to-[#70483F] border border-[#8C6057]/40 flex items-center justify-center text-white shadow-md shadow-[#8C6057]/20 group-hover:scale-105 group-hover:rotate-[-2deg] transition-all duration-300">
              <ChefHat className="w-4 h-4 sm:w-6 sm:h-6 stroke-[2.3] text-white" />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5 sm:gap-2 leading-none">
                <span className="text-lg sm:text-2xl md:text-[28px] font-black tracking-tight text-[#5C5346] flex items-center">
                  Food<span className="text-[#8C6057]">ipy</span>
                  <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#8C6057] ml-0.5 inline-block"></span>
                </span>
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full bg-[#D9EAD6] text-[#2F4F2F] text-[9px] font-black uppercase tracking-wider border border-[#c5dec1]">
                  Visual Dining
                </span>
              </div>
              <span className="text-[8px] sm:text-[10px] text-[#7E7465] tracking-[0.14em] uppercase block font-bold mt-0.5 sm:mt-1">
                Visual Dining Platform
              </span>
            </div>
          </Link>

          {/* Nav Links */}
          <nav className="hidden md:flex items-center gap-8 text-xs font-semibold text-[#7E7465]">
            <a href="#what-we-do" className="hover:text-[#5C5346] transition-colors">What We Do</a>
            <a href="#differentiators" className="hover:text-[#5C5346] transition-colors">Why Foodipy</a>
            <button
              onClick={() => setIsSystemDemoOpen(true)}
              className="hover:text-[#5C5346] transition-colors flex items-center gap-1.5 cursor-pointer font-semibold text-xs text-[#7E7465]"
            >
              <span>Watch Demo</span>
              <span className="w-4 h-4 rounded-full bg-[#8C6057]/15 text-[#8C6057] flex items-center justify-center">
                <Play className="w-2 h-2 fill-current ml-0.5" />
              </span>
            </button>
            <a href="#roi-calculator" className="hover:text-[#5C5346] transition-colors">ROI Calculator</a>
            <a href="#faq" className="hover:text-[#5C5346] transition-colors">FAQ</a>
          </nav>

          {/* Action CTAs */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <Link
              href="/login"
              className="px-3 sm:px-4 py-2 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white font-bold text-xs transition-colors flex items-center gap-1.5 shadow-xs cute-shadow-glow"
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>
                <span className="hidden xs:inline sm:inline">Cafe Owner </span>Login
              </span>
            </Link>
          </div>
        </div>
      </header>

      {/* --- HERO SECTION WITH ZOMATO PARALLAX DEPTH --- */}
      <section className="relative pt-12 pb-16 md:pt-20 md:pb-28 px-4 sm:px-8 max-w-7xl mx-auto overflow-hidden">
        
        {/* Parallax Layer 1: Ambient Culinary Glow Layers */}
        <div
          className="absolute -top-10 left-1/4 w-96 h-96 bg-gradient-to-br from-[#8C6057]/10 via-[#D9EAD6]/20 to-transparent rounded-full blur-3xl pointer-events-none transition-transform duration-75 ease-out"
          style={{ transform: `translateY(${scrollY * 0.25}px)` }}
        />
        <div
          className="absolute top-20 right-10 w-80 h-80 bg-gradient-to-bl from-amber-400/10 via-orange-300/10 to-transparent rounded-full blur-3xl pointer-events-none transition-transform duration-75 ease-out"
          style={{ transform: `translateY(${scrollY * 0.35}px)` }}
        />

        {/* Parallax Layer 2: Floating Culinary Element */}
        <div
          className="hidden xl:flex absolute top-12 -left-6 z-10 items-center gap-2.5 px-3.5 py-1.5 rounded-2xl bg-white/90 backdrop-blur-md border border-[#E3E0DE] shadow-md text-xs font-bold text-[#5C5346] pointer-events-none transition-transform duration-75 ease-out"
          style={{ transform: `translateY(${scrollY * -0.18}px)` }}
        >
          <span className="text-base">🍕</span>
          <div>
            <span className="block text-[11px] font-extrabold text-[#8C6057]">Woodfired Neapolitan</span>
            <span className="text-[9px] text-[#7E7465]">Crafted at 450°C</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          
          {/* Left Hero Content */}
          <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#E3E0DE] text-[#5C5346] text-[11px] sm:text-xs font-semibold shadow-xs max-w-full">
              <Sparkles className="w-3.5 h-3.5 text-[#8C6057] shrink-0" />
              <span className="truncate">Zero App Downloads &bull; Direct Mobile Web Experience</span>
            </div>

            <h1 className="text-3xl sm:text-5xl md:text-6xl font-extrabold text-[#5C5346] tracking-tight leading-[1.14] break-words">
              Visual Gastronomy Menus <br className="hidden sm:inline" />
              <span className="text-[#8C6057] font-serif italic">
                &amp; Chef Preparation Reels
              </span>
            </h1>

            <p className="text-sm sm:text-lg text-[#7E7465] leading-relaxed max-w-2xl mx-auto lg:mx-0 font-normal">
              Foodipy replaces static cards and PDF QR codes with 
              <strong className="text-[#5C5346] font-semibold"> appetizing food photography</strong>, embedded <strong className="text-[#5C5346] font-semibold">Instagram preparation reels</strong>, 
              and direct-to-kitchen ordering. Boost your average check size by <strong className="text-[#8C6057] font-bold">+23%</strong> while 
              eliminating customer ordering hesitation.
            </p>

            {/* Hero CTA Button Row */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3 pt-2">
              <button
                onClick={() => setIsSystemDemoOpen(true)}
                className="px-6 py-3.5 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white font-bold text-xs transition-all flex items-center justify-center gap-2.5 shadow-xs cute-shadow-glow group cursor-pointer"
              >
                <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Play className="w-2.5 h-2.5 fill-white text-white ml-0.5" />
                </span>
                <span>Watch Demo</span>
              </button>

              <a
                href="#roi-calculator"
                className="px-6 py-3.5 rounded-xl bg-white hover:bg-[#F0F2EF] border border-[#E3E0DE] text-[#5C5346] text-xs font-bold transition-colors flex items-center justify-center gap-2 shadow-xs"
              >
                <TrendingUp className="w-4 h-4 text-[#8C6057]" />
                <span>Calculate Revenue Lift</span>
              </a>
            </div>

            {/* Proof Metric Stats */}
            <div className="grid grid-cols-3 gap-2 sm:gap-4 pt-6 border-t border-[#E3E0DE] max-w-lg mx-auto lg:mx-0">
              <div className="text-center lg:text-left">
                <div className="text-xl sm:text-3xl font-extrabold text-[#8C6057]">+23%</div>
                <div className="text-[10px] sm:text-xs text-[#7E7465] font-medium mt-0.5">Average Order Value</div>
              </div>
              <div className="text-center lg:text-left">
                <div className="text-xl sm:text-3xl font-extrabold text-[#5C5346]">0s</div>
                <div className="text-[10px] sm:text-xs text-[#7E7465] font-medium mt-0.5">Waiter Order Taking Lag</div>
              </div>
              <div className="text-center lg:text-left">
                <div className="text-xl sm:text-3xl font-extrabold text-[#2F4F2F]">100%</div>
                <div className="text-[10px] sm:text-xs text-[#7E7465] font-medium mt-0.5">No App Install Needed</div>
              </div>
            </div>
          </div>

          {/* Right Hero: Interactive Smartphone Simulator with Zomato Parallax Depth */}
          <div
            id="interactive-demo"
            className="lg:col-span-5 flex justify-center relative transition-transform duration-75 ease-out"
            style={{
              transform: `translateY(${scrollY * 0.12}px)`,
            }}
          >
            {/* Ambient Dynamic Backlight Glow that shifts depth */}
            <div
              className={`absolute -inset-4 sm:-inset-6 rounded-[48px] blur-3xl transition-all duration-700 pointer-events-none opacity-40 ${
                selectedDemoDish === "truffle_pizza"
                  ? "bg-amber-400"
                  : selectedDemoDish === "mango_shake"
                  ? "bg-orange-400"
                  : "bg-rose-400"
              }`}
              style={{
                transform: `scale(${1 + Math.min(scrollY * 0.0004, 0.15)})`,
              }}
            />

            {/* Parallax Floating Order Pill (Top-Right) */}
            <div
              className="hidden sm:flex absolute -top-4 -right-4 z-40 items-center gap-2 px-3 py-1.5 rounded-2xl bg-white/95 backdrop-blur-md border border-[#E3E0DE] shadow-xl text-xs font-bold text-[#5C5346] transition-transform duration-75 ease-out pointer-events-none"
              style={{ transform: `translateY(${scrollY * -0.22}px)` }}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[11px]">Table 04: Order Placed!</span>
              <span className="text-[9px] text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded-md font-extrabold">0s lag</span>
            </div>

            {/* Parallax Floating Dish Pill (Bottom-Left) */}
            <div
              className="hidden sm:flex absolute -bottom-4 -left-6 z-40 items-center gap-2 px-3.5 py-1.5 rounded-2xl bg-white/95 backdrop-blur-md border border-[#E3E0DE] shadow-xl text-xs font-bold text-[#5C5346] transition-transform duration-75 ease-out pointer-events-none"
              style={{ transform: `translateY(${scrollY * 0.18}px)` }}
            >
              <span className="text-base">🥭</span>
              <div>
                <span className="block text-[11px] font-extrabold text-[#5C5346]">Alphonso Mango</span>
                <span className="text-[9px] text-[#8C6057] font-semibold">Rated 4.8 ★</span>
              </div>
            </div>

            <div className="relative w-full max-w-[340px] sm:max-w-[360px] rounded-[40px] p-3 bg-white border-2 border-[#E3E0DE] shadow-xl transition-all duration-300 hover:shadow-2xl">
              
              {/* Phone Speaker & Camera Notch */}
              <div className="absolute top-5 left-1/2 -translate-x-1/2 w-24 h-3.5 bg-[#E3E0DE] rounded-full flex items-center justify-center gap-2 z-30 border border-[#D4D0CD]">
                <div className="w-2 h-2 rounded-full bg-[#5C5346]" />
                <div className="w-6 h-1 rounded-full bg-[#A8A196]" />
              </div>

              {/* Phone Screen Container */}
              <div className="rounded-[32px] bg-[#F0F2EF] border border-[#E3E0DE] overflow-hidden flex flex-col justify-between pt-7 pb-4 text-left relative min-h-[560px]">
                
                {/* Phone Mini-Header */}
                <div className="px-4 pb-3 border-b border-[#E3E0DE] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-md bg-white border border-[#E3E0DE] text-[#8C6057] flex items-center justify-center font-bold text-xs shadow-xs">
                      A
                    </div>
                    <div>
                      <span className="text-xs font-bold text-[#5C5346] block leading-none">Artisan Cafe</span>
                      <span className="text-[9px] text-[#2F4F2F] font-bold">Table 04 &bull; Active</span>
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[9px] font-bold bg-[#D9EAD6] text-[#2F4F2F] border border-[#C3DCC0]">
                    Live Visual Menu
                  </span>
                </div>

                {/* Interactive Dish Selector Tabs */}
                <div className="px-4 pt-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {(["truffle_pizza", "mango_shake", "smoke_mocktail"] as const).map((dishKey) => (
                    <button
                      key={dishKey}
                      onClick={() => setSelectedDemoDish(dishKey)}
                      className={`px-3 py-1 rounded-xl text-[10px] font-semibold whitespace-nowrap transition-all cursor-pointer ${
                        selectedDemoDish === dishKey
                          ? "bg-[#8C6057] text-white shadow-xs font-bold"
                          : "bg-white text-[#7E7465] hover:text-[#5C5346] border border-[#E3E0DE]"
                      }`}
                    >
                      {dishKey === "truffle_pizza" && "🍕 Pizza"}
                      {dishKey === "mango_shake" && "🥭 Shake"}
                      {dishKey === "smoke_mocktail" && "🍸 Mocktail"}
                    </button>
                  ))}
                </div>

                {/* Main Interactive Stage (Photo / Video / Order) */}
                <div className="px-4 py-3 flex-1 flex flex-col justify-between">
                  
                  {/* View Mode Toggle Switch */}
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white border border-[#E3E0DE] mb-3 shadow-xs">
                    <button
                      onClick={() => setActivePhoneTab("PHOTO")}
                      className={`py-1 rounded-lg text-[10px] font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                        activePhoneTab === "PHOTO"
                          ? "bg-[#8C6057] text-white font-bold shadow-xs"
                          : "text-[#7E7465] hover:text-[#5C5346]"
                      }`}
                    >
                      <ImageIcon className="w-3 h-3" />
                      <span>Photos</span>
                    </button>

                    <button
                      onClick={() => setActivePhoneTab("VIDEO")}
                      className={`py-1 rounded-lg text-[10px] font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                        activePhoneTab === "VIDEO"
                          ? "bg-[#8C6057] text-white font-bold shadow-xs"
                          : "text-[#7E7465] hover:text-[#5C5346]"
                      }`}
                    >
                      <Play className="w-3 h-3" />
                      <span>Chef Reel</span>
                    </button>

                    <button
                      onClick={() => setActivePhoneTab("ORDER")}
                      className={`py-1 rounded-lg text-[10px] font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                        activePhoneTab === "ORDER"
                          ? "bg-[#8C6057] text-white font-bold shadow-xs"
                          : "text-[#7E7465] hover:text-[#5C5346]"
                      }`}
                    >
                      <Clock className="w-3 h-3" />
                      <span>Kitchen KDS</span>
                    </button>
                  </div>

                  {/* TAB 1: HIGH-DEFINITION FOOD PHOTO */}
                  {activePhoneTab === "PHOTO" && (
                    <div className="relative rounded-2xl bg-white border border-[#E3E0DE] p-3 text-center overflow-hidden flex-1 flex flex-col justify-between shadow-xs">
                      {/* Dish Tag & Portion */}
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="px-2 py-0.5 rounded-md bg-[#F0F2EF] text-[#5C5346] font-bold border border-[#E3E0DE]">
                          {activeDish.tag}
                        </span>
                        <span className="text-[#7E7465] font-semibold flex items-center gap-1">
                          <Clock className="w-3 h-3 text-[#8C6057]" /> {activeDish.prep}
                        </span>
                      </div>

                      {/* Photo Visualizer Canvas */}
                      <div className="py-2 relative flex flex-col items-center justify-center">
                        <div className="w-full h-40 rounded-xl overflow-hidden bg-[#F0F2EF] border border-[#E3E0DE] relative shadow-sm">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={activeDish.image}
                            alt={activeDish.name}
                            className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                          />
                          <div className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-[#5C5346]/85 backdrop-blur-md text-white text-[9px] font-bold flex items-center gap-1">
                            <ImageIcon className="w-2.5 h-2.5 text-[#D9EAD6]" />
                            <span>HD Plating</span>
                          </div>
                          <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-[#D9EAD6] text-[#3D5A38] text-[9px] font-bold">
                            ★ {activeDish.rating} ({activeDish.reviews})
                          </div>
                        </div>
                      </div>

                      {/* Dish Details */}
                      <div>
                        <div className="flex items-center justify-between">
                          <h4 className="font-bold text-sm text-[#5C5346]">{activeDish.name}</h4>
                          <span className="text-[#8C6057] font-bold text-sm">{activeDish.price}</span>
                        </div>
                        <p className="text-[10px] text-[#7E7465] line-clamp-1 mt-0.5">{activeDish.desc}</p>
                      </div>
                    </div>
                  )}

                  {/* TAB 2: CHEF REEL PREPARATION */}
                  {activePhoneTab === "VIDEO" && (
                    <div className="relative rounded-2xl bg-white border border-[#E3E0DE] p-2.5 overflow-hidden flex-1 flex flex-col justify-between shadow-xs">
                      <div className="flex items-center justify-between text-[10px] mb-2 px-1">
                        <span className="px-2 py-0.5 rounded-md bg-[#F0F2EF] text-[#5C5346] font-bold border border-[#E3E0DE] flex items-center gap-1">
                          <Play className="w-2.5 h-2.5 text-[#8C6057]" />
                          <span>Chef Prep Reel</span>
                        </span>
                        <span className="text-[#2F4F2F] font-bold text-[9px] flex items-center gap-1 bg-[#D9EAD6] px-2 py-0.5 rounded-full border border-[#C3DCC0]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#2F4F2F] animate-pulse" />
                          HD Video
                        </span>
                      </div>

                      {/* Clean Video Player */}
                      <div className="relative flex-1 rounded-xl bg-black border border-[#E3E0DE] overflow-hidden shadow-md flex flex-col items-center justify-center min-h-[230px] group">
                        <iframe
                          ref={videoIframeRef}
                          key={`${activeDish.videoEmbedId}-${activePhoneTab}`}
                          src={`https://www.youtube-nocookie.com/embed/${activeDish.videoEmbedId}?autoplay=1&mute=1&loop=1&playlist=${activeDish.videoEmbedId}&controls=0&modestbranding=1&rel=0&playsinline=1&enablejsapi=1&iv_load_policy=3&disablekb=1&fs=0`}
                          title={`Chef Preparation Reel for ${activeDish.name}`}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          className="w-[130%] h-[140%] -top-[20%] -left-[15%] absolute border-0 pointer-events-none rounded-xl"
                        />

                        {/* Clean Sound Toggle Button */}
                        <button
                          onClick={toggleReelSound}
                          type="button"
                          className="absolute top-2.5 right-2.5 z-20 px-2.5 py-1.5 rounded-lg bg-white/90 backdrop-blur-md border border-[#E3E0DE] text-[#5C5346] hover:bg-white transition-all flex items-center gap-1.5 shadow-md cursor-pointer select-none font-semibold"
                          aria-label={isReelMuted ? "Unmute audio" : "Mute audio"}
                        >
                          {isReelMuted ? (
                            <>
                              <VolumeX className="w-3.5 h-3.5 text-[#7E7465]" />
                              <span className="text-[10px] font-semibold text-[#5C5346]">Unmute</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="w-3.5 h-3.5 text-[#8C6057]" />
                              <span className="text-[10px] font-bold text-[#8C6057]">Sound On</span>
                            </>
                          )}
                        </button>
                      </div>

                      {/* Video Caption & Live Reaction Highlights */}
                      <div className="pt-2 px-1 text-[10px] text-[#5C5346] flex items-center justify-between">
                        <div>
                          <span className="font-bold text-[#5C5346] block truncate max-w-[170px]">{activeDish.name}</span>
                          <span className="text-[9px] text-[#7E7465]">{activeDish.craftStep}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="px-2 py-0.5 rounded-md bg-[#F0F2EF] border border-[#E3E0DE] text-[9px] font-bold text-[#5C5346]">
                            ⭐ {activeDish.rating}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 3: LIVE KITCHEN PIPELINE */}
                  {activePhoneTab === "ORDER" && (
                    <div className="relative rounded-2xl bg-white border border-[#E3E0DE] p-3 overflow-hidden flex-1 flex flex-col justify-between shadow-xs">
                      <div>
                        <div className="flex items-center justify-between text-[10px] mb-2">
                          <span className="text-[#7E7465] font-semibold">Ticket #ORD-402</span>
                          <span className="text-[#2F4F2F] font-bold flex items-center gap-1 bg-[#D9EAD6] px-2 py-0.5 rounded-full border border-[#C3DCC0]">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#2F4F2F] animate-pulse" />
                            Live Sync
                          </span>
                        </div>

                        {/* Interactive Steps */}
                        <div className="space-y-1.5 mt-2">
                          {SIMULATION_STEPS.slice(0, 4).map((step, idx) => {
                            const isCurrent = idx === activeStepIndex;
                            const isPast = idx < activeStepIndex;
                            return (
                              <div
                                key={step.key}
                                onClick={() => {
                                  setActiveStepIndex(idx);
                                  playNotificationChime();
                                }}
                                className={`p-2 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                                  isCurrent
                                    ? "bg-[#8C6057] border-[#8C6057] text-white shadow-xs font-bold"
                                    : isPast
                                    ? "bg-[#D9EAD6] border-[#C3DCC0] text-[#2F4F2F] font-semibold"
                                    : "bg-[#F0F2EF] border-[#E3E0DE] text-[#A8A196]"
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  <step.icon className={`w-3.5 h-3.5 ${isCurrent ? "text-white" : isPast ? "text-[#2F4F2F]" : "text-[#A8A196]"}`} />
                                  <span className="text-[11px] font-semibold">{step.title}</span>
                                </div>
                                <span className={`text-[9px] font-mono ${isCurrent ? "text-white/80" : "text-[#7E7465]"}`}>{step.time}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="pt-2 text-[9px] text-[#7E7465] text-center font-medium">
                        Tap any step above to simulate real-time kitchen transitions
                      </div>
                    </div>
                  )}

                  {/* Add to Order Button */}
                  <button
                    onClick={() => {
                      playNotificationChime();
                      setActivePhoneTab("ORDER");
                    }}
                    className="w-full mt-3 py-2.5 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs active:scale-95 transition-all cursor-pointer cute-shadow-glow"
                  >
                    <span>Tap to Order Dish &bull; {activeDish.price}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* --- SECTION 1: WHAT WE ARE DOING --- */}
      <section id="what-we-do" className="py-16 md:py-20 border-t border-[#E3E0DE] bg-[#EAECE8] relative w-full max-w-full overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-8">
          
          <div className="text-center max-w-3xl mx-auto mb-12 sm:mb-16 space-y-3">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white border border-[#E3E0DE] text-[#5C5346] text-xs font-semibold shadow-xs">
              <span>What We Are Doing</span>
            </div>
            <h2 className="text-2xl sm:text-4xl md:text-5xl font-extrabold text-[#5C5346] tracking-tight">
              Reinventing In-Cafe Dining from <br className="hidden sm:inline" />
              <span className="text-[#8C6057] font-serif italic">First Glance to Last Bite</span>
            </h2>
            <p className="text-xs sm:text-base text-[#7E7465] leading-relaxed font-normal">
              We empower modern cafe owners to bridge the visual storytelling of social media with 
              instant table ordering, eliminating friction and transforming dining into an unforgettable visual journey.
            </p>
          </div>

          {/* 3 Core Pillars Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            {/* Pillar 1 */}
            <div className="rounded-2xl p-7 bg-white border border-[#E3E0DE] hover:border-[#8C6057]/40 transition-all shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE] flex items-center justify-center text-[#8C6057] mb-5 shadow-xs">
                <ImageIcon className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-[#5C5346] mb-2">1. Visual Gastronomy</h3>
              <p className="text-xs sm:text-sm text-[#7E7465] leading-relaxed mb-4">
                Guests explore appetizing, high-resolution food photography directly in their phone browser. They see actual portion sizes, fresh ingredients, and plating aesthetics before ordering.
              </p>
              <ul className="space-y-2 text-xs text-[#7E7465]">
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-[#2F4F2F] shrink-0" />
                  <span>Eliminates &ldquo;ordering regret&rdquo;</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-[#2F4F2F] shrink-0" />
                  <span>Drives high-margin specialty orders</span>
                </li>
              </ul>
            </div>

            {/* Pillar 2 */}
            <div className="rounded-2xl p-7 bg-white border border-[#E3E0DE] hover:border-[#8C6057]/40 transition-all shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE] flex items-center justify-center text-[#8C6057] mb-5 shadow-xs">
                <Play className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-[#5C5346] mb-2">2. Sizzling Chef Reels</h3>
              <p className="text-xs sm:text-sm text-[#7E7465] leading-relaxed mb-4">
                Embed your top Instagram Reels and YouTube Shorts straight into each menu item. Diners see dishes being crafted, poured, and garnished live.
              </p>
              <ul className="space-y-2 text-xs text-[#7E7465]">
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-[#2F4F2F] shrink-0" />
                  <span>Triggers immediate craving &amp; impulse adds</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-[#2F4F2F] shrink-0" />
                  <span>Highlights chef artistry and freshness</span>
                </li>
              </ul>
            </div>

            {/* Pillar 3 */}
            <div className="rounded-2xl p-7 bg-white border border-[#E3E0DE] hover:border-[#8C6057]/40 transition-all shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE] flex items-center justify-center text-[#8C6057] mb-5 shadow-xs">
                <Zap className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-[#5C5346] mb-2">3. Zero-Friction Kitchen Sync</h3>
              <p className="text-xs sm:text-sm text-[#7E7465] leading-relaxed mb-4">
                Diners customize spice level, size variants, and add-ons in 2 taps. Orders dispatch to the kitchen display in sub-15ms with live status tracking.
              </p>
              <ul className="space-y-2 text-xs text-[#7E7465]">
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-[#2F4F2F] shrink-0" />
                  <span>No account login or app installation</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-[#2F4F2F] shrink-0" />
                  <span>Audio chime alerts on incoming table orders</span>
                </li>
              </ul>
            </div>

          </div>
        </div>
      </section>

      {/* --- SECTION 2: HOW WE DIFFERENTIATE (WHY FOODIPY) --- */}
      <section id="differentiators" className="py-16 md:py-20 max-w-7xl mx-auto px-4 sm:px-8 w-full max-w-full overflow-hidden">
        
        <div className="text-center max-w-3xl mx-auto mb-12 sm:mb-16 space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white border border-[#E3E0DE] text-[#5C5346] text-xs font-semibold shadow-xs">
            <span>How We Differentiate</span>
          </div>
          <h2 className="text-2xl sm:text-4xl md:text-5xl font-extrabold text-[#5C5346] tracking-tight">
            How We Stand Out Against <br className="hidden sm:inline" />
            <span className="text-[#8C6057] font-serif italic">Traditional Alternatives</span>
          </h2>
          <p className="text-xs sm:text-base text-[#7E7465] leading-relaxed font-normal">
            Paper menus get ruined, PDF QR codes frustrate guests with pinch-to-zoom, and food delivery apps take 30% commission. 
            Foodipy is built ground-up for in-house cafe dining.
          </p>
        </div>

        {/* Feature Comparison Table */}
        <div className="w-full max-w-full rounded-2xl border border-[#E3E0DE] bg-white overflow-hidden shadow-xs">
          <div className="sm:hidden px-4 py-2.5 bg-[#F0F2EF] border-b border-[#E3E0DE] text-[11px] text-[#7E7465] flex items-center justify-between font-semibold">
            <span>👈 Swipe to compare capabilities</span>
            <span>5 channels &rarr;</span>
          </div>
          <div className="w-full max-w-full overflow-x-auto overscroll-x-contain">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead>
                <tr className="border-b border-[#E3E0DE] bg-[#F0F2EF] text-xs font-bold text-[#5C5346] uppercase tracking-wider">
                  <th className="p-4">Capability / Feature</th>
                  <th className="p-4 text-[#7E7465]">Paper Menus</th>
                  <th className="p-4 text-[#7E7465]">Static PDF QR</th>
                  <th className="p-4 text-[#7E7465]">Delivery Apps</th>
                  <th className="p-4 bg-[#D9EAD6] text-[#2F4F2F] font-bold border-l border-[#E3E0DE]">Foodipy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E0DE] text-xs text-[#7E7465]">
                <tr>
                  <td className="p-4 font-semibold text-[#5C5346]">High-Resolution Dish Photography &amp; Plating</td>
                  <td className="p-4 text-[#A8A196] flex items-center gap-1.5"><X className="w-3.5 h-3.5" /> None</td>
                  <td className="p-4 text-[#A8A196]"><X className="w-3.5 h-3.5 inline" /> Low-res PDF crop</td>
                  <td className="p-4 text-[#A8A196]"><X className="w-3.5 h-3.5 inline" /> Standard generic photo</td>
                  <td className="p-4 bg-[#D9EAD6]/30 text-[#2F4F2F] font-semibold border-l border-[#E3E0DE]">
                    <Check className="w-3.5 h-3.5 inline mr-1 text-[#2F4F2F]" /> Crisp HD Dish Photography
                  </td>
                </tr>

                <tr>
                  <td className="p-4 font-semibold text-[#5C5346]">Chef Reel &amp; Social Video Integration</td>
                  <td className="p-4 text-[#A8A196]"><X className="w-3.5 h-3.5 inline" /> Impossible</td>
                  <td className="p-4 text-[#A8A196]"><X className="w-3.5 h-3.5 inline" /> Impossible</td>
                  <td className="p-4 text-[#A8A196]"><X className="w-3.5 h-3.5 inline" /> Not supported</td>
                  <td className="p-4 bg-[#D9EAD6]/30 text-[#2F4F2F] font-semibold border-l border-[#E3E0DE]">
                    <Check className="w-3.5 h-3.5 inline mr-1 text-[#2F4F2F]" /> Instagram &amp; YouTube Reels
                  </td>
                </tr>

                <tr>
                  <td className="p-4 font-semibold text-[#5C5346]">App Download / Account Sign-In Friction</td>
                  <td className="p-4 text-[#7E7465]">None</td>
                  <td className="p-4 text-[#7E7465]">None</td>
                  <td className="p-4 text-red-600 font-medium">Forced download &amp; login</td>
                  <td className="p-4 bg-[#D9EAD6]/30 text-[#2F4F2F] font-semibold border-l border-[#E3E0DE]">
                    <Check className="w-3.5 h-3.5 inline mr-1 text-[#2F4F2F]" /> Instant in Browser
                  </td>
                </tr>

                <tr>
                  <td className="p-4 font-semibold text-[#5C5346]">Direct Table-to-Kitchen Synchronization</td>
                  <td className="p-4 text-[#A8A196]"><X className="w-3.5 h-3.5 inline" /> Waiter manual notepad</td>
                  <td className="p-4 text-[#A8A196]"><X className="w-3.5 h-3.5 inline" /> View-only; zero ordering</td>
                  <td className="p-4 text-[#7E7465]">Cloud delivery route</td>
                  <td className="p-4 bg-[#D9EAD6]/30 text-[#2F4F2F] font-semibold border-l border-[#E3E0DE]">
                    <Check className="w-3.5 h-3.5 inline mr-1 text-[#2F4F2F]" /> Sub-15ms Live KDS
                  </td>
                </tr>

                <tr>
                  <td className="p-4 font-semibold text-[#5C5346]">Post-Dining Verified Ratings &amp; Reactions</td>
                  <td className="p-4 text-[#A8A196]"><X className="w-3.5 h-3.5 inline" /> No feedback loop</td>
                  <td className="p-4 text-[#A8A196]"><X className="w-3.5 h-3.5 inline" /> None</td>
                  <td className="p-4 text-[#7E7465]">Generic public review</td>
                  <td className="p-4 bg-[#D9EAD6]/30 text-[#2F4F2F] font-semibold border-l border-[#E3E0DE]">
                    <Check className="w-3.5 h-3.5 inline mr-1 text-[#2F4F2F]" /> 5-Star &amp; Dish Feedback
                  </td>
                </tr>

                <tr>
                  <td className="p-4 font-semibold text-[#5C5346]">Third-Party Commission Fees</td>
                  <td className="p-4 text-[#7E7465]">Printing costs</td>
                  <td className="p-4 text-[#7E7465]">Free/Low</td>
                  <td className="p-4 text-red-700 font-medium">15% &ndash; 30% Per Order</td>
                  <td className="p-4 bg-[#D9EAD6]/30 text-[#2F4F2F] font-semibold border-l border-[#E3E0DE]">
                    <Check className="w-3.5 h-3.5 inline mr-1 text-[#2F4F2F]" /> 0% Order Commission
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* --- SECTION 3: INTERACTIVE ROI CALCULATOR --- */}
      <section id="roi-calculator" className="py-16 md:py-20 border-t border-[#E3E0DE] bg-[#EAECE8] relative w-full max-w-full overflow-hidden">
        <div className="max-w-5xl mx-auto px-4 sm:px-8">
          
          <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-12 space-y-2">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white border border-[#E3E0DE] text-[#5C5346] text-xs font-semibold shadow-xs">
              <DollarSign className="w-3.5 h-3.5 text-[#8C6057]" />
              <span>Interactive ROI Simulator</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-[#5C5346] tracking-tight">
              See How Much Extra Revenue <br className="hidden sm:inline" />
              <span className="text-[#8C6057] font-serif italic">Your Cafe Can Generate</span>
            </h2>
            <p className="text-xs sm:text-sm text-[#7E7465] font-normal">
              Drag the sliders below to simulate your cafe&apos;s daily traffic and ticket size.
            </p>
          </div>

          <div className="rounded-2xl p-4 sm:p-8 bg-white border border-[#E3E0DE] shadow-xs">
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
              
              {/* Sliders Input Side */}
              <div className="space-y-6">
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold mb-2">
                    <span className="text-[#5C5346]">Daily Seated Tables</span>
                    <span className="text-[#8C6057] font-mono text-sm font-bold">{dailyTables} tables/day</span>
                  </div>
                  <input
                    type="range"
                    min="20"
                    max="300"
                    step="5"
                    value={dailyTables}
                    onChange={(e) => setDailyTables(Number(e.target.value))}
                    className="w-full accent-[#8C6057] h-1.5 bg-[#E3E0DE] rounded-lg cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-[#A8A196] font-medium mt-1">
                    <span>20 tables</span>
                    <span>150 tables</span>
                    <span>300 tables</span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-semibold mb-2">
                    <span className="text-[#5C5346]">Average Bill Amount</span>
                    <span className="text-[#8C6057] font-mono text-sm font-bold">₹{averageCheck.toLocaleString()}</span>
                  </div>
                  <input
                    type="range"
                    min="200"
                    max="2500"
                    step="50"
                    value={averageCheck}
                    onChange={(e) => setAverageCheck(Number(e.target.value))}
                    className="w-full accent-[#8C6057] h-1.5 bg-[#E3E0DE] rounded-lg cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-[#A8A196] font-medium mt-1">
                    <span>₹200</span>
                    <span>₹1,200</span>
                    <span>₹2,500</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE] text-xs text-[#7E7465] space-y-1">
                  <div className="font-bold text-[#5C5346]">Based on industry analytics:</div>
                  <div>&bull; Appetizing food photography &amp; chef reels boost beverage &amp; dessert orders by <strong className="text-[#8C6057]">+23%</strong></div>
                  <div>&bull; Direct table ordering turns tables <strong className="text-[#2F4F2F]">12 minutes faster</strong></div>
                </div>
              </div>

              {/* Output Result Cards */}
              <div className="space-y-3.5">
                
                {/* Additional Revenue Highlight Card */}
                <div className="rounded-2xl p-6 bg-[#F0F2EF] border border-[#E3E0DE] text-center shadow-xs">
                  <div className="text-[11px] text-[#7E7465] uppercase tracking-wider mb-1 font-bold">
                    Estimated Extra Monthly Revenue
                  </div>
                  <div className="text-3xl sm:text-4xl font-extrabold text-[#8C6057] tracking-tight my-1">
                    +₹{additionalMonthlyRevenue.toLocaleString()}
                  </div>
                  <div className="text-xs text-[#2F4F2F] font-bold mt-1">
                    (+{projectedLiftPercent}% lift on existing ticket sales)
                  </div>
                </div>

                {/* Operational Gains */}
                <div className="grid grid-cols-2 gap-3 text-center">
                  <div className="p-3.5 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE]">
                    <div className="text-xl font-bold text-[#5C5346]">{savedWaiterHoursPerMonth} hrs</div>
                    <div className="text-[11px] text-[#7E7465] font-medium mt-0.5">Staff Hours Saved / Mo</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE]">
                    <div className="text-xl font-bold text-[#2F4F2F]">12 mins</div>
                    <div className="text-[11px] text-[#7E7465] font-medium mt-0.5">Faster Table Turnover</div>
                  </div>
                </div>

              </div>

            </div>

          </div>

        </div>
      </section>

      {/* --- SECTION 4: FREQUENTLY ASKED QUESTIONS --- */}
      <section id="faq" className="py-16 md:py-20 max-w-4xl mx-auto px-4 sm:px-8 w-full max-w-full overflow-hidden">
        <div className="text-center mb-10 sm:mb-12 space-y-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white border border-[#E3E0DE] text-[#5C5346] text-xs font-semibold shadow-xs">
            <span>Got Questions?</span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-[#5C5346] tracking-tight">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="space-y-2.5">
          {[
            {
              q: "Do diners have to download an app or register an account?",
              a: "No! Diners simply scan the QR code on their table with their phone camera. The interactive visual menu opens immediately in their default browser (Safari, Chrome, etc.). No app installation, passwords, or personal data signups required.",
            },
            {
              q: "How do dish photos and making videos work? Can I use my phone?",
              a: "Yes! In your Cafe Admin Menu Studio, you can link high-resolution food photos and paste any public Instagram Reel or YouTube Shorts URL. No specialized equipment or complex software required.",
            },
            {
              q: "Can diners add multiple dishes to their cart and customize spice levels or add-ons?",
              a: "Yes! Guests can browse categories, customize spice levels or size variants, select add-ons (like extra cheese or dips), and add multiple dishes to their cart at their own pace before sending a single combined order to the kitchen.",
            },
            {
              q: "How does the kitchen receive orders?",
              a: "Your staff opens the Kitchen Display System (KDS) on any tablet, laptop, or kitchen screen. Whenever a table sends an order, an audible bell chimes and the ticket appears live with customer customization notes.",
            },
            {
              q: "How is our cafe protected against fake QR scans from outside the restaurant?",
              a: "Foodipy features cryptographic table session tokens. If someone photographs a QR badge and tries ordering remotely, cafe owners can cycle the QR token with one click from their Table Manager, instantly invalidating old codes.",
            },
          ].map((faqItem, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={idx}
                className="rounded-2xl border border-[#E3E0DE] bg-white overflow-hidden transition-all shadow-xs"
              >
                <button
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full p-4 text-left flex items-center justify-between font-bold text-xs sm:text-sm text-[#5C5346] hover:text-[#8C6057] transition-colors cursor-pointer"
                >
                  <span>{faqItem.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#7E7465] transition-transform duration-200 shrink-0 ${
                      isOpen ? "rotate-180 text-[#8C6057]" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 text-xs text-[#7E7465] leading-relaxed border-t border-[#E3E0DE] pt-3 font-normal">
                    {faqItem.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* --- SECTION 5: FINAL CALL TO ACTION --- */}
      <section className="py-16 md:py-20 border-t border-[#5C5346] bg-[#5C5346] text-white text-center px-4 sm:px-8 w-full max-w-full overflow-hidden">
        <div className="max-w-2xl mx-auto space-y-5">
          <div className="w-12 h-12 rounded-2xl bg-[#4B4337] border border-[#7E7465]/40 flex items-center justify-center text-[#D9EAD6] mx-auto shadow-md">
            <ChefHat className="w-6 h-6" />
          </div>

          <h2 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
            Ready to Upgrade Your Cafe to <br />
            <span className="text-[#D9EAD6] font-serif italic">Next-Generation Visual Dining?</span>
          </h2>

          <p className="text-xs sm:text-sm text-[#E3E0DE] max-w-lg mx-auto font-normal">
            Join visionary cafe partners delivering visual culinary excellence. 
            Onboard your cafe, configure your tables, and go live today.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-3">
            <Link
              href="/login"
              className="px-6 py-3 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white font-bold text-xs shadow-md transition-all flex items-center gap-2 cute-shadow-glow"
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>Launch Cafe Partner Portal</span>
            </Link>
          </div>
        </div>
      </section>

      {/* --- FOOTER --- */}
      <footer className="border-t border-[#5C5346] py-8 text-center text-xs text-[#D4D0CD] bg-[#4B4337] w-full max-w-full overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#5C5346] border border-[#7E7465]/40 flex items-center justify-center text-[#D9EAD6] shadow-sm">
              <ChefHat className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <span className="text-xl font-black text-white tracking-tight flex items-center leading-none">
                Food<span className="text-[#D9EAD6]">ipy</span>
                <span className="w-1.5 h-1.5 rounded-full bg-[#D9EAD6] ml-0.5 inline-block"></span>
              </span>
              <span className="text-[10px] text-[#D4D0CD] tracking-[0.12em] uppercase block font-semibold mt-1">
                Visual Dining Platform
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4 text-[#D4D0CD]">
            <Link href="/login" className="hover:text-white transition-colors">Cafe Login</Link>
            <a href="#what-we-do" className="hover:text-white transition-colors">Platform</a>
            <a href="#differentiators" className="hover:text-white transition-colors">Differentiation</a>
          </div>

          <p className="text-[11px] text-[#A8A196]">
            &copy; {new Date().getFullYear()} Foodipy. All rights reserved.
          </p>
        </div>
      </footer>

      {/* System Walkthrough Demo Modal - Loaded on Demand */}
      {isSystemDemoOpen && (
        <SystemDemoModal
          isOpen={isSystemDemoOpen}
          onClose={() => setIsSystemDemoOpen(false)}
        />
      )}
    </div>
  );
}
