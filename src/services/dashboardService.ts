import type {
  DashboardSummary,
  OperationalDashboard,
  RevenueByType,
  RevenuePoint,
} from '../types/api';
import { apiRequest, buildQuery } from './api';

export const dashboardService = {
  getOperational(): Promise<OperationalDashboard> {
    return apiRequest<OperationalDashboard>('/api/v1/dashboard/operational');
  },

  getSummary(fromDate?: string, toDate?: string): Promise<DashboardSummary> {
    const query = buildQuery({ fromDate, toDate });
    return apiRequest<DashboardSummary>(`/api/v1/dashboard/summary${query}`);
  },

  getDailyRevenue(fromDate?: string, toDate?: string): Promise<RevenuePoint[]> {
    const query = buildQuery({ fromDate, toDate });
    return apiRequest<RevenuePoint[]>(`/api/v1/dashboard/revenue${query}`);
  },

  getRevenueByType(fromDate?: string, toDate?: string): Promise<RevenueByType> {
    const query = buildQuery({ fromDate, toDate });
    return apiRequest<RevenueByType>(`/api/v1/dashboard/revenue-by-type${query}`);
  },
};
