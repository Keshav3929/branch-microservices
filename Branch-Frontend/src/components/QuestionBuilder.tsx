import { useEffect, useState } from "react";
import {
  Alert, Box, Button, Typography, IconButton, Tooltip, Chip, Stack, Accordion, AccordionSummary, AccordionDetails,
  Checkbox, CircularProgress, FormControlLabel, MenuItem, TextField
} from "@mui/material";
import {
  Add as AddIcon, Delete as DeleteIcon, ExpandMore as ExpandMoreIcon, Save as SaveIcon, Extension as ExtensionIcon,
  ArrowUpward as UpIcon, ArrowDownward as DownIcon
} from "@mui/icons-material";
import Drawer from "./Drawer";
import { showSuccess, showError, showConfirm } from "./SweetAlert";
import {
  getQuestionRules, saveQuestion, saveSubQuestion, saveSubSubQuestion,
  deleteQuestion, deleteSubQuestion, deleteSubSubQuestion, parseApiError, getErrorMessage
} from "../app/branchApi";
import type { QuestionLevelRule, QuestionRules } from "../app/branchApi";
import { useAppDispatch } from "../redux/store";
import { fetchQuestionnaires } from "../redux/feedbackSlice";
import type { BaseQuestionFields, FeedbackQuestionnaire } from "../types/BranchSchema";

interface QuestionBuilderProps {
  open: boolean;
  onClose: () => void;
  questionnaire: FeedbackQuestionnaire | null;
}

type LanguageText = { en: string; hi: string };
type LanguageOptions = { en: string[]; hi: string[] };
interface Condition { operator: string; value: string }

// The same shape is used for questions, sub-questions and sub-sub-questions
interface QuestionItem {
  key: string;
  id?: number;
  questionText: LanguageText;
  description: LanguageText;
  questionType: string;
  options: LanguageOptions;
  placeholder: LanguageText;
  defaultValue: LanguageText;
  validationConfig: string | null;
  visibilityCondition: string | null;
  condition: Condition | null;
  isRequired: boolean;
  isActive: boolean;
  sectionName: string;
  sectionOrder: number;
  children: QuestionItem[];
}

type SavedQuestion = BaseQuestionFields & { isActive?: boolean; sectionName?: string | null; sectionOrder?: number };

interface SaveError { key: string; fields: Record<string, string> }

// A new question has no id yet, so React needs a separate key
let nextKey = 1;
const createKey = () => `question-${nextKey++}`;

const toText = (text?: Record<string, string> | null): LanguageText => ({ en: text?.en ?? "", hi: text?.hi ?? "" });

// English and Hindi options must always have the same number of rows
function toOptions(options?: Record<string, string[]> | null): LanguageOptions {
  const en = options?.en ?? [];
  const hi = options?.hi ?? [];
  const rows = en.length >= hi.length ? en : hi;
  return { en: rows.map((_, i) => en[i] ?? ""), hi: rows.map((_, i) => hi[i] ?? "") };
}

function toCondition(visibilityCondition: string | null): Condition | null {
  if (!visibilityCondition) return null;
  try {
    const saved = JSON.parse(visibilityCondition);
    return { operator: saved.operator ?? "", value: String(saved.value ?? "") };
  } catch {
    return null;
  }
}

function createQuestion(questionType: string): QuestionItem {
  return {
    key: createKey(),
    questionText: toText(),
    description: toText(),
    questionType,
    options: toOptions(),
    placeholder: toText(),
    defaultValue: toText(),
    validationConfig: null,
    visibilityCondition: null,
    condition: null,
    isRequired: false,
    isActive: true,
    sectionName: "",
    sectionOrder: 0,
    children: [],
  };
}

function toItem(q: SavedQuestion, children: QuestionItem[]): QuestionItem {
  return {
    key: createKey(),
    id: q.id,
    questionText: toText(q.questionText),
    description: toText(q.description),
    questionType: q.questionType,
    options: toOptions(q.options),
    placeholder: toText(q.placeholder),
    defaultValue: toText(q.defaultValue),
    validationConfig: q.validationConfig,
    visibilityCondition: q.visibilityCondition,
    condition: toCondition(q.visibilityCondition),
    isRequired: q.isRequired,
    isActive: q.isActive ?? true,
    sectionName: q.sectionName ?? "",
    sectionOrder: q.sectionOrder ?? 0,
    children,
  };
}

