import { Box, CircularProgress, Typography } from "@mui/material";

export interface LoadingStateProps {
  message?: string;
  size?: number;
  className?: string;
  centered?: boolean;
}

export default function LoadingState({
  message = "Loading...",
  size = 48,
  className = "dashboard-loading",
  centered = true,
}: LoadingStateProps) {
  return (
    <Box
      className={className}
      sx={{
        display: centered ? "flex" : "block",
        justifyContent: centered ? "center" : undefined,
        alignItems: centered ? "center" : undefined,
        paddingTop: centered ? 80 : 0,
        paddingBottom: centered ? 80 : 0,
      }}
    >
      <CircularProgress size={size} className="dashboard-loading-spinner" />
      {message && (
        <Typography variant="body2" color="text.secondary" sx={{ ml: 2, display: centered ? "none" : "block" }}>
          {message}
        </Typography>
      )}
    </Box>
  );
}