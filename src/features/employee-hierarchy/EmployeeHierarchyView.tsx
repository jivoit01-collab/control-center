import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  AlertTriangle,
  Building2,
  ChevronDown,
  ChevronRight,
  GitBranch,
  RefreshCw,
  Search,
  UserRound,
  Users,
  X,
} from 'lucide-react';

import { Input } from '../../components/ui/input';
import { employeeHierarchyApi, type EmployeePayload } from './api';
import type {
  EmployeeDetail,
  EmployeeSummary,
  ExecutiveNode,
  HierarchyPermissions,
  HodNode,
  SubHodNode,
} from './types';

const PAGE_SIZE = 10;
const ORG_PREVIEW_LIMIT = 4;
const organizationViewOptions: Array<{ key: OrganizationViewMode; label: string }> = [
  { key: 'tree', label: 'Org Tree' },
  { key: 'table', label: 'Table View' },
  { key: 'stacked', label: 'Stacked HODs' },
  { key: 'cards', label: 'HOD Cards' },
  { key: 'grid', label: 'Grid View' },
];

type HierarchySection = 'organization' | 'employees' | 'master' | 'sales';
type OrganizationViewMode = 'tree' | 'table' | 'stacked' | 'cards' | 'grid';

type FormState = {
  employeeId?: number;
  employeeCode: string;
  employeeName: string;
  email: string;
  phone: string;
  designation: string;
  roleTypeId: number;
  roleName: string;
  primaryDepartmentId?: number | null;
  departmentName: string;
  subDepartmentName: string;
  dateOfJoining: string;
  isActive: boolean;
};

const emptyForm: FormState = {
  employeeCode: '',
  employeeName: '',
  email: '',
  phone: '',
  designation: '',
  roleTypeId: 3,
  roleName: '',
  primaryDepartmentId: null,
  departmentName: '',
  subDepartmentName: '',
  dateOfJoining: '',
  isActive: true,
};

