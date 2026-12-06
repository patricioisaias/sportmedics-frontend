import type { AuthUser } from '../types/api';
import { apiRequest, clearCachedCsrfToken, ensureCsrfToken } from './api';

export interface LoginPayload {
  username: string;
  password: string;
}

export const authService = {
  async getMe(): Promise<AuthUser> {
    return apiRequest<AuthUser>('/api/v1/auth/me');
  },

  async login(payload: LoginPayload): Promise<AuthUser> {
    await ensureCsrfToken(true);
    return apiRequest<AuthUser>('/api/v1/auth/login', {
      method: 'POST',
      body: payload,
    });
  },

  async logout(): Promise<void> {
    await apiRequest<void>('/api/v1/auth/logout', { method: 'POST' });
    clearCachedCsrfToken();
  },
};
