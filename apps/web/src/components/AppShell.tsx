"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { label: "Workflows", href: "/workflows", badge: "DAG" },
  { label: "Executions", href: "/executions", badge: "Logs" },
];

function SidebarNav() {
  const pathname = usePathname();

  return (
    <div className="px-3 py-4">
      <div className="px-2.5 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        Orchestration
      </div>
      <nav className="space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`group flex items-center justify-between rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-blue-50/80 text-blue-700"
                  : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
              }`}
            >
              <span>{item.label}</span>
              <span
                className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                  isActive
                    ? "bg-blue-100/80 text-blue-700"
                    : "bg-slate-100 text-slate-500 group-hover:bg-white"
                }`}
              >
                {item.badge}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

function SidebarNavFallback() {
  return (
    <div className="px-3 py-4">
      <div className="px-2.5 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        Orchestration
      </div>
      <nav className="space-y-0.5">
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="group flex items-center justify-between rounded-md px-2.5 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100/80 hover:text-slate-900"
          >
            <span>{item.label}</span>
            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 group-hover:bg-white">
              {item.badge}
            </span>
          </Link>
        ))}
      </nav>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-[#f8fafc] text-slate-900">
      <aside className="hidden w-56 shrink-0 flex-col border-r border-slate-200/90 bg-white lg:flex">
        <div className="flex h-14 items-center justify-between border-b border-slate-200/80 px-4">
          <Link href="/workflows" className="flex items-center gap-2.5">
            <div className="flex h-6 w-6 items-center justify-center rounded-md bg-blue-600 text-xs font-bold text-white shadow-xs">
              C
            </div>
            <span className="text-sm font-semibold tracking-tight text-slate-900">
              Circuit
            </span>
          </Link>
          <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600">
            ENGINE v1
          </span>
        </div>

        <Suspense fallback={<SidebarNavFallback />}>
          <SidebarNav />
        </Suspense>

        <div className="mt-auto border-t border-slate-200/80 p-3.5">
          <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-2.5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-700">
              <span>Worker Runtime</span>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Online
              </span>
            </div>
            <p className="mt-1 font-mono text-[11px] text-slate-500">
              DAG · Branch · Loop
            </p>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200/90 bg-white/95 px-6 backdrop-blur-xs">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="font-medium text-slate-900 lg:hidden">
              Circuit
            </span>
            <span className="hidden text-slate-300 lg:inline">/</span>
            <span className="font-mono text-slate-600">default-workspace</span>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] text-slate-600 sm:inline-block">
              Contracts: @circuit/contracts
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-7">
          {children}
        </main>
      </div>
    </div>
  );
}
