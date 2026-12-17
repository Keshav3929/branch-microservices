import { excelViewCols } from "../app/branchTableColumns";
import type { ImportState } from "./ExcelHandler";

const excelCols = excelViewCols.slice(0, -4);
export const EMPTY_IMPORT: ImportState = {
  open: false, 
  fileName: "", 
  validRows: [], 
  invalidRows: [],
  saving: false
};

export const excelHeaderSx = { bgcolor: "#17324d", color: "#fff", fontWeight: 700 };
export { excelCols };