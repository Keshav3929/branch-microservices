import dayjs from "dayjs";
import { DATE_FMT } from "./filterUtils";
import { utils, writeFile, type WorkBook } from "xlsx-js-style";
import { getUserName } from "./branchApi";
import type { Branch } from "../types/BranchSchema";
import { excelViewCols as excelCols } from "./TableColumns";
import { DropdownOption, DropdownOptions, UserOption, mandatoryHeaders } from "../types/BranchSchema";
import type { BranchSearchRequest } from "./branchApi";

export type Tile = "total" | "active" | "inactive";
export type Scope = "all" | "date";
export type ModeState = {
  filters: BranchFilters;
  applied: BranchFilters;
  datesApplied: boolean;
};
export const PAGE_SIZE = 10;
export const EMPTY_COUNTS = { total: 0, active: 0, inactive: 0 };
export const isDateChip = (chip: FilterChip) => chip.key === "createdDateFrom" || chip.key === "createdDateTo";
export const createMode = (scope: Scope): ModeState => {
  const filters = createFilters();
  return {
    filters,
    applied: scope === "all" ? { ...filters, createdDateFrom: "", createdDateTo: "" } : filters,
    datesApplied: scope === "date"
  };
};
export const createInitialModes = (): Record<Scope, ModeState> => ({
  all: createMode("all"), date: createMode("date")
});

export interface BranchFilters {
  search: string;
  createdDateFrom: string;
  createdDateTo: string;
  branchType: string[];
  organizationId: (string | number)[];
  regionId: (string | number)[];
  countryId: (string | number)[];
  status: string[];
  [key: string]: unknown;
}

export interface FilterChip {
  key: keyof BranchFilters;
  value: string | number;
  label: string;
}

export const NA = "N/A";

