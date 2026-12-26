import type { MRT_ColumnDef } from "material-react-table";
import type { MRT_Row } from "material-react-table";
import type { Branch, FeedbackQuestionnaire, DropdownOptions, UserOption } from "../types/BranchSchema";
import { branchHeadProps, branchBodyProps, feedbackHeadProps, feedbackBodyProps } from "./branchUtils";
import { getUserName } from "./branchApi";

function createBaseColumns(
  optionsData: DropdownOptions,
  users: UserOption[],
  onViewBranch?: (branch: Branch) => void
): MRT_ColumnDef<Branch>[] {
  return [
    {
      accessorKey: "branchCode",
      header: "Branch Code",
      size: 100,
      enableSorting: true,
      Cell: ({ row }: { row: MRT_Row<Branch> }) => (
        <button type="button" onClick={() => onViewBranch?.(row.original)}
          style={{
            textTransform: "none", fontWeight: 600, minWidth: 0, padding: 0, color: "var(--primary-accent)",
            background: "none", border: "none", cursor: "pointer", textDecoration: "underline",
          }}>
          {row.original.branchCode}
        </button>
      ),
    },
    { accessorKey: "branchName", header: "Branch Name", size: 160, enableSorting: true },
    {
      id: "organizationId",
      header: "Organization",
      size: 140,
      accessorFn: (row: Branch) =>
        optionsData.organizations.find((x) => Number(x.id) === Number(row.organizationId))?.name,
    },
    { accessorKey: "branchType", header: "Branch Type", enableSorting: true },
    {
      id: "regionId",
      header: "Region",
      size: 100,
      accessorFn: (row: Branch) =>
        optionsData.regions.find((x) => Number(x.id) === Number(row.regionId))?.name,
    },
    {
      id: "cityId",
      header: "City",
      size: 150,
      accessorFn: (row: Branch) =>
        optionsData.cities.find((x) => Number(x.id) === Number(row.cityId))?.name,
    },
    { accessorKey: "mobile", header: "Mobile", size: 150 },
    { accessorKey: "email", header: "Email", size: 230 },
    {
      accessorKey: "status",
      header: "Status",
      size: 130,
      Cell: ({ row }: { row: MRT_Row<Branch> }) => (
        <span
          className={`status-pill ${row.original.status ? "active" : "inactive"}`}
          style={{
            backgroundColor: row.original.status ? "#16a34a" : "#dc2626",
            color: "#fff",
          }}>
          {row.original.status ? "Active" : "Inactive"}
        </span>
      ),
    },
    {
      id: "createdBy",
      header: "Created By",
      size: 100,
      accessorFn: (row: Branch) => getUserName(row.createdBy, users),
    },
    { accessorKey: "createdAt", header: "Created At", size: 200, enableSorting: true },
    {
      id: "updatedBy",
      header: "Updated By",
      size: 100,
      accessorFn: (row: Branch) => getUserName(row.updatedBy, users),
    },
    { accessorKey: "updatedAt", header: "Updated At", size: 200 },
  ];
}

export function createActivityBoardColumns(
  optionsData: DropdownOptions,
  users: UserOption[],
  onViewBranch?: (branch: Branch) => void
): MRT_ColumnDef<Branch>[] {
  return createBaseColumns(optionsData, users, onViewBranch).map((column) => ({
    ...column,
    enableSorting: column.enableSorting ?? false,
    muiTableHeadCellProps: branchHeadProps,
    muiTableBodyCellProps: branchBodyProps,
  }));
}

export function createDrilldownColumns(
  optionsData: DropdownOptions,
  users: UserOption[],
  onViewBranch?: (branch: Branch) => void
): MRT_ColumnDef<Branch>[] {
  const baseColumns = createBaseColumns(optionsData, users, onViewBranch);
 
  const drilldownColumns = baseColumns.filter(
    (col) => col.id !== "updatedBy" && col.accessorKey !== "updatedAt"
  );

  const sizeOverrides: Record<string, number> = {
    branchCode: 110,
    branchName: 130,
    organizationId: 140,
    branchType: 120,
    regionId: 110,
    cityId: 130,
    mobile: 130,
    email: 200,
    status: 130,
    createdBy: 120,
    createdAt: 180,
  };
  return drilldownColumns.map((column) => ({
    ...column,
    size: sizeOverrides[column.id ?? column.accessorKey ?? ""] ?? column.size,
    enableSorting: column.enableSorting ?? false,
    muiTableHeadCellProps: branchHeadProps,
    muiTableBodyCellProps: branchBodyProps,
  }));
}

