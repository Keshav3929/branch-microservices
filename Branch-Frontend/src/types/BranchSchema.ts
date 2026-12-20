// Branch-related types (moved from branchApi.ts to avoid duplication)
export interface Branch {
    id: number;
    branchCode: string;
    branchName: string;
    communicationName: string | null;
    organizationId: number;
    branchType: string;
    regionId: number;
    countryId: number;
    stateId: number;
    cityId: number;
    area: string | null;
    zipCode: string | null;
    address1: string;
    address2: string | null;
    latitude: number | null;
    longitude: number | null;
    contactPerson: number | null;
    mobile: string | null;
    telephone: string | null;
    email: string | null;
    workingDays: string | null;
    workingHoursId: number | null;
    departmentIds: string | null;
    serviceIds: string | null;
    status: boolean;
    branchLogo: string | null;
    documentPath: string | null;
    remarks: string | null;
    createdBy: number | null;
    createdAt: string | null;
    updatedBy: number | null;
    updatedAt: string | null;
}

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

export const mandatoryHeaders = new Set([
  "Branch Code", "Branch Name", "Organization", "Branch Type",
  "Region", "Country", "State", "City", "Address Line 1", "Status",
]);

// --- Feedback Questionnaire Types ---

// Base interface for common question fields across all question levels
export interface BaseQuestionFields {
  id: number;
  questionText: Record<string, string>;
  description: Record<string, string> | null;
  questionType: string;
  options: Record<string, string[]> | null;
  placeholder: Record<string, string> | null;
  defaultValue: Record<string, string> | null;
  validationConfig: string | null;
  visibilityCondition: string | null;
  isRequired: boolean;
  displayOrder: number;
}

// Level 1: Question (top-level, belongs to questionnaire)
export interface FeedbackQuestion extends BaseQuestionFields {
  questionnaireId: number;
  sectionName: string | null;
  sectionOrder: number;
  subQuestions: FeedbackSubQuestion[];
}

// Level 2: Sub-question (belongs to question)
export interface FeedbackSubQuestion extends BaseQuestionFields {
  questionId: number;
  subSubQuestions: FeedbackSubSubQuestion[];
}

// Level 3: Sub-sub-question (belongs to sub-question)
export interface FeedbackSubSubQuestion extends BaseQuestionFields {
  subQuestionId: number;
}

export interface FeedbackQrCode {
  id: number;
  qrName: string;
  qrCode: string;
  questionnaireId: number;
  status: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FeedbackQuestionnaire {
  id: number;
  questionnaireName: string;
  questionnaireCode: string;
  description: string | null;
  languages: string[];
  displayMode: string;
  startDate: string | null;
  endDate: string | null;
  status: boolean;
  createdAt: string;
  updatedAt: string;
  questions: FeedbackQuestion[];
  qrCode: FeedbackQrCode | null;
}

// --- Public API Snapshot Types (for public feedback form) ---
// These mirror the API response structure which differs from the admin questionnaire API

export interface FeedbackQuestionnaireSnapshotDto {
  id: number;
  questionnaireName: string;
  questionnaireCode: string;
  description: string | null;
  languages: string[];
  displayMode: string;
  startDate: string | null;
  endDate: string | null;
  questions: FeedbackQuestionSnapshotDto[];
  qrCode: FeedbackQrCode | null;
}

// Snapshot versions - keep separate as API response structure differs
// Base snapshot fields (common across all snapshot levels)
export interface BaseQuestionSnapshotFields {
  id: number;
  questionText: Record<string, string>;
  description: Record<string, string> | null;
  questionType: string;
  options: Record<string, string[]> | null;
  placeholder: Record<string, string> | null;
  defaultValue: Record<string, string> | null;
  validationConfig: string | null;
  visibilityCondition: string | null;
  isRequired: boolean;
  displayOrder: number;
  [key: string]: unknown;
}

export interface FeedbackQuestionSnapshotDto extends BaseQuestionSnapshotFields {
  sectionName: string | null;
  sectionOrder: number;
  subQuestions: FeedbackSubQuestionSnapshotDto[];
}

export interface FeedbackSubQuestionSnapshotDto extends BaseQuestionSnapshotFields {
  subSubQuestions: FeedbackSubSubQuestionSnapshotDto[];
}

export type FeedbackSubSubQuestionSnapshotDto = BaseQuestionSnapshotFields;

// Dropdown options for branch forms (also used in branchApi.ts)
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