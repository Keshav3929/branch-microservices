import { useState } from "react";
import { Box, Button, Paper, Card, Chip, CardContent, Typography, Stack, Tooltip, IconButton, Collapse } from "@mui/material";
import { Search as SearchIcon, FilterList as FilterListIcon, RestartAlt as ResetIcon, Tune as TuneIcon, Close as ClearIcon, Download as DownloadIcon } from "@mui/icons-material";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import MultiSelectAutoComplete from "../../components/MultiSelectAutoComplete";
import {
  today, pickerErrors, dateKeyDown, popperSx, buildSelectOptions, toIds, optId, type DateKey,
  createDateState, makeUpdateDate, makeValidateTypedDate,
} from "../filterUtils";
import { getFilterChips, gridStyle, isDateChip, type BranchFilters, type FilterChip } from "../branchUtils";
import type { DropdownOptions } from "../branchApi";

export type { BranchFilters, FilterChip };

interface SearchFormProps {
  filters: BranchFilters;
  appliedFilters: BranchFilters;
  setFilters: React.Dispatch<React.SetStateAction<BranchFilters>>;
  onApply: (nextFilters?: BranchFilters) => void;
  onReset: () => void;
  onClearSearch?: () => void;
  showMoreFilters: boolean;
  setShowMoreFilters: React.Dispatch<React.SetStateAction<boolean>>;
  optionsData: DropdownOptions;
  renderChips?: (chips: FilterChip[]) => React.ReactNode;
  renderBelowFilters?: React.ReactNode;
  onRemoveChip?: (chip: FilterChip) => void;
  onDownloadExcel?: (event: React.MouseEvent<HTMLButtonElement>) => void;
}