function loadQuestions(questionnaire: FeedbackQuestionnaire | null): QuestionItem[] {
  const questions = questionnaire?.questions ?? [];
  return questions.map((q) =>
    toItem(q, (q.subQuestions ?? []).map((sq) =>
      toItem(sq, (sq.subSubQuestions ?? []).map((ssq) => toItem(ssq, []))))));
}

// Rows left empty in both languages are not saved
function removeEmptyOptions(options: LanguageOptions): LanguageOptions {
  const filled = options.en.map((_, i) => i).filter((i) => options.en[i].trim() || options.hi[i].trim());
  return { en: filled.map((i) => options.en[i].trim()), hi: filled.map((i) => options.hi[i].trim()) };
}

// Fields that are common for all three levels
function toPayload(item: QuestionItem, displayOrder: number) {
  return {
    id: item.id,
    questionText: item.questionText,
    description: item.description,
    questionType: item.questionType,
    options: removeEmptyOptions(item.options),
    placeholder: item.placeholder,
    defaultValue: item.defaultValue,
    validationConfig: item.validationConfig,
    isRequired: item.isRequired,
    displayOrder,
    isActive: item.isActive,
  };
}

// A child question depends on the answer of its own parent
function toVisibilityCondition(item: QuestionItem, parent: QuestionItem) {
  if (!item.condition) return null;
  const parentOptions = removeEmptyOptions(parent.options).en;
  const optionRemoved = parentOptions.length > 0 && !parentOptions.includes(item.condition.value);
  return JSON.stringify({
    questionId: parent.id,
    operator: item.condition.operator,
    value: optionRemoved ? "" : item.condition.value.trim(),
  });
}

function moveItem(items: QuestionItem[], index: number, step: number) {
  const next = [...items];
  [next[index], next[index + step]] = [next[index + step], next[index]];
  return next;
}

// These two look for the question at every level
function markInactive(items: QuestionItem[], key: string): QuestionItem[] {
  return items.map((q) => ({
    ...q,
    isActive: q.key === key ? false : q.isActive,
    children: markInactive(q.children, key),
  }));
}

function removeItem(items: QuestionItem[], key: string): QuestionItem[] {
  return items.filter((q) => q.key !== key).map((q) => ({ ...q, children: removeItem(q.children, key) }));
}

interface LanguageFieldsProps {
  label: string;
  value: LanguageText;
  onChange: (value: LanguageText) => void;
  error?: string;
}

function LanguageFields({ label, value, onChange, error }: LanguageFieldsProps) {
  return (
    <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
      <TextField label={`${label} (English)`} value={value.en} fullWidth size="small" error={!!error} helperText={error}
        onChange={(e) => onChange({ ...value, en: e.target.value })} />
      <TextField label={`${label} (Hindi)`} value={value.hi} fullWidth size="small"
        onChange={(e) => onChange({ ...value, hi: e.target.value })} />
    </Stack>
  );
}

interface OptionFieldsProps {
  options: LanguageOptions;
  onChange: (options: LanguageOptions) => void;
  error?: string;
}

function OptionFields({ options, onChange, error }: OptionFieldsProps) {
  const changeOption = (lang: "en" | "hi", index: number, text: string) =>
    onChange({ ...options, [lang]: options[lang].map((option, i) => (i === index ? text : option)) });

  const addOption = () => onChange({ en: [...options.en, ""], hi: [...options.hi, ""] });

  const removeOption = (index: number) =>
    onChange({ en: options.en.filter((_, i) => i !== index), hi: options.hi.filter((_, i) => i !== index) });

  return (
    <Box>
      <Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>Options</Typography>
      <Stack spacing={1}>
        {options.en.map((_, index) => (
          <Stack key={index} direction="row" spacing={1} alignItems="center">
            <TextField label={`Option ${index + 1} (English)`} value={options.en[index]} fullWidth size="small"
              onChange={(e) => changeOption("en", index, e.target.value)} />
            <TextField label={`Option ${index + 1} (Hindi)`} value={options.hi[index]} fullWidth size="small"
              onChange={(e) => changeOption("hi", index, e.target.value)} />
            <IconButton size="small" aria-label={`Remove option ${index + 1}`} onClick={() => removeOption(index)}>
              <DeleteIcon fontSize="small" />
            </IconButton>
          </Stack>
        ))}
      </Stack>
      {error && <Typography variant="caption" color="error" display="block">{error}</Typography>}
      <Button size="small" startIcon={<AddIcon />} onClick={addOption}>Add Option</Button>
    </Box>
  );
}

