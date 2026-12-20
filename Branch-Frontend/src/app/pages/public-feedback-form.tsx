import { useEffect, useMemo, useState } from "react";
import {
  Box, Button, Typography, TextField, RadioGroup, Radio, FormControlLabel, Checkbox, Stack, Divider,
  Alert, AlertTitle, Avatar, CircularProgress, FormHelperText, Paper
} from "@mui/material";
import { Language as LanguageIcon, CheckCircle as CheckCircleIcon, Send as SendIcon } from "@mui/icons-material";
import { useForm, Controller, useWatch } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { getQuestionnaireByQrCode, submitResponse, getErrorMessage } from "../branchApi";
import type { BaseQuestionSnapshotFields, FeedbackQuestionnaireSnapshotDto } from "../../types/BranchSchema";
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

interface SnapshotQuestion extends BaseQuestionSnapshotFields {
  subQuestions?: SnapshotQuestion[];
  subSubQuestions?: SnapshotQuestion[];
}

interface VisibleQuestion {
  key: string;
  question: SnapshotQuestion;
  children: VisibleQuestion[];
}

// Ids can repeat between the three levels, so each level has its own answer key
const KEY_PREFIXES = ["q_", "sq_", "ssq_"];

function parseCondition(condition: string | null): VisibilityCondition | null {
  if (!condition) return null;
  try {
    return JSON.parse(condition) as VisibilityCondition;
  } catch {
    return null;
  }
}

// A child question checks its parent's answer
function isVisible(question: SnapshotQuestion, parentKey: string | null, answers: Record<string, unknown>): boolean {
  const condition = parseCondition(question.visibilityCondition);
  if (!condition) return true;

  const answer = answers[parentKey ?? `q_${condition.questionId}`];
  if (!isAnswered(answer)) return false;

  const values = Array.isArray(answer) ? answer.map(String) : [String(answer)];
  const isSame = values.length === 1 && values[0] === condition.value;
  const isFound = Array.isArray(answer) ? values.includes(condition.value) : values[0].includes(condition.value);

  switch (condition.operator) {
    case "equals": return isSame;
    case "notEquals": return !isSame;
    case "contains": return isFound;
    case "notContains": return !isFound;
    default: return true;
  }
}

// Hidden questions are left out together with everything under them
function getVisibleQuestions(
  questions: SnapshotQuestion[], answers: Record<string, unknown>, level = 0, parentKey: string | null = null
): VisibleQuestion[] {
  return questions
    .filter((question) => isVisible(question, parentKey, answers))
    .map((question) => {
      const key = KEY_PREFIXES[level] + question.id;
      const children = question.subQuestions ?? question.subSubQuestions ?? [];
      return { key, question, children: getVisibleQuestions(children, answers, level + 1, key) };
    });
}

// One simple list of parents and children, used for progress, checking and submit
function toList(questions: VisibleQuestion[]): VisibleQuestion[] {
  return questions.flatMap((q) => [q, ...toList(q.children)]);
}

