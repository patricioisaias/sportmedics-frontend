import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  CalendarCheck2,
  ClipboardList,
  Clock,
  CreditCard,
  Info,
  Receipt,
  Ticket,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { dashboardService } from '../../services/dashboardService';
import { getErrorMessage } from '../../services/api';
import {
  EXPENSE_CATEGORY_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_TYPE_LABELS,
  firstDayOfMonthIso,
  formatCLP,
  formatDate,
  todayIso,
} from '../../utils/format';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { FeedbackBanner, LoadingState } from '../../components/ui/FeedbackBanner';

function daysAgoIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function DashboardPage() {
  const { isOwner } = useAuth();
  return isOwner ? <OwnerDashboard /> : <TrainerOperationalDashboard />;
}

function TrainerOperationalDashboard() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard', 'operational'],
    queryFn: () => dashboardService.getOperational(),
  });

  if (isLoading) return <LoadingState label="Cargando vista operativa..." />;
  if (error || !data) {
    return <FeedbackBanner tone="error" message={getErrorMessage(error, 'Error al cargar dashboard')} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Panel operativo</h1>
          <p className="text-sm text-slate-500">Resumen del día {formatDate(data.date)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/students">
            <Button size="sm">Alumnos</Button>
          </Link>
          <Link to="/payments">
            <Button variant="secondary" size="sm">
              Registrar pago
            </Button>
          </Link>
          <Link to="/daily-passes">
            <Button variant="secondary" size="sm">
              Vender pase diario
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <KpiCard
          title="Alumnos activos"
          value={String(data.activeStudents)}
          subtitle={`De ${data.totalStudents} registrados en total`}
          icon={<Users className="h-5 w-5 text-emerald-700" />}
          to="/students"
        />
        <KpiCard
          title="Membresías vigentes"
          value={String(data.activeMemberships)}
          subtitle={`${data.expiredMemberships} vencidas en historial`}
          icon={<ClipboardList className="h-5 w-5 text-sky-700" />}
          to="/students"
        />
        <KpiCard
          title="Por vencer (próximos 7 días)"
          value={String(data.expiringIn7Days)}
          subtitle="Requieren renovación manual"
          icon={<Clock className="h-5 w-5 text-amber-600" />}
          highlight={data.expiringIn7Days > 0 ? 'amber' : undefined}
          to="/students?filter=EXPIRING"
        />
        <KpiCard
          title="Membresías con saldo pendiente"
          value={String(data.membershipsWithPendingBalanceCount)}
          subtitle="Con pagos parciales o pendientes"
          icon={<AlertTriangle className="h-5 w-5 text-amber-600" />}
          to="/students?filter=PENDING_BALANCE"
        />
        <KpiCard
          title="Asistencias registradas hoy"
          value={String(data.todayRegisteredAttendances)}
          subtitle="Registro opcional / parcial"
          icon={<CalendarCheck2 className="h-5 w-5 text-slate-600" />}
          badge="Parcial"
          to="/attendance"
        />
      </div>

      <FeedbackBanner tone="info" message={data.attendanceNote} />
    </div>
  );
}

