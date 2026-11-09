"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ChefHat,
  Lock,
  Store,
  ArrowRight,
  ShieldCheck,
  Eye,
  EyeOff,
  AlertCircle,
  KeyRound,
  Sparkles,
  CheckCircle2,
  Coins,
  QrCode,
} from "lucide-react";
import { api } from "@/lib/api";

function CafeAuthContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Mode: "login" or "register"
  const [authMode, setAuthMode] = useState<"login" | "register">("login");

  useEffect(() => {
    const mode = searchParams.get("mode");
    if (mode === "register") {
      setAuthMode("register");
    }
  }, [searchParams]);

  // Login form state
  const [loginSlug, setLoginSlug] = useState("");
  const [loginPin, setLoginPin] = useState("");
  const [showLoginPin, setShowLoginPin] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Register form state
  const [regName, setRegName] = useState("");
  const [regSlug, setRegSlug] = useState("");
  const [regPin, setRegPin] = useState("");
  const [regCurrency, setRegCurrency] = useState("INR");
  const [showRegPin, setShowRegPin] = useState(false);
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);

  // Auto-generate slug from name unless manually edited
  const handleNameChange = (val: string) => {
    setRegName(val);
    if (!slugManuallyEdited) {
      const generated = val
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 30);
      setRegSlug(generated);
    }
  };

  const saveSessionAndRedirect = (res: any) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("auth_user_id", res.user_id);
      if (res.token) {
        localStorage.setItem("auth_token", res.token);
      }
      localStorage.setItem("active_restaurant_id", res.restaurant.id);
      localStorage.setItem("active_restaurant_name", res.restaurant.name);
      localStorage.setItem("active_restaurant_slug", res.restaurant.slug);
      localStorage.setItem("active_restaurant_pin", res.access_pin);
    }
    router.push("/admin/menu");
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginSlug.trim() || !loginPin.trim()) return;

    setLoginLoading(true);
    setLoginError(null);
    try {
      const res = await api.loginCafe({
        slug: loginSlug.trim().toLowerCase(),
        access_pin: loginPin.trim(),
      });
      saveSessionAndRedirect(res);
    } catch (err: any) {
      setLoginError(
        err.message || "Failed to log in. Please check your cafe identifier and PIN."
      );
    } finally {
      setLoginLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = regName.trim();
    const cleanSlug = regSlug.trim().toLowerCase();
    const cleanPin = regPin.trim();

    if (!cleanName || !cleanSlug || !cleanPin) {
      setRegError("All fields are required.");
      return;
    }

    if (cleanSlug.length < 3) {
      setRegError("Cafe identifier must be at least 3 characters.");
      return;
    }

    if (cleanPin.length < 4) {
      setRegError("Secret PIN must be at least 4 digits/characters.");
      return;
    }

    setRegLoading(true);
    setRegError(null);
    try {
      const res = await api.registerCafe({
        name: cleanName,
        slug: cleanSlug,
        access_pin: cleanPin,
        currency: regCurrency,
      });
      saveSessionAndRedirect(res);
    } catch (err: any) {
      setRegError(err.message || "Failed to register cafe. Identifier may already be taken.");
    } finally {
      setRegLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md bg-white border border-[#E3E0DE] rounded-3xl p-6 sm:p-8 cute-shadow-sm">
      {/* Mode Switcher Tabs */}
      <div className="grid grid-cols-2 p-1 rounded-2xl bg-[#F0F2EF] border border-[#E3E0DE] mb-6">
        <button
          type="button"
          onClick={() => {
            setAuthMode("login");
            setLoginError(null);
          }}
          className={`py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
            authMode === "login"
              ? "bg-white text-[#5C5346] shadow-xs"
              : "text-[#7E7465] hover:text-[#5C5346]"
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>Cafe Login</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setAuthMode("register");
            setRegError(null);
          }}
          className={`py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
            authMode === "register"
              ? "bg-[#8C6057] text-white shadow-xs"
              : "text-[#7E7465] hover:text-[#5C5346]"
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Register Cafe</span>
        </button>
      </div>

      {authMode === "login" ? (
        <div>
          <div className="flex items-center justify-center gap-1.5 mb-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D9EAD6] border border-[#c5e0c5] text-[#3D5A38] text-xs font-bold">
              <KeyRound className="w-3.5 h-3.5 text-[#3D5A38]" />
              <span>Authorized Cafe Access</span>
            </div>
          </div>

          <h1 className="text-xl font-bold text-center text-[#5C5346] tracking-tight mb-1">
            Cafe Partner Login
          </h1>
          <p className="text-xs text-[#7E7465] text-center mb-6">
            Enter your Cafe Identifier and Secret PIN to access your orders and menu studio.
          </p>

          <form onSubmit={handleLogin} className="space-y-4">
            {loginError && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{loginError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#5C5346] mb-1.5">
                Cafe Identifier (Slug) *
              </label>
              <div className="relative">
                <Store className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8C6057]" />
                <input
                  type="text"
                  required
                  placeholder="e.g. finix"
                  value={loginSlug}
                  onChange={(e) => setLoginSlug(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-2xl bg-[#F0F2EF] border border-[#E3E0DE] text-xs text-[#5C5346] placeholder-[#A89F91] focus:outline-none focus:border-[#8C6057] font-mono transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#5C5346] mb-1.5">
                Secret Cafe PIN *
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8C6057]" />
                <input
                  type={showLoginPin ? "text" : "password"}
                  required
                  placeholder="Enter 4-digit PIN"
                  value={loginPin}
                  onChange={(e) => setLoginPin(e.target.value)}
                  className="w-full pl-10 pr-10 py-2.5 rounded-2xl bg-[#F0F2EF] border border-[#E3E0DE] text-xs text-[#5C5346] placeholder-[#A89F91] focus:outline-none focus:border-[#8C6057] tracking-wider font-mono transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPin(!showLoginPin)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#7E7465] hover:text-[#5C5346] cursor-pointer"
                >
                  {showLoginPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full py-3.5 rounded-2xl bg-[#8C6057] hover:bg-[#785149] text-white font-bold text-xs transition-all flex items-center justify-center gap-2 disabled:opacity-50 mt-6 cursor-pointer cute-shadow-glow"
            >
              {loginLoading ? (
                <span>Authenticating...</span>
              ) : (
                <>
                  <span>Enter Cafe Dashboard</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Quick Demo Credentials Helper */}
          <div className="mt-5 p-3 rounded-2xl bg-[#F0F2EF] border border-[#E3E0DE] text-[11px] text-[#7E7465] flex items-center justify-between">
            <div>
              <span className="font-bold text-[#5C5346]">Onboarded Cafe:</span>{" "}
              <code className="text-[#8C6057] font-bold">finix</code> /{" "}
              <code className="text-[#8C6057] font-bold">f1234</code>
            </div>
            <button
              type="button"
              onClick={() => {
                setLoginSlug("finix");
                setLoginPin("f1234");
              }}
              className="text-[#8C6057] hover:underline font-bold text-[10px] cursor-pointer"
            >
              Autofill
            </button>
          </div>
        </div>
      ) : (
        <div>
          <div className="flex items-center justify-center gap-1.5 mb-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D9EAD6] border border-[#c5e0c5] text-[#2F4F2F] text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5 text-[#2F4F2F]" />
              <span>Instant Self-Onboarding</span>
            </div>
          </div>

          <h1 className="text-xl font-bold text-center text-[#5C5346] tracking-tight mb-1">
            Register Your Restaurant
          </h1>
          <p className="text-xs text-[#7E7465] text-center mb-6">
            Go live with visual menus, table QR codes &amp; direct-to-kitchen ordering in minutes.
          </p>

          <form onSubmit={handleRegister} className="space-y-3.5">
            {regError && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{regError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#5C5346] mb-1">
                Restaurant / Cafe Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Artisan Trattoria"
                value={regName}
                onChange={(e) => handleNameChange(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F0F2EF] border border-[#E3E0DE] text-xs text-[#5C5346] placeholder-[#A89F91] focus:outline-none focus:border-[#8C6057] transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#5C5346] mb-1 flex items-center justify-between">
                <span>Unique Cafe Identifier (Slug) *</span>
                <span className="text-[10px] text-[#7E7465] font-normal">URL identifier</span>
              </label>
              <div className="relative">
                <Store className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8C6057]" />
                <input
                  type="text"
                  required
                  placeholder="artisan-trattoria"
                  value={regSlug}
                  onChange={(e) => {
                    setSlugManuallyEdited(true);
                    setRegSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
                  }}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-2xl bg-[#F0F2EF] border border-[#E3E0DE] text-xs text-[#5C5346] placeholder-[#A89F91] focus:outline-none focus:border-[#8C6057] font-mono transition-colors"
                />
              </div>
              <p className="text-[10px] text-[#7E7465] mt-1">
                Your menu URL: <span className="text-[#8C6057] font-mono font-semibold">/menu/{regSlug || "your-slug"}</span>
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#5C5346] mb-1">
                  Secret PIN *
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#8C6057]" />
                  <input
                    type={showRegPin ? "text" : "password"}
                    required
                    maxLength={8}
                    placeholder="e.g. 1234"
                    value={regPin}
                    onChange={(e) => setRegPin(e.target.value)}
                    className="w-full pl-8 pr-8 py-2.5 rounded-2xl bg-[#F0F2EF] border border-[#E3E0DE] text-xs text-[#5C5346] placeholder-[#A89F91] focus:outline-none focus:border-[#8C6057] font-mono tracking-wider transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegPin(!showRegPin)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7E7465] hover:text-[#5C5346] cursor-pointer"
                  >
                    {showRegPin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#5C5346] mb-1">
                  Currency
                </label>
                <div className="relative">
                  <Coins className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#8C6057]" />
                  <select
                    value={regCurrency}
                    onChange={(e) => setRegCurrency(e.target.value)}
                    className="w-full pl-8 pr-3 py-2.5 rounded-2xl bg-[#F0F2EF] border border-[#E3E0DE] text-xs text-[#5C5346] focus:outline-none focus:border-[#8C6057] transition-colors appearance-none cursor-pointer"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                    <option value="AED">AED (د.إ)</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-[#D9EAD6]/40 border border-[#C5DEC1] text-[11px] text-[#2F4F2F] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#2F4F2F] shrink-0" />
              <span>Includes Table 1 QR setup &amp; full Kitchen Display instantly.</span>
            </div>

            <button
              type="submit"
              disabled={regLoading}
              className="w-full py-3.5 rounded-2xl bg-[#8C6057] hover:bg-[#785149] text-white font-bold text-xs transition-all flex items-center justify-center gap-2 disabled:opacity-50 mt-4 cursor-pointer cute-shadow-glow"
            >
              {regLoading ? (
                <span>Registering Restaurant...</span>
              ) : (
                <>
                  <span>Create Venue &amp; Launch Portal</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </div>
      )}

      {/* Security footnote */}
      <div className="mt-6 pt-5 border-t border-[#E3E0DE] flex items-center justify-center gap-2 text-[11px] text-[#7E7465]">
        <ShieldCheck className="w-3.5 h-3.5 text-[#3D5A38]" />
        <span>Cryptographically isolated tenant storage &amp; signed tokens</span>
      </div>
    </div>
  );
}

export default function CafeLoginPage() {
  return (
    <div className="min-h-screen relative flex flex-col justify-between bg-[#F0F2EF] text-[#5C5346] overflow-x-hidden">
      {/* Top Navbar */}
      <header className="relative z-10 w-full border-b border-[#E3E0DE] bg-[#F0F2EF]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#8C6057] to-[#70483F] border border-[#8C6057]/40 flex items-center justify-center text-white shadow-md shadow-[#8C6057]/20 group-hover:scale-105 transition-all">
              <ChefHat className="w-5 h-5 stroke-[2.3] text-white" />
            </div>
            <div>
              <span className="text-xl font-black text-[#5C5346] tracking-tight block leading-none flex items-center">
                Food<span className="text-[#8C6057]">ipy</span>
                <span className="w-1.5 h-1.5 rounded-full bg-[#8C6057] ml-0.5 inline-block"></span>
              </span>
              <span className="text-[10px] text-[#7E7465] font-bold tracking-[0.12em] uppercase mt-1 block">
                Partner Portal
              </span>
            </div>
          </Link>

          <Link
            href="/"
            className="text-xs text-[#7E7465] hover:text-[#5C5346] font-semibold transition-colors"
          >
            &larr; Back to Home
          </Link>
        </div>
      </header>

      {/* Main Content Card with Suspense for useSearchParams */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-12">
        <Suspense
          fallback={
            <div className="w-full max-w-md bg-white border border-[#E3E0DE] rounded-3xl p-8 text-center text-[#7E7465] text-xs">
              Loading partner portal...
            </div>
          }
        >
          <CafeAuthContent />
        </Suspense>
      </main>

      {/* Footer */}
      <footer className="relative z-10 w-full border-t border-[#E3E0DE] py-6 text-center text-xs text-[#7E7465]">
        Foodipy Visual Dining Platform &bull; Made for Modern Cafes &amp; Restaurants
      </footer>
    </div>
  );
}
