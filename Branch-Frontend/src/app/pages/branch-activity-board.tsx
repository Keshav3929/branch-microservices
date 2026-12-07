import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode, Dispatch, SetStateAction } from "react";
import dayjs from "dayjs";
import {
  Typography, Box, IconButton, Tooltip, Button, Dialog, DialogActions,
  DialogContent, DialogContentText, DialogTitle, SpeedDial, SpeedDialAction,
  Paper, Chip, Stack, Card, Menu, MenuItem, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Alert, Divider
} from "@mui/material";
import {
  List as ListIcon, UploadFile as UploadFileIcon, Download as DownloadIcon,
  Add as AddIcon, Cancel as CancelIcon, Storage as StorageIcon,
  CheckCircle as CheckCircleIcon, Edit as EditIcon, Delete as DeleteIcon,
  Visibility as VisibilityIcon, Domain as DomainIcon, Refresh as RefreshIcon
} from "@mui/icons-material";
import { read, utils, writeFile } from "xlsx-js-style";
import type { MRT_Row, MRT_ColumnDef, MRT_PaginationState, MRT_SortingState } from "material-react-table";
import SearchForm from "./branch-filter";
import BranchHistoryDialog from "./branch-history";
import AddForm from "./add-form";
import UpdateForm from "./update-form";
import BranchHeader from "../../components/Header";
import DataTable, { StatusPill } from "../../components/Table";
import { showSuccess, showError } from "../../components/SweetAlert";
import { useAppDispatch, useAppSelector } from "../../redux/store";
import { fetchBranches, setBranchLocally, removeBranchLocally } from "../../redux/branchSlice";
import { fetchDropdownOptions, fetchUsers, invalidateAnalytics, selectDropdownOptions, selectUsers } from "../../redux/cacheSlice";
import {
  deleteBranch, EMPTY_OPTIONS, getSession, getCounts, saveBranches, validateExcelFile,
  getBranchTemplate, getErrorMessage, getUserName, type Counts
} from "../branchApi";
import { DATE_FMT } from "../filterUtils";
import {
  parseIdList, viewCols, excelValue, formatBranchWorkbook, downloadExcel,
  exportBranchExcel, getOptionFields, branchBodyProps, branchHeadProps,
  pageHeaderCardSx, pageHeaderIconSx, removeFilterChip, getFilterChips,
  type BranchFilters, type FilterChip, type OptionFields
} from "../branchUtils";
import type { Branch } from "../../types/BranchSchema";

type Tile = "total" | "active" | "inactive";
type Scope = "all" | "date";
type ModeState = { filters: BranchFilters; applied: BranchFilters; datesApplied: boolean };
type ExcelRow = Record<string, unknown>;
const excelHeaderSx = { bgcolor: "#17324d", color: "#fff", fontWeight: 700 };
const excelFirstHeaderSx = { bgcolor: "#17324d", color: "#fff" };
type ImportRow = { row: number; data: ExcelRow; errors: string[] };
type ImportState = { open: boolean; fileName: string; validRows: ImportRow[]; invalidRows: ImportRow[]; saving: boolean };
const PAGE_SIZE = 10;
const EMPTY_COUNTS: Counts = { total: 0, active: 0, inactive: 0 };
const EMPTY_IMPORT: ImportState = { open: false, fileName: "", validRows: [], invalidRows: [], saving: false };
const createFilters = (status: string[] = ["Active"]): BranchFilters => ({
  search: "", branchType: [], organizationId: [], regionId: [], countryId: [], status,
  createdDateFrom: dayjs().subtract(7, "day").format(DATE_FMT), createdDateTo: dayjs().format(DATE_FMT)
});
const defaults = () => createFilters();
const clearedDefaults = () => createFilters([]);

const createInitialModes = (): Record<Scope, ModeState> => {
  const all = defaults();
  const date = defaults();

  return {
    all: {
      filters: all,
      applied: { ...all, createdDateFrom: "", createdDateTo: "" },
      datesApplied: false
    },
    date: {
      filters: date,
      applied: date,
      datesApplied: true
    }
  };
};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const getActualFilters = (f: BranchFilters) => {
  const status = [...f.status].sort();

  return {
    search: f.search?.trim() || "",
    branchType: f.branchType,
    organizationId: f.organizationId,
    regionId: f.regionId,
    countryId: f.countryId,
    status: same(status, ["Active"]) ? [] : status
  };
};

const hasActualFilters = (f: BranchFilters) => {
  const actual = getActualFilters(f);

  return Boolean(
    actual.search ||
    actual.branchType.length ||
    actual.organizationId.length ||
    actual.regionId.length ||
    actual.countryId.length ||
    actual.status.length
  );
};

