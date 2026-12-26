import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { Typography, Box, IconButton, Tooltip, Button, SpeedDial, SpeedDialAction, Stack, Menu, MenuItem } from "@mui/material";
import {
  List as ListIcon, UploadFile as UploadFileIcon, Download as DownloadIcon,
  Add as AddIcon, Edit as EditIcon, Delete as DeleteIcon,
  Visibility as VisibilityIcon, Domain as DomainIcon, Refresh as RefreshIcon
} from "@mui/icons-material";
import type { MRT_ColumnDef, MRT_PaginationState, MRT_SortingState } from "material-react-table";
import SearchForm, { FilterChip } from "./branch-filter";
import BranchHistoryDialog from "./branch-history";
import AddForm from "./add-form";
import UpdateForm from "./update-form";
import BranchHeader from "../../components/Header";
import DataTable from "../../components/Table";
import { showSuccess, showError } from "../../components/SweetAlert";
import { useAppDispatch, useAppSelector } from "../../redux/store";
import { fetchBranches, setBranchLocally, removeBranchLocally } from "../../redux/branchSlice";
import { fetchDropdownOptions, fetchUsers, invalidateAnalytics, selectDropdownOptions, selectUsers } from "../../redux/cacheSlice";
import { deleteBranch, getSession, getCounts, getErrorMessage } from "../branchApi";
import { Counts, EMPTY_OPTIONS } from "../../types/BranchSchema";
import { downloadTemplate, processExcelFile, saveValidExcelRows, downloadInvalidRows } from "../excelUtils";
import {
  removeFilterChip, same, sameActual, getOptionFields, createFilters, exportBranchExcel,
  createMode, createInitialModes, PAGE_SIZE, EMPTY_COUNTS, type BranchFilters,
  type Tile, type Scope, type ModeState, EMPTY_IMPORT, type ImportState
} from "../branchUtils";
import type { Branch } from "../../types/BranchSchema";
import { createActivityBoardColumns } from "../TableColumns";
import PageHeader from "../../components/PageHeader";
import StatTiles from "../../components/StatTiles";
import ConfirmationDialog from "../../components/ConfirmationDialog";
import { BranchExcelDialogs } from "../../components/ExcelHandler";

