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
  Menu,
  PhoneCall,
  Mail,
  HelpCircle,
  Eye,
  Sliders,
  CheckCircle,
  Store,
  Compass,
  MessageSquare,
  BarChart3,
  RefreshCw,
  Bell,
} from "lucide-react";
import { playNotificationChime } from "@/lib/useWebSocket";
import dynamic from "next/dynamic";

const SystemDemoModal = dynamic(() => import("@/components/demo/SystemDemoModal"), {
  ssr: false,
});

// Interactive Simulation Order Steps
const SIMULATION_STEPS = [
  { key: "NEW", title: "Order Dispatched", time: "12:45 PM", desc: "Ticket routed to kitchen tablet", icon: Clock },
  { key: "ACCEPTED", title: "Kitchen Acknowledged", time: "12:46 PM", desc: "Chef confirmed table order", icon: CheckCircle2 },
  { key: "PREPARING", title: "Sizzling in Kitchen", time: "12:48 PM", desc: "Chef crafting dish fresh", icon: Flame },
  { key: "READY", title: "Plated & Ready", time: "12:54 PM", desc: "Floor staff notified for pickup", icon: Sparkles },
  { key: "SERVED", title: "Delivered to Table", time: "12:56 PM", desc: "Guest enjoying fresh meal", icon: ChefHat },
];

