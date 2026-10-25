import Link from "next/link";
import { QrCode, Utensils, Home, ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#F0F2EF] text-[#5C5346] flex flex-col items-center justify-center p-6 text-center select-none font-sans">
      <div className="w-full max-w-md p-8 rounded-3xl bg-white border border-[#E3E0DE] shadow-xl space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-[#D9EAD6] border border-[#D9EAD6] flex items-center justify-center text-[#5C5346] mx-auto shadow-sm">
          <QrCode className="w-8 h-8" />
        </div>

        <div>
          <span className="text-[10px] font-black tracking-widest text-[#8C6057] uppercase bg-[#8C6057]/10 border border-[#8C6057]/20 px-3 py-1 rounded-full">
            404 NOT FOUND
          </span>
          <h1 className="text-xl font-black text-[#5C5346] tracking-tight mt-3">
            Table Page Not Found
          </h1>
          <p className="text-xs text-[#5C5346]/70 mt-2 leading-relaxed">
            The table link or QR code you followed might have expired, been cycled, or moved.
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[#F0F2EF] border border-[#E3E0DE] text-left text-xs text-[#5C5346] space-y-1">
          <span className="font-bold text-[#5C5346] block">At the Restaurant?</span>
          <p className="text-[11px] text-[#5C5346]/70">
            Please ask your server to verify the table QR code on your table stand.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
          <Link
            href="/"
            className="w-full py-3 px-4 rounded-xl bg-[#8C6057] hover:bg-[#79524a] text-white font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-md active:scale-95"
          >
            <Home className="w-4 h-4" />
            <span>Platform Overview</span>
          </Link>

          <Link
            href="/admin/orders"
            className="w-full py-3 px-4 rounded-xl bg-white hover:bg-[#F0F2EF] border border-[#E3E0DE] text-[#5C5346] font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-sm active:scale-95"
          >
            <Utensils className="w-4 h-4 text-[#8C6057]" />
            <span>Staff Portal</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
