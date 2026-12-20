import { useEffect } from "react";
import { Button, Box, Typography, Chip, Stack, TextField as MuiTextField } from "@mui/material";
import { RestartAlt as ResetIcon, Edit as EditIcon } from "@mui/icons-material";
import { useForm, useWatch } from "react-hook-form";
import type { Resolver } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import Drawer from "../../components/Drawer";
import TextField from "../../components/TextField";
import { showSuccess, showError } from "../../components/SweetAlert";
import { questionnaireSchema, type QuestionnaireFormValues } from "../branch-validation";
import { saveQuestionnaire, parseApiError } from "../branchApi";
import { toFeedbackPayload } from "../branchUtils";
import { useAppDispatch } from "../../redux/store";
import { fetchQuestionnaires } from "../../redux/feedbackSlice";
import type { FeedbackQuestionnaire } from "../../types/BranchSchema";

interface UpdateFormProps { open: boolean; onClose: () => void; onSuccess: () => void; questionnaire: FeedbackQuestionnaire | null }

const toFormValues = (q: FeedbackQuestionnaire): QuestionnaireFormValues => ({
  id: q.id,
  questionnaireName: q.questionnaireName ?? "",
  questionnaireCode: q.questionnaireCode ?? "",
  description: q.description ?? "",
  languages: q.languages ?? ["en", "hi"],
  displayMode: (q.displayMode ?? "STEP_BY_STEP") as "STEP_BY_STEP" | "ALL_QUESTIONS" | "SECTION_WISE",
  startDate: q.startDate ? q.startDate.split("T")[0] : "",
  endDate: q.endDate ? q.endDate.split("T")[0] : "",
  status: q.status,
});

export default function UpdateForm({ open, onClose, onSuccess, questionnaire }: UpdateFormProps) {
  const dispatch = useAppDispatch();
  const { control, setValue, setError, clearErrors, handleSubmit, reset, getValues, formState: { errors, isSubmitting, isDirty } } =
    useForm<QuestionnaireFormValues>({
      defaultValues: questionnaire ? toFormValues(questionnaire) : undefined,
      resolver: yupResolver(questionnaireSchema) as unknown as Resolver<QuestionnaireFormValues>,
      mode: "onBlur"
    });

  useEffect(() => {
    if (questionnaire) reset(toFormValues(questionnaire));
  }, [questionnaire, reset]);

  const watchName = useWatch({ control, name: "questionnaireName" });
  const watchCode = useWatch({ control, name: "questionnaireCode" });
  const watchDescription = useWatch({ control, name: "description" });
  const watchDisplayMode = useWatch({ control, name: "displayMode" }) as "STEP_BY_STEP" | "ALL_QUESTIONS" | "SECTION_WISE" | undefined;
  const watchStartDate = useWatch({ control, name: "startDate" });
  const watchEndDate = useWatch({ control, name: "endDate" });
  const watchStatus = useWatch({ control, name: "status" });

  const handleUpdate = handleSubmit(async () => {
    if (!isDirty) {
      await showError("No Changes", "Please modify a field before updating, or click Back.");
      return;
    }
    clearErrors();
    try {
      const payload = toFeedbackPayload(getValues()) as {
        id?: number;
        questionnaireName: string;
        questionnaireCode: string;
        languages: string[];
        displayMode: string;
        status: boolean;
        description?: string;
        startDate?: string;
        endDate?: string
      };
      await saveQuestionnaire(payload);
      dispatch(fetchQuestionnaires({}));
      onSuccess();
      onClose();
      await showSuccess("Success!", "Questionnaire updated successfully.");
    } catch (err: unknown) {
      const { message, fields } = parseApiError(err);
      const names = Object.keys(fields);
      names.forEach(n => setError(n as keyof QuestionnaireFormValues, { message: fields[n] }));
      await showError("Error!", names.length
        ? "Please correct the highlighted fields."
        : message ?? "Failed to update questionnaire.");
    }
  });

  const handleReset = () => {
    if (questionnaire) reset(toFormValues(questionnaire));
  };

  if (!questionnaire) return null;

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={
        <Box sx={{ width: "100%", p: 2, boxSizing: "border-box" }}>
          <Stack direction="row" alignItems="center" spacing={1.5}>
            <EditIcon sx={{ fontSize: 30, color: "#ffffff" }} />
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 700, color: "#ffffff" }}>
                Edit Questionnaire
              </Typography>
              <Typography variant="body2" sx={{ color: "#ffffff", opacity: 0.85 }}>
                Review and update the questionnaire information below.
              </Typography>
            </Box>
          </Stack>
        </Box>
      }
      footer={
        <Stack direction="row" spacing={1} useFlexGap
          sx={{ width: "100%", justifyContent: "center", flexWrap: "wrap" }}>
          <Button variant="contained" color="success" startIcon={<EditIcon />}
            onClick={handleUpdate} disabled={isSubmitting}>
            {isSubmitting ? "Updating..." : "Update Questionnaire"}
          </Button>
          <Button variant="contained" color="warning" startIcon={<ResetIcon />}
            onClick={handleReset} disabled={isSubmitting}>
            Reset
          </Button>
          <Button variant="contained" color="error"
            onClick={onClose} disabled={isSubmitting}>
            Back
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
              value={watchDisplayMode ?? "STEP_BY_STEP"}
              onChange={e => setValue("displayMode", e.target.value as "STEP_BY_STEP" | "ALL_QUESTIONS" | "SECTION_WISE", { shouldValidate: true })}
              error={!!errors.displayMode}
              helperText={errors.displayMode?.message}
              SelectProps={{ native: true }}
              fullWidth
              size="small"
            >
              <option value="STEP_BY_STEP">Step by Step</option>
              <option value="ALL_QUESTIONS">All Questions</option>
              <option value="SECTION_WISE">Section Wise</option>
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
              error={!!errors.endDate}
              helperText={errors.endDate?.message}
              fullWidth
              size="small"
              InputLabelProps={{ shrink: true }}
            />
          </Box>

          <Box sx={{ display: "flex", gap: 2, alignItems: "center" }}>
            <MuiTextField
              select
              label="Status *"
              name="status"
              value={String(watchStatus)}
              onChange={e => setValue("status", e.target.value === "true", { shouldValidate: true })}
              error={!!errors.status}
              helperText={errors.status?.message}
              SelectProps={{ native: true }}
              sx={{ minWidth: 150 }}
              size="small"
            >
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </MuiTextField>

            <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
              <Chip label="EN" size="small" variant="outlined" />
              <Chip label="HI" size="small" variant="outlined" />
            </Box>
          </Box>
        </Box>
      </Stack>
    </Drawer>
  );
}