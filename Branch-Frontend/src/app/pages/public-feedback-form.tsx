import { useEffect, useMemo, useState } from "react";
import {
  Box, Button, Typography, TextField, RadioGroup, Radio, FormControlLabel, Checkbox, Stack, Divider,
  Alert, AlertTitle, Avatar, CircularProgress, Paper
} from "@mui/material";
import { Language as LanguageIcon, CheckCircle as CheckCircleIcon, Send as SendIcon } from "@mui/icons-material";
import { useForm, Controller, useWatch } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { getQuestionnaireByQrCode, submitResponse, parseApiError } from "../branchApi";
import type {
  FeedbackQuestionnaireSnapshotDto, FeedbackQuestionSnapshotDto,
  FeedbackSubQuestionSnapshotDto, FeedbackSubSubQuestionSnapshotDto
} from "../../types/BranchSchema";
import { showSuccess, showError } from "../../components/SweetAlert";

interface PublicFeedbackFormProps {
  qrCode: string;
  onSubmit?: () => void;
}

const validationSchema = yup.object().shape({
  respondentName: yup.string().required("Name is required").max(150),
  mobileNumber: yup.string().required("Mobile number is required").max(20).matches(/^[6-9][0-9]{9}$/, "Invalid mobile number"),
  email: yup.string().email("Invalid email").max(150).nullable().optional(),
  language: yup.string().required("Language is required").oneOf(["en", "hi"]),
});

type FormValues = yup.InferType<typeof validationSchema> & Record<string, unknown>;

interface VisibilityCondition {
  questionId: number;
  operator: "equals" | "notEquals" | "contains" | "notContains";
  value: string;
}

function parseCondition(condition: string | null): VisibilityCondition | null {
  if (!condition?.trim()) return null;
  try {
    const parts = condition.split(",").reduce((acc, part) => {
      const [key, ...val] = part.split(":");
      acc[key.trim()] = val.join(":").trim();
      return acc;
    }, {} as Record<string, string>);

    if (!parts.questionId || !parts.operator || !parts.value) {
      return null;
    }
    return {
      questionId: parseInt(parts.questionId, 10),
      operator: parts.operator as "equals" | "notEquals" | "contains" | "notContains",
      value: parts.value,
    };
  } catch {
    return null;
  }
}

function evaluateCondition(condition: string | null, answers: Record<string, unknown>): boolean {
  const parsed = parseCondition(condition);
  if (!parsed) return true;

  const answer = answers[`q_${parsed.questionId}`];
  if (answer === undefined || answer === null || answer === "") return false;

  const answerStr = Array.isArray(answer) ? answer.join(",") : String(answer);

  switch (parsed.operator) {
    case "equals":
      return answerStr === parsed.value;
    case "notEquals":
      return answerStr !== parsed.value;
    case "contains":
      return answerStr.includes(parsed.value);
    case "notContains":
      return !answerStr.includes(parsed.value);
    default:
      return true;
  }
}

interface VisibleQuestion {
  id: number;
  questionText: Record<string, string>;
  description?: Record<string, string> | null;
  questionType: string;
  options?: Record<string, string[]> | null;
  placeholder?: Record<string, string> | null;
  isRequired: boolean;
  visibilityCondition?: string | null;
  subQuestions?: VisibleQuestion[];
  subSubQuestions?: VisibleQuestion[];
  [key: string]: unknown;
}

/**
 * Recursively filters questions and their descendants based on visibility conditions.
 * Returns only questions that should be visible, with their visible descendants.
 */
function getVisibleQuestions<T extends VisibleQuestion>(
  questions: T[],
  answers: Record<string, unknown>
): T[] {
  return questions
    .filter((q) => evaluateCondition(q.visibilityCondition ?? null, answers))
    .map((q) => {
      const visibleSubQuestions = q.subQuestions
        ? getVisibleQuestions(q.subQuestions, answers)
        : undefined;

      const visibleSubSubQuestions = q.subSubQuestions
        ? getVisibleQuestions(q.subSubQuestions, answers)
        : undefined;

      return {
        ...q,
        ...(visibleSubQuestions && { subQuestions: visibleSubQuestions }),
        ...(visibleSubSubQuestions && { subSubQuestions: visibleSubSubQuestions }),
      };
    });
}

