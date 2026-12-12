import {
  useEffect, useMemo, useRef, useState,
  type Dispatch, type SetStateAction
} from "react";
import dayjs from "dayjs";
import {
  Typography, Box, IconButton, Tooltip, Button, Dialog, DialogActions,
  DialogContent, DialogContentText, DialogTitle, SpeedDial, SpeedDialAction,
  Paper, Chip, Stack, Card, Menu, MenuItem
} from "@mui/material";
import {
  List as ListIcon, UploadFile as UploadFileIcon, Download as DownloadIcon,
  Add as AddIcon, Cancel as CancelIcon, Storage as StorageIcon,
  CheckCircle as CheckCircleIcon, Edit as EditIcon, Delete as DeleteIcon,
  Visibility as VisibilityIcon, Domain as DomainIcon, Refresh as RefreshIcon
} from "@mui/icons-material";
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
  deleteBranch, EMPTY_OPTIONS, getSession, getCounts, getUserName, type Counts
} from "../branchApi";
import { DATE_FMT } from "../filterUtils";
import {
  branchBodyProps, branchHeadProps, pageHeaderCardSx, pageHeaderIconSx, removeFilterChip,
  same, sameActual, getFilterChips, getOptionFields, createFilters, exportBranchExcel, type BranchFilters, type FilterChip
} from "../branchUtils";
import {
  EMPTY_IMPORT, processExcelFile, saveValidExcelRows,
  downloadTemplate, downloadInvalidRows,
  BranchExcelDialogs, type ImportState
} from "../branchExcel";
import { getErrorMessage } from "../branchApi";
import type { Branch } from "../../types/BranchSchema";

type Tile = "total" | "active" | "inactive";
type Scope = "all" | "date";
type ModeState = { filters: BranchFilters; applied: BranchFilters; datesApplied: boolean };

const PAGE_SIZE = 10;
const EMPTY_COUNTS: Counts = { total: 0, active: 0, inactive: 0 };
const isDateChip = (chip: FilterChip) =>
  chip.key === "createdDateFrom" || chip.key === "createdDateTo";

const createMode = (scope: Scope): ModeState => {
  const filters = createFilters();

  return {
    filters,
    applied: scope === "all"
      ? { ...filters, createdDateFrom: "", createdDateTo: "" }
      : filters,
    datesApplied: scope === "date"
  };
};

