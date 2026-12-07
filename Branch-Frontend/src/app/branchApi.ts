import axios, { isAxiosError } from "axios";
import type { Branch } from "../types/BranchSchema";
import { mandatoryHeaders } from "./branchUtils";

axios.defaults.baseURL = "https://api-gateway-dhyr.onrender.com";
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

export interface DropdownOption { id: number; name: string; }

export interface DropdownOptions {
  organizations: DropdownOption[];
  branchTypes: string[];
  regions: DropdownOption[];
  countries: DropdownOption[];
  states: DropdownOption[];
  cities: DropdownOption[];
  contactPersons: DropdownOption[];
  workingHours: DropdownOption[];
}

export const EMPTY_OPTIONS: DropdownOptions = {
  organizations: [], branchTypes: [], regions: [], countries: [],
  states: [], cities: [], contactPersons: [], workingHours: [],
};

export interface Counts { total: number; active: number; inactive: number; }

export interface BranchNotification {
  id: number;
  operation: string;
  branchId: number | null;
  branchCode: string | null;
  branchName: string | null;
  message: string;
  seen: boolean;
  createdAt: string;
}

export interface PageResult<T> { content: T[]; totalElements: number; totalPages: number; number: number; }

export interface BranchAnalytics extends Counts {
  branchesByRegion: { name: string; active: number; inactive: number }[];
  branchesByType: { name: string; count: number }[];
  branchesByOrganization: { name: string; count: number }[];
  creationTrends: { date: string; count: number }[];
}

export interface UserOption { id: number; username: string; }
export type CreationGranularity = "yearly" | "monthly" | "weekly" | "daily";
export interface CreationTrendPoint { period: string; count: number; records: Branch[]; }
export interface CreationTrendsResponse { granularity: string; trends: CreationTrendPoint[]; }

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
export const getBranchTemplate = () => unwrap(axios.post<Blob>("common/excel/template", { templateType: "BRANCH" }, { responseType: "blob" }));

export async function validateExcelFile(file: File) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("requireDataRows", "true");
  mandatoryHeaders.forEach((header) => formData.append("requiredHeaders", header));
  return unwrap(axios.post("common/excel/validate-file", formData));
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
<<<<<<< HEAD
export const login = (body: Credentials) => axios.post<Session>("auth/login", body);
export const register = (body: Credentials) => axios.post<Session>("auth/register", body);

export const getUsers = () => axios.get<UserOption[]>("auth/users");
export const getUserName = ( userId: number | null, users: UserOption[]) => users.find(user => user.id === userId)?.username ?? "-";
=======
export const login = (body: Credentials) => unwrap(axios.post<Session>("auth/login", body));
export const register = (body: Credentials) => unwrap(axios.post<Session>("auth/register", body));
export const getUsers = () => unwrap(axios.get<UserOption[]>("auth/users"));
export const getUserName = (userId: number | null, users: UserOption[]) => users.find((u) => u.id === userId)?.username ?? "-";
>>>>>>> feaa1e8 (some more improvement in code)
