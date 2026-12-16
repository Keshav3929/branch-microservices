import { useEffect, useMemo, useRef, useState } from "react";
import { isCancel } from "axios";
import dayjs from "dayjs";
import {
  Alert, Box, CircularProgress, Typography, Stack, ToggleButton,
  ToggleButtonGroup, Card, IconButton, Tooltip, Chip, Paper, Button,
  FormControl, InputLabel, Select, MenuItem
} from "@mui/material";
import {
  Refresh as RefreshIcon, Assessment as AssessmentIcon,
  FilterList as FilterListIcon, FileDownload as FileDownloadIcon
} from "@mui/icons-material";
import type { MRT_PaginationState, MRT_SortingState } from "material-react-table";
import BranchHeader from "../../components/Header";
import ColumnChart from "../../components/ColumnChart";
import PieChart from "../../components/PieChart";
import GaugeChart from "../../components/GaugeChart";
import DashboardChartCard from "../../components/DashboardChartCard";
import DashboardStatTiles from "../../components/DashboardStatTiles";
import BranchDrilldownDialog from "../../components/BranchDrilldownDialog";
import { useAppDispatch, useAppSelector } from "../../redux/store";
import { fetchDropdownOptions, fetchUsers, selectFreshDropdownOptions, selectFreshUsers } from "../../redux/cacheSlice";
import {
  buildSearchRequest, getFilterChips, exportBranchExcel, createFilters,
  removeFilterChip, type BranchFilters, type FilterChip
} from "../branchUtils";
import {
  EMPTY_OPTIONS, searchBranches, getAnalytics, getCreationTrends, getCounts,
  type BranchAnalytics, type CreationTrendsResponse
} from "../branchApi";
import { formatDate, resolveDrilldownFilters } from "../filterUtils";
import DashboardFilterBar from "./dashboard-filter";
import type { Branch } from "../../types/BranchSchema";
import type {
  ChartEngine, TableBreakdownRow, DrilldownPayload
} from "../../types/chartTypes";

type TrendLevel = "yearly" | "monthly" | "weekly" | "daily";

