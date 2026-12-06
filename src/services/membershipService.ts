import type { Membership, MembershipStatus, PagedResponse, Payment } from '../types/api';
import { apiRequest, buildQuery } from './api';

export interface CreateMembershipPayload {
  studentId: number;
  planId: number;
  startDate?: string | null;
  agreedPrice?: number | null;
}

export interface RenewMembershipPayload {
  planId?: number | null;
  startDate?: string | null;
  agreedPrice?: number | null;
}

export const membershipService = {
  findAll(params: {
    studentId?: number;
    status?: MembershipStatus | '';
    page?: number;
    size?: number;
  }): Promise<PagedResponse<Membership>> {
    const qs = buildQuery({
      studentId: params.studentId,
      status: params.status,
      page: params.page ?? 0,
      size: params.size ?? 15,
    });
    return apiRequest<PagedResponse<Membership>>(`/api/v1/memberships${qs}`);
  },

  findExpiring(days = 7): Promise<Membership[]> {
    return apiRequest<Membership[]>(`/api/v1/memberships/expiring${buildQuery({ days })}`);
  },

  create(payload: CreateMembershipPayload): Promise<Membership> {
    return apiRequest<Membership>('/api/v1/memberships', {
      method: 'POST',
      body: payload,
    });
  },

  renew(id: number, payload?: RenewMembershipPayload): Promise<Membership> {
    return apiRequest<Membership>(`/api/v1/memberships/${id}/renew`, {
      method: 'POST',
      body: payload ?? {},
    });
  },

  cancel(id: number): Promise<Membership> {
    return apiRequest<Membership>(`/api/v1/memberships/${id}/cancel`, {
      method: 'POST',
    });
  },

  findPayments(id: number): Promise<Payment[]> {
    return apiRequest<Payment[]>(`/api/v1/memberships/${id}/payments`);
  },
};
