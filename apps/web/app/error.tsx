"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertCircle, RefreshCw, Utensils, Home } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Global Application Error:", error);
  }, [error]);

  return (
    <div className="min-h-screen bg-[#F0F2EF] text-[#5C5346] flex flex-col items-center justify-center p-6 text-center select-none font-sans">
      <div className="w-full max-w-md p-8 rounded-3xl bg-white border border-[#E3E0DE] shadow-xl space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-[#8C6057]/10 border border-[#8C6057]/20 flex items-center justify-center text-[#8C6057] mx-auto shadow-sm">
          <AlertCircle className="w-8 h-8" />
        </div>

        <div>
          <h1 className="text-xl font-black text-[#5C5346] tracking-tight">
            Something Went Wrong
          </h1>
          <p className="text-xs text-[#5C5346]/70 mt-2 leading-relaxed">
            We encountered a temporary issue while processing this table screen.
            Your table order and session data remain securely saved in our system.
          </p>
        </div>

        {error.digest && (
          <div className="p-2.5 rounded-xl bg-[#F0F2EF] border border-[#E3E0DE] font-mono text-[10px] text-[#5C5346]/60">
            Error Ref: {error.digest}
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
          <button
            onClick={() => reset()}
            className="w-full py-3 px-4 rounded-xl bg-[#8C6057] hover:bg-[#79524a] text-white font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-md active:scale-95"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Try Again</span>
          </button>

          <Link
            href="/"
            className="w-full py-3 px-4 rounded-xl bg-white hover:bg-[#F0F2EF] border border-[#E3E0DE] text-[#5C5346] font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-sm active:scale-95"
          >
            <Home className="w-4 h-4 text-[#8C6057]" />
            <span>Return Home</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
