import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { getPublicAppUrl } from "@/lib/email/resend";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const appUrl = getPublicAppUrl();

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: "TokenTrim | Deterministic LLM Cost Optimizer by Meterline",
  description:
    "Analyze LLM workloads, compare provider tiers, and calculate deterministic cost savings with TokenTrim.",
  openGraph: {
    type: "website",
    url: appUrl,
    title: "TokenTrim | Deterministic LLM Cost Optimizer by Meterline",
    description:
      "Cut LLM API spend without guesswork across 20 verified December 2026 models and 5 sequential optimization levers.",
  },
  twitter: {
    card: "summary_large_image",
    title: "TokenTrim | Deterministic LLM Cost Optimizer by Meterline",
    description:
      "Cut LLM API spend without guesswork across 20 verified December 2026 models and 5 sequential optimization levers.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-zinc-50 font-sans text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50">
        {children}
      </body>
    </html>
  );
}
