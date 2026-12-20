import { useState } from "react";
import { FilterList as FilterListIcon } from "@mui/icons-material";
import SearchForm, { SearchFormConfig, FilterChip } from "../../components/SearchForm";
import { DISPLAY_MODE_LABELS } from "../branchUtils";

export interface FeedbackFilters {
  search: string;
  displayMode: string;
  status: string;
  [key: string]: unknown;
}

export interface FeedbackFilterChip {
  key: keyof FeedbackFilters;
  value: string;
  label: string;
}

type FeedbackOptionsData = { displayModes: string[]; questionTypes: string[] };

const feedbackSearchConfig: SearchFormConfig<FeedbackFilters> = {
  title: "Search Filters",
  subtitle: "Find questionnaires by keyword, display mode, or status.",
  icon: <FilterListIcon />,
  searchField: "search",
  searchLabel: "Search",
  searchPlaceholder: "Search by name or code...",
  useMultiSelectForSearch: false,
  selectFields: [
    {
      key: "displayMode",
      label: "Display Mode",
      getOptions: (optionsData: unknown) => (optionsData as FeedbackOptionsData).displayModes || [],
      optionLabel: (value: string) => DISPLAY_MODE_LABELS[value] ?? value,
    },
    {
      key: "status",
      label: "Status",
      getOptions: () => ["true", "false"],
      optionLabel: (value: string) => (value === "true" ? "Active" : value === "false" ? "Inactive" : value),
    },
  ],
  chipFields: [],
};

export default function FeedbackSearchForm({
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
  renderBelowFilters,
}: {
  filters: FeedbackFilters;
  appliedFilters: FeedbackFilters;
  setFilters: React.Dispatch<React.SetStateAction<FeedbackFilters>>;
  onApply: (nextFilters?: FeedbackFilters) => void;
  onReset: () => void;
  onClearSearch?: () => void;
  showMoreFilters: boolean;
  setShowMoreFilters: React.Dispatch<React.SetStateAction<boolean>>;
  optionsData: FeedbackOptionsData;
  onRemoveChip?: (chip: FeedbackFilterChip) => void;
  renderBelowFilters?: React.ReactNode;
}) {
  const [resetCount, setResetCount] = useState(0);

  // SearchForm keeps its own copy of the search text, so a new key is needed to clear it
  const handleReset = () => {
    setResetCount(resetCount + 1);
    onReset();
  };

  return (
    <SearchForm<FeedbackFilters>
      key={resetCount}
      filters={filters}
      appliedFilters={appliedFilters}
      setFilters={setFilters}
      onApply={onApply}
      onReset={handleReset}
      onClearSearch={onClearSearch}
      showMoreFilters={showMoreFilters}
      setShowMoreFilters={setShowMoreFilters}
      optionsData={optionsData}
      onRemoveChip={onRemoveChip as (chip: FilterChip) => void}
      renderBelowFilters={renderBelowFilters}
      config={feedbackSearchConfig}
    />
  );
}
