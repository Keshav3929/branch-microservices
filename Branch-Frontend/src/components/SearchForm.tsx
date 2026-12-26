import { useState, type ChangeEvent } from "react";
import dayjs, { type Dayjs } from "dayjs";
import { Box, Button, Card, CardContent, Chip, Collapse, IconButton, Paper, Stack, Tooltip, Typography, TextField, InputAdornment } from "@mui/material";
import { Search as SearchIcon, FilterList as FilterListIcon, RestartAlt as ResetIcon, Close as ClearIcon, Download as DownloadIcon } from "@mui/icons-material";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import MultiSelectAutoComplete from "./MultiSelectAutoComplete";

export interface SearchFormProps<T extends Record<string, unknown>, TOptionsData = unknown> {
  filters: T;
  appliedFilters: T;
  setFilters: React.Dispatch<React.SetStateAction<T>>;
  onApply: (nextFilters?: T) => void;
  onReset: () => void;
  onClearSearch?: () => void;
  showMoreFilters: boolean;
  setShowMoreFilters: React.Dispatch<React.SetStateAction<boolean>>;
  optionsData: TOptionsData;
  renderChips?: (chips: FilterChip[]) => React.ReactNode;
  renderBelowFilters?: React.ReactNode;
  onRemoveChip?: (chip: FilterChip) => void;
  onDownloadExcel?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  config: SearchFormConfig<T>;
}

export interface FilterChip {
  key: string;
  value: string | number;
  label: string;
}

export interface SearchFormConfig<T extends Record<string, unknown>> {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  searchField: keyof T;
  dateFields?: (keyof T)[];
  multiSelectFields?: {
    key: keyof T;
    label: string;
    getOptions: (optionsData: unknown) => { id: number | string; name: string }[] | string[];
    valueTransformer?: (val: unknown) => (string | number)[];
    onChangeTransformer?: (val: unknown) => Partial<T>;
  }[];
  selectFields?: {
    key: keyof T;
    label: string;
    getOptions: (optionsData: unknown) => string[];
    optionLabel?: (value: string) => string;
  }[];
  chipFields?: {
    key: keyof T;
    label: string;
    getOptions: (optionsData: unknown) => { id: number | string; name: string }[] | string[];
    valueTransformer?: (val: string | number) => string;
  }[];
  searchPlaceholder?: string;
  searchLabel?: string;
  useMultiSelectForSearch?: boolean;
  searchOptions?: { id: number | string; name: string }[];
}

type DateKey = "createdDateFrom" | "createdDateTo";

const DATE_FMT = "DD-MM-YYYY";

function today(): Dayjs {
  return dayjs().startOf("day");
}

function parseDate(value: string): Dayjs | null {
  const parsed = dayjs(value, DATE_FMT, true);
  return value && parsed.isValid() ? parsed.startOf("day") : null;
}

function formatDate(date: Dayjs): string {
  return date.format(DATE_FMT);
}

const pickerErrors: Record<string, string> = {
  invalidDate: "Enter a valid date in DD-MM-YYYY format",
  maxDate: "Future dates are not allowed",
  minDate: "To date cannot be before From date",
};

function validateDateRange(field: DateKey, date: Dayjs | null, dates: Record<DateKey, Dayjs | null>): string {
  if (!date) return "";
  if (!date.isValid()) return pickerErrors.invalidDate;
  if (date.isAfter(today(), "day")) return pickerErrors.maxDate;
  if (field === "createdDateFrom" && dates.createdDateTo && date.isAfter(dates.createdDateTo, "day"))
    return "From date cannot be after To date";
  if (field === "createdDateTo" && dates.createdDateFrom && date.isBefore(dates.createdDateFrom, "day"))
    return pickerErrors.minDate;
  return "";
}

function dateKeyDown(event: React.KeyboardEvent) {
  if (event.ctrlKey || event.metaKey || event.altKey || ["Backspace", "Delete", "Tab", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "Enter"].includes(event.key)) return;
  if (!/^[0-9/-]$/.test(event.key)) event.preventDefault();
}

const popperSx = {
  "& .MuiDateCalendar-root": { height: "auto", paddingBottom: 0 },
  "& .MuiPickersLayout-contentWrapper": { paddingBottom: 0 },
  "& .MuiPickersLayout-actionBar": { paddingTop: 0, paddingBottom: "2px", minHeight: "auto", marginTop: "-18px" },
};

