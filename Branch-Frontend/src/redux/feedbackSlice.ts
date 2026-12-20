import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { saveQuestionnaire, getQuestionnaires, deleteQuestionnaire, parseApiError } from "../app/branchApi";
import type { FeedbackQuestionnaireRequest } from "../app/branchApi";
import type { FeedbackQuestionnaire } from "../types/BranchSchema";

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
  async ({ id }: { id?: number } = {}, { rejectWithValue }) => {
    try {
      const { data } = await getQuestionnaires(id);
      return data;
    } catch (err) {
      return rejectWithValue(parseApiError(err));
    }
  }
);

// On failure the forms receive { message, fields } from parseApiError
export const createQuestionnaire = createAsyncThunk(
  "feedback/createQuestionnaire",
  async (dto: FeedbackQuestionnaireRequest, { rejectWithValue }) => {
    try {
      const { data } = await saveQuestionnaire(dto);
      return data;
    } catch (err) {
      return rejectWithValue(parseApiError(err));
    }
  }
);

export const updateQuestionnaire = createAsyncThunk(
  "feedback/updateQuestionnaire",
  async (dto: FeedbackQuestionnaireRequest, { rejectWithValue }) => {
    try {
      const { data } = await saveQuestionnaire(dto);
      return data;
    } catch (err) {
      return rejectWithValue(parseApiError(err));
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
      return rejectWithValue(parseApiError(err));
    }
  }
);

const feedbackSlice = createSlice({
  name: "feedback",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchQuestionnaires.pending, (state, action) => {
        state.loading = true;
        state.error = null;
        state.currentRequestId = action.meta.requestId;
      })
      .addCase(fetchQuestionnaires.fulfilled, (state, action) => {
        if (action.meta.requestId !== state.currentRequestId) return;
        state.loading = false;
        state.questionnaires = action.payload;
        state.totalElements = action.payload.length;
      })
      .addCase(fetchQuestionnaires.rejected, (state, action) => {
        if (action.meta.requestId !== state.currentRequestId) return;
        state.loading = false;
        const failure = action.payload as { message?: string } | undefined;
        state.error = failure?.message ?? "Failed to load questionnaires";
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
        // Soft delete: the questionnaire stays in the list as inactive
        const questionnaire = state.questionnaires.find((q) => q.id === action.payload);
        if (questionnaire) questionnaire.status = false;
      });
  },
});

export default feedbackSlice.reducer;