interface ConditionFieldsProps {
  condition: Condition | null;
  parent: QuestionItem;
  rules: QuestionRules;
  onChange: (condition: Condition | null) => void;
  error?: string;
}

function ConditionFields({ condition, parent, rules, onChange, error }: ConditionFieldsProps) {
  const parentOptions = removeEmptyOptions(parent.options).en;

  const changeVisibility = (value: string) =>
    onChange(value === "always" ? null : { operator: rules.operators[0].value, value: "" });

  return (
    <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
      <TextField select label="Show this question" value={condition ? "condition" : "always"} fullWidth size="small"
        onChange={(e) => changeVisibility(e.target.value)}>
        <MenuItem value="always">Always</MenuItem>
        <MenuItem value="condition">Only when the parent's answer...</MenuItem>
      </TextField>

      {condition && (
        <TextField select label="Condition" value={condition.operator} fullWidth size="small"
          onChange={(e) => onChange({ ...condition, operator: e.target.value })}>
          {rules.operators.map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
        </TextField>
      )}

      {condition && parentOptions.length > 0 && (
        <TextField select label="Parent's answer" fullWidth size="small" error={!!error} helperText={error}
          value={parentOptions.includes(condition.value) ? condition.value : ""}
          onChange={(e) => onChange({ ...condition, value: e.target.value })}>
          {parentOptions.map((option, i) => <MenuItem key={i} value={option}>{option}</MenuItem>)}
        </TextField>
      )}

      {condition && parentOptions.length === 0 && (
        <TextField label="Parent's answer" value={condition.value} fullWidth size="small" error={!!error} helperText={error}
          onChange={(e) => onChange({ ...condition, value: e.target.value })} />
      )}
    </Stack>
  );
}

interface QuestionFieldsProps {
  item: QuestionItem;
  parent: QuestionItem | null;
  level: QuestionLevelRule;
  rules: QuestionRules;
  showSection: boolean;
  saveError: SaveError | null;
  onChange: (item: QuestionItem) => void;
  onDelete: (item: QuestionItem, level: QuestionLevelRule) => Promise<void>;
}

// Used for every level. It shows its own children with the same component.
function QuestionFields({ item, parent, level, rules, showSection, saveError, onChange, onDelete }: QuestionFieldsProps) {
  const typeRule = rules.questionTypes.find((t) => t.value === item.questionType);
  const childLevel = rules.levels.find((l) => l.value === level.childLevel);
  const errors = saveError?.key === item.key ? saveError.fields : {};

  const changeType = (questionType: string) => {
    const newRule = rules.questionTypes.find((t) => t.value === questionType);
    const defaults = toOptions(newRule?.defaultOptions);
    const hasDefaults = defaults.en.length > 0;
    const keepOptions = !!newRule?.optionsEditable && !hasDefaults && !!typeRule?.optionsEditable;

    let options = defaults;
    if (keepOptions) options = item.options;
    else if (newRule?.optionsEditable && !hasDefaults) options = { en: ["", ""], hi: ["", ""] };

    onChange({ ...item, questionType, options });
  };

  const changeChildren = (children: QuestionItem[]) => onChange({ ...item, children });

  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={2} alignItems="center" useFlexGap flexWrap="wrap">
        <TextField select label="Question Type" value={item.questionType} size="small" sx={{ minWidth: 200 }}
          error={!!errors.questionType} helperText={errors.questionType}
          onChange={(e) => changeType(e.target.value)}>
          {rules.questionTypes.map((t) => <MenuItem key={t.value} value={t.value}>{t.label}</MenuItem>)}
        </TextField>
        <FormControlLabel label="Required" control={
          <Checkbox checked={item.isRequired} onChange={(e) => onChange({ ...item, isRequired: e.target.checked })} />} />
        <FormControlLabel label="Active" control={
          <Checkbox checked={item.isActive} onChange={(e) => onChange({ ...item, isActive: e.target.checked })} />} />
      </Stack>

      <LanguageFields label="Question" value={item.questionText} error={errors.questionText}
        onChange={(questionText) => onChange({ ...item, questionText })} />
      <LanguageFields label="Description - optional" value={item.description}
        onChange={(description) => onChange({ ...item, description })} />

      {typeRule?.hasPlaceholder && (
        <LanguageFields label="Placeholder - optional" value={item.placeholder}
          onChange={(placeholder) => onChange({ ...item, placeholder })} />
      )}

      {typeRule?.optionsEditable && (
        <OptionFields options={item.options} error={errors.options}
          onChange={(options) => onChange({ ...item, options })} />
      )}

      {showSection && !parent && (
        <Stack direction="row" spacing={2}>
          <TextField label="Section Name" value={item.sectionName} fullWidth size="small"
            onChange={(e) => onChange({ ...item, sectionName: e.target.value })} />
          <TextField type="number" label="Section Order" value={item.sectionOrder} size="small" sx={{ width: 140 }}
            onChange={(e) => onChange({ ...item, sectionOrder: Number(e.target.value) })} />
        </Stack>
      )}

      {parent && (
        <ConditionFields condition={item.condition} parent={parent} rules={rules} error={errors.visibilityCondition}
          onChange={(condition) => onChange({ ...item, condition })} />
      )}

      {childLevel && item.children.map((child, index) => (
        <Box key={child.key} sx={{
          border: "1px solid", borderColor: "divider", borderRadius: 1, p: 2, ml: { xs: 0, sm: 2 },
          bgcolor: "background.default", opacity: child.isActive ? 1 : 0.6
        }}>
          <Stack direction="row" alignItems="center" sx={{ mb: 2 }}>
            <Typography variant="subtitle2" sx={{ flex: 1 }}>
              {childLevel.label} {index + 1}{child.isActive ? "" : " (Inactive)"}
            </Typography>
            <QuestionActions index={index} total={item.children.length} label={childLevel.label} isActive={child.isActive}
              onMove={(step) => changeChildren(moveItem(item.children, index, step))}
              onDelete={() => void onDelete(child, childLevel)} />
          </Stack>
          <QuestionFields item={child} parent={item} level={childLevel} rules={rules} showSection={showSection}
            saveError={saveError} onDelete={onDelete}
            onChange={(changed) => changeChildren(item.children.map((c) => (c.key === changed.key ? changed : c)))} />
        </Box>
      ))}

      {childLevel && (
        <Box>
          <Button size="small" startIcon={<AddIcon />}
            onClick={() => changeChildren([...item.children, createQuestion(rules.questionTypes[0].value)])}>
            Add {childLevel.label}
          </Button>
        </Box>
      )}
    </Stack>
  );
}

