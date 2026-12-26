import { useEffect, useState } from "react";
import { Alert, Box, IconButton, Tooltip, Typography } from "@mui/material";
import { FilterList as FilterListIcon, RateReview as FeedbackIcon, Refresh as RefreshIcon } from "@mui/icons-material";
import type { MRT_ColumnDef, MRT_PaginationState } from "material-react-table";
import BranchHeader from "../../components/Header";
import PageHeader from "../../components/PageHeader";
import SearchForm, { type SearchFormConfig } from "../../components/SearchForm";
import DataTable from "../../components/Table";
import { getErrorMessage, getFeedbackResponses, type FeedbackResponse } from "../branchApi";
import { DEFAULT_LANGUAGES, PAGE_SIZE, feedbackBodyProps, feedbackHeadProps } from "../branchUtils";

const emptyFilters = { search: "", language: "", status: "" };

const searchConfig: SearchFormConfig<typeof emptyFilters> = {
  title: "Search Filters",
  subtitle: "Find feedback by keyword, language, or status.",
  icon: <FilterListIcon />,
  searchField: "search",
  searchPlaceholder: "Search by name or mobile...",
  selectFields: [
    { key: "language", label: "Language", getOptions: () => [...DEFAULT_LANGUAGES] },
    { key: "status", label: "Status", getOptions: () => ["SUBMITTED"] },
  ],
};

const baseColumns: MRT_ColumnDef<FeedbackResponse>[] = [
  { accessorKey: "respondentName", header: "Respondent Name", size: 180 },
  { accessorKey: "mobileNumber", header: "Mobile", size: 140 },
  { accessorKey: "email", header: "Email", size: 220 },
  {
    id: "questionnaireName",
    header: "Questionnaire",
    size: 220,
    accessorFn: (row) => JSON.parse(row.questionnaireSnapshot).questionnaireName,
  },
  { accessorKey: "language", header: "Language", size: 110 },
  { accessorKey: "submissionStatus", header: "Status", size: 130 },
  { accessorKey: "submittedAt", header: "Submitted At", size: 200 },
];

const columns = baseColumns.map((column) => ({
  ...column,
  enableSorting: false,
  muiTableHeadCellProps: feedbackHeadProps,
  muiTableBodyCellProps: feedbackBodyProps,
}));

export default function FeedbackActivityBoard() {
  const [responses, setResponses] = useState<FeedbackResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadCount, setReloadCount] = useState(0);
  const [pagination, setPagination] = useState<MRT_PaginationState>({ pageIndex: 0, pageSize: PAGE_SIZE });
  // Search and filters are only shown for now, they do not change the table
  const [filters, setFilters] = useState(emptyFilters);
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [searchResetKey, setSearchResetKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getFeedbackResponses(controller.signal)
      .then((data) => {
        setResponses(data);
        setError("");
        setLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(getErrorMessage(err, "Failed to load feedback."));
        setLoading(false);
      });
    return () => controller.abort();
  }, [reloadCount]);

  const handleReset = () => {
    setFilters(emptyFilters);
    setSearchResetKey(searchResetKey + 1);
  };

  const handleReload = () => {
    handleReset();
    setLoading(true);
    setPagination({ pageIndex: 0, pageSize: PAGE_SIZE });
    setReloadCount(reloadCount + 1);
  };

  // The API returns all records, so only the rows of the current page are passed to the table
  const start = pagination.pageIndex * pagination.pageSize;
  const pageRows = responses.slice(start, start + pagination.pageSize);

  return (
    <div className="branch-content-wrap">
      <BranchHeader />
      <PageHeader
        icon={<FeedbackIcon sx={{ fontSize: 24 }} />}
        title="Feedback Management"
        description="View the feedback submitted by people"
        actions={
          <Tooltip title="Reload Feedback Page">
            <IconButton size="small" onClick={handleReload} className="branch-reload-button">
              <RefreshIcon sx={{ fontSize: 20, color: "#17324d" }} />
            </IconButton>
          </Tooltip>
        }
      />

      <SearchForm
        key={searchResetKey}
        config={searchConfig}
        filters={filters}
        appliedFilters={emptyFilters}
        setFilters={setFilters}
        onApply={() => {}}
        onReset={handleReset}
        showMoreFilters={showMoreFilters}
        setShowMoreFilters={setShowMoreFilters}
        optionsData={null}
      />

      {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{error}</Alert>}

      <DataTable<FeedbackResponse>
        data={pageRows}
        columns={columns}
        getRowId={(response) => String(response.id)}
        loading={loading}
        serverSide={{
          rowCount: responses.length,
          pagination, sorting: [],
          onPaginationChange: setPagination,
          onSortingChange: () => {}
        }}
        renderTopToolbarCustomActions={() => (
          <Box sx={{ display: "flex", justifyContent: "flex-end", width: "100%", px: 1, py: 1 }}>
            <Typography variant="subtitle1" fontWeight={700}>
              Feedback found: {responses.length}
            </Typography>
          </Box>
        )}
        emptyMessage="No feedback found"
      />
    </div>
  );
}
