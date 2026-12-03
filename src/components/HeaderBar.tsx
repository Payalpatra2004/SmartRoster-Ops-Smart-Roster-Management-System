"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Database,
  GitBranch,
  Layers,
} from "lucide-react";
import { useApp } from "./AppContext";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function HeaderBar() {
  const pathname = usePathname();
  const { year, month, setYearMonth, rosterData, busyAction, toast } = useApp();

  const errorsCount =
    rosterData?.conflicts.filter((c) => c.severity === "ERROR").length ?? 0;

  const navItems = [
    { href: "/", label: "Schedule & Coverage", icon: Layers },
    { href: "/changes", label: "Handle a Change", icon: GitBranch },
    { href: "/setup", label: "Team & Brand Rules", icon: Database },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-5">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
              <CalendarClock className="h-4 w-4" />
            </div>
            <span className="text-sm font-bold tracking-tight text-slate-900">
              SmartRoster Ops
            </span>
          </Link>

          <nav className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs">
            <select
              aria-label="Month"
              value={month}
              onChange={(e) => setYearMonth(year, Number(e.target.value))}
              className="bg-transparent font-medium text-slate-800 outline-none"
            >
              {MONTHS.map((mName, idx) => (
                <option key={mName} value={idx + 1}>
                  {mName}
                </option>
              ))}
            </select>
            <select
              aria-label="Year"
              value={year}
              onChange={(e) => setYearMonth(Number(e.target.value), month)}
              className="bg-transparent font-medium text-slate-800 outline-none"
            >
              {[2025, 2026, 2027].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          {rosterData?.roster && (
            <div className="flex items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  rosterData.roster.status === "PUBLISHED"
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-slate-100 text-slate-700"
                }`}
              >
                {rosterData.roster.status}
              </span>
              <span
                className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  errorsCount > 0
                    ? "bg-rose-100 text-rose-800"
                    : "bg-emerald-100 text-emerald-800"
                }`}
              >
                {errorsCount > 0 ? (
                  <AlertTriangle className="h-3 w-3" />
                ) : (
                  <CheckCircle2 className="h-3 w-3" />
                )}
                {errorsCount === 0
                  ? "0 Conflicts"
                  : `${errorsCount} Issue${errorsCount === 1 ? "" : "s"}`}
              </span>
            </div>
          )}
        </div>
      </div>

      {(busyAction || toast) && (
        <div
          className={`border-t px-4 py-2 text-xs font-medium ${
            busyAction
              ? "border-brand-100 bg-brand-50 text-brand-700"
              : toast?.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : toast?.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-slate-200 bg-slate-100 text-slate-800"
          }`}
        >
          <div className="mx-auto max-w-[1500px]">
            {busyAction ? busyAction : toast?.text}
          </div>
        </div>
      )}
    </header>
  );
}
