import type { DailyPassPlan, MembershipPlan } from '../types/api';
import { apiRequest, buildQuery } from './api';

export interface MembershipPlanPayload {
  name: string;
  description?: string | null;
  durationDays: number;
  price: number;
}

export interface DailyPassPlanPayload {
  name: string;
  description?: string | null;
  price: number;
}

export const planService = {
  findMembershipPlans(activeOnly = false): Promise<MembershipPlan[]> {
    return apiRequest<MembershipPlan[]>(
      `/api/v1/membership-plans${buildQuery({ activeOnly })}`,
    );
  },

  createMembershipPlan(payload: MembershipPlanPayload): Promise<MembershipPlan> {
    return apiRequest<MembershipPlan>('/api/v1/membership-plans', {
      method: 'POST',
      body: payload,
    });
  },

  updateMembershipPlan(id: number, payload: MembershipPlanPayload): Promise<MembershipPlan> {
    return apiRequest<MembershipPlan>(`/api/v1/membership-plans/${id}`, {
      method: 'PUT',
      body: payload,
    });
  },

  changeMembershipPlanStatus(id: number, active: boolean): Promise<MembershipPlan> {
    return apiRequest<MembershipPlan>(`/api/v1/membership-plans/${id}/status`, {
      method: 'PATCH',
      body: { active },
    });
  },

  findDailyPassPlans(activeOnly = false): Promise<DailyPassPlan[]> {
    return apiRequest<DailyPassPlan[]>(
      `/api/v1/daily-pass-plans${buildQuery({ activeOnly })}`,
    );
  },

  createDailyPassPlan(payload: DailyPassPlanPayload): Promise<DailyPassPlan> {
    return apiRequest<DailyPassPlan>('/api/v1/daily-pass-plans', {
      method: 'POST',
      body: payload,
    });
  },

  updateDailyPassPlan(id: number, payload: DailyPassPlanPayload): Promise<DailyPassPlan> {
    return apiRequest<DailyPassPlan>(`/api/v1/daily-pass-plans/${id}`, {
      method: 'PUT',
      body: payload,
    });
  },

  changeDailyPassPlanStatus(id: number, active: boolean): Promise<DailyPassPlan> {
    return apiRequest<DailyPassPlan>(`/api/v1/daily-pass-plans/${id}/status`, {
      method: 'PATCH',
      body: { active },
    });
  },
};