const createInitialModes = (): Record<Scope, ModeState> => ({
  all: createMode("all"),
  date: createMode("date")
});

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
  const patchMode = (patch: Partial<ModeState>) =>
    setModes(m => ({ ...m, [scope]: { ...m[scope], ...patch } }));
  const setFilters: Dispatch<SetStateAction<BranchFilters>> = next =>
    patchMode({
      filters: typeof next === "function" ? next(filters) : next
    });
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

  const dateRange = useMemo(() =>
    scope === "date" || datesApplied
      ? { createdDateFrom: applied.createdDateFrom || undefined, createdDateTo: applied.createdDateTo || undefined }
      : {},
    [scope, datesApplied, applied.createdDateFrom, applied.createdDateTo]
  );

  const query = useMemo(() => ({
    filters: {
      search: applied.search.trim() || undefined,
      organizationId: applied.organizationId,
      regionId: applied.regionId,
      countryId: applied.countryId,
      branchType: applied.branchType,
      status: statusFilter,
      ...dateRange
    },
    page: {
      page: pagination.pageIndex,
      size: pagination.pageSize,
      sort: sorting[0] ? `${sorting[0].id},${sorting[0].desc ? "desc" : "asc"}` : undefined
    },
    _v: branchesVersion
  }), [applied, statusFilter, dateRange, pagination, sorting, branchesVersion]);

  useEffect(() => {
    const controller = new AbortController();
    const countParams = scope === "date"
      ? {
        createdDateFrom: modes.date.applied.createdDateFrom || undefined,
        createdDateTo: modes.date.applied.createdDateTo || undefined
      }
      : {};

    getCounts(countParams, controller.signal)
      .then(nextCounts => {
        if (!controller.signal.aborted) {
          setCounts(c => ({ ...c, [scope]: nextCounts }));
        }
      })
      .catch(error => {
        if (!controller.signal.aborted) {
          console.error("Failed to fetch branch counts:", error);
        }
      });

    return () => controller.abort();
  }, [scope, modes.date.applied.createdDateFrom, modes.date.applied.createdDateTo, branchesVersion]);

  useEffect(() => {
    const request = dispatch(fetchBranches(query));
    return () => request.abort();
  }, [dispatch, query]);

  const afterChange = () => {
    setBranchesVersion(v => v + 1);
    dispatch(invalidateAnalytics());
    window.dispatchEvent(new Event("notifications-updated"));
  };

  const handleSaveSuccess = (saved: Branch[]) => {
    saved
      .filter(branch => statusFilter === undefined || branch.status === statusFilter)
      .forEach(branch => dispatch(setBranchLocally(branch)));

    afterChange();
  };

  const handleUpdateSuccess = (branch: Branch) => {
    dispatch(
      statusFilter !== undefined && branch.status !== statusFilter
        ? removeBranchLocally(branch.id)
        : setBranchLocally(branch)
    );
    afterChange();
  };

  const applyFilters = (
    next: BranchFilters = filters,
    includeDates = true
  ) => {
    const trimmed = { ...next, search: next.search?.trim() || "" };
    const shouldApplyDates = scope === "date" ||
      (includeDates && !!trimmed.createdDateFrom && !!trimmed.createdDateTo);

    if (
      sameActual(trimmed, applied, true) &&
      modes[scope].datesApplied === shouldApplyDates
    ) return;

    patchMode({
      applied: shouldApplyDates
        ? trimmed
        : { ...trimmed, createdDateFrom: "", createdDateTo: "" },
      datesApplied: shouldApplyDates
    });

    resetPage();
  };

  const handleResetFilters = () => {
    const filters = createFilters();
    const applied = scope === "all" ? { ...filters, createdDateFrom: "", createdDateTo: "" } : filters;

    if (
      same(modes[scope].filters, filters) &&
      same(modes[scope].applied, applied) &&
      modes[scope].datesApplied === (scope === "date")
    ) return;

    patchMode({ filters, applied, datesApplied: scope === "date" });
    setSearchResetKey(key => key + 1);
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
    if (scope === "all") {
      handleResetFilters();
    } else if (applied.search) {
      applyFilters({ ...applied, search: "" });
    }
  };
  const switchScope = (next: Scope) => {
    if (next === scope) return;

    setModes(m => ({ ...m, [next]: createMode(next) }));
    setSearchResetKey(k => k + 1);
    setScope(next);
    resetPage();
  };

  const pickStatus = (id: Tile) => {
    const datesApplied = id === "total" ? scope === "date" : modes[scope].datesApplied;
    const updatedFilters = {
      ...filters,
      ...(id === "total" ? createFilters([]) : { status: [id === "active" ? "Active" : "Inactive"] })
    };

    patchMode({
      filters: updatedFilters,
      applied: datesApplied ? updatedFilters : { ...updatedFilters, createdDateFrom: "", createdDateTo: "" },
      datesApplied
    });

    resetPage();
  };

  const handleDelete = async (id: number) => {
    setDeleteId(null);

    try {
      const message = await deleteBranch(id);
      const branch = branches.find(b => b.id === id);

      if (branch) {
        dispatch(statusFilter ? removeBranchLocally(id) : setBranchLocally({ ...branch, status: false }));
      }

      if (viewBranch?.id === id) setViewBranch(null);

      afterChange();
      await showSuccess("Success!", typeof message === "string" && message
        ? message : "Branch deactivated successfully.");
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
    applyFilters(next, datesApplied);
  };
  // ----------------------- Excel upload and validation -----------------------
  const handleFileSelection = async (files: File[]) => {
    if (!files.length) return;

    const invalid = files.find(file => !/\.(pdf|docx|xlsx)$/i.test(file.name) || file.size > 20 * 1024 * 1024);

    if (invalid) {
      const tooLarge = invalid.size > 20 * 1024 * 1024;
      await showError(
        tooLarge ? "File too large" : "Unsupported file",
        tooLarge ? `${invalid.name} exceeds the 20 MB limit.` : `${invalid.name} is not a PDF, DOCX, or XLSX file.`
      );
      return;
    }

    setSelectedFiles(files);
    setUploadConfirmOpen(true);
  };

  const sendSelectedFiles = async () => {
    const excelFiles = selectedFiles.filter(file => /\.xlsx$/i.test(file.name));

    if (excelFiles.length !== 1) {
      showError(
        "XLSX file required",
        "Select exactly one XLSX file for branch import. PDF and DOCX files are supporting documents and are not converted into branch records."
      );
      return;
    }
    setUploadConfirmOpen(false);
    await handleExcelUpload(excelFiles[0]);
  };
  const handleExcelUpload = async (file: File) => {
    try {
      setImportState({ ...(await processExcelFile(file, optionFields)), saving: false });
    } catch (err) {
      showError("Import failed", getErrorMessage(err, "Unable to process the Excel file. Please check its format."));
    }
  };

  const saveValidExcelRowsHandler = async () => {
    if (!importState.validRows.length) return;

    setImportState(s => ({ ...s, saving: true }));

    try {
      const saved = await saveValidExcelRows(importState.validRows);
      handleSaveSuccess(saved);
      setImportState(EMPTY_IMPORT);
      showSuccess("Import complete", `${saved.length} branch record(s) saved successfully.`);
    } catch (err) {
      setImportState(s => ({ ...s, saving: false }));
      showError("Import failed", getErrorMessage(err, "The server could not save the valid records."));
    }
  };

  const handleDownloadTemplate = () =>
    downloadTemplate().catch(() => showError("Error!", "Failed to download branch template."));

  const columns: MRT_ColumnDef<Branch>[] = [
    {
      accessorKey: "branchCode",
      header: "Branch Code",
      size: 100,
      enableSorting: true,
      Cell: ({ row }: { row: MRT_Row<Branch> }) => (
        <Button variant="text" size="small"
          onClick={() => setViewBranch(row.original)}
          sx={{
            textTransform: "none", fontWeight: 600, minWidth: 0, p: 0, color: "primary.main",
            "&:hover": { textDecoration: "underline", bgcolor: "transparent" }
          }}
        > {row.original.branchCode}
        </Button>
      )
    },
    { accessorKey: "branchName", header: "Branch Name", size: 160, enableSorting: true },
    {
      id: "organizationId",
      header: "Organization",
      size: 140,
      accessorFn: (row: Branch) => optionsData.organizations.find(x => Number(x.id) === Number(row.organizationId))?.name
    },
    { accessorKey: "branchType", header: "Branch Type", enableSorting: true },
    {
      id: "regionId",
      header: "Region",
      size: 100,
      accessorFn: (row: Branch) => optionsData.regions.find(x => Number(x.id) === Number(row.regionId))?.name
    },
    {
      id: "cityId",
      header: "City",
      size: 150,
      accessorFn: (row: Branch) => optionsData.cities.find(x => Number(x.id) === Number(row.cityId))?.name
    },
    { accessorKey: "mobile", header: "Mobile", size: 150 },
    { accessorKey: "email", header: "Email", size: 230 },
    {
      accessorKey: "status",
      header: "Status",
      size: 130,
      Cell: ({ row }: { row: MRT_Row<Branch> }) => <StatusPill active={!!row.original.status} />
    },
    {
      id: "createdBy",
      header: "Created By",
      size: 100,
      accessorFn: (row: Branch) => getUserName(row.createdBy, users)
    },
    { accessorKey: "createdAt", header: "Created At", size: 200, enableSorting: true },
    {
      id: "updatedBy",
      header: "Updated By",
      size: 100,
      accessorFn: (row: Branch) => getUserName(row.updatedBy, users)
    },
    { accessorKey: "updatedAt", header: "Updated At", size: 200 }
  ].map(column => ({
    ...column,
    enableSorting: column.enableSorting ?? false,
    muiTableHeadCellProps: branchHeadProps,
    muiTableBodyCellProps: branchBodyProps
  }));

  const displayCounts = counts[scope];

  const tiles = [
    ["total", "Total Branches", displayCounts.total, "stat-card-total", <StorageIcon />],
    ["active", "Active", displayCounts.active, "stat-card-active", <CheckCircleIcon />],
    ["inactive", "Inactive", displayCounts.inactive, "stat-card-inactive", <CancelIcon />]
  ] as const;

  const rowActions = (branch: Branch) => {
    const actions = [
      {
        title: "View History",
        color: "info" as const,
        icon: <VisibilityIcon fontSize="small" />,
        run: () => setViewBranch(branch)
      },
      ...(isAdmin ? [{
        title: "Edit Branch",
        color: "primary" as const,
        icon: <EditIcon fontSize="small" />,
        run: () => setEditBranch(branch)
      }] : []),
      ...(isAdmin && branch.status ? [{
        title: "Delete Branch",
        color: "error" as const,
        icon: <DeleteIcon fontSize="small" />,
        run: () => setDeleteId(branch.id)
      }] : [])
    ];

    return (
      <Stack direction="row" spacing={0.5}>
        {actions.map(action => (
          <Tooltip key={action.title} title={action.title}>
            <IconButton size="small" color={action.color} onClick={action.run}>
              {action.icon}
            </IconButton>
          </Tooltip>
        ))}
      </Stack>
    );
  };

  return (
    <div className="branch-content-wrap">
      <BranchHeader />

      <Card elevation={0} sx={pageHeaderCardSx}>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Box sx={pageHeaderIconSx}>
            <DomainIcon sx={{ fontSize: 24 }} />
          </Box>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 800, color: "#0f172a", letterSpacing: -0.5 }}>
              Branch Master
            </Typography>
            <Typography variant="body2" sx={{ color: "text.secondary", fontWeight: 500 }}>
              Manage branches, monitor operations, and organizational hierarchy
            </Typography>
          </Box>
        </Stack>

        <Stack direction="row" spacing={1.5} alignItems="center" useFlexGap flexWrap="wrap">
          <Tooltip title="Reload Branch Page">
            <IconButton
              size="small"
              onClick={handleReload}
              sx={{ border: "1px solid #cbd5e1", bgcolor: "#fff", "&:hover": { bgcolor: "#f1f5f9" } }}
            >
              <RefreshIcon sx={{ fontSize: 20, color: "#17324d" }} />
            </IconButton>
          </Tooltip>
        </Stack>
      </Card>

      <div className="dashboard-top-grid">
        <SearchForm
          key={searchResetKey}
          filters={filters}
          appliedFilters={applied}
          setFilters={setFilters}
          onApply={applyFilters}
          onReset={handleResetFilters}
          onClearSearch={handleClearSearch}
          showMoreFilters={showMoreFilters}
          setShowMoreFilters={setShowMoreFilters}
          optionsData={optionsData}
          renderChips={() => {
            const allChips = [
              ...getFilterChips(filters, optionsData).filter(isDateChip),
              ...getFilterChips(applied, optionsData).filter(chip => !isDateChip(chip))
            ];

            return (
              <Paper
                elevation={0}
                sx={{ mt: 2, p: 1.5, bgcolor: "#fff", border: "1px solid #e2e8f0", borderRadius: 2 }}
              >
                <Stack direction="row" alignItems="center" spacing={2}>
                  <Stack
                    direction="row"
                    spacing={1}
                    useFlexGap
                    flexWrap="wrap"
                    sx={{ flex: 1, minWidth: 0 }}
                  >
                    {allChips.map(chip => (
                      <Chip
                        key={`${chip.key}-${chip.value}`}
                        label={chip.label}
                        size="small"
                        variant="outlined"
                        onDelete={isDateChip(chip) ? undefined : () => removeChip(chip)}
                      />
                    ))}
                  </Stack>

                  <IconButton
                    title="Download Excel"
                    onClick={e => {
                      const r = e.currentTarget.getBoundingClientRect();
                      setExcelMenu({ top: r.top, left: r.left });
                    }}
                    sx={{ flexShrink: 0, bgcolor: "#434e67", color: "#fff", borderRadius: 2, "&:hover": { bgcolor: "#7f8cac" } }}
                  >
                    <DownloadIcon />
                  </IconButton>
                </Stack>
              </Paper>
            );
          }}
          renderBelowFilters={
            <Box sx={{ width: "100%", minWidth: 0 }}>
              <Stack direction="row" spacing={1} sx={{ mb: 1.5 }}>
                {(["all", "date"] as const).map(id => (
                  <Button
                    key={id}
                    variant={scope === id ? "contained" : "outlined"}
                    size="small"
                    onClick={() => switchScope(id)}
                    sx={{
                      textTransform: "none", borderRadius: 2, px: 1.5, py: 0.4, fontSize: "0.76rem", fontWeight: 700,
                      bgcolor: scope === id ? "#17324d" : "#fff", color: scope === id ? "#fff" : "#475569",
                      borderColor: scope === id ? "#17324d" : "#cbd5e1",
                      "&:hover": {
                        bgcolor: scope === id ? "#0f2032" : "#f1f5f9",
                        borderColor: scope === id ? "#0f2032" : "#94a3b8"
                      }
                    }}
                  >
                    {id === "all" ? "Since Beginning" : "By Chosen Date"}
                  </Button>
                ))}
              </Stack>

              <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 1, width: "100%", minWidth: 0 }}>
                {tiles.map(([id, label, count, classType, icon]) => (
                  <Paper
                    key={id}
                    className={`stat-card ${classType}`}
                    elevation={0}
                    onClick={() => pickStatus(id)}
                    sx={{
                      cursor: "pointer",
                      minWidth: 0,
                      outline: selectedTile === id && id !== "total" ? "3px solid #f5f6f8" : "none",
                      outlineOffset: 2
                    }}
                  >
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
        data={branches}
        columns={columns}
        getRowId={(branch: Branch) => String(branch.id)}
        pageSize={PAGE_SIZE}
        loading={loading}
        serverSide={{
          rowCount: totalElements,
          pagination,
          sorting,
          onPaginationChange: setPagination,
          onSortingChange: setSorting
        }}
        renderTopToolbarCustomActions={() => (
          <Box sx={{ display: "flex", justifyContent: "flex-end", width: "100%", px: 1, py: 1 }}>
            <Typography variant="subtitle1" fontWeight={700}>
              Branches found: {totalElements}
            </Typography>
          </Box>
        )}
        emptyMessage="No branches found matching the current criteria"
        enableRowActions
        renderRowActions={rowActions}
      />

      <input
        ref={excelInputRef}
        hidden
        multiple
        type="file"
        accept=".pdf,.docx,.xlsx"
        onChange={e => {
          void handleFileSelection(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />

      <SpeedDial
        ariaLabel="Branch actions"
        icon={<ListIcon />}
        open={dialOpen}
        onOpen={() => setDialOpen(true)}
        onClose={() => setDialOpen(false)}
        sx={{ position: "fixed", right: 30, bottom: 80, zIndex: 1200 }}
      >
        {isAdmin && (
          <SpeedDialAction
            icon={<AddIcon />}
            tooltipTitle="Add New Branch"
            slotProps={{ fab: { sx: { bgcolor: "#2529fc", color: "#fff", "&:hover": { bgcolor: "#3930b8" } } } }}
            onClick={e => {
              e.currentTarget.blur();
              setDialOpen(false);
              setAddOpen(true);
            }}
          />
        )}

        <SpeedDialAction
          icon={<DownloadIcon />}
          tooltipTitle="Download Excel"
          slotProps={{ fab: { sx: { bgcolor: "#434e67", color: "#fff", "&:hover": { bgcolor: "#7f8cac" } } } }}
          onClick={e => {
            e.currentTarget.blur();
            const { top, left } = e.currentTarget.getBoundingClientRect();
            setDialOpen(false);
            setExcelMenu({ top, left });
          }}
        />

        {isAdmin && (
          <SpeedDialAction
            icon={<UploadFileIcon />}
            tooltipTitle="Upload Excel"
            slotProps={{ fab: { sx: { bgcolor: "#c107b2", color: "#fff", "&:hover": { bgcolor: "#983f91" } } } }}
            onClick={e => {
              e.currentTarget.blur();
              setDialOpen(false);
              excelInputRef.current?.click();
            }}
          />
        )}
      </SpeedDial>
      <Menu
        open={!!excelMenu}
        onClose={() => setExcelMenu(null)}
        anchorReference="anchorPosition"
        anchorPosition={excelMenu ?? undefined}
      >
        <MenuItem onClick={() => {
          setExcelMenu(null);
          void handleDownloadTemplate();
        }}>
          Download Template
        </MenuItem>
        <MenuItem onClick={() => {
          setExcelMenu(null);
          exportBranchExcel(branches, optionsData, users);
        }}>
          Download All Branch Records
        </MenuItem>
      </Menu>

      <BranchExcelDialogs
        uploadOpen={uploadConfirmOpen}
        selectedFiles={selectedFiles}
        onCloseUpload={() => setUploadConfirmOpen(false)}
        onSendFiles={() => void sendSelectedFiles()}
        importState={importState}
        optionFields={optionFields}
        onCloseImport={() => setImportState(s => ({ ...s, open: false }))}
        onDownloadErrors={() => downloadInvalidRows(importState.invalidRows, optionFields)}
        onSaveImport={() => void saveValidExcelRowsHandler()}
      />
      <AddForm
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onSuccess={handleSaveSuccess}
        optionsData={optionsData}
      />

      <UpdateForm
        key={editBranch?.id ?? "closed"}
        open={!!editBranch}
        branch={editBranch}
        onClose={() => setEditBranch(null)}
        onSuccess={handleUpdateSuccess}
        optionsData={optionsData}
      />

      <BranchHistoryDialog
        branch={viewBranch}
        onClose={() => setViewBranch(null)}
        optionsData={optionsData}
        users={users}
      />

      <Dialog open={deleteId !== null} onClose={() => setDeleteId(null)}>
        <DialogTitle sx={{ fontWeight: 700 }}>Confirm Delete</DialogTitle>

        <DialogContent>
          <DialogContentText>
            Are you sure you want to delete this branch? This action cannot be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button color="primary" variant="contained" onClick={() => setDeleteId(null)}>
            Cancel
          </Button>
          <Button color="error" variant="contained"
            disabled={deleteId === null} onClick={() => void handleDelete(deleteId!)}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}