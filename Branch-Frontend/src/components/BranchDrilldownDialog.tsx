import { useState } from "react";
import {
    Dialog, DialogTitle, DialogContent, DialogActions, Button,
    Box, Typography, Chip, Stack, IconButton
} from "@mui/material";
import {
    Close as CloseIcon, FileDownload as FileDownloadIcon
} from "@mui/icons-material";
import type { MRT_ColumnDef } from "material-react-table";
import DataTable, { type ServerSideProps } from "./Table";
import BranchHistoryDialog from "../app/pages/branch-history";
import { createDrilldownColumns } from "../app/branchTableColumns";
import { exportBranchExcel } from "../app/branchUtils";
import type { DropdownOptions, UserOption } from "../app/branchApi";
import type { Branch } from "../types/BranchSchema";

export type BranchDrilldownDialogProps = {
    open: boolean;
    onClose: () => void;
    title: string;
    subtitle?: string;
    branches: Branch[];
    optionsData: DropdownOptions;
    users: UserOption[];
    loading?: boolean;
    serverSide: ServerSideProps;
};

export default function BranchDrilldownDialog({
    open,
    onClose,
    title,
    subtitle,
    branches,
    optionsData,
    users,
    loading = false,
    serverSide
}: BranchDrilldownDialogProps) {
    const [viewBranch, setViewBranch] = useState<Branch | null>(null);

    const columns: MRT_ColumnDef<Branch>[] = createDrilldownColumns(optionsData, users, setViewBranch);

    const handleDownloadExcel = () => {
        if (!branches.length) return;
        exportBranchExcel(branches, optionsData, users, "branches.xlsx", "Filtered Branches");
    };

    return (
        <>
            <Dialog
                open={open}
                onClose={onClose}
                maxWidth="xl" fullWidth
                PaperProps={{
                    sx: {
                        borderRadius: 3, maxHeight: "90vh", display: "flex", flexDirection: "column"
                    }
                }} >
                <DialogTitle sx={{
                    p: 2, display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: "1px solid #e2e8f0", bgcolor: "#f8fafc"
                }} >
                    <Box>
                        <Stack direction="row" spacing={1.5} alignItems="center">
                            <Typography variant="h6" fontWeight={800} color="#0f172a">
                                {title}
                            </Typography>
                            <Chip
                                label={`${serverSide.rowCount} ${serverSide.rowCount === 1 ? "Record" : "Records"}`}
                                size="small"
                                color="primary"
                                sx={{ fontWeight: 700, borderRadius: 1.5 }}
                            />
                        </Stack>
                        {subtitle && (
                            <Typography variant="body2" color="text.secondary">
                                {subtitle}
                            </Typography>
                        )}
                    </Box>
                    <Stack direction="row" spacing={1} alignItems="center">
                        <Button
                            variant="outlined"
                            size="small"
                            startIcon={<FileDownloadIcon />}
                            onClick={handleDownloadExcel}
                            disabled={!branches.length}
                            sx={{ textTransform: "none", fontWeight: 600 }}>
                            Export
                        </Button>
                        <IconButton onClick={onClose} size="small">
                            <CloseIcon />
                        </IconButton>
                    </Stack>
                </DialogTitle>

                <DialogContent sx={{ p: 1.5, flex: 1, overflow: "auto" }}>
                    <DataTable
                        data={branches}
                        columns={columns}
                        loading={loading}
                        maxHeight={520}
                        emptyMessage="No branch records found for this selection."
                        serverSide={serverSide}
                    />
                </DialogContent>
                <DialogActions sx={{ px: 2, py: 1.5, borderTop: "1px solid #e2e8f0" }}>
                    <Button variant="contained"
                        onClick={onClose}
                        sx={{ bgcolor: "#17324d", "&:hover": { bgcolor: "#0f2032" } }}>
                        Close
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Nested Branch History Dialog */}
            {viewBranch && (
                <BranchHistoryDialog
                    branch={viewBranch}
                    onClose={() => setViewBranch(null)}
                    optionsData={optionsData}
                    users={users} />
            )}
        </>
    );
}