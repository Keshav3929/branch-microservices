import axios, { isAxiosError } from "axios";
import type {
  FeedbackQuestionnaire, FeedbackQuestionnaireSnapshotDto, FeedbackQuestion, FeedbackSubQuestion, FeedbackSubSubQuestion,
  Counts, BranchNotification, PageResult, BranchAnalytics, UserOption, CreationGranularity, CreationTrendsResponse, DropdownOptions
} from "../types/BranchSchema";
import { mandatoryHeaders } from "../types/BranchSchema";

axios.defaults.baseURL = "https://api-gateway-9bgp.onrender.com";
axios.defaults.paramsSerializer = { indexes: null };

export interface BranchQuery { page?: number; size?: number; sort?: string; }

export interface BranchSearchRequest {
  search?: string;
  branchType?: string[];
  organizationId?: (string | number)[];
  regionId?: (string | number)[];
  countryId?: (string | number)[];
  status?: boolean;
  createdDateFrom?: string;
  createdDateTo?: string;
}

export interface FeedbackQuery { page?: number; size?: number; sort?: string; }

export interface FeedbackQuestionnaireSearchRequest {
  search?: string;
  status?: boolean;
  displayMode?: string;
  startDateFrom?: string;
  startDateTo?: string;
  endDateFrom?: string;
  endDateTo?: string;
}

// Feedback Request DTOs (used for API requests - kept locally as they differ from response types)
export interface FeedbackQuestionnaireRequest {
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

export interface FeedbackQuestionRequest {
  id?: number;
  questionnaireId: number;
  questionText: Record<string, string>;
  description?: Record<string, string> | null;
  questionType: string;
  options?: Record<string, string[]> | null;
  placeholder?: Record<string, string> | null;
  defaultValue?: Record<string, string> | null;
  validationConfig?: string | null;
  visibilityCondition?: string | null;
  isRequired: boolean;
  displayOrder: number;
  sectionName?: string | null;
  sectionOrder: number;
  isActive: boolean;
}

export interface FeedbackSubQuestionRequest {
  id?: number;
  questionId: number;
  questionText: Record<string, string>;
  description?: Record<string, string> | null;
  questionType: string;
  options?: Record<string, string[]> | null;
  placeholder?: Record<string, string> | null;
  defaultValue?: Record<string, string> | null;
  validationConfig?: string | null;
  visibilityCondition?: string | null;
  isRequired: boolean;
  displayOrder: number;
  isActive: boolean;
}

export interface FeedbackSubSubQuestionRequest {
  id?: number;
  subQuestionId: number;
  questionText: Record<string, string>;
  description?: Record<string, string> | null;
  questionType: string;
  options?: Record<string, string[]> | null;
  placeholder?: Record<string, string> | null;
  defaultValue?: Record<string, string> | null;
  validationConfig?: string | null;
  visibilityCondition?: string | null;
  isRequired: boolean;
  displayOrder: number;
  isActive: boolean;
}

// Question rules come from the backend (FeedbackQuestionRules.java)
export interface QuestionTypeRule {
  value: string;
  label: string;
  hasOptions: boolean;
  optionsEditable: boolean;
  hasPlaceholder: boolean;
  defaultOptions: { en: string[]; hi: string[] };
}

export interface QuestionLevelRule {
  value: string;
  label: string;
  childLevel: string | null;
}

export interface ConditionOperator { value: string; label: string; }

export interface QuestionRules {
  questionTypes: QuestionTypeRule[];
  levels: QuestionLevelRule[];
  operators: ConditionOperator[];
}

const unwrap = async <T>(req: Promise<{ data: T }>): Promise<T> => (await req).data;

export async function getDropdownOptions(): Promise<DropdownOptions> {
  const parts = await Promise.all(
    ["dropdown/organizations", "dropdown/locations", "dropdown/addresses", "dropdown/contacts"].map((url) => unwrap(axios.get(url)))
  );
  return Object.assign({}, ...parts) as DropdownOptions;
}

export const saveBranches = (branches: object[], validateOnly = false) =>
  axios.post("branch/save-multiple", branches, { params: validateOnly ? { validateOnly } : undefined });

export const searchBranches = (filters: BranchSearchRequest, page?: BranchQuery, signal?: AbortSignal) =>
  axios.get("branch/search", { params: { ...filters, ...page }, signal });

export const getCounts = (params: Pick<BranchSearchRequest, "createdDateFrom" | "createdDateTo">, signal?: AbortSignal) =>
  unwrap(axios.get<Counts>("branch/counts", { params, signal }));

export const getBranchHistory = (id: number) => unwrap(axios.get(`branch/history/${id}`));
export const deleteBranch = (id: number) => unwrap(axios.delete(`branch/delete/${id}`));
export const getBranchTemplate = () => unwrap(axios.post<Blob>("branch/excel/template", { templateType: "BRANCH" }, { responseType: "blob" }));

export async function validateExcelFile(file: File) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("requireDataRows", "true");
  mandatoryHeaders.forEach((header) => formData.append("requiredHeaders", header));
  return unwrap(axios.post("branch/excel/validate-file", formData));
}

export const getNotifications = (page = 0, size = 5) =>
  unwrap(axios.get<PageResult<BranchNotification>>("notifications", { params: { page, size } }));

export const markNotificationSeen = (id: number) => unwrap(axios.put(`notifications/${id}/seen`));
export const markAllNotificationsSeen = () => unwrap(axios.put("notifications/seen-all"));
export const getUnreadCount = () => unwrap(axios.get<number>("notifications/unread-count"));

