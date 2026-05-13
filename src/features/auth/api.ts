import { getJson, postJson } from '../../lib/api-client';
import type { AuthSession } from './types';

type LoginResponse = AuthSession & {
  status: string;
  message?: string;
};

export const authApi = {
  session: () => getJson<AuthSession>('/api/auth/session/'),
  login: (username: string, password: string) =>
    postJson<LoginResponse>('/api/auth/login/', { username, password }),
  logout: () => postJson<AuthSession & { status: string }>('/api/auth/logout/'),
};
