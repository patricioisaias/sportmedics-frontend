import type { PagedResponse, UserItem, UserRole } from '../types/api';
import { apiRequest, buildQuery } from './api';

export interface CreateUserPayload {
  username: string;
  fullName: string;
  password: string;
  role: UserRole;
}

export interface UpdateUserPayload {
  fullName: string;
  role: UserRole;
}

export const userService = {
  findAll(page = 0, size = 20): Promise<PagedResponse<UserItem>> {
    return apiRequest<PagedResponse<UserItem>>(`/api/v1/users${buildQuery({ page, size })}`);
  },

  create(payload: CreateUserPayload): Promise<UserItem> {
    return apiRequest<UserItem>('/api/v1/users', {
      method: 'POST',
      body: payload,
    });
  },

  update(id: number, payload: UpdateUserPayload): Promise<UserItem> {
    return apiRequest<UserItem>(`/api/v1/users/${id}`, {
      method: 'PUT',
      body: payload,
    });
  },

  changeStatus(id: number, active: boolean): Promise<UserItem> {
    return apiRequest<UserItem>(`/api/v1/users/${id}/status`, {
      method: 'PATCH',
      body: { active },
    });
  },

  resetPassword(id: number, newPassword: string): Promise<void> {
    return apiRequest<void>(`/api/v1/users/${id}/password`, {
      method: 'PATCH',
      body: { newPassword },
    });
  },
};
