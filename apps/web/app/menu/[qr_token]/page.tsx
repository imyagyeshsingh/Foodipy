import { Suspense } from "react";
import CustomerMenuView from "@/components/menu/CustomerMenuView";
import { TablePublicContext } from "@/lib/api";

function getBaseApiUrl(): string {
  if (process.env.INTERNAL_API_URL) {
    return process.env.INTERNAL_API_URL.replace(/\/+$/, "");
  }
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL.replace(/\/+$/, "");
  }
  return "http://127.0.0.1:8001";
}

async function getTableContextServer(qrToken: string): Promise<TablePublicContext | null> {
  try {
    const base = getBaseApiUrl();
    const res = await fetch(`${base}/api/v1/public/tables/${qrToken}/context`, {
      next: { revalidate: 60 },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export default async function CustomerMenuPage({
  params,
}: {
  params: Promise<{ qr_token: string }>;
}) {
  const { qr_token } = await params;
  const initialContext = await getTableContextServer(qr_token);

  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F0F2EF] flex flex-col items-center justify-center text-[#7E7465] text-xs gap-3">
          <div className="w-6 h-6 border-2 border-[#E3E0DE] border-t-[#8C6057] rounded-full animate-spin" />
          <span className="font-semibold text-[#5C5346]">Loading Dining Experience...</span>
        </div>
      }
    >
      <CustomerMenuView qrToken={qr_token} initialContext={initialContext} />
    </Suspense>
  );
}