const sameActual = (a: BranchFilters, b: BranchFilters, includeDates = false) => {
  const actualA = getActualFilters(a);
  const actualB = getActualFilters(b);

  if (!includeDates) return same(actualA, actualB);

  return same(
    { ...actualA, createdDateFrom: a.createdDateFrom, createdDateTo: a.createdDateTo },
    { ...actualB, createdDateFrom: b.createdDateFrom, createdDateTo: b.createdDateTo }
  );
};

const excelCols = viewCols.slice(0, -4);
const normalizeHeader = (value: string) => value.replace(/\*/g, "").replace(/[^a-z0-9]/gi, "").toLowerCase();
const normalizeExcelRow = (row: ExcelRow, optionFields: OptionFields) => {
  const lookup = new Map(Object.entries(row).map(([k, v]) => [normalizeHeader(k), v]));
  const data: ExcelRow = {};
  const errors: string[] = [];
  for (const [label, key] of excelCols) {
    const raw = String(lookup.get(normalizeHeader(key)) ?? lookup.get(normalizeHeader(label)) ?? "").trim();
    const options = optionFields[key];
    if (!raw) data[key] = null;
    else if (options) {
      const match = options.find(o => o.name.trim().toLowerCase() === raw.toLowerCase() || String(o.id) === raw);
      data[key] = match?.id ?? null;
      if (!match) errors.push(`${key}: Invalid ${label}: "${raw}". Use a valid option name.`);
    } else if (key === "latitude" || key === "longitude") {
      data[key] = Number.isFinite(Number(raw)) ? Number(raw) : null;
      if (data[key] === null) errors.push(`${key}: ${label} must be a number`);
    } else if (key === "status") {
      const status = /^(active|true)$/i.test(raw) ? true : /^(inactive|false)$/i.test(raw) ? false : null;
      data[key] = status;
      if (status === null) errors.push(`${key}: Status must be Active or Inactive`);
    } else if (key === "departmentIds" || key === "serviceIds") {
      const list = parseIdList(raw);
      data[key] = list.length ? JSON.stringify(list) : null;
    } else data[key] = raw;
  }
  return { data, errors };
};
const errorField = (error: string) => error.split(":")[0].trim();
const errorFields = (item: ImportRow) => new Set(item.errors.map(errorField));