export function parseIdList(value: unknown): string[] {
  return String(value ?? "")
    .replace(/[[\]"\\]/g, "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export const splitCsv = (value: string | null | undefined) =>
  value?.split(",").filter(Boolean) ?? [];

export const joinCsv = (value: unknown) =>
  (Array.isArray(value) ? value : [value ?? ""]).map(String).join(",");

export const pickId = (value: unknown) =>
  value && typeof value === "object" && !Array.isArray(value) && "id" in value ? Number(value.id) : null;

export const nameOf = (
  options: { id: number | string; name: string }[],
  id: number | string | null | undefined
) => id == null
    ? NA
    : options.find(option => String(option.id) === String(id))?.name ?? String(id);

export function toPayload<T extends Record<string, unknown>>(form: T) {
  return {
    ...form,
    ...Object.fromEntries(
      ["workingHoursId", "contactPerson", "latitude", "longitude"].map((k) => [
        k,
        form[k] === "" || form[k] == null ? null : Number(form[k]),
      ])
    ),
    mobile: form.mobile || null,
    departmentIds: toJsonList(form.departmentIds),
    serviceIds: toJsonList(form.serviceIds),
  };
}

const toJsonList = (value: unknown) => {
  const ids = parseIdList(value);
  return ids.length ? JSON.stringify(ids) : null;
};

export const initialForm = {
  branchCode: "", branchName: "",
  communicationName: "",
  branchType: "",
  organizationId: null as number | null,
  regionId: null as number | null,
  countryId: null as number | null,
  stateId: null as number | null,
  cityId: null as number | null,
  area: "",
  zipCode: "",
  address1: "",
  address2: "",
  latitude: "",
  longitude: "",
  contactPerson: "",
  mobile: "",
  telephone: "",
  email: "",
  workingDays: "",
  workingHoursId: "",
  departmentIds: "",
  serviceIds: "",
  status: true,
  branchLogo: "",
  documentPath: "",
  remarks: "",
};

export const gridStyle = {
  display: "grid",
  gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" }, gap: 2
};
export const branchHeadProps = {
  sx: {
    backgroundColor: "#17324d", color: "#fff", textAlign: "center", "& .Mui-TableHeadCell-Content":
      { justifyContent: "center" }, "& .MuiTableSortLabel-root, & .MuiTableSortLabel-icon": { color: "#fff !important" }
  }
};
export const branchBodyProps = {
  sx: {
    textAlign: "center", whiteSpace: "normal", wordBreak: "break-word"
  }
};

// Feedback-specific table styling (reuses branch patterns with slight differences)
export const feedbackHeadProps = {
  sx: {
    backgroundColor: "#17324d",
    color: "#fff",
    fontWeight: 700,
    "& .MuiTableSortLabel-root, & .MuiTableSortLabel-root:hover, & .MuiTableSortLabel-root.Mui-active": { color: "#fff !important" },
    "& .MuiTableSortLabel-icon, & .MuiTableSortLabel-icon path, & .MuiTableSortLabel-root .MuiSvgIcon-root": { color: "#fff !important", fill: "#fff", opacity: 1 },
    "& .MuiIconButton-root, & .MuiSvgIcon-root": { color: "#fff" },
    "& .MuiInputBase-root, & .MuiInputLabel-root": { color: "#fff" },
    "& .MuiInputBase-input::placeholder": { color: "#fff", opacity: 0.8 },
    "& .MuiInput-underline:before": { borderBottomColor: "rgba(255,255,255,0.7)" },
    "& .MuiInput-underline:hover:not(.Mui-disabled):before, & .MuiInput-underline:after": { borderBottomColor: "#fff" }
  }
};

export const feedbackBodyProps = {
  sx: { fontSize: "14px" }
};

export function removeFilterChip(filters: BranchFilters, chip: FilterChip): BranchFilters {
  const next: BranchFilters = { ...filters };
  if (chip.key === "createdDateFrom" || chip.key === "createdDateTo" || chip.key === "search") {
    next[chip.key] = "";
  } else {
    const values = (next[chip.key] as (string | number)[]) ?? [];
    (next[chip.key] as (string | number)[]) = values.filter((v) => String(v) !== String(chip.value));
  }
  return next;
}

export function getFilterChips(filters: BranchFilters, options: DropdownOptions): FilterChip[] {
  const chips: FilterChip[] = [];
  if (filters.createdDateFrom)
    chips.push({ key: "createdDateFrom", value: filters.createdDateFrom, label: `Created From: ${filters.createdDateFrom}` });
  if (filters.createdDateTo)
    chips.push({ key: "createdDateTo", value: filters.createdDateTo, label: `Created To: ${filters.createdDateTo}` });
  const configs: { key: keyof BranchFilters; label: string; list: (DropdownOption | string)[] }[] = [
    { key: "organizationId", label: "Organization", list: options.organizations },
    { key: "regionId", label: "Region", list: options.regions },
    { key: "branchType", label: "Branch Type", list: options.branchTypes },
    { key: "status", label: "Status", list: ["Active", "Inactive"] },
    { key: "countryId", label: "Country", list: options.countries },
  ];
  configs.forEach(({ key, label, list }) => {
    const values = (filters[key] as (string | number)[]) ?? [];
    values.forEach((val) => {
      const match = list.find((item) => (typeof item === "string"
        ? item.toLowerCase() === String(val).toLowerCase()
        : String(item.id) === String(val)));
      const display = match ? (typeof match === "string" ? match : match.name) : val;
      chips.push({ key, value: val, label: `${label}: ${display}` });
    });
  });
  return chips;
}


export interface OptionFields {
  organizationId: DropdownOption[];
  regionId: DropdownOption[];
  countryId: DropdownOption[];
  stateId: DropdownOption[];
  cityId: DropdownOption[];
  contactPerson: DropdownOption[];
  workingHoursId: DropdownOption[];
  [key: string]: DropdownOption[] | undefined;
}

export const getOptionFields = (options: DropdownOptions): OptionFields => ({
  organizationId: options.organizations,
  regionId: options.regions,
  countryId: options.countries,
  stateId: options.states,
  cityId: options.cities,
  contactPerson: options.contactPersons,
  workingHoursId: options.workingHours
});

export function excelValue(key: string, value: unknown, optionFields: OptionFields, users?: UserOption[]): string {
  if (value == null || value === "") return "";
  const option = optionFields[key]?.find((item) => Number(item.id) === Number(value));
  if (option) return option.name;
  if (key === "status") return value === true || String(value).toLowerCase() === "true" ? "Active" : "Inactive";
  if (key === "departmentIds" || key === "serviceIds") return parseIdList(value).join(", ");
  if ((key === "createdBy" || key === "updatedBy") && users?.length) return getUserName(Number(value), users);
  return String(value);
}

export function formatBranchWorkbook(workbook: WorkBook) {
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!sheet) throw new Error("Excel sheet not found");
  const rows = utils.sheet_to_json<string[]>(sheet, { header: 1 });
  const hasLabelRow = rows[0]?.some(
    (value) => value === "Mandatory" || value === "Optional"
  );
  const headers = hasLabelRow ? rows[1] : rows[0];
  if (!headers?.length) throw new Error("Template headers not found");
  headers.forEach((header, i) => {
    const mandatory = String(header).endsWith("*");
    const labelAddress = utils.encode_cell({ r: 0, c: i });
    const headerAddress = utils.encode_cell({ r: 1, c: i });
    sheet[labelAddress] ??= { t: "s", v: mandatory ? "Mandatory" : "Optional" };
    sheet[headerAddress] ??= { t: "s", v: String(header) };
    sheet[labelAddress].v = mandatory ? "Mandatory" : "Optional";
    sheet[labelAddress].s = {
      font: { bold: true, color: { rgb: mandatory ? "FFFF0000" : "FF008000" } },
      alignment: { horizontal: "center" }
    };
    sheet[headerAddress].s = {
      fill: { patternType: "solid", fgColor: { rgb: "FF0F172A" } },
      font: { bold: true, color: { rgb: "FFFFFFFF" } },
      alignment: { horizontal: "center", vertical: "center", wrapText: true }
    };
    sheet["!cols"] ??= [];
    sheet["!cols"][i] = { wch: 20 };
  });
  sheet["!ref"] = utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: Math.max(1, utils.decode_range(sheet["!ref"] ?? "A1").e.r), c: headers.length - 1 }
  });
  sheet["!rows"] = [{ hpt: 22 }, { hpt: 32 }];
  sheet["!freeze"] = { xSplit: 0, ySplit: 2 };
  return workbook;
}

