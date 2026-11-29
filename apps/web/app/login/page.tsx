"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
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
} from "lucide-react";
import { api } from "@/lib/api";

export default function CafeLoginPage() {
  const router = useRouter();

  // Login form state
  const [loginSlug, setLoginSlug] = useState("");
  const [loginPin, setLoginPin] = useState("");
  const [showLoginPin, setShowLoginPin] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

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
    router.push("/admin/dashboard");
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
            className="text-xs text-[#7E7465] hover:text-[#5C5346] font-medium transition-colors"
          >
            ← Back to Home
          </Link>
        </div>
      </header>

      {/* Main Content Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-white border border-[#E3E0DE] rounded-3xl p-6 sm:p-8 cute-shadow-sm">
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
            Enter your Cafe Identifier and Secret PIN provided by platform administration.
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
                  placeholder="Enter cafe identifier"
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
                  placeholder="Enter Password"
                  value={loginPin}
                  onChange={(e) => setLoginPin(e.target.value)}
                  className="w-full pl-10 pr-10 py-2.5 rounded-2xl bg-[#F0F2EF] border border-[#E3E0DE] text-xs text-[#5C5346] placeholder-[#A89F91] focus:outline-none focus:border-[#8C6057] tracking-wider font-mono transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPin(!showLoginPin)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#7E7465] hover:text-[#5C5346]"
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

          {/* Invitation Notice */}
          <div className="mt-6 pt-5 border-t border-[#E3E0DE] text-center">
            <p className="text-[11px] text-[#7E7465]">
              Need access for your cafe? Contact platform administration to onboard your venue.
            </p>
          </div>

          {/* Security footnote */}
          <div className="mt-4 flex items-center justify-center gap-2 text-[11px] text-[#7E7465]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#3D5A38]" />
            <span>Strict multi-tenant cryptographic isolation</span>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 w-full border-t border-[#E3E0DE] py-6 text-center text-xs text-[#7E7465]">
        Foodipy QR Dining Platform &bull; Made for Modern Cafes &amp; Restaurants
      </footer>
    </div>
  );
}
