"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Utensils, QrCode, LayoutDashboard, ShieldCheck, Activity, Database, Sparkles, ChefHat } from "lucide-react";
import { api, HealthStatus, ReadinessStatus } from "@/lib/api";

export default function HomePage() {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [readiness, setReadiness] = useState<ReadinessStatus | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function checkBackend() {
      try {
        const [healthRes, readyRes] = await Promise.all([
          api.getHealth(),
          api.getReadiness(),
        ]);
        setHealth(healthRes);
        setReadiness(readyRes);
      } catch (err) {
        console.warn("Backend not yet reachable:", err);
      } finally {
        setLoading(false);
      }
    }
    checkBackend();
  }, []);

  return (
    <main className="min-h-screen relative flex flex-col justify-between overflow-hidden bg-[#070a10]">
      {/* Background ambient lighting */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[350px] bg-gradient-to-b from-amber-500/10 via-amber-600/5 to-transparent blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[500px] h-[350px] bg-gradient-to-t from-blue-600/5 to-transparent blur-3xl pointer-events-none" />

      {/* Top Navbar */}
      <header className="relative z-10 w-full border-b border-white/5 backdrop-blur-md bg-[#0b0f17]/60">
        <div className="max-w-7xl mx-auto px-6 h-18 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center shadow-lg shadow-amber-500/20">
              <ChefHat className="w-6 h-6 text-slate-950" />
            </div>
            <div>
              <span className="font-bold text-lg tracking-tight text-white block">AuraDine 3D</span>
              <span className="text-xs text-amber-400 font-medium tracking-wider uppercase">QR Dining Platform</span>
            </div>
          </div>

          {/* System Status Pill */}
          <div className="flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-slate-900/80 border border-white/10 text-xs">
            <div className={`w-2 h-2 rounded-full ${readiness?.status === "ready" ? "bg-emerald-400 animate-pulse" : "bg-amber-400"}`} />
            <span className="text-slate-300 font-medium">
              {loading ? "Checking services..." : readiness?.status === "ready" ? "Backend & DB Connected" : "Connecting API"}
            </span>
            <span className="text-slate-500 text-[10px] ml-1">v1.0</span>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative z-10 max-w-5xl mx-auto px-6 pt-16 pb-12 text-center flex-1 flex flex-col justify-center">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-semibold mx-auto mb-6">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Multi-Tenant Interactive Dining System</span>
        </div>

        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white max-w-3xl mx-auto leading-tight">
          Next-Generation <span className="bg-gradient-to-r from-amber-400 via-amber-200 to-yellow-500 bg-clip-text text-transparent">3D QR Menus</span> for Modern Cafes
        </h1>

        <p className="mt-5 text-base sm:text-lg text-slate-400 max-w-2xl mx-auto leading-relaxed">
          Elevate dining with interactive Three.js 3D dish models, embedded preparation videos from Instagram & YouTube, and instant table-to-kitchen order synchronization.
        </p>

        {/* Phase 2 Interactive Navigation Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-14 max-w-4xl mx-auto text-left w-full">
          {/* Customer Experience Card */}
          <Link
            href="/admin/tables"
            className="group relative rounded-2xl p-6 bg-gradient-to-b from-slate-900/90 to-slate-950 border border-white/10 hover:border-amber-500/40 transition-all duration-300 shadow-xl shadow-black/40 block"
          >
            <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 mb-5 group-hover:scale-105 transition-transform">
              <QrCode className="w-6 h-6" />
            </div>
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-xl font-bold text-white">Customer Menu Portal</h2>
              <span className="px-2.5 py-0.5 rounded text-[11px] font-semibold bg-white/5 text-slate-400 border border-white/5">Mobile-First</span>
            </div>
            <p className="text-sm text-slate-400 mb-6">
              Zero-install mobile web menu accessed via table QR token. Supports interactive 3D rotations, dietary filters, social videos, and live order tracking.
            </p>
            <div className="pt-4 border-t border-white/5 flex items-center justify-between text-xs text-slate-500">
              <span className="flex items-center gap-1.5 text-amber-400/90 font-medium">
                <Utensils className="w-3.5 h-3.5" /> Table QR Context &bull; Test Scan
              </span>
              <span className="text-emerald-400 font-medium">Phase 2 Active &rarr;</span>
            </div>
          </Link>

          {/* Restaurant Operations Card */}
          <Link
            href="/admin/tables"
            className="group relative rounded-2xl p-6 bg-gradient-to-b from-slate-900/90 to-slate-950 border border-white/10 hover:border-amber-500/40 transition-all duration-300 shadow-xl shadow-black/40 block"
          >
            <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mb-5 group-hover:scale-105 transition-transform">
              <LayoutDashboard className="w-6 h-6" />
            </div>
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-xl font-bold text-white">Restaurant Command Center</h2>
              <span className="px-2.5 py-0.5 rounded text-[11px] font-semibold bg-white/5 text-slate-400 border border-white/5">Authenticated</span>
            </div>
            <p className="text-sm text-slate-400 mb-6">
              Manage dining tables, print QR codes, cycle tokens, and monitor live active table sessions.
            </p>
            <div className="pt-4 border-t border-white/5 flex items-center justify-between text-xs text-slate-500">
              <span className="flex items-center gap-1.5 text-blue-400/90 font-medium">
                <ShieldCheck className="w-3.5 h-3.5" /> Table & QR Engine
              </span>
              <span className="text-emerald-400 font-medium">Phase 2 Active &rarr;</span>
            </div>
          </Link>
        </div>

        {/* System Architecture Metrics */}
        <div className="mt-12 p-4 rounded-xl bg-slate-900/50 border border-white/5 max-w-4xl mx-auto w-full grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
          <div className="p-3">
            <div className="text-xs text-slate-500 font-medium uppercase tracking-wider">FastAPI Backend</div>
            <div className="text-sm font-semibold text-emerald-400 mt-1 flex items-center justify-center gap-1.5">
              <Activity className="w-3.5 h-3.5" /> {health?.status === "ok" ? "Running :8000" : "Active"}
            </div>
          </div>
          <div className="p-3">
            <div className="text-xs text-slate-500 font-medium uppercase tracking-wider">Database</div>
            <div className="text-sm font-semibold text-emerald-400 mt-1 flex items-center justify-center gap-1.5">
              <Database className="w-3.5 h-3.5" /> {readiness?.database === "connected" ? "PostgreSQL 17" : "PostgreSQL"}
            </div>
          </div>
          <div className="p-3">
            <div className="text-xs text-slate-500 font-medium uppercase tracking-wider">WebSocket Bus</div>
            <div className="text-sm font-semibold text-amber-400 mt-1">Ready (/ws)</div>
          </div>
          <div className="p-3">
            <div className="text-xs text-slate-500 font-medium uppercase tracking-wider">Architecture</div>
            <div className="text-sm font-semibold text-slate-200 mt-1">Multi-Tenant</div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 w-full border-t border-white/5 py-6 text-center text-xs text-slate-600">
        <p>AuraDine 3D Platform · Monorepo Phase 1 Foundation Verified · Pilot Target 5–20 Restaurants</p>
      </footer>
    </main>
  );
}
