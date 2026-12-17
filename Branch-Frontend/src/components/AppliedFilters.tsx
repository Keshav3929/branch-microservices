import { Box, Chip, Stack, Typography, Button } from "@mui/material";
import { FilterList as FilterListIcon, FileDownload as FileDownloadIcon } from "@mui/icons-material";
import type { FilterChip } from "../app/branchUtils";
import type { ReactNode } from "react";

export interface AppliedFiltersProps {
  chips: FilterChip[];
  onRemoveChip: (chip: FilterChip) => void;
  onExport?: () => void;
  exportCount?: number;
  onClearAll?: () => void;
  className?: string;
  renderActions?: () => ReactNode;
  title?: string;
  icon?: ReactNode;
}

export default function AppliedFilters({
  chips,
  onRemoveChip,
  onExport,
  exportCount,
  onClearAll,
  className = "dashboard-applied-filters",
  renderActions,
  title = "Applied Filters",
  icon = <FilterListIcon className="dashboard-filter-icon" />,
}: AppliedFiltersProps) {
  if (!chips.length && !onExport && !renderActions) {
    return null;
  }

  return (
    <Box className={className}>
      <Stack direction="row" spacing={1.5} alignItems="center" useFlexGap flexWrap="wrap">
        <Stack direction="row" spacing={0.75} alignItems="center" className="dashboard-filter-heading">
          {icon}
          <Typography variant="body2" className="dashboard-filter-title">
            {title} {chips.length > 0 && `(${chips.length})`}
          </Typography>
        </Stack>
        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ flex: 1, minWidth: 0 }}>
          {chips.map((chip) => (
            <Chip
              key={`${chip.key}-${chip.value}`}
              label={chip.label}
              size="small"
              variant="outlined"
              color="primary"
              onDelete={() => onRemoveChip(chip)}
              className="dashboard-filter-chip"
            />
          ))}
        </Stack>
        <Stack direction="row" spacing={0.5} alignItems="center">
          {renderActions ? renderActions() : (
            <>
              {onExport && exportCount && exportCount > 0 && (
                <Button
                  size="small"
                  variant="text"
                  startIcon={<FileDownloadIcon fontSize="small" />}
                  onClick={onExport}
                  className="dashboard-action-button"
                >
                  Export ({exportCount})
                </Button>
              )}
              {onClearAll && chips.length > 0 && (
                <Button
                  size="small"
                  variant="text"
                  color="error"
                  onClick={onClearAll}
                  className="dashboard-action-button dashboard-clear-button"
                >
                  Clear All
                </Button>
              )}
            </>
          )}
        </Stack>
      </Stack>
    </Box>
  );
}