export default function BranchManagement() {
  const dispatch = useAppDispatch();
  const isAdmin = getSession()?.role === "ADMIN";
  const { branches, totalElements, loading, error } = useAppSelector((state) => state.branch);
  const excelInputRef = useRef<HTMLInputElement>(null);
  const optionsData = useAppSelector(selectDropdownOptions).data ?? EMPTY_OPTIONS;
  const usersData = useAppSelector(selectUsers).data;
  const users = useMemo(() => usersData ?? [], [usersData]);
  const optionFields = useMemo(() => getOptionFields(optionsData), [optionsData]);
  const [counts, setCounts] = useState<Record<Scope, Counts>>({ all: EMPTY_COUNTS, date: EMPTY_COUNTS });
  const [branchesVersion, setBranchesVersion] = useState(0);
  const [scope, setScope] = useState<Scope>("all");
  const [modes, setModes] = useState<Record<Scope, ModeState>>(createInitialModes);
  const { filters, applied } = modes[scope];
  const patchMode = (patch: Partial<ModeState>) =>
    setModes(m => ({ ...m, [scope]: { ...m[scope], ...patch } }));
  const setFilters: Dispatch<SetStateAction<BranchFilters>> = next =>
    patchMode({ filters: typeof next === "function" ? next(filters) : next });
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
  const resetSearch = () => setSearchResetKey(k => k + 1);
  const statusFilter = applied.status.length === 1 ? applied.status[0] === "Active" : undefined;
  const selectedTile: Tile = statusFilter === undefined ? "total" : statusFilter ? "active" : "inactive";
  const openExcelMenu = (element: HTMLElement) => {
    const { top, left } = element.getBoundingClientRect();
    setExcelMenu({ top, left });
  };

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
      search: applied.search.trim() || undefined, organizationId: applied.organizationId,
      regionId: applied.regionId, countryId: applied.countryId, branchType: applied.branchType,
      status: statusFilter, ...dateRange
    },
    page: {
      page: pagination.pageIndex, size: pagination.pageSize,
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
      } : {};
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
    saved.filter(branch => statusFilter == null || branch.status === statusFilter)
      .forEach(branch => dispatch(setBranchLocally(branch)));
    afterChange();
  };

  const handleUpdateSuccess = (branch: Branch) => {
    dispatch(
      statusFilter !== undefined && branch.status !== statusFilter
        ? removeBranchLocally(branch.id) : setBranchLocally(branch)
    );
    afterChange();
  };

  const applyFilters = (
    next: BranchFilters = filters, includeDates = true
  ) => {
    const trimmed = { ...next, search: next.search?.trim() || "" };
    const shouldApplyDates = scope === "date" || (includeDates && !!trimmed.createdDateFrom && !!trimmed.createdDateTo);
    if (
      sameActual(trimmed, applied, true) && modes[scope].datesApplied === shouldApplyDates
    ) return;
    patchMode({
      applied: shouldApplyDates ? trimmed : { ...trimmed, createdDateFrom: "", createdDateTo: "" },
      datesApplied: shouldApplyDates
    });
    resetPage();
  };

  const handleResetFilters = () => {
    const mode = createMode(scope);
    if (same(modes[scope], mode)) return;
    patchMode(mode);
    resetSearch();
    resetPage();
  };

  const handleReload = () => {
    setModes(createInitialModes());
    setScope("all");
    setPagination({ pageIndex: 0, pageSize: PAGE_SIZE });
    setSorting([]);
    setShowMoreFilters(false);
    setCounts({ all: EMPTY_COUNTS, date: EMPTY_COUNTS });
    resetSearch();
    afterChange();
  };

  const handleClearSearch = () =>
    scope === "all"
      ? handleResetFilters()
      : applied.search && applyFilters({ ...applied, search: "" });

  const switchScope = (next: Scope) => {
    if (next === scope) return;
    setModes(m => ({ ...m, [next]: createMode(next) }));
    resetSearch();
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
      ...removeFilterChip(applied, { key: chip.key as keyof BranchFilters, value: chip.value, label: chip.label }),
      createdDateFrom: filters.createdDateFrom, createdDateTo: filters.createdDateTo
    };
    if (chip.key === "search") resetSearch();
    setFilters(next);
    applyFilters(next, datesApplied);
  };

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
    setImportState((s: ImportState) => ({ ...s, saving: true }));
    try {
      const saved = await saveValidExcelRows(importState.validRows);
      handleSaveSuccess(saved);
      setImportState(EMPTY_IMPORT);
      showSuccess("Import complete", `${saved.length} branch record(s) saved successfully.`);
    } catch (err) {
      setImportState((s: ImportState) => ({ ...s, saving: false }));
      showError("Import failed", getErrorMessage(err, "The server could not save the valid records."));
    }
  };

  const handleDownloadTemplate = () =>
    downloadTemplate().catch(() => showError("Error!", "Failed to download branch template."));

  const columns = useMemo<MRT_ColumnDef<Branch>[]>(
    () => createActivityBoardColumns(optionsData, users, setViewBranch),
    [optionsData, users, setViewBranch]
  );

  const displayCounts = counts[scope];

  const rowActions = (branch: Branch) => (
    <Stack direction="row" spacing={0.5}>
      <Tooltip title="View History">
        <IconButton size="small" color="info" onClick={() => setViewBranch(branch)}>
          <VisibilityIcon fontSize="small" />
        </IconButton>
      </Tooltip>
      {isAdmin && (
        <>
          <Tooltip title="Edit Branch">
            <IconButton size="small" color="primary" onClick={() => setEditBranch(branch)}>
              <EditIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          {branch.status && (
            <Tooltip title="Delete Branch">
              <IconButton size="small" color="error" onClick={() => setDeleteId(branch.id)}>
                <DeleteIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </>
      )}
    </Stack>
  );

  return (
    <div className="branch-content-wrap">
      <BranchHeader />
      <PageHeader
        icon={<DomainIcon sx={{ fontSize: 24 }} />}
        title="Branch Master"
        description="Manage branches, monitor operations, and organizational hierarchy"
        actions={
          <Tooltip title="Reload Branch Page">
            <IconButton size="small"
              onClick={handleReload}
              className="branch-reload-button">
              <RefreshIcon sx={{ fontSize: 20, color: "#17324d" }} />
            </IconButton>
          </Tooltip>
        }
      />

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
          onRemoveChip={removeChip}
          onDownloadExcel={(e) => openExcelMenu(e.currentTarget)}
          renderBelowFilters={
            <Box sx={{ width: "100%", minWidth: 0 }}>
              <Stack direction="row" spacing={1} sx={{ mb: 1.5 }}>
                {(["all", "date"] as const).map(id => (
                  <Button key={id} size="small"
                    variant={scope === id ? "contained" : "outlined"}
                    onClick={() => switchScope(id)}
                    className={`branch-scope-button ${scope === id ? "branch-scope-button-active" : ""}`}
                  >
                    {id === "all" ? "Since Beginning" : "By Chosen Date"}
                  </Button>
                ))}
              </Stack>
              <StatTiles
                counts={displayCounts}
                selectedTile={selectedTile}
                onTileClick={pickStatus}
              />
            </Box>
          }
        />
      </div>

      {error && <p>{error}</p>}

      <DataTable<Branch>
        data={branches}
        columns={columns}
        getRowId={(branch: Branch) => String(branch.id)}
        loading={loading}
        serverSide={{
          rowCount: totalElements,
          pagination, sorting,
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
        ref={excelInputRef} hidden multiple
        type="file" accept=".pdf,.docx,.xlsx"
        onChange={e => {
          void handleFileSelection(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />

      <SpeedDial
        ariaLabel="Branch actions"
        icon={<ListIcon />} open={dialOpen}
        onOpen={() => setDialOpen(true)} onClose={() => setDialOpen(false)}
        sx={{ position: "fixed", right: 30, bottom: 80, zIndex: 1200 }}
      >
        {isAdmin && (
          <SpeedDialAction
            icon={<AddIcon />} tooltipTitle="Add New Branch"
            slotProps={{ fab: { sx: { bgcolor: "#2529fc", color: "#fff", "&:hover": { bgcolor: "#3930b8" } } } }}
            onClick={e => { e.currentTarget.blur(); setDialOpen(false); setAddOpen(true); }}
          />
        )}
        <SpeedDialAction
          icon={<DownloadIcon />} tooltipTitle="Download Excel"
          slotProps={{ fab: { sx: { bgcolor: "#434e67", color: "#fff", "&:hover": { bgcolor: "#7f8cac" } } } }}
          onClick={e => {
            e.currentTarget.blur(); setDialOpen(false); openExcelMenu(e.currentTarget);
          }}
        />
        {isAdmin && (
          <SpeedDialAction
            icon={<UploadFileIcon />} tooltipTitle="Upload Excel"
            slotProps={{ fab: { sx: { bgcolor: "#c107b2", color: "#fff", "&:hover": { bgcolor: "#983f91" } } } }}
            onClick={e => { e.currentTarget.blur(); setDialOpen(false); excelInputRef.current?.click(); }}
          />
        )}
      </SpeedDial>

      <Menu open={!!excelMenu} onClose={() => setExcelMenu(null)}
        anchorReference="anchorPosition" anchorPosition={excelMenu ?? undefined}>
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
        onCloseImport={() => setImportState((s: ImportState) => ({ ...s, open: false }))}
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

      <ConfirmationDialog
        open={deleteId !== null}
        onClose={() => setDeleteId(null)}
        title="Confirm Delete"
        message="Are you sure you want to delete this branch? This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        confirmColor="error"
        confirmDisabled={deleteId === null}
        onConfirm={() => void handleDelete(deleteId!)}
      />
    </div>
  );
}