import { useState } from "react";
import {
  Box, Button, Typography, IconButton, Tooltip, Chip, Stack, Accordion, AccordionSummary, AccordionDetails,
  Divider, TextField, Select, MenuItem, FormControl, InputLabel
} from "@mui/material";
import {
  Add as AddIcon, Delete as DeleteIcon, ExpandMore as ExpandMoreIcon, DragIndicator as DragIcon,
  Save as SaveIcon, Extension as ExtensionIcon
} from "@mui/icons-material";
import Drawer from "./Drawer";
import { showSuccess, showError, showConfirm } from "./SweetAlert";
import {
  saveQuestion, saveSubQuestion, saveSubSubQuestion,
  deleteSubQuestion, deleteSubSubQuestion, deleteQuestion,
} from "../app/branchApi";
import { ALLOWED_QUESTION_TYPES, QUESTION_TYPE_LABELS } from "../app/branchUtils";
import { useAppDispatch } from "../redux/store";
import { fetchQuestionnaires } from "../redux/feedbackSlice";
import type { FeedbackQuestionnaire, FeedbackQuestion, FeedbackSubQuestion } from "../types/BranchSchema";

interface QuestionBuilderProps {
  open: boolean;
  onClose: () => void;
  questionnaire: FeedbackQuestionnaire | null;
}

const TYPE_OPTIONS = ALLOWED_QUESTION_TYPES.map(t => ({ value: t, label: QUESTION_TYPE_LABELS[t] }));
const HAS_OPTIONS_TYPES = ["SINGLE_SELECT", "MULTI_SELECT", "EMOJI_RATING", "STAR_RATING", "YES_NO"];

interface Question {
  id?: number;
  questionnaireId: number;
  questionText: { en: string; hi: string };
  description: { en: string; hi: string };
  questionType: string;
  options: { en: string[]; hi: string[] };
  placeholder: { en: string; hi: string };
  defaultValue: { en: string; hi: string };
  validationConfig: string;
  visibilityCondition: string;
  isRequired: boolean;
  displayOrder: number;
  sectionName: string;
  sectionOrder: number;
  isActive: boolean;
  subQuestions: SubQuestion[];
}

interface SubQuestion {
  id?: number;
  questionId: number;
  questionText: { en: string; hi: string };
  description: { en: string; hi: string };
  questionType: string;
  options: { en: string[]; hi: string[] };
  placeholder: { en: string; hi: string };
  defaultValue: { en: string; hi: string };
  validationConfig: string;
  visibilityCondition: string;
  isRequired: boolean;
  displayOrder: number;
  isActive: boolean;
  subSubQuestions: SubSubQuestion[];
}

interface SubSubQuestion {
  id?: number;
  subQuestionId: number;
  questionText: { en: string; hi: string };
  description: { en: string; hi: string };
  questionType: string;
  options: { en: string[]; hi: string[] };
  placeholder: { en: string; hi: string };
  defaultValue: { en: string; hi: string };
  validationConfig: string;
  visibilityCondition: string;
  isRequired: boolean;
  displayOrder: number;
  isActive: boolean;
}

function getDefaultOptions(type: string): { en: string[]; hi: string[] } {
  const base = { en: [], hi: [] };
  if (type === "YES_NO") return { en: ["Yes", "No"], hi: ["हाँ", "नहीं"] };
  if (type === "EMOJI_RATING") return { en: ["😞", "😐", "😊"], hi: ["😞", "😐", "😊"] };
  if (type === "STAR_RATING") return { en: ["1", "2", "3", "4", "5"], hi: ["1", "2", "3", "4", "5"] };
  return base;
}

function getInitialQuestion(questionnaireId: number, order: number): Question {
  return {
    id: undefined,
    questionnaireId,
    questionText: { en: "", hi: "" },
    description: { en: "", hi: "" },
    questionType: "TEXT_FIELD",
    options: getDefaultOptions("TEXT_FIELD"),
    placeholder: { en: "", hi: "" },
    defaultValue: { en: "", hi: "" },
    validationConfig: "",
    visibilityCondition: "",
    isRequired: false,
    displayOrder: order,
    sectionName: "",
    sectionOrder: 0,
    isActive: true,
    subQuestions: [],
  };
}

