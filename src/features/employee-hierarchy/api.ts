import { deleteJson, getJson, patchJson, postJson } from '../../lib/api-client';
import type {
  Department,
  EmployeeDetail,
  EmployeeSummary,
  HierarchyPermissions,
  HierarchySummary,
  HodNode,
  RoleType,
} from './types';

type Results<T> = { results: T[] };

export type EmployeeFilters = {
  search?: string;
  roleTypeId?: number;
  departmentId?: number;
  isActive?: boolean;
  page?: number;
  pageSize?: number;
};

export type EmployeePayload = {
  employee_code: string;
  employee_name: string;
  email?: string;
  phone?: string;
  designation?: string;
  role_type_id: number;
  primary_department_id?: number;
  date_of_joining?: string;
  is_active?: boolean;
};

export const employeeHierarchyApi = {
  permissions: () => getJson<HierarchyPermissions>('/api/employee-hierarchy/permissions/'),
  summary: () => getJson<HierarchySummary>('/api/employee-hierarchy/summary/'),
  tree: () => getJson<Results<HodNode>>('/api/employee-hierarchy/tree/'),
  employees: (filters: EmployeeFilters = {}) =>
    getJson<Results<EmployeeSummary>>('/api/employee-hierarchy/employees/', {
      search: filters.search,
      role_type_id: filters.roleTypeId,
      department_id: filters.departmentId,
      is_active: filters.isActive === undefined ? undefined : String(filters.isActive),
      page: filters.page,
      page_size: filters.pageSize,
    }),
  employee: (employeeId: number) =>
    getJson<EmployeeDetail>(`/api/employee-hierarchy/employees/${employeeId}/`),
  createEmployee: (payload: EmployeePayload) =>
    postJson<Record<string, unknown>>('/api/employee-hierarchy/employees/', payload),
  updateEmployee: (employeeId: number, payload: EmployeePayload) =>
    patchJson<Record<string, unknown>>(`/api/employee-hierarchy/employees/${employeeId}/`, payload),
  deactivateEmployee: (employeeId: number) =>
    deleteJson<Record<string, unknown>>(`/api/employee-hierarchy/employees/${employeeId}/`),
  roleTypes: () => getJson<Results<RoleType>>('/api/employee-hierarchy/role-types/'),
  departments: () =>
    getJson<Results<Department>>('/api/employee-hierarchy/departments/', {
      include_sub_departments: 'true',
    }),
  orphans: () => getJson<Results<EmployeeSummary>>('/api/employee-hierarchy/orphans/'),
};
