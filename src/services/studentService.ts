import type {
  Attendance,
  Membership,
  PagedResponse,
  Payment,
  Student,
  StudentOperationalFilter,
  StudentStatus,
} from '../types/api';
import { apiRequest, buildQuery, downloadFile } from './api';

export interface StudentPayload {
  firstName: string;
  lastName: string;
  phone: string;
  email?: string | null;
  registrationDate?: string | null;
  notes?: string | null;
}

export const studentService = {
  findAll(params: {
    query?: string;
    status?: StudentStatus | '';
    membershipFilter?: StudentOperationalFilter | '';
    sort?: string;
    page?: number;
    size?: number;
  }): Promise<PagedResponse<Student>> {
    const qs = buildQuery({
      query: params.query,
      status: params.status,
      membershipFilter: params.membershipFilter,
      sort: params.sort,
      page: params.page ?? 0,
      size: params.size ?? 15,
    });
    return apiRequest<PagedResponse<Student>>(`/api/v1/students${qs}`);
  },

  exportExcel(params: {
    query?: string;
    status?: StudentStatus | '';
    membershipFilter?: StudentOperationalFilter | '';
    sort?: string;
  }): Promise<void> {
    const qs = buildQuery({
      query: params.query,
      status: params.status,
      membershipFilter: params.membershipFilter,
      sort: params.sort,
    });
    const today = new Date().toISOString().slice(0, 10);
    return downloadFile(`/api/v1/students/export${qs}`, `sportmedics-alumnos-${today}.xlsx`);
  },

  findById(id: number): Promise<Student> {
    return apiRequest<Student>(`/api/v1/students/${id}`);
  },

  create(payload: StudentPayload): Promise<Student> {
    return apiRequest<Student>('/api/v1/students', {
      method: 'POST',
      body: payload,
    });
  },

  update(id: number, payload: StudentPayload): Promise<Student> {
    return apiRequest<Student>(`/api/v1/students/${id}`, {
      method: 'PUT',
      body: payload,
    });
  },

  changeStatus(id: number, status: StudentStatus): Promise<Student> {
    return apiRequest<Student>(`/api/v1/students/${id}/status`, {
      method: 'PATCH',
      body: { status },
    });
  },

  findMemberships(id: number): Promise<Membership[]> {
    return apiRequest<Membership[]>(`/api/v1/students/${id}/memberships`);
  },

  findPayments(id: number, page = 0, size = 15): Promise<PagedResponse<Payment>> {
    return apiRequest<PagedResponse<Payment>>(
      `/api/v1/students/${id}/payments${buildQuery({ page, size })}`,
    );
  },

  findAttendances(id: number, page = 0, size = 15): Promise<PagedResponse<Attendance>> {
    return apiRequest<PagedResponse<Attendance>>(
      `/api/v1/students/${id}/attendances${buildQuery({ page, size })}`,
    );
  },
};
