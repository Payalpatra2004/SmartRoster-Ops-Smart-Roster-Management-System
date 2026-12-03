import type {
  BrandProcessRuleData,
  PublicHolidayData,
} from "./types";

export function parseDateUTC(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatDateUTC(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getMonthDates(year: number, month: number): string[] {
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const dates: string[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    dates.push(
      `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
    );
  }
  return dates;
}

export function getDayOfWeek(dateStr: string): number {
  return parseDateUTC(dateStr).getUTCDay(); // 0=Sun..6=Sat
}

export function isDateInRange(
  dateStr: string,
  startDate: string,
  endDate: string
): boolean {
  return dateStr >= startDate && dateStr <= endDate;
}

export function isHolidayForBrand(
  brandId: string,
  dateStr: string,
  holidays: PublicHolidayData[]
): { isHoliday: boolean; holidayName: string | null; isGlobalHoliday: boolean } {
  const holiday = holidays.find((h) => h.date === dateStr);
  if (!holiday) {
    return { isHoliday: false, holidayName: null, isGlobalHoliday: false };
  }
  const override = holiday.brandOverrides.find((o) => o.brandId === brandId);
  const applies = override ? override.appliesToBrand : holiday.isGlobal;
  return {
    isHoliday: applies,
    holidayName: holiday.name,
    isGlobalHoliday: holiday.isGlobal,
  };
}

export function evaluateRuleOnDate(
  rule: BrandProcessRuleData,
  dateStr: string,
  holidays: PublicHolidayData[]
): {
  operating: boolean;
  isPublicHoliday: boolean;
  holidayName: string | null;
  minRequired: number;
} {
  const dow = getDayOfWeek(dateStr);
  const holidayInfo = isHolidayForBrand(rule.brandId, dateStr, holidays);

  let operating = false;
  switch (rule.operatingMode) {
    case "365_DAYS":
      operating = true;
      break;
    case "DAILY_EXCEPT_PH":
      operating = !holidayInfo.isHoliday;
      break;
    case "MON_SAT_EXCEPT_PH":
      operating = dow !== 0 && !holidayInfo.isHoliday;
      break;
    case "CUSTOM_DAYS":
      operating =
        rule.operatingDays.includes(dow) &&
        (!rule.observesPublicHolidays || !holidayInfo.isHoliday);
      break;
    default:
      operating = dow !== 0 && !holidayInfo.isHoliday;
  }

  let minRequired = 0;
  if (operating) {
    if (rule.dateMinStaffingOverrides[dateStr] !== undefined) {
      minRequired = rule.dateMinStaffingOverrides[dateStr];
    } else if (rule.dayOfWeekMinStaffing[String(dow)] !== undefined) {
      minRequired = rule.dayOfWeekMinStaffing[String(dow)];
    } else {
      minRequired = rule.minStaffingDefault;
    }
  }

  return {
    operating,
    isPublicHoliday: holidayInfo.isHoliday,
    holidayName: holidayInfo.holidayName,
    minRequired: Math.max(0, minRequired),
  };
}