export function EmployeeHierarchyView() {
  const [permissions, setPermissions] = useState<HierarchyPermissions | null>(null);
  const [employees, setEmployees] = useState<EmployeeSummary[]>([]);
  const [treeNodes, setTreeNodes] = useState<HodNode[]>([]);
  const [activeSection, setActiveSection] = useState<HierarchySection>('organization');
  const [searchTerm, setSearchTerm] = useState('');
  const [orgSearchTerm, setOrgSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [formState, setFormState] = useState<FormState>(emptyForm);
  const [formLoading, setFormLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [refreshIndex, setRefreshIndex] = useState(0);
  const [treeRefreshIndex, setTreeRefreshIndex] = useState(0);
  const [expandedHods, setExpandedHods] = useState<Set<number>>(() => new Set());
  const [expandedSubHods, setExpandedSubHods] = useState<Set<string>>(() => new Set());
  const [organizationView, setOrganizationView] = useState<OrganizationViewMode>('tree');
  const [loading, setLoading] = useState(true);
  const [treeLoading, setTreeLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [treeError, setTreeError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    Promise.all([
      employeeHierarchyApi.permissions(),
      employeeHierarchyApi.employees({ pageSize: 500 }),
    ])
      .then(([permissionsPayload, employeePayload]) => {
        if (!active) return;
        setPermissions(permissionsPayload);
        setEmployees(employeePayload.results);
        setPage(1);
      })
      .catch((apiError) => {
        if (active) setError(errorMessage(apiError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [refreshIndex]);

  useEffect(() => {
    setPage(1);
  }, [searchTerm]);

  useEffect(() => {
    if (!['organization', 'master', 'sales'].includes(activeSection)) return;

    let active = true;
    setTreeLoading(true);
    setTreeError(null);

    employeeHierarchyApi
      .tree()
      .then((payload) => {
        if (!active) return;
        setTreeNodes(payload.results);
        if (payload.results.length && expandedHods.size === 0) {
          setExpandedHods(new Set([payload.results[0].employee_id]));
        }
      })
      .catch((apiError) => {
        if (active) setTreeError(errorMessage(apiError));
      })
      .finally(() => {
        if (active) setTreeLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeSection, treeRefreshIndex]);

  const filteredEmployees = useMemo(() => {
    const term = normalize(searchTerm);
    if (!term) return employees;

    return employees.filter((employee) =>
      [
        employee.employee_name,
        employee.employee_code,
        employee.role_name,
        employee.designation,
        employee.primary_department_name,
        employee.email,
        employee.phone,
      ]
        .map((value) => normalize(value ?? ''))
        .join(' ')
        .includes(term),
    );
  }, [employees, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredEmployees.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageEmployees = filteredEmployees.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const canManage = Boolean(permissions?.can_manage);
  const filteredTree = useMemo(() => filterHierarchyTree(treeNodes, orgSearchTerm), [treeNodes, orgSearchTerm]);
  const orgStats = useMemo(() => organizationStats(filteredTree), [filteredTree]);
  const masterRows = useMemo(() => flattenHierarchyRows(filteredTree), [filteredTree]);
  const salesRows = useMemo(() => salesHierarchyRows(masterRows, employees), [masterRows, employees]);
  const allFilteredHodIds = useMemo(() => filteredTree.map((hod) => hod.employee_id), [filteredTree]);

  const openEdit = async (employeeId: number) => {
    if (!canManage) return;
    setFormOpen(true);
    setFormLoading(true);
    setFormError(null);
    setFormState(emptyForm);

    try {
      const detail = await employeeHierarchyApi.employee(employeeId);
      setFormState(formFromEmployee(detail));
    } catch (apiError) {
      setFormError(errorMessage(apiError));
    } finally {
      setFormLoading(false);
    }
  };

  const saveEmployee = async () => {
    if (!formState.employeeId) return;
    if (!formState.employeeCode.trim() || !formState.employeeName.trim() || !formState.roleTypeId) {
      setFormError('Employee name, employee code, and role are required.');
      return;
    }

    setSaving(true);
    setFormError(null);

    const payload: EmployeePayload = {
      employee_code: formState.employeeCode.trim(),
      employee_name: formState.employeeName.trim(),
      email: formState.email.trim(),
      phone: formState.phone.trim(),
      designation: formState.designation.trim(),
      role_type_id: formState.roleTypeId,
      primary_department_id: formState.primaryDepartmentId ?? undefined,
      date_of_joining: formState.dateOfJoining || undefined,
      is_active: formState.isActive,
    };

    try {
      await employeeHierarchyApi.updateEmployee(formState.employeeId, payload);
      setFormOpen(false);
      setRefreshIndex((value) => value + 1);
    } catch (apiError) {
      setFormError(errorMessage(apiError));
    } finally {
      setSaving(false);
    }
  };

  const refreshActiveSection = () => {
    if (activeSection === 'organization') {
      setTreeRefreshIndex((value) => value + 1);
      return;
    }

    setRefreshIndex((value) => value + 1);
  };

  const expandAllOrganization = () => {
    setExpandedHods(new Set(allFilteredHodIds));
    setExpandedSubHods(new Set(filteredTree.flatMap((hod) => subHodKeys(hod))));
  };

  const collapseAllOrganization = () => {
    setExpandedHods(new Set());
    setExpandedSubHods(new Set());
  };

  return (
    <>
      <EmployeeHierarchyTheme />
      <div className="employee-hierarchy-page">
        <div className="eh-card eh-header">
          <h1 className="eh-title">Organization Chart</h1>
          <div className="eh-subtitle">
            {canManage
              ? 'Review the reporting chart with designation first, then update employee records when needed.'
              : 'Review the reporting chart with designation first, then employee name.'}
          </div>

          <div className="eh-section-tabs" role="tablist" aria-label="Employee hierarchy sections">
            <button
              className={activeSection === 'employees' ? 'eh-section-tab active' : 'eh-section-tab'}
              onClick={() => setActiveSection('employees')}
              type="button"
            >
              <Users className="eh-tab-icon" />
              Employee Directory
            </button>
            <button
              className={activeSection === 'organization' ? 'eh-section-tab active' : 'eh-section-tab'}
              onClick={() => setActiveSection('organization')}
              type="button"
            >
              <GitBranch className="eh-tab-icon" />
              Organization Chart
            </button>
            <button
              className={activeSection === 'master' ? 'eh-section-tab active' : 'eh-section-tab'}
              onClick={() => setActiveSection('master')}
              type="button"
            >
              <Building2 className="eh-tab-icon" />
              HO Hierarchy Master
            </button>
            <button
              className={activeSection === 'sales' ? 'eh-section-tab active' : 'eh-section-tab'}
              onClick={() => setActiveSection('sales')}
              type="button"
            >
              <UserRound className="eh-tab-icon" />
              Sales Hierarchy
            </button>
          </div>

          <div className="eh-search">
            <div className="eh-search-input">
              <Search className="eh-search-icon" />
              <Input
                value={activeSection === 'employees' ? searchTerm : orgSearchTerm}
                onChange={(event) => {
                  if (activeSection === 'employees') setSearchTerm(event.target.value);
                  else setOrgSearchTerm(event.target.value);
                }}
                placeholder={
                  activeSection !== 'employees'
                    ? 'Search designation, name, code, department...'
                    : 'Search name, code, role, designation, department, email, phone...'
                }
                autoComplete="off"
              />
            </div>
            <button
              className="eh-btn secondary"
              type="button"
              onClick={() => {
                if (activeSection === 'employees') setSearchTerm('');
                else setOrgSearchTerm('');
              }}
            >
              Clear
            </button>
            <button className="eh-btn secondary" type="button" onClick={refreshActiveSection}>
              <RefreshCw className="eh-btn-icon" />
              Refresh
            </button>
          </div>
        </div>

        {activeSection === 'employees' && error && (
          <div className="eh-alert">
            <AlertTriangle className="eh-alert-icon" />
            {error}
          </div>
        )}

        {activeSection === 'employees' && (
          <div className="eh-card eh-table-card">
            <div className="eh-table-meta">
              <span>Total Records: {filteredEmployees.length}</span>
              <span>Page {currentPage} of {totalPages} | {PAGE_SIZE} records per page</span>
            </div>

            <div className="eh-table-wrap">
              <table className="eh-table">
                <thead>
                  <tr>
                    <th>Designation</th>
                    <th>Employee Name</th>
                    <th>Employee Code</th>
                    <th>Role</th>
                    <th>Status</th>
                    {canManage && <th className="eh-action-head">Action</th>}
                  </tr>
                </thead>
                <tbody>
                  {loading && (
                    <tr>
                      <td colSpan={canManage ? 6 : 5}>
                        <div className="eh-empty">Loading employees...</div>
                      </td>
                    </tr>
                  )}
                  {!loading && pageEmployees.length === 0 && (
                    <tr>
                      <td colSpan={canManage ? 6 : 5}>
                        <div className="eh-empty">No employees found.</div>
                      </td>
                    </tr>
                  )}
                  {!loading && pageEmployees.map((employee) => {
                    const editMeta = editButtonMeta(employee.role_type_id);
                    return (
                      <tr key={employee.employee_id} data-empcode={employee.employee_code}>
                        <td>{employee.designation || '-'}</td>
                        <td>{employee.employee_name}</td>
                        <td><span className="eh-code">{employee.employee_code}</span></td>
                        <td>{employee.role_name || '-'}</td>
                        <td>
                          <span className={employee.is_active ? 'eh-status' : 'eh-status inactive'}>
                            {employee.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        {canManage && (
                          <td>
                            <div className="act-cell">
                              <button
                                className={editMeta.className}
                                onClick={() => openEdit(employee.employee_id)}
                                title={editMeta.title}
                                type="button"
                              >
                                {editMeta.label}
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="eh-pagination">
              <button
                className={currentPage <= 1 ? 'eh-page-link disabled' : 'eh-page-link'}
                disabled={currentPage <= 1}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
                type="button"
              >
                Prev
              </button>
              {pageButtons(currentPage, totalPages).map((pageNumber) => (
                <button
                  className={pageNumber === currentPage ? 'eh-page-link active' : 'eh-page-link'}
                  key={pageNumber}
                  onClick={() => setPage(pageNumber)}
                  type="button"
                >
                  {pageNumber}
                </button>
              ))}
              <button
                className={currentPage >= totalPages ? 'eh-page-link disabled' : 'eh-page-link'}
                disabled={currentPage >= totalPages}
                onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
                type="button"
              >
                Next
              </button>
            </div>
          </div>
        )}

        {activeSection === 'organization' && (
          <OrganizationHierarchySection
            expandedHods={expandedHods}
            expandedSubHods={expandedSubHods}
            nodes={filteredTree}
            loading={treeLoading}
            error={treeError}
            stats={orgStats}
            viewMode={organizationView}
            onCollapseAll={collapseAllOrganization}
            onExpandAll={expandAllOrganization}
            onViewModeChange={setOrganizationView}
            onToggleHod={(employeeId) => {
              setExpandedHods((current) => toggleSetValue(current, employeeId));
            }}
            onToggleSubHod={(key) => {
              setExpandedSubHods((current) => toggleSetValue(current, key));
            }}
          />
        )}

        {activeSection === 'master' && (
          <HierarchyMasterSection rows={masterRows} loading={treeLoading} />
        )}

        {activeSection === 'sales' && (
          <SalesHierarchySection rows={salesRows} loading={treeLoading || loading} />
        )}
      </div>

      {formOpen && (
        <div className="hm-modal-overlay open">
          <div className="hm-modal-box">
            <div className="hm-modal-title">
              <span>Edit Employee</span>
              <span className="edit-emp-badge">{formState.roleName}</span>
              <button className="eh-modal-close" onClick={() => setFormOpen(false)} type="button" aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>

            {formLoading ? (
              <div className="eh-modal-loader open">
                <div className="eh-loader-ring" />
                <div className="eh-loader-text">Loading employee details...</div>
              </div>
            ) : (
              <>
                <div className="f2">
                  <div className="fg">
                    <label className="fl">Employee Code *</label>
                    <input
                      className="fi"
                      value={formState.employeeCode}
                      onChange={(event) => setFormState((state) => ({ ...state, employeeCode: event.target.value }))}
                      placeholder="JWPL0001"
                    />
                  </div>
                  <div className="fg">
                    <label className="fl">Full Name *</label>
                    <input
                      className="fi"
                      value={formState.employeeName}
                      onChange={(event) => setFormState((state) => ({ ...state, employeeName: event.target.value }))}
                    />
                  </div>
                </div>

                <div className="f2">
                  <div className="fg">
                    <label className="fl">Designation</label>
                    <input
                      className="fi"
                      value={formState.designation}
                      onChange={(event) => setFormState((state) => ({ ...state, designation: event.target.value }))}
                      placeholder="Manager, Officer..."
                    />
                  </div>
                  <div className="fg">
                    <label className="fl">Role</label>
                    <input className="fi" value={formState.roleName || '-'} readOnly />
                  </div>
                </div>

                {formState.departmentName && (
                  <div className="fg">
                    <label className="fl">Department</label>
                    <input className="fi" value={formState.departmentName} readOnly />
                  </div>
                )}

                {formState.subDepartmentName && (
                  <div className="fg">
                    <label className="fl">Sub-Department</label>
                    <input className="fi" value={formState.subDepartmentName} readOnly />
                  </div>
                )}

                <div className="fg eh-status-row">
                  <label className="fl eh-status-label">Status</label>
                  <label className="eh-check">
                    <input
                      checked={formState.isActive}
                      onChange={(event) => setFormState((state) => ({ ...state, isActive: event.target.checked }))}
                      type="checkbox"
                    />
                    <span>{formState.isActive ? 'Active' : 'Inactive'}</span>
                  </label>
                </div>

                {formError && <div className="eh-inline-error open">{formError}</div>}

                <div className="hm-modal-foot">
                  <button className="eh-btn secondary" onClick={() => setFormOpen(false)} type="button">
                    Cancel
                  </button>
                  <button className="eh-btn" disabled={saving} onClick={saveEmployee} type="button">
                    {saving ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function OrganizationHierarchySection({
  expandedHods,
  expandedSubHods,
  nodes,
  loading,
  error,
  stats,
  viewMode,
  onCollapseAll,
  onExpandAll,
  onViewModeChange,
  onToggleHod,
  onToggleSubHod,
}: {
  expandedHods: Set<number>;
  expandedSubHods: Set<string>;
  nodes: HodNode[];
  loading: boolean;
  error: string | null;
  stats: ReturnType<typeof organizationStats>;
  viewMode: OrganizationViewMode;
  onCollapseAll: () => void;
  onExpandAll: () => void;
  onViewModeChange: (mode: OrganizationViewMode) => void;
  onToggleHod: (employeeId: number) => void;
  onToggleSubHod: (key: string) => void;
}) {
  const flatRows = useMemo(() => flattenHierarchyRows(nodes), [nodes]);

  return (
    <div className="eh-organization-wrap">
      {error && (
        <div className="eh-alert">
          <AlertTriangle className="eh-alert-icon" />
          {error}
        </div>
      )}

      <div className="eh-card eh-org-toolbar">
        <div>
          <div className="eh-org-title">Organization Chart</div>
          <div className="eh-org-subtitle">Interactive · Multi-View</div>
        </div>
        <div className="eh-org-actions">
          <button className="eh-btn secondary" type="button" onClick={onExpandAll} disabled={loading || nodes.length === 0}>
            Expand All
          </button>
          <button className="eh-btn secondary" type="button" onClick={onCollapseAll} disabled={loading || nodes.length === 0}>
            Collapse All
          </button>
        </div>
      </div>

      <div className="eh-org-stats">
        <OrgStat icon={UserRound} label="HODs" value={stats.hods} />
        <OrgStat icon={Building2} label="Departments" value={stats.departments} />
        <OrgStat icon={Users} label="Sub-HODs" value={stats.subHods} />
        <OrgStat icon={GitBranch} label="Executives" value={stats.executives} />
      </div>

      <div className="eh-card eh-view-switcher" role="tablist" aria-label="Organization chart views">
        {organizationViewOptions.map((option) => {
          const active = option.key === viewMode;
          return (
            <button
              className={active ? 'eh-view-btn active' : 'eh-view-btn'}
              key={option.key}
              onClick={() => onViewModeChange(option.key)}
              type="button"
            >
              {option.label}
            </button>
          );
        })}
      </div>

      {loading && (
        <div className="eh-card eh-org-empty">
          <div className="eh-loader-ring" />
          <span>Loading organization hierarchy...</span>
        </div>
      )}

      {!loading && nodes.length === 0 && (
        <div className="eh-card eh-org-empty">
          No hierarchy records found.
        </div>
      )}

      {!loading && nodes.length > 0 && viewMode === 'tree' && (
        <OrganizationTreeCanvas
          expandedHods={expandedHods}
          nodes={nodes}
          onToggleHod={onToggleHod}
        />
      )}

      {false && !loading && nodes.length > 0 && viewMode === 'tree' && (
        <div className="eh-org-list">
          {nodes.map((hod) => {
            const expanded = expandedHods.has(hod.employee_id);
            return (
              <div className={expanded ? 'eh-hod-card expanded' : 'eh-hod-card'} key={hod.employee_id}>
                <button className="eh-hod-header" type="button" onClick={() => onToggleHod(hod.employee_id)}>
                  <div className="eh-hod-left">
                    <span className="eh-hod-arrow">
                      {expanded ? <ChevronDown /> : <ChevronRight />}
                    </span>
                    <span className="eh-hod-avatar">
                      <UserRound />
                    </span>
                    <span className="eh-hod-info">
                      <span className="eh-hod-name">{personDesignation(hod, 'HOD')}</span>
                      <span className="eh-hod-person-name">{hod.employee_name}</span>
                      <span className="eh-hod-code">{hod.employee_code}</span>
                    </span>
                  </div>
                  <span className="eh-hod-pills">
                    <span className="eh-pill">{departmentCount(hod)} Depts</span>
                    <span className="eh-pill">{subHodCount(hod)} Sub-HODs</span>
                    <span className="eh-pill">{executiveCount(hod)} Execs</span>
                    <span className="eh-pill strong">{teamCount(hod)} Team</span>
                  </span>
                </button>

                {expanded && (
                  <div className="eh-hod-body">
                    {hod.departments?.length > 0 && (
                      <div className="eh-dept-strip">
                        {hod.departments.slice(0, 8).map((department) => (
                          <span className="eh-dept-chip" key={`${hod.employee_id}-${department.department_id}`}>
                            {department.department_name}
                          </span>
                        ))}
                        {hod.departments.length > 8 && (
                          <span className="eh-dept-chip muted">+{hod.departments.length - 8} more</span>
                        )}
                      </div>
                    )}

                    {hod.sub_hods.length === 0 && (
                      <div className="eh-empty">No reporting employees are mapped under this HOD.</div>
                    )}

                    {hod.sub_hods.map((subHod, index) => {
                      const key = subHodKey(hod, subHod, index);
                      const subExpanded = expandedSubHods.has(key);
                      const executives = subHod.executives ?? [];
                      const directExecutives = subHod.direct_executives ?? [];
                      const hasSubHod = Boolean(subHod.employee_id);

                      if (!hasSubHod) {
                        return (
                          <DirectExecutivesGroup
                            executives={executives}
                            key={key}
                            title={subHod.sub_department_name || subHod.department_name || 'Direct Executives'}
                          />
                        );
                      }

                      return (
                        <div className="eh-sub-node" key={key}>
                          <button className="eh-sub-header" type="button" onClick={() => onToggleSubHod(key)}>
                            <span className="eh-node-toggle">
                              {subExpanded ? <ChevronDown /> : <ChevronRight />}
                            </span>
                            <span className="eh-node-person">
                              <span className="eh-node-avatar sub">S</span>
                              <span>
                                <span className="eh-node-name">{personDesignation(subHod, 'Sub-HOD')}</span>
                                <span className="eh-node-person-name">{subHod.employee_name}</span>
                                <span className="eh-node-meta">
                                  {subHod.employee_code} · {subHod.department_name || 'No department'}
                                  {subHod.sub_department_name ? ` / ${subHod.sub_department_name}` : ''}
                                </span>
                              </span>
                            </span>
                            <span className="eh-node-count">
                              {executives.length + directExecutives.length} Execs
                            </span>
                          </button>

                          {subExpanded && (
                            <div className="eh-exec-list">
                              {executives.length === 0 && directExecutives.length === 0 && (
                                <div className="eh-empty compact">No executives mapped.</div>
                              )}
                              {executives.slice(0, ORG_PREVIEW_LIMIT).map((executive) => (
                                <ExecutiveRow executive={executive} key={`${key}-exec-${executive.employee_id}`} />
                              ))}
                              {executives.length > ORG_PREVIEW_LIMIT && (
                                <div className="eh-more-row">+{executives.length - ORG_PREVIEW_LIMIT} more executives</div>
                              )}
                              {directExecutives.length > 0 && (
                                <DirectExecutivesGroup
                                  compact
                                  executives={directExecutives}
                                  title="Direct Executives"
                                />
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {!loading && nodes.length > 0 && viewMode === 'table' && (
        <OrganizationTableView rows={flatRows} />
      )}

      {!loading && nodes.length > 0 && viewMode === 'stacked' && (
        <OrganizationStackedView nodes={nodes} />
      )}

      {!loading && nodes.length > 0 && viewMode === 'cards' && (
        <OrganizationCardsView nodes={nodes} />
      )}

      {!loading && nodes.length > 0 && viewMode === 'grid' && (
        <OrganizationGridView nodes={nodes} />
      )}
    </div>
  );
}

function OrgStat({ icon: Icon, label, value }: { icon: typeof Users; label: string; value: number }) {
  return (
    <div className="eh-card eh-org-stat">
      <span className="eh-org-stat-icon"><Icon /></span>
      <span>
        <span className="eh-org-stat-value">{value}</span>
        <span className="eh-org-stat-label">{label}</span>
      </span>
    </div>
  );
}

function OrganizationTreeCanvas({
  expandedHods,
  nodes,
  onToggleHod,
}: {
  expandedHods: Set<number>;
  nodes: HodNode[];
  onToggleHod: (employeeId: number) => void;
}) {
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(() => new Set());
  const outerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const employees = nodes.reduce((total, hod) => total + teamCount(hod), 0);
  const toggleNode = (key: string) => setExpandedNodes((current) => toggleSetValue(current, key));

  useLayoutEffect(() => {
    const draw = () => drawOrgTreeLines(outerRef.current, canvasRef.current, svgRef.current);
    draw();
    const frame = window.requestAnimationFrame(draw);
    window.addEventListener('resize', draw);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', draw);
    };
  }, [nodes, expandedHods, expandedNodes]);

  return (
    <div className="v1-outer cc-v1-outer" ref={outerRef}>
      <svg className="v1-svg" ref={svgRef} xmlns="http://www.w3.org/2000/svg" />
      <div className="v1-canvas" ref={canvasRef}>
        <div className="branch owner" data-node-id="owner" data-parent-id="">
          <OrgTreeNodeCard
            color="#d97706"
            id="owner"
            metrics={[
              { label: 'HODs', value: nodes.length },
              { label: 'Employees', value: employees },
            ]}
            title="Director"
            type="owner"
          />
          <div className="children-row">
            {nodes.map((hod) => (
              <div
                className="branch"
                data-node-id={`hod-${hod.employee_id}`}
                data-parent-id="owner"
                key={`tree-hod-${hod.employee_id}`}
              >
                <OrgTreeNodeCard
                  color="#2563eb"
                  expanded={expandedHods.has(hod.employee_id)}
                  id={`hod-${hod.employee_id}`}
                  metrics={[
                    { label: 'Depts', value: departmentCount(hod) },
                    { label: 'Team', value: teamCount(hod) },
                  ]}
                  subtitle={hod.employee_name}
                  title={personDesignation(hod, 'HOD')}
                  type="hod"
                  onToggle={() => onToggleHod(hod.employee_id)}
                />
                {expandedHods.has(hod.employee_id) && hod.departments.length > 0 && (
                  <div className="children-row">
                    {hod.departments.map((department, departmentIndex) => {
                      const deptKey = `dept-${hod.employee_id}-${department.department_id || departmentIndex}`;
                      const relatedSubHods = hod.sub_hods.filter(
                        (subHod) =>
                          subHod.department_id === department.department_id ||
                          subHod.department_name === department.department_name,
                      );
                      return (
                        <div className="branch" data-node-id={deptKey} data-parent-id={`hod-${hod.employee_id}`} key={deptKey}>
                          <OrgTreeNodeCard
                            color="#0f766e"
                            expanded={expandedNodes.has(deptKey)}
                            id={deptKey}
                            metrics={[{ label: 'Sub-Depts', value: relatedSubHods.length }]}
                            title={department.department_name}
                            type="dept"
                            onToggle={relatedSubHods.length ? () => toggleNode(deptKey) : undefined}
                          />
                          {expandedNodes.has(deptKey) && relatedSubHods.length > 0 && (
                            <div className="children-row">
                              {relatedSubHods.map((subHod, subIndex) => {
                                const subKey = `sd-${hod.employee_id}-${subHod.employee_id || 'direct'}-${subIndex}`;
                                const executives = [...(subHod.executives ?? []), ...(subHod.direct_executives ?? [])];
                                return (
                                  <div className="branch" data-node-id={subKey} data-parent-id={deptKey} key={subKey}>
                                    <OrgTreeNodeCard
                                      color={subHod.employee_id ? '#d97706' : '#64748b'}
                                      expanded={expandedNodes.has(subKey)}
                                      id={subKey}
                                      metrics={[{ label: 'Execs', value: executives.length }]}
                                      subtitle={subHod.employee_id ? subHod.employee_name : subHod.sub_department_name || 'Direct Executives'}
                                      title={subHod.employee_id ? personDesignation(subHod, 'Sub-HOD') : 'Direct to HOD'}
                                      type={subHod.employee_id ? 'subhod' : 'subdept'}
                                      onToggle={executives.length ? () => toggleNode(subKey) : undefined}
                                    />
                                    {expandedNodes.has(subKey) && executives.length > 0 && (
                                      <div className="children-row">
                                        {executives.map((executive) => (
                                          <div
                                            className="branch"
                                            data-node-id={`exec-${subKey}-${executive.employee_id}`}
                                            data-parent-id={subKey}
                                            key={`exec-${subKey}-${executive.employee_id}`}
                                          >
                                            <OrgTreeNodeCard
                                              color="#16a34a"
                                              id={`exec-${executive.employee_id}`}
                                              subtitle={executive.employee_name}
                                              title={personDesignation(executive, 'Executive')}
                                              type="exec"
                                            />
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="v1-drag-hint">Drag to pan</div>
    </div>
  );
}

function OrgTreeNodeCard({
  color,
  expanded = false,
  id,
  metrics = [],
  onToggle,
  subtitle,
  title,
  type,
}: {
  color: string;
  expanded?: boolean;
  id: string;
  metrics?: Array<{ label: string; value: number }>;
  onToggle?: () => void;
  subtitle?: string;
  title: string;
  type: 'owner' | 'hod' | 'dept' | 'subdept' | 'subhod' | 'exec';
}) {
  return (
    <div className={`node-card nc-${type}`} data-node-id={id} style={{ '--nc': color } as CSSProperties}>
      <button className="nc-info-btn" type="button" aria-label={title}>i</button>
      <div className="nc-card-inner">
        <div className="nc-name">{title}</div>
        {subtitle && <div className="nc-subtitle">{subtitle}</div>}
        {metrics.length > 0 && (
          <div className="nc-stats">
            {metrics.map((metric, index) => (
              <span className="nc-stat" key={`${metric.label}-${index}`}>
                <strong>{metric.value}</strong>
                <span>{metric.label}</span>
              </span>
            ))}
          </div>
        )}
      </div>
      {onToggle && (
        <button className={expanded ? 'nc-expand-btn nc-exp' : 'nc-expand-btn'} onClick={onToggle} type="button">
          {expanded ? 'Collapse' : 'Expand'}
        </button>
      )}
    </div>
  );
}

function drawOrgTreeLines(
  outer: HTMLDivElement | null,
  canvas: HTMLDivElement | null,
  svg: SVGSVGElement | null,
) {
  if (!outer || !canvas || !svg) return;

  svg.setAttribute('width', String(canvas.scrollWidth));
  svg.setAttribute('height', String(canvas.scrollHeight));
  while (svg.firstChild) svg.removeChild(svg.firstChild);

  const outerRect = outer.getBoundingClientRect();
  const scrollLeft = outer.scrollLeft;
  const scrollTop = outer.scrollTop;
  const ns = 'http://www.w3.org/2000/svg';

  canvas.querySelectorAll<HTMLElement>('.children-row').forEach((row) => {
    const children = Array.from(row.querySelectorAll<HTMLElement>(':scope > .branch > .node-card'));
    if (children.length < 2) return;

    const first = children[0].getBoundingClientRect();
    const last = children[children.length - 1].getBoundingClientRect();
    const y = first.top - outerRect.top + scrollTop - 22;
    const x1 = first.left - outerRect.left + scrollLeft + first.width / 2;
    const x2 = last.left - outerRect.left + scrollLeft + last.width / 2;
    const line = document.createElementNS(ns, 'line');
    line.setAttribute('x1', String(x1));
    line.setAttribute('y1', String(y));
    line.setAttribute('x2', String(x2));
    line.setAttribute('y2', String(y));
    line.setAttribute('stroke', 'rgba(100,116,139,.22)');
    line.setAttribute('stroke-width', '1.5');
    svg.appendChild(line);
  });

  canvas.querySelectorAll<HTMLElement>('.branch[data-parent-id]').forEach((branch) => {
    const parentId = branch.getAttribute('data-parent-id');
    if (!parentId) return;

    const parentBranch = canvas.querySelector<HTMLElement>(`.branch[data-node-id="${cssEscape(parentId)}"]`);
    if (!parentBranch) return;

    const parentCard = parentBranch.querySelector<HTMLElement>(':scope > .node-card');
    const childCard = branch.querySelector<HTMLElement>(':scope > .node-card');
    if (!parentCard || !childCard) return;

    const parentRect = parentCard.getBoundingClientRect();
    const childRect = childCard.getBoundingClientRect();
    const x1 = parentRect.left - outerRect.left + scrollLeft + parentRect.width / 2;
    const y1 = parentRect.top - outerRect.top + scrollTop + parentRect.height;
    const x2 = childRect.left - outerRect.left + scrollLeft + childRect.width / 2;
    const y2 = childRect.top - outerRect.top + scrollTop;
    if (y2 < y1 + 4) return;

    const midY = (y1 + y2) / 2;
    const isOwner = parentId === 'owner';
    const nodeColor = getComputedStyle(childCard).getPropertyValue('--nc').trim() || '#64748b';
    const stroke = isOwner ? 'rgba(217,119,6,.55)' : `${nodeColor}90`;
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', `M${x1},${y1} C${x1},${midY} ${x2},${midY} ${x2},${y2}`);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', stroke);
    path.setAttribute('stroke-width', '2');
    svg.appendChild(path);

    const dot = document.createElementNS(ns, 'circle');
    dot.setAttribute('cx', String(x2));
    dot.setAttribute('cy', String(y2));
    dot.setAttribute('r', '3.5');
    dot.setAttribute('fill', isOwner ? '#d97706' : stroke);
    svg.appendChild(dot);
  });
}

function cssEscape(value: string) {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function JsapCell({
  code,
  color,
  name,
  role,
}: {
  code?: string;
  color: string;
  name: string;
  role: string;
}) {
  return (
    <div className="cell" style={{ '--cell': color } as CSSProperties}>
      <div className="cell-row">
        <span className="cell-num">{role.slice(0, 1)}</span>
        <span className="cell-main">
          <span className="cell-name">{name || '-'}</span>
          <span className="cell-role">{role}</span>
          {code && <span className="cell-code">{code}</span>}
        </span>
      </div>
    </div>
  );
}

function OrganizationTableView({ rows }: { rows: FlatHierarchyRow[] }) {
  const hodGroups = groupRowsByHod(rows);

  return (
    <div className="main-card">
      <div className="table-wrap">
        <table className="jsap-table">
          <thead>
            <tr>
              <th>HOD</th>
              <th>Department</th>
              <th>Sub-Department</th>
              <th>Sub-HOD</th>
              <th>Executives</th>
              <th>Team</th>
            </tr>
          </thead>
          <tbody>
            {hodGroups.map((group) => (
              <tr key={`table-${group.hodCode || group.hodName}`}>
                <td>
                  <JsapCell color="#2563eb" name={group.hodName} role={group.hodDesignation} code={group.hodCode} />
                </td>
                <td>
                  <div className="cell-stack">
                    {uniqueValues(group.rows.map((row) => row.department)).map((department) => (
                      <JsapCell color="#16a34a" key={department} name={department} role="Department" />
                    ))}
                  </div>
                </td>
                <td>
                  <div className="cell-stack">
                    {uniqueValues(group.rows.map((row) => row.subDepartment)).map((subDepartment) => (
                      <JsapCell color="#d97706" key={subDepartment} name={subDepartment} role="Sub-Dept" />
                    ))}
                  </div>
                </td>
                <td>
                  <div className="cell-stack">
                    {uniqueBy(group.rows, (row) => row.subHodCode || `${row.subHodName}-${row.subDepartment}`)
                      .filter((row) => row.subHodName !== '-')
                      .map((row) => (
                        <JsapCell color="#9333ea" key={`${row.subHodCode}-${row.subDepartment}`} name={row.subHodName} role={row.subHodDesignation} code={row.subHodCode} />
                      ))}
                  </div>
                </td>
                <td>
                  <div className="cell-stack">
                    {group.rows.filter((row) => row.executiveName !== '-').slice(0, 8).map((row) => (
                      <JsapCell color="#0891b2" key={`${row.id}-exec`} name={row.executiveName} role={row.executiveDesignation} code={row.executiveCode} />
                    ))}
                    {group.rows.filter((row) => row.executiveName !== '-').length > 8 && (
                      <div className="cell-empty">+{group.rows.filter((row) => row.executiveName !== '-').length - 8} more</div>
                    )}
                  </div>
                </td>
                <td>
                  <div className="cell-count-box">
                    <span className="count-num">{group.rows.filter((row) => row.executiveName !== '-').length}</span>
                    <span className="count-label">Employees</span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function OrganizationStackedView({ nodes }: { nodes: HodNode[] }) {
  const [openHods, setOpenHods] = useState<Set<number>>(() => new Set());

  return (
    <div className="v3-list">
      {nodes.map((hod) => {
        const open = openHods.has(hod.employee_id);
        return (
          <div className={open ? 'hod-section hod-exp' : 'hod-section'} key={`stack-${hod.employee_id}`}>
            <button className="hs-header" onClick={() => setOpenHods((current) => toggleSetValue(current, hod.employee_id))} type="button">
              <div className="hs-left">
                <span className="hs-arrow">{open ? '⌄' : '›'}</span>
                <span className="hs-avatar">H</span>
                <span className="hs-info">
                  <span className="hs-name">{personDesignation(hod, 'HOD')}</span>
                  <span className="hs-code">{hod.employee_name} {hod.employee_code ? `- ${hod.employee_code}` : ''}</span>
                </span>
              </div>
              <div className="hs-pills">
                <span className="hs-pill">{departmentCount(hod)} Depts</span>
                <span className="hs-pill">{subHodCount(hod)} Sub-HODs</span>
                <span className="hs-pill">{executiveCount(hod)} Execs</span>
                <span className="hs-pill hs-pill-total">{teamCount(hod)} Team</span>
              </div>
            </button>
            {open && (
              <div className="hs-body">
                <OrganizationGridView nodes={[hod]} compact />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function OrganizationCardsView({ nodes }: { nodes: HodNode[] }) {
  const [selectedHod, setSelectedHod] = useState<HodNode | null>(null);

  if (selectedHod) {
    return (
      <div>
        <div className="tree-hdr">
          <button className="btn-back" onClick={() => setSelectedHod(null)} type="button">Back to All HODs</button>
          <div className="thi-wrap">
            <span className="thi-av">H</span>
            <span>
              <span className="thi-name">{personDesignation(selectedHod, 'HOD')}</span>
              <span className="thi-meta">{selectedHod.employee_name} - {departmentCount(selectedHod)} Depts - {teamCount(selectedHod)} Team</span>
            </span>
          </div>
        </div>
        <div className="tree-container">
          <OrganizationGridView nodes={[selectedHod]} compact />
        </div>
      </div>
    );
  }

  return (
    <div className="hc-grid">
      {nodes.map((hod) => (
        <button className="hc-card" key={`card-${hod.employee_id}`} onClick={() => setSelectedHod(hod)} type="button">
          <div className="hc-color-bar" />
          <div className="hc-body">
            <div className="hc-top">
              <span className="hc-avatar">H</span>
              <span className="hc-info">
                <span className="hc-name">{personDesignation(hod, 'HOD')}</span>
                <span className="hc-code">{hod.employee_name} {hod.employee_code ? `(${hod.employee_code})` : ''}</span>
              </span>
            </div>
            <div className="hc-stats">
              <span className="hc-stat"><strong className="hc-stat-num">{departmentCount(hod)}</strong><span className="hc-stat-lbl">Depts</span></span>
              <span className="hc-stat"><strong className="hc-stat-num">{subHodCount(hod)}</strong><span className="hc-stat-lbl">Sub-HODs</span></span>
              <span className="hc-stat"><strong className="hc-stat-num">{executiveCount(hod)}</strong><span className="hc-stat-lbl">Execs</span></span>
              <span className="hc-stat hc-stat-total"><strong className="hc-stat-num">{teamCount(hod)}</strong><span className="hc-stat-lbl">Team</span></span>
            </div>
            <div className="hc-footer">View Org Tree ›</div>
          </div>
        </button>
      ))}
    </div>
  );
}

function OrganizationGridView({ nodes, compact = false }: { nodes: HodNode[]; compact?: boolean }) {
  return (
    <div className={compact ? 'hc5-grid compact' : 'hc5-grid'}>
      {nodes.map((hod) => (
        <div className="hc5-card" key={`grid-${hod.employee_id}`}>
          <div className="hc5-header">
            <div className="hc5-top">
              <span className="hc5-av">H</span>
              <span className="hc5-info">
                <span className="hc5-name">{personDesignation(hod, 'HOD')}</span>
                <span className="hc5-code">{hod.employee_name}</span>
              </span>
            </div>
            <div className="hc5-stats">
              <span className="hc5-stat"><strong className="hc5-stat-n">{departmentCount(hod)}</strong><span className="hc5-stat-l">Depts</span></span>
              <span className="hc5-stat"><strong className="hc5-stat-n">{subHodCount(hod)}</strong><span className="hc5-stat-l">Sub-HODs</span></span>
              <span className="hc5-stat"><strong className="hc5-stat-n">{executiveCount(hod)}</strong><span className="hc5-stat-l">Execs</span></span>
              <span className="hc5-stat"><strong className="hc5-stat-n">{teamCount(hod)}</strong><span className="hc5-stat-l">Team</span></span>
            </div>
          </div>
          <div className="hc5-tree">
            {hod.departments.map((department, departmentIndex) => {
              const subHods = hod.sub_hods.filter(
                (subHod) =>
                  subHod.department_id === department.department_id ||
                  subHod.department_name === department.department_name,
              );
              return (
                <div className="tr-item" key={`${hod.employee_id}-${department.department_id || departmentIndex}`}>
                  <div className="tr-node tr-dept">
                    <span className="tr-name">{department.department_name}</span>
                    <span className="tr-tag">Dept</span>
                    <span className="tr-count">{subHods.length}</span>
                  </div>
                  <div className="tr-children">
                    {subHods.map((subHod, index) => {
                      const executives = [...(subHod.executives ?? []), ...(subHod.direct_executives ?? [])];
                      return (
                        <div className="tr-item" key={`${subHod.employee_id || 'direct'}-${index}`}>
                          <div className={subHod.employee_id ? 'tr-node tr-subhod' : 'tr-node tr-subdept'}>
                            <span className="tr-name">{subHod.employee_id ? personDesignation(subHod, 'Sub-HOD') : 'Direct to HOD'}</span>
                            <span className="tr-tag">{subHod.employee_id ? subHod.employee_name : subHod.sub_department_name || 'Direct'}</span>
                            <span className="tr-count">{executives.length}</span>
                          </div>
                          <div className="tr-children">
                            {executives.slice(0, compact ? 4 : 8).map((executive) => (
                              <div className="tr-node tr-exec" key={executive.employee_id}>
                                <span className="tr-name">{personDesignation(executive, 'Executive')}</span>
                                <span className="tr-code">{executive.employee_name}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function DirectExecutivesGroup({
  compact = false,
  executives,
  title,
}: {
  compact?: boolean;
  executives: ExecutiveNode[];
  title: string;
}) {
  return (
    <div className={compact ? 'eh-direct-group compact' : 'eh-direct-group'}>
      <div className="eh-direct-label">{title}</div>
      {executives.length === 0 && <div className="eh-empty compact">No executives mapped.</div>}
      {executives.slice(0, ORG_PREVIEW_LIMIT).map((executive) => (
        <ExecutiveRow executive={executive} key={`${title}-${executive.employee_id}`} />
      ))}
      {executives.length > ORG_PREVIEW_LIMIT && (
        <div className="eh-more-row">+{executives.length - ORG_PREVIEW_LIMIT} more executives</div>
      )}
    </div>
  );
}

function ExecutiveRow({ executive }: { executive: ExecutiveNode }) {
  return (
    <div className="eh-exec-row">
      <span className="eh-node-avatar exec">E</span>
      <span>
        <span className="eh-node-name">{personDesignation(executive, 'Executive')}</span>
        <span className="eh-node-person-name">{executive.employee_name}</span>
        <span className="eh-node-meta">
          {executive.employee_code}
          {executive.designation ? ` · ${executive.designation}` : ''}
        </span>
      </span>
    </div>
  );
}

type FlatHierarchyRow = {
  id: string;
  hodDesignation: string;
  hodName: string;
  hodCode: string;
  department: string;
  subDepartment: string;
  subHodDesignation: string;
  subHodName: string;
  subHodCode: string;
  executiveDesignation: string;
  executiveName: string;
  executiveCode: string;
};

function HierarchyMasterSection({ rows, loading }: { rows: FlatHierarchyRow[]; loading: boolean }) {
  return (
    <div className="eh-card eh-table-card">
      <div className="eh-table-meta">
        <span>HO Hierarchy Master</span>
        <span>{rows.length} mapped reporting rows</span>
      </div>
      <div className="eh-master-note">
        Mirrors the JSAPNEW hierarchy master grid: HOD, department, Sub-HOD, and executive mapping with designation first.
      </div>
      <div className="eh-table-wrap">
        <table className="eh-table eh-master-table">
          <thead>
            <tr>
              <th>HOD Designation</th>
              <th>HOD Name</th>
              <th>Department</th>
              <th>Sub-Department</th>
              <th>Sub-HOD Designation</th>
              <th>Sub-HOD Name</th>
              <th>Executive Designation</th>
              <th>Executive Name</th>
              <th>Codes</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={9}><div className="eh-empty">Loading HO hierarchy master...</div></td>
              </tr>
            )}
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={9}><div className="eh-empty">No hierarchy master rows found.</div></td>
              </tr>
            )}
            {!loading && rows.map((row) => (
              <tr key={row.id}>
                <td>{row.hodDesignation}</td>
                <td>{row.hodName}</td>
                <td>{row.department}</td>
                <td>{row.subDepartment}</td>
                <td>{row.subHodDesignation}</td>
                <td>{row.subHodName}</td>
                <td>{row.executiveDesignation}</td>
                <td>{row.executiveName}</td>
                <td>
                  <span className="eh-code">{[row.hodCode, row.subHodCode, row.executiveCode].filter(Boolean).join(' / ') || '-'}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SalesHierarchySection({ rows, loading }: { rows: FlatHierarchyRow[]; loading: boolean }) {
  const designations = salesDesignationSummary(rows);

  return (
    <div className="eh-organization-wrap">
      <div className="eh-org-stats">
        <OrgStat icon={UserRound} label="Sales Designations" value={designations.length} />
        <OrgStat icon={Users} label="Sales Employees" value={rows.length} />
        <OrgStat icon={Building2} label="Departments" value={new Set(rows.map((row) => row.department)).size} />
        <OrgStat icon={GitBranch} label="Groups" value={new Set(rows.map((row) => row.subDepartment)).size} />
      </div>
      <div className="eh-card eh-table-card">
        <div className="eh-table-meta">
          <span>Sales Hierarchy</span>
          <span>Derived from current organization chart data</span>
        </div>
        <div className="eh-master-note">
          JSAPNEW has a dedicated Sales Hierarchy page. This view keeps the same designation-first table shape using the hierarchy data currently exposed here.
        </div>
        <div className="eh-table-wrap">
          <table className="eh-table">
            <thead>
              <tr>
                <th>Designation</th>
                <th>Employee Name</th>
                <th>Employee Code</th>
                <th>HOD</th>
                <th>Department</th>
                <th>Group / Sub-Department</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={6}><div className="eh-empty">Loading sales hierarchy...</div></td>
                </tr>
              )}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={6}><div className="eh-empty">No sales hierarchy rows found in the current data.</div></td>
                </tr>
              )}
              {!loading && rows.map((row) => (
                <tr key={`sales-${row.id}`}>
                  <td>{row.executiveDesignation}</td>
                  <td>{row.executiveName}</td>
                  <td><span className="eh-code">{row.executiveCode}</span></td>
                  <td>{row.hodDesignation} - {row.hodName}</td>
                  <td>{row.department}</td>
                  <td>{row.subDepartment}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function EmployeeHierarchyTheme() {
  return (
    <style>{`
      .employee-hierarchy-page {
        min-height: calc(100vh - 8rem);
        background: hsl(var(--background));
        color: hsl(var(--foreground));
      }

      .eh-card {
        background: hsl(var(--card));
        border: 1px solid hsl(var(--border));
        border-radius: 8px;
        box-shadow: 0 8px 24px rgba(15, 23, 42, .06);
      }

      .eh-header {
        padding: 20px 22px;
        margin-bottom: 16px;
      }

      .eh-title {
        font-size: 24px;
        font-weight: 800;
        margin: 0;
      }

      .eh-subtitle {
        color: hsl(var(--muted-foreground));
        font-size: 13px;
        margin-top: 4px;
      }

      .eh-section-tabs {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 4px;
        padding: 4px;
        margin-top: 16px;
        background: hsl(var(--muted) / .55);
        border: 1px solid hsl(var(--border));
        border-radius: 8px;
      }

      .eh-section-tab {
        min-height: 36px;
        border: 0;
        border-radius: 6px;
        background: transparent;
        color: hsl(var(--muted-foreground));
        padding: 0 12px;
        font-size: 13px;
        font-weight: 800;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        cursor: pointer;
      }

      .eh-section-tab.active {
        background: hsl(var(--card));
        color: hsl(var(--foreground));
        box-shadow: 0 1px 3px rgba(15, 23, 42, .08);
      }

      .eh-tab-icon {
        width: 14px;
        height: 14px;
      }

      .eh-search {
        display: flex;
        gap: 10px;
        margin-top: 16px;
        flex-wrap: wrap;
      }

      .eh-search-input {
        position: relative;
        flex: 1;
        min-width: 260px;
      }

      .eh-search-input input {
        padding-left: 38px;
      }

      .eh-search-icon {
        position: absolute;
        left: 14px;
        top: 50%;
        height: 15px;
        width: 15px;
        color: hsl(var(--muted-foreground));
        transform: translateY(-50%);
        z-index: 1;
      }

      .eh-btn {
        border: 0;
        border-radius: 8px;
        background: hsl(var(--primary));
        color: hsl(var(--primary-foreground));
        padding: 10px 16px;
        font-weight: 700;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
      }

      .eh-btn.secondary {
        background: hsl(var(--secondary));
        color: hsl(var(--secondary-foreground));
        border: 1px solid hsl(var(--border));
      }

      .eh-btn:disabled {
        opacity: .55;
        cursor: not-allowed;
      }

      .eh-btn-icon,
      .eh-alert-icon {
        width: 14px;
        height: 14px;
      }

      .eh-alert {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 14px 16px;
        border-radius: 8px;
        margin-bottom: 16px;
        font-weight: 600;
        background: hsl(var(--destructive) / .08);
        color: hsl(var(--destructive));
        border: 1px solid hsl(var(--destructive) / .25);
      }

      .eh-table-card {
        overflow: hidden;
      }

      .eh-table-meta {
        display: flex;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        padding: 14px 18px;
        border-bottom: 1px solid hsl(var(--border));
        color: hsl(var(--muted-foreground));
        font-size: 13px;
        font-weight: 700;
      }

      .eh-master-note {
        padding: 12px 18px;
        border-bottom: 1px solid hsl(var(--border));
        color: hsl(var(--muted-foreground));
        background: hsl(var(--muted) / .25);
        font-size: 13px;
        font-weight: 700;
      }

      .eh-table-wrap {
        overflow-x: auto;
      }

      .eh-table {
        width: 100%;
        min-width: 820px;
        border-collapse: collapse;
      }

      .eh-master-table {
        min-width: 1180px;
      }

      .eh-table th,
      .eh-table td {
        text-align: left;
        padding: 12px 14px;
        border-bottom: 1px solid hsl(var(--border));
        vertical-align: middle;
        font-size: 14px;
      }

      .eh-table th {
        background: hsl(var(--muted) / .6);
        color: hsl(var(--muted-foreground));
        font-size: 12px;
        text-transform: uppercase;
        letter-spacing: 0;
        font-weight: 800;
      }

      .eh-table tbody tr:hover td {
        background: hsl(var(--muted) / .42);
      }

      .eh-action-head {
        width: 110px;
      }

      .eh-code {
        display: inline-block;
        font-family: Consolas, ui-monospace, monospace;
        background: hsl(var(--muted));
        color: hsl(var(--foreground));
        border-radius: 6px;
        padding: 2px 7px;
        font-size: 12px;
        font-weight: 700;
      }

      .eh-status {
        border-radius: 999px;
        padding: 3px 9px;
        font-size: 12px;
        font-weight: 800;
        background: #dcfce7;
        color: #166534;
      }

      .eh-status.inactive {
        background: #fee2e2;
        color: #991b1b;
      }

      .eh-empty {
        color: hsl(var(--muted-foreground));
        padding: 14px;
        background: hsl(var(--card));
        border: 1px dashed hsl(var(--border));
        border-radius: 8px;
      }

      .act-cell {
        display: flex;
        gap: 3px;
        align-items: center;
      }

      .btn-icon {
        width: 34px;
        height: 34px;
        border-radius: 8px;
        border: 1px solid hsl(var(--border));
        background: hsl(var(--card));
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 12px;
        font-weight: 800;
        cursor: pointer;
        transition: all .15s ease;
      }

      .btn-edit-hod {
        color: hsl(var(--primary));
        background: hsl(var(--primary) / .08);
        border-color: hsl(var(--primary) / .22);
      }

      .btn-edit-sub {
        color: #0f766e;
        background: rgba(13, 148, 136, .08);
        border-color: rgba(13, 148, 136, .24);
      }

      .btn-edit-exec {
        color: #7c3aed;
        background: rgba(124, 58, 237, .08);
        border-color: rgba(124, 58, 237, .24);
      }

      .btn-icon:hover {
        background: hsl(var(--muted));
      }

      .eh-pagination {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        flex-wrap: wrap;
        padding: 16px 18px;
        border-top: 1px solid hsl(var(--border));
      }

      .eh-page-link {
        min-width: 38px;
        height: 36px;
        padding: 0 12px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border: 1px solid hsl(var(--border));
        color: hsl(var(--foreground));
        background: hsl(var(--card));
        border-radius: 8px;
        font-weight: 800;
        cursor: pointer;
      }

      .eh-page-link.active {
        background: hsl(var(--primary));
        border-color: hsl(var(--primary));
        color: hsl(var(--primary-foreground));
      }

      .eh-page-link.disabled {
        opacity: .45;
        pointer-events: none;
      }

      .eh-organization-wrap {
        display: grid;
        gap: 14px;
      }

      .eh-org-toolbar {
        padding: 16px 18px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 14px;
      }

      .eh-org-title {
        font-size: 18px;
        font-weight: 800;
      }

      .eh-org-subtitle {
        margin-top: 3px;
        color: hsl(var(--muted-foreground));
        font-size: 13px;
      }

      .eh-org-actions {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
        justify-content: flex-end;
      }

      .eh-org-stats {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 12px;
      }

      .eh-view-switcher {
        padding: 8px;
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }

      .eh-view-btn {
        min-height: 34px;
        border: 1px solid hsl(var(--border));
        background: hsl(var(--card));
        color: hsl(var(--muted-foreground));
        border-radius: 8px;
        padding: 0 12px;
        font-size: 12px;
        font-weight: 900;
        cursor: pointer;
      }

      .eh-view-btn.active {
        background: hsl(var(--primary));
        border-color: hsl(var(--primary));
        color: hsl(var(--primary-foreground));
      }

      .eh-org-stat {
        min-height: 82px;
        padding: 14px;
        display: flex;
        align-items: center;
        gap: 12px;
      }

      .eh-org-stat-icon {
        width: 38px;
        height: 38px;
        border-radius: 8px;
        background: hsl(var(--primary) / .1);
        color: hsl(var(--primary));
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }

      .eh-org-stat-icon svg {
        width: 18px;
        height: 18px;
      }

      .eh-org-stat-value,
      .eh-org-stat-label {
        display: block;
      }

      .eh-org-stat-value {
        font-size: 22px;
        line-height: 1;
        font-weight: 800;
      }

      .eh-org-stat-label {
        margin-top: 3px;
        font-size: 12px;
        font-weight: 800;
        color: hsl(var(--muted-foreground));
        text-transform: uppercase;
        letter-spacing: 0;
      }

      .eh-org-empty {
        min-height: 148px;
        padding: 22px;
        color: hsl(var(--muted-foreground));
        font-size: 14px;
        font-weight: 700;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 12px;
      }

      .eh-org-list {
        display: grid;
        gap: 12px;
      }

      .cc-v1-outer {
        position: relative;
        min-height: 560px;
        overflow: auto;
        background: #fff;
        border: 2px solid #cbd5e1;
        border-radius: 14px;
        box-shadow: 0 2px 8px rgba(0,0,0,.06);
      }

      .v1-svg {
        position: absolute;
        inset: 0;
        z-index: 0;
        overflow: visible;
        pointer-events: none;
      }

      .v1-canvas {
        position: relative;
        z-index: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: 40px 60px 80px;
        min-width: max-content;
      }

      .branch {
        display: flex;
        flex-direction: column;
        align-items: center;
      }

      .children-row {
        display: flex;
        flex-direction: row;
        justify-content: center;
        padding-top: 52px;
      }

      .children-row > .branch {
        padding: 0 10px;
      }

      .node-card {
        position: relative;
        border-radius: 14px;
        cursor: pointer;
        transition: all .22s;
        user-select: none;
        overflow: hidden;
        border-left: 4px solid var(--nc, #2563eb);
        border-top: 1.5px solid;
        border-right: 1.5px solid;
        border-bottom: 1.5px solid;
        box-shadow: 0 2px 8px rgba(0,0,0,.08);
      }

      .node-card:hover {
        transform: translateY(-5px);
        box-shadow: 0 10px 28px rgba(0,0,0,.14);
      }

      .nc-owner {
        width: 220px;
        background: #fef9c3;
        border-color: #f59e0b;
        border-left-color: #d97706;
        box-shadow: 0 3px 14px rgba(245,158,11,.2);
      }

      .nc-hod {
        width: 185px;
        background: #dbeafe;
        border-color: #3b82f6;
        border-left-color: #2563eb;
      }

      .nc-dept {
        width: 165px;
        background: #bbf7d0;
        border-color: #22c55e;
        border-left-color: #16a34a;
      }

      .nc-subdept {
        width: 155px;
        background: #fde68a;
        border-color: #f59e0b;
        border-left-color: #d97706;
      }

      .nc-subhod {
        width: 155px;
        background: #ede9fe;
        border-color: #a855f7;
        border-left-color: #9333ea;
      }

      .nc-exec {
        width: 142px;
        background: #cffafe;
        border-color: #22d3ee;
        border-left-color: #0891b2;
      }

      .nc-info-btn {
        position: absolute;
        top: 8px;
        right: 8px;
        width: 22px;
        height: 22px;
        border-radius: 50%;
        border: 1.5px solid rgba(0,0,0,.15);
        background: rgba(255,255,255,.7);
        color: #334155;
        font-size: 11px;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 3;
      }

      .nc-card-inner {
        padding: 13px 12px 10px 14px;
      }

      .nc-name {
        font-size: 14px;
        font-weight: 900;
        color: #0f172a;
        line-height: 1.2;
        margin-bottom: 6px;
        word-break: break-word;
      }

      .nc-owner .nc-name {
        font-size: 16px;
        color: #78350f;
      }

      .nc-hod .nc-name {
        font-size: 15px;
        color: #1e3a8a;
      }

      .nc-dept .nc-name,
      .nc-subdept .nc-name,
      .nc-subhod .nc-name {
        font-size: 13px;
      }

      .nc-exec .nc-name {
        font-size: 12px;
        color: #164e63;
      }

      .nc-subtitle {
        margin: -2px 0 6px;
        color: #334155;
        font-size: 11px;
        font-weight: 800;
      }

      .nc-stats {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
        margin-bottom: 6px;
      }

      .nc-stat {
        display: flex;
        align-items: center;
        gap: 3px;
        font-size: 11px;
        font-weight: 700;
        color: var(--nc, #2563eb);
      }

      .nc-stat strong {
        font-weight: 800;
      }

      .nc-stat span {
        color: #334155;
        font-size: 10px;
      }

      .nc-expand-btn {
        display: block;
        width: 100%;
        padding: 6px 0;
        background: rgba(255,255,255,.55);
        border: 1px solid rgba(0,0,0,.1);
        border-radius: 0 0 12px 12px;
        color: #334155;
        font-size: 11px;
        cursor: pointer;
        font-weight: 700;
        text-align: center;
        margin-top: 6px;
      }

      .nc-expand-btn.nc-exp {
        color: var(--nc, #2563eb);
        background: rgba(255,255,255,.75);
      }

      .eh-jsap-tree-card {
        position: relative;
        min-height: 500px;
        overflow: auto hidden;
        border: 1px solid hsl(var(--border));
        border-radius: 8px;
        background: #fff;
        box-shadow: 0 8px 24px rgba(15, 23, 42, .06);
      }

      .eh-jsap-tree-canvas {
        position: relative;
        min-height: 500px;
      }

      .eh-jsap-connectors {
        position: absolute;
        left: 0;
        top: 0;
        overflow: visible;
        pointer-events: none;
      }

      .eh-jsap-connectors path,
      .eh-jsap-connectors line {
        fill: none;
        stroke: #f2a64d;
        stroke-width: 2;
        stroke-linecap: round;
      }

      .eh-director-card,
      .eh-jsap-hod {
        position: absolute;
        border-radius: 12px;
        font-family: "Segoe UI", system-ui, sans-serif;
      }

      .eh-director-card {
        width: 220px;
        min-height: 74px;
        padding: 14px 16px;
        border: 2px solid #f59e0b;
        background: #fef3c7;
        box-shadow: 0 8px 18px rgba(217, 119, 6, .12);
      }

      .eh-director-title {
        color: #92400e;
        font-size: 17px;
        font-weight: 900;
      }

      .eh-director-metrics,
      .eh-jsap-hod-metrics {
        display: flex;
        align-items: center;
        gap: 14px;
        margin-top: 8px;
        font-size: 11px;
        font-weight: 900;
        color: #0f172a;
      }

      .eh-director-metrics strong,
      .eh-jsap-hod-metrics strong {
        color: #f97316;
        margin-right: 4px;
      }

      .eh-card-dot {
        position: absolute;
        right: 10px;
        top: 9px;
        width: 22px;
        height: 22px;
        border-radius: 999px;
        border: 1px solid #cbd5e1;
        background: #f8fafc;
      }

      .eh-jsap-hod-row {
        position: absolute;
        left: 56px;
        display: flex;
        align-items: flex-start;
        gap: 20px;
      }

      .eh-jsap-hod {
        position: relative;
        width: 186px;
        min-height: 108px;
        border: 2px solid #2563eb;
        background: #dbeafe;
        box-shadow: 0 8px 18px rgba(37, 99, 235, .12);
        overflow: visible;
      }

      .eh-jsap-hod-name {
        padding: 13px 16px 0;
        color: #1e3a8a;
        font-size: 16px;
        font-weight: 900;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .eh-jsap-hod-designation {
        padding: 2px 16px 0;
        color: #334155;
        font-size: 11px;
        font-weight: 800;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .eh-jsap-hod-metrics {
        padding: 0 16px;
      }

      .eh-jsap-hod-metrics strong {
        color: #1d4ed8;
      }

      .eh-jsap-expand {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        height: 31px;
        border: 0;
        border-top: 1px solid #bfdbfe;
        background: #eff6ff;
        color: #0f172a;
        font-size: 11px;
        font-weight: 900;
        cursor: pointer;
      }

      .eh-jsap-detail {
        position: absolute;
        top: 120px;
        left: 0;
        width: 260px;
        z-index: 3;
        border: 1px solid #bfdbfe;
        border-radius: 10px;
        background: #fff;
        box-shadow: 0 16px 32px rgba(15, 23, 42, .14);
        padding: 12px;
      }

      .eh-jsap-detail-title {
        color: #1e3a8a;
        font-size: 12px;
        font-weight: 900;
      }

      .eh-jsap-detail-grid {
        display: grid;
        gap: 8px;
        margin-top: 10px;
      }

      .eh-jsap-detail-grid span {
        display: grid;
        gap: 2px;
        border-radius: 8px;
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        padding: 8px;
        color: #475569;
        font-size: 11px;
        font-weight: 700;
      }

      .eh-jsap-detail-grid strong {
        color: #0f172a;
      }

      .eh-pan-hint {
        position: sticky;
        left: calc(100% - 112px);
        bottom: 12px;
        width: max-content;
        margin: 0 14px 12px auto;
        border-radius: 999px;
        background: #6b7280;
        color: #fff;
        padding: 7px 18px;
        font-size: 12px;
        font-weight: 900;
      }

      .v1-drag-hint {
        position: sticky;
        z-index: 2;
        left: calc(100% - 112px);
        bottom: 12px;
        width: max-content;
        margin: 0 14px 12px auto;
        border-radius: 999px;
        background: #6b7280;
        color: #fff;
        padding: 7px 18px;
        font-size: 12px;
        font-weight: 900;
      }

      .main-card,
      .hod-section,
      .hc-card,
      .hc5-card,
      .tree-container,
      .tree-hdr {
        background: #fff;
        border: 2px solid #cbd5e1;
        border-radius: 14px;
        box-shadow: 0 2px 8px rgba(0,0,0,.06);
      }

      .table-wrap {
        overflow-x: auto;
      }

      .jsap-table {
        width: max-content;
        min-width: 100%;
        border-collapse: collapse;
      }

      .jsap-table th {
        background: linear-gradient(135deg,#0f172a,#1e293b);
        color: #fff;
        padding: 16px 18px;
        font-size: 13px;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: .5px;
        text-align: left;
        white-space: nowrap;
      }

      .jsap-table td {
        min-width: 160px;
        padding: 12px 14px;
        vertical-align: top;
        border-bottom: 2px solid #e2e8f0;
        background: #fff;
      }

      .jsap-table tr:hover td {
        background: #f8fafc;
      }

      .cell-stack {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .cell {
        --cell: #2563eb;
        padding: 10px 12px;
        border-radius: 12px;
        border: 2px solid color-mix(in srgb, var(--cell) 42%, #cbd5e1);
        background: color-mix(in srgb, var(--cell) 10%, #fff);
        transition: all .15s;
      }

      .cell:hover {
        transform: translateX(4px);
        box-shadow: 0 3px 12px rgba(0,0,0,.1);
      }

      .cell-row {
        display: flex;
        align-items: flex-start;
        gap: 10px;
      }

      .cell-num {
        width: 28px;
        height: 28px;
        border-radius: 50%;
        background: var(--cell);
        color: #fff;
        font-size: 13px;
        font-weight: 900;
        display: flex;
        align-items: center;
        justify-content: center;
        flex: 0 0 auto;
      }

      .cell-main {
        display: grid;
        gap: 3px;
        min-width: 0;
      }

      .cell-name {
        font-weight: 900;
        font-size: 14px;
        color: #0f172a;
        line-height: 1.25;
      }

      .cell-role,
      .cell-code,
      .cell-empty {
        color: #64748b;
        font-size: 12px;
        font-weight: 800;
      }

      .cell-count-box {
        min-height: 72px;
        padding: 16px;
        border: 2px solid #cbd5e1;
        border-radius: 12px;
        display: grid;
        place-items: center;
        text-align: center;
      }

      .count-num {
        font-size: 2rem;
        line-height: 1;
        font-weight: 900;
        color: #0f172a;
      }

      .count-label {
        margin-top: 4px;
        color: #475569;
        font-size: 12px;
        font-weight: 800;
        text-transform: uppercase;
      }

      .v3-list {
        display: grid;
        gap: 14px;
      }

      .hod-section {
        overflow: hidden;
      }

      .hod-section.hod-exp {
        border-color: #93c5fd;
      }

      .hs-header {
        width: 100%;
        min-height: 72px;
        border: 0;
        background: #fff;
        color: #0f172a;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        padding: 14px 18px;
        text-align: left;
        cursor: pointer;
      }

      .hod-exp .hs-header {
        background: #eff6ff;
      }

      .hs-left,
      .hs-pills,
      .thi-wrap,
      .hc-top,
      .hc5-top {
        display: flex;
        align-items: center;
        gap: 12px;
      }

      .hs-arrow {
        color: #64748b;
        font-size: 22px;
        font-weight: 900;
      }

      .hs-avatar,
      .thi-av,
      .hc-avatar,
      .hc5-av {
        width: 42px;
        height: 42px;
        border-radius: 12px;
        display: flex;
        align-items: center;
        justify-content: center;
        background: #dbeafe;
        color: #1d4ed8;
        font-weight: 900;
        flex: 0 0 auto;
      }

      .hs-info,
      .hc-info,
      .hc5-info {
        display: grid;
        min-width: 0;
      }

      .hs-name,
      .thi-name,
      .hc-name,
      .hc5-name {
        display: block;
        font-size: 15px;
        font-weight: 900;
        color: #0f172a;
      }

      .hs-code,
      .thi-meta,
      .hc-code,
      .hc5-code {
        color: #64748b;
        font-size: 12px;
        font-weight: 800;
      }

      .hs-pills {
        justify-content: flex-end;
        flex-wrap: wrap;
      }

      .hs-pill {
        border-radius: 999px;
        background: #dbeafe;
        color: #1d4ed8;
        padding: 6px 10px;
        font-size: 12px;
        font-weight: 900;
      }

      .hs-pill-total {
        background: #f0f9ff;
        color: #0369a1;
      }

      .hs-body {
        border-top: 2px solid #cbd5e1;
        padding: 16px;
        background: #f8fafc;
      }

      .hc-grid,
      .hc5-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 16px;
      }

      .hc-card {
        padding: 0;
        border: 2px solid #cbd5e1;
        text-align: left;
        cursor: pointer;
        overflow: hidden;
        transition: all .25s;
      }

      .hc-card:hover {
        transform: translateY(-4px);
        box-shadow: 0 12px 32px rgba(0,0,0,.15);
      }

      .hc-color-bar {
        height: 5px;
        width: 100%;
        background: #2563eb;
      }

      .hc-body,
      .hc5-header {
        padding: 16px 18px;
      }

      .hc-stats,
      .hc5-stats {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 6px;
        margin: 14px 0 12px;
      }

      .hc-stat,
      .hc5-stat {
        text-align: center;
        padding: 8px 4px;
        background: #f8fafc;
        border-radius: 10px;
        border: 1px solid #e2e8f0;
      }

      .hc-stat-num,
      .hc5-stat-n {
        display: block;
        font-size: 1.2rem;
        font-weight: 900;
        color: #0f172a;
        line-height: 1;
      }

      .hc-stat-lbl,
      .hc5-stat-l {
        display: block;
        margin-top: 3px;
        color: #64748b;
        font-size: 10px;
        font-weight: 800;
        text-transform: uppercase;
      }

      .hc-footer {
        display: flex;
        align-items: center;
        margin: 0 -18px;
        padding: 12px 18px;
        border-top: 1px solid #e2e8f0;
        background: #eff6ff;
        color: #1d4ed8;
        font-size: 13px;
        font-weight: 900;
      }

      .tree-hdr {
        padding: 14px 20px;
        margin-bottom: 16px;
        display: flex;
        align-items: center;
        gap: 14px;
      }

      .btn-back {
        border: 2px solid #cbd5e1;
        background: #fff;
        color: #475569;
        border-radius: 10px;
        padding: 8px 18px;
        font-size: 14px;
        font-weight: 800;
        cursor: pointer;
      }

      .tree-container {
        padding: 18px;
      }

      .hc5-card {
        overflow: hidden;
      }

      .hc5-grid.compact {
        grid-template-columns: 1fr;
      }

      .hc5-tree {
        padding: 0 18px 18px;
        display: grid;
        gap: 10px;
      }

      .tr-item {
        display: grid;
        gap: 8px;
      }

      .tr-children {
        margin-left: 18px;
        padding-left: 14px;
        border-left: 2px solid #e2e8f0;
        display: grid;
        gap: 8px;
      }

      .tr-node {
        border: 2px solid #cbd5e1;
        border-radius: 10px;
        background: #fff;
        padding: 9px 11px;
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }

      .tr-dept {
        background: #dcfce7;
        border-color: #22c55e;
      }

      .tr-subdept {
        background: #fde68a;
        border-color: #f59e0b;
      }

      .tr-subhod {
        background: #ede9fe;
        border-color: #a855f7;
      }

      .tr-exec {
        background: #cffafe;
        border-color: #22d3ee;
      }

      .tr-name {
        font-weight: 900;
        color: #0f172a;
      }

      .tr-tag,
      .tr-code {
        color: #475569;
        font-size: 12px;
        font-weight: 800;
      }

      .tr-count {
        margin-left: auto;
        min-width: 24px;
        height: 24px;
        border-radius: 999px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: #64748b;
        color: #fff;
        font-size: 12px;
        font-weight: 900;
      }

      .eh-stacked-list,
      .eh-stack-body,
      .eh-card-people,
      .eh-org-grid,
      .eh-grid-columns {
        display: grid;
        gap: 12px;
      }

      .eh-stack-section,
      .eh-hod-summary-card,
      .eh-grid-hod {
        padding: 14px;
      }

      .eh-stack-hod,
      .eh-stack-row,
      .eh-hod-card-head,
      .eh-card-metrics,
      .eh-grid-title {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }

      .eh-stack-hod {
        padding-bottom: 12px;
        border-bottom: 1px solid hsl(var(--border));
      }

      .eh-stack-body {
        margin-top: 12px;
      }

      .eh-stack-row {
        align-items: flex-start;
        padding: 12px;
        border: 1px solid hsl(var(--border));
        border-radius: 8px;
        background: hsl(var(--muted) / .22);
      }

      .eh-stack-designation {
        font-size: 14px;
        font-weight: 900;
      }

      .eh-stack-name {
        margin-top: 2px;
        font-size: 13px;
        font-weight: 800;
      }

      .eh-stack-execs {
        min-width: 260px;
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        flex-wrap: wrap;
      }

      .eh-mini-person {
        display: grid;
        gap: 2px;
        border: 1px solid hsl(var(--border));
        border-radius: 8px;
        background: hsl(var(--card));
        padding: 8px 10px;
        color: hsl(var(--muted-foreground));
        font-size: 12px;
        font-weight: 700;
      }

      .eh-mini-person strong {
        color: hsl(var(--foreground));
        font-size: 12px;
      }

      .eh-hod-card-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 12px;
      }

      .eh-hod-summary-card {
        display: grid;
        gap: 14px;
      }

      .eh-card-metrics {
        justify-content: stretch;
      }

      .eh-card-metrics span {
        flex: 1;
        min-height: 54px;
        display: grid;
        place-items: center;
        border: 1px solid hsl(var(--border));
        border-radius: 8px;
        background: hsl(var(--muted) / .25);
        color: hsl(var(--muted-foreground));
        font-size: 12px;
        font-weight: 800;
      }

      .eh-card-metrics strong {
        color: hsl(var(--foreground));
        font-size: 18px;
      }

      .eh-org-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      .eh-grid-title {
        align-items: flex-start;
        border-bottom: 1px solid hsl(var(--border));
        padding-bottom: 10px;
        margin-bottom: 12px;
      }

      .eh-grid-title span,
      .eh-grid-column-title span,
      .eh-grid-exec span {
        color: hsl(var(--muted-foreground));
        font-size: 11px;
        font-weight: 900;
        text-transform: uppercase;
        letter-spacing: 0;
      }

      .eh-grid-title strong,
      .eh-grid-column-title strong,
      .eh-grid-exec strong {
        display: block;
        margin-top: 2px;
        font-size: 13px;
      }

      .eh-grid-columns {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      .eh-grid-column {
        border: 1px solid hsl(var(--border));
        border-radius: 8px;
        padding: 10px;
        background: hsl(var(--muted) / .2);
      }

      .eh-grid-column-title {
        margin-bottom: 8px;
      }

      .eh-grid-exec {
        border-top: 1px solid hsl(var(--border));
        padding-top: 8px;
        margin-top: 8px;
      }

      .eh-hod-card {
        overflow: hidden;
        background: hsl(var(--card));
        border: 1px solid hsl(var(--border));
        border-radius: 8px;
        box-shadow: 0 8px 24px rgba(15, 23, 42, .06);
      }

      .eh-hod-card.expanded {
        border-color: hsl(var(--primary) / .35);
      }

      .eh-hod-header {
        width: 100%;
        min-height: 76px;
        border: 0;
        background: hsl(var(--card));
        color: hsl(var(--foreground));
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        padding: 14px 16px;
        cursor: pointer;
        text-align: left;
      }

      .eh-hod-header:hover {
        background: hsl(var(--muted) / .45);
      }

      .eh-hod-left,
      .eh-hod-pills,
      .eh-node-person {
        display: flex;
        align-items: center;
      }

      .eh-hod-left {
        min-width: 0;
        gap: 10px;
      }

      .eh-hod-arrow,
      .eh-node-toggle {
        color: hsl(var(--muted-foreground));
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }

      .eh-hod-arrow svg,
      .eh-node-toggle svg {
        width: 16px;
        height: 16px;
      }

      .eh-hod-avatar {
        width: 42px;
        height: 42px;
        border-radius: 8px;
        background: hsl(var(--primary) / .12);
        color: hsl(var(--primary));
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: 0 0 auto;
      }

      .eh-hod-avatar svg {
        width: 19px;
        height: 19px;
      }

      .eh-hod-info,
      .eh-node-person > span:last-child {
        min-width: 0;
      }

      .eh-hod-name,
      .eh-hod-person-name,
      .eh-hod-code,
      .eh-node-name,
      .eh-node-person-name,
      .eh-node-meta {
        display: block;
      }

      .eh-hod-name {
        font-size: 15px;
        font-weight: 800;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .eh-hod-person-name,
      .eh-node-person-name {
        margin-top: 2px;
        color: hsl(var(--foreground));
        font-size: 13px;
        font-weight: 800;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .eh-hod-code,
      .eh-node-meta {
        margin-top: 2px;
        color: hsl(var(--muted-foreground));
        font-size: 12px;
        font-weight: 700;
      }

      .eh-hod-pills {
        justify-content: flex-end;
        gap: 8px;
        flex-wrap: wrap;
        flex: 0 0 auto;
      }

      .eh-pill {
        min-height: 28px;
        border: 1px solid hsl(var(--border));
        background: hsl(var(--muted) / .55);
        color: hsl(var(--foreground));
        border-radius: 999px;
        padding: 6px 10px;
        font-size: 12px;
        font-weight: 800;
        white-space: nowrap;
      }

      .eh-pill.strong {
        background: hsl(var(--primary) / .1);
        color: hsl(var(--primary));
        border-color: hsl(var(--primary) / .22);
      }

      .eh-hod-body {
        border-top: 1px solid hsl(var(--border));
        background: hsl(var(--background));
        padding: 14px;
        display: grid;
        gap: 12px;
      }

      .eh-dept-strip {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }

      .eh-dept-chip {
        border-radius: 999px;
        background: hsl(var(--card));
        border: 1px solid hsl(var(--border));
        color: hsl(var(--foreground));
        padding: 6px 10px;
        font-size: 12px;
        font-weight: 800;
      }

      .eh-dept-chip.muted {
        color: hsl(var(--muted-foreground));
        background: hsl(var(--muted) / .55);
      }

      .eh-sub-node,
      .eh-direct-group {
        background: hsl(var(--card));
        border: 1px solid hsl(var(--border));
        border-radius: 8px;
        overflow: hidden;
      }

      .eh-sub-header {
        width: 100%;
        min-height: 62px;
        border: 0;
        background: transparent;
        color: hsl(var(--foreground));
        display: grid;
        grid-template-columns: 28px minmax(0, 1fr) auto;
        align-items: center;
        gap: 10px;
        padding: 12px 14px;
        text-align: left;
        cursor: pointer;
      }

      .eh-sub-header:hover {
        background: hsl(var(--muted) / .4);
      }

      .eh-node-person {
        min-width: 0;
        gap: 10px;
      }

      .eh-node-avatar {
        width: 32px;
        height: 32px;
        border-radius: 8px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 12px;
        font-weight: 900;
        flex: 0 0 auto;
      }

      .eh-node-avatar.sub {
        background: rgba(13, 148, 136, .1);
        color: #0f766e;
      }

      .eh-node-avatar.exec {
        background: rgba(124, 58, 237, .1);
        color: #7c3aed;
      }

      .eh-node-name {
        font-size: 14px;
        font-weight: 800;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .eh-node-count {
        border-radius: 999px;
        background: hsl(var(--muted) / .65);
        color: hsl(var(--muted-foreground));
        padding: 5px 9px;
        font-size: 12px;
        font-weight: 800;
        white-space: nowrap;
      }

      .eh-exec-list {
        border-top: 1px solid hsl(var(--border));
        padding: 10px 12px 12px 50px;
        display: grid;
        gap: 8px;
      }

      .eh-exec-row {
        min-height: 42px;
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 8px 10px;
        border-radius: 8px;
        background: hsl(var(--muted) / .32);
      }

      .eh-direct-group {
        padding: 12px;
        display: grid;
        gap: 8px;
      }

      .eh-direct-group.compact {
        background: hsl(var(--background));
      }

      .eh-direct-label {
        color: hsl(var(--muted-foreground));
        font-size: 12px;
        font-weight: 900;
        text-transform: uppercase;
        letter-spacing: 0;
      }

      .eh-more-row {
        color: hsl(var(--muted-foreground));
        font-size: 12px;
        font-weight: 800;
        padding: 4px 2px;
      }

      .hm-modal-overlay {
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, .55);
        display: none;
        align-items: center;
        justify-content: center;
        z-index: 9999;
        padding: 18px;
        backdrop-filter: blur(3px);
      }

      .hm-modal-overlay.open {
        display: flex;
      }

      .hm-modal-box {
        width: 580px;
        max-width: 96vw;
        max-height: 92vh;
        overflow-y: auto;
        background: hsl(var(--card));
        border-radius: 8px;
        border: 1px solid hsl(var(--border));
        box-shadow: 0 20px 60px rgba(15, 23, 42, .25);
        padding: 22px;
      }

      .hm-modal-title {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 14px;
        font-size: 18px;
        font-weight: 800;
        margin-bottom: 16px;
        color: hsl(var(--primary));
      }

      .edit-emp-badge {
        font-size: 10px;
        font-weight: 700;
        background: hsl(var(--muted));
        color: hsl(var(--foreground));
        padding: 3px 10px;
        border-radius: 999px;
        border: 1px solid hsl(var(--border));
      }

      .eh-modal-close {
        width: 32px;
        height: 32px;
        border-radius: 8px;
        border: 1px solid hsl(var(--border));
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: hsl(var(--card));
        color: hsl(var(--foreground));
      }

      .eh-modal-loader {
        min-height: 260px;
        display: none;
        align-items: center;
        justify-content: center;
        flex-direction: column;
        gap: 12px;
      }

      .eh-modal-loader.open {
        display: flex;
      }

      .eh-loader-ring {
        width: 46px;
        height: 46px;
        border-radius: 999px;
        border: 4px solid hsl(var(--muted));
        border-top-color: hsl(var(--primary));
        animation: eh-spin .8s linear infinite;
      }

      .eh-loader-text {
        color: hsl(var(--muted-foreground));
        font-size: 13px;
        font-weight: 700;
      }

      @keyframes eh-spin {
        to { transform: rotate(360deg); }
      }

      .hm-modal-foot {
        display: flex;
        justify-content: flex-end;
        gap: 10px;
        margin-top: 18px;
        padding-top: 16px;
        border-top: 1px solid hsl(var(--border));
      }

      .f2 {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 14px;
      }

      .fg {
        margin-bottom: 12px;
      }

      .fl {
        display: block;
        color: hsl(var(--muted-foreground));
        font-size: 12px;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0;
        margin-bottom: 6px;
      }

      .fi {
        border: 1px solid hsl(var(--border));
        border-radius: 8px;
        padding: 10px 12px;
        outline: none;
        font-size: 14px;
        width: 100%;
        background: hsl(var(--background));
        color: hsl(var(--foreground));
      }

      .fi:focus {
        border-color: hsl(var(--ring));
        box-shadow: 0 0 0 3px hsl(var(--ring) / .12);
      }

      .fi[readonly] {
        background: hsl(var(--muted) / .55);
        color: hsl(var(--muted-foreground));
      }

      .eh-status-row {
        display: flex;
        align-items: center;
        gap: 10px;
        margin-top: 4px;
      }

      .eh-status-label {
        margin: 0;
      }

      .eh-check {
        display: flex;
        align-items: center;
        gap: 7px;
        cursor: pointer;
        font-size: 12px;
        color: hsl(var(--foreground));
      }

      .eh-check input {
        width: 16px;
        height: 16px;
        accent-color: hsl(var(--primary));
      }

      .eh-inline-error {
        display: none;
        margin-top: 8px;
        color: hsl(var(--destructive));
        background: hsl(var(--destructive) / .08);
        border: 1px solid hsl(var(--destructive) / .25);
        border-radius: 8px;
        padding: 10px 12px;
        font-size: 13px;
        font-weight: 700;
      }

      .eh-inline-error.open {
        display: block;
      }

      @media (max-width: 700px) {
        .employee-hierarchy-page {
          padding: 0;
        }

        .eh-section-tabs,
        .eh-section-tab,
        .eh-org-actions,
        .eh-org-actions .eh-btn {
          width: 100%;
        }

        .eh-section-tabs {
          display: grid;
          grid-template-columns: 1fr;
        }

        .eh-org-toolbar,
        .eh-hod-header {
          align-items: stretch;
          flex-direction: column;
        }

        .eh-org-stats {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }

        .eh-hod-card-grid,
        .eh-org-grid,
        .eh-grid-columns {
          grid-template-columns: 1fr;
        }

        .eh-stack-row,
        .eh-card-metrics {
          align-items: stretch;
          flex-direction: column;
        }

        .eh-stack-execs {
          min-width: 0;
          justify-content: flex-start;
        }

        .eh-hod-pills {
          justify-content: flex-start;
        }

        .eh-sub-header {
          grid-template-columns: 24px minmax(0, 1fr);
        }

        .eh-node-count {
          grid-column: 2;
          justify-self: start;
        }

        .eh-exec-list {
          padding-left: 12px;
        }

        .f2 {
          grid-template-columns: 1fr;
        }
      }
    `}</style>
  );
}

function formFromEmployee(employee: EmployeeDetail): FormState {
  const firstReport = employee.reports_to?.[0];
  return {
    employeeId: employee.employee_id,
    employeeCode: employee.employee_code ?? '',
    employeeName: employee.employee_name ?? '',
    email: employee.email ?? '',
    phone: employee.phone ?? '',
    designation: employee.designation ?? '',
    roleTypeId: employee.role_type_id ?? 3,
    roleName: employee.role_name || roleName(employee.role_type_id),
    primaryDepartmentId: employee.primary_department_id ?? firstReport?.department_id ?? null,
    departmentName: employee.primary_department_name || firstReport?.department_name || '',
    subDepartmentName: firstReport?.sub_department_name || '',
    dateOfJoining: employee.date_of_joining ?? '',
    isActive: Boolean(employee.is_active),
  };
}

function filterHierarchyTree(nodes: HodNode[], term: string) {
  const search = normalize(term);
  if (!search) return nodes;

  return nodes.filter((hod) => hierarchyNodeText(hod).includes(search));
}

function hierarchyNodeText(hod: HodNode) {
  const parts: Array<string | number | null | undefined> = [
    hod.employee_name,
    hod.employee_code,
    hod.designation,
  ];

  hod.departments?.forEach((department) => {
    parts.push(department.department_name);
  });

  hod.sub_hods?.forEach((subHod) => {
    parts.push(
      subHod.employee_name,
      subHod.employee_code,
      subHod.designation,
      subHod.department_name,
      subHod.sub_department_name,
    );
    subHod.executives?.forEach((executive) => {
      parts.push(executive.employee_name, executive.employee_code, executive.designation);
    });
    subHod.direct_executives?.forEach((executive) => {
      parts.push(executive.employee_name, executive.employee_code, executive.designation);
    });
  });

  return parts.map((value) => normalize(String(value ?? ''))).join(' ');
}

function organizationStats(nodes: HodNode[]) {
  const departments = new Set<string>();
  let subHods = 0;
  let executives = 0;

  nodes.forEach((hod) => {
    hod.departments?.forEach((department) => {
      departments.add(String(department.department_id || department.department_name));
    });
    hod.sub_hods?.forEach((subHod) => {
      if (subHod.employee_id) subHods += 1;
      executives += (subHod.executives ?? []).length + (subHod.direct_executives ?? []).length;
    });
  });

  return {
    hods: nodes.length,
    departments: departments.size,
    subHods,
    executives,
  };
}

function flattenHierarchyRows(nodes: HodNode[]): FlatHierarchyRow[] {
  const rows: FlatHierarchyRow[] = [];

  nodes.forEach((hod) => {
    const hodDesignation = personDesignation(hod, 'HOD');

    if (hod.sub_hods.length === 0) {
      rows.push({
        id: `hod-${hod.employee_id}`,
        hodDesignation,
        hodName: hod.employee_name,
        hodCode: hod.employee_code,
        department: hod.departments?.[0]?.department_name || '-',
        subDepartment: '-',
        subHodDesignation: '-',
        subHodName: '-',
        subHodCode: '',
        executiveDesignation: '-',
        executiveName: '-',
        executiveCode: '',
      });
      return;
    }

    hod.sub_hods.forEach((subHod, subIndex) => {
      const executives = [...(subHod.executives ?? []), ...(subHod.direct_executives ?? [])];
      const base = {
        hodDesignation,
        hodName: hod.employee_name,
        hodCode: hod.employee_code,
        department: subHod.department_name || hod.departments?.[0]?.department_name || '-',
        subDepartment: subHod.sub_department_name || '-',
        subHodDesignation: subHod.employee_id ? personDesignation(subHod, 'Sub-HOD') : 'Direct to HOD',
        subHodName: subHod.employee_id ? subHod.employee_name : '-',
        subHodCode: subHod.employee_code || '',
      };

      if (executives.length === 0) {
        rows.push({
          id: `${hod.employee_id}-${subHod.employee_id || 'direct'}-${subIndex}`,
          ...base,
          executiveDesignation: '-',
          executiveName: '-',
          executiveCode: '',
        });
        return;
      }

      executives.forEach((executive, execIndex) => {
        rows.push({
          id: `${hod.employee_id}-${subHod.employee_id || 'direct'}-${executive.employee_id || execIndex}`,
          ...base,
          executiveDesignation: personDesignation(executive, 'Executive'),
          executiveName: executive.employee_name,
          executiveCode: executive.employee_code,
        });
      });
    });
  });

  return rows;
}

function groupRowsByHod(rows: FlatHierarchyRow[]) {
  const groups = new Map<string, { hodCode: string; hodDesignation: string; hodName: string; rows: FlatHierarchyRow[] }>();
  rows.forEach((row) => {
    const key = row.hodCode || row.hodName;
    if (!groups.has(key)) {
      groups.set(key, {
        hodCode: row.hodCode,
        hodDesignation: row.hodDesignation,
        hodName: row.hodName,
        rows: [],
      });
    }
    groups.get(key)?.rows.push(row);
  });
  return [...groups.values()];
}

function uniqueValues(values: string[]) {
  return [...new Set(values.filter((value) => value && value !== '-'))];
}

function uniqueBy<T>(values: T[], getKey: (value: T) => string) {
  const seen = new Set<string>();
  return values.filter((value) => {
    const key = getKey(value);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function salesHierarchyRows(rows: FlatHierarchyRow[], employees: EmployeeSummary[]) {
  const salesTerms = ['sales', 'sale', 'territory', 'state', 'regional', 'area'];
  const employeeCodes = new Set(
    employees
      .filter((employee) =>
        salesTerms.some((term) =>
          normalize([
            employee.designation,
            employee.primary_department_name,
            employee.role_name,
            employee.employee_name,
          ].join(' ')).includes(term),
        ),
      )
      .map((employee) => employee.employee_code),
  );

  const filtered = rows.filter((row) =>
    employeeCodes.has(row.executiveCode) ||
    salesTerms.some((term) =>
      normalize([
        row.executiveDesignation,
        row.executiveName,
        row.department,
        row.subDepartment,
        row.subHodDesignation,
        row.hodDesignation,
      ].join(' ')).includes(term),
    ),
  );

  return filtered.length ? filtered : rows.filter((row) => row.executiveCode);
}

function salesDesignationSummary(rows: FlatHierarchyRow[]) {
  const counts = new Map<string, number>();
  rows.forEach((row) => {
    const designation = row.executiveDesignation || 'No Designation';
    counts.set(designation, (counts.get(designation) ?? 0) + 1);
  });
  return [...counts.entries()].map(([designation, count]) => ({ designation, count }));
}

function departmentCount(hod: HodNode) {
  return hod.departments?.length || hod.department_count || 0;
}

function subHodCount(hod: HodNode) {
  return hod.sub_hod_count ?? hod.sub_hods.filter((subHod) => Boolean(subHod.employee_id)).length;
}

function executiveCount(hod: HodNode) {
  return hod.executive_count ?? hod.sub_hods.reduce(
    (total, subHod) => total + (subHod.executives ?? []).length + (subHod.direct_executives ?? []).length,
    0,
  );
}

function teamCount(hod: HodNode) {
  return subHodCount(hod) + executiveCount(hod);
}

function subHodKey(hod: HodNode, subHod: SubHodNode, index: number) {
  return `${hod.employee_id}:${subHod.employee_id || 'direct'}:${index}`;
}

function subHodKeys(hod: HodNode) {
  return hod.sub_hods.map((subHod, index) => subHodKey(hod, subHod, index));
}

function toggleSetValue<T>(current: Set<T>, value: T) {
  const next = new Set(current);
  if (next.has(value)) next.delete(value);
  else next.add(value);
  return next;
}

function editButtonMeta(roleTypeId: number) {
  if (roleTypeId === 1) {
    return { className: 'btn-icon btn-edit-hod', label: 'H', title: 'Edit HOD' };
  }

  if (roleTypeId === 2) {
    return { className: 'btn-icon btn-edit-sub', label: 'S', title: 'Edit Sub-HOD' };
  }

  return { className: 'btn-icon btn-edit-exec', label: 'E', title: 'Edit Executive' };
}

function roleName(roleTypeId: number) {
  if (roleTypeId === 1) return 'HOD';
  if (roleTypeId === 2) return 'Sub-HOD';
  return 'Executive';
}

function personDesignation(person: { designation?: string | null }, fallback: string) {
  return person.designation?.trim() || fallback;
}

function pageButtons(currentPage: number, totalPages: number) {
  const start = Math.max(1, currentPage - 2);
  const end = Math.min(totalPages, currentPage + 2);
  const pages: number[] = [];
  for (let pageNumber = start; pageNumber <= end; pageNumber += 1) {
    pages.push(pageNumber);
  }
  return pages;
}

function normalize(value: string) {
  return value.toLowerCase().trim();
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong';
}