function OwnerDashboard() {
  const [fromDate, setFromDate] = useState(firstDayOfMonthIso);
  const [toDate, setToDate] = useState(todayIso);

  const summaryQuery = useQuery({
    queryKey: ['dashboard', 'summary', fromDate, toDate],
    queryFn: () => dashboardService.getSummary(fromDate, toDate),
  });

  const revenueQuery = useQuery({
    queryKey: ['dashboard', 'revenue', fromDate, toDate],
    queryFn: () => dashboardService.getDailyRevenue(fromDate, toDate),
  });

  const breakdownQuery = useQuery({
    queryKey: ['dashboard', 'revenue-by-type', fromDate, toDate],
    queryFn: () => dashboardService.getRevenueByType(fromDate, toDate),
  });

  const applyPreset = (from: string, to: string) => {
    setFromDate(from);
    setToDate(to);
  };

  const isLoading = summaryQuery.isLoading || revenueQuery.isLoading || breakdownQuery.isLoading;
  const error = summaryQuery.error || revenueQuery.error || breakdownQuery.error;

  const summary = summaryQuery.data;
  const dailySeries = (revenueQuery.data ?? []).map((pt) => ({
    ...pt,
    shortDate: pt.date.slice(8, 10) + '/' + pt.date.slice(5, 7),
  }));
  const breakdown = breakdownQuery.data;

  return (
    <div className="space-y-6">
      {/* Encabezado y selector de período */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Dashboard financiero y operativo</h1>
          <p className="text-sm text-slate-500">
            Ingresos confirmados exclusivamente a partir de pagos válidos
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Desde</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Hasta</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            />
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => applyPreset(firstDayOfMonthIso(), todayIso())}
          >
            Mes actual
          </Button>
          <Button variant="secondary" size="sm" onClick={() => applyPreset(daysAgoIso(6), todayIso())}>
            7 días
          </Button>
          <Button variant="secondary" size="sm" onClick={() => applyPreset(daysAgoIso(29), todayIso())}>
            30 días
          </Button>
        </div>
      </div>

      {error && (
        <FeedbackBanner
          tone="error"
          message={getErrorMessage(error, 'Error al cargar indicadores del dashboard')}
        />
      )}

      {isLoading || !summary ? (
        <LoadingState label="Calculando indicadores del período..." />
      ) : (
        <>
          {/* KPIs Financieros principales */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              title="Ingresos recibidos"
              value={formatCLP(summary.totalRevenue)}
              subtitle={`Mensualidades ${formatCLP(summary.membershipRevenue)} · Pases ${formatCLP(summary.dailyPassRevenue)}`}
              icon={<Wallet className="h-5 w-5 text-emerald-700" />}
              badge="Pagos válidos"
            />
            <KpiCard
              title="Gastos registrados"
              value={formatCLP(summary.totalExpenses)}
              subtitle={`Período ${formatDate(summary.fromDate)} – ${formatDate(summary.toDate)}`}
              icon={<Receipt className="h-5 w-5 text-rose-600" />}
            />
            <KpiCard
              title="Resultado administrativo"
              value={formatCLP(summary.administrativeResult)}
              subtitle="Ingresos recibidos − gastos"
              icon={<TrendingUp className="h-5 w-5 text-sky-700" />}
              highlight={summary.administrativeResult >= 0 ? 'emerald' : 'rose'}
            />
            <KpiCard
              title="Saldos pendientes"
              value={formatCLP(summary.pendingBalance)}
              subtitle={`${summary.membershipsWithPendingBalanceCount} membresías · Clic para ver deudores`}
              icon={<CreditCard className="h-5 w-5 text-amber-600" />}
              highlight={summary.pendingBalance > 0 ? 'amber' : undefined}
              badge="Por cobrar"
              to="/students?filter=PENDING_BALANCE"
            />
          </div>

          {/* KPIs Operativos */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <MiniStat
              label="Alumnos activos"
              value={`${summary.activeStudents} / ${summary.totalStudents}`}
              icon={<Users className="h-4 w-4 text-emerald-700" />}
              to="/students"
            />
            <MiniStat
              label="Membresías vigentes"
              value={String(summary.activeMemberships)}
              icon={<ClipboardList className="h-4 w-4 text-sky-700" />}
              to="/students"
            />
            <MiniStat
              label="Por vencer (7 días)"
              value={String(summary.expiringIn7Days)}
              icon={<Clock className="h-4 w-4 text-amber-600" />}
              to="/students?filter=EXPIRING"
            />
            <MiniStat
              label="Pases diarios vendidos"
              value={String(summary.dailyPassesSoldCount)}
              icon={<Ticket className="h-4 w-4 text-emerald-700" />}
              to="/daily-passes"
            />
            <MiniStat
              label="Asistencias (parcial)"
              value={String(summary.registeredAttendancesCount)}
              icon={<CalendarCheck2 className="h-4 w-4 text-slate-600" />}
              to="/attendance"
            />
          </div>

          {/* Gráfico de serie diaria */}
          <Card className="p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Ingresos recibidos y gastos por día
                </h2>
                <p className="text-xs text-slate-500">
                  Agrupado por fecha efectiva de pago y fecha de gasto
                </p>
              </div>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailySeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="shortDate" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    tickFormatter={(v: number) => (v >= 1000 ? `$${Math.round(v / 1000)}k` : `$${v}`)}
                  />
                  <Tooltip
                    formatter={(value: number | string) => formatCLP(Number(value))}
                    labelFormatter={(label) => `Fecha: ${label}`}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="membershipRevenue"
                    name="Mensualidades"
                    stackId="rev"
                    fill="#047857"
                    radius={[0, 0, 0, 0]}
                  />
                  <Bar
                    dataKey="dailyPassRevenue"
                    name="Pases diarios"
                    stackId="rev"
                    fill="#0284c7"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar dataKey="expenses" name="Gastos" fill="#e11d48" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Desgloses */}
          {breakdown && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <Card className="p-5">
                <h3 className="mb-3 text-sm font-semibold text-slate-900">Ingresos por servicio</h3>
                <div className="space-y-3">
                  {breakdown.revenueByType.map((item) => (
                    <BreakdownRow
                      key={item.type}
                      label={PAYMENT_TYPE_LABELS[item.type]}
                      amount={item.amount}
                      count={item.count}
                      percentage={item.percentage}
                      barClass={item.type === 'MEMBERSHIP' ? 'bg-emerald-600' : 'bg-sky-600'}
                    />
                  ))}
                </div>
              </Card>

              <Card className="p-5">
                <h3 className="mb-3 text-sm font-semibold text-slate-900">Ingresos por método de pago</h3>
                <div className="space-y-3">
                  {breakdown.revenueByMethod.map((item) => (
                    <BreakdownRow
                      key={item.method}
                      label={PAYMENT_METHOD_LABELS[item.method]}
                      amount={item.amount}
                      count={item.count}
                      percentage={item.percentage}
                      barClass="bg-emerald-600"
                    />
                  ))}
                </div>
              </Card>

              <Card className="p-5">
                <h3 className="mb-3 text-sm font-semibold text-slate-900">Gastos por categoría</h3>
                <div className="space-y-3">
                  {breakdown.expensesByCategory.map((item) => (
                    <BreakdownRow
                      key={item.category}
                      label={EXPENSE_CATEGORY_LABELS[item.category]}
                      amount={item.amount}
                      count={item.count}
                      percentage={item.percentage}
                      barClass="bg-rose-500"
                    />
                  ))}
                </div>
              </Card>
            </div>
          )}

          {/* Notas de transparencia metodológica */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-600">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
              <span>{summary.administrativeResultNote}</span>
            </div>
            <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-600">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>{summary.attendanceNote}</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function KpiCard({
  title,
  value,
  subtitle,
  icon,
  highlight,
  badge,
  to,
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: React.ReactNode;
  highlight?: 'emerald' | 'amber' | 'rose';
  badge?: string;
  to?: string;
}) {
  const valueClass =
    highlight === 'emerald'
      ? 'text-emerald-700'
      : highlight === 'rose'
        ? 'text-rose-700'
        : highlight === 'amber'
          ? 'text-amber-700'
          : 'text-slate-900';

  const content = (
    <Card className={`p-4 ${to ? 'transition hover:border-emerald-300 hover:shadow-sm' : ''}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-xs font-medium text-slate-500">{title}</p>
            {badge && <Badge tone={highlight === 'amber' ? 'amber' : 'slate'}>{badge}</Badge>}
          </div>
          <p className={`mt-1.5 text-2xl font-bold tracking-tight ${valueClass}`}>{value}</p>
          <p className="mt-1 text-xs text-slate-500">
            {subtitle}
            {to && <span className="ml-1.5 font-medium text-emerald-700">Ver →</span>}
          </p>
        </div>
        <div className="rounded-lg bg-slate-50 p-2">{icon}</div>
      </div>
    </Card>
  );

  return to ? <Link to={to}>{content}</Link> : content;
}

function MiniStat({
  label,
  value,
  icon,
  to,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  to?: string;
}) {
  const content = (
    <Card
      className={`flex items-center justify-between gap-2 px-3.5 py-3 ${
        to ? 'transition hover:border-emerald-300 hover:shadow-sm' : ''
      }`}
    >
      <div>
        <p className="text-[11px] font-medium text-slate-500">{label}</p>
        <p className="mt-0.5 text-base font-bold text-slate-900">{value}</p>
      </div>
      {icon}
    </Card>
  );
  return to ? <Link to={to}>{content}</Link> : content;
}

function BreakdownRow({
  label,
  amount,
  count,
  percentage,
  barClass,
}: {
  label: string;
  amount: number;
  count: number;
  percentage: number;
  barClass: string;
}) {
  const width = Math.min(100, Math.max(0, Number(percentage)));
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="font-medium text-slate-700">
          {label} <span className="text-slate-400">({count})</span>
        </span>
        <span className="font-semibold text-slate-900">
          {formatCLP(amount)} <span className="font-normal text-slate-500">({width.toFixed(0)}%)</span>
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full ${barClass}`} style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}
