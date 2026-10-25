"use client";

import React, { useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
import {
  ChefHat,
  Flame,
  CheckCircle2,
  Clock,
  X,
  ExternalLink,
  Bell,
  Volume2,
  Trash2,
  Sparkles,
  ChevronDown,
  Pin,
} from "lucide-react";
import { api, OrderDetail } from "@/lib/api";
import { useWebSocket, playNotificationChime } from "@/lib/useWebSocket";

interface FloatingKitchenPopupProps {
  orderToken?: string | null;
  tableNumber?: string | null;
  restaurantName?: string | null;
  onDismiss?: () => void;
}

export default function FloatingKitchenPopup({
  orderToken,
  tableNumber,
  restaurantName,
  onDismiss,
}: FloatingKitchenPopupProps) {
  const [activeToken, setActiveToken] = useState<string | null>(orderToken || null);
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [isDismissed, setIsDismissed] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  // Dragging & Position State
  const [position, setPosition] = useState<{ x: number; y: number }>({ x: 20, y: 120 });
  const [isDragging, setIsDragging] = useState(false);
  const [isNearRemoveZone, setIsNearRemoveZone] = useState(false);
  const dragStartRef = useRef<{ startX: number; startY: number; origX: number; origY: number; hasMoved: boolean }>({
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
    hasMoved: false,
  });

  // Countdown State
  const [targetPrepMinutes, setTargetPrepMinutes] = useState<number>(10);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(600);
  const [initialTotalSeconds, setInitialTotalSeconds] = useState<number>(600);

  // Canvas & Picture-in-Picture for Sticky on Phone's Home Screen
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isHomeScreenStickyActive, setIsHomeScreenStickyActive] = useState(false);

  // Notification Permission State
  const [notificationPermission, setNotificationPermission] = useState<string>("default");

  // 1. Resolve active order token (prop or localStorage)
  useEffect(() => {
    if (orderToken) {
      setActiveToken(orderToken);
      return;
    }
    if (typeof window !== "undefined") {
      const lastToken = localStorage.getItem("last_active_order_token");
      if (lastToken) {
        setActiveToken(lastToken);
      }
    }
  }, [orderToken]);

  // Initial position at right side of screen
  useEffect(() => {
    if (typeof window !== "undefined") {
      const defaultX = Math.max(16, window.innerWidth - 92);
      const defaultY = Math.max(100, Math.min(window.innerHeight - 180, 260));
      setPosition({ x: defaultX, y: defaultY });
    }
  }, []);

  // Request Notification permission for lock-screen alerts
  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setNotificationPermission(Notification.permission);
      if (Notification.permission === "default") {
        Notification.requestPermission().then((perm) => {
          setNotificationPermission(perm);
        }).catch(() => {});
      }
    }
  }, []);

  // 2. Fetch order details
  const fetchOrderDetails = useCallback(async () => {
    if (!activeToken) return;
    try {
      const data = await api.getPublicOrder(activeToken);
      setOrder(data);

      // Extract prep time set by kitchen
      extractKitchenPrepTime(data);
    } catch (err) {
      // Order may not be found or connection issue
    }
  }, [activeToken]);

  useEffect(() => {
    if (!activeToken) return;
    fetchOrderDetails();
    const pollInterval = setInterval(fetchOrderDetails, 10000);
    return () => clearInterval(pollInterval);
  }, [activeToken, fetchOrderDetails]);

  // Extract prep time set by kitchen (from status history reason e.g. "PREP_TIME:15")
  const extractKitchenPrepTime = (ord: OrderDetail) => {
    let prepMins = 10; // Default fallback

    // 1. Check status history for kitchen-specified reason "PREP_TIME:X"
    if (ord.status_history && ord.status_history.length > 0) {
      for (const sh of [...ord.status_history].reverse()) {
        if (sh.reason && sh.reason.includes("PREP_TIME:")) {
          const match = sh.reason.match(/PREP_TIME:(\d+)/);
          if (match && match[1]) {
            prepMins = parseInt(match[1], 10);
            break;
          }
        }
      }
    }

    setTargetPrepMinutes(prepMins);

    // Calculate remaining seconds
    const createdAtTime = new Date(ord.created_at).getTime();
    const totalSecs = prepMins * 60;
    setInitialTotalSeconds(totalSecs);

    if (ord.status === "READY" || ord.status === "SERVED" || ord.status === "COMPLETED") {
      setRemainingSeconds(0);
    } else {
      const elapsedSecs = Math.max(0, Math.floor((Date.now() - createdAtTime) / 1000));
      const leftSecs = Math.max(0, totalSecs - elapsedSecs);
      setRemainingSeconds(leftSecs);
    }
  };

  // 3. Countdown Timer Interval
  useEffect(() => {
    if (!order) return;
    if (order.status === "READY" || order.status === "SERVED" || order.status === "COMPLETED") {
      setRemainingSeconds(0);
      return;
    }

    const timer = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [order?.status]);

  // 4. WebSocket for real-time kitchen updates
  const wsUrl = activeToken
    ? `ws://${typeof window !== "undefined" ? window.location.hostname : "127.0.0.1"}:8001/ws/orders/${activeToken}`
    : null;

  useWebSocket(wsUrl, {
    onMessage: (event, data) => {
      if (event === "ORDER_STATUS_UPDATED") {
        setOrder(data);
        extractKitchenPrepTime(data);
        playNotificationChime();

        // If customer had dismissed, bring back on major status update (Cooking, Ready)
        if (data.status === "PREPARING" || data.status === "READY") {
          setIsDismissed(false);
        }

        // Trigger phone lock-screen / background notification if phone is locked/closed
        sendBackgroundNotification(data);
      }
    },
  });

  // 5. Phone Close / Screen Lock Listener
  // When customer closes phone or locks screen (document.visibilityState === "hidden")
  const sendBackgroundNotification = useCallback(
    (orderData: OrderDetail) => {
      // Set document title so it flashes on mobile tabs/browser
      if (typeof document !== "undefined") {
        const minsLeft = Math.ceil(remainingSeconds / 60);
        document.title = `⏱️ ${minsLeft}m left • Kitchen Update!`;
      }

      if ("Notification" in window && Notification.permission === "granted") {
        let title = `🍳 Kitchen Update: Order #${orderData.order_code}`;
        let body = `Chef is preparing your food! ~${Math.ceil(remainingSeconds / 60)} mins remaining.`;

        if (orderData.status === "ACCEPTED") {
          body = "Kitchen acknowledged your order! Prep started.";
        } else if (orderData.status === "PREPARING") {
          body = `🔥 Food is now on the stove/oven! Ready in ~${Math.ceil(remainingSeconds / 60)} mins.`;
        } else if (orderData.status === "READY") {
          title = `🎉 Food Ready! Table ${orderData.table_number || ""}`;
          body = "Your dishes are hot & plated! Serving to your table now.";
        } else if (orderData.status === "SERVED") {
          title = `✨ Served! Enjoy your meal`;
          body = "All items have been delivered to your table. Enjoy!";
        }

        try {
          new Notification(title, {
            body,
            icon: "/favicon.ico",
            badge: "/favicon.ico",
            tag: `kitchen-status-${orderData.id}`,
          });
        } catch (e) {
          // Fallback if browser restricted
        }
      }
    },
    [remainingSeconds]
  );

  // Monitor visibility changes (when user locks/closes their phone or goes to home screen)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden" && order) {
        // Customer just locked their phone or minimized the app to home screen
        sendBackgroundNotification(order);

        // Attempt automatic Picture-in-Picture sticky window on phone's home screen
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (video && canvas && !document.pictureInPictureElement) {
          if (!video.srcObject && (canvas as any).captureStream) {
            video.srcObject = (canvas as any).captureStream(30);
          }
          video.play().then(() => {
            if ((video as any).requestPictureInPicture) {
              (video as any).requestPictureInPicture().catch(() => {});
            }
          }).catch(() => {});
        }
      } else if (document.visibilityState === "visible") {
        // Phone reopened, restore title
        if (typeof document !== "undefined") {
          document.title = "Finix Restaurant Menu & Ordering";
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [order, sendBackgroundNotification]);

  // 6. Universal Drag Handlers (Pointer Events)
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Prevent dragging if clicked the close button directly
    if ((e.target as HTMLElement).closest(".no-drag")) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: position.x,
      origY: position.y,
      hasMoved: false,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;

    const deltaX = e.clientX - dragStartRef.current.startX;
    const deltaY = e.clientY - dragStartRef.current.startY;

    if (Math.hypot(deltaX, deltaY) > 6) {
      dragStartRef.current.hasMoved = true;
    }

    const bubbleWidth = 76;
    const bubbleHeight = 76;
    const maxX = Math.max(10, window.innerWidth - bubbleWidth - 10);
    const maxY = Math.max(10, window.innerHeight - bubbleHeight - 10);

    const newX = Math.min(Math.max(10, dragStartRef.current.origX + deltaX), maxX);
    const newY = Math.min(Math.max(10, dragStartRef.current.origY + deltaY), maxY);

    setPosition({ x: newX, y: newY });

    // Check if near bottom center remove zone (within bottom 90px & center 120px)
    const isNearBottom = newY > window.innerHeight - 130;
    const isNearCenterX = Math.abs(newX - (window.innerWidth / 2 - bubbleWidth / 2)) < 70;
    setIsNearRemoveZone(isNearBottom && isNearCenterX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setIsDragging(false);

    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}

    // 1. If dropped in remove zone -> dismiss
    if (isNearRemoveZone) {
      setIsDismissed(true);
      setIsNearRemoveZone(false);
      if (onDismiss) onDismiss();
      return;
    }

    // 2. If it was a quick tap/click without dragging -> Toggle Expanded
    if (!dragStartRef.current.hasMoved) {
      setIsExpanded((prev) => !prev);
      return;
    }

    // 3. Magnetic snap to closest edge (left or right)
    const screenWidth = window.innerWidth;
    const bubbleWidth = 76;
    const snapToRight = position.x > screenWidth / 2 - bubbleWidth / 2;
    const finalX = snapToRight ? screenWidth - bubbleWidth - 12 : 12;

    setPosition((prev) => ({
      ...prev,
      x: finalX,
    }));
  };

  // Formatting Countdown
  const mins = Math.floor(remainingSeconds / 60);
  const secs = remainingSeconds % 60;
  const timeString = `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;

  // SVG circular progress calculation
  const radius = 32;
  const circumference = 2 * Math.PI * radius; // ~201.06
  const progressRatio = initialTotalSeconds > 0 ? remainingSeconds / initialTotalSeconds : 0;
  const strokeDashoffset = circumference * (1 - progressRatio);

  // Status Presentation Info
  const isCooking = order?.status === "PREPARING";
  const isReady = order?.status === "READY";
  const isServed = order?.status === "SERVED" || order?.status === "COMPLETED";

  let statusBadgeText = "Placed";
  let statusEmoji = "👨‍🍳";
  let ringColor = "#D9EAD6"; // Soft Mint

  if (isCooking) {
    statusBadgeText = "Cooking";
    statusEmoji = "🔥";
    ringColor = "#8C6057"; // Terracotta
  } else if (isReady) {
    statusBadgeText = "Ready!";
    statusEmoji = "🎉";
    ringColor = "#3D6B35"; // Forest Green
  } else if (isServed) {
    statusBadgeText = "Served";
    statusEmoji = "✨";
    ringColor = "#D9EAD6";
  }

  // Draw circular tracker on hidden canvas for Picture-in-Picture stream
  const drawPiPCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;

    ctx.clearRect(0, 0, w, h);

    // Circular background
    ctx.beginPath();
    ctx.arc(cx, cy, cx - 10, 0, 2 * Math.PI);
    ctx.fillStyle = "#5C5346";
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#FFFFFF";
    ctx.stroke();

    // Track ring
    const rad = cx - 22;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, 2 * Math.PI);
    ctx.lineWidth = 8;
    ctx.strokeStyle = "rgba(227, 224, 222, 0.25)";
    ctx.stroke();

    // Progress ring
    const progress = initialTotalSeconds > 0 ? remainingSeconds / initialTotalSeconds : 0;
    const startAngle = -0.5 * Math.PI;
    const endAngle = startAngle + (1 - progress) * 2 * Math.PI;

    ctx.beginPath();
    ctx.arc(cx, cy, rad, startAngle, endAngle);
    ctx.lineWidth = 8;
    ctx.strokeStyle = ringColor;
    ctx.lineCap = "round";
    ctx.stroke();

    // Text & Emoji
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Status Emoji
    ctx.font = "38px system-ui, Apple Color Emoji";
    ctx.fillText(statusEmoji, cx, cy - 42);

    // Live Countdown
    ctx.font = "bold 42px monospace";
    ctx.fillStyle = "#D9EAD6";
    ctx.fillText(isReady ? "READY" : isServed ? "DONE" : timeString, cx, cy + 6);

    // Status Label
    ctx.font = "bold 18px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
    ctx.fillText(statusBadgeText.toUpperCase(), cx, cy + 44);

    // Table info
    ctx.font = "14px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = "#E3E0DE";
    ctx.fillText(order?.table_number || "Table T1", cx, cy + 70);
  }, [initialTotalSeconds, remainingSeconds, ringColor, statusEmoji, isReady, isServed, timeString, statusBadgeText, order?.table_number]);

  useEffect(() => {
    if (order) {
      drawPiPCanvas();
    }
  }, [drawPiPCanvas, order]);

  // Activate / Toggle Picture-in-Picture Home Screen Sticky mode
  const toggleHomeScreenSticky = async () => {
    try {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!canvas || !video) return;

      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
        setIsHomeScreenStickyActive(false);
        return;
      }

      drawPiPCanvas();
      if (!video.srcObject && (canvas as any).captureStream) {
        video.srcObject = (canvas as any).captureStream(30);
      }

      await video.play().catch(() => {});
      if ((video as any).requestPictureInPicture) {
        await (video as any).requestPictureInPicture();
        setIsHomeScreenStickyActive(true);
      }
    } catch (err) {
      console.warn("Home screen sticky notice:", err);
    }
  };

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const onLeave = () => setIsHomeScreenStickyActive(false);
    video.addEventListener("leavepictureinpicture", onLeave);
    return () => video.removeEventListener("leavepictureinpicture", onLeave);
  }, []);

  // Conditional early return ONLY AFTER ALL HOOKS
  if (!order || isDismissed) {
    // If dismissed, render a small discreet pill on the side so customer can restore it if wanted
    if (order && isDismissed && (order.status === "ACCEPTED" || order.status === "PREPARING" || order.status === "READY")) {
      return (
        <button
          onClick={() => setIsDismissed(false)}
          className="fixed bottom-24 right-3 z-40 px-3 py-1.5 rounded-full bg-[#5C5346]/90 backdrop-blur-md text-white text-[11px] font-bold flex items-center gap-1.5 shadow-lg border border-[#D9EAD6]/40 hover:scale-105 active:scale-95 transition-all cursor-pointer"
          title="Restore Kitchen Timer"
        >
          <span className="w-2 h-2 rounded-full bg-[#D9EAD6] animate-pulse" />
          <span>Kitchen: {Math.ceil(remainingSeconds / 60)}m left</span>
        </button>
      );
    }
    return null;
  }

  return (
    <>
      {/* Messenger-style Bottom Drag-to-Remove Drop Zone */}
      {isDragging && (
        <div
          className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center justify-center transition-all duration-200 pointer-events-none ${
            isNearRemoveZone ? "scale-115 text-red-500" : "scale-100 text-[#7E7465]"
          }`}
        >
          <div
            className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors border shadow-lg ${
              isNearRemoveZone
                ? "bg-red-500 text-white border-red-600 scale-110"
                : "bg-white/90 text-[#7E7465] border-[#E3E0DE]"
            }`}
          >
            <X className="w-6 h-6 stroke-[2.5]" />
          </div>
          <span className="text-[10px] font-bold mt-1 bg-black/60 text-white px-2 py-0.5 rounded-full">
            Drag here to remove
          </span>
        </div>
      )}

      {/* Floating Movable Round Circle Popup */}
      <div
        id="floating-kitchen-bubble"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        style={{
          transform: `translate3d(${position.x}px, ${position.y}px, 0)`,
          touchAction: "none",
        }}
        className={`fixed top-0 left-0 z-50 select-none cursor-grab active:cursor-grabbing transition-shadow ${
          isDragging ? "opacity-90 scale-105" : "transition-transform duration-300"
        }`}
      >
        {/* Main Round Circle Shape */}
        <div className="relative w-[76px] h-[76px] rounded-full bg-[#5C5346] text-white shadow-2xl border-2 border-white/80 flex flex-col items-center justify-center p-1 group">
          {/* Circular Countdown Progress SVG Ring */}
          <svg className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none rounded-full">
            <circle
              cx="38"
              cy="38"
              r={radius}
              stroke="#E3E0DE"
              strokeWidth="3.5"
              strokeOpacity="0.25"
              fill="none"
            />
            <circle
              cx="38"
              cy="38"
              r={radius}
              stroke={ringColor}
              strokeWidth="3.5"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              fill="none"
              className="transition-all duration-1000 ease-linear"
            />
          </svg>

          {/* Quick Pin to Home Screen Button on top-left */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              toggleHomeScreenSticky();
            }}
            className={`no-drag z-20 absolute -top-1 -left-1 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shadow-md transition-transform hover:scale-110 active:scale-90 border border-white cursor-pointer pointer-events-auto ${
              isHomeScreenStickyActive ? "bg-[#3D6B35] text-white" : "bg-[#5C5346] text-[#D9EAD6]"
            }`}
            title="Make sticky on phone home screen"
          >
            📌
          </button>

          {/* Quick Remove 'X' Button on top-right */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              setIsDismissed(true);
              if (onDismiss) onDismiss();
            }}
            className="no-drag z-20 absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[#8C6057] hover:bg-[#6E463E] text-white flex items-center justify-center text-[10px] font-bold shadow-md transition-transform hover:scale-110 active:scale-90 border border-white cursor-pointer pointer-events-auto"
            title="Remove popup"
          >
            ✕
          </button>

          {/* Inside Circle: Emoji / Status */}
          <span className="text-sm leading-none mt-0.5 animate-pulse">{statusEmoji}</span>

          {/* Inside Circle: Countdown Time Display */}
          <span className="text-[12px] font-extrabold tracking-tight font-mono text-[#D9EAD6] mt-0.5">
            {isReady ? "READY" : isServed ? "DONE" : timeString}
          </span>

          {/* Inside Circle: Short Status Word */}
          <span className="text-[9px] font-bold text-white/80 leading-none uppercase tracking-wider">
            {statusBadgeText}
          </span>
        </div>

        {/* Small Tooltip / Hint */}
        {!isDragging && !isExpanded && (
          <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap bg-black/75 text-[9px] text-white px-2 py-0.5 rounded-full pointer-events-none opacity-80 font-medium">
            Tap to open
          </div>
        )}
      </div>

      {/* Expanded Interactive Kitchen Status Card */}
      {isExpanded && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setIsExpanded(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-[#F0F2EF] border border-[#E3E0DE] p-5 shadow-2xl cute-shadow-glow space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#E3E0DE] pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-[#8C6057] text-white flex items-center justify-center shadow-xs">
                  <ChefHat className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-[#5C5346]">Live Kitchen Tracker</h3>
                  <p className="text-[10px] text-[#7E7465]">
                    Order #{order.order_code} &bull; {order.table_number || "Table T1"}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsExpanded(false)}
                className="w-7 h-7 rounded-full bg-white hover:bg-[#E3E0DE] text-[#5C5346] flex items-center justify-center transition-colors text-xs font-bold shadow-xs cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Countdown Banner */}
            <div className="p-4 rounded-2xl bg-white border border-[#E3E0DE] text-center space-y-1.5 cute-shadow-sm">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#D9EAD6] text-[10px] font-bold text-[#375333]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#3D6B35] animate-ping" />
                {statusBadgeText} in Kitchen
              </span>

              <div className="text-3xl font-black font-mono text-[#8C6057] tracking-tight py-1">
                {isReady ? "Ready to Serve! 🎉" : isServed ? "Delivered ✨" : timeString}
              </div>

              <p className="text-[11px] text-[#7E7465] leading-relaxed">
                {isReady
                  ? "Your dishes have been plated by our chef and are arriving at your table right now!"
                  : isCooking
                  ? `Chef is freshly cooking your order. Est. prep time set to ${targetPrepMinutes} mins.`
                  : "Kitchen acknowledged your order. Preparing ingredients now."}
              </p>

              {/* Progress bar */}
              <div className="w-full bg-[#E3E0DE] rounded-full h-1.5 overflow-hidden mt-2">
                <div
                  className="bg-[#8C6057] h-full transition-all duration-1000 rounded-full"
                  style={{ width: `${Math.min(100, Math.max(5, (1 - progressRatio) * 100))}%` }}
                />
              </div>
            </div>

            {/* Dishes Summary */}
            <div className="space-y-1.5 max-h-32 overflow-y-auto no-scrollbar">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#7E7465]">
                Order Items ({order.items.length})
              </span>
              <div className="space-y-1">
                {order.items.map((it, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between text-xs px-3 py-2 rounded-xl bg-white border border-[#E3E0DE]/70"
                  >
                    <span className="font-semibold text-[#5C5346] truncate max-w-[200px]">
                      {it.quantity}x {it.item_name_snapshot}
                    </span>
                    <span className="text-[11px] font-bold text-[#8C6057]">
                      {it.unit_price_snapshot_minor ? `₹${(it.unit_price_snapshot_minor / 100).toFixed(0)}` : ""}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Lock Screen Notification Status Banner */}
            <div className="p-2.5 rounded-xl bg-[#D9EAD6]/50 border border-[#D9EAD6] flex items-center justify-between text-[11px]">
              <span className="flex items-center gap-1.5 text-[#375333] font-medium">
                <Bell className="w-3.5 h-3.5 text-[#3D6B35]" />
                {notificationPermission === "granted"
                  ? "Lock-screen alerts enabled on phone close"
                  : "Enable notifications for phone close alerts"}
              </span>
              {notificationPermission !== "granted" && (
                <button
                  onClick={() => {
                    if ("Notification" in window) {
                      Notification.requestPermission().then((p) => setNotificationPermission(p));
                    }
                  }}
                  className="px-2 py-0.5 rounded-md bg-[#3D6B35] text-white text-[10px] font-bold cursor-pointer"
                >
                  Enable
                </button>
              )}
            </div>

            {/* Sticky on Phone Home Screen Banner & Button */}
            <div className="p-3 rounded-2xl bg-white border border-[#E3E0DE] space-y-1.5 cute-shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm">📌</span>
                  <div>
                    <span className="text-xs font-bold text-[#5C5346] block leading-tight">
                      Float on Phone Home Screen
                    </span>
                    <span className="text-[10px] text-[#7E7465]">
                      Stays on screen when you close the app
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  id="btn-sticky-homescreen"
                  onClick={toggleHomeScreenSticky}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer active:scale-95 ${
                    isHomeScreenStickyActive
                      ? "bg-[#3D6B35] text-white"
                      : "bg-[#8C6057] hover:bg-[#785149] text-white"
                  }`}
                >
                  <span>{isHomeScreenStickyActive ? "✓ Active on Screen" : "Make Sticky 🚀"}</span>
                </button>
              </div>
              <p className="text-[10px] text-[#7E7465] leading-relaxed">
                Swiping to your home screen or opening other apps keeps this round countdown popup floating stickily over your phone screen!
              </p>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2 pt-1">
              <Link
                href={`/orders/${order.public_order_token}`}
                className="flex-1 py-2.5 rounded-xl bg-[#8C6057] hover:bg-[#785149] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-xs"
              >
                <span>Full Order Details</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
              <button
                onClick={() => {
                  setIsExpanded(false);
                  setIsDismissed(true);
                  if (onDismiss) onDismiss();
                }}
                className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#E3E0DE] text-[#5C5346] text-xs font-semibold border border-[#E3E0DE] cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hidden Canvas & Video for Universal Home-Screen Picture-in-Picture Stream */}
      <canvas
        ref={canvasRef}
        width={300}
        height={300}
        style={{ display: "none" }}
      />
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        style={{ display: "none" }}
      />
    </>
  );
}
