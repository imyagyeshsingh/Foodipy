"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import {
  QrCode,
  Plus,
  RefreshCw,
  Trash2,
  ExternalLink,
  ChefHat,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Printer,
  X,
  Layers,
} from "lucide-react";
import { api, RestaurantMeResponse, TableItem } from "@/lib/api";

const DEMO_USER_ID = "user_owner_demo";

export default function TablesManagementPage() {
  const [tenant, setTenant] = useState<RestaurantMeResponse | null>(null);
  const [tables, setTables] = useState<TableItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // New table state
  const [isAddingTable, setIsAddingTable] = useState(false);
  const [newTableNumber, setNewTableNumber] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  // Selected QR modal
  const [selectedQrTable, setSelectedQrTable] = useState<TableItem | null>(null);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      // Try to load existing restaurant for demo owner
      let currentTenant: RestaurantMeResponse;
      try {
        currentTenant = await api.getRestaurantMe(DEMO_USER_ID);
      } catch {
        // If not onboarded yet, auto-onboard demo restaurant
        await api.onboardRestaurant(
          {
            name: "Aura Luxury Cafe & Bistro",
            slug: "aura-cafe",
            currency: "INR",
          },
          DEMO_USER_ID
        );
        currentTenant = await api.getRestaurantMe(DEMO_USER_ID);
      }
      setTenant(currentTenant);

      const tableList = await api.getTables(DEMO_USER_ID, currentTenant.restaurant.id);
      setTables(tableList);
    } catch (err: any) {
      setError(err?.message || "Failed to load restaurant data");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleCreateTable(e: React.FormEvent) {
    e.preventDefault();
    if (!newTableNumber.trim() || !tenant) return;
    setActionLoading(true);
    try {
      const created = await api.createTable(newTableNumber.trim(), DEMO_USER_ID, tenant.restaurant.id);
      setTables((prev) => [...prev, created]);
      setNewTableNumber("");
      setIsAddingTable(false);
    } catch (err: any) {
      alert(err?.message || "Failed to create table");
    } finally {
      setActionLoading(false);
    }
  }

  async function handleToggleActive(table: TableItem) {
    if (!tenant) return;
    try {
      const updated = await api.updateTable(
        table.id,
        { is_active: !table.is_active },
        DEMO_USER_ID,
        tenant.restaurant.id
      );
      setTables((prev) => prev.map((t) => (t.id === table.id ? updated : t)));
    } catch (err: any) {
      alert(err?.message || "Failed to update table status");
    }
  }

  async function handleCycleQr(table: TableItem) {
    if (!tenant) return;
    if (!confirm(`Generate a new QR token for "${table.table_number}"? The previous printed QR will immediately become invalid.`)) {
      return;
    }
    try {
      const updated = await api.updateTable(
        table.id,
        { cycle_qr_token: true },
        DEMO_USER_ID,
        tenant.restaurant.id
      );
      setTables((prev) => prev.map((t) => (t.id === table.id ? updated : t)));
      if (selectedQrTable?.id === table.id) {
        setSelectedQrTable(updated);
      }
    } catch (err: any) {
      alert(err?.message || "Failed to cycle QR token");
    }
  }

  async function handleDeleteTable(table: TableItem) {
    if (!tenant) return;
    if (!confirm(`Are you sure you want to delete "${table.table_number}"?`)) return;
    try {
      await api.deleteTable(table.id, DEMO_USER_ID, tenant.restaurant.id);
      setTables((prev) => prev.filter((t) => t.id !== table.id));
    } catch (err: any) {
      alert(err?.message || "Failed to delete table");
    }
  }

  return (
    <div className="min-h-screen bg-[#070a10] text-slate-100">
      {/* Top Navigation */}
      <header className="border-b border-white/5 backdrop-blur-md bg-[#0b0f17]/80 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6 h-18 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="w-9 h-9 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-slate-400 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                <ChefHat className="w-4 h-4" />
              </div>
              <div>
                <h1 className="font-bold text-sm text-white tracking-tight">
                  {tenant?.restaurant.name || "Restaurant Hub"}
                </h1>
                <span className="text-[11px] text-slate-500">Table & QR Code Engine</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="px-3 py-1 rounded-full bg-slate-900 border border-white/10 text-xs text-amber-400 flex items-center gap-1.5 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              Role: {tenant?.role || "OWNER"}
            </div>
            <button
              onClick={() => setIsAddingTable(true)}
              className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition-all shadow-md shadow-amber-500/20"
            >
              <Plus className="w-4 h-4" />
              Add Table
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* Header Title Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2.5">
              <Layers className="w-6 h-6 text-amber-400" />
              Tables & QR Codes
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Manage dining tables and generate secure, unguessable QR codes for diners to scan.
            </p>
          </div>

          {/* Quick Metrics */}
          <div className="flex items-center gap-3">
            <div className="px-4 py-2 rounded-xl bg-slate-900/60 border border-white/5 text-center">
              <span className="text-xs text-slate-500 block">Total Tables</span>
              <span className="text-base font-bold text-white">{tables.length}</span>
            </div>
            <div className="px-4 py-2 rounded-xl bg-slate-900/60 border border-white/5 text-center">
              <span className="text-xs text-slate-500 block">Active QRs</span>
              <span className="text-base font-bold text-emerald-400">
                {tables.filter((t) => t.is_active).length}
              </span>
            </div>
          </div>
        </div>

        {/* Loading / Error States */}
        {loading && (
          <div className="py-20 text-center text-slate-500 text-sm">
            <div className="w-8 h-8 border-2 border-amber-500/20 border-t-amber-500 rounded-full animate-spin mx-auto mb-3" />
            Loading tables from database...
          </div>
        )}

        {error && (
          <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex items-center gap-3 mb-6">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Tables Grid */}
        {!loading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {tables.map((table) => {
              const customerUrl = `/menu/${table.qr_token}`;
              return (
                <div
                  key={table.id}
                  className="rounded-2xl p-5 bg-gradient-to-b from-slate-900/90 to-slate-950 border border-white/10 hover:border-amber-500/30 transition-all flex flex-col justify-between"
                >
                  <div>
                    {/* Card Header */}
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                          Dining Table
                        </span>
                        <h3 className="text-lg font-bold text-white mt-0.5">{table.table_number}</h3>
                      </div>
                      <button
                        onClick={() => handleToggleActive(table)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-all ${
                          table.is_active
                            ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                            : "bg-red-500/10 border-red-500/20 text-red-400"
                        }`}
                      >
                        {table.is_active ? (
                          <>
                            <CheckCircle2 className="w-3 h-3" /> Active
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3 h-3" /> Inactive
                          </>
                        )}
                      </button>
                    </div>

                    {/* QR Code Preview Thumbnail */}
                    <div
                      onClick={() => setSelectedQrTable(table)}
                      className="cursor-pointer group relative my-2 p-4 rounded-xl bg-slate-950/70 border border-white/5 flex flex-col items-center justify-center hover:border-amber-500/30 transition-colors"
                    >
                      <QRCodeSVG
                        value={`http://localhost:3000/menu/${table.qr_token}`}
                        size={110}
                        bgColor="transparent"
                        fgColor="#F59E0B"
                        level="M"
                      />
                      <div className="mt-2.5 text-[11px] text-slate-500 group-hover:text-amber-400 flex items-center gap-1 transition-colors">
                        <QrCode className="w-3.5 h-3.5" />
                        <span>Click to enlarge & print</span>
                      </div>
                    </div>

                    <div className="mt-3 text-[11px] text-slate-500 truncate font-mono">
                      Token: <span className="text-slate-400">{table.qr_token.slice(0, 10)}...</span>
                    </div>
                  </div>

                  {/* Actions Bar */}
                  <div className="mt-5 pt-4 border-t border-white/5 flex items-center justify-between text-xs">
                    <Link
                      href={customerUrl}
                      target="_blank"
                      className="inline-flex items-center gap-1 text-amber-400 hover:text-amber-300 font-medium"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Test Scan
                    </Link>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleCycleQr(table)}
                        title="Regenerate QR Token"
                        className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteTable(table)}
                        title="Delete Table"
                        className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {tables.length === 0 && (
              <div className="col-span-full py-16 text-center border border-dashed border-white/10 rounded-2xl p-8">
                <QrCode className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                <h3 className="text-base font-semibold text-white">No tables added yet</h3>
                <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                  Click the button below to add your first restaurant table and generate its QR code.
                </p>
                <button
                  onClick={() => setIsAddingTable(true)}
                  className="mt-4 px-4 py-2 rounded-lg bg-amber-500 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 hover:bg-amber-400 transition-all"
                >
                  <Plus className="w-4 h-4" />
                  Add First Table
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Add Table Modal */}
      {isAddingTable && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-md rounded-2xl p-6 bg-[#0e141f] border border-white/10 shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-bold text-white">Add New Table</h3>
              <button
                onClick={() => setIsAddingTable(false)}
                className="text-slate-400 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateTable}>
              <div className="mb-5">
                <label className="block text-xs font-semibold text-slate-400 mb-2">
                  Table Number / Label
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Table 1, Terrace 4, VIP Lounge"
                  value={newTableNumber}
                  onChange={(e) => setNewTableNumber(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-white text-sm focus:outline-none focus:border-amber-500 transition-colors"
                />
              </div>
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsAddingTable(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-all shadow-md shadow-amber-500/20 disabled:opacity-50"
                >
                  {actionLoading ? "Generating..." : "Create & Generate QR"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* QR Code Printable View Modal */}
      {selectedQrTable && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl p-6 bg-[#0e141f] border border-white/15 shadow-2xl text-center">
            <div className="flex justify-end">
              <button
                onClick={() => setSelectedQrTable(null)}
                className="text-slate-400 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Printable Table Card Badge */}
            <div className="my-4 p-6 rounded-2xl bg-white text-slate-950 shadow-inner flex flex-col items-center">
              <span className="text-xs font-bold tracking-widest uppercase text-amber-600 mb-1">
                {tenant?.restaurant.name}
              </span>
              <h2 className="text-2xl font-black text-slate-900 mb-4">{selectedQrTable.table_number}</h2>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 shadow-sm">
                <QRCodeSVG
                  value={`http://localhost:3000/menu/${selectedQrTable.qr_token}`}
                  size={180}
                  level="H"
                />
              </div>
              <span className="text-[11px] font-medium text-slate-600 mt-4">
                Scan with phone camera to view 3D menu & order
              </span>
            </div>

            {/* Print & Cycle Actions */}
            <div className="flex items-center justify-center gap-3 mt-4">
              <button
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-all shadow-md shadow-amber-500/20"
              >
                <Printer className="w-4 h-4" /> Print Badge
              </button>
              <button
                onClick={() => handleCycleQr(selectedQrTable)}
                className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 font-semibold text-xs flex items-center gap-1.5 transition-colors border border-white/10"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Cycle Token
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