function getInitialSubQuestion(questionId: number, order: number): SubQuestion {
  return {
    id: undefined,
    questionId,
    questionText: { en: "", hi: "" },
    description: { en: "", hi: "" },
    questionType: "TEXT_FIELD",
    options: getDefaultOptions("TEXT_FIELD"),
    placeholder: { en: "", hi: "" },
    defaultValue: { en: "", hi: "" },
    validationConfig: "",
    visibilityCondition: "",
    isRequired: false,
    displayOrder: order,
    isActive: true,
    subSubQuestions: [],
  };
}

function getInitialSubSubQuestion(subQuestionId: number, order: number): SubSubQuestion {
  return {
    id: undefined,
    subQuestionId,
    questionText: { en: "", hi: "" },
    description: { en: "", hi: "" },
    questionType: "TEXT_FIELD",
    options: getDefaultOptions("TEXT_FIELD"),
    placeholder: { en: "", hi: "" },
    defaultValue: { en: "", hi: "" },
    validationConfig: "",
    visibilityCondition: "",
    isRequired: false,
    displayOrder: order,
    isActive: true,
  };
}

function mapQuestionnaireQuestions(questions: FeedbackQuestion[]): Question[] {
  return questions.map((q) => ({
    id: q.id,
    questionnaireId: q.questionnaireId,
    questionText: { en: q.questionText.en ?? "", hi: q.questionText.hi ?? "" },
    description: { en: q.description?.en ?? "", hi: q.description?.hi ?? "" },
    questionType: q.questionType,
    options: { en: q.options?.en ?? [], hi: q.options?.hi ?? [] },
    placeholder: { en: q.placeholder?.en ?? "", hi: q.placeholder?.hi ?? "" },
    defaultValue: { en: q.defaultValue?.en ?? "", hi: q.defaultValue?.hi ?? "" },
    validationConfig: q.validationConfig ?? "",
    visibilityCondition: q.visibilityCondition ?? "",
    isRequired: q.isRequired,
    displayOrder: q.displayOrder,
    sectionName: q.sectionName ?? "",
    sectionOrder: q.sectionOrder ?? 0,
    isActive: true,
    subQuestions: q.subQuestions?.map((sq) => ({
      id: sq.id,
      questionId: sq.questionId,
      questionText: { en: sq.questionText.en ?? "", hi: sq.questionText.hi ?? "" },
      description: { en: sq.description?.en ?? "", hi: sq.description?.hi ?? "" },
      questionType: sq.questionType,
      options: { en: sq.options?.en ?? [], hi: sq.options?.hi ?? [] },
      placeholder: { en: sq.placeholder?.en ?? "", hi: sq.placeholder?.hi ?? "" },
      defaultValue: { en: sq.defaultValue?.en ?? "", hi: sq.defaultValue?.hi ?? "" },
      validationConfig: sq.validationConfig ?? "",
      visibilityCondition: sq.visibilityCondition ?? "",
      isRequired: sq.isRequired,
      displayOrder: sq.displayOrder,
      isActive: true,
      subSubQuestions: sq.subSubQuestions?.map((ssq) => ({
        id: ssq.id,
        subQuestionId: ssq.subQuestionId,
        questionText: { en: ssq.questionText.en ?? "", hi: ssq.questionText.hi ?? "" },
        description: { en: ssq.description?.en ?? "", hi: ssq.description?.hi ?? "" },
        questionType: ssq.questionType,
        options: { en: ssq.options?.en ?? [], hi: ssq.options?.hi ?? [] },
        placeholder: { en: ssq.placeholder?.en ?? "", hi: ssq.placeholder?.hi ?? "" },
        defaultValue: { en: ssq.defaultValue?.en ?? "", hi: ssq.defaultValue?.hi ?? "" },
        validationConfig: ssq.validationConfig ?? "",
        visibilityCondition: ssq.visibilityCondition ?? "",
        isRequired: ssq.isRequired,
        displayOrder: ssq.displayOrder,
        isActive: true,
      })) ?? []
    })) ?? []
  }));
}

function toQuestionPayload(q: Question, questionnaireId: number) {
  return {
    id: q.id,
    questionnaireId,
    questionText: q.questionText,
    description: q.description,
    questionType: q.questionType,
    options: q.options,
    placeholder: q.placeholder,
    defaultValue: q.defaultValue,
    validationConfig: q.validationConfig,
    visibilityCondition: q.visibilityCondition,
    isRequired: q.isRequired,
    displayOrder: q.displayOrder,
    sectionName: q.sectionName,
    sectionOrder: q.sectionOrder,
    isActive: q.isActive,
  };
}

