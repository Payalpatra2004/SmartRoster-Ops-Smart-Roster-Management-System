import type { DailyRuleCoverage, DayStatus } from "@/lib/engine/types";

export const STATUS_META: Record<
  DayStatus,
  { short: string; label: string; badgeClass: string; cellClass: string }
> = {
  WORKING: {
    short: "W",
    label: "Working",
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
    cellClass: "bg-emerald-50 text-emerald-800 hover:bg-emerald-100",
  },
  BACKUP_COVER: {
    short: "BK",
    label: "Backup Cover",
    badgeClass: "bg-teal-100 text-teal-800 border-teal-200",
    cellClass: "bg-teal-50 text-teal-800 hover:bg-teal-100 ring-1 ring-inset ring-teal-300",
  },
  WEEKLY_OFF: {
    short: "WO",
    label: "Weekly Off",
    badgeClass: "bg-slate-200 text-slate-700 border-slate-300",
    cellClass: "bg-slate-100 text-slate-600 hover:bg-slate-200",
  },
  PUBLIC_HOLIDAY: {
    short: "PH",
    label: "Public Holiday",
    badgeClass: "bg-violet-100 text-violet-800 border-violet-200",
    cellClass: "bg-violet-50 text-violet-700 hover:bg-violet-100",
  },
  PLANNED_LEAVE: {
    short: "LV",
    label: "Planned Leave",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
    cellClass: "bg-amber-50 text-amber-800 hover:bg-amber-100",
  },
  COMP_OFF: {
    short: "CO",
    label: "Comp-Off",
    badgeClass: "bg-sky-100 text-sky-800 border-sky-200",
    cellClass: "bg-sky-50 text-sky-800 hover:bg-sky-100",
  },
  UNAVAILABLE: {
    short: "UN",
    label: "Unavailable",
    badgeClass: "bg-rose-100 text-rose-800 border-rose-200",
    cellClass: "bg-rose-50 text-rose-800 hover:bg-rose-100",
  },
};

export const COVERAGE_META: Record<
  DailyRuleCoverage["status"],
  { label: string; cellClass: string }
> = {
  COVERED: {
    label: "Covered",
    cellClass: "bg-emerald-100 text-emerald-800",
  },
  COVERED_BY_BACKUP: {
    label: "Backup Covered",
    cellClass: "bg-teal-100 text-teal-800 ring-1 ring-inset ring-teal-400",
  },
  UNDERSTAFFED: {
    label: "Understaffed",
    cellClass: "bg-amber-200 text-amber-900 font-bold",
  },
  UNCOVERED: {
    label: "Uncovered",
    cellClass: "bg-rose-200 text-rose-900 font-bold",
  },
  CLOSED: {
    label: "Closed",
    cellClass: "bg-slate-100 text-slate-400",
  },
};

export const WEEKDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function shortWeekday(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return WEEKDAY_NAMES[dow];
}

export function isSunday(dateStr: string): boolean {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 0;
}
