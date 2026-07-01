import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-geist-sans",
});

export const metadata: Metadata = {
  title: {
    default: "VitaMind AI — AI Wellness Companion",
    template: "%s | VitaMind AI",
  },
  description:
    "AI-powered personal wellness companion. Track health habits, get educational guidance, and build a healthier lifestyle.",
  keywords: ["wellness", "AI health coach", "health tracker", "BMI", "sleep tracker"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} h-full`}>
      <body className="min-h-full bg-mesh antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