export default function SearchForm({
  filters, appliedFilters, setFilters, onApply, onReset, onClearSearch, showMoreFilters,
  setShowMoreFilters, optionsData, onRemoveChip, onDownloadExcel, renderChips, renderBelowFilters,
}: SearchFormProps) {
  const [errors, setErrors] = useState<Record<DateKey, string>>({ createdDateFrom: "", createdDateTo: "" });
  const [draftSearch, setDraftSearch] = useState(filters.search);
  const [showClear, setShowClear] = useState(false);
  const updateFilters = (patch: Partial<BranchFilters>) =>
    setFilters((prev) => ({ ...prev, ...patch }));
  const setError = (field: DateKey, message: string) =>
    setErrors((prev) => ({ ...prev, [field]: message }));
  const handleClearSearch = () => {
    setDraftSearch("");
    updateFilters({ search: "" });
    if (!appliedFilters.search) return;
    if (onClearSearch) { onClearSearch(); return; }
    onApply({ ...appliedFilters, search: "" });
  };
  const { fromDate, dates } = createDateState(filters);
  const updateDate = makeUpdateDate(updateFilters, setError, dates);
  const validateTypedDate = makeValidateTypedDate(setError, dates);
  const onSearchSubmit = () => {
    const trimmed = draftSearch.trim();
    if (!trimmed) return;
    onApply({ ...filters, search: trimmed });
  };
  const datePicker = (field: DateKey, label: string) => (
    <DatePicker
      label={label} value={dates[field]}
      format="DD-MM-YYYY" views={["year", "month", "day"]}
      openTo="day" maxDate={today()}
      minDate={field === "createdDateTo" ? fromDate ?? undefined : undefined}
      onChange={(date) => updateDate(field, date)}
      onError={(reason) => {
        if (!reason) setError(field, ""); else if (pickerErrors[reason])
          setError(field, pickerErrors[reason]);
      }}
      slotProps={{
        actionBar: { actions: ["today"], sx: { m: 0, p: 0.5 } },
        popper: { sx: popperSx },
        textField: {
          size: "small", fullWidth: true, error: !!errors[field], helperText: errors[field],
          onKeyDown: dateKeyDown, onBlur: (e) =>
            validateTypedDate(field, e.currentTarget.querySelector("input")?.value ?? "")
        },
        day: (ownerState) => ({ sx: { opacity: ownerState.day.isAfter(today(), "day") ? 0.4 : 1 } }),
      }}
    />
  );
  const chips = [
    ...getFilterChips(filters, optionsData).filter(isDateChip),
    ...getFilterChips(appliedFilters, optionsData).filter(chip => !isDateChip(chip))
  ];

  return (
    <Box sx={{ minWidth: 0 }}>
      <Paper elevation={0}
        sx={{
          p: { xs: 1, sm: 1.5 }, mb: 1, borderRadius: 2.5, border: "1px solid",
          borderColor: "divider"
        }}>
        <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
          <Box sx={{
            width: 42, height: 42, borderRadius: 2, display: "flex", alignItems: "center",
            justifyContent: "center", bgcolor: "primary.main", color: "primary.contrastText"
          }}>
            <TuneIcon />
          </Box>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              Search Filters
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Find branches by keyword, creation date, or other criteria.
            </Typography>
          </Box>
        </Stack>
        <Box sx={{
          display: "grid", gridTemplateColumns: { xs: "1fr", md: "minmax(0, 1fr) minmax(0, 1fr)" },
          gap: 2, alignItems: "stretch", minWidth: 0
        }}>
          <Card variant="outlined" sx={{ borderRadius: 3, borderColor: "divider", minWidth: 0 }}>
            <CardContent sx={{ p: { xs: 1, sm: 1.5 }, "&:last-child": { pb: 1.5 } }}>
              <Box sx={{ mb: 1 }}>
                <MultiSelectAutoComplete
                  label="Search Branch Code / Name"
                  placeholder="Type branch code or select branch name..."
                  options={[]} value={draftSearch}
                  disableSuggestions inputValue={draftSearch}
                  onInputChange={(text) => setDraftSearch(text)} freeSolo disableClearable
                  onMouseEnter={() => setShowClear(true)}
                  onMouseLeave={() => setShowClear(false)}
                  endAdornment={
                    <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                      <Tooltip title="Clear search"><IconButton size="small" onClick={handleClearSearch}
                        sx={{
                          color: "#64748b", "&:hover": { color: "#d32f2f", bgcolor: "rgba(211, 47, 47, 0.08)" },
                          visibility: draftSearch && showClear ? "visible" : "hidden",
                          opacity: draftSearch && showClear ? 1 : 0,
                          pointerEvents: draftSearch && showClear ? "auto" : "none",
                          transition: "opacity 0.15s, visibility 0.15s", minWidth: 32
                        }}>
                        <ClearIcon sx={{ fontSize: 20 }} /></IconButton></Tooltip>
                      <Tooltip title="Search">
                        <IconButton size="small" onClick={onSearchSubmit}>
                          <SearchIcon sx={{
                            color: "#fff", bgcolor: "#0f172a", width: 32, height: 32,
                            borderRadius: "50%", p: 0.75
                          }} />
                        </IconButton>
                      </Tooltip>
                    </Box>
                  }
                  onChange={(val) => {
                    const text = val == null ? "" : Array.isArray(val) ? "" : typeof val === "object"
                      ? (val as { name?: string }).name ?? "" : String(val);
                    setDraftSearch(text);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault(); e.stopPropagation();
                      onSearchSubmit(); (e.target as HTMLElement).blur();
                    }
                  }}
                />
              </Box>
              <Box sx={{ ...gridStyle, mb: 1.5 }}>
                <LocalizationProvider dateAdapter={AdapterDayjs}>
                  {datePicker("createdDateFrom", "Created Date From")}
                  {datePicker("createdDateTo", "Created Date To")}
                </LocalizationProvider>
              </Box>
              <Collapse in={showMoreFilters}>
                <Box sx={{ ...gridStyle, mb: 1.5 }}>
                  {buildSelectOptions(optionsData).map(({ key, label, options }) => {
                    const selected = (filters[key] as (string | number)[]).map(String);
                    return (
                      <MultiSelectAutoComplete key={key} label={label} multiple options={options}
                        value={options.filter((o) => selected.includes(optId(o)))}
                        onChange={(val) => {
                          const ids = toIds(val);
                          updateFilters({
                            [key]: ["organizationId", "regionId", "countryId", "branchType", "status"]
                              .includes(key) ? ids.map(String) : ids
                          } as Partial<BranchFilters>);
                        }}
                      />
                    );
                  })}
                </Box>
              </Collapse>
            </CardContent>
          </Card>
          <Box sx={{ display: "flex", alignItems: "center", minWidth: 0 }}>
            {renderBelowFilters}
          </Box>
        </Box>
      </Paper>

      <Box sx={{
        display: "grid", gridTemplateColumns:
          { xs: "1fr", md: "minmax(0, 1.5fr) minmax(0, 1fr)" }, gap: 2, mt: 1, mb: 2
      }}>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}
          justifyContent="center" alignItems={{ xs: "stretch", sm: "center" }}>
          <Button variant="contained" startIcon={<SearchIcon />}
            onClick={() => onApply({ ...filters, search: draftSearch.trim() })}
            sx={{ bgcolor: "#17324d", "&:hover": { bgcolor: "#0f2032" } }}>
            Apply Filters
          </Button>
          <Button variant="contained" startIcon={<FilterListIcon />}
            onClick={() => setShowMoreFilters((prev) => !prev)}>
            {showMoreFilters ? "Less Filters" : "More Filters"}
          </Button>
          <Button variant="contained" color="warning" startIcon={<ResetIcon />}
            onClick={onReset}>
            Reset
          </Button>
        </Stack>
      </Box>
      {renderChips ? renderChips(chips) : (
        <Paper elevation={0}
          sx={{ mt: 2, p: 1.5, bgcolor: "#fff", border: "1px solid #e2e8f0", borderRadius: 2 }}>
          <Stack direction="row" alignItems="center" spacing={2}>
            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ flex: 1, minWidth: 0 }}>
              {chips.map(chip => (
                <Chip
                  key={`${chip.key}-${chip.value}`}
                  label={chip.label} size="small" variant="outlined"
                  onDelete={isDateChip(chip) ? undefined : () => onRemoveChip?.(chip)}
                />
              ))}
            </Stack>
            {onDownloadExcel && (
              <IconButton title="Download Excel" onClick={onDownloadExcel}>
                <DownloadIcon />
              </IconButton>
            )}
          </Stack>
        </Paper>
      )}
    </Box>
  );
}