export function downloadExcel(rows: Record<string, unknown>[], headers: string[], filename: string, sheetName: string) {
  const displayHeaders = headers.map((header) => (mandatoryHeaders.has(header) ? `${header}*` : header));
  const workbook = utils.book_new();
  const sheet = utils.aoa_to_sheet([
    displayHeaders.map((header) => (header.endsWith("*") ? "Mandatory" : "Optional")),
    displayHeaders,
    ...rows.map((row) => displayHeaders.map((header) => row[header.replace(/\*$/, "")] ?? row[header] ?? "")),
  ]);
  utils.book_append_sheet(workbook, sheet, sheetName);
  formatBranchWorkbook(workbook);
  writeFile(workbook, filename);
}

export function exportBranchExcel(branches: Branch[], options: DropdownOptions, users: UserOption[] = [], filename = "branches.xlsx", sheetName = "Branches") {
  const optionFields = getOptionFields(options);
  const rows = branches.map((branch) => Object.fromEntries(excelCols.map(([label, key]) => [label, excelValue(key, branch[key as keyof Branch], optionFields, users)])));
  downloadExcel(rows, excelCols.map(([label]) => label), filename, sheetName);
}

export const createFilters = (status: string[] = ["Active"]): BranchFilters => ({
  search: "",
  branchType: [],
  organizationId: [],
  regionId: [],
  countryId: [],
  status,
  createdDateFrom: dayjs().subtract(7, "day").format(DATE_FMT),
  createdDateTo: dayjs().format(DATE_FMT)
});

export const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

const getActualFilters = (f: BranchFilters) => ({
  ...f,
  search: f.search.trim(),
  status: same([...f.status].sort(), ["Active"]) ? [] : [...f.status].sort()
});

export const sameActual = (a: BranchFilters, b: BranchFilters, dates = false) =>
  same(
    dates ? [getActualFilters(a), a.createdDateFrom, a.createdDateTo] : getActualFilters(a),
    dates ? [getActualFilters(b), b.createdDateFrom, b.createdDateTo] : getActualFilters(b)
  );

export const buildSearchRequest = (filterObj: BranchFilters): BranchSearchRequest => ({
  organizationId: filterObj.organizationId.length ? filterObj.organizationId : undefined,
  regionId: filterObj.regionId.length ? filterObj.regionId : undefined,
  countryId: filterObj.countryId.length ? filterObj.countryId : undefined,
  branchType: filterObj.branchType.length ? filterObj.branchType : undefined,
  status: filterObj.status.length === 1 ? filterObj.status[0] === "Active" : undefined,
  createdDateFrom: filterObj.createdDateFrom || undefined,
  createdDateTo: filterObj.createdDateTo || undefined
});