export default function BranchManagement() {
  const dispatch = useAppDispatch();
  const isAdmin = getSession()?.role === "ADMIN";
  const { branches, totalElements, loading, error } = useAppSelector((state) => state.branch);
  const excelInputRef = useRef<HTMLInputElement>(null);
  const dropdownCache = useAppSelector(selectDropdownOptions);
  const usersCache = useAppSelector(selectUsers);
  const dropdownOptions = dropdownCache.data;
  const users = usersCache.data ?? [];
  const optionsData = dropdownOptions ?? EMPTY_OPTIONS;
  const optionFields = useMemo(() => getOptionFields(optionsData), [optionsData]);
  const [counts, setCounts] = useState<Record<Scope, Counts>>({ all: EMPTY_COUNTS, date: EMPTY_COUNTS });
  const [branchesVersion, setBranchesVersion] = useState(0);
  const [scope, setScope] = useState<Scope>("all");
  const [modes, setModes] = useState<Record<Scope, ModeState>>(createInitialModes);
  const { filters, applied } = modes[scope];
  const patchMode = (patch: Partial<ModeState>) => setModes(m => ({ ...m, [scope]: { ...m[scope], ...patch } }));
  const setFilters: Dispatch<SetStateAction<BranchFilters>> = next => setModes(m => ({ ...m, [scope]: { ...m[scope], filters: typeof next === "function" ? next(m[scope].filters) : next } }));
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [editBranch, setEditBranch] = useState<Branch | null>(null);
  const [viewBranch, setViewBranch] = useState<Branch | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [pagination, setPagination] = useState<MRT_PaginationState>({ pageIndex: 0, pageSize: PAGE_SIZE });
  const [sorting, setSorting] = useState<MRT_SortingState>([]);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploadConfirmOpen, setUploadConfirmOpen] = useState(false);
  const [dialOpen, setDialOpen] = useState(false);
  const [excelMenu, setExcelMenu] = useState<{ top: number; left: number } | null>(null);
  const [importState, setImportState] = useState<ImportState>(EMPTY_IMPORT);
  const [searchResetKey, setSearchResetKey] = useState(0);
  const resetPage = () => setPagination(p => p.pageIndex ? { ...p, pageIndex: 0 } : p);
  const statusFilter = applied.status.length === 1 ? applied.status[0] === "Active" : undefined;
  const selectedTile: Tile = statusFilter === undefined ? "total" : statusFilter ? "active" : "inactive";

  // Fetch dropdown options and users from shared cache on mount
  useEffect(() => {
    dispatch(fetchDropdownOptions());
    dispatch(fetchUsers());
  }, [dispatch]);

  const datesApplied = modes[scope].datesApplied;
  const dateRange = useMemo(() => {
    const applyDates = scope === "date" || datesApplied;
    return applyDates
      ? { createdDateFrom: applied.createdDateFrom || undefined, createdDateTo: applied.createdDateTo || undefined } : {};
  }, [scope, datesApplied, applied.createdDateFrom, applied.createdDateTo]);
  const query = useMemo(() => ({
    filters: { search: applied.search.trim() || undefined, organizationId: applied.organizationId, regionId: applied.regionId, countryId: applied.countryId, branchType: applied.branchType, status: statusFilter, ...dateRange },
    page: { page: pagination.pageIndex, size: pagination.pageSize, sort: sorting[0] ? `${sorting[0].id},${sorting[0].desc ? "desc" : "asc"}` : undefined },
    _v: branchesVersion
  }), [applied, statusFilter, dateRange, pagination, sorting, branchesVersion]);

  useEffect(() => {
    const request = dispatch(fetchBranches(query));
    const run = async () => {
      try { await request.unwrap(); }
      catch (e) { if ((e as { name?: string })?.name !== "AbortError") void showError("Error!", "Failed to load branches."); }
    };
    void run();
    return () => request.abort();
  }, [dispatch, query]);


  useEffect(() => {
    const controller = new AbortController();
    const countParams = scope === "date"
      ? { createdDateFrom: modes.date.applied.createdDateFrom || undefined, createdDateTo: modes.date.applied.createdDateTo || undefined }
      : {};
    const run = async () => {
      try {
        const nextCounts = await getCounts(countParams, controller.signal);
        if (!controller.signal.aborted) {
          setCounts(c => ({ ...c, [scope]: nextCounts }));
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error("Failed to fetch branch counts:", error);
        }
      }
    };
    void run();
    return () => controller.abort();
  }, [ scope, modes.date.applied.createdDateFrom, modes.date.applied.createdDateTo, branchesVersion ]);

  const afterChange = () => {
    setBranchesVersion(v => v + 1);
    dispatch(invalidateAnalytics());
    window.dispatchEvent(new Event("notifications-updated"));
  };
  const handleSaveSuccess = (saved: Branch[]) => {
    saved.filter(b => statusFilter === undefined || b.status === statusFilter).forEach(b => dispatch(setBranchLocally(b)));
    afterChange();
  };
  const handleUpdateSuccess = (branch: Branch) => {
    dispatch(statusFilter !== undefined && branch.status !== statusFilter ? removeBranchLocally(branch.id) : setBranchLocally(branch));
    afterChange();
  };
  const applyFilters = (next: BranchFilters, reset = true, includeDates = true) => {
    const trimmed = { ...next, search: next.search?.trim() || "" };
    const shouldApplyDates = scope === "date" || (includeDates && !!trimmed.createdDateFrom && !!trimmed.createdDateTo);
    const appliedNext = shouldApplyDates
      ? trimmed
      : { ...trimmed, createdDateFrom: "", createdDateTo: "" };
    patchMode({
      applied: appliedNext,
      datesApplied: shouldApplyDates
    });
    if (reset) resetPage();
  };
  const handleApplyFilters = (nextFilters?: BranchFilters) => {
    const target = nextFilters ? { ...nextFilters } : { ...filters };
    if (!hasActualFilters(target) && sameActual(target, applied, true) && scope === "all" && !modes[scope].datesApplied
    ) return;

    const includeDates = true;
    if (sameActual(target, applied, includeDates) && modes[scope].datesApplied === (scope === "date" || (modes[scope].datesApplied && hasActualFilters(target)))) return;
    applyFilters(target);
  };
  const handleResetFilters = () => {
    const f = defaults();
    const a = scope === "all" ? { ...f, createdDateFrom: "", createdDateTo: "" } : f;
    if (same(modes[scope].filters, f) && same(modes[scope].applied, a) && modes[scope].datesApplied === (scope === "date")) return;
    patchMode({ filters: f, applied: a, datesApplied: scope === "date" });
    setSearchResetKey(k => k + 1);
    resetPage();
  };
  const handleReload = () => {
    setModes(createInitialModes());
    setScope("all");
    setPagination({ pageIndex: 0, pageSize: PAGE_SIZE });
    setSorting([]);
    setShowMoreFilters(false);
    setCounts({ all: EMPTY_COUNTS, date: EMPTY_COUNTS });
    setSearchResetKey(k => k + 1);
    afterChange();
  };
  const handleClearSearch = () => {
    if (scope === "all") { handleResetFilters(); return; }
    const target = { ...applied, search: "" };
    if (same(target, applied)) return;
    applyFilters(target);
  };
  const switchScope = (next: Scope) => {
    if (next === scope) return;
    const d = defaults();
    const a = next === "all" ? { ...d, createdDateFrom: "", createdDateTo: "" } : d;
    setModes(m => ({ ...m, [next]: { filters: d, applied: a, datesApplied: next === "date" } }));
    setSearchResetKey(k => k + 1);
    setScope(next);
    resetPage();
  };

  const pickStatus = (id: Tile) => {
    if (id === "total") {
      const cleared = { ...filters, ...clearedDefaults() };
      const datesApplied = scope === "date";

      const appliedNext = datesApplied
        ? cleared
        : { ...cleared, createdDateFrom: "", createdDateTo: "" };

      patchMode({
        filters: cleared,
        applied: appliedNext,
        datesApplied
      });

      resetPage();
      return;
    }
    const status = [id === "active" ? "Active" : "Inactive"];
    const nextApplied = { ...applied, status };

    patchMode({
      filters: { ...filters, status },
      applied: nextApplied,
      datesApplied: modes[scope].datesApplied
    });
    resetPage();
  };

  const handleDelete = async (id: number) => {
    setDeleteId(null);
    try {
      const message = await deleteBranch(id);
      const branch = branches.find(b => b.id === id);
      if (branch) dispatch(statusFilter === true ? removeBranchLocally(id) : setBranchLocally({ ...branch, status: false }));
      if (viewBranch?.id === id) setViewBranch(null);
      afterChange();
      await showSuccess("Success!", (typeof message === "string" && message) || "Branch deactivated successfully.");
    } catch {
      await showError("Error!", "Delete failed.");
    }
  };

  const removeChip = (chip: FilterChip) => {
    const next = {
      ...removeFilterChip(applied, chip),
      createdDateFrom: filters.createdDateFrom,
      createdDateTo: filters.createdDateTo
    };
    if (chip.key === "search") setSearchResetKey(k => k + 1);
    setFilters(next);
    applyFilters(next, true, datesApplied);
  };
  // ----------------------- Excel upload and validation -----------------------
  const handleFileSelection = async (files: File[]) => {
    if (!files.length) return;
    const unsupported = files.find(file => !/\.(pdf|docx|xlsx)$/i.test(file.name));
    const oversized = files.find(file => file.size > 20 * 1024 * 1024);
    if (unsupported) return void showError("Unsupported file", `${unsupported.name} is not a PDF, DOCX, or XLSX file.`);
    if (oversized) return void showError("File too large", `${oversized.name} exceeds the 20 MB limit.`);
    setSelectedFiles(files);
    setUploadConfirmOpen(true);
  };
  const sendSelectedFiles = async () => {
    const excelFiles = selectedFiles.filter(file => /\.xlsx$/i.test(file.name));
    if (excelFiles.length !== 1) {
      await showError("XLSX file required", "Select exactly one XLSX file for branch import. PDF and DOCX files are supporting documents and are not converted into branch records.");
      return;
    }
    setUploadConfirmOpen(false);
    await handleExcelUpload(excelFiles[0]);
  };

  const handleExcelUpload = async (file: File) => {
    if (!file.size) return void showError("Empty file", "Please select a non-empty Excel file.");
    try {
      const workbook = read(await file.arrayBuffer());
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = sheet ? utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: "", blankrows: false }) : [];
      if (!rows.slice(2).some(row => row.some(cell => String(cell ?? "").trim() !== ""))) {
        return void showError("Empty file", "Please add at least one branch record.");
      }
      await validateExcelFile(file);
      const parsed = utils.sheet_to_json<ExcelRow>(sheet, { range: 1, defval: "" }).map(row => normalizeExcelRow(row, optionFields));
      const { data } = await saveBranches(parsed.map(p => p.data), true);
      const serverErrors = new Map<number, string[]>((data.invalidRows as { row: number; errors: string[] }[]).map(r => [r.row, r.errors]));
      const items: ImportRow[] = parsed.map((p, i) => {
        const localFields = new Set(p.errors.map(errorField));
        const fromServer = (serverErrors.get(i + 3) ?? []).filter(e => !localFields.has(errorField(e)));
        return { row: i + 3, data: p.data, errors: [...p.errors, ...fromServer] };
      });
      setImportState({ open: true, fileName: file.name, validRows: items.filter(i => !i.errors.length), invalidRows: items.filter(i => i.errors.length), saving: false });
    } catch (err) {
      const msg = getErrorMessage(err, "Unable to process the Excel file. Please check its format.");
      await showError("Import failed", msg);
    }
  };

  const saveValidExcelRows = async () => {
    if (!importState.validRows.length) return;
    setImportState(s => ({ ...s, saving: true }));
    try {
      const saved = (await saveBranches(importState.validRows.map(item => item.data))).data as Branch[];
      handleSaveSuccess(saved);
      setImportState(EMPTY_IMPORT);
      await showSuccess("Import complete", `${saved.length} branch record(s) saved successfully.`);
    } catch (err) {
      setImportState(s => ({ ...s, saving: false }));
      await showError("Import failed", getErrorMessage(err, "The server could not save the valid records."));
    }
  };
  const downloadTemplate = async () => {
    try {
      const templateBlob = await getBranchTemplate();
      const workbook = read(await templateBlob.arrayBuffer(), { type: "array" });
      formatBranchWorkbook(workbook);
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const headers = utils.sheet_to_json<string[]>(sheet, { header: 1, defval: "" })[1];
      const demo: Record<string, unknown> = { "Branch Code": "BR0030", "Branch Name": "Delhi Central Branch", "Communication Name": "Delhi 17", "Organization": "Organization 1", "Branch Type": "Hospital", "Working Hours": "Morning Shift", "Region": "North", "Country": "India", "State": "Delhi", "City": "Delhi", "Area": "Connaught Place", "Zip Code": "110001", "Latitude": 28.6328, "Longitude": 77.2197, "Address Line 1": "12 Parliament Street", "Address Line 2": "Near Metro Station", "Contact Person": "Rahul Sharma", "Mobile Number": "9876543210", "Telephone": "0114567890", "Email ID": "rahul.sharma@example.com", "Working Days": "Monday,Tuesday,Wednesday,Thursday,Friday", "Departments": "HR", "Services": "Emergency", "Status": "Active", "Branch Logo": "", "Supporting Documents": "", "Remarks": "Test branch - Organization 1, North, India, Delhi" };
      const demoValues = new Map(Object.entries(demo).map(([key, value]) => [normalizeHeader(key), value]));
      const demoRow = headers.map(header => demoValues.get(normalizeHeader(String(header).replace(/\*$/, ""))) ?? "");
      utils.sheet_add_aoa(sheet, [demoRow], { origin: "A3" });
      const range = utils.decode_range(sheet["!ref"] ?? "A1");
      range.e.r = Math.max(range.e.r, 2);
      range.e.c = Math.max(range.e.c, demoRow.length - 1);
      sheet["!ref"] = utils.encode_range(range);
      writeFile(workbook, "branch-template.xlsx");
    } catch {
      await showError("Error!", "Failed to download branch template.");
    }
  };
  const downloadInvalidRows = () => {
    const headers = ["Excel Row", ...excelCols.map(([label]) => label), "Validation Errors"];
    const rows = importState.invalidRows.map(item => ({ "Excel Row": item.row, ...Object.fromEntries(excelCols.map(([label, key]) => [label, excelValue(key, item.data[key], optionFields)])), "Validation Errors": item.errors.join("; ") }));
    downloadExcel(rows, headers, "invalid-branches.xlsx", "Invalid Rows");
  };
  const downloadAllBranches = () => exportBranchExcel(branches, optionsData, users);
  const columns: MRT_ColumnDef<Branch>[] = [
    {
      accessorKey: "branchCode", header: "Branch Code", size: 100, enableSorting: true,
      Cell: ({ row }: { row: MRT_Row<Branch> }) => (
        <Button variant="text" size="small" onClick={() => setViewBranch(row.original)} sx={{ textTransform: "none", fontWeight: 600, minWidth: 0, p: 0, color: "primary.main", "&:hover": { textDecoration: "underline", bgcolor: "transparent" } }}>
          {row.original.branchCode}
        </Button>)
    },
    { accessorKey: "branchName", header: "Branch Name", size: 160, enableSorting: true },
    { id: "organizationId", header: "Organization", size: 140, accessorFn: (row: Branch) => optionsData.organizations.find(x => Number(x.id) === Number(row.organizationId))?.name },
    { accessorKey: "branchType", header: "Branch Type", enableSorting: true },
    { id: "regionId", header: "Region", size: 100, accessorFn: (row: Branch) => optionsData.regions.find(x => Number(x.id) === Number(row.regionId))?.name },
    { id: "cityId", header: "City", size: 150, accessorFn: (row: Branch) => optionsData.cities.find(x => Number(x.id) === Number(row.cityId))?.name },
    { accessorKey: "mobile", header: "Mobile", size: 150 },
    { accessorKey: "email", header: "Email", size: 230 },
    { accessorKey: "status", header: "Status", size: 130, Cell: ({ row }: { row: MRT_Row<Branch> }) => <StatusPill active={!!row.original.status} /> },
    {
      id: "createdBy", header: "Created By", size: 100,
      accessorFn: (row: Branch) => getUserName(row.createdBy, users)
    },
    { accessorKey: "createdAt", header: "Created At", size: 200, enableSorting: true },
    {
      id: "updatedBy", header: "Updated By", size: 100,
      accessorFn: (row: Branch) => getUserName(row.updatedBy, users)
    },
    { accessorKey: "updatedAt", header: "Updated At", size: 200 }
  ].map(column => ({ ...column, enableSorting: column.enableSorting ?? false, muiTableHeadCellProps: branchHeadProps, muiTableBodyCellProps: branchBodyProps }));

  const displayCounts = counts[scope];
  const tiles = [
    ["total", "Total Branches", displayCounts.total, "stat-card-total", <StorageIcon />],
    ["active", "Active", displayCounts.active, "stat-card-active", <CheckCircleIcon />],
    ["inactive", "Inactive", displayCounts.inactive, "stat-card-inactive", <CancelIcon />]
  ] as const;
  const rowActions = (branch: Branch) => {
    const actions: { title: string; color: "info" | "primary" | "error"; icon: ReactNode; run: () => void }[] = [
      { title: "View History", color: "info", icon: <VisibilityIcon fontSize="small" />, run: () => setViewBranch(branch) },
      ...(isAdmin ? [{ title: "Edit Branch", color: "primary" as const, icon: <EditIcon fontSize="small" />, run: () => setEditBranch(branch) }] : []),
      ...(isAdmin && branch.status ? [{ title: "Delete Branch", color: "error" as const, icon: <DeleteIcon fontSize="small" />, run: () => setDeleteId(branch.id) }] : [])
    ];
    return (
      <Stack direction="row" spacing={0.5}>
        {actions.map(action => (
          <Tooltip key={action.title} title={action.title}><IconButton size="small" color={action.color} onClick={action.run}>{action.icon}</IconButton></Tooltip>
        ))}
      </Stack>
    );
  };

  return (
    <div className="branch-content-wrap">
      <BranchHeader />
      <Card elevation={0} sx={pageHeaderCardSx}>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Box sx={pageHeaderIconSx}><DomainIcon sx={{ fontSize: 24 }} /></Box>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 800, color: "#0f172a", letterSpacing: -0.5 }}>Branch Master</Typography>
            <Typography variant="body2" sx={{ color: "text.secondary", fontWeight: 500 }}>Manage branches, monitor operations, and organizational hierarchy</Typography>
          </Box>
        </Stack>
        <Stack direction="row" spacing={1.5} alignItems="center" useFlexGap flexWrap="wrap">
          <Tooltip title="Reload Branch Page">
            <IconButton size="small" onClick={handleReload} sx={{ border: "1px solid #cbd5e1", bgcolor: "#fff", "&:hover": { bgcolor: "#f1f5f9" } }}>
              <RefreshIcon sx={{ fontSize: 20, color: "#17324d" }} />
            </IconButton>
          </Tooltip>
        </Stack>
      </Card>
      <div className="dashboard-top-grid">
        <SearchForm key={searchResetKey} filters={filters} appliedFilters={applied} setFilters={setFilters} onApply={handleApplyFilters} onReset={handleResetFilters} onClearSearch={handleClearSearch} showMoreFilters={showMoreFilters} setShowMoreFilters={setShowMoreFilters} optionsData={optionsData}
          renderChips={() => {
            const dateChips = getFilterChips(filters, optionsData).filter(chip => chip.key === "createdDateFrom" || chip.key === "createdDateTo");
            const otherChips = getFilterChips(applied, optionsData).filter(chip => chip.key !== "createdDateFrom" && chip.key !== "createdDateTo");
            const allChips = [...dateChips, ...otherChips];
            return (
              <Paper elevation={0} sx={{ mt: 2, p: 1.5, bgcolor: "#fff", border: "1px solid #e2e8f0", borderRadius: 2 }} >
                <Stack direction="row" alignItems="center" spacing={2}>
                  <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ flex: 1, minWidth: 0 }} >
                    {allChips.map(chip => (
                      <Chip key={`${chip.key}-${chip.value}`} label={chip.label} size="small" variant="outlined" onDelete={chip.key === "createdDateFrom" || chip.key === "createdDateTo" ? undefined : () => removeChip(chip)} />
                    ))}
                  </Stack>
                  <IconButton title="Download Excel" onClick={e => { const r = e.currentTarget.getBoundingClientRect(); setExcelMenu({ top: r.top, left: r.left }); }} sx={{ flexShrink: 0, bgcolor: "#434e67", color: "#fff", borderRadius: 2, "&:hover": { bgcolor: "#7f8cac" } }}> <DownloadIcon /> </IconButton>
                </Stack>
              </Paper>
            );
          }}
          renderBelowFilters={
            <Box sx={{ width: "100%", minWidth: 0 }}>
              <Stack direction="row" spacing={1} sx={{ mb: 1.5 }}>
                {(["all", "date"] as const).map(id => (
                  <Button key={id} variant={scope === id ? "contained" : "outlined"} size="small"
                    onClick={() => switchScope(id)} sx={{ textTransform: "none", borderRadius: 2, px: 1.5, py: 0.4, fontSize: "0.76rem", fontWeight: 700, bgcolor: scope === id ? "#17324d" : "#fff", color: scope === id ? "#fff" : "#475569", borderColor: scope === id ? "#17324d" : "#cbd5e1", "&:hover": { bgcolor: scope === id ? "#0f2032" : "#f1f5f9", borderColor: scope === id ? "#0f2032" : "#94a3b8" } }}
                  > {id === "all" ? "Since Beginning" : "By Chosen Date"}
                  </Button>
                ))}
              </Stack>
              <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 1, width: "100%", minWidth: 0 }}>
                {tiles.map(([id, label, count, classType, icon]) => (
                  <Paper key={id} className={`stat-card ${classType}`} elevation={0} onClick={() => pickStatus(id)} sx={{ cursor: "pointer", minWidth: 0, outline: selectedTile === id && id !== "total" ? "3px solid #f5f6f8" : "none", outlineOffset: 2 }}>
                    <span className="stat-label">{icon} {label}</span>
                    <span className="stat-count">{count}</span>
                  </Paper>
                ))}
              </Box>
            </Box>
          }
        />
      </div>
      {error && <p>{error}</p>}
      <DataTable<Branch>
        data={branches} columns={columns} getRowId={(branch: Branch) => String(branch.id)}
        pageSize={PAGE_SIZE} loading={loading}
        serverSide={{ rowCount: totalElements, pagination, sorting, onPaginationChange: setPagination, onSortingChange: setSorting }}
        renderTopToolbarCustomActions={() => (
          <Box sx={{ display: "flex", justifyContent: "flex-end", width: "100%", px: 1, py: 1 }}>
            <Typography variant="subtitle1" fontWeight={700}>Branches found: {totalElements}</Typography>
          </Box>
        )}
        emptyMessage="No branches found matching the current criteria"
        enableRowActions renderRowActions={rowActions}
      />
      <input ref={excelInputRef} hidden multiple type="file" accept=".pdf,.docx,.xlsx" onChange={event => { void handleFileSelection(Array.from(event.target.files ?? [])); event.target.value = ""; }} />
      <SpeedDial ariaLabel="Branch actions" icon={<ListIcon />} open={dialOpen} onOpen={() => setDialOpen(true)} onClose={() => setDialOpen(false)} sx={{ position: "fixed", right: 30, bottom: 80, zIndex: 1200 }} >
        {isAdmin && <SpeedDialAction icon={<AddIcon />} tooltipTitle="Add New Branch" slotProps={{ fab: { sx: { bgcolor: "#2529fc", color: "#fff", "&:hover": { bgcolor: "#3930b8" } } } }}
          onClick={(e) => {
            e.currentTarget.blur();
            setDialOpen(false);
            setAddOpen(true);
          }} />}
        <SpeedDialAction icon={<DownloadIcon />} tooltipTitle="Download Excel" slotProps={{ fab: { sx: { bgcolor: "#434e67", color: "#fff", "&:hover": { bgcolor: "#7f8cac" } } } }}
          onClick={(e) => {
            e.currentTarget.blur();
            const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
            setDialOpen(false);
            setExcelMenu({ top: r.top, left: r.left });
          }}
        />
        {isAdmin && <SpeedDialAction icon={<UploadFileIcon />} tooltipTitle="Upload Excel" slotProps={{ fab: { sx: { bgcolor: "#c107b2", color: "#fff", "&:hover": { bgcolor: "#983f91" } } } }}
          onClick={(e) => {
            e.currentTarget.blur();
            setDialOpen(false);
            excelInputRef.current?.click();
          }}
        />}
      </SpeedDial>
      <Menu open={!!excelMenu} onClose={() => setExcelMenu(null)} anchorReference="anchorPosition" anchorPosition={excelMenu ?? undefined}>
        <MenuItem onClick={() => { void downloadTemplate(); setExcelMenu(null); }}> Download Template </MenuItem>
        <MenuItem onClick={() => { downloadAllBranches(); setExcelMenu(null); }}> Download All Branch Records </MenuItem>
      </Menu>
      <Dialog open={uploadConfirmOpen} onClose={() => setUploadConfirmOpen(false)} fullWidth maxWidth="sm" >
        <DialogTitle sx={excelHeaderSx}> Confirm Selected Files </DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          <DialogContentText sx={{ mb: 2 }}> Review your selected files before validating the branch data. Each file must be 20 MB or smaller. </DialogContentText>
          <Stack spacing={1}>
            {selectedFiles.map((file, index) => (
              <Paper key={`${file.name}-${index}`} variant="outlined" sx={{ p: 1.5 }}>
                <Stack direction="row" alignItems="center" spacing={1}> <UploadFileIcon color="action" />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ overflowWrap: "anywhere" }}> {file.name} </Typography>
                    <Typography variant="caption" color="text.secondary"> {(file.size / (1024 * 1024)).toFixed(2)} MB {" · "} {/\.xlsx$/i.test(file.name) ? "Branch data" : "Supporting document"} </Typography>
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
          <Button onClick={() => setUploadConfirmOpen(false)}>  Cancel </Button>
          <Button variant="contained" onClick={() => void sendSelectedFiles()}> Send </Button>
        </DialogActions>
      </Dialog>
      {/* Excel validation preview */}
      <Dialog open={importState.open} onClose={() => !importState.saving && setImportState(s => ({ ...s, open: false }))} fullWidth maxWidth="xl">
        <DialogTitle sx={excelHeaderSx}>Excel Import Preview</DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          <Typography variant="body2" sx={{ mb: 2 }}>File: {importState.fileName}</Typography>
          <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
            <Chip color="success" label={`Valid records: ${importState.validRows.length}`} />
            <Chip color="error" label={`Invalid records: ${importState.invalidRows.length}`} />
          </Stack>
          <Alert severity="info" sx={{ mb: 2 }}>Only valid records will be submitted. Review the invalid records and download their errors if needed.</Alert>
          <Typography variant="h6" fontWeight={700} sx={{ mb: 1 }}>Valid Records</Typography>
          <TableContainer component={Paper} variant="outlined" sx={{ maxHeight: 300, mb: 3 }}>
            <Table stickyHeader size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={excelFirstHeaderSx}>Excel Row</TableCell>
                  {excelCols.map(([label, key]) => (<TableCell key={key} sx={excelHeaderSx}>{label}</TableCell>))}
                </TableRow>
              </TableHead>
              <TableBody>{importState.validRows.map(item => (
                <TableRow key={item.row}>
                  <TableCell>{item.row}</TableCell>
                  {excelCols.map(([, key]) => (<TableCell key={key}>{excelValue(key, item.data[key], optionFields)}</TableCell>))}
                </TableRow>
              ))}
                {!importState.validRows.length && (<TableRow><TableCell colSpan={excelCols.length + 1} align="center">No valid records</TableCell></TableRow>)}
              </TableBody>
            </Table>
          </TableContainer>
          <Divider sx={{ mb: 2 }} />
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
            <Typography variant="h6" fontWeight={700}>Invalid Records</Typography>
            <Button startIcon={<DownloadIcon />} onClick={downloadInvalidRows} disabled={!importState.invalidRows.length}>Download Errors</Button>
          </Stack>
          <TableContainer component={Paper} variant="outlined" sx={{ maxHeight: 350 }}>
            <Table stickyHeader size="small">
              <TableHead><TableRow>
                <TableCell sx={{ bgcolor: "#17324d", color: "#fff" }}>Excel Row</TableCell>
                {excelCols.map(([label, key]) => (<TableCell key={key} sx={excelHeaderSx}>{label}</TableCell>))}
                <TableCell sx={excelHeaderSx}>Validation Reasons</TableCell>
              </TableRow></TableHead>
              <TableBody>
                {importState.invalidRows.map(item => {
                  const fields = errorFields(item);
                  return (
                    <TableRow key={item.row}><TableCell>{item.row}</TableCell>
                      {excelCols.map(([, key]) => (<TableCell key={key} sx={fields.has(key) ? { bgcolor: "#ffebee", color: "#b71c1c", fontWeight: 700, border: "1px solid #ef9a9a" } : undefined}>{excelValue(key, item.data[key], optionFields)}</TableCell>))}
                      <TableCell sx={{ color: "#b71c1c", minWidth: 260 }}>{item.errors.map(error => error.slice(error.indexOf(":") + 1).trim()).join(", ")}</TableCell>
                    </TableRow>
                  );
                })}
                {!importState.invalidRows.length && (
                  <TableRow><TableCell colSpan={excelCols.length + 2} align="center">No invalid records</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setImportState(s => ({ ...s, open: false }))} disabled={importState.saving}>Cancel</Button>
          <Button variant="contained" onClick={() => void saveValidExcelRows()} disabled={!importState.validRows.length || importState.saving}>{importState.saving ? "Saving..." : `Save ${importState.validRows.length} Valid Records`}</Button>
        </DialogActions>
      </Dialog>
      <AddForm open={addOpen} onClose={() => setAddOpen(false)} onSuccess={handleSaveSuccess} optionsData={optionsData} />
      <UpdateForm key={editBranch?.id ?? "closed"} open={!!editBranch} branch={editBranch} onClose={() => setEditBranch(null)} onSuccess={handleUpdateSuccess} optionsData={optionsData} />
      <BranchHistoryDialog branch={viewBranch} onClose={() => setViewBranch(null)} optionsData={optionsData} users={users} />
      <Dialog open={deleteId !== null} onClose={() => setDeleteId(null)}>
        <DialogTitle sx={{ fontWeight: 700 }}>Confirm Delete</DialogTitle>
        <DialogContent>
          <DialogContentText>Are you sure you want to delete this branch? This action cannot be undone.</DialogContentText>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button color="primary" variant="contained" onClick={() => setDeleteId(null)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={() => { if (deleteId !== null) void handleDelete(deleteId); }}> Delete </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}