function toSubQuestionPayload(sq: SubQuestion, questionId: number) {
  return {
    id: sq.id,
    questionId,
    questionText: sq.questionText,
    description: sq.description,
    questionType: sq.questionType,
    options: sq.options,
    placeholder: sq.placeholder,
    defaultValue: sq.defaultValue,
    validationConfig: sq.validationConfig,
    visibilityCondition: sq.visibilityCondition,
    isRequired: sq.isRequired,
    displayOrder: sq.displayOrder,
    isActive: sq.isActive,
  };
}

function toSubSubQuestionPayload(ssq: SubSubQuestion, subQuestionId: number) {
  return {
    id: ssq.id,
    subQuestionId,
    questionText: ssq.questionText,
    description: ssq.description,
    questionType: ssq.questionType,
    options: ssq.options,
    placeholder: ssq.placeholder,
    defaultValue: ssq.defaultValue,
    validationConfig: ssq.validationConfig,
    visibilityCondition: ssq.visibilityCondition,
    isRequired: ssq.isRequired,
    displayOrder: ssq.displayOrder,
    isActive: ssq.isActive,
  };
}

export default function QuestionBuilder({ open, onClose, questionnaire }: QuestionBuilderProps) {
  const dispatch = useAppDispatch();
  const [activeLang, setActiveLang] = useState<"en" | "hi">("en");
  const [saving, setSaving] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Set<number>>(new Set());
  const [questions, setQuestions] = useState<Question[]>(() => {
    if (questionnaire?.questions) {
      return mapQuestionnaireQuestions(questionnaire.questions);
    }
    return [];
  });

  const handleQuestionChange = (index: number, data: Partial<Question>) => {
    setQuestions(prev => {
      const next = [...prev];
      next[index] = { ...next[index], ...data };
      return next;
    });
  };

  const handleSubQuestionChange = (qIndex: number, sqIndex: number, data: Partial<SubQuestion>) => {
    setQuestions(prev => {
      const next = [...prev];
      next[qIndex] = { ...next[qIndex], subQuestions: [...next[qIndex].subQuestions] };
      next[qIndex].subQuestions[sqIndex] = { ...next[qIndex].subQuestions[sqIndex], ...data };
      return next;
    });
  };

  const handleSubSubQuestionChange = (qIndex: number, sqIndex: number, sqqIndex: number, data: Partial<SubSubQuestion>) => {
    setQuestions(prev => {
      const next = [...prev];
      next[qIndex] = { ...next[qIndex], subQuestions: [...next[qIndex].subQuestions] };
      next[qIndex].subQuestions[sqIndex] = { ...next[qIndex].subQuestions[sqIndex], subSubQuestions: [...next[qIndex].subQuestions[sqIndex].subSubQuestions] };
      next[qIndex].subQuestions[sqIndex].subSubQuestions[sqqIndex] = { ...next[qIndex].subQuestions[sqIndex].subSubQuestions[sqqIndex], ...data };
      return next;
    });
  };

  const addQuestion = () => {
    const nextOrder = questions.length;
    setQuestions(prev => [...prev, getInitialQuestion(questionnaire!.id, nextOrder)]);
  };

  const addSubQuestion = (qIndex: number) => {
    const q = questions[qIndex];
    const parentId = q.id && typeof q.id === "number" ? q.id : 0;
    const nextOrder = q.subQuestions.length;
    setQuestions(prev => {
      const next = [...prev];
      next[qIndex] = { ...next[qIndex], subQuestions: [...next[qIndex].subQuestions, getInitialSubQuestion(parentId, nextOrder)] };
      return next;
    });
  };

  const addSubSubQuestion = (qIndex: number, sqIndex: number) => {
    const sq = questions[qIndex].subQuestions[sqIndex];
    const parentId = sq.id && typeof sq.id === "number" ? sq.id : 0;
    const nextOrder = sq.subSubQuestions.length;
    setQuestions(prev => {
      const next = [...prev];
      next[qIndex] = { ...next[qIndex], subQuestions: [...next[qIndex].subQuestions] };
      next[qIndex].subQuestions[sqIndex] = { ...next[qIndex].subQuestions[sqIndex], subSubQuestions: [...next[qIndex].subQuestions[sqIndex].subSubQuestions, getInitialSubSubQuestion(parentId, nextOrder)] };
      return next;
    });
  };

  const removeSubQuestion = async (qIndex: number, sqIndex: number) => {
    const sq = questions[qIndex].subQuestions[sqIndex];
    if (sq?.id && typeof sq.id === "number") {
      await deleteSubQuestion(sq.id);
    }
    setQuestions(prev => {
      const next = [...prev];
      next[qIndex] = { ...next[qIndex], subQuestions: next[qIndex].subQuestions.filter((_, i) => i !== sqIndex) };
      return next;
    });
  };

  const removeSubSubQuestion = async (qIndex: number, sqIndex: number, sqqIndex: number) => {
    const ssq = questions[qIndex].subQuestions[sqIndex].subSubQuestions[sqqIndex];
    if (ssq?.id && typeof ssq.id === "number") {
      await deleteSubSubQuestion(ssq.id);
    }
    setQuestions(prev => {
      const next = [...prev];
      next[qIndex] = { ...next[qIndex], subQuestions: [...next[qIndex].subQuestions] };
      next[qIndex].subQuestions[sqIndex] = { ...next[qIndex].subQuestions[sqIndex], subSubQuestions: next[qIndex].subQuestions[sqIndex].subSubQuestions.filter((_, i) => i !== sqqIndex) };
      return next;
    });
  };

  const removeQuestion = async (index: number) => {
    const q = questions[index];
    if (q.id && typeof q.id === "number") {
      await deleteQuestion(q.id);
    }
    setQuestions(prev => prev.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    if (!questionnaire) return;
    setSaving(true);
    try {
      for (const q of questions) {
        const qPayload = toQuestionPayload(q, questionnaire.id);
        let savedQ: FeedbackQuestion;
        if (q.id && typeof q.id === "number") {
          const res = await saveQuestion({ ...qPayload, id: q.id });
          savedQ = res.data;
        } else {
          const res = await saveQuestion(qPayload);
          savedQ = res.data;
        }

        for (const sq of q.subQuestions) {
          const sqPayload = toSubQuestionPayload(sq, savedQ.id);
          let savedSQ: FeedbackSubQuestion;
          if (sq.id && typeof sq.id === "number") {
            const res = await saveSubQuestion({ ...sqPayload, id: sq.id });
            savedSQ = res.data;
          } else {
            const res = await saveSubQuestion(sqPayload);
            savedSQ = res.data;
          }

          for (const ssq of sq.subSubQuestions) {
            const ssqPayload = toSubSubQuestionPayload(ssq, savedSQ.id);
            if (ssq.id && typeof ssq.id === "number") {
              await saveSubSubQuestion({ ...ssqPayload, id: ssq.id });
            } else {
              await saveSubSubQuestion(ssqPayload);
            }
          }
        }
      }

      await dispatch(fetchQuestionnaires({})).unwrap();
      await showSuccess("Success!", "Question hierarchy saved successfully.");
      onClose();
    } catch {
      await showError("Error!", "Failed to save question hierarchy.");
    } finally {
      setSaving(false);
    }
  };

  const handleDiscard = async () => {
    const confirmed = await showConfirm("Discard changes?", "You have unsaved changes. Are you sure you want to close?");
    if (!confirmed) return;
    onClose();
  };

  const toggleSection = (id: number) => {
    setExpandedSections(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const renderLanguageInputs = (
    value: { en: string; hi: string },
    onChange: (lang: "en" | "hi", val: string) => void,
    label: string,
    required = false
  ) => (
    <Box sx={{ mb: 1 }}>
      <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>
        {label}{required && <span style={{ color: "red" }}> *</span>}
      </Typography>
      <Stack direction="row" spacing={2}>
        <TextField
          label="English" value={value.en ?? ""}
          onChange={e => onChange("en", e.target.value)}
          fullWidth size="small"
          required={required && activeLang === "en"} />
        <TextField
          label="Hindi" value={value.hi ?? ""}
          onChange={e => onChange("hi", e.target.value)}
          fullWidth size="small" />
      </Stack>
    </Box>
  );

  const renderOptionsEditor = (
    options: { en: string[]; hi: string[] },
    onChange: (lang: "en" | "hi", val: string[]) => void
  ) => (
    <Box sx={{ mb: 1 }}>
      <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>Options (comma-separated)</Typography>
      <Stack direction="row" spacing={2}>
        <TextField
          label="English" value={options.en?.join(", ") ?? ""}
          onChange={e => onChange("en", e.target.value.split(",").map(s => s.trim()).filter(Boolean))}
          fullWidth size="small" placeholder="Option 1, Option 2, Option 3" />
        <TextField
          label="Hindi" value={options.hi?.join(", ") ?? ""}
          onChange={e => onChange("hi", e.target.value.split(",").map(s => s.trim()).filter(Boolean))}
          fullWidth size="small" placeholder="विकल्प 1, विकल्प 2, विकल्प 3" />
      </Stack>
    </Box>
  );

  const renderSubSubQuestion = (index: number, sqIndex: number, ssq: SubSubQuestion, qIndex: number) => {
    const type = ssq.questionType;
    const showOptions = HAS_OPTIONS_TYPES.includes(type);

    return (
      <Box key={ssq.id ?? index} sx={{ border: "1px dashed", borderColor: "divider", borderRadius: 1, p: 1.5, mb: 1, ml: 2, bgcolor: "action.hover" }}>
        <Stack direction="row" spacing={1} justifyContent="space-between" sx={{ mb: 1 }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            SSQ{index + 1}. {ssq.questionText[activeLang] || ssq.questionText.en || "Untitled"}
          </Typography>
          <IconButton size="small" onClick={() => removeSubSubQuestion(qIndex, sqIndex, index)}>
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Stack>

        <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", mb: 1 }}>
          <FormControl size="small" sx={{ minWidth: 200 }}>
            <InputLabel>Type</InputLabel>
            <Select value={ssq.questionType} label="Type" onChange={e => handleSubSubQuestionChange(qIndex, sqIndex, index, { questionType: e.target.value })}>
              {TYPE_OPTIONS.map(opt => <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>)}
            </Select>
          </FormControl>
          <TextField
            type="number" label="Order" value={ssq.displayOrder}
            onChange={e => handleSubSubQuestionChange(qIndex, sqIndex, index, { displayOrder: Number(e.target.value) })}
            size="small" InputProps={{ style: { width: 80 } }} />
        </Box>

        <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
          <FormControl size="small" component="fieldset">
            <Stack direction="row" spacing={2} alignItems="center">
              <Typography variant="body2">Required</Typography>
              <input type="checkbox" checked={ssq.isRequired} onChange={e => handleSubSubQuestionChange(qIndex, sqIndex, index, { isRequired: e.target.checked })} />
            </Stack>
          </FormControl>
          <FormControl size="small" component="fieldset">
            <Stack direction="row" spacing={2} alignItems="center">
              <Typography variant="body2">Active</Typography>
              <input type="checkbox" checked={ssq.isActive} onChange={e => handleSubSubQuestionChange(qIndex, sqIndex, index, { isActive: e.target.checked })} />
            </Stack>
          </FormControl>
        </Box>

        {renderLanguageInputs(
          ssq.questionText,
          (lang, val) => handleSubSubQuestionChange(qIndex, sqIndex, index, { questionText: { ...ssq.questionText, [lang]: val } }),
          "Question Text", true
        )}
        {renderLanguageInputs(
          ssq.description,
          (lang, val) => handleSubSubQuestionChange(qIndex, sqIndex, index, { description: { ...ssq.description, [lang]: val } }),
          "Description"
        )}

        {showOptions && renderOptionsEditor(
          ssq.options,
          (lang, val) => handleSubSubQuestionChange(qIndex, sqIndex, index, { options: { ...ssq.options, [lang]: val } })
        )}

        {renderLanguageInputs(
          ssq.placeholder,
          (lang, val) => handleSubSubQuestionChange(qIndex, sqIndex, index, { placeholder: { ...ssq.placeholder, [lang]: val } }),
          "Placeholder"
        )}

        {renderLanguageInputs(
          ssq.defaultValue,
          (lang, val) => handleSubSubQuestionChange(qIndex, sqIndex, index, { defaultValue: { ...ssq.defaultValue, [lang]: val } }),
          "Default Value"
        )}

        <TextField
          label="Visibility Condition" value={ssq.visibilityCondition}
          onChange={e => handleSubSubQuestionChange(qIndex, sqIndex, index, { visibilityCondition: e.target.value })}
          fullWidth size="small" multiline rows={2}
          placeholder="e.g., questionId:1,operator:equals,value:Yes" />
        <TextField
          label="Validation Config (JSON)" value={ssq.validationConfig}
          onChange={e => handleSubSubQuestionChange(qIndex, sqIndex, index, { validationConfig: e.target.value })}
          fullWidth size="small" multiline rows={2}
          placeholder='{"minLength": 5}' />
      </Box>
    );
  };

  const renderSubQuestion = (sqIndex: number, sq: SubQuestion, qIndex: number) => {
    const type = sq.questionType;
    const showOptions = HAS_OPTIONS_TYPES.includes(type);

    return (
      <Box key={sq.id ?? sqIndex} sx={{ border: "1px solid", borderColor: "divider", borderRadius: 1, p: 2, mb: 1, bgcolor: "background.default" }}>
        <Stack direction="row" spacing={1} justifyContent="space-between" sx={{ mb: 1 }}>
          <Typography variant="body1" sx={{ fontWeight: 600 }}>
            SQ{sqIndex + 1}. {sq.questionText[activeLang] || sq.questionText.en || "Untitled"}
          </Typography>
          <Stack direction="row" spacing={0.5}>
            <IconButton size="small" onClick={() => removeSubQuestion(qIndex, sqIndex)}>
              <DeleteIcon fontSize="small" />
            </IconButton>
          </Stack>
        </Stack>

        <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", mb: 1 }}>
          <FormControl size="small" sx={{ minWidth: 200 }}>
            <InputLabel>Type</InputLabel>
            <Select value={sq.questionType} label="Type" onChange={e => handleSubQuestionChange(qIndex, sqIndex, { questionType: e.target.value })}>
              {TYPE_OPTIONS.map(opt => <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>)}
            </Select>
          </FormControl>
          <TextField
            type="number" label="Order" value={sq.displayOrder}
            onChange={e => handleSubQuestionChange(qIndex, sqIndex, { displayOrder: Number(e.target.value) })}
            size="small" InputProps={{ style: { width: 80 } }} />
        </Box>

        <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
          <FormControl size="small" component="fieldset">
            <Stack direction="row" spacing={2} alignItems="center">
              <Typography variant="body2">Required</Typography>
              <input type="checkbox" checked={sq.isRequired} onChange={e => handleSubQuestionChange(qIndex, sqIndex, { isRequired: e.target.checked })} />
            </Stack>
          </FormControl>
          <FormControl size="small" component="fieldset">
            <Stack direction="row" spacing={2} alignItems="center">
              <Typography variant="body2">Active</Typography>
              <input type="checkbox" checked={sq.isActive} onChange={e => handleSubQuestionChange(qIndex, sqIndex, { isActive: e.target.checked })} />
            </Stack>
          </FormControl>
        </Box>

        {renderLanguageInputs(
          sq.questionText,
          (lang, val) => handleSubQuestionChange(qIndex, sqIndex, { questionText: { ...sq.questionText, [lang]: val } }),
          "Question Text", true
        )}
        {renderLanguageInputs(
          sq.description,
          (lang, val) => handleSubQuestionChange(qIndex, sqIndex, { description: { ...sq.description, [lang]: val } }),
          "Description"
        )}

        {showOptions && renderOptionsEditor(
          sq.options,
          (lang, val) => handleSubQuestionChange(qIndex, sqIndex, { options: { ...sq.options, [lang]: val } })
        )}

        {renderLanguageInputs(
          sq.placeholder,
          (lang, val) => handleSubQuestionChange(qIndex, sqIndex, { placeholder: { ...sq.placeholder, [lang]: val } }),
          "Placeholder"
        )}

        {renderLanguageInputs(
          sq.defaultValue,
          (lang, val) => handleSubQuestionChange(qIndex, sqIndex, { defaultValue: { ...sq.defaultValue, [lang]: val } }),
          "Default Value"
        )}

        <TextField
          label="Visibility Condition" value={sq.visibilityCondition}
          onChange={e => handleSubQuestionChange(qIndex, sqIndex, { visibilityCondition: e.target.value })}
          fullWidth size="small" multiline rows={2}
          placeholder="e.g., questionId:1,operator:equals,value:Yes" />
        <TextField
          label="Validation Config (JSON)" value={sq.validationConfig}
          onChange={e => handleSubQuestionChange(qIndex, sqIndex, { validationConfig: e.target.value })}
          fullWidth size="small" multiline rows={2}
          placeholder='{"minLength": 5}' />

        <Divider sx={{ my: 1 }} />

        <Stack direction="row" spacing={1} justifyContent="space-between">
          <Typography variant="subtitle2">Sub-sub-questions</Typography>
          <Button size="small" startIcon={<AddIcon />} onClick={() => addSubSubQuestion(qIndex, sqIndex)}>
            Add Sub-sub-question
          </Button>
        </Stack>

        {sq.subSubQuestions.map((ssq, ssqIdx) => renderSubSubQuestion(ssqIdx, sqIndex, ssq, qIndex))}

        <Button size="small" startIcon={<AddIcon />} onClick={() => addSubSubQuestion(qIndex, sqIndex)}>
          Add Sub-sub-question
        </Button>
      </Box>
    );
  };

  const renderQuestion = (index: number, q: Question) => {
    const type = q.questionType;
    const showOptions = HAS_OPTIONS_TYPES.includes(type);
    const expanded = expandedSections.has(q.id ?? index);

    return (
      <Accordion key={q.id ?? index} expanded={expanded} onChange={() => toggleSection(q.id ?? index)}>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ flex: 1 }}>
            <DragIcon sx={{ cursor: "grab", color: "text.secondary" }} />
            <Typography variant="subtitle1" sx={{ flex: 1 }}>
              Q{q.displayOrder + 1}. {q.questionText[activeLang] || q.questionText.en || "Untitled"}
            </Typography>
            <Chip label={type} size="small" variant="outlined" sx={{ maxWidth: 120 }} />
            <Chip label={q.isRequired ? "Required" : "Optional"} size="small" color={q.isRequired ? "error" : "default"} variant="outlined" />
            <Tooltip title={expanded ? "Collapse" : "Expand"}>
              <IconButton size="small"><ExpandMoreIcon /></IconButton>
            </Tooltip>
          </Stack>
        </AccordionSummary>
        <AccordionDetails>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2, mt: 1 }}>
            <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
              <FormControl size="small" sx={{ minWidth: 200 }}>
                <InputLabel>Question Type</InputLabel>
                <Select value={q.questionType} label="Question Type" onChange={e => handleQuestionChange(index, { questionType: e.target.value })}>
                  {TYPE_OPTIONS.map(opt => <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>)}
                </Select>
              </FormControl>
              <TextField type="number" label="Display Order" value={q.displayOrder} onChange={e => handleQuestionChange(index, { displayOrder: Number(e.target.value) })} size="small" InputProps={{ style: { width: 100 } }} />
            </Box>

            <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
              <FormControl size="small" component="fieldset">
                <Stack direction="row" spacing={2} alignItems="center">
                  <Typography variant="body2">Required</Typography>
                  <input type="checkbox" checked={q.isRequired} onChange={e => handleQuestionChange(index, { isRequired: e.target.checked })} />
                </Stack>
              </FormControl>
              <FormControl size="small" component="fieldset">
                <Stack direction="row" spacing={2} alignItems="center">
                  <Typography variant="body2">Active</Typography>
                  <input type="checkbox" checked={q.isActive} onChange={e => handleQuestionChange(index, { isActive: e.target.checked })} />
                </Stack>
              </FormControl>
            </Box>

            <TextField
              label="Section Name" value={q.sectionName}
              onChange={e => handleQuestionChange(index, { sectionName: e.target.value })}
              fullWidth size="small"
              placeholder="Optional section grouping" />
            <TextField
              type="number" label="Section Order" value={q.sectionOrder}
              onChange={e => handleQuestionChange(index, { sectionOrder: Number(e.target.value) })}
              fullWidth size="small" />

            {renderLanguageInputs(
              q.questionText,
              (lang, val) => handleQuestionChange(index, { questionText: { ...q.questionText, [lang]: val } }),
              "Question Text", true
            )}
            {renderLanguageInputs(
              q.description,
              (lang, val) => handleQuestionChange(index, { description: { ...q.description, [lang]: val } }),
              "Description"
            )}

            {showOptions && renderOptionsEditor(
              q.options,
              (lang, val) => handleQuestionChange(index, { options: { ...q.options, [lang]: val } })
            )}

            {renderLanguageInputs(
              q.placeholder,
              (lang, val) => handleQuestionChange(index, { placeholder: { ...q.placeholder, [lang]: val } }),
              "Placeholder"
            )}

            {renderLanguageInputs(
              q.defaultValue,
              (lang, val) => handleQuestionChange(index, { defaultValue: { ...q.defaultValue, [lang]: val } }),
              "Default Value"
            )}

            <TextField
              label="Visibility Condition" value={q.visibilityCondition}
              onChange={e => handleQuestionChange(index, { visibilityCondition: e.target.value })}
              fullWidth size="small" multiline rows={2}
              placeholder="e.g., questionId:1,operator:equals,value:Yes"
              helperText="Use format: questionId:1,operator:equals,value:Yes" />
            <TextField
              label="Validation Config (JSON)" value={q.validationConfig}
              onChange={e => handleQuestionChange(index, { validationConfig: e.target.value })}
              fullWidth size="small" multiline rows={2}
              placeholder='{"minLength": 5, "maxLength": 500}'
              helperText="Optional JSON validation rules" />

            <Divider sx={{ my: 1 }} />

            <Stack direction="row" spacing={1} justifyContent="space-between">
              <Typography variant="subtitle2">Sub-questions</Typography>
              <Button size="small" startIcon={<AddIcon />} onClick={() => addSubQuestion(index)}>
                Add Sub-question
              </Button>
            </Stack>

            {q.subQuestions.map((sq, sqIdx) => renderSubQuestion(sqIdx, sq, index))}

            <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ mt: 1 }}>
              <Button size="small" startIcon={<DeleteIcon />} color="error" onClick={() => removeQuestion(index)} disabled={questions.length <= 1}>
                Delete Question
              </Button>
            </Stack>
          </Box>
        </AccordionDetails>
      </Accordion>
    );
  };

  if (!questionnaire) return null;

  return (
    <Drawer
      open={open}
      onClose={handleDiscard}
      title={
        <Box sx={{ bgcolor: "#0f172a", color: "#fff", width: "100%", p: 2, borderRadius: 2 }}>
          <Stack direction="row" alignItems="center" spacing={1.5}>
            <ExtensionIcon sx={{ fontSize: 30 }} />
            <Box>
              <Typography variant="h6" fontWeight={700}>
                Question Builder: {questionnaire.questionnaireName}
              </Typography>
              <Typography variant="body2" sx={{ opacity: 0.85 }}>
                Build 3-level question hierarchy with conditional visibility
              </Typography>
            </Box>
          </Stack>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", mt: 1.5 }}>
            <Chip label="EN" size="small" color={activeLang === "en" ? "primary" : "default"} variant={activeLang === "en" ? "filled" : "outlined"} onClick={() => setActiveLang("en")} />
            <Chip label="HI" size="small" color={activeLang === "hi" ? "primary" : "default"} variant={activeLang === "hi" ? "filled" : "outlined"} onClick={() => setActiveLang("hi")} />
          </Stack>
        </Box>
      }
      footer={
        <Stack direction="row" spacing={1} justifyContent="center" sx={{ width: "100%", flexWrap: "wrap" }}>
          <Button variant="contained" color="success" startIcon={<SaveIcon />} onClick={handleSave} disabled={saving}>
            {saving ? "Saving..." : "Save All Questions"}
          </Button>
          <Button variant="contained" color="warning" onClick={handleDiscard} disabled={saving}>
            Cancel
          </Button>
        </Stack>
      }
      width={{ xs: "100%", md: "90%" }}
    >
      <Box sx={{ maxHeight: "70vh", overflow: "auto" }}>
        {questions.length === 0 ? (
          <Box sx={{ textAlign: "center", py: 6 }}>
            <Typography variant="h6" color="text.secondary" gutterBottom>
              No questions yet
            </Typography>
            <Typography variant="body1" color="text.secondary" paragraph>
              Click "Add Question" to start building your question hierarchy.
            </Typography>
            <Button variant="contained" startIcon={<AddIcon />} onClick={addQuestion} sx={{ mt: 2 }}>
              Add First Question
            </Button>
          </Box>
        ) : (
          <>
            <Stack direction="row" spacing={1} justifyContent="space-between" sx={{ mb: 2 }}>
              <Typography variant="subtitle1" fontWeight={700}>
                Questions ({questions.length})
              </Typography>
              <Button variant="outlined" startIcon={<AddIcon />} onClick={addQuestion}>
                Add Question
              </Button>
            </Stack>

            <Stack spacing={2}>
              {questions.map((q, i) => renderQuestion(i, q))}
            </Stack>
          </>
        )}
      </Box>
    </Drawer>
  );
}