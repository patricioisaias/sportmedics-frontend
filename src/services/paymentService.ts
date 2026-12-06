import type {
  PagedResponse,
  Payment,
  PaymentMethod,
  PaymentStatus,
  PaymentType,
} from '../types/api';
import { apiRequest, buildQuery, downloadFile } from './api';

export interface RegisterPaymentPayload {
  type: PaymentType;
  membershipId?: number | null;
  dailyPassPlanId?: number | null;
  studentId?: number | null;
  amount?: number | null;
  method: PaymentMethod;
  validOn?: string | null;
  paidAt?: string | null;
  description?: string | null;
}

export const paymentService = {
  findAll(params: {
    type?: PaymentType | '';
    status?: PaymentStatus | '';
    method?: PaymentMethod | '';
    studentId?: number;
    membershipId?: number;
    fromDate?: string;
    toDate?: string;
    page?: number;
    size?: number;
  }): Promise<PagedResponse<Payment>> {
    const qs = buildQuery({
      type: params.type,
      status: params.status,
      method: params.method,
      studentId: params.studentId,
      membershipId: params.membershipId,
      fromDate: params.fromDate,
      toDate: params.toDate,
      page: params.page ?? 0,
      size: params.size ?? 15,
    });
    return apiRequest<PagedResponse<Payment>>(`/api/v1/payments${qs}`);
  },

  register(payload: RegisterPaymentPayload): Promise<Payment> {
    return apiRequest<Payment>('/api/v1/payments', {
      method: 'POST',
      body: payload,
    });
  },

  voidPayment(id: number, reason: string): Promise<Payment> {
    return apiRequest<Payment>(`/api/v1/payments/${id}/void`, {
      method: 'POST',
      body: { reason },
    });
  },

  exportExcel(params: {
    type?: PaymentType | '';
    status?: PaymentStatus | '';
    method?: PaymentMethod | '';
    fromDate?: string;
    toDate?: string;
  }): Promise<void> {
    const qs = buildQuery({
      type: params.type,
      status: params.status,
      method: params.method,
      fromDate: params.fromDate,
      toDate: params.toDate,
    });
    const today = new Date().toISOString().slice(0, 10);
    return downloadFile(`/api/v1/payments/export${qs}`, `sportmedics-pagos-${today}.xlsx`);
  },
};