export function parseApiError(err: unknown) {
  const data = isAxiosError(err) ? err.response?.data : undefined;
  const rawMessage = typeof data === "string" ? data.trim() : data?.message ?? data?.error ?? data?.detail;
  return {
    message: (rawMessage || undefined) as string | undefined,
    fields: (data?.errors ?? {}) as Record<string, string>,
    invalidRows: data?.invalidRows as { row: number; errors: string[] }[] | undefined,
  };
}

export const getErrorMessage = (err: unknown, fallback: string) => parseApiError(err).message ?? fallback;

export const getAnalytics = (filters?: BranchSearchRequest, signal?: AbortSignal) =>
  unwrap(axios.get<BranchAnalytics>("branch/analytics", { params: filters, signal }));

export function getCreationTrends(granularity: CreationGranularity, filters: BranchSearchRequest, signal?: AbortSignal) {
  const params = Object.fromEntries(Object.entries({ granularity, ...filters }).filter(([, v]) => v !== undefined && v !== ""));
  return unwrap(axios.get<CreationTrendsResponse>("branch/creation-trends", { params, signal }));
}

// Feedback API functions
export const saveQuestionnaire = (dto: FeedbackQuestionnaireRequest) =>
  axios.post<FeedbackQuestionnaire>("feedback/questionnaires", dto);

export const getQuestionnaires = (id?: number) =>
  axios.get<FeedbackQuestionnaire[]>("feedback/questionnaires", { params: id ? { id } : undefined });

export const deleteQuestionnaire = (id: number) =>
  unwrap(axios.delete(`feedback/questionnaires/${id}`));

export const getQuestionRules = (signal?: AbortSignal) =>
  unwrap(axios.get<QuestionRules>("feedback/questions/rules", { signal }));

export const saveQuestion = (dto: FeedbackQuestionRequest) =>
  axios.post<FeedbackQuestion>("feedback/questions", dto);

export const getQuestions = (questionnaireId: number, id?: number) =>
  axios.get<FeedbackQuestion[]>("feedback/questions", { params: { questionnaireId, id } });

export const deleteQuestion = (id: number) =>
  unwrap(axios.delete(`feedback/questions/${id}`));

export const saveSubQuestion = (dto: FeedbackSubQuestionRequest) =>
  axios.post<FeedbackSubQuestion>("feedback/sub-questions", dto);

export const getSubQuestions = (questionId: number, id?: number) =>
  axios.get<FeedbackSubQuestion[]>("feedback/sub-questions", { params: { questionId, id } });

export const deleteSubQuestion = (id: number) =>
  unwrap(axios.delete(`feedback/sub-questions/${id}`));

export const saveSubSubQuestion = (dto: FeedbackSubSubQuestionRequest) =>
  axios.post<FeedbackSubSubQuestion>("feedback/sub-sub-questions", dto);

export const getSubSubQuestions = (subQuestionId: number, id?: number) =>
  axios.get<FeedbackSubSubQuestion[]>("feedback/sub-sub-questions", { params: { subQuestionId, id } });

export const deleteSubSubQuestion = (id: number) =>
  unwrap(axios.delete(`feedback/sub-sub-questions/${id}`));

// Public API functions (no auth required)
export const getQuestionnaireByQrCode = (qrCode: string, signal?: AbortSignal) =>
  axios.get<FeedbackQuestionnaireSnapshotDto>("public/feedback/questionnaire", { params: { qrCode }, signal });

interface FeedbackResponseRequest {
  questionnaireId: number;
  qrCodeId: number;
  respondentName: string;
  mobileNumber: string;
  email: string | null;
  language: string;
  responses: Record<string, unknown>;
}

export const submitResponse = (dto: FeedbackResponseRequest) =>
  axios.post("public/feedback/responses", dto);

export interface FeedbackResponse {
  id: number;
  questionnaireId: number;
  respondentName: string;
  mobileNumber: string;
  email: string | null;
  language: string;
  questionnaireSnapshot: string;
  submissionStatus: string;
  submittedAt: string;
}

export const getFeedbackResponses = (signal?: AbortSignal) =>
  unwrap(axios.get<FeedbackResponse[]>("feedback/responses", { signal }));

export interface Session { token: string; username: string; role: "ADMIN" | "USER"; }
const SESSION_KEYS = ["token", "username", "role"] as const;
const notifyAuthChanged = () => window.dispatchEvent(new Event("branch-auth-changed"));

export function getSession(): Session | null {
  const [token, username, role] = SESSION_KEYS.map((k) => sessionStorage.getItem(k));
  return token && username && (role === "ADMIN" || role === "USER") ? { token, username, role } : null;
}

export function saveSession(session: Session) {
  SESSION_KEYS.forEach((k) => sessionStorage.setItem(k, session[k]));
  sessionStorage.removeItem("switching");
  notifyAuthChanged();
}

export function signOut(switching = false) {
  SESSION_KEYS.forEach((k) => sessionStorage.removeItem(k));
  if (switching) sessionStorage.setItem("switching", "1");
  notifyAuthChanged();
}

axios.interceptors.request.use((config) => {
  const token = sessionStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

axios.interceptors.response.use(
  (response) => response,
  (error) => {
    if (isAxiosError(error) && error.response?.status === 401 && !error.config?.url?.startsWith("auth/")) signOut();
    return Promise.reject(error);
  }
);

type Credentials = { username: string; password: string };
export const login = (body: Credentials) => unwrap(axios.post<Session>("auth/login", body));
export const register = (body: Credentials) => unwrap(axios.post<Session>("auth/register", body));
export const getUsers = () => unwrap(axios.get<UserOption[]>("auth/users"));
export const getUserName = (userId: number | null, users: UserOption[]) => users.find((u) => u.id === userId)?.username ?? "-";