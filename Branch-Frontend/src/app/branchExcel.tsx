
import {
  Paper, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent,
  DialogContentText, DialogTitle, Divider, Stack, Typography
} from "@mui/material";
import { Download as DownloadIcon, UploadFile as UploadFileIcon } from "@mui/icons-material";
import { read, utils, writeFile } from "xlsx-js-style";
import type { Branch } from "../types/BranchSchema";
import {
  validateExcelFile, saveBranches, getBranchTemplate,
} from "./branchApi";
import {
  parseIdList, excelValue, formatBranchWorkbook, downloadExcel,
  viewCols, exportBranchExcel, type OptionFields
} from "./branchUtils";

export type ExcelRow = Record<string, unknown>;
export type ImportRow = { row: number; data: ExcelRow; errors: string[] };
export type ImportState = {
  open: boolean;
  fileName: string;
  validRows: ImportRow[];
  invalidRows: ImportRow[];
  saving: boolean;
};

export const excelCols = viewCols.slice(0, -4);
export const EMPTY_IMPORT: ImportState = {
  open: false, fileName: "", validRows: [], invalidRows: [], saving: false
};

export const excelHeaderSx = { bgcolor: "#17324d", color: "#fff", fontWeight: 700 };

const normalizeHeader = (value: string) =>
  value.replace(/\*/g, "").replace(/[^a-z0-9]/gi, "").toLowerCase();

const errorField = (error: string) => error.split(":")[0].trim();

type ExcelPreviewTableProps = {
  rows: ImportRow[];
  optionFields: OptionFields;
  maxHeight: number;
  invalid?: boolean;
};

export const ExcelPreviewTable = ({
  rows, optionFields, maxHeight, invalid = false
}: ExcelPreviewTableProps) => (
  <TableContainer component={Paper} variant="outlined" sx={{ maxHeight }}>
    <Table stickyHeader size="small">
      <TableHead>
        <TableRow>
          <TableCell sx={excelHeaderSx}>
            Excel Row
          </TableCell>
          {excelCols.map(([label, key]) => (
            <TableCell key={key} sx={excelHeaderSx}>{label}</TableCell>
          ))}
          {invalid && <TableCell sx={excelHeaderSx}>Validation Reasons</TableCell>}
        </TableRow>
      </TableHead>

      <TableBody>
        {rows.map(item => {
          const fields = invalid ? new Set(item.errors.map(errorField)) : null;

          return (
            <TableRow key={item.row}>
              <TableCell>{item.row}</TableCell>
              {excelCols.map(([, key]) => (
                <TableCell
                  key={key}
                  sx={fields?.has(key) ? {
                    bgcolor: "#ffebee", color: "#b71c1c",
                    fontWeight: 700, border: "1px solid #ef9a9a"
                  } : undefined}
                >
                  {excelValue(key, item.data[key], optionFields)}
                </TableCell>
              ))}
              {invalid && (
                <TableCell sx={{ color: "#b71c1c", minWidth: 260 }}>
                  {item.errors.map(error => error.slice(error.indexOf(":") + 1).trim()).join(", ")}
                </TableCell>
              )}
            </TableRow>
          );
        })}

        {!rows.length && (
          <TableRow>
            <TableCell colSpan={excelCols.length + (invalid ? 2 : 1)} align="center">
              No {invalid ? "invalid" : "valid"} records
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  </TableContainer>
);
type BranchExcelDialogsProps = {
  uploadOpen: boolean;
  selectedFiles: File[];
  onCloseUpload: () => void;
  onSendFiles: () => void;
  importState: ImportState;
  optionFields: OptionFields;
  onCloseImport: () => void;
  onDownloadErrors: () => void;
  onSaveImport: () => void;
};

export function BranchExcelDialogs({
  uploadOpen,
  selectedFiles,
  onCloseUpload,
  onSendFiles,
  importState,
  optionFields,
  onCloseImport,
  onDownloadErrors,
  onSaveImport
}: BranchExcelDialogsProps) {
  const { open, saving, fileName, validRows, invalidRows } = importState;

  return (
    <>
      <Dialog open={uploadOpen} onClose={onCloseUpload} fullWidth maxWidth="sm">
        <DialogTitle sx={excelHeaderSx}>Confirm Selected Files</DialogTitle>

        <DialogContent sx={{ pt: 2 }}>
          <DialogContentText sx={{ mb: 2 }}>
            Review your selected files before validating the branch data. Each file must be 20 MB or smaller.
          </DialogContentText>

          <Stack spacing={1}>
            {selectedFiles.map((file, index) => (
              <Paper key={`${file.name}-${index}`} variant="outlined" sx={{ p: 1.5 }}>
                <Stack direction="row" alignItems="center" spacing={1}>
                  <UploadFileIcon color="action" />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ overflowWrap: "anywhere" }}>{file.name}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {(file.size / (1024 * 1024)).toFixed(2)} MB ·
                      {" "}{/\.xlsx$/i.test(file.name) ? "Branch data" : "Supporting document"}
                    </Typography>
                  </Box>
                </Stack>
              </Paper>
            ))}
          </Stack>

          <Alert severity="info" sx={{ mt: 2 }}>
            XLSX files provide branch rows for validation. PDF and DOCX files
            are listed as supporting documents but are not stored by the
            current JSON-only API.
          </Alert>
        </DialogContent>

        <DialogActions sx={{ p: 2 }}>
          <Button onClick={onCloseUpload}>Cancel</Button>
          <Button variant="contained" onClick={onSendFiles}>Send</Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={open}
        onClose={() => !saving && onCloseImport()}
        fullWidth
        maxWidth="xl"
      >
        <DialogTitle sx={excelHeaderSx}>Excel Import Preview</DialogTitle>

        <DialogContent sx={{ pt: 2 }}>
          <Typography variant="body2" sx={{ mb: 2 }}>
            File: {fileName}
          </Typography>

          <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
            <Chip color="success" label={`Valid records: ${validRows.length}`} />
            <Chip color="error" label={`Invalid records: ${invalidRows.length}`} />
          </Stack>

          <Alert severity="info" sx={{ mb: 2 }}>
            Only valid records will be submitted. Review the invalid records and download their errors if needed.
          </Alert>

          <Typography variant="h6" fontWeight={700} sx={{ mb: 1 }}>
            Valid Records
          </Typography>
          <ExcelPreviewTable rows={validRows} optionFields={optionFields} maxHeight={300} />

          <Divider sx={{ my: 2 }} />

          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
            <Typography variant="h6" fontWeight={700}>Invalid Records</Typography>
            <Button
              startIcon={<DownloadIcon />}
              onClick={onDownloadErrors}
              disabled={!invalidRows.length}
            >
              Download Errors
            </Button>
          </Stack>

          <ExcelPreviewTable
            rows={invalidRows}
            optionFields={optionFields}
            maxHeight={350}
            invalid
          />
        </DialogContent>

        <DialogActions sx={{ p: 2 }}>
          <Button onClick={onCloseImport} disabled={saving}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={onSaveImport}
            disabled={!validRows.length || saving}
          >
            {saving ? "Saving..." : `Save ${validRows.length} Valid Records`}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

export const normalizeExcelRow = (row: ExcelRow, optionFields: OptionFields) => {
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
      const ids = parseIdList(raw);
      data[key] = ids.length ? JSON.stringify(ids) : null;
      continue;
    }
    data[key] = raw;
  }
  return { data, errors };
};

