import { createAsyncThunk, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { saveQuestionnaire, getQuestionnaires, deleteQuestionnaire } from "../app/branchApi";
import type { FeedbackQuestionnaire } from "../types/BranchSchema";

interface FeedbackQuestionnaireFormData {
  id?: number;
  questionnaireName: string;
  questionnaireCode: string;
  description?: string | null;
  languages: string[];
  displayMode: string;
  startDate?: string | null;
  endDate?: string | null;
  status: boolean;
}

interface FeedbackState {
  questionnaires: FeedbackQuestionnaire[];
  totalElements: number;
  loading: boolean;
  error: string | null;
  currentRequestId?: string;
}

const initialState: FeedbackState = {
  questionnaires: [],
  totalElements: 0,
  loading: false,
  error: null,
  currentRequestId: undefined,
};

export const fetchQuestionnaires = createAsyncThunk(
  "feedback/fetchQuestionnaires",
  async ({ id }: { id?: number } = {}) => {
    const { data } = await getQuestionnaires(id);
    // Backend returns PageResult<FeedbackQuestionnaire> = { content: [], totalElements, totalPages, number }
    // Handle both array (legacy) and PageResult responses
    if (Array.isArray(data)) {
      return { content: data, totalElements: data.length };
    }
    // PageResult shape: { content: T[], totalElements: number, totalPages: number, number: number }
    const pageResult = data as { content?: FeedbackQuestionnaire[]; totalElements?: number };
    return { content: pageResult.content ?? [], totalElements: pageResult.totalElements ?? 0 };
  }
);

export const createQuestionnaire = createAsyncThunk(
  "feedback/createQuestionnaire",
  async (dto: FeedbackQuestionnaireFormData, { rejectWithValue }) => {
    try {
      const { data } = await saveQuestionnaire(dto);
      return data;
    } catch (err) {
      return rejectWithValue(err);
    }
  }
);

export const updateQuestionnaire = createAsyncThunk(
  "feedback/updateQuestionnaire",
  async (dto: FeedbackQuestionnaireFormData, { rejectWithValue }) => {
    try {
      const { data } = await saveQuestionnaire(dto);
      return data;
    } catch (err) {
      return rejectWithValue(err);
    }
  }
);

export const removeQuestionnaire = createAsyncThunk(
  "feedback/removeQuestionnaire",
  async (id: number, { rejectWithValue }) => {
    try {
      await deleteQuestionnaire(id);
      return id;
    } catch (err) {
      return rejectWithValue(err);
    }
  }
);

const feedbackSlice = createSlice({
  name: "feedback",
  initialState,
  reducers: {
    setQuestionnaireLocally: (state, action: PayloadAction<FeedbackQuestionnaire>) => {
      const questionnaire = action.payload;
      const index = state.questionnaires.findIndex((q) => q.id === questionnaire.id);
      if (index >= 0) state.questionnaires[index] = questionnaire;
      else { state.questionnaires.unshift(questionnaire); state.totalElements += 1; }
    },
    removeQuestionnaireLocally: (state, action: PayloadAction<number>) => {
      const exists = state.questionnaires.some((q) => q.id === action.payload);
      state.questionnaires = state.questionnaires.filter((q) => q.id !== action.payload);
      if (exists) state.totalElements = Math.max(0, state.totalElements - 1);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchQuestionnaires.pending, (state, action) => {
        state.loading = true;
        state.error = null;
        state.questionnaires = [];
        state.totalElements = 0;
        state.currentRequestId = action.meta.requestId;
      })
      .addCase(fetchQuestionnaires.fulfilled, (state, action) => {
        if (action.meta.requestId !== state.currentRequestId) return;
        state.loading = false;
        state.questionnaires = action.payload.content;
        state.totalElements = action.payload.totalElements;
      })
      .addCase(fetchQuestionnaires.rejected, (state, action) => {
        if (action.meta.requestId !== state.currentRequestId) return;
        state.loading = false;
        if (!action.meta.aborted) state.error = action.error.message ?? "Failed to load questionnaires";
      })
      .addCase(createQuestionnaire.fulfilled, (state, action) => {
        const questionnaire = action.payload;
        state.questionnaires.unshift(questionnaire);
        state.totalElements += 1;
      })
      .addCase(updateQuestionnaire.fulfilled, (state, action) => {
        const questionnaire = action.payload;
        const index = state.questionnaires.findIndex((q) => q.id === questionnaire.id);
        if (index >= 0) state.questionnaires[index] = questionnaire;
      })
      .addCase(removeQuestionnaire.fulfilled, (state, action) => {
        state.questionnaires = state.questionnaires.filter((q) => q.id !== action.payload);
        state.totalElements = Math.max(0, state.totalElements - 1);
      });
  },
});

export const { setQuestionnaireLocally, removeQuestionnaireLocally } = feedbackSlice.actions;
export default feedbackSlice.reducer;