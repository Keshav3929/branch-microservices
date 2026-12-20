import dayjs, { type Dayjs } from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import { DropdownOptions } from "../types/BranchSchema";
import type { BranchSearchRequest } from "./branchApi";
import { DrilldownPayload } from "../types/chartTypes";
dayjs.extend(customParseFormat);

export const DATE_FMT = "DD-MM-YYYY";

export function today(): Dayjs { return dayjs().startOf("day"); }

export function parseDate(value: string): Dayjs | null {
  const parsed = dayjs(value, DATE_FMT, true);
  return value && parsed.isValid() ? parsed.startOf("day") : null;
}

export function formatDate(date: Dayjs): string { return date.format(DATE_FMT); }

export const pickerErrors: Record<string, string> = {
  invalidDate: "Enter a valid date in DD-MM-YYYY format",
  maxDate: "Future dates are not allowed",
  minDate: "To date cannot be before From date",
};

export function dateKeyDown(event: React.KeyboardEvent) {
  if (event.ctrlKey || event.metaKey || event.altKey || ["Backspace", "Delete", "Tab", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "Enter"].includes(event.key)) return;
  if (!/^[0-9/-]$/.test(event.key)) event.preventDefault();
}

export const popperSx = {
  "& .MuiDateCalendar-root": { height: "auto", paddingBottom: 0 },
  "& .MuiPickersLayout-contentWrapper": { paddingBottom: 0 },
  "& .MuiPickersLayout-actionBar": { paddingTop: 0, paddingBottom: "2px", minHeight: "auto", marginTop: "-18px" },
};

export type DateKey = "createdDateFrom" | "createdDateTo";

export function validateDateRange(field: DateKey, date: Dayjs | null, dates: Record<DateKey, Dayjs | null>): string {
  if (!date) return "";
  if (!date.isValid()) return pickerErrors.invalidDate;
  if (date.isAfter(today(), "day")) return pickerErrors.maxDate;
  if (field === "createdDateFrom" && dates.createdDateTo && date.isAfter(dates.createdDateTo, "day"))
    return "From date cannot be after To date";
  if (field === "createdDateTo" && dates.createdDateFrom && date.isBefore(dates.createdDateFrom, "day"))
    return pickerErrors.minDate;
  return "";
}

export const DASHBOARD_QUICK_RANGES = [
  ["today", "Today"],
  ["7days", "7 Days"],
  ["30days", "30 Days"],
  ["thisMonth", "This Month"],
  ["thisYear", "This Year"],
  ["all", "All Time"],
] as const;

export function getQuickRangeDates(range: (typeof DASHBOARD_QUICK_RANGES)[number][0], now = dayjs()): { from: string; to: string } {
  if (range === "all") return { from: "", to: "" };
  const fromMap = {
    today: now,
    "7days": now.subtract(7, "day"),
    "30days": now.subtract(30, "day"),
    thisMonth: now.startOf("month"),
    thisYear: now.startOf("year"),
  };
  return { from: formatDate(fromMap[range]), to: formatDate(now) };
}

export function optId(option: { id: number | string } | string): string {
  return typeof option === "string" ? option : String(option.id);
}

export function toIds(value: unknown): (string | number)[] {
  const list = Array.isArray(value) ? value : value == null || value === "" ? [] : [value];
  return list
    .filter((v) => v != null && v !== "")
    .map((v) => (typeof v === "object" ? (v as { id: number | string }).id : (v as string | number)));
}

export function buildSelectOptions(optionsData: DropdownOptions) {
  return [
    { key: "organizationId" as const, label: "Organization", options: optionsData.organizations },
    { key: "regionId" as const, label: "Region", options: optionsData.regions },
    { key: "countryId" as const, label: "Country", options: optionsData.countries },
    { key: "branchType" as const, label: "Branch Type", options: optionsData.branchTypes },
    { key: "status" as const, label: "Status", options: ["Active", "Inactive"] as string[] },
  ];
}

export function createDateState(filters: { createdDateFrom: string; createdDateTo: string }) {
  const fromDate = parseDate(filters.createdDateFrom);
  const toDate = parseDate(filters.createdDateTo);
  const dates: Record<DateKey, Dayjs | null> = { createdDateFrom: fromDate, createdDateTo: toDate };
  return { fromDate, toDate, dates };
}

export function makeUpdateDate(
  updateFilters: (patch: Partial<{ createdDateFrom: string; createdDateTo: string }>) => void,
  setError: (field: DateKey, message: string) => void,
  dates: Record<DateKey, Dayjs | null>
) {
  return (field: DateKey, date: Dayjs | null) => {
    const error = validateDateRange(field, date, dates);
    if (error) return setError(field, error);
    updateFilters({ [field]: date ? formatDate(date.startOf("day")) : "" });
    setError(field, "");
  };
}

export function makeValidateTypedDate(
  setError: (field: DateKey, message: string) => void,
  dates: Record<DateKey, Dayjs | null>
) {
  return (field: DateKey, value: string) => {
    if ((value.match(/\//g) || []).length > 2) return setError(field, "A date cannot contain more than 2 slashes");
    setError(field, value ? validateDateRange(field, parseDate(value), dates) : "");
  };
}

export const getTrendDateRange = (period: string): { from: string; to: string } | null => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(period)) return { from: formatDate(dayjs(period)), to: formatDate(dayjs(period)) };
  if (/^\d{4}-\d{2}$/.test(period)) {
    const month = dayjs(`${period}-01`);
    return { from: formatDate(month.startOf("month")), to: formatDate(month.endOf("month")) };
  }
  if (/^\d{4}$/.test(period)) {
    const year = dayjs(`${period}-01-01`);
    return { from: formatDate(year.startOf("year")), to: formatDate(year.endOf("year")) };
  }
  const weeklyMatch = /^(\d{4})-W(\d{2})$/.exec(period);
  if (weeklyMatch) {
    const fourthJanuary = dayjs(`${Number(weeklyMatch[1])}-01-04`);
    const weekStart = fourthJanuary.subtract((fourthJanuary.day() + 6) % 7, "day").add(Number(weeklyMatch[2]) - 1, "week");
    return { from: formatDate(weekStart), to: formatDate(weekStart.add(6, "day")) };
  }
  return null;
};

export const resolveDrilldownFilters = (drilldown: DrilldownPayload, base: BranchSearchRequest, optionsData: DropdownOptions): BranchSearchRequest | null => {
  const value = String(drilldown.value ?? "");
  const next = { ...base };
  if (drilldown.source === "status") {
    const lower = value.toLowerCase();
    if (lower !== "active" && lower !== "inactive") return null;
    next.status = lower === "active";
    return next;
  }
  if (drilldown.source === "organization") {
    const org = optionsData.organizations.find(i => i.name === value || String(i.id) === value);
    if (!org) return null;
    next.organizationId = [org.id];
    return next;
  }
  if (drilldown.source === "region") {
    const region = optionsData.regions.find(i => i.name === value || String(i.id) === value);
    if (!region) return null;
    next.regionId = [region.id];
    if (drilldown.field === "active") next.status = true;
    else if (drilldown.field === "inactive") next.status = false;
    return next;
  }
  if (drilldown.source === "type") {
    if (!value) return null;
    next.branchType = [value];
    return next;
  }
  if (drilldown.source === "trends") {
    const dateRange = getTrendDateRange(value);
    if (!dateRange) return null;
    next.createdDateFrom = dateRange.from;
    next.createdDateTo = dateRange.to;
    return next;
  }
  return null;
};