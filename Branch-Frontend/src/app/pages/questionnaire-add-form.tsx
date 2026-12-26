import { Button, Box, Typography, Stack, TextField as MuiTextField } from "@mui/material";
import { RestartAlt as ResetIcon, Save as SaveIcon, Add as AddIcon } from "@mui/icons-material";
import { useForm, useWatch } from "react-hook-form";
import type { Resolver } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import Drawer from "../../components/Drawer";
import TextField from "../../components/TextField";
import { showSuccess, showError } from "../../components/SweetAlert";
import { questionnaireSchema, type QuestionnaireFormValues } from "../branch-validation";
import type { FeedbackQuestionnaireRequest } from "../branchApi";
import { ALLOWED_DISPLAY_MODES, DISPLAY_MODE_LABELS, toFeedbackPayload } from "../branchUtils";
import { useAppDispatch } from "../../redux/store";
import { createQuestionnaire } from "../../redux/feedbackSlice";
import type { FeedbackQuestionnaire } from "../../types/BranchSchema";

interface AddFormProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (questionnaire: FeedbackQuestionnaire) => void;
}

const initialQuestionnaire: QuestionnaireFormValues = {
  id: undefined,
  questionnaireName: "",
  questionnaireCode: "",
  description: "",
  languages: ["en", "hi"],
  displayMode: "STEP_BY_STEP",
  startDate: "",
  endDate: "",
  status: true,
};

export default function AddForm({ open, onClose, onSuccess }: AddFormProps) {
  const dispatch = useAppDispatch();
  const { control, setValue, setError, clearErrors, handleSubmit, reset, formState: { errors, isSubmitting } } =
    useForm<QuestionnaireFormValues>({
      defaultValues: initialQuestionnaire,
      resolver: yupResolver(questionnaireSchema) as unknown as Resolver<QuestionnaireFormValues>,
      mode: "onBlur"
    });

  const watchName = useWatch({ control, name: "questionnaireName" });
  const watchCode = useWatch({ control, name: "questionnaireCode" });
  const watchDescription = useWatch({ control, name: "description" });
  const watchDisplayMode = useWatch({ control, name: "displayMode" });
  const watchStartDate = useWatch({ control, name: "startDate" });
  const watchEndDate = useWatch({ control, name: "endDate" });
  const watchStatus = useWatch({ control, name: "status" });

  const dateError = watchStartDate && watchEndDate && watchEndDate < watchStartDate
    ? "End date cannot be before start date" : errors.endDate?.message;

  const handleReset = () => {
    reset(initialQuestionnaire);
  };

  const closeForm = () => {
    handleReset();
    onClose();
  };

  const handleSave = handleSubmit(async (values) => {
    clearErrors();
    try {
      const payload = toFeedbackPayload(values) as unknown as FeedbackQuestionnaireRequest;
      const questionnaire = await dispatch(createQuestionnaire(payload)).unwrap();
      closeForm();
      onSuccess(questionnaire);
      await showSuccess("Success!", "Questionnaire created successfully.");
    } catch (err: unknown) {
      const { message, fields = {} } = err as { message?: string; fields?: Record<string, string> };
      const names = Object.keys(fields);
      names.forEach(n => setError(n as keyof QuestionnaireFormValues, { message: fields[n] }));
      await showError("Error!", names.length
        ? "Please correct the highlighted fields."
        : message ?? "Failed to create questionnaire.");
    }
  });

  return (
    <Drawer
      open={open}
      onClose={closeForm}
      title={
        <Box sx={{ bgcolor: "#0f172a", color: "#fff", width: "100%", p: 2, borderRadius: 2 }}>
          <Stack direction="row" alignItems="center" spacing={1.5}>
            <AddIcon sx={{ fontSize: 30 }} />
            <Box>
              <Typography variant="h6" fontWeight={700}>
                Create Questionnaire
              </Typography>
              <Typography variant="body2" sx={{ opacity: 0.85 }}>
                Fill in the questionnaire details below.
              </Typography>
            </Box>
          </Stack>
        </Box>
      }
      footer={
        <Stack direction="row" spacing={1} justifyContent="center" sx={{ width: "100%", flexWrap: "wrap" }}>
          <Button variant="contained" color="success" startIcon={<SaveIcon />}
            onClick={handleSave} disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : "Save Questionnaire"}
          </Button>
          <Button variant="contained" color="warning" startIcon={<ResetIcon />}
            onClick={handleReset} disabled={isSubmitting}>
            Reset
          </Button>
          <Button variant="contained" color="error" onClick={closeForm} disabled={isSubmitting}>
            Cancel
          </Button>
        </Stack>
      }
    >
      <Stack spacing={3} sx={{ width: "100%" }}>
        <Box>
          <Typography variant="subtitle1" fontWeight={700}>
            Questionnaire Details
          </Typography>
        </Box>

        <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 2 }}>
            <TextField
              label="Questionnaire Name *"
              name="questionnaireName"
              value={watchName || ""}
              onChange={e => setValue("questionnaireName", e.target.value, { shouldValidate: true })}
              error={!!errors.questionnaireName}
              helperText={errors.questionnaireName?.message}
              fullWidth
              size="small"
            />
            <TextField
              label="Questionnaire Code *"
              name="questionnaireCode"
              value={watchCode || ""}
              onChange={e => setValue("questionnaireCode", e.target.value, { shouldValidate: true })}
              error={!!errors.questionnaireCode}
              helperText={errors.questionnaireCode?.message}
              fullWidth
              size="small"
            />
          </Box>

          <TextField
            label="Description"
            name="description"
            value={watchDescription || ""}
            onChange={e => setValue("description", e.target.value)}
            fullWidth
            size="small"
            multiline
            rows={3}
          />

          <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 2 }}>
            <MuiTextField
              select
              label="Display Mode *"
              name="displayMode"
              value={watchDisplayMode}
              onChange={e => setValue("displayMode", e.target.value as QuestionnaireFormValues["displayMode"], { shouldValidate: true })}
              error={!!errors.displayMode}
              helperText={errors.displayMode?.message}
              SelectProps={{ native: true }}
              fullWidth
              size="small"
            >
              {ALLOWED_DISPLAY_MODES.map(mode => <option key={mode} value={mode}>{DISPLAY_MODE_LABELS[mode]}</option>)}
            </MuiTextField>

            <MuiTextField
              type="date"
              label="Start Date"
              name="startDate"
              value={watchStartDate}
              onChange={e => setValue("startDate", e.target.value, { shouldValidate: true })}
              error={!!errors.startDate}
              helperText={errors.startDate?.message}
              fullWidth
              size="small"
              InputLabelProps={{ shrink: true }}
            />

            <MuiTextField
              type="date"
              label="End Date"
              name="endDate"
              value={watchEndDate}
              onChange={e => setValue("endDate", e.target.value, { shouldValidate: true })}
              error={!!dateError}
              helperText={dateError}
              fullWidth
              size="small"
              InputLabelProps={{ shrink: true }}
            />
          </Box>

          <MuiTextField
            select
            label="Status *"
            name="status"
            value={String(watchStatus)}
            onChange={e => setValue("status", e.target.value === "true", { shouldValidate: true })}
            error={!!errors.status}
            helperText={errors.status?.message}
            SelectProps={{ native: true }}
            sx={{ width: 200 }}
            size="small"
          >
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </MuiTextField>
        </Box>
      </Stack>
    </Drawer>
  );
}
