import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import SmoothScroll from "@/components/SmoothScroll";
import StoreHydrator from "@/components/StoreHydrator";
import BrandingProvider from "@/components/BrandingProvider";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-portal-body",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-portal-display",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-portal-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "NeuraHost — Enterprise Cloud Infrastructure & Dedicated Servers",
  description: "High-performance NVMe cloud hosting, managed WordPress, and bare-metal dedicated servers in Mumbai & Bengaluru. 99.99% SLA, transparent INR billing, 18% GST tax invoices, and 24/7 human NOC engineering support.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${plusJakartaSans.variable} ${jetbrainsMono.variable}`}
    >
      <body className="bg-white text-ink font-body selection:bg-crimson selection:text-white min-h-screen antialiased pb-16 lg:pb-0">
        <StoreHydrator />
        <BrandingProvider>
          <SmoothScroll>{children}</SmoothScroll>
        </BrandingProvider>
      </body>
    </html>
  );
}
