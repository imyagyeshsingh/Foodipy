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
  Utensils,
} from "lucide-react";
import { api, RestaurantMeResponse, TableItem } from "@/lib/api";
import { RestaurantSwitcher } from "@/components/RestaurantSwitcher";

const getEffectiveUserId = () =>
  typeof window !== "undefined"
    ? localStorage.getItem("auth_user_id") || "user_owner_demo"
    : "user_owner_demo";

export default function TablesManagementPage() {
  const DEMO_USER_ID = getEffectiveUserId();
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

  // Dynamic host IP detection for phone QR scanning
  const [hostIp, setHostIp] = useState<string>("10.191.191.198");

  useEffect(() => {
    // Dynamically resolve actual LAN Wi-Fi IP from server
    fetch("/api/host-ip")
      .then((res) => res.json())
      .then((data) => {
        if (data.ip && data.ip !== "127.0.0.1") {
          setHostIp(data.ip);
        }
      })
      .catch(() => {});
  }, []);

  // Resolve base URL for mobile QR code scanning
  const getQrBaseUrl = () => {
    if (typeof window !== "undefined") {
      const hostname = window.location.hostname;
      if (hostname !== "localhost" && hostname !== "127.0.0.1") {
        const port = window.location.port ? `:${window.location.port}` : "";
        return `${window.location.protocol}//${hostname}${port}`;
      }
    }
    return `http://${hostIp}:3001`;
  };

  async function loadData(targetRestaurantId?: string) {
    setLoading(true);
    setError(null);
    try {
      const savedId =
        targetRestaurantId ||
        (typeof window !== "undefined" ? localStorage.getItem("active_restaurant_id") || undefined : undefined);
      const currentTenant = await api.getRestaurantMe(DEMO_USER_ID, savedId);
      setTenant(currentTenant);
      if (typeof window !== "undefined" && currentTenant?.restaurant?.id) {
        localStorage.setItem("active_restaurant_id", currentTenant.restaurant.id);
      }
      const tableList = await api.getTables(DEMO_USER_ID, currentTenant.restaurant.id);
      setTables(tableList);
    } catch (err: any) {
      setError(err?.message || "Failed to load restaurant data");
      setTenant(null);
      setTables([]);
    } finally {
      setLoading(false);
    }
  }

  const handleSwitchRestaurant = (restaurantId: string) => {
    loadData(restaurantId);
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const storedUser = localStorage.getItem("auth_user_id");
      if (!storedUser) {
        window.location.href = "/login";
        return;
      }
    }
    loadData();
  }, []);

  async function handleCreateTable(e: React.FormEvent) {
    e.preventDefault();
    const cleanNumber = newTableNumber.trim();
    if (!cleanNumber) return;
    if (!tenant) {
      alert("Restaurant profile is still loading. Please wait a moment or reload.");
      return;
    }
    setActionLoading(true);
    try {
      const created = await api.createTable(cleanNumber, DEMO_USER_ID, tenant.restaurant.id);
      setTables((prev) => [...prev, created]);
      setNewTableNumber("");
      setIsAddingTable(false);
    } catch (err: any) {
      alert(err?.message || "Failed to create table. This table number may already exist.");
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
    <div className="min-h-screen bg-[#F0F2EF] text-[#5C5346] selection:bg-[#E3E0DE] selection:text-[#5C5346]">
      {/* Top Navigation */}
      <header className="border-b border-[#E3E0DE] backdrop-blur-md bg-[#F0F2EF]/90 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="w-8 h-8 rounded-xl bg-white border border-[#E3E0DE] flex items-center justify-center text-[#5C5346] hover:bg-[#E3E0DE] transition-colors shadow-xs"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <RestaurantSwitcher
              currentRestaurantId={tenant?.restaurant.id}
              onSelectRestaurant={handleSwitchRestaurant}
              userId={DEMO_USER_ID}
            />

            <nav className="hidden md:flex items-center gap-1.5 ml-4">
              <Link
                href="/admin/tables"
                className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-[#8C6057] text-white border border-[#8C6057] flex items-center gap-1.5 shadow-xs"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>Tables & QR</span>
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
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <div className="px-3 py-1 rounded-xl bg-white border border-[#E3E0DE] text-[11px] text-[#7E7465] flex items-center gap-1.5 font-semibold shadow-xs">
              <span className="w-1.5 h-1.5 rounded-full bg-[#3D5A38]" />
              Role: {tenant?.role || "OWNER"}
            </div>
            <button
              onClick={() => setIsAddingTable(true)}
              className="px-3.5 py-1.5 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer cute-shadow-glow"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Table
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* Loading / Error States */}
        {loading && (
          <div className="py-20 text-center text-[#7E7465] text-sm">
            <div className="w-7 h-7 border-2 border-[#E3E0DE] border-t-[#8C6057] rounded-full animate-spin mx-auto mb-3" />
            Connecting to restaurant services...
          </div>
        )}

        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-3 mb-6">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Onboarding Screen when no restaurant exists */}
        {!loading && !tenant && (
          <div className="max-w-md mx-auto py-16 px-4 text-center">
            <div className="rounded-3xl p-8 bg-white border border-[#E3E0DE] cute-shadow-sm">
              <ChefHat className="w-10 h-10 mx-auto text-[#8C6057] mb-4" />
              <h3 className="text-base font-bold text-[#5C5346] mb-2">No Cafe Assigned</h3>
              <p className="text-xs text-[#7E7465] mb-6">
                Your account is not linked to an active cafe. Please contact platform administration.
              </p>
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== "undefined") {
                    localStorage.clear();
                    window.location.href = "/login";
                  }
                }}
                className="px-4 py-2 rounded-xl bg-[#5C5346] hover:bg-[#433C32] text-white text-xs font-bold transition-all"
              >
                Return to Login
              </button>
            </div>
          </div>
        )}

        {/* Header Title Section for Onboarded Restaurant */}
        {!loading && tenant && (
          <>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
              <div>
                <h2 className="text-xl font-bold text-[#5C5346] tracking-tight flex items-center gap-2">
                  <Layers className="w-5 h-5 text-[#8C6057]" />
                  Tables & QR Codes
                </h2>
                <p className="text-xs text-[#7E7465] mt-1 font-medium">
                  Manage dining tables and generate secure, unguessable QR codes for diners to scan.
                </p>
              </div>

              {/* Quick Metrics & Add Table Button */}
              <div className="flex items-center gap-2.5">
                <div className="px-3.5 py-1.5 rounded-xl bg-white border border-[#E3E0DE] text-center shadow-xs">
                  <span className="text-[10px] text-[#7E7465] block uppercase tracking-wider font-bold">Tables</span>
                  <span className="text-sm font-bold text-[#5C5346]">{tables.length}</span>
                </div>
                <div className="px-3.5 py-1.5 rounded-xl bg-white border border-[#E3E0DE] text-center shadow-xs">
                  <span className="text-[10px] text-[#7E7465] block uppercase tracking-wider font-bold">Active</span>
                  <span className="text-sm font-bold text-[#3D5A38]">
                    {tables.filter((t) => t.is_active).length}
                  </span>
                </div>
                <button
                  onClick={() => setIsAddingTable(true)}
                  className="px-3.5 py-2 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-xs cute-shadow-glow"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Table
                </button>
              </div>
            </div>

            {/* Mobile Phone QR Scanning Connectivity Banner */}
            <div className="mb-6 p-4 rounded-3xl bg-white border border-[#D9EAD6] flex flex-col sm:flex-row sm:items-center justify-between gap-3 cute-shadow-sm">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#D9EAD6] border border-[#D9EAD6] flex items-center justify-center text-[#5C5346] shrink-0">
                  <QrCode className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-[#5C5346] flex items-center gap-1.5 flex-wrap">
                    <span>Mobile Phone Scanning Target:</span>
                    <span className="font-mono text-[#8C6057] font-bold text-xs px-2 py-0.5 rounded-lg bg-[#F0F2EF] border border-[#E3E0DE]">
                      {getQrBaseUrl()}
                    </span>
                  </h4>
                  <p className="text-[11px] text-[#7E7465] mt-1 font-medium">
                    Connect your phone to the same Wi-Fi network to scan and test table orders.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 self-start sm:self-auto">
                <span className="text-[11px] text-[#7E7465] font-bold">Wi-Fi IP:</span>
                <input
                  type="text"
                  value={hostIp}
                  onChange={(e) => setHostIp(e.target.value.trim())}
                  className="px-2.5 py-1.5 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE] text-xs text-[#5C5346] font-mono w-36 text-center focus:outline-none focus:border-[#8C6057]"
                  title="Edit Wi-Fi IP address"
                />
              </div>
            </div>

            {/* Tables Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {tables.map((table) => {
              const customerUrl = `/menu/${table.qr_token}`;
              return (
                <div
                  key={table.id}
                  className="rounded-3xl p-4 bg-white border border-[#E3E0DE] hover:border-[#8C6057]/50 transition-all flex flex-col justify-between cute-shadow-sm"
                >
                  <div>
                    {/* Card Header */}
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <span className="text-[10px] font-bold text-[#7E7465] uppercase tracking-wider">
                          Table
                        </span>
                        <h3 className="text-base font-bold text-[#5C5346] mt-0.5">{table.table_number}</h3>
                      </div>
                      <button
                        onClick={() => handleToggleActive(table)}
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border transition-all ${
                          table.is_active
                            ? "bg-[#D9EAD6] border-[#c0dec0] text-[#3D5A38]"
                            : "bg-[#F0F2EF] border-[#E3E0DE] text-[#7E7465]"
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
                      className="cursor-pointer group relative my-2 p-4 rounded-2xl bg-[#F0F2EF] border border-[#E3E0DE] flex flex-col items-center justify-center hover:border-[#8C6057]/50 transition-colors"
                    >
                      <div className="p-2.5 bg-white rounded-xl shadow-xs border border-[#E3E0DE]">
                        <QRCodeSVG
                          value={`${getQrBaseUrl()}/menu/${table.qr_token}`}
                          size={100}
                          bgColor="#FFFFFF"
                          fgColor="#5C5346"
                          level="M"
                        />
                      </div>
                      <div className="mt-2 text-[10px] text-[#7E7465] group-hover:text-[#8C6057] font-semibold flex items-center gap-1 transition-colors">
                        <QrCode className="w-3 h-3" />
                        <span>Enlarge & Print</span>
                      </div>
                    </div>

                    <div className="mt-2 text-[10px] text-[#7E7465] truncate font-mono">
                      Token: <span className="text-[#5C5346] font-semibold">{table.qr_token.slice(0, 10)}...</span>
                    </div>
                  </div>

                  {/* Actions Bar */}
                  <div className="mt-4 pt-3 border-t border-[#E3E0DE] flex items-center justify-between text-xs">
                    <Link
                      href={customerUrl}
                      target="_blank"
                      className="inline-flex items-center gap-1 text-[#8C6057] hover:underline font-bold text-[11px]"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Test Scan
                    </Link>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleCycleQr(table)}
                        title="Regenerate QR Token"
                        className="p-1.5 rounded-xl bg-[#F0F2EF] hover:bg-[#E3E0DE] text-[#5C5346] transition-colors"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteTable(table)}
                        title="Delete Table"
                        className="p-1.5 rounded-xl bg-[#F0F2EF] hover:bg-rose-50 text-[#7E7465] hover:text-rose-600 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {tables.length === 0 && (
              <div className="col-span-full py-16 text-center border-2 border-dashed border-[#E3E0DE] rounded-3xl p-8 bg-white cute-shadow-sm">
                <QrCode className="w-8 h-8 text-[#8C6057] mx-auto mb-3" />
                <h3 className="text-sm font-bold text-[#5C5346]">No tables added yet</h3>
                <p className="text-xs text-[#7E7465] mt-1 max-w-sm mx-auto">
                  Click the button below to add your first restaurant table and generate its QR code.
                </p>
                <button
                  onClick={() => setIsAddingTable(true)}
                  className="mt-4 px-4 py-2 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white font-bold text-xs inline-flex items-center gap-1.5 transition-all shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add First Table
                </button>
              </div>
            )}
          </div>
          </>
        )}
      </main>

      {/* Add Table Modal */}
      {isAddingTable && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#433C32]/60 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-md rounded-3xl p-6 bg-white border border-[#E3E0DE] shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-base font-bold text-[#5C5346]">Add New Table</h3>
              <button
                onClick={() => setIsAddingTable(false)}
                className="w-7 h-7 rounded-full bg-[#F0F2EF] hover:bg-[#E3E0DE] flex items-center justify-center text-[#5C5346] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateTable}>
              <div className="mb-5">
                <label className="block text-xs font-bold text-[#5C5346] mb-2">
                  Table Number / Label
                </label>
                <input
                  type="text"
                  required
                  placeholder="Table 1, Terrace 4, VIP Lounge"
                  value={newTableNumber}
                  onChange={(e) => setNewTableNumber(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F0F2EF] border border-[#E3E0DE] text-[#5C5346] text-sm focus:outline-none focus:border-[#8C6057] transition-colors placeholder:text-[#A89F91]"
                />
              </div>
              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsAddingTable(false)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-[#7E7465] hover:text-[#5C5346] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white text-xs font-bold transition-all shadow-sm disabled:opacity-50 cute-shadow-glow"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#433C32]/60 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl p-6 bg-white border border-[#E3E0DE] shadow-2xl text-center">
            <div className="flex justify-end">
              <button
                onClick={() => setSelectedQrTable(null)}
                className="w-7 h-7 rounded-full bg-[#F0F2EF] hover:bg-[#E3E0DE] flex items-center justify-center text-[#5C5346] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Printable Table Card Badge */}
            <div className="my-4 p-6 rounded-2xl bg-[#F0F2EF] text-[#5C5346] border border-[#E3E0DE] flex flex-col items-center">
              <span className="text-[11px] font-bold tracking-wider uppercase text-[#7E7465] mb-1">
                {tenant?.restaurant.name}
              </span>
              <h2 className="text-xl font-extrabold text-[#5C5346] mb-4">{selectedQrTable.table_number}</h2>
              <div className="p-3.5 rounded-xl bg-white border border-[#E3E0DE] shadow-xs">
                <QRCodeSVG
                  value={`${getQrBaseUrl()}/menu/${selectedQrTable.qr_token}`}
                  size={180}
                  fgColor="#5C5346"
                  level="H"
                />
              </div>
              <div className="mt-3 px-3 py-1.5 rounded-xl bg-white text-[10px] font-mono text-[#5C5346] max-w-full truncate border border-[#E3E0DE] select-all font-semibold">
                {`${getQrBaseUrl()}/menu/${selectedQrTable.qr_token}`}
              </div>
              <span className="text-[11px] font-medium text-[#7E7465] mt-2">
                Scan with phone camera to view 3D menu & order 🍽️
              </span>
            </div>

            {/* Print & Cycle Actions */}
            <div className="flex items-center justify-center gap-2.5 mt-4">
              <button
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-sm cute-shadow-glow"
              >
                <Printer className="w-3.5 h-3.5" /> Print Badge
              </button>
              <button
                onClick={() => handleCycleQr(selectedQrTable)}
                className="px-3.5 py-2 rounded-xl bg-[#F0F2EF] hover:bg-[#E3E0DE] text-[#5C5346] font-semibold text-xs flex items-center gap-1.5 transition-colors border border-[#E3E0DE]"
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
