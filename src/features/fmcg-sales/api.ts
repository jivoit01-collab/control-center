import { getJson } from '../../lib/api-client';
import type { FmcgDashboard } from './types';

export type FmcgCompany = {
  key: string;
  label: string;
  database: string;
  env_key: string;
};

export type FmcgDashboardFilters = {
  company?: string;
  date_from?: string;
  date_to?: string;
  channel?: string;
  region?: string;
  sku?: string;
};

export const fmcgSalesApi = {
  companies: () => getJson<{ results: FmcgCompany[] }>('/api/sap/companies/'),
  dashboard: (filters: FmcgDashboardFilters) =>
    getJson<FmcgDashboard>('/api/fmcg/v1/dashboard/', filters),
};
