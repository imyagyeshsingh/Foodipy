import { NextResponse } from "next/server";
import os from "os";

export async function GET() {
  if (process.env.NODE_ENV === "production") {
    return new NextResponse("Not Found", { status: 404 });
  }

  const interfaces = os.networkInterfaces();
  let localIp = "127.0.0.1";

  // Prioritize Wi-Fi interface en0 / wlan0
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name] || []) {
      if (iface.family === "IPv4" && !iface.internal) {
        localIp = iface.address;
        if (name === "en0" || name === "wlan0") {
          return NextResponse.json({ ip: localIp, interface: name });
        }
      }
    }
  }

  return NextResponse.json({ ip: localIp });
}
