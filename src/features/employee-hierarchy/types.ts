export type HierarchyPermissions = {
  can_view: boolean;
  can_manage: boolean;
};

export type RoleType = {
  role_type_id: number;
  role_name: string;
  role_level: number;
  description?: string;
  is_active?: boolean;
};

export type Department = {
  department_id: number;
  department_name: string;
  department_code?: string;
  is_active?: boolean;
  sub_departments?: SubDepartment[];
};

export type SubDepartment = {
  sub_department_id: number;
  department_id: number;
  sub_department_name: string;
  sub_department_code?: string;
  is_active?: boolean;
};

export type EmployeeSummary = {
  employee_id: number;
  employee_code: string;
  employee_name: string;
  email?: string | null;
  phone?: string | null;
  designation?: string | null;
  role_type_id: number;
  role_name: string;
  primary_department_id?: number | null;
  primary_department_name?: string | null;
  date_of_joining?: string | null;
  is_active: boolean;
  direct_report_count?: number;
  manager_count?: number;
};

export type ReportingRelationship = {
  relationship_id: number;
  employee_id?: number;
  employee_code?: string;
  employee_name?: string;
  manager_id?: number;
  manager_code?: string;
  manager_name?: string;
  reporting_type_id?: number;
  reporting_type_name?: string;
  department_id?: number | null;
  department_name?: string | null;
  sub_department_id?: number | null;
  sub_department_name?: string | null;
  is_primary?: boolean | number;
  effective_from?: string | null;
  effective_to?: string | null;
  notes?: string | null;
  is_active?: boolean | number;
};

export type EmployeeDetail = EmployeeSummary & {
  reports_to: ReportingRelationship[];
  direct_reports: ReportingRelationship[];
};

export type ExecutiveNode = {
  employee_id: number;
  employee_code: string;
  employee_name: string;
  designation?: string | null;
  department_name?: string | null;
  sub_department_name?: string | null;
  reporting_type_name?: string | null;
};

export type SubHodNode = {
  employee_id: number;
  employee_code: string;
  employee_name: string;
  designation?: string | null;
  department_id?: number;
  department_name?: string | null;
  sub_department_id?: number;
  sub_department_name?: string | null;
  executive_count?: number;
  reporting_type_name?: string | null;
  executives: ExecutiveNode[];
  direct_executives?: ExecutiveNode[];
};

export type HodDepartment = {
  department_id: number;
  department_name: string;
  sub_dept_count?: number;
  sub_hod_count?: number;
  executive_count?: number;
};

export type HodNode = {
  employee_id: number;
  employee_code: string;
  employee_name: string;
  designation?: string | null;
  department_count?: number;
  sub_hod_count?: number;
  executive_count?: number;
  departments: HodDepartment[];
  sub_hods: SubHodNode[];
};

export type HierarchySummary = {
  total_employees?: number;
  total_hods?: number;
  total_sub_hods?: number;
  total_executives?: number;
  total_departments?: number;
  total_relationships?: number;
  active_relationships?: number;
};