interface QuestionActionsProps {
  index: number;
  total: number;
  label: string;
  isActive: boolean;
  onMove: (step: number) => void;
  onDelete: () => void;
}

function QuestionActions({ index, total, label, isActive, onMove, onDelete }: QuestionActionsProps) {
  return (
    <Stack direction="row">
      <Tooltip title="Move up">
        <span>
          <IconButton size="small" aria-label={`Move ${label} up`} disabled={index === 0} onClick={() => onMove(-1)}>
            <UpIcon fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>
      <Tooltip title="Move down">
        <span>
          <IconButton size="small" aria-label={`Move ${label} down`} disabled={index === total - 1} onClick={() => onMove(1)}>
            <DownIcon fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>
      {isActive && (
        <Tooltip title={`Delete ${label}`}>
          <IconButton size="small" color="error" aria-label={`Delete ${label}`} onClick={onDelete}>
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      )}
    </Stack>
  );
}

export default function QuestionBuilder({ open, onClose, questionnaire }: QuestionBuilderProps) {
  const dispatch = useAppDispatch();
  const [rules, setRules] = useState<QuestionRules | null>(null);
  const [rulesError, setRulesError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [questions, setQuestions] = useState<QuestionItem[]>(() => loadQuestions(questionnaire));
  const [savedQuestions, setSavedQuestions] = useState(questions);
  const [expandedKey, setExpandedKey] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<SaveError | null>(null);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    getQuestionRules(controller.signal)
      .then((data) => { setRules(data); setRulesError(""); })
      .catch((err) => {
        if (!controller.signal.aborted) setRulesError(getErrorMessage(err, "Failed to load question settings."));
      });
    return () => controller.abort();
  }, [open, retryCount]);

  const addQuestion = () => {
    const question = createQuestion(rules!.questionTypes[0].value);
    setQuestions([...questions, question]);
    setExpandedKey(question.key);
  };

  // A new question is only removed from the screen. A saved one becomes inactive in the database.
  const handleDelete = async (item: QuestionItem, level: QuestionLevelRule) => {
    const label = level.label.toLowerCase();
    const confirmed = await showConfirm(`Delete ${label}?`, item.id
      ? "It will become inactive and will not be shown in the feedback form."
      : "It is not saved yet and will be removed.");
    if (!confirmed) return;
    if (!item.id) {
      setQuestions((prev) => removeItem(prev, item.key));
      return;
    }

    setSaving(true);
    try {
      if (level.value === "QUESTION") await deleteQuestion(item.id);
      else if (level.value === "SUB_QUESTION") await deleteSubQuestion(item.id);
      else await deleteSubSubQuestion(item.id);
      setQuestions((prev) => markInactive(prev, item.key));
      setSavedQuestions((prev) => markInactive(prev, item.key));
      dispatch(fetchQuestionnaires({}));
    } catch (err) {
      await showError("Error!", getErrorMessage(err, `Failed to delete ${label}.`));
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    if (!questionnaire) return;
    setSaving(true);
    setSaveError(null);

    // New ids are kept in this copy, so saving again after an error does not create duplicates
    const copy = structuredClone(questions);
    let current = copy[0];
    let currentMain = copy[0];
    let currentLabel = "";

    try {
      for (const [i, q] of copy.entries()) {
        current = currentMain = q;
        currentLabel = `Question ${i + 1}`;
        const savedQ = await saveQuestion({
          ...toPayload(q, i),
          questionnaireId: questionnaire.id,
          visibilityCondition: q.visibilityCondition,
          sectionName: q.sectionName,
          sectionOrder: q.sectionOrder
        });
        q.id = savedQ.data.id;

        for (const [j, sq] of q.children.entries()) {
          current = sq;
          currentLabel = `Question ${i + 1}, sub-question ${j + 1}`;
          const savedSq = await saveSubQuestion({
            ...toPayload(sq, j),
            questionId: q.id,
            visibilityCondition: toVisibilityCondition(sq, q)
          });
          sq.id = savedSq.data.id;

          for (const [k, ssq] of sq.children.entries()) {
            current = ssq;
            currentLabel = `Question ${i + 1}, sub-question ${j + 1}, sub-sub-question ${k + 1}`;
            const savedSsq = await saveSubSubQuestion({
              ...toPayload(ssq, k),
              subQuestionId: sq.id,
              visibilityCondition: toVisibilityCondition(ssq, sq)
            });
            ssq.id = savedSsq.data.id;
          }
        }
      }
      dispatch(fetchQuestionnaires({}));
      onClose();
      await showSuccess("Success!", "Questions saved successfully.");
    } catch (err) {
      const { message, fields } = parseApiError(err);
      setQuestions(copy);
      setSaveError({ key: current.key, fields });
      setExpandedKey(currentMain.key);
      dispatch(fetchQuestionnaires({}));
      await showError("Error!", `${currentLabel}: ${message ?? "Failed to save."}`);
    } finally {
      setSaving(false);
    }
  };

  const handleClose = async () => {
    if (saving) return;
    const hasChanges = JSON.stringify(questions) !== JSON.stringify(savedQuestions);
    if (hasChanges && !(await showConfirm("Discard changes?", "You have unsaved changes. Are you sure you want to close?"))) return;
    onClose();
  };

  if (!questionnaire) return null;

  return (
    <Drawer
      open={open}
      onClose={handleClose}
      title={
        <Box sx={{ bgcolor: "#0f172a", color: "#fff", width: "100%", p: 2, borderRadius: 2 }}>
          <Stack direction="row" alignItems="center" spacing={1.5}>
            <ExtensionIcon sx={{ fontSize: 30 }} />
            <Box>
              <Typography variant="h6" fontWeight={700}>
                Questions: {questionnaire.questionnaireName}
              </Typography>
              <Typography variant="body2" sx={{ opacity: 0.85 }}>
                Add questions, then add sub-questions under them if needed.
              </Typography>
            </Box>
          </Stack>
        </Box>
      }
      footer={
        <Stack direction="row" spacing={1} justifyContent="center" sx={{ width: "100%", flexWrap: "wrap" }}>
          <Button variant="contained" color="success" startIcon={<SaveIcon />} onClick={handleSave}
            disabled={saving || !rules || questions.length === 0}>
            {saving ? "Saving..." : "Save All Questions"}
          </Button>
          <Button variant="contained" color="warning" onClick={handleClose} disabled={saving}>
            Cancel
          </Button>
        </Stack>
      }
      width={{ xs: "100%", md: "70%" }}
    >
      {rulesError && (
        <Alert severity="error" action={
          <Button color="inherit" size="small" onClick={() => setRetryCount(retryCount + 1)}>Retry</Button>}>
          {rulesError}
        </Alert>
      )}

      {!rules && !rulesError && <Box sx={{ textAlign: "center", py: 6 }}><CircularProgress /></Box>}

      {rules && (
        <Box sx={{ pb: 3, pointerEvents: saving ? "none" : "auto" }}>
          {questions.length === 0 && (
            <Typography color="text.secondary" align="center" sx={{ py: 4 }}>
              No questions yet. Click "Add Question" to start.
            </Typography>
          )}

          {questions.map((q, index) => (
            <Accordion key={q.key} expanded={expandedKey === q.key} sx={{ opacity: q.isActive ? 1 : 0.6 }}
              onChange={() => setExpandedKey(expandedKey === q.key ? "" : q.key)}
              slotProps={{ transition: { unmountOnExit: true } }}>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
                  <Typography variant="subtitle1">
                    {index + 1}. {q.questionText.en || "New question"}
                  </Typography>
                  <Chip size="small" variant="outlined"
                    label={rules.questionTypes.find((t) => t.value === q.questionType)?.label ?? q.questionType} />
                  {q.isRequired && <Chip size="small" variant="outlined" color="error" label="Required" />}
                  {!q.isActive && <Chip size="small" label="Inactive" />}
                  {q.children.length > 0 && <Chip size="small" label={`Sub-questions: ${q.children.length}`} />}
                </Stack>
              </AccordionSummary>
              <AccordionDetails>
                <Stack direction="row" justifyContent="flex-end">
                  <QuestionActions index={index} total={questions.length} label={rules.levels[0].label} isActive={q.isActive}
                    onMove={(step) => setQuestions(moveItem(questions, index, step))}
                    onDelete={() => void handleDelete(q, rules.levels[0])} />
                </Stack>
                <QuestionFields item={q} parent={null} level={rules.levels[0]} rules={rules}
                  showSection={questionnaire.displayMode === "SECTION_WISE"} saveError={saveError} onDelete={handleDelete}
                  onChange={(changed) => setQuestions(questions.map((item) => (item.key === changed.key ? changed : item)))} />
              </AccordionDetails>
            </Accordion>
          ))}

          <Button variant="outlined" startIcon={<AddIcon />} onClick={addQuestion} sx={{ mt: 2 }}>
            Add Question
          </Button>
        </Box>
      )}
    </Drawer>
  );
}