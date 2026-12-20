import { Tune as TuneIcon } from "@mui/icons-material";
import SearchForm, { SearchFormConfig, FilterChip } from "../../components/SearchForm";
import { toIds } from "../filterUtils";
import { type BranchFilters } from "../branchUtils";
import { DropdownOptions } from "../../types/BranchSchema";

export type { BranchFilters, FilterChip };

type BranchFiltersRecord = BranchFilters & Record<string, unknown>;

const branchSearchConfig: SearchFormConfig<BranchFiltersRecord> = {
  title: "Search Filters",
  subtitle: "Find branches by keyword, creation date, or other criteria.",
  icon: <TuneIcon />,
  searchField: "search",
  searchLabel: "Search Branch Code / Name",
  searchPlaceholder: "Type branch code or select branch name...",
  useMultiSelectForSearch: true,
  searchOptions: [],
  dateFields: ["createdDateFrom", "createdDateTo"],
  multiSelectFields: [
    {
      key: "organizationId",
      label: "Organization",
      getOptions: (optionsData: unknown) => (optionsData as DropdownOptions).organizations,
      onChangeTransformer: (val: unknown) => {
        const ids = toIds(val);
        return { organizationId: ids };
      },
    },
    {
      key: "regionId",
      label: "Region",
      getOptions: (optionsData: unknown) => (optionsData as DropdownOptions).regions,
      onChangeTransformer: (val: unknown) => {
        const ids = toIds(val);
        return { regionId: ids };
      },
    },
    {
      key: "countryId",
      label: "Country",
      getOptions: (optionsData: unknown) => (optionsData as DropdownOptions).countries,
      onChangeTransformer: (val: unknown) => {
        const ids = toIds(val);
        return { countryId: ids };
      },
    },
    {
      key: "branchType",
      label: "Branch Type",
      getOptions: (optionsData: unknown) => (optionsData as DropdownOptions).branchTypes,
      onChangeTransformer: (val: unknown) => {
        const ids = toIds(val);
        return { branchType: ids.map(String) };
      },
    },
    {
      key: "status",
      label: "Status",
      getOptions: () => ["Active", "Inactive"],
      onChangeTransformer: (val: unknown) => {
        const ids = toIds(val);
        return { status: ids.map(String) };
      },
    },
  ],
  chipFields: [
    { key: "organizationId", label: "Organization", getOptions: (o: unknown) => (o as DropdownOptions).organizations },
    { key: "regionId", label: "Region", getOptions: (o: unknown) => (o as DropdownOptions).regions },
    { key: "countryId", label: "Country", getOptions: (o: unknown) => (o as DropdownOptions).countries },
    { key: "branchType", label: "Branch Type", getOptions: (o: unknown) => (o as DropdownOptions).branchTypes },
    { key: "status", label: "Status", getOptions: () => ["Active", "Inactive"] },
  ],
};

export default function BranchSearchForm({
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
}: {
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
}) {
  return (
    <SearchForm<BranchFiltersRecord>
      filters={filters}
      appliedFilters={appliedFilters}
      setFilters={setFilters}
      onApply={onApply}
      onReset={onReset}
      onClearSearch={onClearSearch}
      showMoreFilters={showMoreFilters}
      setShowMoreFilters={setShowMoreFilters}
      optionsData={optionsData}
      onRemoveChip={onRemoveChip}
      onDownloadExcel={onDownloadExcel}
      renderChips={renderChips}
      renderBelowFilters={renderBelowFilters}
      config={branchSearchConfig}
    />
  );
}