export default function BranchDashboard() {
  const dispatch = useAppDispatch();
  const [engine, setEngine] = useState<ChartEngine>("recharts");
  const [analytics, setAnalytics] = useState<BranchAnalytics | null>(null);
  const [globalCounts, setGlobalCounts] = useState({ total: 0, active: 0, inactive: 0 });
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [filters, setFilters] = useState<BranchFilters>(() => createFilters([]));
  const [appliedFilters, setAppliedFilters] = useState<BranchFilters>(() => createFilters([]));
  const [drilldown, setDrilldown] = useState<DrilldownPayload | null>(null);
  const [drilldownBranches, setDrilldownBranches] = useState<Branch[]>([]);
  const [drilldownLoading, setDrilldownLoading] = useState(false);
  const [drilldownPagination, setDrilldownPagination] = useState<MRT_PaginationState>({ pageIndex: 0, pageSize: 10 });
  const [drilldownSorting, setDrilldownSorting] = useState<MRT_SortingState>([]);
  const [drilldownRowCount, setDrilldownRowCount] = useState(0);
  const [drilldownError, setDrilldownError] = useState(false);
  const drilldownRequestId = useRef(0);
  const [creationTrendsLevel, setCreationTrendsLevel] = useState<TrendLevel>("monthly");
  const [creationTrendsData, setCreationTrendsData] = useState<CreationTrendsResponse | null>(null);
  const [creationTrendsLoading, setCreationTrendsLoading] = useState(false);
  const [creationTrendsError, setCreationTrendsError] = useState<string | null>(null);
  const [weeklySelectedMonth, setWeeklySelectedMonth] = useState<string>("");
  const [refreshKey, setRefreshKey] = useState(0);
  const optionsData = useAppSelector(selectFreshDropdownOptions) ?? EMPTY_OPTIONS;
  const users = useAppSelector(selectFreshUsers) ?? [];
  const availableMonths = useMemo(() =>
    [...new Set(
      (analytics?.creationTrends ?? [])
        .filter(item => /^\d{4}-\d{2}-\d{2}$/.test(item.date))
        .map(item => item.date.slice(0, 7))
    )].sort((a, b) => b.localeCompare(a)),
    [analytics]
  );
  const currentMonth = availableMonths[0] ?? dayjs().format("YYYY-MM");
  const totalFilteredCount = analytics?.total ?? 0;

  useEffect(() => {
    const controller = new AbortController();
    getCounts({}, controller.signal)
      .then(counts => {
        if (!controller.signal.aborted) setGlobalCounts(counts);
      })
      .catch(() => { });
    return () => controller.abort();
  }, [refreshKey]);

  useEffect(() => {
    const controller = new AbortController();
    const loadData = async () => {
      setFailed(false);
      setLoading(true);
      try {
        const [, , analyticsRes] = await Promise.all([
          dispatch(fetchDropdownOptions()).unwrap(),
          dispatch(fetchUsers()).unwrap(),
          getAnalytics(buildSearchRequest(appliedFilters), controller.signal)
        ]);
        if (!controller.signal.aborted) setAnalytics(analyticsRes);
      } catch (err) {
        if (!controller.signal.aborted && !isCancel(err)) setFailed(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    void loadData();
    return () => controller.abort();
  }, [dispatch, appliedFilters, refreshKey]);

  useEffect(() => {
    const controller = new AbortController();
    const searchReq = buildSearchRequest(appliedFilters);
    if (creationTrendsLevel === "weekly") {
      const month = weeklySelectedMonth || currentMonth;
      const [year, monthNum] = month.split("-").map(Number);
      const targetMonth = dayjs().year(year).month(monthNum - 1);
      searchReq.createdDateFrom = formatDate(targetMonth.startOf("month"));
      searchReq.createdDateTo = formatDate(targetMonth.endOf("month"));
    }
    const loadTrends = async () => {
      setCreationTrendsLoading(true);
      setCreationTrendsError(null);
      try {
        const trends = await getCreationTrends(creationTrendsLevel, searchReq, controller.signal);
        if (!controller.signal.aborted) setCreationTrendsData(trends);
      } catch (err) {
        if (!isCancel(err) && !controller.signal.aborted)
          setCreationTrendsError("Failed to load creation trends");
      } finally {
        if (!controller.signal.aborted) setCreationTrendsLoading(false);
      }
    };
    void loadTrends();
    return () => controller.abort();
  }, [creationTrendsLevel, appliedFilters, weeklySelectedMonth, currentMonth, refreshKey]);

  const handleRefresh = () => setRefreshKey(k => k + 1);

  const apply = (next: BranchFilters) => {
    setFilters(next);
    setAppliedFilters(next);
  };
  const handleApplyFilters = (next?: BranchFilters) => {
    const target = next ?? filters;
    if (JSON.stringify(target) === JSON.stringify(appliedFilters)) return;
    apply(target);
  };
  const handleResetFilters = () => apply(createFilters([]));
  const removeAppliedChip = (chip: FilterChip) => apply(removeFilterChip(appliedFilters, chip));

  const handleTileClick = (type: "total" | "active" | "inactive") => {
    apply({
      ...createFilters([]),
      status: type === "total" ? [] : [type === "active" ? "Active" : "Inactive"],
      createdDateFrom: type === "total" ? "" : appliedFilters.createdDateFrom,
      createdDateTo: type === "total" ? "" : appliedFilters.createdDateTo
    });
  };

  const handleTableDrilldown = (payload: DrilldownPayload) => {
    setDrilldown(payload);
    setDrilldownBranches([]);
    setDrilldownRowCount(0);
    setDrilldownPagination(p => ({ ...p, pageIndex: 0 }));
    setDrilldownSorting([]);
  };

  useEffect(() => {
    if (!drilldown) return;
    const resolved = resolveDrilldownFilters(drilldown, buildSearchRequest(appliedFilters), optionsData);
    if (!resolved) return;
    const controller = new AbortController();
    const requestId = ++drilldownRequestId.current;
    const sortColumn = drilldownSorting[0];
    const sort = sortColumn
      && ["branchCode", "branchName", "branchType", "createdAt"].includes(sortColumn.id)
      ? `${sortColumn.id},${sortColumn.desc ? "desc" : "asc"}`
      : undefined;

    const loadDrilldown = async () => {
      setDrilldownError(false);
      setDrilldownLoading(true);
      try {
        const result = await searchBranches(resolved,
          { page: drilldownPagination.pageIndex, size: drilldownPagination.pageSize, sort }, controller.signal);
        if (requestId !== drilldownRequestId.current) return;
        setDrilldownBranches(result.data?.content ?? []);
        setDrilldownRowCount(result.data?.totalElements ?? 0);
      } catch (error) {
        if (!isCancel(error) && requestId === drilldownRequestId.current) setDrilldownError(true);
      } finally {
        if (requestId === drilldownRequestId.current) setDrilldownLoading(false);
      }
    };
    void loadDrilldown();
    return () => controller.abort();
  }, [drilldown, drilldownPagination, drilldownSorting, appliedFilters, optionsData]);

  const handleExportDashboard = async () => {
    try {
      const res = await searchBranches(buildSearchRequest(appliedFilters), { page: 0, size: totalFilteredCount });
      const list = res.data?.content ?? [];
      if (list.length) exportBranchExcel(list, optionsData, users, "dashboard-branches.xlsx", "Branches");
    } catch (err) {
      if (!isCancel(err)) console.error("Export failed:", err);
    }
  };

  const appliedChips = useMemo(() =>
    getFilterChips(appliedFilters, optionsData), [appliedFilters, optionsData]);
  const total = analytics?.total || 1;
  const trendsTableData: TableBreakdownRow[] = useMemo(
    () => (creationTrendsData?.trends ?? []).map(item => ({
      category: item.period, count: item.count
    })),
    [creationTrendsData]
  );

  const orgTableData: TableBreakdownRow[] = useMemo(
    () => (analytics?.branchesByOrganization ?? []).map(item => ({
      category: item.name, count: item.count,
      percentage: `${((item.count / total) * 100).toFixed(1)}%`
    })),
    [analytics, total]
  );

  const statusTableData: TableBreakdownRow[] = useMemo(() => {
    const active = analytics?.active ?? 0;
    const inactive = analytics?.inactive ?? 0;
    return [
      { category: "Active", count: active, percentage: `${((active / total) * 100).toFixed(1)}%` },
      { category: "Inactive", count: inactive, percentage: `${((inactive / total) * 100).toFixed(1)}%` }
    ];
  }, [analytics, total]);

  const regionTableData: TableBreakdownRow[] = useMemo(
    () => (analytics?.branchesByRegion ?? []).map(item => ({
      category: item.name, active: item.active,
      inactive: item.inactive, count: item.active + item.inactive
    })),
    [analytics]
  );

  const typeTableData: TableBreakdownRow[] = useMemo(
    () => (analytics?.branchesByType ?? []).map(item => ({
      category: item.name, count: item.count,
      percentage: `${((item.count / total) * 100).toFixed(1)}%`
    })),
    [analytics, total]
  );
  const activeTileStatus = appliedFilters.status.length === 1
    ? appliedFilters.status[0] === "Active" : undefined;

  return (
    <>
      <BranchHeader />
      <Card elevation={0} className="branch-page-header">
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Box className="branch-page-header-icon">
            <AssessmentIcon className="dashboard-header-icon" />
          </Box>
          <Box>
            <Typography variant="h5" className="dashboard-title">
              Dashboard
            </Typography>
            <Typography variant="body2" className="dashboard-subtitle">
              Branch analytics, performance trends, and operational breakdown
            </Typography>
          </Box>
        </Stack>

        <Stack direction="row" spacing={1.5} alignItems="center" useFlexGap flexWrap="wrap">
          {(appliedFilters.createdDateFrom || appliedFilters.createdDateTo) ? (
            <Chip
              label={`From: ${appliedFilters.createdDateFrom || "Start"} To: ${appliedFilters.createdDateTo || "Now"}`}
              size="small" className="dashboard-date-chip"
            />
          ) : (
            <Chip label="All Time Records" size="small" className="dashboard-date-chip" />
          )}
          <Tooltip title="Refresh Dashboard Data">
            <IconButton size="small" onClick={handleRefresh} className="dashboard-refresh-button">
              <RefreshIcon className="dashboard-refresh-icon" />
            </IconButton>
          </Tooltip>
          <ToggleButtonGroup
            size="small" exclusive value={engine}
            onChange={(_, next: ChartEngine | null) => {
              if (next) setEngine(next);
            }}
            className="dashboard-engine-toggle"
          >
            <ToggleButton value="recharts">React Charts</ToggleButton>
            <ToggleButton value="amcharts">AmCharts</ToggleButton>
            <ToggleButton value="apexcharts">ApexCharts</ToggleButton>
          </ToggleButtonGroup>
        </Stack>
      </Card>

      {failed && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>
        Failed to load dashboard data. Please try again.</Alert>}

      <DashboardStatTiles
        total={globalCounts.total}
        active={globalCounts.active}
        inactive={globalCounts.inactive}
        activeStatusFilter={activeTileStatus}
        onTileClick={handleTileClick} />

      <DashboardFilterBar
        filters={filters}
        appliedFilters={appliedFilters}
        setFilters={setFilters}
        onApply={handleApplyFilters}
        onReset={handleResetFilters}
        optionsData={optionsData} />
      {appliedChips.length > 0 && (
        <Paper elevation={0} className="dashboard-applied-filters">
          <Stack direction="row" spacing={1.5} alignItems="center" useFlexGap flexWrap="wrap">
            <Stack direction="row" spacing={0.75} alignItems="center" className="dashboard-filter-heading">
              <FilterListIcon className="dashboard-filter-icon" />
              <Typography variant="body2" className="dashboard-filter-title">
                Applied Filters ({appliedChips.length}):
              </Typography>
            </Stack>
            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ flex: 1, minWidth: 0 }}>
              {appliedChips.map(chip => (
                <Chip
                  key={`${chip.key}-${chip.value}`}
                  label={chip.label}
                  size="small" variant="outlined" color="primary"
                  onDelete={() => removeAppliedChip(chip)}
                  className="dashboard-filter-chip"
                />
              ))}
            </Stack>
            <Stack direction="row" spacing={0.5} alignItems="center">
              <Button size="small" variant="text"
                startIcon={<FileDownloadIcon fontSize="small" />}
                onClick={handleExportDashboard} className="dashboard-action-button">
                Export ({totalFilteredCount})
              </Button>
              <Button size="small" variant="text" color="error"
                onClick={handleResetFilters}
                className="dashboard-action-button dashboard-clear-button">
                Clear All
              </Button>
            </Stack>
          </Stack>
        </Paper>
      )}

      {loading && !analytics ? (
        <Box className="dashboard-loading">
          <CircularProgress size={48} className="dashboard-loading-spinner" />
        </Box>
      ) : analytics ? (
        <Box className="dashboard-charts-grid">
          <DashboardChartCard
            title="Branch Creation Trends"
            subtitle="Growth trajectory and timeline distribution"
            tableColumns={[
              { key: "category", label: "Period" },
              { key: "count", label: "Branches Created", isCount: true }
            ]}
            tableData={trendsTableData}
            onCountClick={row => handleTableDrilldown({
              source: "trends", title: `Branches Created in ${row.category}`,
              label: String(row.category), value: String(row.category), count: Number(row.count ?? 0)
            })}
          >
            <Box sx={{ width: "100%" }}>
              <Box className="dashboard-trend-controls">
                <Typography variant="subtitle2" fontWeight={700} className="dashboard-trend-label">
                  Granularity
                </Typography>
                <ToggleButtonGroup size="small" exclusive
                  value={creationTrendsLevel}
                  onChange={(_, nextLevel: TrendLevel | null) => {
                    if (nextLevel) setCreationTrendsLevel(nextLevel);
                  }}
                  className="dashboard-trend-toggle"
                >
                  <ToggleButton value="yearly">Yearly</ToggleButton>
                  <ToggleButton value="monthly">Monthly</ToggleButton>
                  <ToggleButton value="weekly">Weekly</ToggleButton>
                  <ToggleButton value="daily">Daily</ToggleButton>
                </ToggleButtonGroup>
                {creationTrendsLevel === "weekly" && (
                  <FormControl size="small" className="dashboard-month-select">
                    <InputLabel className="dashboard-month-label">Month</InputLabel>
                    <Select
                      value={weeklySelectedMonth || currentMonth}
                      label="Month" className="dashboard-month-input"
                      onChange={event => setWeeklySelectedMonth(event.target.value)}
                    >
                      {availableMonths.map(item => (
                        <MenuItem key={item} value={item} sx={{ fontSize: "0.8rem" }}> {dayjs(item).format("MMMM YYYY")} </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                )}
              </Box>
              {creationTrendsLoading ? (
                <Box className="dashboard-loading">
                  <CircularProgress size={48} className="dashboard-loading-spinner" />
                </Box>
              ) : creationTrendsError ? (
                <Typography color="error" textAlign="center" py={5}> {creationTrendsError} </Typography>
              ) : !creationTrendsData?.trends?.length ? (
                <Typography color="text.secondary" textAlign="center" py={5}>
                  No creation trend data available for the selected period. </Typography>
              ) : (
                <ColumnChart
                  title="Branch Creation Trends"
                  data={creationTrendsData.trends.map(t => ({ date: t.period, count: t.count }))}
                  categoryField="date"
                  valueFields={[{ field: "count", name: "Branches", color: "#1976d2" }]}
                  engine={engine}
                />
              )}
            </Box>
          </DashboardChartCard>

          <Box className="dashboard-two-column-grid">
            <DashboardChartCard
              title="Branches by Organization"
              subtitle="Branch distribution across parent organizations"
              tableColumns={[
                { key: "category", label: "Organization" },
                { key: "count", label: "Branch Count", isCount: true },
                { key: "percentage", label: "Share" }
              ]}
              tableData={orgTableData}
              onCountClick={row => handleTableDrilldown({
                source: "organization", title: `Branches — ${row.category}`,
                label: String(row.category), value: String(row.category),
                count: Number(row.count ?? 0)
              })}
            >
              <ColumnChart
                title="Branches by Organization"
                data={analytics.branchesByOrganization.map(item => ({ category: item.name, count: item.count }))}
                categoryField="category"
                valueFields={[{ field: "count", name: "Branches", color: "#2563eb" }]}
                engine={engine}
              />
            </DashboardChartCard>

            <DashboardChartCard
              title="Overall Active Percentage"
              subtitle="Active vs inactive ratio"
              tableColumns={[
                { key: "category", label: "Category" },
                { key: "count", label: "Count", isCount: true },
                { key: "percentage", label: "Percentage" }
              ]}
              tableData={statusTableData}
              onCountClick={row => handleTableDrilldown({
                source: "status", title: `${row.category} Branches`,
                label: String(row.category), value: String(row.category),
                count: Number(row.count ?? 0)
              })}
            >
              <GaugeChart
                title="Active Share"
                value={analytics.total ? (analytics.active / analytics.total) * 100 : 0}
                max={100}
                suffix="% Active"
                engine={engine}
              />
            </DashboardChartCard>

            <DashboardChartCard
              title="Active vs Inactive by Region"
              subtitle="Regional operational distribution"
              tableColumns={[
                { key: "category", label: "Region" },
                { key: "active", label: "Active", isCount: true },
                { key: "inactive", label: "Inactive", isCount: true },
                { key: "count", label: "Total Branches", isCount: true }
              ]}
              tableData={regionTableData}
              onCountClick={(row, fieldKey) => {
                const isAct = fieldKey === "active";
                const isTot = fieldKey === "count";
                handleTableDrilldown({
                  source: "region",
                  title: `${isTot ? "All" : isAct ? "Active" : "Inactive"} Branches in ${row.category}`,
                  label: String(row.category),
                  value: String(row.category),
                  field: isTot ? undefined : fieldKey,
                  count: Number(row[fieldKey] ?? 0)
                });
              }}
            >
              <ColumnChart
                title="Active vs Inactive by Region"
                data={analytics.branchesByRegion.map(item => ({ category: item.name, active: item.active, inactive: item.inactive }))}
                categoryField="category"
                valueFields={[
                  { field: "active", name: "Active", color: "#2e7d32" },
                  { field: "inactive", name: "Inactive", color: "#d32f2f" }
                ]}
                stacked
                engine={engine}
              />
            </DashboardChartCard>

            <DashboardChartCard
              title="Branches by Type"
              subtitle="Distribution according to facility classification"
              tableColumns={[
                { key: "category", label: "Branch Type" },
                { key: "count", label: "Branch Count", isCount: true },
                { key: "percentage", label: "Share" }
              ]}
              tableData={typeTableData}
              onCountClick={row => handleTableDrilldown({
                source: "type", title: `Branches — Type: ${row.category}`,
                label: String(row.category), value: String(row.category),
                count: Number(row.count ?? 0)
              })}
            >
              <PieChart
                title="Branches by Type"
                data={analytics.branchesByType.map(item => ({ category: item.name, count: item.count }))}
                categoryField="category"
                valueField="count"
                engine={engine}
              />
            </DashboardChartCard>
          </Box>
        </Box>
      ) : null}
      {drilldownError && !!drilldown && (
        <Alert severity="error" sx={{ mb: 2 }}>
          Failed to load branch records. Please try again.
        </Alert>
      )}
      <BranchDrilldownDialog
        open={!!drilldown}
        onClose={() => setDrilldown(null)}
        title={drilldown?.title ?? "Branch Records"}
        subtitle={drilldown ? `Filtered by ${drilldown.label}` : undefined}
        branches={drilldownBranches}
        optionsData={optionsData}
        users={users}
        loading={drilldownLoading}
        serverSide={{
          rowCount: drilldownRowCount,
          pagination: drilldownPagination,
          sorting: drilldownSorting,
          onPaginationChange: setDrilldownPagination,
          onSortingChange: setDrilldownSorting
        }}
      />
    </>
  );
}