import React, { useEffect, useMemo, useState } from "react";
import { Alert, Typography, Box, IconButton, Tooltip, SpeedDial, SpeedDialAction, Stack } from "@mui/material";
import {
  List as ListIcon, Add as AddIcon, Edit as EditIcon, Delete as DeleteIcon, QrCode as QrCodeIcon, 
  Refresh as RefreshIcon, Domain as DomainIcon, Extension as ExtensionIcon
} from "@mui/icons-material";
import type { MRT_ColumnDef } from "material-react-table";
import SearchForm, { FeedbackFilters, FeedbackFilterChip } from "./feedback-filter";
import AddForm from "./questionnaire-add-form";
import UpdateForm from "./questionnaire-update-form";
import BranchHeader from "../../components/Header";
import DataTable from "../../components/Table";
import { showSuccess, showError } from "../../components/SweetAlert";
import { useAppDispatch, useAppSelector } from "../../redux/store";
import { fetchQuestionnaires, removeQuestionnaire } from "../../redux/feedbackSlice";
import { createFeedbackQuestionnaireColumns } from "../TableColumns";
import { ALLOWED_DISPLAY_MODES } from "../branchUtils";
import PageHeader from "../../components/PageHeader";
import ConfirmationDialog from "../../components/ConfirmationDialog";
import QRCodeDialog from "../../components/qr-code-dialog";
import QuestionBuilder from "../../components/QuestionBuilder";
import type { FeedbackQuestionnaire } from "../../types/BranchSchema";

const emptyFilters: FeedbackFilters = { search: "", displayMode: "", status: "" };

