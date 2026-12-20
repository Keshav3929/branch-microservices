import { Box, Paper } from "@mui/material";
import type { ReactNode } from "react";
import type { Counts } from "../types/BranchSchema";

export interface StatTileConfig {
  id: "total" | "active" | "inactive";
  label: string;
  count: number;
  icon: ReactNode;
  className: string;
  selected?: boolean;
  onClick?: () => void;
}

export interface StatTilesProps {
  counts: Counts;
  selectedTile: "total" | "active" | "inactive";
  onTileClick: (tile: "total" | "active" | "inactive") => void;
  className?: string;
}

export default function StatTiles({
  counts,
  selectedTile,
  onTileClick,
  className = "branch-stat-grid",
}: StatTilesProps) {
  const tiles: StatTileConfig[] = [
    {
      id: "total",
      label: "Total Branches",
      count: counts.total,
      icon: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
          <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
          <line x1="12" y1="22.08" x2="12" y2="12" />
        </svg>
      ),
      className: "stat-card-total",
    },
    {
      id: "active",
      label: "Active",
      count: counts.active,
      icon: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
          <polyline points="22 4 12 14.01 9 11.01" />
        </svg>
      ),
      className: "stat-card-active",
    },
    {
      id: "inactive",
      label: "Inactive",
      count: counts.inactive,
      icon: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      ),
      className: "stat-card-inactive",
    },
  ];

  return (
    <Box className={className}>
      {tiles.map((tile) => (
        <Paper
          key={tile.id}
          className={`stat-card ${tile.className} ${selectedTile === tile.id && tile.id !== "total" ? "branch-stat-selected" : ""}`}
          elevation={0}
          onClick={() => onTileClick(tile.id)}
        >
          <span className="stat-label">{tile.icon} {tile.label}</span>
          <span className="stat-count">{tile.count}</span>
        </Paper>
      ))}
    </Box>
  );
}