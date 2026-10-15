"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { ChefHat, Utensils, AlertCircle, Sparkles, Clock, ShieldCheck, MapPin } from "lucide-react";
import { api, TablePublicContext } from "@/lib/api";

function CustomerMenuContent() {
  const params = useParams();
  const qrToken = params.qr_token as string;

  const [context, setContext] = useState<TablePublicContext | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function resolveQr() {
      if (!qrToken) return;
      try {
        setLoading(true);
        setError(null);
        const data = await api.getTablePublicContext(qrToken);
        setContext(data);
      } catch (err: any) {
        setError(err?.message || "Invalid or inactive QR code");
      } finally {
        setLoading(false);
      }
    }
    resolveQr();
  }, [qrToken]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#070a10] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 mb-4 animate-pulse">
          <ChefHat className="w-6 h-6 animate-bounce" />
        </div>
        <h2 className="text-lg font-bold text-white tracking-tight">Resolving Table QR...</h2>
        <p className="text-xs text-slate-500 mt-1">Connecting to restaurant menu session</p>
      </div>
    );
  }

  if (error || !context) {
    return (
      <div className="min-h-screen bg-[#070a10] flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto">
        <div className="w-14 h-14 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400 mb-4">
          <AlertCircle className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-bold text-white tracking-tight">Unable to Open Menu</h2>
        <p className="text-sm text-slate-400 mt-2 leading-relaxed">
          {error || "The table QR code you scanned is either invalid, inactive, or has expired."}
        </p>
        <div className="mt-6 p-4 rounded-xl bg-slate-900/60 border border-white/5 text-xs text-slate-400 text-left">
          <span className="font-semibold text-amber-400 block mb-1">Need help?</span>
          Please request restaurant staff to confirm this table&apos;s QR code or provide a physical menu.
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#070a10] text-slate-100 flex flex-col">
      {/* Ambient glow */}
      <div className="fixed top-0 left-1/2 -translate-x-1/2 w-full max-w-md h-[250px] bg-gradient-to-b from-amber-500/15 via-amber-600/5 to-transparent blur-3xl pointer-events-none" />

      {/* Branded Restaurant Header */}
      <header className="relative z-10 w-full max-w-md mx-auto border-b border-white/5 px-5 pt-8 pb-6 backdrop-blur-md bg-[#0b0f17]/70">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center shadow-lg shadow-amber-500/20">
              <ChefHat className="w-6 h-6 text-slate-950" />
            </div>
            <div>
              <span className="font-bold text-base text-white tracking-tight block">
                {context.restaurant_name}
              </span>
              <span className="text-[11px] text-amber-400 font-medium tracking-wide flex items-center gap-1">
                <MapPin className="w-3 h-3" /> QR Dining Experience
              </span>
            </div>
          </div>

          {/* Active Table Badge */}
          <div className="px-3.5 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 font-bold text-xs flex items-center gap-1.5 shadow-sm">
            <Utensils className="w-3.5 h-3.5" />
            <span>{context.table_number}</span>
          </div>
        </div>

        {/* Verified Session Context */}
        <div className="mt-4 p-3 rounded-xl bg-slate-900/60 border border-white/5 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-medium">Active Table Session</span>
          </div>
          <span className="text-slate-500 text-[11px]">Currency: {context.currency}</span>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative z-10 flex-1 w-full max-w-md mx-auto px-5 py-6 flex flex-col justify-between">
        {/* Welcome Section */}
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-semibold mb-4">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Table Verified &bull; {context.table_number}</span>
          </div>

          <h2 className="text-2xl font-black text-white tracking-tight">
            Welcome to <br />
            <span className="bg-gradient-to-r from-amber-400 via-amber-200 to-yellow-500 bg-clip-text text-transparent">
              {context.restaurant_name}
            </span>
          </h2>

          <p className="mt-3 text-sm text-slate-400 leading-relaxed">
            Scan complete! You can explore our menu items with interactive 3D presentations, view preparation videos, and submit orders directly from your table.
          </p>

          {/* Phase 3 Transition Teaser */}
          <div className="mt-8 p-5 rounded-2xl bg-gradient-to-b from-slate-900/80 to-slate-950 border border-white/10 shadow-xl">
            <div className="flex items-center gap-2.5 text-amber-400 text-xs font-bold uppercase tracking-wider mb-2">
              <Clock className="w-4 h-4" />
              <span>Phase 3 Ready</span>
            </div>
            <h3 className="text-base font-bold text-white mb-2">Interactive 3D Menu</h3>
            <p className="text-xs text-slate-400 leading-relaxed mb-4">
              Categories, 3D dish orbit viewers, and Instagram/YouTube preparation clips will activate in Phase 3.
            </p>
            <div className="flex items-center gap-2 text-[11px] text-slate-500">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Authorized under Table Context: {context.table_number}</span>
            </div>
          </div>
        </div>

        {/* Footer info */}
        <footer className="mt-8 text-center text-[11px] text-slate-600 pb-4">
          Powered by AuraDine 3D &bull; Multi-Tenant QR Architecture
        </footer>
      </main>
    </div>
  );
}

export default function CustomerMenuEntryPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#070a10] flex items-center justify-center text-slate-500 text-xs">
          Loading menu...
        </div>
      }
    >
      <CustomerMenuContent />
    </Suspense>
  );
}