// Feedback-specific constants
export const ALLOWED_QUESTION_TYPES = [
  "TEXT_FIELD",
  "TEXT_AREA",
  "SINGLE_SELECT",
  "MULTI_SELECT",
  "EMOJI_RATING",
  "STAR_RATING",
  "YES_NO"
] as const;

export const ALLOWED_DISPLAY_MODES = [
  "STEP_BY_STEP",
  "ALL_QUESTIONS",
  "SECTION_WISE"
] as const;

export const DEFAULT_LANGUAGES = ["en", "hi"] as const;

export const QUESTION_TYPE_LABELS: Record<string, string> = {
  TEXT_FIELD: "Text Field",
  TEXT_AREA: "Text Area",
  SINGLE_SELECT: "Single Select",
  MULTI_SELECT: "Multi Select",
  EMOJI_RATING: "Emoji Rating",
  STAR_RATING: "Star Rating",
  YES_NO: "Yes/No"
};

export const DISPLAY_MODE_LABELS: Record<string, string> = {
  STEP_BY_STEP: "Step by Step",
  ALL_QUESTIONS: "All Questions",
  SECTION_WISE: "Section Wise"
};

// Feedback-specific toPayload (simpler than branch version - just filters empty values)
export function toFeedbackPayload(obj: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== "" && value !== null && value !== undefined) {
      result[key] = value;
    }
  }
  return result;
}

// Excel-specific types and utilities (moved from ExcelHandlerUtils.ts and ExcelHandlerConstants.ts)
export type ExcelRow = Record<string, unknown>;
export type ImportRow = { row: number; data: ExcelRow; errors: string[] };
export type ImportState = {
  open: boolean;
  fileName: string;
  validRows: ImportRow[];
  invalidRows: ImportRow[];
  saving: boolean;
};

export const normalizeHeader = (value: string) =>
  value.replace(/\*/g, "").replace(/[^a-z0-9]/gi, "").toLowerCase();

export const errorField = (error: string) => error.split(":")[0].trim();

export const EMPTY_IMPORT: ImportState = {
  open: false,
  fileName: "",
  validRows: [],
  invalidRows: [],
  saving: false
};

export const excelHeaderSx = { bgcolor: "#17324d", color: "#fff", fontWeight: 700 };

export function normalizeExcelRow(row: ExcelRow, optionFields: OptionFields) {
  const data: ExcelRow = {};
  const errors: string[] = [];
  for (const [label, key] of [...excelCols] as [string, string][]) {
    const raw = String(
      (Object.fromEntries(Object.entries(row).map(([k, v]) => [normalizeHeader(k), v])) as Record<string, string>)[normalizeHeader(key)] ??
      (Object.fromEntries(Object.entries(row).map(([k, v]) => [normalizeHeader(k), v])) as Record<string, string>)[normalizeHeader(label)] ?? ""
    ).trim();
    const options = optionFields[key];
    if (!raw) {
      data[key] = null;
      continue;
    }
    if (options) {
      const match = options.find(option =>
        option.name.trim().toLowerCase() === raw.toLowerCase() ||
        String(option.id) === raw
      );
      data[key] = match?.id ?? null;
      if (!match) errors.push(`${key}: Invalid ${label}: "${raw}". Use a valid option name.`);
      continue;
    }
    if (key === "latitude" || key === "longitude") {
      data[key] = Number.isFinite(Number(raw)) ? Number(raw) : null;
      if (data[key] === null) errors.push(`${key}: ${label} must be a number`);
      continue;
    }
    if (key === "status") {
      const status = /^(active|true)$/i.test(raw) ? true : /^(inactive|false)$/i.test(raw) ? false : null;
      data[key] = status;
      if (status === null) errors.push(`${key}: Status must be Active or Inactive`);
      continue;
    }
    if (key === "departmentIds" || key === "serviceIds") {
      const ids = raw.split(",").map(s => s.trim()).filter(Boolean).map(Number).filter(Boolean);
      data[key] = ids.length ? JSON.stringify(ids) : null;
      continue;
    }
    data[key] = raw;
  }
  return { data, errors };
}