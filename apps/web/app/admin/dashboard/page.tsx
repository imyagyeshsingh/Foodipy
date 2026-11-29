"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import {
  ChefHat,
  TrendingUp,
  TrendingDown,
  DollarSign,
  ShoppingBag,
  CheckCircle2,
  XCircle,
  Clock,
  Calendar,
  Layers,
  Utensils,
  QrCode,
  ArrowUpRight,
  Sparkles,
  RefreshCw,
  Printer,
  ChevronRight,
  Menu,
  X,
  CreditCard,
  Banknote,
  Smartphone,
  Award,
  CircleDot,
  CalendarDays,
  ShieldCheck,
  Store,
} from "lucide-react";
import {
  api,
  RestaurantMeResponse,
  SalesAnalyticsResponse,
  SalesSummaryItem,
  SalesChartPoint,
} from "@/lib/api";
import { RestaurantSwitcher } from "@/components/RestaurantSwitcher";

type TimeframeOption = "today" | "week" | "month" | "year" | "lifetime";

const TIMEFRAME_LABELS: Record<TimeframeOption, { label: string; short: string; badge: string; icon: string }> = {
  today: { label: "Today (Daily)", short: "Today", badge: "Live Daily", icon: "⚡" },
  week: { label: "This Week (Weekly)", short: "Weekly", badge: "Last 7 Days", icon: "🗓️" },
  month: { label: "This Month (Monthly)", short: "Monthly", badge: "Calendar Month", icon: "📊" },
  year: { label: "This Year (Yearly)", short: "Yearly", badge: "Full Year", icon: "📈" },
  lifetime: { label: "Lifetime (All Time)", short: "Lifetime", badge: "Since Onboarding", icon: "🏆" },
};