function isAnswered(value: unknown): boolean {
  if (value === undefined || value === null) return false;
  if (Array.isArray(value)) return value.length > 0;
  return String(value).trim() !== "";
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
          setErrorMessage(getErrorMessage(err, "Failed to load questionnaire. The QR code may be invalid or expired."));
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

  const questionList = useMemo(() => toList(visibleQuestions), [visibleQuestions]);
  const totalQuestions = questionList.length;
  const answeredCount = questionList.filter((q) => isAnswered(answers[q.key])).length;

  // Returns true when every required question on the screen is answered
  const checkRequiredQuestions = () => {
    const missing = questionList.filter((q) => q.question.isRequired && !isAnswered(answers[q.key]));
    missing.forEach((q) => setError(q.key, { type: "required", message: "This field is required" }));
    return missing.length === 0;
  };

  const onSubmitForm = handleSubmit(async (values) => {
    if (!snapshot) return;

    if (!checkRequiredQuestions()) {
      await showError("Validation Error", "Please answer all required questions");
      return;
    }

    setSubmitting(true);
    try {
      // Only answers of questions on the screen are sent
      const responseMap: Record<string, unknown> = {};
      questionList.forEach((q) => {
        if (isAnswered(answers[q.key])) responseMap[q.key] = answers[q.key];
      });

      await submitResponse({
        questionnaireId: snapshot.id,
        qrCodeId: snapshot.qrCode?.id ?? 0,
        respondentName: values.respondentName,
        mobileNumber: values.mobileNumber,
        email: values.email || null,
        language: values.language,
        responses: responseMap,
      });

      setSubmitted(true);
      if (onSubmit) onSubmit();
      await showSuccess("Thank You!", "Your feedback has been submitted successfully.");
    } catch (err: unknown) {
      await showError("Error!", getErrorMessage(err, "Failed to submit feedback. Please try again."));
    } finally {
      setSubmitting(false);
    }
  }, () => { checkRequiredQuestions(); });

  const setAnswer = (key: string, value: unknown) => {
    setValue(key, value, { shouldDirty: true });
    clearErrors(key);
  };

  const renderQuestion = ({ key, question: q, children }: VisibleQuestion, level = 0) => {
    const value = answers[key];
    const errorMessage = errors[key]?.message;
    const description = q.description?.[selectedLanguage] || q.description?.en;
    const placeholder = q.placeholder?.[selectedLanguage] || q.placeholder?.en;
    const isText = q.questionType === "TEXT_FIELD" || q.questionType === "TEXT_AREA";

    // The English option is saved as the answer, so conditions work in both languages
    const options = (q.options?.en ?? (q.questionType === "YES_NO" ? ["Yes", "No"] : [])).map((option, i) => ({
      value: option,
      label: q.options?.[selectedLanguage]?.[i] || option,
    }));

    const handleChange = (val: unknown) => setAnswer(key, val);

    return (
      <Box key={key} sx={{ ml: level * 2, borderLeft: level > 0 ? "2px solid" : "none", borderColor: "divider", pl: 2, mt: 1 }}>
        <Stack direction="column" spacing={1} sx={{ width: "100%" }}>
          <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, flex: 1 }}>
              {q.questionText[selectedLanguage] || q.questionText.en || `Question ${q.id}`}
              {q.isRequired && <span style={{ color: "red", marginLeft: 4 }}> *</span>}
            </Typography>
          </Box>
          {description && <Typography variant="body2" color="text.secondary">{description}</Typography>}

          {isText && (
            <TextField
              fullWidth
              size="small"
              multiline={q.questionType === "TEXT_AREA"}
              rows={q.questionType === "TEXT_AREA" ? 4 : undefined}
              placeholder={placeholder}
              value={(value as string) ?? ""}
              onChange={(e) => handleChange(e.target.value)}
              error={!!errorMessage}
              inputProps={{ "aria-required": q.isRequired }}
            />
          )}

          {(q.questionType === "SINGLE_SELECT" || q.questionType === "YES_NO") && (
            <RadioGroup value={(value as string) ?? ""} onChange={(e) => handleChange(e.target.value)} row sx={{ mt: 1 }}>
              {options.map((opt) => (
                <FormControlLabel key={opt.value} value={opt.value} control={<Radio />} label={opt.label} />
              ))}
            </RadioGroup>
          )}

          {q.questionType === "MULTI_SELECT" && (
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1, mt: 1 }}>
              {options.map((opt) => (
                <FormControlLabel
                  key={opt.value}
                  control={
                    <Checkbox
                      checked={(value as string[])?.includes(opt.value) ?? false}
                      onChange={(e) => {
                        const current = (value as string[]) ?? [];
                        handleChange(e.target.checked ? [...current, opt.value] : current.filter((v) => v !== opt.value));
                      }}
                    />
                  }
                  label={opt.label}
                />
              ))}
            </Box>
          )}

          {q.questionType === "STAR_RATING" && (
            <Box sx={{ display: "flex", gap: 1, mt: 1 }}>
              {[1, 2, 3, 4, 5].map((star) => (
                <Button
                  key={star}
                  aria-label={`${star} star`}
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

          {q.questionType === "EMOJI_RATING" && (
            <Box sx={{ display: "flex", gap: 1, mt: 1 }}>
              {options.map((opt) => (
                <Button
                  key={opt.value}
                  variant={value === opt.value ? "contained" : "outlined"}
                  onClick={() => handleChange(opt.value)}
                  sx={{ fontSize: 24, minWidth: 56 }}
                >
                  {opt.label}
                </Button>
              ))}
            </Box>
          )}

          {errorMessage && <FormHelperText error>{errorMessage}</FormHelperText>}

          {children.length > 0 && (
            <Box sx={{ mt: 2 }}>
              <Divider sx={{ mb: 2 }} />
              {children.map((child) => renderQuestion(child, level + 1))}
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
    <Box sx={{ width: "100%", maxWidth: 700, mx: "auto", px: 2, py: 4 }}>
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
            {[20, 40, 60, 80, 100].map((p) => (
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
