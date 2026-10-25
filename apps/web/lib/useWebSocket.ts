"use client";

import { useEffect, useRef, useState, useCallback } from "react";

export type WebSocketStatus = "CONNECTING" | "CONNECTED" | "DISCONNECTED";

interface UseWebSocketOptions {
  onMessage?: (event: string, data: any) => void;
  onOpen?: () => void;
  onClose?: () => void;
  onError?: (err: Event) => void;
  autoReconnect?: boolean;
}

export function useWebSocket(url: string | null, options: UseWebSocketOptions = {}) {
  const [status, setStatus] = useState<WebSocketStatus>("DISCONNECTED");
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const heartbeatIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const connect = useCallback(() => {
    if (!url) return;

    setStatus("CONNECTING");

    try {
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        setStatus("CONNECTED");
        optionsRef.current.onOpen?.();

        // Start heartbeat ping
        if (heartbeatIntervalRef.current) clearInterval(heartbeatIntervalRef.current);
        heartbeatIntervalRef.current = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send("ping");
          }
        }, 20000);
      };

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (payload?.event) {
            optionsRef.current.onMessage?.(payload.event, payload.data);
          }
        } catch {
          // Non-JSON ping/pong or plain text
        }
      };

      ws.onclose = () => {
        setStatus("DISCONNECTED");
        if (heartbeatIntervalRef.current) clearInterval(heartbeatIntervalRef.current);
        optionsRef.current.onClose?.();

        if (optionsRef.current.autoReconnect !== false) {
          if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
          reconnectTimeoutRef.current = setTimeout(() => {
            connect();
          }, 2500);
        }
      };

      ws.onerror = (err) => {
        optionsRef.current.onError?.(err);
      };
    } catch (err) {
      console.warn("WebSocket connection attempt failed:", err);
      setStatus("DISCONNECTED");
    }
  }, [url]);

  useEffect(() => {
    connect();

    return () => {
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
      if (heartbeatIntervalRef.current) clearInterval(heartbeatIntervalRef.current);
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [connect]);

  const sendMessage = useCallback((msg: any) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(typeof msg === "string" ? msg : JSON.stringify(msg));
    }
  }, []);

  return { status, sendMessage };
}

/**
 * Web Audio API synthesized notification bell
 * No external mp3 asset required; works instantly on all modern browsers
 */
export function playNotificationChime() {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    // Pleasant dual-frequency culinary bell (A5 to C#6)
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1108.73, ctx.currentTime + 0.1);

    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 0.85);
  } catch {
    // AudioContext blocked by browser autoplay policy before user interaction
  }
}
