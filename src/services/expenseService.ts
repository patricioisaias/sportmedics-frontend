import type { Expense, ExpenseCategory, PagedResponse } from '../types/api';
import { apiRequest, buildQuery } from './api';

export interface RegisterExpensePayload {
  description: string;
  category: ExpenseCategory;
  amount: number;
  expenseDate?: string | null;
}

export const expenseService = {
  findAll(params: {
    category?: ExpenseCategory | '';
    fromDate?: string;
    toDate?: string;
    page?: number;
    size?: number;
  }): Promise<PagedResponse<Expense>> {
    const qs = buildQuery({
      category: params.category,
      fromDate: params.fromDate,
      toDate: params.toDate,
      page: params.page ?? 0,
      size: params.size ?? 15,
    });
    return apiRequest<PagedResponse<Expense>>(`/api/v1/expenses${qs}`);
  },

  register(payload: RegisterExpensePayload): Promise<Expense> {
    return apiRequest<Expense>('/api/v1/expenses', {
      method: 'POST',
      body: payload,
    });
  },
};