function formatCurrency(minorAmount: number, currency = "INR"): string {
  const major = (minorAmount || 0) / 100;
  if (currency === "INR") {
    return `₹${major.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  } else if (currency === "USD") {
    return `$${major.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  } else if (currency === "EUR") {
    return `€${major.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  } else if (currency === "GBP") {
    return `£${major.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  return `${currency} ${major.toFixed(2)}`;
}

function formatDate(isoStr: string): string {
  if (!isoStr) return "";
  try {
    const d = new Date(isoStr);
    return d.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return isoStr;
  }
}

function formatTime(isoStr: string): string {
  if (!isoStr) return "";
  try {
    const d = new Date(isoStr);
    return d.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  } catch {
    return isoStr;
  }
}

export default function CafeSalesDashboardPage() {
  const [profile, setProfile] = useState<RestaurantMeResponse | null>(null);
  const [timeframe, setTimeframe] = useState<TimeframeOption>("today");
  const [analytics, setAnalytics] = useState<SalesAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [chartMetric, setChartMetric] = useState<"sales" | "orders">("sales");
  const [hoveredBarIndex, setHoveredBarIndex] = useState<number | null>(null);

  const testUserId =
    typeof window !== "undefined"
      ? localStorage.getItem("auth_user_id") || ""
      : "";

  const loadDashboard = async (tf: TimeframeOption = timeframe, targetRestId?: string) => {
    try {
      const currentToken = typeof window !== "undefined" ? localStorage.getItem("auth_token") : null;
      const currentUserId = typeof window !== "undefined" ? localStorage.getItem("auth_user_id") : null;

      if (!currentToken || !currentUserId) {
        if (typeof window !== "undefined") {
          window.location.href = "/login";
        }
        return;
      }

      setError(null);
      const savedRestId =
        targetRestId ||
        (typeof window !== "undefined" ? localStorage.getItem("active_restaurant_id") || undefined : undefined);

      // Load Profile if not loaded
      if (!profile) {
        const me = await api.getRestaurantMe(testUserId, savedRestId);
        setProfile(me);
      }

      const data = await api.getSalesAnalytics(tf, testUserId, savedRestId);
      setAnalytics(data);
    } catch (err: any) {
      console.error("Failed to load sales analytics:", err);
      setError(err.message || "Failed to load sales analytics dashboard.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadDashboard(timeframe);
  }, [timeframe]);

  const handleSwitchRestaurant = (restaurantId: string) => {
    setLoading(true);
    setProfile(null);
    loadDashboard(timeframe, restaurantId);
  };

  const handleManualRefresh = () => {
    setRefreshing(true);
    loadDashboard(timeframe);
  };

  const handlePrint = () => {
    if (typeof window !== "undefined") {
      window.print();
    }
  };

  // Safe Fallback Calculations
  const activeSummary: SalesSummaryItem = useMemo(() => {
    if (analytics?.summary_by_timeframe && analytics.summary_by_timeframe[timeframe]) {
      return analytics.summary_by_timeframe[timeframe];
    }
    return {
      total_sales_minor: 0,
      total_orders: 0,
      completed_orders: 0,
      cancelled_orders: 0,
      avg_order_value_minor: 0,
      growth_percent: 0,
      label: TIMEFRAME_LABELS[timeframe].label,
    };
  }, [analytics, timeframe]);

  const maxChartValue = useMemo(() => {
    if (!analytics?.chart_data || analytics.chart_data.length === 0) return 1;
    const values = analytics.chart_data.map((p) =>
      chartMetric === "sales" ? p.sales_minor : p.orders_count
    );
    return Math.max(...values, 1);
  }, [analytics, chartMetric]);

  const currency = analytics?.currency || profile?.restaurant?.currency || "INR";

  return (
    <div className="min-h-screen bg-[#F0F2EF] text-[#5C5346] flex flex-col font-sans selection:bg-[#8C6057] selection:text-white">
      {/* ── Top Navigation Header ── */}
      <header className="sticky top-0 z-40 w-full border-b border-[#E3E0DE] bg-[#F0F2EF]/95 backdrop-blur-md transition-colors print:hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Brand & Cafe Switcher */}
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#8C6057] to-[#70483F] border border-[#8C6057]/40 flex items-center justify-center text-white shadow-md shadow-[#8C6057]/20 hover:scale-105 transition-transform shrink-0"
              title="Foodipy Home"
            >
              <ChefHat className="w-5 h-5 stroke-[2.4]" />
            </Link>

            <RestaurantSwitcher
              currentRestaurantId={profile?.restaurant?.id}
              onSelectRestaurant={handleSwitchRestaurant}
              userId={testUserId}
            />

            {/* Desktop Navigation Tabs */}
            <nav className="hidden lg:flex items-center gap-1.5 ml-4">
              <Link
                href="/admin/dashboard"
                className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-[#8C6057] text-white border border-[#8C6057] flex items-center gap-1.5 shadow-xs"
              >
                <TrendingUp className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Sales & Analytics</span>
              </Link>
              <Link
                href="/admin/menu"
                className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-[#7E7465] hover:text-[#5C5346] hover:bg-[#E3E0DE]/50 transition-all flex items-center gap-1.5"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Menu & Media</span>
              </Link>
              <Link
                href="/admin/orders"
                className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-[#7E7465] hover:text-[#5C5346] hover:bg-[#E3E0DE]/50 transition-all flex items-center gap-1.5"
              >
                <Utensils className="w-3.5 h-3.5" />
                <span>Live Orders</span>
              </Link>
              <Link
                href="/admin/tables"
                className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-[#7E7465] hover:text-[#5C5346] hover:bg-[#E3E0DE]/50 transition-all flex items-center gap-1.5"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>Tables & QR</span>
              </Link>
            </nav>
          </div>

          {/* Right Header Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={refreshing || loading}
              className="p-2 rounded-xl bg-white hover:bg-[#E3E0DE] text-[#5C5346] border border-[#E3E0DE] transition-colors shadow-2xs disabled:opacity-50 flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
              title="Refresh live sales data"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin text-[#8C6057]" : ""}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#E3E0DE] text-[#5C5346] border border-[#E3E0DE] transition-colors shadow-2xs text-xs font-semibold cursor-pointer"
              title="Print Sales Summary"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Report</span>
            </button>

            {/* Mobile Hamburger Menu Toggle */}
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="lg:hidden p-2 rounded-xl bg-white border border-[#E3E0DE] text-[#5C5346] shadow-2xs cursor-pointer"
              aria-label="Toggle navigation menu"
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {isMobileMenuOpen && (
          <div className="lg:hidden border-t border-[#E3E0DE] bg-white p-4 space-y-2 animate-fadeIn">
            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/admin/dashboard"
                onClick={() => setIsMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-xl text-center text-xs font-bold bg-[#8C6057] text-white flex flex-col items-center gap-1 shadow-xs"
              >
                <TrendingUp className="w-4 h-4 text-white" />
                <span>Sales Dashboard</span>
              </Link>
              <Link
                href="/admin/menu"
                onClick={() => setIsMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-xl text-center text-xs font-semibold text-[#7E7465] bg-[#F0F2EF] border border-[#E3E0DE] flex flex-col items-center gap-1"
              >
                <Layers className="w-4 h-4 text-[#8C6057]" />
                <span>Menu & Media</span>
              </Link>
              <Link
                href="/admin/orders"
                onClick={() => setIsMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-xl text-center text-xs font-semibold text-[#7E7465] bg-[#F0F2EF] border border-[#E3E0DE] flex flex-col items-center gap-1"
              >
                <Utensils className="w-4 h-4 text-[#8C6057]" />
                <span>Live Orders</span>
              </Link>
              <Link
                href="/admin/tables"
                onClick={() => setIsMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-xl text-center text-xs font-semibold text-[#7E7465] bg-[#F0F2EF] border border-[#E3E0DE] flex flex-col items-center gap-1"
              >
                <QrCode className="w-4 h-4 text-[#8C6057]" />
                <span>Tables & QR</span>
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* ── Main Dashboard Container ── */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Top Hero / Onboarding Banner */}
        <div className="bg-white border border-[#E3E0DE] rounded-3xl p-5 sm:p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-[#D9EAD6] border border-[#c5e0c5] text-[#3D5A38] text-[11px] font-bold flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#3D5A38]" />
                <span>Verified Cafe Partner</span>
              </span>
              {analytics?.onboarding_date && (
                <span className="text-[11px] text-[#7E7465] flex items-center gap-1 font-medium">
                  <CalendarDays className="w-3.5 h-3.5 text-[#8C6057]" />
                  <span>Onboarded: {formatDate(analytics.onboarding_date)}</span>
                </span>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-[#5C5346] tracking-tight">
              {profile?.restaurant?.name || "Cafe"} • Sales & Revenue Dashboard
            </h1>
            <p className="text-xs text-[#7E7465]">
              Real-time daily, weekly, monthly, yearly, and lifetime dining transaction insights.
            </p>
          </div>

          {/* Lifetime Quick Glance Badge */}
          {analytics?.summary_by_timeframe?.lifetime && (
            <div className="bg-[#F9F5F1] border border-[#E3E0DE] rounded-2xl p-3.5 flex items-center gap-3 self-start md:self-auto shrink-0 shadow-2xs">
              <div className="w-10 h-10 rounded-xl bg-[#8C6057] text-white flex items-center justify-center font-bold shadow-xs">
                <Award className="w-5 h-5 text-amber-300" />
              </div>
              <div>
                <span className="text-[10px] text-[#7E7465] font-bold uppercase tracking-wider block">
                  Lifetime Revenue
                </span>
                <span className="text-base sm:text-lg font-black text-[#5C5346] block leading-tight">
                  {formatCurrency(analytics.summary_by_timeframe.lifetime.total_sales_minor, currency)}
                </span>
                <span className="text-[10px] text-[#3D5A38] font-bold block">
                  {analytics.summary_by_timeframe.lifetime.completed_orders} orders served since onboarding
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Error Alert */}
        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 p-4 rounded-2xl text-xs flex items-center gap-2 animate-fadeIn">
            <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="flex-1 font-semibold">{error}</span>
            <button
              onClick={() => loadDashboard(timeframe)}
              className="text-xs font-bold underline hover:text-rose-900 cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* ── Timeframe Filter Tabs ── */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {(["today", "week", "month", "year", "lifetime"] as TimeframeOption[]).map((tf) => {
            const isActive = timeframe === tf;
            const meta = TIMEFRAME_LABELS[tf];
            const sumData = analytics?.summary_by_timeframe?.[tf];
            return (
              <button
                key={tf}
                type="button"
                onClick={() => setTimeframe(tf)}
                className={`group relative px-4 py-2.5 rounded-2xl border text-xs font-bold transition-all whitespace-nowrap flex items-center gap-2 cursor-pointer shadow-2xs ${
                  isActive
                    ? "bg-[#8C6057] text-white border-[#8C6057] shadow-sm cute-shadow-glow"
                    : "bg-white text-[#5C5346] border-[#E3E0DE] hover:bg-[#F9F5F1] hover:border-[#8C6057]/40"
                }`}
              >
                <span className="text-sm">{meta.icon}</span>
                <span>{meta.short}</span>
                {sumData && (
                  <span
                    className={`ml-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                      isActive
                        ? "bg-white/20 text-white"
                        : "bg-[#F0F2EF] text-[#7E7465] group-hover:text-[#5C5346]"
                    }`}
                  >
                    {formatCurrency(sumData.total_sales_minor, currency)}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* ── Key Performance Metrics (KPI Cards) ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Gross Sales Revenue */}
          <div className="bg-white border border-[#E3E0DE] rounded-3xl p-5 shadow-xs flex flex-col justify-between relative overflow-hidden group hover:border-[#8C6057]/40 transition-colors">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-[#7E7465] uppercase tracking-wider">
                Gross Sales ({TIMEFRAME_LABELS[timeframe].short})
              </span>
              <div className="w-8 h-8 rounded-xl bg-[#D9EAD6] text-[#3D5A38] flex items-center justify-center">
                <DollarSign className="w-4 h-4 stroke-[2.5]" />
              </div>
            </div>

            <div>
              <div className="text-2xl sm:text-3xl font-black text-[#5C5346] tracking-tight">
                {formatCurrency(activeSummary.total_sales_minor, currency)}
              </div>
              <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                {activeSummary.growth_percent !== null && activeSummary.growth_percent !== undefined ? (
                  activeSummary.growth_percent >= 0 ? (
                    <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 text-[11px] font-bold border border-emerald-200">
                      <TrendingUp className="w-3 h-3 stroke-[2.5]" />
                      <span>+{activeSummary.growth_percent}%</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg bg-rose-50 text-rose-700 text-[11px] font-bold border border-rose-200">
                      <TrendingDown className="w-3 h-3 stroke-[2.5]" />
                      <span>{activeSummary.growth_percent}%</span>
                    </span>
                  )
                ) : (
                  <span className="text-[11px] text-[#7E7465] font-medium">All-time volume</span>
                )}
                <span className="text-[10px] text-[#7E7465]">vs prior period</span>
              </div>
            </div>
          </div>

          {/* Card 2: Total Orders */}
          <div className="bg-white border border-[#E3E0DE] rounded-3xl p-5 shadow-xs flex flex-col justify-between relative overflow-hidden group hover:border-[#8C6057]/40 transition-colors">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-[#7E7465] uppercase tracking-wider">
                Orders Volume
              </span>
              <div className="w-8 h-8 rounded-xl bg-[#F0F2EF] text-[#8C6057] flex items-center justify-center">
                <ShoppingBag className="w-4 h-4 stroke-[2.3]" />
              </div>
            </div>

            <div>
              <div className="text-2xl sm:text-3xl font-black text-[#5C5346] tracking-tight">
                {activeSummary.total_orders}{" "}
                <span className="text-sm font-semibold text-[#7E7465]">Total</span>
              </div>
              <div className="mt-2 flex items-center gap-2 text-[11px]">
                <span className="text-emerald-700 font-bold flex items-center gap-0.5">
                  <CheckCircle2 className="w-3 h-3" />
                  {activeSummary.completed_orders} completed
                </span>
                {activeSummary.cancelled_orders > 0 && (
                  <span className="text-rose-600 font-semibold flex items-center gap-0.5">
                    <XCircle className="w-3 h-3" />
                    {activeSummary.cancelled_orders} cancelled
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Card 3: Average Order Value (AOV) */}
          <div className="bg-white border border-[#E3E0DE] rounded-3xl p-5 shadow-xs flex flex-col justify-between relative overflow-hidden group hover:border-[#8C6057]/40 transition-colors">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-[#7E7465] uppercase tracking-wider">
                Avg. Ticket / Order
              </span>
              <div className="w-8 h-8 rounded-xl bg-[#F9F5F1] text-[#8C6057] flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-amber-500" />
              </div>
            </div>

            <div>
              <div className="text-2xl sm:text-3xl font-black text-[#5C5346] tracking-tight">
                {formatCurrency(activeSummary.avg_order_value_minor, currency)}
              </div>
              <p className="mt-2 text-[11px] text-[#7E7465] font-medium">
                Average spend per dining customer/table
              </p>
            </div>
          </div>

          {/* Card 4: Fulfillment / Completion Rate */}
          <div className="bg-white border border-[#E3E0DE] rounded-3xl p-5 shadow-xs flex flex-col justify-between relative overflow-hidden group hover:border-[#8C6057]/40 transition-colors">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-[#7E7465] uppercase tracking-wider">
                Completion Rate
              </span>
              <div className="w-8 h-8 rounded-xl bg-[#D9EAD6] text-[#3D5A38] flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>

            <div>
              <div className="text-2xl sm:text-3xl font-black text-[#3D5A38] tracking-tight">
                {activeSummary.total_orders > 0
                  ? `${Math.round((activeSummary.completed_orders / activeSummary.total_orders) * 100)}%`
                  : "100%"}
              </div>
              <p className="mt-2 text-[11px] text-[#7E7465] font-medium">
                Orders successfully served to diners
              </p>
            </div>
          </div>
        </div>

        {/* ── Interactive Sales & Order Trend Chart ── */}
        <div className="bg-white border border-[#E3E0DE] rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#5C5346] flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#8C6057]" />
                <span>Sales Trend & Dining Patterns</span>
              </h2>
              <p className="text-xs text-[#7E7465]">
                {TIMEFRAME_LABELS[timeframe].label} • Breakdown across peak dining hours & dates
              </p>
            </div>

            {/* Toggle Revenue vs Order Count */}
            <div className="inline-flex rounded-xl bg-[#F0F2EF] p-1 border border-[#E3E0DE] self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setChartMetric("sales")}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  chartMetric === "sales"
                    ? "bg-[#8C6057] text-white shadow-xs"
                    : "text-[#7E7465] hover:text-[#5C5346]"
                }`}
              >
                Revenue ({currency})
              </button>
              <button
                type="button"
                onClick={() => setChartMetric("orders")}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  chartMetric === "orders"
                    ? "bg-[#8C6057] text-white shadow-xs"
                    : "text-[#7E7465] hover:text-[#5C5346]"
                }`}
              >
                Order Count
              </button>
            </div>
          </div>

          {/* Bar Chart Visualization */}
          {analytics?.chart_data && analytics.chart_data.length > 0 ? (
            <div className="space-y-2 pt-4">
              {/* Chart Visual Surface */}
              <div className="h-56 sm:h-64 flex items-end gap-1 sm:gap-2 px-2 pt-6 pb-2 border-b border-[#E3E0DE] relative select-none">
                {analytics.chart_data.map((point: SalesChartPoint, idx: number) => {
                  const val = chartMetric === "sales" ? point.sales_minor : point.orders_count;
                  const heightPercent = maxChartValue > 0 ? Math.max((val / maxChartValue) * 100, val > 0 ? 8 : 2) : 2;
                  const isHovered = hoveredBarIndex === idx;

                  return (
                    <div
                      key={point.date_key || idx}
                      onMouseEnter={() => setHoveredBarIndex(idx)}
                      onMouseLeave={() => setHoveredBarIndex(null)}
                      className="flex-1 flex flex-col items-center h-full justify-end group relative cursor-pointer"
                    >
                      {/* Tooltip on hover */}
                      {isHovered && (
                        <div className="absolute -top-12 z-30 px-2.5 py-1.5 rounded-xl bg-[#5C5346] text-white text-[11px] font-semibold whitespace-nowrap shadow-lg pointer-events-none animate-fadeIn flex flex-col items-center">
                          <span className="font-bold text-amber-300">
                            {chartMetric === "sales" ? formatCurrency(point.sales_minor, currency) : `${point.orders_count} Orders`}
                          </span>
                          <span className="text-[9px] text-[#E3E0DE]">{point.label}</span>
                          <div className="w-2 h-2 bg-[#5C5346] rotate-45 -mb-1 mt-0.5" />
                        </div>
                      )}

                      {/* Bar Pillar */}
                      <div
                        style={{ height: `${heightPercent}%` }}
                        className={`w-full max-w-[36px] rounded-t-lg transition-all duration-300 ${
                          val > 0
                            ? isHovered
                              ? "bg-[#785149] shadow-sm scale-105"
                              : "bg-[#8C6057] hover:bg-[#785149]"
                            : "bg-[#E3E0DE]/40"
                        }`}
                      />
                    </div>
                  );
                })}
              </div>

              {/* X-Axis Labels */}
              <div className="flex items-center justify-between text-[10px] text-[#7E7465] font-semibold px-2 overflow-x-hidden">
                {analytics.chart_data.length <= 12 ? (
                  analytics.chart_data.map((p, idx) => (
                    <span key={idx} className="truncate text-center">
                      {p.label}
                    </span>
                  ))
                ) : (
                  <>
                    <span>{analytics.chart_data[0]?.label}</span>
                    <span>{analytics.chart_data[Math.floor(analytics.chart_data.length / 2)]?.label}</span>
                    <span>{analytics.chart_data[analytics.chart_data.length - 1]?.label}</span>
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className="h-48 rounded-2xl bg-[#F9F5F1] border border-[#E3E0DE] flex flex-col items-center justify-center text-center p-6 text-[#7E7465]">
              <Clock className="w-8 h-8 text-[#8C6057]/50 mb-2" />
              <p className="text-xs font-bold text-[#5C5346]">No Sales Recorded in this Timeframe</p>
              <p className="text-[11px] mt-0.5">As dining customers place orders, your live hourly curve will appear here.</p>
            </div>
          )}
        </div>

        {/* ── Two Columns: Top Selling Dishes & Payment Distribution ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Top Selling Dishes */}
          <div className="bg-white border border-[#E3E0DE] rounded-3xl p-5 sm:p-6 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-[#F9F5F1] text-[#8C6057] flex items-center justify-center">
                    <Award className="w-4 h-4 text-amber-500" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#5C5346]">Top Selling Dishes</h3>
                    <p className="text-[11px] text-[#7E7465]">Best revenue contributors for {TIMEFRAME_LABELS[timeframe].short}</p>
                  </div>
                </div>
                <Link
                  href="/admin/menu"
                  className="text-xs font-bold text-[#8C6057] hover:underline flex items-center gap-0.5"
                >
                  <span>Manage Menu</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {analytics?.top_dishes && analytics.top_dishes.length > 0 ? (
                <div className="space-y-3">
                  {analytics.top_dishes.map((dish, i) => {
                    const topRevenue = analytics.top_dishes[0]?.revenue_minor || 1;
                    const percentOfTop = Math.round((dish.revenue_minor / topRevenue) * 100);

                    return (
                      <div key={dish.name + i} className="group p-2.5 rounded-2xl bg-[#F9F5F1] border border-[#E3E0DE]/70 hover:border-[#8C6057]/40 transition-colors">
                        <div className="flex items-center justify-between gap-3 text-xs mb-1.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`w-5 h-5 rounded-lg flex items-center justify-center text-[10px] font-black shrink-0 ${
                              i === 0
                                ? "bg-amber-400 text-amber-950 shadow-2xs"
                                : i === 1
                                ? "bg-slate-300 text-slate-800"
                                : i === 2
                                ? "bg-amber-700 text-white"
                                : "bg-[#E3E0DE] text-[#5C5346]"
                            }`}>
                              {i + 1}
                            </span>
                            <span className="font-bold text-[#5C5346] truncate">
                              {dish.name}
                            </span>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="font-black text-[#5C5346] block">
                              {formatCurrency(dish.revenue_minor, currency)}
                            </span>
                            <span className="text-[10px] text-[#7E7465]">
                              {dish.quantity} ordered
                            </span>
                          </div>
                        </div>

                        {/* Relative Progress bar */}
                        <div className="w-full h-1.5 rounded-full bg-[#E3E0DE] overflow-hidden">
                          <div
                            style={{ width: `${percentOfTop}%` }}
                            className="h-full rounded-full bg-[#8C6057]"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-8 text-center text-xs text-[#7E7465] bg-[#F9F5F1] rounded-2xl">
                  No dish sales recorded yet in this timeframe.
                </div>
              )}
            </div>
          </div>

          {/* Payment Methods & Channels */}
          <div className="bg-white border border-[#E3E0DE] rounded-3xl p-5 sm:p-6 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 rounded-xl bg-[#D9EAD6] text-[#3D5A38] flex items-center justify-center">
                  <CreditCard className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#5C5346]">Payment Methods Breakdown</h3>
                  <p className="text-[11px] text-[#7E7465]">Customer settlement distribution ({TIMEFRAME_LABELS[timeframe].short})</p>
                </div>
              </div>

              {analytics?.payment_methods && analytics.payment_methods.length > 0 ? (
                <div className="space-y-4">
                  {analytics.payment_methods.map((pm) => {
                    const icon =
                      pm.method === "UPI_DIRECT" ? (
                        <Smartphone className="w-4 h-4 text-emerald-600" />
                      ) : pm.method === "CASH" ? (
                        <Banknote className="w-4 h-4 text-amber-600" />
                      ) : (
                        <CreditCard className="w-4 h-4 text-blue-600" />
                      );

                    const displayName =
                      pm.method === "UPI_DIRECT"
                        ? "Instant QR / UPI"
                        : pm.method === "CASH"
                        ? "Cash at Counter"
                        : pm.method === "CARD_TERMINAL"
                        ? "Card Terminal POS"
                        : pm.method;

                    return (
                      <div key={pm.method} className="space-y-1.5 p-3 rounded-2xl bg-[#F9F5F1] border border-[#E3E0DE]/70">
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            {icon}
                            <span className="font-bold text-[#5C5346]">{displayName}</span>
                          </div>
                          <div className="text-right">
                            <span className="font-bold text-[#5C5346]">
                              {formatCurrency(pm.amount_minor, currency)}
                            </span>
                            <span className="text-[10px] text-[#7E7465] ml-1.5">
                              ({pm.percentage}%)
                            </span>
                          </div>
                        </div>

                        {/* Progress Bar */}
                        <div className="w-full h-2 rounded-full bg-[#E3E0DE] overflow-hidden">
                          <div
                            style={{ width: `${pm.percentage}%` }}
                            className={`h-full rounded-full ${
                              pm.method === "UPI_DIRECT"
                                ? "bg-emerald-600"
                                : pm.method === "CASH"
                                ? "bg-amber-600"
                                : "bg-[#8C6057]"
                            }`}
                          />
                        </div>
                        <div className="text-[10px] text-[#7E7465] flex justify-between">
                          <span>{pm.count} transactions</span>
                          <span>Settled</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-8 text-center text-xs text-[#7E7465] bg-[#F9F5F1] rounded-2xl">
                  No payment settlements recorded in this period.
                </div>
              )}
            </div>

            {/* Quick Cafe Status Callout */}
            <div className="mt-6 pt-4 border-t border-[#E3E0DE] flex items-center justify-between text-xs text-[#7E7465]">
              <span className="flex items-center gap-1.5 font-medium">
                <CircleDot className="w-3.5 h-3.5 text-emerald-600 animate-pulse" />
                <span>Real-time Multi-tenant Settlement</span>
              </span>
              <span className="font-bold text-[#8C6057]">
                Live on Foodipy
              </span>
            </div>
          </div>
        </div>

        {/* ── Recent Transactions Table ── */}
        <div className="bg-white border border-[#E3E0DE] rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-[#5C5346] flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#8C6057]" />
                <span>Recent Customer Orders</span>
              </h3>
              <p className="text-xs text-[#7E7465]">
                Latest dining orders recorded for this cafe
              </p>
            </div>
            <Link
              href="/admin/orders"
              className="px-3 py-1.5 rounded-xl bg-[#F0F2EF] hover:bg-[#E3E0DE] text-[#5C5346] text-xs font-bold transition-colors flex items-center gap-1"
            >
              <span>Kitchen Display</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {analytics?.recent_orders && analytics.recent_orders.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#E3E0DE] text-[#7E7465] uppercase text-[10px] tracking-wider font-semibold">
                    <th className="py-2.5 px-3">Order Code</th>
                    <th className="py-2.5 px-3">Table</th>
                    <th className="py-2.5 px-3">Items</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Payment</th>
                    <th className="py-2.5 px-3 text-right">Amount</th>
                    <th className="py-2.5 px-3 text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E0DE]/60">
                  {analytics.recent_orders.map((o) => (
                    <tr key={o.id} className="hover:bg-[#F9F5F1] transition-colors">
                      <td className="py-3 px-3 font-mono font-bold text-[#5C5346]">
                        {o.order_code}
                      </td>
                      <td className="py-3 px-3 font-medium text-[#5C5346]">
                        {o.table_number ? `Table ${o.table_number}` : "Counter"}
                      </td>
                      <td className="py-3 px-3 text-[#7E7465]">
                        {o.items_count} item{o.items_count !== 1 ? "s" : ""}
                      </td>
                      <td className="py-3 px-3">
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          o.status === "COMPLETED"
                            ? "bg-[#D9EAD6] text-[#3D5A38]"
                            : o.status === "CANCELLED"
                            ? "bg-rose-100 text-rose-800"
                            : "bg-amber-100 text-amber-900"
                        }`}>
                          {o.status}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          o.payment_status === "PAID"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-amber-50 text-amber-700 border border-amber-200"
                        }`}>
                          {o.payment_status}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-black text-[#5C5346]">
                        {formatCurrency(o.total_minor, currency)}
                      </td>
                      <td className="py-3 px-3 text-right text-[11px] text-[#7E7465]">
                        {formatTime(o.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-[#7E7465] bg-[#F9F5F1] rounded-2xl">
              No customer orders recorded yet. As diners order via QR codes or counter, transactions will be tracked here.
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#E3E0DE] bg-[#F0F2EF] py-6 text-center text-xs text-[#7E7465] print:hidden">
        <p>Foodipy Cafe Sales Engine • Real-time Financial Tracking for Modern Dining</p>
      </footer>
    </div>
  );
}
