import type {
  ExpenseCategory,
  MembershipStatus,
  PaymentMethod,
  PaymentStatus,
  PaymentType,
  StudentStatus,
  UserRole,
} from '../types/api';

const clpFormatter = new Intl.NumberFormat('es-CL', {
  style: 'currency',
  currency: 'CLP',
  maximumFractionDigits: 0,
});

export function formatCLP(value: number | string | null | undefined): string {
  const num = typeof value === 'string' ? Number(value) : (value ?? 0);
  if (Number.isNaN(num)) return '$0';
  return clpFormatter.format(num);
}

export function formatDate(isoDate: string | null | undefined): string {
  if (!isoDate) return '—';
  const [year, month, day] = isoDate.slice(0, 10).split('-');
  if (!year || !month || !day) return isoDate;
  return `${day}/${month}/${year}`;
}

export function formatDateTime(isoDateTime: string | null | undefined): string {
  if (!isoDateTime) return '—';
  const datePart = formatDate(isoDateTime);
  const timeMatch = isoDateTime.match(/T(\d{2}:\d{2})/);
  return timeMatch ? `${datePart} ${timeMatch[1]}` : datePart;
}

export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function firstDayOfMonthIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}-01`;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  OWNER: 'Dueño',
  TRAINER: 'Entrenador',
};

export const STUDENT_STATUS_LABELS: Record<StudentStatus, string> = {
  ACTIVE: 'Activo',
  INACTIVE: 'Inactivo',
  SUSPENDED: 'Suspendido',
};

export const MEMBERSHIP_STATUS_LABELS: Record<MembershipStatus, string> = {
  ACTIVE: 'Vigente',
  EXPIRED: 'Vencida',
  CANCELLED: 'Cancelada',
};

export const PAYMENT_TYPE_LABELS: Record<PaymentType, string> = {
  MEMBERSHIP: 'Mensualidad',
  DAILY_PASS: 'Pase diario',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  BANK_TRANSFER: 'Transferencia',
  CASH: 'Efectivo',
  CARD: 'Tarjeta',
  OTHER: 'Otro',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  VALID: 'Válido',
  VOIDED: 'Anulado',
};

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  RENT: 'Arriendo',
  UTILITIES: 'Servicios básicos',
  EQUIPMENT: 'Equipamiento',
  MAINTENANCE: 'Mantención',
  SALARIES: 'Sueldos',
  OTHER: 'Otros',
};
