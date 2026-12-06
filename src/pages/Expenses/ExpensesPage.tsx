import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Download, Receipt } from 'lucide-react';
import type { ExpenseCategory } from '../../types/api';
import { expenseService } from '../../services/expenseService';
import { getErrorMessage } from '../../services/api';
import {
  EXPENSE_CATEGORY_LABELS,
  firstDayOfMonthIso,
  formatCLP,
  formatDate,
  todayIso,
} from '../../utils/format';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, FeedbackBanner, LoadingState } from '../../components/ui/FeedbackBanner';
import { Pagination } from '../../components/ui/Pagination';

const expenseSchema = z.object({
  description: z.string().trim().min(1, 'La descripción es obligatoria').max(255),
  category: z.enum(['RENT', 'UTILITIES', 'EQUIPMENT', 'MAINTENANCE', 'SALARIES', 'OTHER']),
  amount: z
    .string()
    .trim()
    .min(1, 'El monto es obligatorio')
    .refine((v) => !Number.isNaN(Number(v)) && Number(v) >= 1, 'El monto debe ser mayor que cero'),
  expenseDate: z.string().min(1, 'La fecha es obligatoria'),
});

type ExpenseFormValues = z.infer<typeof expenseSchema>;

const CATEGORIES: ExpenseCategory[] = [
  'RENT',
  'UTILITIES',
  'EQUIPMENT',
  'MAINTENANCE',
  'SALARIES',
  'OTHER',
];

export function ExpensesPage() {
  const queryClient = useQueryClient();
  const [categoryFilter, setCategoryFilter] = useState<ExpenseCategory | ''>('');
  const [fromDate, setFromDate] = useState(firstDayOfMonthIso);
  const [toDate, setToDate] = useState(todayIso);
  const [page, setPage] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ExpenseFormValues>({
    resolver: zodResolver(expenseSchema),
    defaultValues: {
      description: '',
      category: 'UTILITIES',
      amount: '',
      expenseDate: todayIso(),
    },
  });

  const expensesQuery = useQuery({
    queryKey: ['expenses', categoryFilter, fromDate, toDate, page],
    queryFn: () =>
      expenseService.findAll({
        category: categoryFilter,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        page,
        size: 15,
      }),
  });

  const onSubmit = async (values: ExpenseFormValues) => {
    setFeedback(null);
    try {
      const created = await expenseService.register({
        description: values.description,
        category: values.category,
        amount: Number(values.amount),
        expenseDate: values.expenseDate,
      });
      void queryClient.invalidateQueries({ queryKey: ['expenses'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      reset({
        description: '',
        category: values.category,
        amount: '',
        expenseDate: todayIso(),
      });
      setFeedback({
        tone: 'success',
        message: `Gasto "${created.description}" por ${formatCLP(created.amount)} registrado.`,
      });
    } catch (err) {
      setFeedback({ tone: 'error', message: getErrorMessage(err) });
    }
  };

  const handleExportExcel = async () => {
    setExporting(true);
    setFeedback(null);
    try {
      await expenseService.exportExcel({
        category: categoryFilter,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      });
    } catch (err) {
      setFeedback({ tone: 'error', message: getErrorMessage(err) });
    } finally {
      setExporting(false);
    }
  };

  const data = expensesQuery.data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Gastos administrativos</h1>
          <p className="text-sm text-slate-500">
            Registro y control de egresos del gimnasio (exclusivo para dueño)
          </p>
        </div>
        <Button variant="secondary" onClick={() => void handleExportExcel()} disabled={exporting}>
          <Download className="h-4 w-4" />
          {exporting ? 'Generando...' : 'Exportar Excel (.xlsx)'}
        </Button>
      </div>

      {feedback && (
        <FeedbackBanner
          tone={feedback.tone}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* Formulario rápido */}
      <Card className="p-5">
        <div className="mb-4 flex items-center gap-2">
          <Receipt className="h-5 w-5 text-rose-600" />
          <h2 className="text-sm font-semibold text-slate-900">Registrar gasto</h2>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4" noValidate>
          <div className="sm:col-span-2 lg:col-span-1">
            <label className="mb-1 block text-xs font-medium text-slate-700">Descripción *</label>
            <input
              {...register('description')}
              placeholder="Ej. Cuenta de luz mes actual"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-rose-600">{errors.description.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Categoría *</label>
            <select
              {...register('category')}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {EXPENSE_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Monto (CLP) *</label>
            <input
              type="number"
              min={1}
              step="any"
              placeholder="Ej. 45000"
              {...register('amount')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            {errors.amount && <p className="mt-1 text-xs text-rose-600">{errors.amount.message}</p>}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Fecha *</label>
            <input
              type="date"
              {...register('expenseDate')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-4">
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Registrando...' : 'Registrar gasto'}
            </Button>
          </div>
        </form>
      </Card>

      {/* Filtros */}
      <Card className="p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Categoría</label>
            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value as ExpenseCategory | '');
                setPage(0);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
            >
              <option value="">Todas</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {EXPENSE_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Desde</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(0);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Hasta</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(0);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
            />
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setCategoryFilter('');
              setFromDate('');
              setToDate('');
              setPage(0);
            }}
          >
            Ver todos
          </Button>
        </div>
      </Card>

      {/* Tabla */}
      <Card className="overflow-hidden">
        {expensesQuery.isLoading ? (
          <LoadingState label="Cargando gastos..." />
        ) : expensesQuery.error ? (
          <div className="p-4">
            <FeedbackBanner tone="error" message={getErrorMessage(expensesQuery.error)} />
          </div>
        ) : !data || data.content.length === 0 ? (
          <EmptyState title="No se encontraron gastos en este período" />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Fecha</th>
                    <th className="px-4 py-3">Descripción</th>
                    <th className="px-4 py-3">Categoría</th>
                    <th className="px-4 py-3">Monto</th>
                    <th className="hidden px-4 py-3 md:table-cell">Registrado por</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.content.map((e) => (
                    <tr key={e.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-slate-600">{formatDate(e.expenseDate)}</td>
                      <td className="px-4 py-3 font-medium text-slate-900">{e.description}</td>
                      <td className="px-4 py-3">
                        <Badge tone="slate">{EXPENSE_CATEGORY_LABELS[e.category]}</Badge>
                      </td>
                      <td className="px-4 py-3 font-semibold text-rose-700">{formatCLP(e.amount)}</td>
                      <td className="hidden px-4 py-3 text-xs text-slate-500 md:table-cell">
                        {e.registeredByName}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} onPageChange={setPage} />
          </>
        )}
      </Card>
    </div>
  );
}
