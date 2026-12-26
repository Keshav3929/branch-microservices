
import { read, writeFile, utils } from "xlsx-js-style";
import type { Branch } from "../types/BranchSchema";
import { excelViewCols as excelCols } from "./TableColumns";
import {
  ExcelRow, normalizeHeader, parseIdList, formatBranchWorkbook, downloadExcel, excelValue,
  errorField, type OptionFields, type ImportRow, type ImportState } from "./branchUtils";
import { validateExcelFile, saveBranches, getBranchTemplate } from "./branchApi";

export function normalizeExcelRow(row: ExcelRow, optionFields: OptionFields) {
  const lookup = new Map(
    Object.entries(row).map(([key, value]) => [normalizeHeader(key), value])
  );

  const data: ExcelRow = {};
  const errors: string[] = [];

  for (const [label, key] of excelCols) {
    const raw = String(
      lookup.get(normalizeHeader(key)) ?? lookup.get(normalizeHeader(label)) ?? ""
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

      if (!match) {
        errors.push(`${key}: Invalid ${label}: "${raw}". Use a valid option name.`);
      }
      continue;
    }

    if (key === "latitude" || key === "longitude") {
      data[key] = Number.isFinite(Number(raw)) ? Number(raw) : null;

      if (data[key] === null) {
        errors.push(`${key}: ${label} must be a number`);
      }
      continue;
    }

    if (key === "status") {
      const status = /^(active|true)$/i.test(raw)
        ? true
        : /^(inactive|false)$/i.test(raw)
          ? false
          : null;

      data[key] = status;

      if (status === null) {
        errors.push(`${key}: Status must be Active or Inactive`);
      }
      continue;
    }

    if (key === "departmentIds" || key === "serviceIds") {
      const ids = parseIdList(raw);
      data[key] = ids.length ? JSON.stringify(ids) : null;
      continue;
    }

    data[key] = raw;
  }

  return { data, errors };
}

export async function processExcelFile(
  file: File,
  optionFields: OptionFields
): Promise<Omit<ImportState, "saving">> {
  if (!file.size) {
    throw new Error("Please select a non-empty Excel file.");
  }

  const workbook = read(await file.arrayBuffer());
  const sheet = workbook.Sheets[workbook.SheetNames[0]];

  if (!sheet) {
    throw new Error("The Excel file does not contain a worksheet.");
  }

  const rows = utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: "",
    blankrows: false
  });

  if (!rows.slice(2).some(row =>
    row.some(cell => String(cell ?? "").trim())
  )) {
    throw new Error("Please add at least one branch record.");
  }

  await validateExcelFile(file);

  const parsed = utils.sheet_to_json<ExcelRow>(sheet, {
    range: 1,
    defval: ""
  }).map(row => normalizeExcelRow(row, optionFields));

  const { data } = await saveBranches(
    parsed.map(item => item.data),
    true
  );

  const serverErrors = new Map<number, string[]>(
    (data.invalidRows as { row: number; errors: string[] }[])
      .map(item => [item.row, item.errors])
  );

  const items = parsed.map((item, index): ImportRow => {
    const fields = new Set(item.errors.map(errorField));

    const errors = (serverErrors.get(index + 3) ?? [])
      .filter(error => !fields.has(errorField(error)));

    return {
      row: index + 3,
      data: item.data,
      errors: [...item.errors, ...errors]
    };
  });

  return {
    open: true,
    fileName: file.name,
    validRows: items.filter(item => !item.errors.length),
    invalidRows: items.filter(item => item.errors.length)
  };
}

export async function saveValidExcelRows(rows: ImportRow[]) {
  const { data } = await saveBranches(rows.map(item => item.data));
  return data as Branch[];
}

export async function downloadTemplate() {
  const workbook = read(
    await (await getBranchTemplate()).arrayBuffer(),
    { type: "array" }
  );

  formatBranchWorkbook(workbook);
  writeFile(workbook, "branch-template.xlsx");
}

export function downloadInvalidRows(
  invalidRows: ImportRow[],
  optionFields: OptionFields
) {
  const headers = [
    "Excel Row",
    ...excelCols.map(([label]) => label),
    "Validation Errors"
  ];

  const rows = invalidRows.map(item => ({
    "Excel Row": item.row,
    ...Object.fromEntries(
      excelCols.map(([label, key]) => [
        label,
        excelValue(key, item.data[key], optionFields)
      ])
    ),
    "Validation Errors": item.errors.join("; ")
  }));

  downloadExcel(rows, headers, "invalid-branches.xlsx", "Invalid Rows");
}