/**
 * Collects all question IDs from a question and its visible descendants.
 * Only includes questions that are currently visible.
 */
function collectVisibleQuestionIds(
  questions: (FeedbackQuestionSnapshotDto | FeedbackSubQuestionSnapshotDto | FeedbackSubSubQuestionSnapshotDto)[],
  answers: Record<string, unknown>
): number[] {
  const ids: number[] = [];

  function collect(qs: (FeedbackQuestionSnapshotDto | FeedbackSubQuestionSnapshotDto | FeedbackSubSubQuestionSnapshotDto)[]) {
    for (const q of qs) {
      if (evaluateCondition(q.visibilityCondition ?? null, answers)) {
        ids.push(q.id);
        if ("subQuestions" in q && q.subQuestions) {
          collect(q.subQuestions as (FeedbackQuestionSnapshotDto | FeedbackSubQuestionSnapshotDto | FeedbackSubSubQuestionSnapshotDto)[]);
        }
        if ("subSubQuestions" in q && q.subSubQuestions) {
          collect(q.subSubQuestions as (FeedbackQuestionSnapshotDto | FeedbackSubQuestionSnapshotDto | FeedbackSubSubQuestionSnapshotDto)[]);
        }
      }
    }
  }

  collect(questions);
  return ids;
}

function countQuestions(questions: (FeedbackQuestionSnapshotDto | FeedbackSubQuestionSnapshotDto | FeedbackSubSubQuestionSnapshotDto)[]): number {
  let count = 0;
  for (const q of questions) {
    count++;
    if ("subQuestions" in q && q.subQuestions) {
      count += countQuestions(q.subQuestions as (FeedbackQuestionSnapshotDto | FeedbackSubQuestionSnapshotDto | FeedbackSubSubQuestionSnapshotDto)[]);
    }
    if ("subSubQuestions" in q && q.subSubQuestions) {
      count += countQuestions(q.subSubQuestions as (FeedbackQuestionSnapshotDto | FeedbackSubQuestionSnapshotDto | FeedbackSubSubQuestionSnapshotDto)[]);
    }
  }
  return count;
}

/**
 * Checks if a value is considered "answered" for a given question type.
 * Empty strings, missing values, empty arrays, and unanswered ratings return false.
 */
function isAnswered(value: unknown, questionType: string): boolean {
  if (value === undefined || value === null || value === "") return false;
  if (Array.isArray(value) && value.length === 0) return false;
  if (questionType === "STAR_RATING" && typeof value !== "number") return false;
  if (questionType === "EMOJI_RATING" && typeof value !== "string") return false;
  return true;
}

/**
 * Recursively validates all visible required questions.
 * Returns an array of { id: number; message: string } for unanswered required questions.
 */
function validateVisibleRequiredQuestions(
  questions: VisibleQuestion[],
  answers: Record<string, unknown>
): { id: number; message: string }[] {
  const errors: { id: number; message: string }[] = [];

  for (const q of questions) {
    if (q.isRequired && !isAnswered(answers[`q_${q.id}`], q.questionType)) {
      errors.push({ id: q.id, message: "This field is required" });
    }
    if (q.subQuestions?.length) {
      errors.push(...validateVisibleRequiredQuestions(q.subQuestions, answers));
    }
    if (q.subSubQuestions?.length) {
      errors.push(...validateVisibleRequiredQuestions(q.subSubQuestions, answers));
    }
  }
  return errors;
}

