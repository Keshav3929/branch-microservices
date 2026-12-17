import { Box, Stack, Typography } from "@mui/material";
import type { ReactNode } from "react";

export interface PageHeaderProps {
  icon: ReactNode;
  title: string;
  description?: string;
  actions?: ReactNode;
  iconClassName?: string;
  titleClassName?: string;
  descriptionClassName?: string;
}

export default function PageHeader({
  icon,
  title,
  description,
  actions,
  iconClassName = "branch-page-header-icon",
  titleClassName = "branch-page-title",
  descriptionClassName = "branch-page-description",
}: PageHeaderProps) {
  return (
    <Box className="branch-page-header">
      <Stack direction="row" spacing={1.5} alignItems="center" useFlexGap flexWrap="wrap">
        <Box className={iconClassName}>
          {icon}
        </Box>
        <Box>
          <Typography variant="h5" className={titleClassName}>
            {title}
          </Typography>
          {description && (
            <Typography variant="body2" className={descriptionClassName}>
              {description}
            </Typography>
          )}
        </Box>
      </Stack>
      {actions && (
        <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
          {actions}
        </Stack>
      )}
    </Box>
  );
}