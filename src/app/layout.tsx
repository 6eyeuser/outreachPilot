import type { Metadata } from "next";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { hasGmail, hasGrok, hasSearchApi, isDemoMode } from "@/lib/env";

export const metadata: Metadata = {
  title: "OutreachPilot — AI business development copilot",
  description:
    "Find companies, enrich and score leads, draft research-based cold emails, approve them and track replies.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900">
        <Nav
          demoMode={isDemoMode()}
          status={{ search: hasSearchApi(), grok: hasGrok(), gmail: hasGmail() }}
        />
        <main className="mx-auto max-w-7xl px-6 py-8">{children}</main>
        <footer className="mx-auto max-w-7xl px-6 pb-10 pt-4 text-xs text-slate-400">
          Independent portfolio prototype. Sample data only until you configure real providers.
          Every send needs your approval.
        </footer>
      </body>
    </html>
  );
}