export const excelViewCols = [
  ["Branch Code", "branchCode"],
  ["Branch Name", "branchName"],
  ["Communication Name", "communicationName"],
  ["Organization", "organizationId"],
  ["Branch Type", "branchType"],
  ["Working Hours", "workingHoursId"],
  ["Region", "regionId"],
  ["Country", "countryId"],
  ["State", "stateId"],
  ["City", "cityId"],
  ["Area", "area"],
  ["Zip Code", "zipCode"],
  ["Latitude", "latitude"],
  ["Longitude", "longitude"],
  ["Address Line 1", "address1"],
  ["Address Line 2", "address2"],
  ["Contact Person", "contactPerson"],
  ["Mobile Number", "mobile"],
  ["Telephone", "telephone"],
  ["Email ID", "email"],
  ["Working Days", "workingDays"],
  ["Departments", "departmentIds"],
  ["Services", "serviceIds"],
  ["Status", "status"],
  ["Branch Logo", "branchLogo"],
  ["Supporting Documents", "documentPath"],
  ["Remarks", "remarks"],
  ["Created By", "createdBy"],
  ["Created On", "createdAt"],
  ["Updated By", "updatedBy"],
  ["Updated On", "updatedAt"],
] as const;

// Feedback-specific column creation
function createFeedbackBaseColumns(
  onViewQr?: (questionnaire: FeedbackQuestionnaire) => void
): MRT_ColumnDef<FeedbackQuestionnaire>[] {
  return [
    {
      accessorKey: "questionnaireCode",
      header: "Code",
      size: 100,
      enableSorting: true,
    },
    {
      accessorKey: "questionnaireName",
      header: "Questionnaire Name",
      size: 200,
      enableSorting: true,
    },
    {
      accessorKey: "description",
      header: "Description",
      size: 180,
      enableSorting: false,
    },
    {
      accessorKey: "displayMode",
      header: "Display Mode",
      size: 130,
      enableSorting: true,
    },
    {
      id: "languages",
      header: "Languages",
      size: 120,
      accessorFn: (row: FeedbackQuestionnaire) => row.languages?.join(", "),
    },
    {
      accessorKey: "startDate",
      header: "Start Date",
      size: 120,
      enableSorting: true,
    },
    {
      accessorKey: "endDate",
      header: "End Date",
      size: 120,
      enableSorting: true,
    },
    {
      accessorKey: "status",
      header: "Status",
      size: 110,
      Cell: ({ row }: { row: MRT_Row<FeedbackQuestionnaire> }) => (
        <span
          className={`status-pill ${row.original.status ? "active" : "inactive"}`}
          style={{
            backgroundColor: row.original.status ? "#16a34a" : "#dc2626",
            color: "#fff",
          }}>
          {row.original.status ? "Active" : "Inactive"}
        </span>
      ),
    },
    {
      id: "qrCode",
      header: "QR Code",
      size: 120,
      enableSorting: false,
      Cell: ({ row }: { row: MRT_Row<FeedbackQuestionnaire> }) => (
        <button
          type="button"
          onClick={() => onViewQr?.(row.original)}
          style={{
            textTransform: "none",
            fontWeight: 600,
            minWidth: 0,
            padding: 0,
            color: "var(--primary-accent)",
            background: "none",
            border: "none",
            cursor: "pointer",
            textDecoration: "underline",
          }}>
          {row.original.qrCode ? "View QR" : "N/A"}
        </button>
      ),
    },
    {
      accessorKey: "createdAt",
      header: "Created At",
      size: 180,
      enableSorting: true,
    },
    {
      accessorKey: "updatedAt",
      header: "Updated At",
      size: 180,
      enableSorting: true,
    },
  ];
}

export function createFeedbackQuestionnaireColumns(
  onViewQr?: (questionnaire: FeedbackQuestionnaire) => void
): MRT_ColumnDef<FeedbackQuestionnaire>[] {
  return createFeedbackBaseColumns(onViewQr).map((column) => ({
    ...column,
    enableSorting: column.enableSorting ?? false,
    muiTableHeadCellProps: feedbackHeadProps,
    muiTableBodyCellProps: feedbackBodyProps,
  }));
}