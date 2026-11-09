import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  metadataBase: new URL("https://www.foodipy.online"),
  title: "Foodipy • Visual Dining Experience & Table Ordering Platform",
  description:
    "Transform your cafe & restaurant menus into an interactive visual dining experience with mouth-watering food photos, embedded chef preparation reels, verified dish ratings, and zero-app QR table ordering.",
  keywords: [
    "visual dining",
    "digital food menu",
    "restaurant QR ordering",
    "chef preparation videos",
    "food reels",
    "kitchen display system",
    "table ordering SaaS",
    "verified food ratings",
    "cafe software",
    "Foodipy",
  ],
  authors: [{ name: "Foodipy Platform" }],
  creator: "Foodipy",
  publisher: "Foodipy",
  alternates: {
    canonical: "https://www.foodipy.online",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://www.foodipy.online",
    siteName: "Foodipy",
    title: "Foodipy • Visual Dining Experience & Table Ordering Platform",
    description:
      "Turn every table into a visual culinary journey. High-resolution food photography, chef preparation reels, verified customer ratings, and sub-15ms live kitchen dispatch.",
    images: [
      {
        url: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1200&h=630&fit=crop&q=80",
        width: 1200,
        height: 630,
        alt: "Foodipy Visual Dining Platform",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Foodipy • Visual Dining Experience & Table Ordering Platform",
    description:
      "Turn every table into a visual culinary journey. High-resolution food photography, chef preparation reels, and instant table ordering.",
    images: ["https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1200&h=630&fit=crop&q=80"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      "name": "Foodipy",
      "applicationCategory": "BusinessApplication",
      "operatingSystem": "Web, iOS, Android",
      "offers": {
        "@type": "Offer",
        "price": "0",
        "priceCurrency": "INR",
        "description": "Custom cafe plans available",
      },
      "description":
        "Visual dining experience platform combining digital food menus, chef preparation videos, verified customer dish ratings, and QR table ordering.",
      "url": "https://www.foodipy.online",
    },
    {
      "@type": "Organization",
      "name": "Foodipy",
      "url": "https://www.foodipy.online",
      "logo": "https://www.foodipy.online/favicon.ico",
      "sameAs": [],
    },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="min-h-full flex flex-col bg-[#F0F2EF] text-[#5C5346] w-full max-w-full overflow-x-clip">
        {children}
      </body>
    </html>
  );
}