export const processExcelFile = async (
  file: File,
  optionFields: OptionFields
): Promise<Omit<ImportState, "saving">> => {
  if (!file.size) throw new Error("Please select a non-empty Excel file.");

  const workbook = read(await file.arrayBuffer());
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!sheet) throw new Error("The Excel file does not contain a worksheet.");

  const rows = utils.sheet_to_json<unknown[]>(sheet, {
    header: 1, defval: "", blankrows: false
  });
  if (!rows.slice(2).some(row => row.some(cell => String(cell ?? "").trim()))) {
    throw new Error("Please add at least one branch record.");
  }

  await validateExcelFile(file);

  const parsed = utils.sheet_to_json<ExcelRow>(sheet, { range: 1, defval: "" })
    .map(row => normalizeExcelRow(row, optionFields));

  const { data } = await saveBranches(parsed.map(item => item.data), true);
  const serverErrors = new Map<number, string[]>(
    (data.invalidRows as { row: number; errors: string[] }[])
      .map(item => [item.row, item.errors])
  );

  const items = parsed.map((item, index): ImportRow => {
    const fields = new Set(item.errors.map(errorField));
    const errors = (serverErrors.get(index + 3) ?? [])
      .filter(error => !fields.has(errorField(error)));

    return { row: index + 3, data: item.data, errors: [...item.errors, ...errors] };
  });

  return {
    open: true,
    fileName: file.name,
    validRows: items.filter(item => !item.errors.length),
    invalidRows: items.filter(item => item.errors.length)
  };
};

export const saveValidExcelRows = async (rows: ImportRow[]) =>
  (await saveBranches(rows.map(item => item.data))).data as Branch[];

export const downloadTemplate = async () => {
  const workbook = read(await (await getBranchTemplate()).arrayBuffer(), { type: "array" });
  formatBranchWorkbook(workbook);
  writeFile(workbook, "branch-template.xlsx");
};

export const downloadInvalidRows = (
  invalidRows: ImportRow[],
  optionFields: OptionFields
) => {
  const headers = ["Excel Row", ...excelCols.map(([label]) => label), "Validation Errors"];
  const rows = invalidRows.map(item => ({
    "Excel Row": item.row,
    ...Object.fromEntries(excelCols.map(([label, key]) => [
      label, excelValue(key, item.data[key], optionFields)
    ])),
    "Validation Errors": item.errors.join("; ")
  }));

  downloadExcel(rows, headers, "invalid-branches.xlsx", "Invalid Rows");
};