export default function FeedbackManagement(): React.ReactElement {
  const dispatch = useAppDispatch();
  const { questionnaires, loading, error } = useAppSelector((state) => state.feedback);
  const [reloadCount, setReloadCount] = useState(0);
  const [addOpen, setAddOpen] = useState(false);
  const [editQuestionnaire, setEditQuestionnaire] = useState<FeedbackQuestionnaire | null>(null);
  const [viewQrQuestionnaire, setViewQrQuestionnaire] = useState<FeedbackQuestionnaire | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [filters, setFilters] = useState<FeedbackFilters>(emptyFilters);
  const [appliedFilters, setAppliedFilters] = useState<FeedbackFilters>(emptyFilters);
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [questionBuilderQuestionnaire, setQuestionBuilderQuestionnaire] = useState<FeedbackQuestionnaire | null>(null);

  // Redux updates the list after add, update and delete, so it is loaded only here
  useEffect(() => {
    dispatch(fetchQuestionnaires({}));
  }, [dispatch, reloadCount]);

  const filteredQuestionnaires = useMemo(() => {
    const search = appliedFilters.search.trim().toLowerCase();
    return questionnaires.filter((q) => {
      if (search && !q.questionnaireName.toLowerCase().includes(search)
        && !q.questionnaireCode.toLowerCase().includes(search)) return false;
      if (appliedFilters.displayMode && q.displayMode !== appliedFilters.displayMode) return false;
      if (appliedFilters.status && String(q.status) !== appliedFilters.status) return false;
      return true;
    });
  }, [questionnaires, appliedFilters]);

  const handleDelete = async (id: number) => {
    setDeleteId(null);
    try {
      await dispatch(removeQuestionnaire(id)).unwrap();
      await showSuccess("Success!", "Questionnaire deactivated successfully.");
    } catch (err: unknown) {
      const { message } = err as { message?: string };
      await showError("Error!", message ?? "Delete failed.");
    }
  };

  const handleApplyFilters = (nextFilters?: FeedbackFilters) => {
    const applied = nextFilters ?? filters;
    setAppliedFilters(applied);
  };

  const handleResetFilters = () => {
    setFilters(emptyFilters);
    setAppliedFilters(emptyFilters);
  };

  const handleClearSearch = () => {
    setFilters(prev => ({ ...prev, search: "" }));
    if (!appliedFilters.search) return;
    handleApplyFilters({ ...appliedFilters, search: "" });
  };

  const handleRemoveChip = (chip: FeedbackFilterChip) => {
    const key = chip.key as keyof FeedbackFilters;
    const next = { ...filters, [key]: "" };
    setFilters(next);
    handleApplyFilters(next);
  };

  const columns = useMemo<MRT_ColumnDef<FeedbackQuestionnaire>[]>(
    () => createFeedbackQuestionnaireColumns(setViewQrQuestionnaire),
    [setViewQrQuestionnaire]
  );

  const rowActions = (questionnaire: FeedbackQuestionnaire) => (
    <Stack direction="row" spacing={0.5}>
      <Tooltip title="View QR Code">
        <IconButton size="small" color="info" onClick={() => setViewQrQuestionnaire(questionnaire)}>
          <QrCodeIcon fontSize="small" />
        </IconButton>
      </Tooltip>
      <Tooltip title="Build Questions">
        <IconButton size="small" color="secondary" onClick={() => setQuestionBuilderQuestionnaire(questionnaire)}>
          <ExtensionIcon fontSize="small" />
        </IconButton>
      </Tooltip>
      <Tooltip title="Edit Questionnaire">
        <IconButton size="small" color="primary" onClick={() => setEditQuestionnaire(questionnaire)}>
          <EditIcon fontSize="small" />
        </IconButton>
      </Tooltip>
      {questionnaire.status && (
        <Tooltip title="Delete Questionnaire">
          <IconButton size="small" color="error" onClick={() => setDeleteId(questionnaire.id)}>
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      )}
    </Stack>
  );

  return (
    <div className="branch-content-wrap">
      <BranchHeader />
      <PageHeader
        icon={<DomainIcon sx={{ fontSize: 24 }} />}
        title="Questionnaire Management"
        description="Manage feedback questionnaires and question hierarchies"
        actions={
          <Tooltip title="Reload Feedback Page">
            <IconButton size="small"
              onClick={() => setReloadCount(reloadCount + 1)}
              className="branch-reload-button">
              <RefreshIcon sx={{ fontSize: 20, color: "#17324d" }} />
            </IconButton>
          </Tooltip>
        }
      />

      <SearchForm
        filters={filters}
        appliedFilters={appliedFilters}
        setFilters={setFilters}
        onApply={handleApplyFilters}
        onReset={handleResetFilters}
        onClearSearch={handleClearSearch}
        showMoreFilters={showMoreFilters}
        setShowMoreFilters={setShowMoreFilters}
        optionsData={{ displayModes: [...ALLOWED_DISPLAY_MODES], questionTypes: [] }}
        onRemoveChip={handleRemoveChip}
        renderBelowFilters={null}
      />

      {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{error}</Alert>}

      <DataTable<FeedbackQuestionnaire>
        key={reloadCount}
        data={filteredQuestionnaires}
        columns={columns}
        getRowId={(q: FeedbackQuestionnaire) => String(q.id)}
        loading={loading && questionnaires.length === 0}
        renderTopToolbarCustomActions={() => (
          <Box sx={{ display: "flex", justifyContent: "flex-end", width: "100%", px: 1, py: 1 }}>
            <Typography variant="subtitle1" fontWeight={700}>
              Questionnaires found: {filteredQuestionnaires.length}
            </Typography>
          </Box>
        )}
        emptyMessage="No questionnaires found"
        enableRowActions
        renderRowActions={rowActions}
      />

      <SpeedDial
        ariaLabel="Questionnaire actions"
        icon={<ListIcon />} open={true}
        onOpen={() => {}} onClose={() => {}}
        sx={{ position: "fixed", right: 30, bottom: 80, zIndex: 1200 }}
      >
        <SpeedDialAction
          icon={<AddIcon />} tooltipTitle="Add New Questionnaire"
          slotProps={{ fab: { sx: { bgcolor: "#2529fc", color: "#fff", "&:hover": { bgcolor: "#3930b8" } } } }}
          onClick={e => { e.currentTarget.blur(); setAddOpen(true); }}
        />
      </SpeedDial>

      <AddForm
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onSuccess={setQuestionBuilderQuestionnaire}
      />

      <UpdateForm
        key={editQuestionnaire?.id ?? "update-closed"}
        open={!!editQuestionnaire}
        questionnaire={editQuestionnaire}
        onClose={() => setEditQuestionnaire(null)}
        onSuccess={() => setEditQuestionnaire(null)}
        onEditQuestions={setQuestionBuilderQuestionnaire}
      />

      <QRCodeDialog
        questionnaire={viewQrQuestionnaire}
        onClose={() => setViewQrQuestionnaire(null)}
      />

      <QuestionBuilder
        key={questionBuilderQuestionnaire?.id ?? "question-builder-closed"}
        open={!!questionBuilderQuestionnaire}
        onClose={() => setQuestionBuilderQuestionnaire(null)}
        questionnaire={questionBuilderQuestionnaire}
      />

      <ConfirmationDialog
        open={deleteId !== null}
        onClose={() => setDeleteId(null)}
        title="Confirm Delete"
        message="This questionnaire will become inactive and people will not be able to open its feedback form. You can make it active again from Edit."
        confirmText="Delete"
        cancelText="Cancel"
        confirmColor="error"
        confirmDisabled={deleteId === null}
        onConfirm={() => void handleDelete(deleteId!)}
      />
    </div>
  );
}