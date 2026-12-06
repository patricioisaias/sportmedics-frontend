import type { Attendance, PagedResponse } from '../types/api';
import { apiRequest, buildQuery } from './api';

export interface RegisterAttendancePayload {
  studentId: number;
  attendedAt?: string | null;
  notes?: string | null;
}

export const attendanceService = {
  findAll(params: {
    studentId?: number;
    fromDate?: string;
    toDate?: string;
    page?: number;
    size?: number;
  }): Promise<PagedResponse<Attendance>> {
    const qs = buildQuery({
      studentId: params.studentId,
      fromDate: params.fromDate,
      toDate: params.toDate,
      page: params.page ?? 0,
      size: params.size ?? 15,
    });
    return apiRequest<PagedResponse<Attendance>>(`/api/v1/attendances${qs}`);
  },

  register(payload: RegisterAttendancePayload): Promise<Attendance> {
    return apiRequest<Attendance>('/api/v1/attendances', {
      method: 'POST',
      body: payload,
    });
  },
};
