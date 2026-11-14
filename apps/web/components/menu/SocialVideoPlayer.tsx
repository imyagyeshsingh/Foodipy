"use client";

import { useState, useRef, useEffect } from "react";
import { Play, Pause, Volume2, VolumeX, ExternalLink, Loader2 } from "lucide-react";
import { InstagramIcon } from "@/components/icons/SocialIcons";

interface SocialVideoPlayerProps {
  platform: "INSTAGRAM_REEL" | "YOUTUBE_VIDEO" | "YOUTUBE_SHORTS";
  embedId: string;
  sourceUrl: string;
  dishName: string;
}

export default function SocialVideoPlayer({
  platform,
  embedId,
  sourceUrl,
  dishName,
}: SocialVideoPlayerProps) {
  const isInstagram = platform === "INSTAGRAM_REEL";
  const isYouTubeShorts = platform === "YOUTUBE_SHORTS";
  const isYouTube = platform === "YOUTUBE_VIDEO" || isYouTubeShorts;

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [isLoaded, setIsLoaded] = useState(false);

  // Send control command to YouTube iframe via postMessage
  const sendYouTubeCommand = (func: string, args: any[] = []) => {
    if (iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage(
        JSON.stringify({ event: "command", func, args }),
        "*"
      );
    }
  };

  const togglePlayPause = () => {
    if (isPaused) {
      sendYouTubeCommand("playVideo");
      setIsPaused(false);
    } else {
      sendYouTubeCommand("pauseVideo");
      setIsPaused(true);
    }
  };

  const toggleMute = () => {
    if (isMuted) {
      sendYouTubeCommand("unMute");
      setIsMuted(false);
    } else {
      sendYouTubeCommand("mute");
      setIsMuted(true);
    }
  };

  // Listen for YouTube player state updates
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      try {
        const data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
        if (data && data.event === "infoDelivery" && data.info) {
          if (data.info.playerState === 1) {
            setIsPaused(false);
          } else if (data.info.playerState === 2) {
            setIsPaused(true);
          }
          if (typeof data.info.muted === "boolean") {
            setIsMuted(data.info.muted);
          }
        }
      } catch {
        // ignore non-youtube postMessages
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  // --- YouTube Video & Shorts Player ---
  if (isYouTube) {
    const origin = typeof window !== "undefined" ? encodeURIComponent(window.location.origin) : "";
    // Parameters:
    // autoplay=1&mute=1: guarantees browser allows instant autoplay without user gesture block
    // controls=0: removes YouTube controls, branding, and watermarks
    // rel=0: no related video recommendations from external channels
    // modestbranding=1: hides YouTube logo
    // loop=1&playlist=${embedId}: loops video seamlessly without showing YouTube end screens
    // iv_load_policy=3: no annotations
    // playsinline=1: inline mobile playback
    // enablejsapi=1: enables custom Play/Pause/Mute postMessage commands
    const ytUrl = `https://www.youtube-nocookie.com/embed/${embedId}?autoplay=1&mute=1&controls=0&rel=0&modestbranding=1&iv_load_policy=3&showinfo=0&loop=1&playlist=${embedId}&playsinline=1&enablejsapi=1&fs=0&disablekb=1&origin=${origin}`;

    const isShorts = isYouTubeShorts;

    return (
      <div className="w-full flex flex-col items-center">
        {/* Video Frame Container */}
        <div
          className={`relative w-full overflow-hidden bg-black rounded-2xl shadow-xl border border-[#E3E0DE] group ${
            isShorts
              ? "aspect-[9/16] max-h-[380px] sm:max-h-[440px] max-w-[260px] sm:max-w-[300px]"
              : "aspect-video"
          }`}
        >
          {/* Loading Skeleton */}
          {!isLoaded && (
            <div className="absolute inset-0 bg-neutral-900 flex items-center justify-center text-white/50 z-0">
              <Loader2 className="w-6 h-6 animate-spin text-[#8C6057]" />
            </div>
          )}

          {/* YouTube IFrame - Cropped at top to remove YouTube channel name & header buttons */}
          <iframe
            ref={iframeRef}
            src={ytUrl}
            title={`Preparation video for ${dishName}`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            onLoad={() => {
              setIsLoaded(true);
              if (iframeRef.current?.contentWindow) {
                iframeRef.current.contentWindow.postMessage(
                  JSON.stringify({ event: "listening" }),
                  "*"
                );
              }
            }}
            className={`absolute left-0 w-full border-0 pointer-events-none transition-opacity duration-300 ${
              isLoaded ? "opacity-100" : "opacity-0"
            } ${
              isShorts
                ? "-top-10 h-[calc(100%+55px)]"
                : "-top-10 sm:-top-12 h-[calc(100%+50px)] sm:h-[calc(100%+60px)]"
            }`}
          />

          {/* Clickable Overlay for Tap-to-Play/Pause (Blocks clicks through to YouTube) */}
          <div
            onClick={togglePlayPause}
            className="absolute inset-0 z-10 cursor-pointer flex items-center justify-center"
            title={isPaused ? "Tap to Play" : "Tap to Pause"}
          >
            {isPaused && (
              <div className="w-14 h-14 rounded-full bg-black/75 backdrop-blur-md flex items-center justify-center text-white shadow-2xl transition-transform active:scale-90">
                <Play className="w-6 h-6 fill-white ml-0.5" />
              </div>
            )}
          </div>

          {/* Minimal Controls Bar: Only Play/Pause & Sound Toggle */}
          <div className="absolute bottom-2.5 left-2.5 right-2.5 z-20 flex items-center justify-between pointer-events-none">
            {/* Play / Pause Control */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                togglePlayPause();
              }}
              className="pointer-events-auto px-3 py-1.5 rounded-full bg-black/75 backdrop-blur-md hover:bg-black/90 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg active:scale-95 transition-all"
              aria-label={isPaused ? "Play" : "Pause"}
            >
              {isPaused ? (
                <>
                  <Play className="w-3.5 h-3.5 fill-white" />
                  <span>Play</span>
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5 fill-white" />
                  <span>Pause</span>
                </>
              )}
            </button>

            {/* Mute / Unmute Control */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleMute();
              }}
              className="pointer-events-auto px-3 py-1.5 rounded-full bg-black/75 backdrop-blur-md hover:bg-black/90 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg active:scale-95 transition-all"
              aria-label={isMuted ? "Unmute" : "Mute"}
            >
              {isMuted ? (
                <>
                  <VolumeX className="w-3.5 h-3.5 text-amber-300" />
                  <span>Unmute</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Sound On</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- Instagram Reel Player ---
  if (isInstagram) {
    const instagramAppUrl = `https://www.instagram.com/reel/${embedId}/`;

    return (
      <div className="w-full flex flex-col items-center">
        {/* Instagram Reel Container (Cropped header & footer to hide login banner and account bar) */}
        <div className="relative w-full aspect-[9/15] max-h-[380px] sm:max-h-[440px] max-w-[280px] sm:max-w-[320px] rounded-2xl overflow-hidden bg-black border border-[#E3E0DE] shadow-xl">
          {!isLoaded && (
            <div className="absolute inset-0 bg-neutral-900 flex items-center justify-center text-white/50 z-0">
              <Loader2 className="w-6 h-6 animate-spin text-[#8C6057]" />
            </div>
          )}

          <iframe
            src={`https://www.instagram.com/reel/${embedId}/embed/`}
            title={`Instagram Reel for ${dishName}`}
            sandbox="allow-scripts allow-same-origin allow-presentation"
            allowTransparency
            allow="encrypted-media; autoplay"
            onLoad={() => setIsLoaded(true)}
            className={`absolute -top-[54px] left-0 w-full h-[calc(100%+115px)] border-0 transition-opacity duration-300 ${
              isLoaded ? "opacity-100" : "opacity-0"
            }`}
          />
        </div>

        {/* Dedicated Button below: Open in Instagram App */}
        <a
          href={instagramAppUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full max-w-[280px] sm:max-w-[320px] mt-2.5 py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#833AB4] via-[#FD1D1D] to-[#F77737] hover:opacity-95 active:scale-[0.98] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition-all"
        >
          <InstagramIcon className="w-4 h-4 text-white shrink-0" />
          <span>Open in Instagram App</span>
          <ExternalLink className="w-3.5 h-3.5 text-white/80 shrink-0" />
        </a>
      </div>
    );
  }

  return null;
}