function createDateState(filters: Record<string, unknown>) {
  const fromDate = parseDate((filters.createdDateFrom as string) || "");
  const toDate = parseDate((filters.createdDateTo as string) || "");
  const dates: Record<DateKey, Dayjs | null> = { createdDateFrom: fromDate, createdDateTo: toDate };
  return { fromDate, toDate, dates };
}

export default function SearchForm<T extends Record<string, unknown>>({
  filters,
  appliedFilters,
  setFilters,
  onApply,
  onReset,
  onClearSearch,
  showMoreFilters,
  setShowMoreFilters,
  optionsData,
  onRemoveChip,
  onDownloadExcel,
  renderChips,
  renderBelowFilters,
  config,
}: SearchFormProps<T>) {
  const [errors, setErrors] = useState<Record<DateKey, string>>({ createdDateFrom: "", createdDateTo: "" });
  const [draftSearch, setDraftSearch] = useState((filters[config.searchField] as string) || "");
  const [showClear, setShowClear] = useState(false);

  const updateFilters = (patch: Partial<T>) =>
    setFilters((prev) => ({ ...prev, ...patch }));

  const setError = (field: DateKey, message: string) =>
    setErrors((prev) => ({ ...prev, [field]: message }));

  const handleClearSearch = () => {
    setDraftSearch("");
    updateFilters({ [config.searchField]: "" } as Partial<T>);
    if (!(appliedFilters[config.searchField] as string)) return;
    if (onClearSearch) { onClearSearch(); return; }
    onApply({ ...appliedFilters, [config.searchField]: "" } as T);
  };

  const { dates } = createDateState(filters);

  const updateDate = (field: DateKey, date: Dayjs | null) => {
    const error = validateDateRange(field, date, dates);
    if (error) return setError(field, error);
    updateFilters({ [field]: date ? formatDate(date.startOf("day")) : "" } as Partial<T>);
    setError(field, "");
  };

  const validateTypedDate = (field: DateKey, value: string) => {
    if ((value.match(/\//g) || []).length > 2) return setError(field, "A date cannot contain more than 2 slashes");
    setError(field, value ? validateDateRange(field, parseDate(value), dates) : "");
  };

  const onSearchSubmit = () => {
    const trimmed = draftSearch.trim();
    if (!trimmed) return;
    onApply({ ...filters, [config.searchField]: trimmed } as T);
  };

  const isDateChip = (chip: FilterChip) =>
    config.dateFields?.some((df) => df === chip.key) ?? false;

  const chips: FilterChip[] = [
    ...(config.chipFields?.flatMap((cf) => {
      const values = (appliedFilters[cf.key] as (string | number)[]) ?? [];
      const options = cf.getOptions(optionsData);

      return values.map((val) => {
        const match = options.find((item) =>
          typeof item === "string"
            ? item.toLowerCase() === String(val).toLowerCase()
            : String(item.id) === String(val)
        );

        const display = match
          ? typeof match === "string"
            ? match
            : match.name
          : String(val);

        return {
          key: String(cf.key),
          value: val,
          label: `${cf.label}: ${display}`,
        };
      });
    }) ?? []),

    ...(config.dateFields?.flatMap((df) => {
      const val = appliedFilters[df];

      if (val == null || val === "") return [];

      const displayValue = String(val);

      return [{
        key: String(df),
        value: displayValue,
        label: `${df === "createdDateFrom" ? "Created From" : "Created To"}: ${displayValue}`,
      }];
    }) ?? []),
  ];

  const handleMultiSelectChange = (
    fieldKey: keyof T,
    getOptions: (optionsData: unknown) => { id: number | string; name: string }[] | string[],
    val: unknown,
    transformer?: (val: unknown) => Partial<T>
  ) => {
    const ids = Array.isArray(val) ? val : val == null || val === "" ? [] : [val];
    const selectedIds = ids
      .filter((v) => v != null && v !== "")
      .map((v) =>
        typeof v === "object" ? (v as { id: number | string }).id : (v as string | number)
      );
    if (transformer) {
      updateFilters(transformer(selectedIds));
    } else {
      updateFilters({ [fieldKey]: selectedIds } as Partial<T>);
    }
  };

  return (
    <Box sx={{ minWidth: 0 }}>
      <Paper
        elevation={0}
        sx={{
          p: { xs: 1, sm: 1.5 },
          mb: 1,
          borderRadius: 2.5,
          border: "1px solid",
          borderColor: "divider",
        }}
      >
        <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
          <Box
            sx={{
              width: 42,
              height: 42,
              borderRadius: 2,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              bgcolor: "primary.main",
              color: "primary.contrastText",
            }}
          >
            {config.icon}
          </Box>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              {config.title}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {config.subtitle}
            </Typography>
          </Box>
        </Stack>

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "minmax(0, 1fr) minmax(0, 1fr)" },
            gap: 2,
            alignItems: "stretch",
            minWidth: 0,
          }}
        >
          <Card variant="outlined" sx={{ borderRadius: 3, borderColor: "divider", minWidth: 0 }}>
            <CardContent sx={{ p: { xs: 1, sm: 1.5 }, "&:last-child": { pb: 1.5 } }}>
              <Box sx={{ mb: 1 }}>
                {config.useMultiSelectForSearch ? (
                  <MultiSelectAutoComplete
                    label={config.searchLabel || "Search"}
                    placeholder={config.searchPlaceholder || "Type to search..."}
                    options={config.searchOptions || []}
                    value={draftSearch}
                    disableSuggestions
                    inputValue={draftSearch}
                    freeSolo
                    disableClearable
                    onInputChange={(text) => setDraftSearch(text)}
                    onMouseEnter={() => setShowClear(true)}
                    onMouseLeave={() => setShowClear(false)}
                    endAdornment={
                      <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                        <Tooltip title="Clear search">
                          <IconButton
                            size="small"
                            onClick={handleClearSearch}
                            sx={{
                              color: "#64748b",
                              "&:hover": { color: "#d32f2f", bgcolor: "rgba(211, 47, 47, 0.08)" },
                              visibility: draftSearch && showClear ? "visible" : "hidden",
                              opacity: draftSearch && showClear ? 1 : 0,
                              pointerEvents: draftSearch && showClear ? "auto" : "none",
                              transition: "opacity 0.15s, visibility 0.15s",
                              minWidth: 32,
                            }}
                          >
                            <ClearIcon sx={{ fontSize: 20 }} />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Search">
                          <IconButton size="small" onClick={onSearchSubmit}>
                            <SearchIcon
                              sx={{
                                color: "#fff",
                                bgcolor: "#0f172a",
                                width: 32,
                                height: 32,
                                borderRadius: "50%",
                                p: 0.75,
                              }}
                            />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    }
                    onChange={(val) => {
                      const text = val == null
                        ? ""
                        : Array.isArray(val)
                          ? ""
                          : typeof val === "object"
                            ? (val as { name?: string }).name ?? ""
                            : String(val);
                      setDraftSearch(text);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        e.stopPropagation();
                        onSearchSubmit();
                        (e.target as HTMLElement).blur();
                      }
                    }}
                  />
                ) : (
                  <TextField
                    label={config.searchLabel || "Search"}
                    placeholder={config.searchPlaceholder || "Search..."}
                    value={draftSearch}
                    onChange={(e: ChangeEvent<HTMLInputElement>) => {
                      setDraftSearch(e.target.value);
                      updateFilters({ [config.searchField]: e.target.value } as Partial<T>);
                    }}
                    size="small"
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <SearchIcon color="action" />
                        </InputAdornment>
                      ),
                      endAdornment: draftSearch ? (
                        <InputAdornment position="end">
                          <Button onClick={handleClearSearch} size="small">
                            <ClearIcon fontSize="small" />
                          </Button>
                        </InputAdornment>
                      ) : undefined,
                    }}
                    sx={{ minWidth: 280, flexGrow: 1 }}
                  />
                )}
              </Box>

              {(config.dateFields && config.dateFields.length > 0) && (
                <Box
                  sx={{
                    display: "grid",
                    gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" },
                    gap: 2,
                    mb: 1.5,
                  }}
                >
                  <LocalizationProvider dateAdapter={AdapterDayjs}>
                    {config.dateFields.map((field) => (
                      <DatePicker
                        key={String(field)}
                        label={String(field) === "createdDateFrom" ? "Created Date From" : "Created Date To"}
                        value={dates[String(field) as DateKey]}
                        format="DD-MM-YYYY"
                        views={["year", "month", "day"]}
                        openTo="day"
                        maxDate={today()}
                        minDate={String(field) === "createdDateTo" ? dates.createdDateFrom ?? undefined : undefined}
                        onChange={(date) => updateDate(String(field) as DateKey, date)}
                        onError={(reason) => {
                          if (!reason) setError(String(field) as DateKey, "");
                          else if (pickerErrors[reason]) setError(String(field) as DateKey, pickerErrors[reason]);
                        }}
                        slotProps={{
                          actionBar: { actions: ["today"], sx: { m: 0, p: 0.5 } },
                          popper: { sx: popperSx },
                          textField: {
                            size: "small",
                            fullWidth: true,
                            error: !!errors[String(field) as DateKey],
                            helperText: errors[String(field) as DateKey],
                            onKeyDown: dateKeyDown,
                            onBlur: (e) =>
                              validateTypedDate(String(field) as DateKey, e.currentTarget.querySelector("input")?.value ?? ""),
                          },
                          day: (ownerState: { day: { isAfter: (date: Dayjs, unit: string) => boolean } }) => ({
                            sx: { opacity: ownerState.day.isAfter(today(), "day") ? 0.4 : 1 },
                          }),
                        }}
                      />
                    ))}
                  </LocalizationProvider>
                </Box>
              )}

              <Collapse in={showMoreFilters}>
                <Box
                  sx={{
                    display: "grid",
                    gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" },
                    gap: 2, mb: 1.5
                  }}
                >
                  {config.multiSelectFields?.map(({ key, label, getOptions, valueTransformer, onChangeTransformer }) => (
                    <MultiSelectAutoComplete
                      key={String(key)}
                      label={label}
                      multiple
                      options={getOptions(optionsData)}
                      value={
                        getOptions(optionsData).filter((o) =>
                          (valueTransformer
                            ? valueTransformer(filters[key])
                            : ((filters[key] as (string | number)[]) ?? []).map(String)
                          ).includes(
                            typeof o === "string" ? o : String((o as { id: number | string }).id)
                          )
                        )
                      }
                      onChange={(val) => {
                        if (onChangeTransformer) {
                          updateFilters(onChangeTransformer(val));
                        } else {
                          handleMultiSelectChange(key, getOptions, val);
                        }
                      }}
                    />
                  ))}
                  {config.selectFields?.map(({ key, label, getOptions, optionLabel }) => (
                    <TextField
                      key={String(key)}
                      select
                      label={label}
                      value={(filters[key] as string) || ""}
                      onChange={(e: ChangeEvent<HTMLInputElement>) => {
                        updateFilters({ [key]: e.target.value } as Partial<T>);
                      }}
                      size="small"
                      SelectProps={{ native: true }}
                      InputLabelProps={{ shrink: true }}
                      sx={{ minWidth: 180 }}
                    >
                      <option value="">All</option>
                      {getOptions(optionsData).map((opt) => (
                        <option key={opt} value={opt}>
                          {optionLabel ? optionLabel(opt) : opt.replace(/_/g, " ")}
                        </option>
                      ))}
                    </TextField>
                  ))}
                </Box>
              </Collapse>
            </CardContent>
          </Card>
          <Box sx={{ display: "flex", alignItems: "center", minWidth: 0 }}>
            {renderBelowFilters}
          </Box>
        </Box>
      </Paper>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "minmax(0, 1.5fr) minmax(0, 1fr)" },
          gap: 2, mt: 1, mb: 2
        }}
      >
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1.5}
          justifyContent="center"
          alignItems={{ xs: "stretch", sm: "center" }}
        >
          <Button
            variant="contained"
            startIcon={<SearchIcon />}
            onClick={() => onApply({ ...filters, [config.searchField]: draftSearch.trim() } as T)}
            sx={{ bgcolor: "#17324d", "&:hover": { bgcolor: "#0f2032" } }}
          >
            Apply Filters
          </Button>
          <Button
            variant="contained"
            startIcon={<FilterListIcon />}
            onClick={() => setShowMoreFilters((prev) => !prev)}
          >
            {showMoreFilters ? "Less Filters" : "More Filters"}
          </Button>
          <Button variant="contained" color="warning" startIcon={<ResetIcon />} onClick={onReset}>
            Reset
          </Button>
        </Stack>
      </Box>
      {renderChips ? renderChips(chips) : (
        <Paper
          elevation={0}
          sx={{ mt: 2, p: 1.5, bgcolor: "#fff", border: "1px solid #e2e8f0", borderRadius: 2 }}
        >
          <Stack direction="row" alignItems="center" spacing={2}>
            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ flex: 1, minWidth: 0 }}>
              {chips.map((chip) => (
                <Chip
                  key={`${chip.key}-${chip.value}`}
                  label={chip.label}
                  size="small"
                  variant="outlined"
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