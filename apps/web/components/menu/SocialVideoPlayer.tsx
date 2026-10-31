"use client";

import { useState } from "react";
import { Play, ExternalLink, Sparkles } from "lucide-react";
import { InstagramIcon, YoutubeIcon } from "@/components/icons/SocialIcons";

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
  const [isPlaying, setIsPlaying] = useState(false);

  const isInstagram = platform === "INSTAGRAM_REEL";
  const isYouTube = platform === "YOUTUBE_VIDEO" || platform === "YOUTUBE_SHORTS";

  // When user clicks Play, show the responsive embed iframe
  if (isPlaying) {
    if (isYouTube) {
      return (
        <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-black border border-white/10 shadow-2xl">
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${embedId}?autoplay=1&rel=0&modestbranding=1`}
            title={`Preparation video for ${dishName}`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="w-full h-full border-0"
          />
        </div>
      );
    }

    if (isInstagram) {
      return (
        <div className="relative w-full aspect-[9/16] max-h-[380px] sm:max-h-[460px] mx-auto rounded-2xl overflow-hidden bg-black border border-white/10 shadow-2xl flex flex-col items-center">
          <iframe
            src={`https://www.instagram.com/reel/${embedId}/embed/`}
            title={`Instagram Reel for ${dishName}`}
            allowTransparency
            allow="encrypted-media"
            className="w-full h-full border-0"
          />
        </div>
      );
    }
  }

  // Pre-play On-Demand Card (Fast load, zero third-party scripts loaded up front)
  return (
    <div className="relative w-full h-48 sm:h-64 rounded-2xl overflow-hidden bg-gradient-to-br from-slate-900 via-[#101726] to-slate-950 border border-white/10 flex flex-col items-center justify-center p-4 sm:p-6 text-center group">
      {/* Decorative background glow */}
      <div className={`absolute inset-0 opacity-15 blur-2xl pointer-events-none ${isInstagram ? "bg-gradient-to-tr from-pink-600 to-amber-500" : "bg-red-600"}`} />

      {/* Platform Badge */}
      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-semibold mb-4 text-slate-300">
        {isInstagram ? (
          <>
            <InstagramIcon className="w-3.5 h-3.5 text-pink-400" />
            <span>Instagram Reel</span>
          </>
        ) : (
          <>
            <YoutubeIcon className="w-3.5 h-3.5 text-red-500" />
            <span>{platform === "YOUTUBE_SHORTS" ? "YouTube Shorts" : "YouTube Video"}</span>
          </>
        )}
      </div>

      <h4 className="text-base font-bold text-white mb-1.5 flex items-center justify-center gap-1.5">
        <Sparkles className="w-4 h-4 text-amber-400" />
        Chef&apos;s Preparation Video
      </h4>
      <p className="text-xs text-slate-400 max-w-xs mb-5">
        Watch how our kitchen freshly prepares {dishName} from the restaurant&apos;s social channel.
      </p>

      {/* Action Buttons */}
      <div className="flex items-center gap-3 z-10">
        <button
          onClick={() => setIsPlaying(true)}
          className={`px-5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all shadow-lg ${
            isInstagram
              ? "bg-gradient-to-r from-pink-500 via-rose-500 to-amber-500 text-white hover:brightness-110 shadow-pink-500/20"
              : "bg-red-600 hover:bg-red-500 text-white shadow-red-600/20"
          }`}
        >
          <Play className="w-4 h-4 fill-white" />
          <span>Play Video Now</span>
        </button>

        <a
          href={sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 transition-colors"
          title="Open directly on Instagram / YouTube"
        >
          <ExternalLink className="w-4 h-4" />
        </a>
      </div>
    </div>
  );
}