export default function LandingPage() {
  // System Demo Walkthrough Modal
  const [isSystemDemoOpen, setIsSystemDemoOpen] = useState(false);

  // Mobile Navigation Drawer
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  // Active dish in interactive hero mockup
  const [activePhoneTab, setActivePhoneTab] = useState<"PHOTO" | "VIDEO" | "ORDER">("PHOTO");
  const [selectedDemoDish, setSelectedDemoDish] = useState<"truffle_pizza" | "mango_shake" | "smoke_mocktail">("truffle_pizza");
  const [isPlayingReel, setIsPlayingReel] = useState(false);
  const videoIframeRef = useRef<HTMLIFrameElement>(null);
  const [isReelMuted, setIsReelMuted] = useState(true);
  const [activeStepIndex, setActiveStepIndex] = useState(2); // default to PREPARING

  // Interactive ROI Calculator State (5 Transparent Inputs)
  const [calcTables, setCalcTables] = useState<number>(25);
  const [calcDailyOrdersPerTable, setCalcDailyOrdersPerTable] = useState<number>(4);
  const [calcAov, setCalcAov] = useState<number>(750); // in INR
  const [calcOperatingDays, setCalcOperatingDays] = useState<number>(30);
  const [calcLiftPercent, setCalcLiftPercent] = useState<number>(23); // default +23%

  // Transparent Revenue Calculations
  const currentMonthlyRevenue = calcTables * calcDailyOrdersPerTable * calcAov * calcOperatingDays;
  const additionalMonthlyRevenue = Math.round(currentMonthlyRevenue * (calcLiftPercent / 100));
  const projectedMonthlyRevenue = currentMonthlyRevenue + additionalMonthlyRevenue;
  const annualizedAdditionalRevenue = additionalMonthlyRevenue * 12;

  // Interactive FAQ Accordion State
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Sound toggle for interactive hero reel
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

  const dishes = {
    truffle_pizza: {
      name: "Truffle Burrata Pizza",
      price: "₹649",
      prep: "12 mins",
      rating: 4.9,
      reviews: 42,
      diet: "Vegetarian",
      tag: "Chef's Signature",
      desc: "San Marzano tomatoes, fresh pugliese burrata, black truffle oil & torn basil.",
      image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=800&q=80",
      videoEmbedId: "1-SJGQ2HLp8",
      craftStep: "Wood-Fired Oven • 450°C",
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
      image: "https://images.unsplash.com/photo-1551024709-8f23befc6f87?w=800&q=80",
      videoEmbedId: "1-SJGQ2HLp8",
      craftStep: "Applewood Smoke Infusion",
    },
  };

  const activeDish = dishes[selectedDemoDish];

  return (
    <div className="min-h-screen bg-[#F0F2EF] text-[#5C5346] selection:bg-[#E3E0DE] selection:text-[#5C5346] font-sans w-full max-w-full overflow-x-clip">
      
      {/* =========================================================================
          STICKY HEADER & NAVIGATION
          ========================================================================= */}
      <header className="sticky top-0 z-50 w-full border-b border-[#E3E0DE] backdrop-blur-md bg-[#F0F2EF]/95">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between">
          
          {/* Brand Logo */}
          <Link href="/" className="flex items-center gap-2 sm:gap-3 group shrink-0">
            <div className="w-8 h-8 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-gradient-to-br from-[#8C6057] to-[#70483F] border border-[#8C6057]/40 flex items-center justify-center text-white shadow-md shadow-[#8C6057]/20 group-hover:scale-105 transition-all">
              <ChefHat className="w-4 h-4 sm:w-6 sm:h-6 stroke-[2.3]" />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5 leading-none">
                <span className="text-lg sm:text-2xl font-black tracking-tight text-[#5C5346]">
                  Food<span className="text-[#8C6057]">ipy</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-[#8C6057] ml-0.5 inline-block"></span>
                </span>
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full bg-[#D9EAD6] text-[#2F4F2F] text-[9px] font-black uppercase tracking-wider border border-[#C5DEC1]">
                  Visual Dining
                </span>
              </div>
              <span className="hidden sm:block text-[9px] sm:text-[10px] text-[#7E7465] tracking-[0.14em] uppercase font-bold mt-0.5">
                Visual Dining Platform
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-6 xl:gap-8 text-xs font-semibold text-[#7E7465]">
            <a href="#how-it-works" className="hover:text-[#5C5346] transition-colors">How It Works</a>
            <a href="#visual-experience" className="hover:text-[#5C5346] transition-colors">Visual Experience</a>
            <a href="#chef-videos" className="hover:text-[#5C5346] transition-colors">Chef Videos</a>
            <a href="#live-reviews" className="hover:text-[#5C5346] transition-colors">Live Reviews</a>
            <a href="#dashboard-preview" className="hover:text-[#5C5346] transition-colors">Dashboard</a>
            <a href="#roi-calculator" className="hover:text-[#5C5346] transition-colors">ROI Calculator</a>
            <a href="#pricing" className="hover:text-[#5C5346] transition-colors">Pricing</a>
            <a href="#faq" className="hover:text-[#5C5346] transition-colors">FAQ</a>
          </nav>

          {/* Header Action Buttons */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {/* Watch Demo Button (Desktop / Tablet) */}
            <button
              onClick={() => setIsSystemDemoOpen(true)}
              className="hidden md:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#E3E0DE] hover:bg-[#F0F2EF] text-[#5C5346] text-xs font-bold transition-all shadow-xs cursor-pointer"
            >
              <Play className="w-3 h-3 fill-[#8C6057] text-[#8C6057]" />
              <span>Watch Demo</span>
            </button>

            {/* Cafe Login (Compact on mobile) */}
            <Link
              href="/login"
              className="px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-white hover:bg-[#EAECE8] border border-[#E3E0DE] text-[#5C5346] font-bold text-xs transition-colors flex items-center gap-1 shadow-xs"
            >
              <LayoutDashboard className="w-3.5 h-3.5 text-[#8C6057]" />
              <span>Login</span>
            </Link>

            {/* Get Started - For Restaurants (Visible on sm and up) */}
            <Link
              href="/login?mode=register"
              className="hidden sm:flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white font-bold text-xs transition-colors shadow-xs cute-shadow-glow"
            >
              <Store className="w-3.5 h-3.5" />
              <span>Get Started</span>
            </Link>

            {/* Mobile Menu Hamburger Button */}
            <button
              onClick={() => setIsMobileNavOpen(!isMobileNavOpen)}
              className="lg:hidden p-1.5 sm:p-2 rounded-xl bg-white border border-[#E3E0DE] text-[#5C5346] hover:bg-[#EAECE8] transition-colors cursor-pointer"
              aria-label="Toggle navigation menu"
            >
              {isMobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {isMobileNavOpen && (
          <div className="lg:hidden border-t border-[#E3E0DE] bg-[#F0F2EF] px-4 py-5 shadow-xl animate-in slide-in-from-top-2 duration-200">
            <div className="flex flex-col space-y-3 text-sm font-semibold text-[#5C5346]">
              <a
                href="#how-it-works"
                onClick={() => setIsMobileNavOpen(false)}
                className="py-2 px-3 rounded-lg hover:bg-white transition-colors"
              >
                How Foodipy Works
              </a>
              <a
                href="#visual-experience"
                onClick={() => setIsMobileNavOpen(false)}
                className="py-2 px-3 rounded-lg hover:bg-white transition-colors"
              >
                Visual Food Experience
              </a>
              <a
                href="#chef-videos"
                onClick={() => setIsMobileNavOpen(false)}
                className="py-2 px-3 rounded-lg hover:bg-white transition-colors"
              >
                Chef Preparation Videos
              </a>
              <a
                href="#live-reviews"
                onClick={() => setIsMobileNavOpen(false)}
                className="py-2 px-3 rounded-lg hover:bg-white transition-colors"
              >
                Live Customer Reviews
              </a>
              <a
                href="#dashboard-preview"
                onClick={() => setIsMobileNavOpen(false)}
                className="py-2 px-3 rounded-lg hover:bg-white transition-colors"
              >
                Restaurant Dashboard
              </a>
              <a
                href="#roi-calculator"
                onClick={() => setIsMobileNavOpen(false)}
                className="py-2 px-3 rounded-lg hover:bg-white transition-colors"
              >
                Revenue Lift Calculator
              </a>
              <a
                href="#pricing"
                onClick={() => setIsMobileNavOpen(false)}
                className="py-2 px-3 rounded-lg hover:bg-white transition-colors"
              >
                Simple Plans &amp; Pricing
              </a>
              <a
                href="#faq"
                onClick={() => setIsMobileNavOpen(false)}
                className="py-2 px-3 rounded-lg hover:bg-white transition-colors"
              >
                Frequently Asked Questions
              </a>

              <div className="pt-3 border-t border-[#E3E0DE] flex flex-col gap-2">
                <button
                  onClick={() => {
                    setIsMobileNavOpen(false);
                    setIsSystemDemoOpen(true);
                  }}
                  className="w-full py-2.5 rounded-xl bg-white border border-[#E3E0DE] text-[#5C5346] font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                >
                  <Play className="w-3.5 h-3.5 fill-[#8C6057] text-[#8C6057]" />
                  <span>Watch Interactive Walkthrough</span>
                </button>

                <Link
                  href="/login?mode=register"
                  onClick={() => setIsMobileNavOpen(false)}
                  className="w-full py-2.5 rounded-xl bg-[#8C6057] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs"
                >
                  <Store className="w-4 h-4" />
                  <span>Register Your Restaurant Free</span>
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>


      {/* =========================================================================
          HERO SECTION
          ========================================================================= */}
      <section className="relative pt-10 pb-16 md:pt-16 md:pb-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full max-w-full overflow-hidden">
        
        {/* Soft Background Accents */}
        <div className="absolute top-0 left-1/3 w-80 h-80 bg-gradient-to-br from-[#8C6057]/8 via-[#D9EAD6]/20 to-transparent rounded-full blur-3xl pointer-events-none -z-10" />
        <div className="absolute top-20 right-0 w-80 h-80 bg-gradient-to-bl from-amber-300/10 via-orange-200/10 to-transparent rounded-full blur-3xl pointer-events-none -z-10" />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          
          {/* Left Column: Hero Copy & Value Proposition */}
          <div className="lg:col-span-7 space-y-6 text-center lg:text-left min-w-0">
            
            {/* Pill Badge */}
            <div className="inline-flex items-center gap-2 px-3 sm:px-3.5 py-1 sm:py-1.5 rounded-full bg-white border border-[#E3E0DE] text-[#5C5346] text-xs font-semibold shadow-xs max-w-full">
              <Sparkles className="w-3.5 h-3.5 text-[#8C6057] shrink-0" />
              <span className="text-[11px] sm:text-xs font-semibold">Visual Dining Platform for Modern Cafes</span>
            </div>

            {/* Main Headline */}
            <h1 className="text-2xl xs:text-3xl sm:text-5xl md:text-6xl font-extrabold text-[#5C5346] tracking-tight leading-[1.18] break-words">
              Turn Every Table Into a <br className="hidden sm:inline" />
              <span className="text-[#8C6057] font-serif italic">
                Digital Dining Experience.
              </span>
            </h1>

            {/* Supporting Text */}
            <p className="text-sm sm:text-lg text-[#7E7465] leading-relaxed max-w-2xl mx-auto lg:mx-0 font-normal">
              Let your customers explore mouth-watering food photos, watch chef preparation videos, discover customer favourites, and order directly from their tables. <strong className="text-[#5C5346] font-semibold">No app downloads. No complicated setup.</strong>
            </p>

            {/* Call to Actions */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3 pt-2">
              <Link
                href="/login?mode=register"
                className="px-6 py-3.5 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 shadow-xs cute-shadow-glow cursor-pointer"
              >
                <Store className="w-4 h-4" />
                <span>Get Started – For Restaurants</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <button
                onClick={() => setIsSystemDemoOpen(true)}
                className="px-6 py-3.5 rounded-xl bg-white hover:bg-[#F0F2EF] border border-[#E3E0DE] text-[#5C5346] text-xs sm:text-sm font-bold transition-colors flex items-center justify-center gap-2 shadow-xs cursor-pointer group"
              >
                <span className="w-5 h-5 rounded-full bg-[#8C6057]/15 flex items-center justify-center text-[#8C6057] group-hover:scale-110 transition-transform">
                  <Play className="w-2.5 h-2.5 fill-current ml-0.5" />
                </span>
                <span>Watch How It Works</span>
              </button>
            </div>

            {/* Honest Product Highlight Grid */}
            <div className="grid grid-cols-3 gap-2 sm:gap-4 pt-6 border-t border-[#E3E0DE] max-w-lg mx-auto lg:mx-0">
              <div className="text-center lg:text-left">
                <div className="text-xl sm:text-2xl font-black text-[#8C6057]">0s</div>
                <div className="text-[10px] sm:text-xs text-[#7E7465] font-medium mt-0.5">Waiter Order Taking Lag</div>
              </div>
              <div className="text-center lg:text-left">
                <div className="text-xl sm:text-2xl font-black text-[#5C5346]">100%</div>
                <div className="text-[10px] sm:text-xs text-[#7E7465] font-medium mt-0.5">Instant In-Browser Ordering</div>
              </div>
              <div className="text-center lg:text-left">
                <div className="text-xl sm:text-2xl font-black text-[#2F4F2F]">0%</div>
                <div className="text-[10px] sm:text-xs text-[#7E7465] font-medium mt-0.5">Third-Party Order Cut</div>
              </div>
            </div>

          </div>

          {/* Right Column: Interactive Smartphone Simulator */}
          <div className="lg:col-span-5 flex justify-center relative w-full min-w-0">
            
            {/* Phone Exterior Frame */}
            <div className="relative w-full max-w-[320px] sm:max-w-[350px] rounded-[36px] sm:rounded-[40px] p-2.5 sm:p-3 bg-white border-2 border-[#E3E0DE] shadow-2xl transition-all">
              
              {/* Speaker / Notch */}
              <div className="absolute top-4 sm:top-5 left-1/2 -translate-x-1/2 w-20 sm:w-24 h-3 sm:h-3.5 bg-[#E3E0DE] rounded-full flex items-center justify-center gap-1.5 z-30">
                <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#5C5346]" />
                <div className="w-5 sm:w-6 h-1 rounded-full bg-[#A8A196]" />
              </div>

              {/* Phone Screen Canvas */}
              <div className="rounded-[28px] sm:rounded-[32px] bg-[#F0F2EF] border border-[#E3E0DE] overflow-hidden flex flex-col justify-between pt-6 sm:pt-7 pb-3 sm:pb-4 text-left relative min-h-[530px] sm:min-h-[560px]">
                
                {/* Phone Mini Header */}
                <div className="px-3.5 sm:px-4 pb-2.5 border-b border-[#E3E0DE] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-md bg-white border border-[#E3E0DE] text-[#8C6057] flex items-center justify-center font-bold text-xs shadow-xs">
                      F
                    </div>
                    <div>
                      <span className="text-xs font-bold text-[#5C5346] block leading-none">Finix Cafe</span>
                      <span className="text-[9px] text-[#2F4F2F] font-bold">Table 01 &bull; Active</span>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#D9EAD6] text-[#2F4F2F] border border-[#C3DCC0]">
                    Visual Menu
                  </span>
                </div>

                {/* Dish Selector Tabs */}
                <div className="px-3.5 sm:px-4 pt-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {(["truffle_pizza", "mango_shake", "smoke_mocktail"] as const).map((dishKey) => (
                    <button
                      key={dishKey}
                      onClick={() => setSelectedDemoDish(dishKey)}
                      className={`px-2.5 sm:px-3 py-1 rounded-xl text-[10px] font-semibold whitespace-nowrap transition-all cursor-pointer ${
                        selectedDemoDish === dishKey
                          ? "bg-[#8C6057] text-white shadow-xs font-bold"
                          : "bg-white text-[#7E7465] hover:text-[#5C5346] border border-[#E3E0DE]"
                      }`}
                    >
                      {dishKey === "truffle_pizza" && "🍕 Pizza"}
                      {dishKey === "mango_shake" && "🥭 Shake"}
                      {dishKey === "smoke_mocktail" && "🍸 Fizz"}
                    </button>
                  ))}
                </div>

                {/* Stage Canvas */}
                <div className="px-3.5 sm:px-4 py-2.5 flex-1 flex flex-col justify-between min-w-0">
                  
                  {/* Mode Toggle Switch */}
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white border border-[#E3E0DE] mb-2.5 shadow-xs">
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
                      <span>KDS Status</span>
                    </button>
                  </div>

                  {/* TAB 1: DISH PHOTOGRAPHY */}
                  {activePhoneTab === "PHOTO" && (
                    <div className="relative rounded-2xl bg-white border border-[#E3E0DE] p-2.5 text-center overflow-hidden flex-1 flex flex-col justify-between shadow-xs">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="px-2 py-0.5 rounded-md bg-[#F0F2EF] text-[#5C5346] font-bold border border-[#E3E0DE]">
                          {activeDish.tag}
                        </span>
                        <span className="text-[#7E7465] font-semibold flex items-center gap-1">
                          <Clock className="w-3 h-3 text-[#8C6057]" /> {activeDish.prep}
                        </span>
                      </div>

                      <div className="py-2 relative flex flex-col items-center justify-center">
                        <div className="w-full h-36 sm:h-40 rounded-xl overflow-hidden bg-[#F0F2EF] border border-[#E3E0DE] relative shadow-sm">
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

                      <div>
                        <div className="flex items-center justify-between">
                          <h4 className="font-bold text-xs sm:text-sm text-[#5C5346]">{activeDish.name}</h4>
                          <span className="text-[#8C6057] font-bold text-xs sm:text-sm">{activeDish.price}</span>
                        </div>
                        <p className="text-[10px] text-[#7E7465] line-clamp-1 mt-0.5">{activeDish.desc}</p>
                      </div>
                    </div>
                  )}

                  {/* TAB 2: CHEF REEL PREPARATION */}
                  {activePhoneTab === "VIDEO" && (
                    <div className="relative rounded-2xl bg-white border border-[#E3E0DE] p-2.5 overflow-hidden flex-1 flex flex-col justify-between shadow-xs">
                      <div className="flex items-center justify-between text-[10px] mb-1.5 px-1">
                        <span className="px-2 py-0.5 rounded-md bg-[#F0F2EF] text-[#5C5346] font-bold border border-[#E3E0DE] flex items-center gap-1">
                          <Play className="w-2.5 h-2.5 text-[#8C6057]" />
                          <span>Chef Prep Reel</span>
                        </span>
                        <span className="text-[#2F4F2F] font-bold text-[9px] flex items-center gap-1 bg-[#D9EAD6] px-2 py-0.5 rounded-full border border-[#C3DCC0]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#2F4F2F] animate-pulse" />
                          HD Video
                        </span>
                      </div>

                      <div className="relative flex-1 rounded-xl bg-black border border-[#E3E0DE] overflow-hidden shadow-md flex flex-col items-center justify-center min-h-[200px] sm:min-h-[220px]">
                        <iframe
                          ref={videoIframeRef}
                          key={`${activeDish.videoEmbedId}-${activePhoneTab}`}
                          src={`https://www.youtube-nocookie.com/embed/${activeDish.videoEmbedId}?autoplay=1&mute=1&loop=1&playlist=${activeDish.videoEmbedId}&controls=0&modestbranding=1&rel=0&playsinline=1&enablejsapi=1&iv_load_policy=3&disablekb=1&fs=0`}
                          title={`Chef Preparation Reel for ${activeDish.name}`}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          className="w-[130%] h-[140%] -top-[20%] -left-[15%] absolute border-0 pointer-events-none rounded-xl"
                        />

                        <button
                          onClick={toggleReelSound}
                          type="button"
                          className="absolute top-2 right-2 z-20 px-2 py-1 rounded-lg bg-white/90 backdrop-blur-md border border-[#E3E0DE] text-[#5C5346] hover:bg-white transition-all flex items-center gap-1 shadow-md cursor-pointer font-semibold text-[9px]"
                          aria-label={isReelMuted ? "Unmute audio" : "Mute audio"}
                        >
                          {isReelMuted ? (
                            <>
                              <VolumeX className="w-3 h-3 text-[#7E7465]" />
                              <span>Unmute</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="w-3 h-3 text-[#8C6057]" />
                              <span className="text-[#8C6057] font-bold">Sound On</span>
                            </>
                          )}
                        </button>
                      </div>

                      <div className="pt-2 px-1 text-[10px] text-[#5C5346] flex items-center justify-between">
                        <div>
                          <span className="font-bold text-[#5C5346] block truncate max-w-[160px]">{activeDish.name}</span>
                          <span className="text-[9px] text-[#7E7465]">{activeDish.craftStep}</span>
                        </div>
                        <span className="px-2 py-0.5 rounded-md bg-[#F0F2EF] border border-[#E3E0DE] text-[9px] font-bold text-[#5C5346]">
                          ⭐ {activeDish.rating}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* TAB 3: LIVE KITCHEN KDS PIPELINE */}
                  {activePhoneTab === "ORDER" && (
                    <div className="relative rounded-2xl bg-white border border-[#E3E0DE] p-2.5 overflow-hidden flex-1 flex flex-col justify-between shadow-xs">
                      <div>
                        <div className="flex items-center justify-between text-[10px] mb-2">
                          <span className="text-[#7E7465] font-semibold">Table 01 &bull; Order #ORD-88</span>
                          <span className="text-[#2F4F2F] font-bold flex items-center gap-1 bg-[#D9EAD6] px-2 py-0.5 rounded-full border border-[#C3DCC0]">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#2F4F2F] animate-pulse" />
                            Live KDS
                          </span>
                        </div>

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
                        Tap any step to test live kitchen audio dispatch
                      </div>
                    </div>
                  )}

                  {/* Order Button */}
                  <button
                    onClick={() => {
                      playNotificationChime();
                      setActivePhoneTab("ORDER");
                    }}
                    className="w-full mt-2.5 py-2.5 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs active:scale-95 transition-all cursor-pointer cute-shadow-glow"
                  >
                    <span>Tap to Order Dish &bull; {activeDish.price}</span>
                  </button>
                </div>
              </div>
            </div>

          </div>

        </div>
      </section>


      {/* =========================================================================
          TRUST SECTION - WHY RESTAURANTS CHOOSE FOODIPY
          ========================================================================= */}
      <section className="py-12 sm:py-16 border-y border-[#E3E0DE] bg-white relative w-full max-w-full overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-12 space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F0F2EF] border border-[#E3E0DE] text-[#5C5346] text-xs font-semibold">
              <ShieldCheck className="w-3.5 h-3.5 text-[#8C6057]" />
              <span>Built for High-Turnover Cafes &amp; Restaurants</span>
            </div>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-[#5C5346] tracking-tight">
              Why Forward-Thinking Restaurants Choose Foodipy
            </h2>
            <p className="text-xs sm:text-sm text-[#7E7465] leading-relaxed">
              Everything your restaurant needs to delight diners, boost high-margin dish sales, and streamline kitchen workflow without hardware lock-in.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            
            {/* Feature 1 */}
            <div className="p-5 sm:p-6 rounded-2xl bg-[#F0F2EF] border border-[#E3E0DE] hover:border-[#8C6057]/40 transition-all shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-white border border-[#E3E0DE] flex items-center justify-center text-[#8C6057] mb-3.5 shadow-xs">
                <Smartphone className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-[#5C5346] mb-1.5">No Customer App Installation</h3>
              <p className="text-xs sm:text-sm text-[#7E7465] leading-relaxed">
                Guests simply point their standard phone camera at the table QR badge. The visual menu launches immediately in Safari or Chrome in under 1 second. Zero app downloads.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="p-5 sm:p-6 rounded-2xl bg-[#F0F2EF] border border-[#E3E0DE] hover:border-[#8C6057]/40 transition-all shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-white border border-[#E3E0DE] flex items-center justify-center text-[#8C6057] mb-3.5 shadow-xs">
                <QrCode className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-[#5C5346] mb-1.5">Cryptographic Table Access</h3>
              <p className="text-xs sm:text-sm text-[#7E7465] leading-relaxed">
                Every table features a cryptographically signed QR session token. Orders are strictly locked to the seated table, protecting your kitchen from remote abuse or fake tickets.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="p-5 sm:p-6 rounded-2xl bg-[#F0F2EF] border border-[#E3E0DE] hover:border-[#8C6057]/40 transition-all shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-white border border-[#E3E0DE] flex items-center justify-center text-[#8C6057] mb-3.5 shadow-xs">
                <ImageIcon className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-[#5C5346] mb-1.5">Visual Food Discovery</h3>
              <p className="text-xs sm:text-sm text-[#7E7465] leading-relaxed">
                Replace text-only guesswork with high-definition dish plating, portion size visuals, ingredient breakdowns, and dietary badges (Vegetarian, Vegan, Chef Signature).
              </p>
            </div>

            {/* Feature 4 */}
            <div className="p-5 sm:p-6 rounded-2xl bg-[#F0F2EF] border border-[#E3E0DE] hover:border-[#8C6057]/40 transition-all shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-white border border-[#E3E0DE] flex items-center justify-center text-[#8C6057] mb-3.5 shadow-xs">
                <Zap className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-[#5C5346] mb-1.5">Direct Kitchen Ordering</h3>
              <p className="text-xs sm:text-sm text-[#7E7465] leading-relaxed">
                Sub-15ms order dispatch straight from the customer&apos;s phone to your kitchen display screen with distinct audio bell alerts. Turn tables faster with zero waiter order lag.
              </p>
            </div>

            {/* Feature 5 */}
            <div className="p-5 sm:p-6 rounded-2xl bg-[#F0F2EF] border border-[#E3E0DE] hover:border-[#8C6057]/40 transition-all shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-white border border-[#E3E0DE] flex items-center justify-center text-[#8C6057] mb-3.5 shadow-xs">
                <Star className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-[#5C5346] mb-1.5">Live Verified Customer Feedback</h3>
              <p className="text-xs sm:text-sm text-[#7E7465] leading-relaxed">
                Guests rate individual dishes right after dining. Star ratings and feedback tags sync straight to your menu, building authentic social proof for future guests.
              </p>
            </div>

            {/* Feature 6 */}
            <div className="p-5 sm:p-6 rounded-2xl bg-[#F0F2EF] border border-[#E3E0DE] hover:border-[#8C6057]/40 transition-all shadow-xs">
              <div className="w-10 h-10 rounded-xl bg-white border border-[#E3E0DE] flex items-center justify-center text-[#8C6057] mb-3.5 shadow-xs">
                <Sliders className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-[#5C5346] mb-1.5">Simple Restaurant Management</h3>
              <p className="text-xs sm:text-sm text-[#7E7465] leading-relaxed">
                Update dish prices, toggle sold-out (86) items in one click, upload photos, embed reel links, and generate printable QR badges from an intuitive owner studio.
              </p>
            </div>

          </div>

        </div>
      </section>


      {/* =========================================================================
          HOW FOODIPY WORKS (4-STEP VISUAL EXPLANATION)
          ========================================================================= */}
      <section id="how-it-works" className="py-16 sm:py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full max-w-full overflow-hidden">
        
        <div className="text-center max-w-3xl mx-auto mb-12 sm:mb-16 space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white border border-[#E3E0DE] text-[#5C5346] text-xs font-semibold shadow-xs">
            <span>Seamless 4-Step Process</span>
          </div>
          <h2 className="text-2xl sm:text-4xl md:text-5xl font-extrabold text-[#5C5346] tracking-tight">
            How Foodipy Works for Your Restaurant
          </h2>
          <p className="text-xs sm:text-base text-[#7E7465] leading-relaxed font-normal">
            From the moment guests sit at their table to the moment their meal is delivered piping hot from the kitchen.
          </p>
        </div>

        {/* 4 Steps Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          
          {/* Step 1 */}
          <div className="relative rounded-2xl p-6 bg-white border border-[#E3E0DE] shadow-xs hover:border-[#8C6057]/50 transition-all flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="w-10 h-10 rounded-xl bg-[#8C6057] text-white flex items-center justify-center font-black text-sm shadow-sm">
                  01
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#D9EAD6] text-[#2F4F2F] text-[10px] font-bold border border-[#C5DEC1]">
                  Zero Downloads
                </span>
              </div>
              <h3 className="text-lg font-bold text-[#5C5346] mb-2">Scan the QR Code</h3>
              <p className="text-xs sm:text-sm text-[#7E7465] leading-relaxed">
                Customers scan the durable QR code placed on their dining table using any standard smartphone camera. The interactive menu opens immediately.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-[#E3E0DE] flex items-center gap-2 text-[11px] font-semibold text-[#8C6057]">
              <QrCode className="w-3.5 h-3.5" />
              <span>Instant table link</span>
            </div>
          </div>

          {/* Step 2 */}
          <div className="relative rounded-2xl p-6 bg-white border border-[#E3E0DE] shadow-xs hover:border-[#8C6057]/50 transition-all flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="w-10 h-10 rounded-xl bg-[#5C5346] text-white flex items-center justify-center font-black text-sm shadow-sm">
                  02
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#F0F2EF] text-[#5C5346] text-[10px] font-bold border border-[#E3E0DE]">
                  Appetite Induction
                </span>
              </div>
              <h3 className="text-lg font-bold text-[#5C5346] mb-2">Explore the Menu</h3>
              <p className="text-xs sm:text-sm text-[#7E7465] leading-relaxed">
                Customers browse high-definition food photography, clear descriptions, pricing, ingredient details, and embedded chef preparation video reels.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-[#E3E0DE] flex items-center gap-2 text-[11px] font-semibold text-[#5C5346]">
              <Play className="w-3.5 h-3.5" />
              <span>Watch cooking reels</span>
            </div>
          </div>

          {/* Step 3 */}
          <div className="relative rounded-2xl p-6 bg-white border border-[#E3E0DE] shadow-xs hover:border-[#8C6057]/50 transition-all flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="w-10 h-10 rounded-xl bg-[#8C6057] text-white flex items-center justify-center font-black text-sm shadow-sm">
                  03
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#D9EAD6] text-[#2F4F2F] text-[10px] font-bold border border-[#C5DEC1]">
                  Full Customization
                </span>
              </div>
              <h3 className="text-lg font-bold text-[#5C5346] mb-2">Place an Order</h3>
              <p className="text-xs sm:text-sm text-[#7E7465] leading-relaxed">
                Customers select dishes, choose portion sizes, specify spice levels, add custom chef notes, and submit their cart directly with their customer name.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-[#E3E0DE] flex items-center gap-2 text-[11px] font-semibold text-[#8C6057]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>1-tap table dispatch</span>
            </div>
          </div>

          {/* Step 4 */}
          <div className="relative rounded-2xl p-6 bg-white border border-[#E3E0DE] shadow-xs hover:border-[#8C6057]/50 transition-all flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="w-10 h-10 rounded-xl bg-[#2F4F2F] text-white flex items-center justify-center font-black text-sm shadow-sm">
                  04
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#D9EAD6] text-[#2F4F2F] text-[10px] font-bold border border-[#C5DEC1]">
                  Live Kitchen KDS
                </span>
              </div>
              <h3 className="text-lg font-bold text-[#5C5346] mb-2">Kitchen Receives Order</h3>
              <p className="text-xs sm:text-sm text-[#7E7465] leading-relaxed">
                The restaurant dashboard receives the live order ticket instantly with table number, audible chime alert, and real-time cooking timer for staff.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-[#E3E0DE] flex items-center gap-2 text-[11px] font-semibold text-[#2F4F2F]">
              <Bell className="w-3.5 h-3.5" />
              <span>Instant chime alert</span>
            </div>
          </div>

        </div>

      </section>


      {/* =========================================================================
          VISUAL FOOD EXPERIENCE & COMPARISON MATRIX
          ========================================================================= */}
      <section id="visual-experience" className="py-16 sm:py-20 border-t border-[#E3E0DE] bg-[#EAECE8] relative w-full max-w-full overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center max-w-3xl mx-auto mb-12 sm:mb-16 space-y-3">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white border border-[#E3E0DE] text-[#5C5346] text-xs font-semibold shadow-xs">
              <span>Next-Gen Visual Dining</span>
            </div>
            <h2 className="text-2xl sm:text-4xl md:text-5xl font-extrabold text-[#5C5346] tracking-tight">
              Don&apos;t Just See Your Food. <br className="hidden sm:inline" />
              <span className="text-[#8C6057] font-serif italic">Watch It Come to Life.</span>
            </h2>
            <p className="text-xs sm:text-base text-[#7E7465] leading-relaxed font-normal">
              Traditional paper menus and clunky PDF QR codes fail to capture the artistry, aroma, and freshness of your dishes. Foodipy transforms in-house dining into an appetizing visual experience.
            </p>
          </div>

          {/* Mobile Comparison Cards (sm:hidden) */}
          <div className="sm:hidden space-y-3">
            {[
              {
                feature: "High-Resolution Dish Photography",
                traditional: "None / costly static printing",
                foodipy: "Crisp HD Plating & Portion Visuals",
              },
              {
                feature: "Chef Preparation Videos & Reels",
                traditional: "Impossible on paper or static PDF",
                foodipy: "Embedded Instagram & YouTube Shorts",
              },
              {
                feature: "Customer Table Ordering",
                traditional: "Wait for waiter to bring notepad",
                foodipy: "Direct 1-Tap Browser Table Dispatch",
              },
              {
                feature: "Real-Time Kitchen Display (KDS)",
                traditional: "Manual handwriting notepad tickets",
                foodipy: "Sub-15ms Live KDS + Audio Chimes",
              },
              {
                feature: "Live Verified Dish Reviews",
                traditional: "No instant table feedback loop",
                foodipy: "Verified Table Order Ratings (★ 5.0)",
              },
              {
                feature: "Instant Dish Availability / 86ing",
                traditional: "Requires verbal table apologies",
                foodipy: "1-Click Sold-Out Availability Toggle",
              },
            ].map((item, idx) => (
              <div key={idx} className="p-4 rounded-2xl bg-white border border-[#E3E0DE] space-y-2.5 shadow-xs">
                <div className="font-bold text-xs text-[#5C5346]">{item.feature}</div>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="p-2.5 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE] text-[#7E7465]">
                    <span className="block text-[9px] font-bold uppercase text-[#A8A196] mb-1">Traditional</span>
                    <div className="flex items-start gap-1">
                      <X className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                      <span>{item.traditional}</span>
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#D9EAD6]/40 border border-[#C5DEC1] text-[#2F4F2F] font-semibold">
                    <span className="block text-[9px] font-bold uppercase text-[#3D5A38] mb-1">Foodipy</span>
                    <div className="flex items-start gap-1">
                      <Check className="w-3.5 h-3.5 text-[#2F4F2F] shrink-0 mt-0.5" />
                      <span>{item.foodipy}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Comparison Matrix Table (hidden sm:block) */}
          <div className="hidden sm:block w-full max-w-full rounded-2xl border border-[#E3E0DE] bg-white overflow-hidden shadow-xs">
            <div className="w-full max-w-full overflow-x-auto overscroll-x-contain">
              <table className="w-full text-left border-collapse min-w-[620px]">
                <thead>
                  <tr className="border-b border-[#E3E0DE] bg-[#F0F2EF] text-xs font-bold text-[#5C5346] uppercase tracking-wider">
                    <th className="p-4">Dining Feature</th>
                    <th className="p-4 text-[#7E7465]">Traditional Paper Menu</th>
                    <th className="p-4 text-[#7E7465]">Static PDF QR Code</th>
                    <th className="p-4 bg-[#D9EAD6] text-[#2F4F2F] font-bold border-l border-[#E3E0DE]">Foodipy Platform</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E0DE] text-xs text-[#7E7465]">
                  <tr>
                    <td className="p-4 font-semibold text-[#5C5346]">High-Resolution Dish Photography</td>
                    <td className="p-4 text-[#A8A196] flex items-center gap-1.5"><X className="w-3.5 h-3.5" /> None (Costly printing)</td>
                    <td className="p-4 text-[#A8A196]"><X className="w-3.5 h-3.5 inline" /> Blurry pinch-to-zoom PDF</td>
                    <td className="p-4 bg-[#D9EAD6]/30 text-[#2F4F2F] font-semibold border-l border-[#E3E0DE]">
                      <Check className="w-3.5 h-3.5 inline mr-1 text-[#2F4F2F]" /> Crisp HD Plating &amp; Portion Shots
                    </td>
                  </tr>

                  <tr>
                    <td className="p-4 font-semibold text-[#5C5346]">Chef Preparation Videos &amp; Reels</td>
                    <td className="p-4 text-[#A8A196]"><X className="w-3.5 h-3.5 inline" /> Impossible</td>
                    <td className="p-4 text-[#A8A196]"><X className="w-3.5 h-3.5 inline" /> Impossible</td>
                    <td className="p-4 bg-[#D9EAD6]/30 text-[#2F4F2F] font-semibold border-l border-[#E3E0DE]">
                      <Check className="w-3.5 h-3.5 inline mr-1 text-[#2F4F2F]" /> Embedded Instagram &amp; YouTube Shorts
                    </td>
                  </tr>

                  <tr>
                    <td className="p-4 font-semibold text-[#5C5346]">Customer Table Ordering</td>
                    <td className="p-4 text-[#7E7465]">Wait for floor waiter</td>
                    <td className="p-4 text-[#A8A196]"><X className="w-3.5 h-3.5 inline" /> View-only; zero ordering</td>
                    <td className="p-4 bg-[#D9EAD6]/30 text-[#2F4F2F] font-semibold border-l border-[#E3E0DE]">
                      <Check className="w-3.5 h-3.5 inline mr-1 text-[#2F4F2F]" /> Direct 1-Tap Table Dispatch
                    </td>
                  </tr>

                  <tr>
                    <td className="p-4 font-semibold text-[#5C5346]">Real-Time Kitchen Display (KDS)</td>
                    <td className="p-4 text-[#A8A196]"><X className="w-3.5 h-3.5 inline" /> Manual notepad handwriting</td>
                    <td className="p-4 text-[#A8A196]"><X className="w-3.5 h-3.5 inline" /> None</td>
                    <td className="p-4 bg-[#D9EAD6]/30 text-[#2F4F2F] font-semibold border-l border-[#E3E0DE]">
                      <Check className="w-3.5 h-3.5 inline mr-1 text-[#2F4F2F]" /> Sub-15ms Live KDS + Audio Chime
                    </td>
                  </tr>

                  <tr>
                    <td className="p-4 font-semibold text-[#5C5346]">Live Verified Dish Reviews</td>
                    <td className="p-4 text-[#A8A196]"><X className="w-3.5 h-3.5 inline" /> No feedback channel</td>
                    <td className="p-4 text-[#A8A196]"><X className="w-3.5 h-3.5 inline" /> None</td>
                    <td className="p-4 bg-[#D9EAD6]/30 text-[#2F4F2F] font-semibold border-l border-[#E3E0DE]">
                      <Check className="w-3.5 h-3.5 inline mr-1 text-[#2F4F2F]" /> Verified Order Ratings (★ 5.0)
                    </td>
                  </tr>

                  <tr>
                    <td className="p-4 font-semibold text-[#5C5346]">Instant Dish Availability / 86ing</td>
                    <td className="p-4 text-[#A8A196]"><X className="w-3.5 h-3.5 inline" /> Requires verbal apology</td>
                    <td className="p-4 text-[#A8A196]"><X className="w-3.5 h-3.5 inline" /> Requires re-exporting PDF</td>
                    <td className="p-4 bg-[#D9EAD6]/30 text-[#2F4F2F] font-semibold border-l border-[#E3E0DE]">
                      <Check className="w-3.5 h-3.5 inline mr-1 text-[#2F4F2F]" /> 1-Click Toggle Sold-Out Status
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

        </div>
      </section>


      {/* =========================================================================
          CHEF PREPARATION VIDEOS (DEDICATED SECTION)
          ========================================================================= */}
      <section id="chef-videos" className="py-16 sm:py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full max-w-full overflow-hidden">
        
        <div className="text-center max-w-3xl mx-auto mb-12 sm:mb-16 space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white border border-[#E3E0DE] text-[#5C5346] text-xs font-semibold shadow-xs">
            <Play className="w-3.5 h-3.5 text-[#8C6057] fill-[#8C6057]" />
            <span>Engage Diners with Food Reels</span>
          </div>
          <h2 className="text-2xl sm:text-4xl md:text-5xl font-extrabold text-[#5C5346] tracking-tight">
            Chef Preparation Videos &amp; Reels
          </h2>
          <p className="text-xs sm:text-base text-[#7E7465] leading-relaxed font-normal">
            Showcase the culinary craft behind your signature dishes. Embed your existing Instagram Reels and YouTube Shorts directly into your digital menu items to eliminate customer hesitation and spark instant cravings.
          </p>
        </div>

        {/* 3 Reel Preview Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          
          {/* Reel Card 1 */}
          <div className="rounded-2xl bg-white border border-[#E3E0DE] p-4 shadow-xs hover:border-[#8C6057]/40 transition-all flex flex-col justify-between">
            <div>
              <div className="relative rounded-xl overflow-hidden aspect-[4/5] bg-black mb-4 group">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="https://images.unsplash.com/photo-1513104890138-7c749659a591?w=800&q=80"
                  alt="Woodfired Pizza Making"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-90"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30 flex flex-col justify-between p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded-md bg-[#8C6057] text-white text-[10px] font-bold">
                      Cooking Process
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-white/20 backdrop-blur-md text-white text-[10px] font-bold">
                      0:28 Reel
                    </span>
                  </div>
                  <div>
                    <div className="w-10 h-10 rounded-full bg-white/90 text-[#8C6057] flex items-center justify-center mx-auto mb-2 shadow-md group-hover:scale-110 transition-transform">
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    </div>
                    <span className="text-[11px] text-white font-medium text-center block">
                      Watch dough stretching &amp; woodfired blister
                    </span>
                  </div>
                </div>
              </div>
              <h3 className="text-base font-bold text-[#5C5346]">Woodfired Burrata Pizza</h3>
              <p className="text-xs text-[#7E7465] mt-1 leading-relaxed">
                Demonstrates 48-hour fermented sourdough crust puffed at 450°C and topped with fresh Pugliese burrata.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-[#E3E0DE] flex items-center justify-between text-xs font-semibold">
              <span className="text-[#8C6057]">Instagram &bull; YouTube Short</span>
              <span className="text-[#2F4F2F] bg-[#D9EAD6] px-2 py-0.5 rounded-md text-[10px] font-bold">★ 4.9 Rating</span>
            </div>
          </div>

          {/* Reel Card 2 */}
          <div className="rounded-2xl bg-white border border-[#E3E0DE] p-4 shadow-xs hover:border-[#8C6057]/40 transition-all flex flex-col justify-between">
            <div>
              <div className="relative rounded-xl overflow-hidden aspect-[4/5] bg-black mb-4 group">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="https://images.unsplash.com/photo-1546173159-315724a31696?w=800&q=80"
                  alt="Alphonso Mango Velvet Shake"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-90"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30 flex flex-col justify-between p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded-md bg-[#8C6057] text-white text-[10px] font-bold">
                      Beverage Crafting
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-white/20 backdrop-blur-md text-white text-[10px] font-bold">
                      0:18 Reel
                    </span>
                  </div>
                  <div>
                    <div className="w-10 h-10 rounded-full bg-white/90 text-[#8C6057] flex items-center justify-center mx-auto mb-2 shadow-md group-hover:scale-110 transition-transform">
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    </div>
                    <span className="text-[11px] text-white font-medium text-center block">
                      Watch fresh mango puree swirl &amp; pistachio dust
                    </span>
                  </div>
                </div>
              </div>
              <h3 className="text-base font-bold text-[#5C5346]">Alphonso Velvet Shake</h3>
              <p className="text-xs text-[#7E7465] mt-1 leading-relaxed">
                Highlights organic Ratnagiri mangoes blended with heavy condensed cream and roasted slivered pistachios.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-[#E3E0DE] flex items-center justify-between text-xs font-semibold">
              <span className="text-[#8C6057]">Instagram &bull; YouTube Short</span>
              <span className="text-[#2F4F2F] bg-[#D9EAD6] px-2 py-0.5 rounded-md text-[10px] font-bold">★ 4.8 Rating</span>
            </div>
          </div>

          {/* Reel Card 3 */}
          <div className="rounded-2xl bg-white border border-[#E3E0DE] p-4 shadow-xs hover:border-[#8C6057]/40 transition-all flex flex-col justify-between">
            <div>
              <div className="relative rounded-xl overflow-hidden aspect-[4/5] bg-black mb-4 group">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="https://images.unsplash.com/photo-1551024709-8f23befc6f87?w=800&q=80"
                  alt="Smoked Hibiscus Fizz"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-90"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30 flex flex-col justify-between p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded-md bg-[#8C6057] text-white text-[10px] font-bold">
                      Plating &amp; Smoke
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-white/20 backdrop-blur-md text-white text-[10px] font-bold">
                      0:22 Reel
                    </span>
                  </div>
                  <div>
                    <div className="w-10 h-10 rounded-full bg-white/90 text-[#8C6057] flex items-center justify-center mx-auto mb-2 shadow-md group-hover:scale-110 transition-transform">
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    </div>
                    <span className="text-[11px] text-white font-medium text-center block">
                      Watch applewood smoke dome reveal
                    </span>
                  </div>
                </div>
              </div>
              <h3 className="text-base font-bold text-[#5C5346]">Smoked Hibiscus Fizz</h3>
              <p className="text-xs text-[#7E7465] mt-1 leading-relaxed">
                Features cold-pressed botanicals infused with elderflower and presented under a fragrant rosemary smoke dome.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-[#E3E0DE] flex items-center justify-between text-xs font-semibold">
              <span className="text-[#8C6057]">Instagram &bull; YouTube Short</span>
              <span className="text-[#2F4F2F] bg-[#D9EAD6] px-2 py-0.5 rounded-md text-[10px] font-bold">★ 4.7 Rating</span>
            </div>
          </div>

        </div>

      </section>


      {/* =========================================================================
          LIVE CUSTOMER REVIEWS & VERIFIED DISH RATINGS
          ========================================================================= */}
      <section id="live-reviews" className="py-16 sm:py-20 border-t border-[#E3E0DE] bg-white relative w-full max-w-full overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center max-w-3xl mx-auto mb-12 sm:mb-16 space-y-3">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#F0F2EF] border border-[#E3E0DE] text-[#5C5346] text-xs font-semibold">
              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
              <span>Verified Diners Only</span>
            </div>
            <h2 className="text-2xl sm:text-4xl md:text-5xl font-extrabold text-[#5C5346] tracking-tight">
              Live Customer Food Reviews &amp; Ratings
            </h2>
            <p className="text-xs sm:text-base text-[#7E7465] leading-relaxed font-normal">
              Empower your guests to rate dishes immediately after enjoying their meal. Verified dish ratings build trust, guide ordering choices, and provide actionable feedback directly to your kitchen.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Review Highlight 1 */}
            <div className="p-6 rounded-2xl bg-[#F0F2EF] border border-[#E3E0DE] shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-1 text-amber-500">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-current" />
                    ))}
                  </div>
                  <span className="text-[10px] font-bold text-[#2F4F2F] bg-[#D9EAD6] px-2 py-0.5 rounded-full border border-[#C5DEC1]">
                    Verified Table Order
                  </span>
                </div>
                <h4 className="text-sm font-bold text-[#5C5346]">Truffle Burrata Pizza</h4>
                <p className="text-xs text-[#7E7465] mt-2 leading-relaxed">
                  &ldquo;The crust had the perfect woodfired char and the burrata was unbelievably fresh. Seeing the chef reel before ordering made it an easy decision!&rdquo;
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-[#E3E0DE] flex items-center justify-between text-[11px] text-[#7E7465]">
                <span className="font-semibold text-[#5C5346]">Table 04 &bull; Dine-in Guest</span>
                <span className="text-[#8C6057] font-bold">12 mins ago</span>
              </div>
            </div>

            {/* Review Highlight 2 */}
            <div className="p-6 rounded-2xl bg-[#F0F2EF] border border-[#E3E0DE] shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-1 text-amber-500">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-current" />
                    ))}
                  </div>
                  <span className="text-[10px] font-bold text-[#2F4F2F] bg-[#D9EAD6] px-2 py-0.5 rounded-full border border-[#C5DEC1]">
                    Verified Table Order
                  </span>
                </div>
                <h4 className="text-sm font-bold text-[#5C5346]">Alphonso Velvet Shake</h4>
                <p className="text-xs text-[#7E7465] mt-2 leading-relaxed">
                  &ldquo;Rich, authentic mango flavor without artificial syrups. The portion photo matched the glass served at our table exactly.&rdquo;
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-[#E3E0DE] flex items-center justify-between text-[11px] text-[#7E7465]">
                <span className="font-semibold text-[#5C5346]">Table 01 &bull; Dine-in Guest</span>
                <span className="text-[#8C6057] font-bold">35 mins ago</span>
              </div>
            </div>

            {/* Review Highlight 3 */}
            <div className="p-6 rounded-2xl bg-[#F0F2EF] border border-[#E3E0DE] shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-1 text-amber-500">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-current" />
                    ))}
                  </div>
                  <span className="text-[10px] font-bold text-[#2F4F2F] bg-[#D9EAD6] px-2 py-0.5 rounded-full border border-[#C5DEC1]">
                    Verified Table Order
                  </span>
                </div>
                <h4 className="text-sm font-bold text-[#5C5346]">Smoked Hibiscus Fizz</h4>
                <p className="text-xs text-[#7E7465] mt-2 leading-relaxed">
                  &ldquo;The rosemary smoke presentation was stunning. Ordering from our phone without waiting for someone to bring a paper menu made the meal super smooth.&rdquo;
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-[#E3E0DE] flex items-center justify-between text-[11px] text-[#7E7465]">
                <span className="font-semibold text-[#5C5346]">Table 07 &bull; Dine-in Guest</span>
                <span className="text-[#8C6057] font-bold">1 hour ago</span>
              </div>
            </div>

          </div>

          {/* Social Proof Mechanism Explanation */}
          <div className="mt-8 p-4 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#7E7465]">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#2F4F2F] shrink-0" />
              <span><strong>Verified Review Architecture:</strong> Only diners with an active or recently fulfilled table order can submit a rating. No fake bot reviews or spam.</span>
            </div>
            <Link href="/login" className="text-[#8C6057] font-bold hover:underline shrink-0 flex items-center gap-1">
              <span>View In Cafe Dashboard</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

        </div>
      </section>


      {/* =========================================================================
          RESTAURANT DASHBOARD & KDS PREVIEW
          ========================================================================= */}
      <section id="dashboard-preview" className="py-16 sm:py-20 border-t border-[#E3E0DE] bg-[#EAECE8] relative w-full max-w-full overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center max-w-3xl mx-auto mb-12 sm:mb-16 space-y-3">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white border border-[#E3E0DE] text-[#5C5346] text-xs font-semibold shadow-xs">
              <LayoutDashboard className="w-3.5 h-3.5 text-[#8C6057]" />
              <span>Live Restaurant Control Center</span>
            </div>
            <h2 className="text-2xl sm:text-4xl md:text-5xl font-extrabold text-[#5C5346] tracking-tight">
              Restaurant Dashboard &amp; Real-Time KDS
            </h2>
            <p className="text-xs sm:text-base text-[#7E7465] leading-relaxed font-normal">
              Manage incoming table tickets, adjust menu pricing, upload dish photography, and track table turnover from any tablet, phone, or laptop.
            </p>
          </div>

          {/* Dashboard Preview Interface Mockup */}
          <div className="rounded-2xl sm:rounded-3xl bg-white border border-[#E3E0DE] shadow-xl overflow-hidden p-4 sm:p-6 lg:p-8">
            
            {/* Top Bar of Dashboard */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-6 border-b border-[#E3E0DE]">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg sm:text-xl font-bold text-[#5C5346]">Finix Cafe &bull; Live KDS Display</h3>
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                </div>
                <p className="text-xs text-[#7E7465]">Kitchen Display System &bull; Real-time ticket updates enabled</p>
              </div>
              <div className="flex items-center gap-2 self-stretch sm:self-auto">
                <span className="text-xs font-mono font-bold text-[#2F4F2F] bg-[#D9EAD6] px-3 py-1 rounded-lg border border-[#C5DEC1]">
                  WebSocket: Connected
                </span>
                <Link
                  href="/login"
                  className="px-3.5 py-1.5 rounded-lg bg-[#8C6057] text-white text-xs font-bold hover:bg-[#785149] transition-colors"
                >
                  Manage Your Restaurant Smarter
                </Link>
              </div>
            </div>

            {/* Simulated Live Orders Board */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-6">
              
              {/* Order Card 1: Preparing */}
              <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-[#5C5346]">Table 01 &bull; #ORD-88</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 border border-amber-300">
                    PREPARING (6m)
                  </span>
                </div>
                <div className="space-y-1 text-xs text-[#5C5346]">
                  <div className="font-semibold">🍕 1× Truffle Burrata Pizza</div>
                  <div className="text-[11px] text-[#7E7465] pl-4">&bull; Extra Pugliese Burrata</div>
                  <div className="font-semibold">🥭 1× Alphonso Velvet Shake</div>
                </div>
                <div className="pt-2 border-t border-amber-200 flex items-center justify-between text-[11px]">
                  <span className="font-bold text-[#8C6057]">Total: ₹898</span>
                  <span className="text-emerald-700 font-bold">Guest: Ashu S.</span>
                </div>
              </div>

              {/* Order Card 2: New Order */}
              <div className="p-4 rounded-xl border border-blue-200 bg-blue-50/50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-[#5C5346]">Table 04 &bull; #ORD-89</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 border border-blue-300 animate-pulse">
                    NEW ORDER (1m)
                  </span>
                </div>
                <div className="space-y-1 text-xs text-[#5C5346]">
                  <div className="font-semibold">🍸 2× Smoked Hibiscus Fizz</div>
                  <div className="text-[11px] text-[#7E7465] pl-4">&bull; Light Ice &bull; Rosemary Smoke</div>
                </div>
                <div className="pt-2 border-t border-blue-200 flex items-center justify-between text-[11px]">
                  <span className="font-bold text-[#8C6057]">Total: ₹638</span>
                  <span className="text-emerald-700 font-bold">Guest: Priya M.</span>
                </div>
              </div>

              {/* Order Card 3: Ready */}
              <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-[#5C5346]">Table 02 &bull; #ORD-87</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-300">
                    READY FOR TABLE
                  </span>
                </div>
                <div className="space-y-1 text-xs text-[#5C5346]">
                  <div className="font-semibold">☕ 2× Flat White (Oat Milk)</div>
                  <div className="font-semibold">🥐 1× Almond Croissant</div>
                </div>
                <div className="pt-2 border-t border-emerald-200 flex items-center justify-between text-[11px]">
                  <span className="font-bold text-[#8C6057]">Total: ₹540</span>
                  <span className="text-emerald-700 font-bold">Guest: Rohan K.</span>
                </div>
              </div>

            </div>

            {/* Dashboard Capabilities Pill Grid */}
            <div className="mt-6 pt-6 border-t border-[#E3E0DE] grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="p-3 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE]">
                <div className="text-xs font-bold text-[#5C5346]">Menu Studio</div>
                <div className="text-[10px] text-[#7E7465] mt-0.5">Edit prices &amp; dish reels</div>
              </div>
              <div className="p-3 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE]">
                <div className="text-xs font-bold text-[#5C5346]">86 Availability</div>
                <div className="text-[10px] text-[#7E7465] mt-0.5">Toggle sold-out dishes</div>
              </div>
              <div className="p-3 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE]">
                <div className="text-xs font-bold text-[#5C5346]">Table QR Generator</div>
                <div className="text-[10px] text-[#7E7465] mt-0.5">Print QR tokens for tables</div>
              </div>
              <div className="p-3 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE]">
                <div className="text-xs font-bold text-[#5C5346]">Live Analytics</div>
                <div className="text-[10px] text-[#7E7465] mt-0.5">Track daily order volume</div>
              </div>
            </div>

          </div>

        </div>
      </section>


      {/* =========================================================================
          INTERACTIVE ROI CALCULATOR (5 TRANSPARENT INPUTS)
          ========================================================================= */}
      <section id="roi-calculator" className="py-16 sm:py-20 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 w-full max-w-full overflow-hidden">
        
        <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-12 space-y-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white border border-[#E3E0DE] text-[#5C5346] text-xs font-semibold shadow-xs">
            <DollarSign className="w-3.5 h-3.5 text-[#8C6057]" />
            <span>Interactive ROI Simulator</span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-[#5C5346] tracking-tight">
            Calculate Your Restaurant&apos;s Revenue Lift
          </h2>
          <p className="text-xs sm:text-sm text-[#7E7465] leading-relaxed">
            Estimate additional monthly and annual revenue based on your restaurant&apos;s operational metrics and estimated visual menu conversion improvements.
          </p>
        </div>

        <div className="rounded-2xl sm:rounded-3xl p-5 sm:p-8 bg-white border border-[#E3E0DE] shadow-xs">
          
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            
            {/* Left 5 Sliders Side */}
            <div className="lg:col-span-7 space-y-5">
              
              {/* Input 1: Tables */}
              <div>
                <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                  <span className="text-[#5C5346]">1. Number of Dining Tables</span>
                  <span className="text-[#8C6057] font-mono font-bold text-sm">{calcTables} tables</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="100"
                  step="1"
                  value={calcTables}
                  onChange={(e) => setCalcTables(Number(e.target.value))}
                  className="w-full accent-[#8C6057] h-1.5 bg-[#E3E0DE] rounded-lg cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-[#A8A196] font-medium mt-1">
                  <span>5 tables</span>
                  <span>50 tables</span>
                  <span>100 tables</span>
                </div>
              </div>

              {/* Input 2: Daily Orders per Table */}
              <div>
                <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                  <span className="text-[#5C5346]">2. Average Daily Orders per Table</span>
                  <span className="text-[#8C6057] font-mono font-bold text-sm">{calcDailyOrdersPerTable} turns/day</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="10"
                  step="0.5"
                  value={calcDailyOrdersPerTable}
                  onChange={(e) => setCalcDailyOrdersPerTable(Number(e.target.value))}
                  className="w-full accent-[#8C6057] h-1.5 bg-[#E3E0DE] rounded-lg cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-[#A8A196] font-medium mt-1">
                  <span>1 turn</span>
                  <span>5 turns</span>
                  <span>10 turns</span>
                </div>
              </div>

              {/* Input 3: Average Order Value */}
              <div>
                <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                  <span className="text-[#5C5346]">3. Average Order Value (AOV)</span>
                  <span className="text-[#8C6057] font-mono font-bold text-sm">₹{calcAov.toLocaleString()}</span>
                </div>
                <input
                  type="range"
                  min="200"
                  max="3000"
                  step="50"
                  value={calcAov}
                  onChange={(e) => setCalcAov(Number(e.target.value))}
                  className="w-full accent-[#8C6057] h-1.5 bg-[#E3E0DE] rounded-lg cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-[#A8A196] font-medium mt-1">
                  <span>₹200</span>
                  <span>₹1,500</span>
                  <span>₹3,000</span>
                </div>
              </div>

              {/* Input 4: Operating Days per Month */}
              <div>
                <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                  <span className="text-[#5C5346]">4. Operating Days per Month</span>
                  <span className="text-[#8C6057] font-mono font-bold text-sm">{calcOperatingDays} days/mo</span>
                </div>
                <input
                  type="range"
                  min="20"
                  max="31"
                  step="1"
                  value={calcOperatingDays}
                  onChange={(e) => setCalcOperatingDays(Number(e.target.value))}
                  className="w-full accent-[#8C6057] h-1.5 bg-[#E3E0DE] rounded-lg cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-[#A8A196] font-medium mt-1">
                  <span>20 days</span>
                  <span>26 days</span>
                  <span>31 days</span>
                </div>
              </div>

              {/* Input 5: Estimated Lift Percentage */}
              <div>
                <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                  <span className="text-[#5C5346]">5. Estimated Lift from Visual Menus &amp; Reels</span>
                  <span className="text-[#2F4F2F] font-mono font-bold text-sm">+{calcLiftPercent}% lift</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="35"
                  step="1"
                  value={calcLiftPercent}
                  onChange={(e) => setCalcLiftPercent(Number(e.target.value))}
                  className="w-full accent-[#2F4F2F] h-1.5 bg-[#E3E0DE] rounded-lg cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-[#A8A196] font-medium mt-1">
                  <span>+5% conservative</span>
                  <span>+20% typical</span>
                  <span>+35% aggressive</span>
                </div>
              </div>

              {/* Transparent Methodology Box */}
              <div className="p-3.5 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE] text-[11px] text-[#7E7465] space-y-1">
                <div className="font-bold text-[#5C5346]">Calculation Methodology:</div>
                <div>&bull; Monthly Revenue = Tables × Daily Turns × Average Order × Operating Days</div>
                <div>&bull; Additional Revenue = Monthly Revenue × Lift %</div>
                <div className="text-[10px] text-[#A8A196] pt-1 italic">
                  *Results are projections based on your entered parameters and do not guarantee specific financial outcomes.
                </div>
              </div>

            </div>

            {/* Right Results Breakdown Card */}
            <div className="lg:col-span-5 space-y-4">
              
              {/* Highlight Card */}
              <div className="rounded-2xl p-6 bg-[#F0F2EF] border border-[#E3E0DE] text-center shadow-xs">
                <div className="text-[11px] text-[#7E7465] uppercase tracking-wider font-bold">
                  Estimated Additional Monthly Revenue
                </div>
                <div className="text-3xl sm:text-4xl font-extrabold text-[#8C6057] tracking-tight my-2">
                  +₹{additionalMonthlyRevenue.toLocaleString()}
                </div>
                <div className="text-xs text-[#2F4F2F] font-bold">
                  (+{calcLiftPercent}% lift on existing ticket sales)
                </div>
              </div>

              {/* Projections Matrix */}
              <div className="space-y-2.5">
                <div className="p-3.5 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE] flex items-center justify-between text-xs">
                  <span className="text-[#7E7465]">Current Estimated Monthly:</span>
                  <span className="font-bold text-[#5C5346]">₹{currentMonthlyRevenue.toLocaleString()}</span>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE] flex items-center justify-between text-xs">
                  <span className="text-[#7E7465]">Projected Total Monthly:</span>
                  <span className="font-bold text-[#2F4F2F]">₹{projectedMonthlyRevenue.toLocaleString()}</span>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE] flex items-center justify-between text-xs">
                  <span className="text-[#7E7465]">Annualized Additional Lift:</span>
                  <span className="font-extrabold text-[#8C6057]">₹{annualizedAdditionalRevenue.toLocaleString()}/yr</span>
                </div>
              </div>

              <Link
                href="/login?mode=register"
                className="w-full py-3 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition-colors"
              >
                <Store className="w-4 h-4" />
                <span>Start Free Restaurant Trial</span>
              </Link>

            </div>

          </div>

        </div>

      </section>


      {/* =========================================================================
          PRICING SECTION
          ========================================================================= */}
      <section id="pricing" className="py-16 sm:py-20 border-t border-[#E3E0DE] bg-white relative w-full max-w-full overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center max-w-3xl mx-auto mb-12 sm:mb-16 space-y-3">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#F0F2EF] border border-[#E3E0DE] text-[#5C5346] text-xs font-semibold">
              <span>Transparent Restaurant Pricing</span>
            </div>
            <h2 className="text-2xl sm:text-4xl md:text-5xl font-extrabold text-[#5C5346] tracking-tight">
              Simple Plans for Every Restaurant
            </h2>
            <p className="text-xs sm:text-base text-[#7E7465] leading-relaxed font-normal">
              No hidden hardware costs. No 30% aggregator commission. Choose the plan that fits your restaurant stage.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            
            {/* Tier 1: Starter Cafe */}
            <div className="rounded-2xl p-6 sm:p-7 bg-[#F0F2EF] border border-[#E3E0DE] shadow-xs flex flex-col justify-between">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#7E7465] mb-1">Single Location</div>
                <h3 className="text-xl font-bold text-[#5C5346]">Starter Cafe</h3>
                <p className="text-xs text-[#7E7465] mt-1 mb-4">Ideal for boutique cafes &amp; coffee shops launching visual QR menus.</p>
                
                <div className="py-3 border-y border-[#E3E0DE] mb-5">
                  <span className="text-2xl font-black text-[#5C5346]">Free Trial</span>
                  <span className="text-xs text-[#7E7465] ml-1.5">/ 14 days</span>
                </div>

                <ul className="space-y-2.5 text-xs text-[#5C5346]">
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#2F4F2F] shrink-0" />
                    <span>Up to 15 table QR codes</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#2F4F2F] shrink-0" />
                    <span>High-resolution dish photography</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#2F4F2F] shrink-0" />
                    <span>Direct table-to-kitchen ordering</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#2F4F2F] shrink-0" />
                    <span>0% order commission</span>
                  </li>
                </ul>
              </div>

              <Link
                href="/login?mode=register"
                className="mt-6 w-full py-2.5 rounded-xl bg-white hover:bg-[#EAECE8] border border-[#E3E0DE] text-[#5C5346] font-bold text-xs text-center transition-colors shadow-xs"
              >
                Get Started
              </Link>
            </div>

            {/* Tier 2: Growth Restaurant (Highlighted) */}
            <div className="rounded-2xl p-6 sm:p-7 bg-white border-2 border-[#8C6057] shadow-lg flex flex-col justify-between relative">
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-[#8C6057] text-white text-[10px] font-bold uppercase tracking-wider shadow-xs">
                Most Popular
              </div>

              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#8C6057] mb-1">High Volume</div>
                <h3 className="text-xl font-bold text-[#5C5346]">Growth Restaurant</h3>
                <p className="text-xs text-[#7E7465] mt-1 mb-4">Complete visual dining system with chef video reels and live KDS.</p>
                
                <div className="py-3 border-y border-[#E3E0DE] mb-5">
                  <span className="text-2xl font-black text-[#8C6057]">Pro Growth</span>
                  <span className="text-xs text-[#7E7465] ml-1.5">/ custom terms</span>
                </div>

                <ul className="space-y-2.5 text-xs text-[#5C5346]">
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#8C6057] shrink-0" />
                    <span>Unlimited table QR badges</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#8C6057] shrink-0" />
                    <span>Embedded Chef Preparation Video Reels</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#8C6057] shrink-0" />
                    <span>Live Kitchen Display System (KDS) + Bell Chime</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#8C6057] shrink-0" />
                    <span>Verified customer dish ratings (★ 5.0)</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#8C6057] shrink-0" />
                    <span>Priority onboarding assistance</span>
                  </li>
                </ul>
              </div>

              <Link
                href="/login?mode=register"
                className="mt-6 w-full py-2.5 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white font-bold text-xs text-center transition-colors shadow-xs cute-shadow-glow"
              >
                Start Restaurant Onboarding
              </Link>
            </div>

            {/* Tier 3: Multi-Location Enterprise */}
            <div className="rounded-2xl p-6 sm:p-7 bg-[#F0F2EF] border border-[#E3E0DE] shadow-xs flex flex-col justify-between">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#7E7465] mb-1">Franchises &amp; Chains</div>
                <h3 className="text-xl font-bold text-[#5C5346]">Enterprise</h3>
                <p className="text-xs text-[#7E7465] mt-1 mb-4">Multi-outlet restaurant brands requiring customized integration.</p>
                
                <div className="py-3 border-y border-[#E3E0DE] mb-5">
                  <span className="text-2xl font-black text-[#5C5346]">Tailored</span>
                  <span className="text-xs text-[#7E7465] ml-1.5">/ multi-branch</span>
                </div>

                <ul className="space-y-2.5 text-xs text-[#5C5346]">
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#2F4F2F] shrink-0" />
                    <span>Centralized multi-cafe dashboard</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#2F4F2F] shrink-0" />
                    <span>Custom domain &amp; white-label branding</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#2F4F2F] shrink-0" />
                    <span>POS / ERP data integration</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#2F4F2F] shrink-0" />
                    <span>Dedicated account manager</span>
                  </li>
                </ul>
              </div>

              <a
                href="mailto:support@foodipy.online?subject=Foodipy%20Enterprise%20Inquiry"
                className="mt-6 w-full py-2.5 rounded-xl bg-white hover:bg-[#EAECE8] border border-[#E3E0DE] text-[#5C5346] font-bold text-xs text-center transition-colors shadow-xs"
              >
                Contact Sales
              </a>
            </div>

          </div>

        </div>
      </section>


      {/* =========================================================================
          FAQ SECTION - 10 RESTAURANT OWNER OBJECTIONS ANSWERED
          ========================================================================= */}
      <section id="faq" className="py-16 sm:py-20 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 w-full max-w-full overflow-hidden">
        
        <div className="text-center mb-10 sm:mb-12 space-y-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white border border-[#E3E0DE] text-[#5C5346] text-xs font-semibold shadow-xs">
            <HelpCircle className="w-3.5 h-3.5 text-[#8C6057]" />
            <span>Got Questions?</span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-[#5C5346] tracking-tight">
            Frequently Asked Questions
          </h2>
          <p className="text-xs sm:text-sm text-[#7E7465]">
            Everything you need to know about setting up and running Foodipy at your dining establishment.
          </p>
        </div>

        <div className="space-y-2.5">
          {[
            {
              q: "1. What is Foodipy?",
              a: "Foodipy is a Visual Dining Experience Platform built specifically for cafes, restaurants, and food establishments. It combines high-resolution food photography, embedded chef preparation video reels (Instagram & YouTube Shorts), zero-app QR table ordering, live customer reviews, and a real-time Kitchen Display System (KDS).",
            },
            {
              q: "2. How does QR-based ordering work?",
              a: "Each table receives a durable QR code badge with an encrypted table session token. When diners scan the badge with their smartphone camera, the interactive menu loads instantly in their browser with their table number pre-selected. Diners can customize spice levels, choose add-ons, and dispatch orders directly to the kitchen display.",
            },
            {
              q: "3. Do customers need to download an application?",
              a: "No! Diners do not need to download any mobile app, register an account, or enter passwords. Foodipy is an instant progressive web application running directly inside mobile browsers (Safari, Chrome, etc.).",
            },
            {
              q: "4. Can restaurants upload food preparation videos?",
              a: "Yes! In your Cafe Owner Menu Studio, you can link high-resolution food photos and paste public Instagram Reel or YouTube Shorts links for each dish. Diners can tap to watch dishes being prepared and plated right from their menu cards.",
            },
            {
              q: "5. Can restaurant owners manage their menus?",
              a: "Absolutely. Restaurant owners have complete control via their secure admin studio. You can edit dish names, update prices, change descriptions, organize categories, and instantly toggle sold-out (86) items in one tap.",
            },
            {
              q: "6. How do customers rate individual food items?",
              a: "After placing and enjoying a meal, customers can tap the rating prompt on their digital receipt to give 1 to 5 stars, select flavor tags (e.g., 'Crispy Crust', 'Authentic Flavor'), and leave feedback. Only diners who placed an order can submit verified reviews.",
            },
            {
              q: "7. Can restaurant owners receive orders instantly?",
              a: "Yes. Orders are dispatched to the Kitchen Display System (KDS) in sub-15ms via persistent WebSockets. Whenever a table sends an order, an audible bell alert chimes and the ticket appears live on your kitchen screen.",
            },
            {
              q: "8. Can restaurants manage multiple tables?",
              a: "Yes. Foodipy lets you manage 1 to 100+ tables. From your admin panel, you can generate, print, and cycle cryptographic table tokens to ensure ordering is strictly limited to customers seated inside your restaurant.",
            },
            {
              q: "9. How can a restaurant register?",
              a: "Registration takes less than 60 seconds. Click 'Get Started – For Restaurants' on this page, choose a unique restaurant slug (e.g., 'finix-cafe'), enter your 4+ digit secret PIN, and select your currency. Your restaurant and Table 1 are instantly provisioned.",
            },
            {
              q: "10. How can I contact Foodipy support?",
              a: "You can reach our dedicated support team 24/7 by emailing support@foodipy.online. We provide step-by-step onboarding, menu digitisation assistance, and operational support.",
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


      {/* =========================================================================
          FINAL CALL TO ACTION
          ========================================================================= */}
      <section className="py-16 sm:py-20 border-t border-[#5C5346] bg-[#5C5346] text-white text-center px-4 sm:px-6 lg:px-8 w-full max-w-full overflow-hidden">
        <div className="max-w-2xl mx-auto space-y-5">
          <div className="w-12 h-12 rounded-2xl bg-[#4B4337] border border-[#7E7465]/40 flex items-center justify-center text-[#D9EAD6] mx-auto shadow-md">
            <ChefHat className="w-6 h-6 stroke-[2.2]" />
          </div>

          <h2 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight leading-tight">
            Ready to Give Your Customers a <br />
            <span className="text-[#D9EAD6] font-serif italic">Better Dining Experience?</span>
          </h2>

          <p className="text-xs sm:text-sm text-[#E3E0DE] max-w-lg mx-auto font-normal leading-relaxed">
            Bring your restaurant menu, ordering, and customer experience together with Foodipy. Onboard your cafe in 60 seconds and go live today.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-3">
            <Link
              href="/login?mode=register"
              className="px-6 py-3.5 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white font-bold text-xs sm:text-sm shadow-md transition-all flex items-center gap-2 cute-shadow-glow"
            >
              <Store className="w-4 h-4" />
              <span>Start Your Restaurant</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <a
              href="mailto:support@foodipy.online?subject=Foodipy%20Inquiry"
              className="px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 font-bold text-xs sm:text-sm transition-colors flex items-center gap-2"
            >
              <Mail className="w-4 h-4" />
              <span>Contact Us</span>
            </a>
          </div>
        </div>
      </section>


      {/* =========================================================================
          SAAS FOOTER
          ========================================================================= */}
      <footer className="border-t border-[#433C32] py-12 text-xs text-[#D4D0CD] bg-[#433C32] w-full max-w-full overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-10 pb-10 border-b border-[#5C5346]/40">
            
            {/* Column 1: Brand Info */}
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#5C5346] border border-[#7E7465]/40 flex items-center justify-center text-[#D9EAD6]">
                  <ChefHat className="w-5 h-5 stroke-[2.2]" />
                </div>
                <div>
                  <span className="text-xl font-black text-white tracking-tight flex items-center leading-none">
                    Food<span className="text-[#D9EAD6]">ipy</span>
                    <span className="w-1.5 h-1.5 rounded-full bg-[#D9EAD6] ml-0.5 inline-block"></span>
                  </span>
                  <span className="text-[9px] text-[#A8A196] tracking-[0.14em] uppercase block font-bold mt-0.5">
                    Visual Dining Platform
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-[#A8A196] leading-relaxed">
                Transforming restaurant dining with appetizing photography, chef preparation reels, and frictionless table ordering.
              </p>
            </div>

            {/* Column 2: Product */}
            <div>
              <h4 className="font-bold text-white uppercase tracking-wider text-[11px] mb-3">Product</h4>
              <ul className="space-y-2 text-[#A8A196]">
                <li><a href="#visual-experience" className="hover:text-white transition-colors">Visual Food Menus</a></li>
                <li><a href="#chef-videos" className="hover:text-white transition-colors">Chef Preparation Reels</a></li>
                <li><a href="#how-it-works" className="hover:text-white transition-colors">QR Table Ordering</a></li>
                <li><a href="#dashboard-preview" className="hover:text-white transition-colors">Kitchen Display System</a></li>
                <li><a href="#live-reviews" className="hover:text-white transition-colors">Verified Dish Reviews</a></li>
              </ul>
            </div>

            {/* Column 3: Restaurants */}
            <div>
              <h4 className="font-bold text-white uppercase tracking-wider text-[11px] mb-3">Restaurants</h4>
              <ul className="space-y-2 text-[#A8A196]">
                <li><Link href="/login?mode=register" className="hover:text-white transition-colors">Register Cafe Free</Link></li>
                <li><Link href="/login" className="hover:text-white transition-colors">Cafe Owner Login</Link></li>
                <li><a href="#roi-calculator" className="hover:text-white transition-colors">Revenue Calculator</a></li>
                <li><a href="#pricing" className="hover:text-white transition-colors">Pricing Plans</a></li>
                <li><a href="#faq" className="hover:text-white transition-colors">FAQ</a></li>
              </ul>
            </div>

            {/* Column 4: Contact & Legal */}
            <div>
              <h4 className="font-bold text-white uppercase tracking-wider text-[11px] mb-3">Contact &amp; Support</h4>
              <ul className="space-y-2 text-[#A8A196]">
                <li className="flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5" />
                  <a href="mailto:support@foodipy.online" className="hover:text-white transition-colors">support@foodipy.online</a>
                </li>
                <li><span className="text-[#A8A196]">Website: https://www.foodipy.online/</span></li>
                <li className="pt-2 text-[10px] text-[#7E7465]">
                  Engineered with ❤️ for cafes &amp; restaurants worldwide.
                </li>
              </ul>
            </div>

          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-[#A8A196]">
            <p>&copy; {new Date().getFullYear()} Foodipy. All rights reserved.</p>
            <div className="flex items-center gap-6">
              <Link href="/login" className="hover:text-white transition-colors">Cafe Portal</Link>
              <a href="#faq" className="hover:text-white transition-colors">Help Center</a>
              <a href="mailto:support@foodipy.online" className="hover:text-white transition-colors">Contact</a>
            </div>
          </div>

        </div>
      </footer>


      {/* System Walkthrough Demo Modal */}
      {isSystemDemoOpen && (
        <SystemDemoModal
          isOpen={isSystemDemoOpen}
          onClose={() => setIsSystemDemoOpen(false)}
        />
      )}

    </div>
  );
}
