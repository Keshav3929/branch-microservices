import * as yup from "yup";

const requiredNumber = (label: string) =>
    yup.number()
        .transform((value, original) => original === "" || original == null ? null : value)
        .nullable()
        .defined()
        .typeError(`${label} is mandatory`)
        .test("required", `${label} is mandatory`, value => value !== null);

const optionalCoordinate = (label: string, limit: number) =>
    yup.string().trim().defined()
        .test("number", `${label} must be a number`,
            v => !v || Number.isFinite(Number(v)))
        .test("range", `${label} must be between -${limit} and ${limit}`,
            v => !v || (Number.isFinite(Number(v)) && Number(v) >= -limit && Number(v) <= limit));

const branchSchema = yup.object({
    branchCode: yup.string().trim().required("Branch code is mandatory")
        .max(20, "Branch code must not exceed 20 characters")
        .matches(/^[a-zA-Z0-9]+$/, {
            message: "Branch code must contain only letters and numbers",
            excludeEmptyString: true
        }),

    branchName: yup.string().trim().required("Branch name is mandatory")
        .max(200, "Branch name must not exceed 200 characters")
        .matches(/^[a-zA-Z0-9 ]+$/, {
            message: "Branch name must contain only letters, numbers, and spaces",
            excludeEmptyString: true
        }),

    communicationName: yup.string().trim().defined()
        .max(200, "Communication name must not exceed 200 characters"),

    organizationId: requiredNumber("Organization"),
    branchType: yup.string().trim().required("Branch type is mandatory"),
    regionId: requiredNumber("Region"),
    countryId: requiredNumber("Country"),
    stateId: requiredNumber("State"),
    cityId: requiredNumber("City"),

    area: yup.string().trim().defined().max(150, "Area must not exceed 150 characters"),

    zipCode: yup.string().trim().defined().max(10, "Zip code must not exceed 10 characters")
        .matches(/^[0-9]*$/, { message: "Zip code must contain only numbers", excludeEmptyString: true }),

    address1: yup.string().trim().required("Address is mandatory")
        .max(500, "Address must not exceed 500 characters"),

    address2: yup.string().trim().defined().max(500, "Address 2 must not exceed 500 characters"),

    latitude: optionalCoordinate("Latitude", 90),
    longitude: optionalCoordinate("Longitude", 180),

    contactPerson: yup.string().defined(),
    mobile: yup.string().trim().defined()
        .matches(/^[6-9][0-9]{9}$/, {
            message: "Mobile number must be 10 digits and start with 6, 7, 8, or 9",
            excludeEmptyString: true
        }),

    telephone: yup.string().trim().defined().max(20, "Telephone must not exceed 20 characters")
        .matches(/^[0-9]*$/, { message: "Telephone must contain only numbers", excludeEmptyString: true }),

    email: yup.string().trim().defined()
        .max(150, "Email must not exceed 150 characters")
        .email("Please provide a valid email address"),

    workingDays: yup.string().defined(),
    workingHoursId: yup.string().defined().nullable(),
    departmentIds: yup.string().defined(),
    serviceIds: yup.string().defined(),
    status: yup.boolean().defined(),
    branchLogo: yup.string().defined(),
    documentPath: yup.string().defined(),

    remarks: yup.string().trim().defined()
        .max(1000, "Remarks must not exceed 1000 characters")
});

// Feedback-specific validation schemas
const QUESTION_TYPES = [
  "TEXT_FIELD",
  "TEXT_AREA",
  "SINGLE_SELECT",
  "MULTI_SELECT",
  "EMOJI_RATING",
  "STAR_RATING",
  "YES_NO"
] as const;

const DISPLAY_MODES = [
  "STEP_BY_STEP",
  "ALL_QUESTIONS",
  "SECTION_WISE"
] as const;

