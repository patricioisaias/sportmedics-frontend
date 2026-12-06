export type UserRole = 'OWNER' | 'TRAINER';
export type StudentStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
export type StudentOperationalFilter =
  | 'EXPIRING'
  | 'PENDING_BALANCE'
  | 'EXPIRED'
  | 'NO_MEMBERSHIP';
export type MembershipStatus = 'ACTIVE' | 'EXPIRED' | 'CANCELLED';
export type PaymentType = 'MEMBERSHIP' | 'DAILY_PASS';
export type PaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'CARD' | 'OTHER';
export type PaymentStatus = 'VALID' | 'VOIDED';
export type ExpenseCategory =
  | 'RENT'
  | 'UTILITIES'
  | 'EQUIPMENT'
  | 'MAINTENANCE'
  | 'SALARIES'
  | 'OTHER';
export type AuditAction =
  | 'USER_CREATED'
  | 'USER_UPDATED'
  | 'USER_STATUS_CHANGED'
  | 'STUDENT_CREATED'
  | 'STUDENT_UPDATED'
  | 'STUDENT_STATUS_CHANGED'
  | 'MEMBERSHIP_PLAN_CREATED'
  | 'MEMBERSHIP_PLAN_UPDATED'
  | 'MEMBERSHIP_CREATED'
  | 'MEMBERSHIP_RENEWED'
  | 'MEMBERSHIP_CANCELLED'
  | 'DAILY_PASS_PLAN_CREATED'
  | 'DAILY_PASS_PLAN_UPDATED'
  | 'PAYMENT_REGISTERED'
  | 'PAYMENT_VOIDED'
  | 'EXPENSE_REGISTERED'
  | 'ATTENDANCE_REGISTERED';

export interface ApiErrorPayload {
  timestamp?: string;
  status: number;
  error: string;
  message: string;
  path?: string;
  fieldErrors?: Record<string, string> | null;
}

export interface PageMetadata {
  size: number;
  number: number;
  totalElements: number;
  totalPages: number;
}

export interface PagedResponse<T> {
  content: T[];
  page: PageMetadata;
}

export interface AuthUser {
  id: number;
  username: string;
  fullName: string;
  role: UserRole;
  active: boolean;
}

export interface CsrfTokenResponse {
  token: string;
  headerName: string;
  parameterName: string;
}

export interface UserItem {
  id: number;
  username: string;
  fullName: string;
  role: UserRole;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StudentMembershipSummary {
  id: number;
  planId: number;
  planNameSnapshot: string;
  startDate: string;
  endDate: string;
  price: number;
  paidAmount: number;
  balance: number;
  status: MembershipStatus;
  expiringSoon: boolean;
}

export interface Student {
  id: number;
  firstName: string;
  lastName: string;
  phone: string;
  email: string | null;
  registrationDate: string;
  status: StudentStatus;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  latestMembership: StudentMembershipSummary | null;
  totalPendingBalance: number;
}

export interface MembershipPlan {
  id: number;
  name: string;
  description: string | null;
  durationDays: number;
  price: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DailyPassPlan {
  id: number;
  name: string;
  description: string | null;
  price: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Membership {
  id: number;
  studentId: number;
  studentFullName: string;
  planId: number;
  planNameSnapshot: string;
  startDate: string;
  endDate: string;
  durationDays: number;
  price: number;
  paidAmount: number;
  balance: number;
  status: MembershipStatus;
  createdById: number;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface Payment {
  id: number;
  type: PaymentType;
  status: PaymentStatus;
  amount: number;
  method: PaymentMethod;
  paidAt: string;
  validOn: string | null;
  description: string | null;
  studentId: number | null;
  studentFullName: string | null;
  membershipId: number | null;
  membershipPlanName: string | null;
  dailyPassPlanId: number | null;
  dailyPassPlanName: string | null;
  registeredById: number;
  registeredByName: string;
  voidedAt: string | null;
  voidedById: number | null;
  voidedByName: string | null;
  voidReason: string | null;
  createdAt: string;
}

export interface Attendance {
  id: number;
  studentId: number;
  studentFullName: string;
  registeredById: number;
  registeredByName: string;
  attendedAt: string;
  notes: string | null;
  createdAt: string;
}

export interface Expense {
  id: number;
  description: string;
  category: ExpenseCategory;
  amount: number;
  expenseDate: string;
  registeredById: number;
  registeredByName: string;
  createdAt: string;
}

export interface AuditLogItem {
  id: number;
  action: AuditAction;
  entityName: string;
  entityId: number;
  details: string | null;
  userId: number | null;
  username: string | null;
  userFullName: string;
  createdAt: string;
}

export interface OperationalDashboard {
  date: string;
  totalStudents: number;
  activeStudents: number;
  activeMemberships: number;
  expiredMemberships: number;
  expiringIn7Days: number;
  membershipsWithPendingBalanceCount: number;
  todayRegisteredAttendances: number;
  attendancesArePartial: boolean;
  attendanceNote: string;
}

export interface DashboardSummary {
  fromDate: string;
  toDate: string;
  totalStudents: number;
  activeStudents: number;
  activeMemberships: number;
  expiredMemberships: number;
  expiringIn7Days: number;
  membershipRevenue: number;
  dailyPassRevenue: number;
  totalRevenue: number;
  dailyPassesSoldCount: number;
  pendingBalance: number;
  membershipsWithPendingBalanceCount: number;
  totalExpenses: number;
  administrativeResult: number;
  administrativeResultNote: string;
  registeredAttendancesCount: number;
  attendancesArePartial: boolean;
  attendanceNote: string;
}

export interface RevenuePoint {
  date: string;
  membershipRevenue: number;
  dailyPassRevenue: number;
  totalRevenue: number;
  expenses: number;
  administrativeResult: number;
}

export interface RevenueByType {
  fromDate: string;
  toDate: string;
  totalRevenue: number;
  totalExpenses: number;
  revenueByType: Array<{
    type: PaymentType;
    amount: number;
    count: number;
    percentage: number;
  }>;
  revenueByMethod: Array<{
    method: PaymentMethod;
    amount: number;
    count: number;
    percentage: number;
  }>;
  expensesByCategory: Array<{
    category: ExpenseCategory;
    amount: number;
    count: number;
    percentage: number;
  }>;
}