export default function PublicFeedbackForm({ qrCode, onSubmit }: PublicFeedbackFormProps) {
  const [snapshot, setSnapshot] = useState<FeedbackQuestionnaireSnapshotDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setErrorMessage] = useState<string | null>(null);

  const { control, handleSubmit, setValue, formState: { errors }, setError, clearErrors } = useForm<FormValues>({
    resolver: yupResolver(validationSchema),
    defaultValues: { respondentName: "", mobileNumber: "", email: "", language: "en" },
    mode: "onBlur",
  });

  const answers = useWatch({ control });
  const selectedLanguage = answers.language || "en";

  useEffect(() => {
    const controller = new AbortController();
    getQuestionnaireByQrCode(qrCode, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setSnapshot(res.data);
          setErrorMessage(null);
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setErrorMessage(err?.message ?? "Failed to load questionnaire. The QR code may be invalid or expired.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [qrCode]);

  const visibleQuestions = useMemo(
    () => (snapshot ? getVisibleQuestions(snapshot.questions, answers) : []),
    [snapshot, answers]
  );

  const totalQuestions = useMemo(() => countQuestions(visibleQuestions), [visibleQuestions]);

  const answeredCount = useMemo(() => {
    let count = 0;
    for (const [key, value] of Object.entries(answers)) {
      if (key.startsWith("q_") && value != null && value !== "") {
        if (Array.isArray(value) && value.length === 0) continue;
        count++;
      }
    }
    return count;
  }, [answers]);

  const onSubmitForm = handleSubmit(async (values) => {
    if (!snapshot) return;

    // Validate all visible required questions before submitting
    const validationErrors = validateVisibleRequiredQuestions(visibleQuestions, answers);
    if (validationErrors.length > 0) {
      validationErrors.forEach(({ id, message }) => {
        setError(`q_${id}`, { type: "required", message });
      });
      await showError("Validation Error", "Please answer all required questions");
      return;
    }

    // Clear any previous validation errors
    validationErrors.forEach(({ id }) => {
      clearErrors(`q_${id}`);
    });

    setSubmitting(true);
    try {
      // Collect IDs of all currently visible questions and their visible descendants
      const visibleIds = collectVisibleQuestionIds(snapshot.questions, answers);

      // Only submit answers for visible questions
      const responseMap: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(answers)) {
        if (key.startsWith("q_")) {
          const qid = parseInt(key.slice(2), 10);
          if (visibleIds.includes(qid) && value !== undefined && value !== "") {
            responseMap[key] = value;
          }
        }
      }

      await submitResponse({
        questionnaireId: snapshot.id,
        qrCodeId: snapshot.qrCode?.id ?? 0,
        respondentName: values.respondentName,
        mobileNumber: values.mobileNumber,
        email: values.email ?? null,
        language: values.language,
        responses: responseMap,
      });

      setSubmitted(true);
      if (onSubmit) onSubmit();
      await showSuccess("Thank You!", "Your feedback has been submitted successfully.");
    } catch (err: unknown) {
      const { message } = parseApiError(err);
      await showError("Error!", message ?? "Failed to submit feedback. Please try again.");
    } finally {
      setSubmitting(false);
    }
  });

  const setQuestionValue = (id: number, value: unknown) => setValue(`q_${id}`, value, { shouldValidate: true, shouldDirty: true });

  const renderQuestion = (q: VisibleQuestion, level = 0) => {
    const value = answers[`q_${q.id}`];
    const isRequired = q.isRequired;
    const description = q.description?.[selectedLanguage] || q.description?.en;
    const options = q.options?.[selectedLanguage] || q.options?.en || [];
    const placeholder = q.placeholder?.[selectedLanguage] || q.placeholder?.en;
    const showOptions = options.length > 0;

    const handleChange = (val: unknown) => setQuestionValue(q.id, val);
    const renderError = (id: number) => !!errors[`q_${id}`];

    return (
      <Box key={q.id} sx={{ ml: level * 2, borderLeft: level > 0 ? "2px solid" : "none", borderColor: "divider", pl: 2, mt: 1 }}>
        <Stack direction="column" spacing={1} sx={{ width: "100%" }}>
          <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, flex: 1 }}>
              {q.questionText[selectedLanguage] || q.questionText.en || `Question ${q.id}`}
              {isRequired && <span style={{ color: "red", marginLeft: 4 }}> *</span>}
            </Typography>
          </Box>
          {description && <Typography variant="body2" color="text.secondary">{description}</Typography>}

          {q.questionType === "TEXT_FIELD" && (
            <TextField
              fullWidth
              size="small"
              placeholder={placeholder}
              value={value as string}
              onChange={(e) => handleChange(e.target.value)}
              error={renderError(q.id)}
              helperText={errors[`q_${q.id}`]?.message}
              inputProps={{ "aria-required": isRequired }}
            />
          )}

          {q.questionType === "TEXT_AREA" && (
            <TextField
              fullWidth
              size="small"
              multiline
              rows={4}
              placeholder={placeholder}
              value={value as string}
              onChange={(e) => handleChange(e.target.value)}
              error={!!errors[`q_${q.id}`]}
              helperText={errors[`q_${q.id}`]?.message}
              inputProps={{ "aria-required": isRequired }}
            />
          )}

          {q.questionType === "SINGLE_SELECT" && showOptions && (
            <RadioGroup
              value={value as string}
              onChange={(e) => handleChange(e.target.value)}
              row
              sx={{ mt: 1 }}
            >
              {options.map((opt) => (
                <FormControlLabel key={opt} value={opt} control={<Radio />} label={opt} labelPlacement="end" />
              ))}
            </RadioGroup>
          )}

          {q.questionType === "MULTI_SELECT" && showOptions && (
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1, mt: 1 }}>
              {options.map((opt) => (
                <FormControlLabel
                  key={opt}
                  control={
                    <Checkbox
                      checked={(value as string[])?.includes(opt) ?? false}
                      onChange={(e) => {
                        const current = (value as string[]) ?? [];
                        handleChange(e.target.checked ? [...current, opt] : current.filter((v) => v !== opt));
                      }}
                    />
                  }
                  label={opt}
                  labelPlacement="end"
                />
              ))}
            </Box>
          )}

          {q.questionType === "YES_NO" && (
            <RadioGroup value={value as string} onChange={(e) => handleChange(e.target.value)} row sx={{ mt: 1 }}>
              <FormControlLabel value="Yes" control={<Radio />} label="Yes" labelPlacement="end" />
              <FormControlLabel value="No" control={<Radio />} label="No" labelPlacement="end" />
            </RadioGroup>
          )}

          {q.questionType === "STAR_RATING" && (
            <Box sx={{ display: "flex", gap: 1, mt: 1 }}>
              {[1, 2, 3, 4, 5].map((star) => (
                <Button
                  key={star}
                  variant={Number(value) === star ? "contained" : "outlined"}
                  color="warning"
                  onClick={() => handleChange(star)}
                  sx={{ minWidth: 44 }}
                >
                  ★
                </Button>
              ))}
            </Box>
          )}

          {q.questionType === "EMOJI_RATING" && showOptions && (
            <Box sx={{ display: "flex", gap: 1, mt: 1 }}>
              {options.map((opt, i) => (
                <Button
                  key={i}
                  variant={value === opt ? "contained" : "outlined"}
                  onClick={() => handleChange(opt)}
                  sx={{ fontSize: 24, minWidth: 56 }}
                >
                  {opt}
                </Button>
              ))}
            </Box>
          )}

          {("subQuestions" in q && q.subQuestions?.length) && (
            <Box sx={{ mt: 2 }}>
              <Divider sx={{ mb: 2 }} />
              {q.subQuestions
                ?.filter((sq) => evaluateCondition(sq.visibilityCondition ?? null, answers))
                .map((sq) => renderQuestion(sq, level + 1))}
            </Box>
          )}

          {("subSubQuestions" in q && q.subSubQuestions?.length) && (
            <Box sx={{ mt: 2 }}>
              <Divider sx={{ mb: 2 }} />
              {q.subSubQuestions
                ?.filter((sq) => evaluateCondition(sq.visibilityCondition ?? null, answers))
                .map((sq) => renderQuestion(sq, level + 1))}
            </Box>
          )}
        </Stack>
      </Box>
    );
  };

  if (loading) {
    return (
      <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "60vh", py: 6 }}>
        <CircularProgress size={60} sx={{ mb: 3 }} />
        <Typography variant="h6">Loading questionnaire...</Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "60vh", py: 6, textAlign: "center" }}>
        <Alert severity="error" sx={{ width: "100%", maxWidth: 500 }}>
          <AlertTitle>Unable to Load Questionnaire</AlertTitle>
          {error}
        </Alert>
      </Box>
    );
  }

  if (submitted) {
    return (
      <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "60vh", py: 6, textAlign: "center", maxWidth: 500, mx: "auto" }}>
        <CheckCircleIcon sx={{ fontSize: 80, color: "success.main", mb: 3 }} />
        <Typography variant="h4" fontWeight={700} gutterBottom>
          Thank You!
        </Typography>
        <Typography variant="body1" color="text.secondary" paragraph>
          Your feedback has been submitted successfully. We appreciate your time.
        </Typography>
        <Button variant="contained" size="large" sx={{ mt: 3, minWidth: 200 }} onClick={() => window.location.reload()}>
          Submit Another Response
        </Button>
      </Box>
    );
  }

  if (!snapshot) return null;

  const progress = totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;

  return (
    <Box sx={{ maxWidth: 700, mx: "auto", px: 2, py: 4 }}>
      <Paper elevation={2} sx={{ p: { xs: 2, sm: 4 }, borderRadius: 3 }}>
        <Box sx={{ textAlign: "center", mb: 4 }}>
          <Avatar sx={{ width: 60, height: 60, bgcolor: "primary.main", mx: "auto", mb: 2 }}>
            <LanguageIcon sx={{ fontSize: 30 }} />
          </Avatar>
          <Typography variant="h5" fontWeight={700} gutterBottom>
            {snapshot.questionnaireName}
          </Typography>
          {snapshot.description && <Typography variant="body1" color="text.secondary">{snapshot.description}</Typography>}
        </Box>

        <Box sx={{ mb: 3 }}>
          <Stack direction="row" spacing={2} justifyContent="center" sx={{ mb: 2, flexWrap: "wrap" }}>
            <Button
              variant={selectedLanguage === "en" ? "contained" : "outlined"}
              onClick={() => setValue("language", "en", { shouldValidate: true })}
              startIcon={<LanguageIcon />}
            >
              English
            </Button>
            <Button
              variant={selectedLanguage === "hi" ? "contained" : "outlined"}
              onClick={() => setValue("language", "hi", { shouldValidate: true })}
              startIcon={<LanguageIcon />}
            >
              हिंदी
            </Button>
          </Stack>
        </Box>

        <Box sx={{ mb: 3 }}>
          <Typography variant="body2" color="text.secondary" gutterBottom>
            Progress: {answeredCount} / {totalQuestions} questions ({progress}%)
          </Typography>
          <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
            {[0, 25, 50, 75, 100].map((p) => (
              <Box
                key={p}
                sx={{
                  flex: 1,
                  height: 6,
                  borderRadius: 3,
                  bgcolor: progress >= p ? "primary.main" : "grey.300",
                  transition: "all 0.3s ease",
                }}
              />
            ))}
          </Stack>
        </Box>

        <Divider sx={{ mb: 3 }} />
        <form onSubmit={onSubmitForm}>
          <Stack spacing={1}>
            <Controller
              name="respondentName"
              control={control}
              rules={{ required: true, maxLength: 150 }}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Your Name *"
                  placeholder="Enter your full name"
                  fullWidth
                  size="small"
                  error={!!errors.respondentName}
                  helperText={errors.respondentName?.message}
                  inputProps={{ autoComplete: "name" }}
                />
              )}
            />
            <Controller
              name="mobileNumber"
              control={control}
              rules={{ required: true, maxLength: 20 }}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Mobile Number *"
                  placeholder="Enter 10-digit mobile number"
                  fullWidth
                  size="small"
                  error={!!errors.mobileNumber}
                  helperText={errors.mobileNumber?.message}
                  inputProps={{ autoComplete: "tel", maxLength: 10 }}
                />
              )}
            />
            <Controller
              name="email"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Email (optional)"
                  placeholder="Enter your email"
                  type="email"
                  fullWidth
                  size="small"
                  error={!!errors.email}
                  helperText={errors.email?.message}
                  inputProps={{ autoComplete: "email" }}
                />
              )}
            />
          </Stack>

          <Divider sx={{ my: 3 }} />
          {visibleQuestions.length === 0 ? (
            <Typography variant="body1" color="text.secondary" align="center" sx={{ py: 4 }}>
              No questions available in this questionnaire.
            </Typography>
          ) : (
            <Stack spacing={3}>
              {visibleQuestions.map((q) => renderQuestion(q))}
            </Stack>
          )}
          <Divider sx={{ my: 3 }} />
          <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 2, mt: 2 }}>
            <Button
              variant="contained"
              size="large"
              type="submit"
              startIcon={submitting ? <CircularProgress size={20} color="inherit" /> : <SendIcon />}
              disabled={submitting}
              sx={{ minWidth: 200 }}
            >
              {submitting ? "Submitting..." : "Submit Feedback"}
            </Button>
          </Box>
        </form>
      </Paper>
    </Box>
  );
}