export const questionnaireSchema = yup.object().shape({
  id: yup.number().nullable().optional(),
  questionnaireName: yup.string().trim().required("Questionnaire name is required").max(150, "Max 150 characters"),
  questionnaireCode: yup.string().trim().required("Questionnaire code is required").max(50, "Max 50 characters"),
  description: yup.string().nullable().optional(),
  languages: yup.array().of(yup.string().required()).min(1, "At least one language is required").required("Languages are required"),
  displayMode: yup.string().oneOf(DISPLAY_MODES).required("Display mode is required"),
  startDate: yup.string().nullable().optional(),
  endDate: yup.string().nullable().optional(),
  status: yup.boolean().required("Status is required"),
}).test("date-range", "End date cannot be before start date", function(value) {
  if (value?.startDate && value?.endDate) {
    return new Date(value.endDate) >= new Date(value.startDate);
  }
  return true;
});

export const questionSchema = yup.object().shape({
  id: yup.number().nullable().optional(),
  questionnaireId: yup.number().required("Questionnaire is required"),
  questionText: yup.object().shape({
    en: yup.string().required("English text is required"),
    hi: yup.string().nullable().optional(),
  }).required("Question text is required"),
  description: yup.object().shape({
    en: yup.string().nullable().optional(),
    hi: yup.string().nullable().optional(),
  }).nullable().optional(),
  questionType: yup.string().oneOf(QUESTION_TYPES).required("Question type is required"),
  options: yup.object().nullable().optional(),
  placeholder: yup.object().nullable().optional(),
  defaultValue: yup.object().nullable().optional(),
  validationConfig: yup.string().nullable().optional(),
  visibilityCondition: yup.string().nullable().optional(),
  isRequired: yup.boolean().required(),
  displayOrder: yup.number().required("Display order is required"),
  sectionName: yup.string().nullable().optional(),
  sectionOrder: yup.number().required("Section order is required"),
  isActive: yup.boolean().required(),
});

export const subQuestionSchema = yup.object().shape({
  id: yup.number().nullable().optional(),
  questionId: yup.number().required("Parent question is required"),
  questionText: yup.object().shape({
    en: yup.string().required("English text is required"),
    hi: yup.string().nullable().optional(),
  }).required("Question text is required"),
  description: yup.object().shape({
    en: yup.string().nullable().optional(),
    hi: yup.string().nullable().optional(),
  }).nullable().optional(),
  questionType: yup.string().oneOf(QUESTION_TYPES).required("Question type is required"),
  options: yup.object().nullable().optional(),
  placeholder: yup.object().nullable().optional(),
  defaultValue: yup.object().nullable().optional(),
  validationConfig: yup.string().nullable().optional(),
  visibilityCondition: yup.string().nullable().optional(),
  isRequired: yup.boolean().required(),
  displayOrder: yup.number().required("Display order is required"),
  isActive: yup.boolean().required(),
});

export const subSubQuestionSchema = yup.object().shape({
  id: yup.number().nullable().optional(),
  subQuestionId: yup.number().required("Parent sub-question is required"),
  questionText: yup.object().shape({
    en: yup.string().required("English text is required"),
    hi: yup.string().nullable().optional(),
  }).required("Question text is required"),
  description: yup.object().shape({
    en: yup.string().nullable().optional(),
    hi: yup.string().nullable().optional(),
  }).nullable().optional(),
  questionType: yup.string().oneOf(QUESTION_TYPES).required("Question type is required"),
  options: yup.object().nullable().optional(),
  placeholder: yup.object().nullable().optional(),
  defaultValue: yup.object().nullable().optional(),
  validationConfig: yup.string().nullable().optional(),
  visibilityCondition: yup.string().nullable().optional(),
  isRequired: yup.boolean().required(),
  displayOrder: yup.number().required("Display order is required"),
  isActive: yup.boolean().required(),
});

export type QuestionnaireFormValues = yup.InferType<typeof questionnaireSchema>;
export type QuestionFormValues = yup.InferType<typeof questionSchema>;
export type SubQuestionFormValues = yup.InferType<typeof subQuestionSchema>;
export type SubSubQuestionFormValues = yup.InferType<typeof subSubQuestionSchema>;

export default branchSchema;