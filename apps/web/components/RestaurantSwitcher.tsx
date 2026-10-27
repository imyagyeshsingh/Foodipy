"use client";

import { useEffect, useState, useRef } from "react";
import { ChefHat, ChevronDown, Check, Store, LogOut } from "lucide-react";
import { api, RestaurantMeResponse } from "@/lib/api";

interface RestaurantSwitcherProps {
  currentRestaurantId?: string;
  onSelectRestaurant: (restaurantId: string) => void;
  userId?: string;
}

export function RestaurantSwitcher({
  currentRestaurantId,
  onSelectRestaurant,
  userId,
}: RestaurantSwitcherProps) {
  const effectiveUserId =
    userId ||
    (typeof window !== "undefined" ? localStorage.getItem("auth_user_id") || undefined : undefined);
  const [restaurants, setRestaurants] = useState<RestaurantMeResponse[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);

  const handleLogout = () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("auth_token");
      localStorage.removeItem("auth_user_id");
      localStorage.removeItem("active_restaurant_id");
      localStorage.removeItem("active_restaurant_name");
      localStorage.removeItem("active_restaurant_slug");
      localStorage.removeItem("active_restaurant_pin");
      sessionStorage.clear();
      window.location.href = "/login";
    }
  };

  const loadRestaurants = async () => {
    if (!effectiveUserId) return;
    try {
      setLoading(true);
      const list = await api.getMyRestaurants(effectiveUserId);
      setRestaurants(list);
    } catch (err) {
      console.warn("Failed to load user restaurants:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRestaurants();
  }, [effectiveUserId]);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const active =
    restaurants.find((r) => r.restaurant.id === currentRestaurantId) ||
    restaurants[0] ||
    null;

  // Single restaurant display (Standard for independent cafe owners)
  if (restaurants.length <= 1) {
    return (
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-white border border-[#E3E0DE] shadow-xs">
          <div className="w-6 h-6 rounded-lg bg-[#D9EAD6] border border-[#D9EAD6] flex items-center justify-center text-[#5C5346]">
            <ChefHat className="w-3.5 h-3.5 stroke-[2.2]" />
          </div>
          <div className="max-w-[130px] sm:max-w-[180px] truncate">
            <span className="font-bold text-xs text-[#5C5346] block truncate">
              {active ? active.restaurant.name : "Your Cafe"}
            </span>
            <span className="text-[10px] text-[#7E7465] font-semibold block truncate">
              {active ? `${active.restaurant.currency} • ${active.role}` : "Verified Owner"}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          title="Log out of cafe"
          className="p-2 rounded-xl bg-white hover:bg-[#F0F2EF] text-[#7E7465] hover:text-[#8C6057] border border-[#E3E0DE] transition-colors"
        >
          <LogOut className="w-4 h-4 stroke-[2.2]" />
        </button>
      </div>
    );
  }

  // Multi-branch switcher (only shown if a single owner owns multiple cafes)
  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2.5 px-3.5 py-1.5 rounded-xl bg-white border border-[#E3E0DE] hover:border-[#8C6057]/50 hover:bg-[#F0F2EF] text-left transition-all shadow-xs group"
      >
        <div className="w-6 h-6 rounded-lg bg-[#D9EAD6] border border-[#D9EAD6] flex items-center justify-center text-[#5C5346]">
          <ChefHat className="w-3.5 h-3.5 stroke-[2.2]" />
        </div>
        <div className="max-w-[140px] sm:max-w-[180px] truncate">
          <span className="font-bold text-xs text-[#5C5346] block truncate">
            {active ? active.restaurant.name : "Select Branch"}
          </span>
          <span className="text-[10px] text-[#7E7465] font-semibold block truncate">
            {active ? `${active.restaurant.currency} • ${active.role}` : "Your Branches"}
          </span>
        </div>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[#7E7465] transition-transform ${
            isOpen ? "rotate-180 text-[#5C5346]" : ""
          }`}
        />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute left-0 mt-2 w-72 rounded-2xl bg-white border border-[#E3E0DE] shadow-xl z-50 overflow-hidden animate-fadeIn">
          <div className="p-3 border-b border-[#E3E0DE] flex items-center justify-between bg-[#F0F2EF]/50">
            <span className="text-[11px] font-bold text-[#7E7465] uppercase tracking-wider">
              Your Branches ({restaurants.length})
            </span>
          </div>

          <div className="max-h-60 overflow-y-auto p-1.5 space-y-1">
            {restaurants.map((item) => {
              const isSelected = item.restaurant.id === active?.restaurant?.id;
              return (
                <button
                  key={item.restaurant.id}
                  type="button"
                  onClick={() => {
                    if (typeof window !== "undefined") {
                      localStorage.setItem("active_restaurant_id", item.restaurant.id);
                      localStorage.setItem("active_restaurant_name", item.restaurant.name);
                      localStorage.setItem("active_restaurant_slug", item.restaurant.slug);
                    }
                    onSelectRestaurant(item.restaurant.id);
                    setIsOpen(false);
                  }}
                  className={`w-full flex items-center justify-between p-2.5 rounded-xl text-left transition-all ${
                    isSelected
                      ? "bg-[#F0F2EF] text-[#5C5346] font-bold"
                      : "hover:bg-[#F0F2EF]/60 text-[#7E7465]"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs ${
                        isSelected
                          ? "bg-[#8C6057] text-white font-bold"
                          : "bg-[#F0F2EF] text-[#5C5346]"
                      }`}
                    >
                      <Store className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <span className="font-bold text-xs block truncate text-[#5C5346]">
                        {item.restaurant.name}
                      </span>
                      <span className="text-[10px] text-[#7E7465] block truncate">
                        /{item.restaurant.slug} &bull; {item.restaurant.currency}
                      </span>
                    </div>
                  </div>
                  {isSelected && (
                    <Check className="w-4 h-4 text-[#8C6057] flex-shrink-0 ml-2" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Logout Option */}
          <div className="p-2 border-t border-[#E3E0DE] bg-[#F0F2EF]/60">
            <button
              type="button"
              onClick={handleLogout}
              className="w-full py-2 px-3 rounded-xl text-[#7E7465] hover:text-[#8C6057] text-xs font-semibold flex items-center justify-center gap-1.5 transition-all hover:bg-rose-50"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Log Out of Cafe</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
