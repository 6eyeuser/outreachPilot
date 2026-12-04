"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Search" },
  { href: "/leads", label: "Leads" },
  { href: "/review", label: "Review" },
  { href: "/pipeline", label: "Pipeline" },
  { href: "/analytics", label: "Analytics" },
];

export function Nav({
  demoMode,
  status,
}: {
  demoMode: boolean;
  status: { search: boolean; grok: boolean; gmail: boolean };
}) {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-6 py-3">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-900 text-xs font-bold text-white">
            OP
          </span>
          <span className="text-sm font-semibold tracking-tight text-slate-900">OutreachPilot</span>
        </Link>

        <nav className="flex items-center gap-1">
          {LINKS.map((link) => {
            const active =
              link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-md px-2.5 py-1.5 text-sm transition ${
                  active
                    ? "bg-slate-100 font-medium text-slate-900"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2 text-xs">
          <span
            className={`chip ${
              demoMode
                ? "bg-amber-50 text-amber-800 ring-amber-200"
                : "bg-rose-50 text-rose-700 ring-rose-200"
            }`}
            title={
              demoMode
                ? "Sends are limited to TEST_ALLOWLIST. Set DEMO_MODE=false to contact real addresses."
                : "Demo mode is off: real addresses can be contacted if approved."
            }
          >
            {demoMode ? "Demo mode" : "Live mode"}
          </span>
          <StatusDot on={status.search} label="Search" />
          <StatusDot on={status.grok} label="Grok" />
          <StatusDot on={status.gmail} label="Gmail" />
        </div>
      </div>
    </header>
  );
}

function StatusDot({ on, label }: { on: boolean; label: string }) {
  return (
    <span
      className="chip border border-slate-200 bg-white text-slate-500"
      title={`${label}: ${on ? "configured" : "not configured (fallback in use)"}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${on ? "bg-emerald-500" : "bg-slate-300"}`} />
      {label}
    </span>
  );
}
