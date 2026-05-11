import { deleteJson, getJson, patchJson, postJson } from '../../lib/api-client';
import type {
  ApiDatabaseConnection,
  ApiDatabaseConnectionInput,
  ApiDatabaseConnectionType,
} from './types';

export const databaseApi = {
  types: () => getJson<{ results: ApiDatabaseConnectionType[] }>('/api/database-connections/types/'),
  connections: (type?: string) =>
    getJson<{ results: ApiDatabaseConnection[] }>('/api/database-connections/', { type }),
  createConnection: (input: ApiDatabaseConnectionInput) =>
    postJson<ApiDatabaseConnection>('/api/database-connections/', input),
  updateConnection: (key: string, input: ApiDatabaseConnectionInput) =>
    patchJson<ApiDatabaseConnection>(`/api/database-connections/${encodeURIComponent(key)}/`, input),
  deleteConnection: (key: string) =>
    deleteJson<{ status: string; key: string }>(`/api/database-connections/${encodeURIComponent(key)}/`),
  testConnection: (key: string) =>
    postJson<{ connection: ApiDatabaseConnection; result: { ok: boolean; error?: string } }>(
      `/api/database-connections/${encodeURIComponent(key)}/health/`,
    ),
};
