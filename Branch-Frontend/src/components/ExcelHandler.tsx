import {
  Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Alert, Box, Button, Chip, Dialog,
  DialogActions, DialogContent, DialogContentText, DialogTitle, Divider, Stack, Typography
} from "@mui/material";
import { Download as DownloadIcon, UploadFile as UploadFileIcon } from "@mui/icons-material";
import { excelViewCols as excelCols } from "../app/TableColumns";
import {
  excelValue, errorField, excelHeaderSx, type OptionFields, type ImportRow, type ImportState
} from "../app/branchUtils";

type ExcelPreviewTableProps = {
  rows: ImportRow[];
  optionFields: OptionFields;
  maxHeight: number;
  invalid?: boolean;
};

export const ExcelPreviewTable = ({ rows, optionFields, maxHeight, invalid = false }: ExcelPreviewTableProps) => (
  <TableContainer component={Paper} variant="outlined" sx={{ maxHeight }}>
    <Table stickyHeader size="small">
      <TableHead>
        <TableRow>
          <TableCell sx={excelHeaderSx}>
            Excel Row
          </TableCell>
          {excelCols.map(([label, key]) =>
            <TableCell key={key} sx={excelHeaderSx}>
              {label}
            </TableCell>)}
          {invalid &&
            <TableCell sx={excelHeaderSx}>
              Validation Reasons
            </TableCell>}
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map(item => {
          const fields = invalid ? new Set(item.errors.map(errorField)) : null;
          return (
            <TableRow key={item.row}>
              <TableCell>{item.row}</TableCell>
              {excelCols.map(([, key]) => (
                <TableCell key={key} sx={fields?.has(key) ? {
                  bgcolor: "#ffebee", color: "#b71c1c", fontWeight: 700, border: "1px solid #ef9a9a"
                } : undefined}>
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
  uploadOpen, selectedFiles, onCloseUpload, onSendFiles, importState,
  optionFields, onCloseImport, onDownloadErrors, onSaveImport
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

            {selectedFiles.map((file, i) => (
              <Paper key={`${file.name}-${i}`} variant="outlined" sx={{ p: 1.5 }}>
                <Stack direction="row" alignItems="center" spacing={1}>
                  <UploadFileIcon color="action" />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ overflowWrap: "anywhere" }}>
                      {file.name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {(file.size / (1024 * 1024)).toFixed(2)} MB · {/\.xlsx$/i.test(file.name)
                        ? "Branch data" : "Supporting document"}
                    </Typography>
                  </Box>
                </Stack>
              </Paper>
            ))}
          </Stack>
          <Alert severity="info" sx={{ mt: 2 }}>
            XLSX files provide branch rows for validation.
            PDF and DOCX files are listed as supporting documents but are not stored by the current JSON-only API.
          </Alert>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={onCloseUpload}>
            Cancel
          </Button>
          <Button variant="contained" onClick={onSendFiles}>
            Send
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={open} onClose={() => !saving && onCloseImport()} fullWidth maxWidth="xl">
        <DialogTitle sx={excelHeaderSx}>
          Excel Import Preview
        </DialogTitle>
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
            <Typography variant="h6" fontWeight={700}>
              Invalid Records
            </Typography>
            <Button startIcon={<DownloadIcon />}
              onClick={onDownloadErrors} disabled={!invalidRows.length}>
              Download Errors
            </Button>
          </Stack>
          <ExcelPreviewTable rows={invalidRows} optionFields={optionFields} maxHeight={350} invalid />
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={onCloseImport} disabled={saving}>Cancel</Button>
          <Button variant="contained" onClick={onSaveImport} disabled={!validRows.length || saving}>
            {saving ? "Saving..." : `Save ${validRows.length} Valid Records`}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}