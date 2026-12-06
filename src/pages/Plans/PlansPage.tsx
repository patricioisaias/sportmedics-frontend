import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Pencil, Plus, Power } from 'lucide-react';
import type { DailyPassPlan, MembershipPlan } from '../../types/api';
import { useAuth } from '../../context/AuthContext';
import {
  planService,
  type DailyPassPlanPayload,
  type MembershipPlanPayload,
} from '../../services/planService';
import { getErrorMessage } from '../../services/api';
import { formatCLP } from '../../utils/format';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, FeedbackBanner, LoadingState } from '../../components/ui/FeedbackBanner';
import { Modal } from '../../components/ui/Modal';

type CatalogTab = 'membership' | 'daily-pass';

const membershipPlanSchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(100),
  description: z.string().max(255).optional(),
  durationDays: z.coerce.number().int().min(1, 'La duración debe ser al menos 1 día'),
  price: z.coerce.number().min(1, 'El precio debe ser mayor que cero'),
});

const dailyPassPlanSchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(100),
  description: z.string().max(255).optional(),
  price: z.coerce.number().min(1, 'El precio debe ser mayor que cero'),
});

type MembershipPlanForm = z.infer<typeof membershipPlanSchema>;
type DailyPassPlanForm = z.infer<typeof dailyPassPlanSchema>;

export function PlansPage() {
  const { isOwner } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<CatalogTab>('membership');
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);

  const [mpModalOpen, setMpModalOpen] = useState(false);
  const [editingMp, setEditingMp] = useState<MembershipPlan | null>(null);

  const [dpModalOpen, setDpModalOpen] = useState(false);
  const [editingDp, setEditingDp] = useState<DailyPassPlan | null>(null);

  const membershipPlansQuery = useQuery({
    queryKey: ['membership-plans', false],
    queryFn: () => planService.findMembershipPlans(false),
  });

  const dailyPassPlansQuery = useQuery({
    queryKey: ['daily-pass-plans', false],
    queryFn: () => planService.findDailyPassPlans(false),
  });

  const saveMpMutation = useMutation({
    mutationFn: (payload: MembershipPlanPayload) =>
      editingMp
        ? planService.updateMembershipPlan(editingMp.id, payload)
        : planService.createMembershipPlan(payload),
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ['membership-plans'] });
      setFeedback({
        tone: 'success',
        message: editingMp
          ? `Plan "${saved.name}" actualizado.`
          : `Plan "${saved.name}" creado correctamente.`,
      });
    },
  });

  const toggleMpMutation = useMutation({
    mutationFn: ({ id, active }: { id: number; active: boolean }) =>
      planService.changeMembershipPlanStatus(id, active),
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ['membership-plans'] });
      setFeedback({
        tone: 'success',
        message: `Plan "${saved.name}" ${saved.active ? 'activado' : 'desactivado'}.`,
      });
    },
    onError: (err) => setFeedback({ tone: 'error', message: getErrorMessage(err) }),
  });

  const saveDpMutation = useMutation({
    mutationFn: (payload: DailyPassPlanPayload) =>
      editingDp
        ? planService.updateDailyPassPlan(editingDp.id, payload)
        : planService.createDailyPassPlan(payload),
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ['daily-pass-plans'] });
      setFeedback({
        tone: 'success',
        message: editingDp
          ? `Pase diario "${saved.name}" actualizado.`
          : `Pase diario "${saved.name}" creado correctamente.`,
      });
    },
  });

  const toggleDpMutation = useMutation({
    mutationFn: ({ id, active }: { id: number; active: boolean }) =>
      planService.changeDailyPassPlanStatus(id, active),
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ['daily-pass-plans'] });
      setFeedback({
        tone: 'success',
        message: `Pase diario "${saved.name}" ${saved.active ? 'activado' : 'desactivado'}.`,
      });
    },
    onError: (err) => setFeedback({ tone: 'error', message: getErrorMessage(err) }),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Catálogo de planes</h1>
          <p className="text-sm text-slate-500">
            Cambiar el precio de un plan no modifica membresías ni ventas registradas anteriormente.
          </p>
        </div>

        {isOwner && (
          <Button
            onClick={() => {
              if (tab === 'membership') {
                setEditingMp(null);
                setMpModalOpen(true);
              } else {
                setEditingDp(null);
                setDpModalOpen(true);
              }
            }}
          >
            <Plus className="h-4 w-4" />
            {tab === 'membership' ? 'Nuevo plan de membresía' : 'Nuevo pase diario'}
          </Button>
        )}
      </div>

      {!isOwner && (
        <FeedbackBanner
          tone="info"
          message="Modo consulta: solo el dueño puede crear, editar precios o desactivar planes."
        />
      )}

      {feedback && <FeedbackBanner tone={feedback.tone} message={feedback.message} />}

      <div className="border-b border-slate-200">
        <nav className="-mb-px flex gap-6">
          <button
            type="button"
            onClick={() => setTab('membership')}
            className={`border-b-2 pb-3 text-sm font-medium ${
              tab === 'membership'
                ? 'border-emerald-700 text-emerald-800'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            Planes de membresía
          </button>
          <button
            type="button"
            onClick={() => setTab('daily-pass')}
            className={`border-b-2 pb-3 text-sm font-medium ${
              tab === 'daily-pass'
                ? 'border-emerald-700 text-emerald-800'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            Planes de pases diarios
          </button>
        </nav>
      </div>

      {tab === 'membership' ? (
        <Card className="overflow-hidden">
          {membershipPlansQuery.isLoading ? (
            <LoadingState />
          ) : membershipPlansQuery.error ? (
            <div className="p-4">
              <FeedbackBanner tone="error" message={getErrorMessage(membershipPlansQuery.error)} />
            </div>
          ) : !membershipPlansQuery.data || membershipPlansQuery.data.length === 0 ? (
            <EmptyState title="No hay planes de membresía configurados" />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Plan</th>
                    <th className="px-4 py-3">Duración</th>
                    <th className="px-4 py-3">Precio vigente</th>
                    <th className="px-4 py-3">Estado</th>
                    {isOwner && <th className="px-4 py-3 text-right">Acciones</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {membershipPlansQuery.data.map((plan) => (
                    <tr key={plan.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{plan.name}</p>
                        {plan.description && <p className="text-xs text-slate-500">{plan.description}</p>}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{plan.durationDays} días</td>
                      <td className="px-4 py-3 font-semibold text-slate-900">{formatCLP(plan.price)}</td>
                      <td className="px-4 py-3">
                        <Badge tone={plan.active ? 'emerald' : 'slate'}>
                          {plan.active ? 'Activo' : 'Inactivo'}
                        </Badge>
                      </td>
                      {isOwner && (
                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-1.5">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditingMp(plan);
                                setMpModalOpen(true);
                              }}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={toggleMpMutation.isPending}
                              onClick={() =>
                                toggleMpMutation.mutate({ id: plan.id, active: !plan.active })
                              }
                              title={plan.active ? 'Desactivar plan' : 'Activar plan'}
                            >
                              <Power className="h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : (
        <Card className="overflow-hidden">
          {dailyPassPlansQuery.isLoading ? (
            <LoadingState />
          ) : dailyPassPlansQuery.error ? (
            <div className="p-4">
              <FeedbackBanner tone="error" message={getErrorMessage(dailyPassPlansQuery.error)} />
            </div>
          ) : !dailyPassPlansQuery.data || dailyPassPlansQuery.data.length === 0 ? (
            <EmptyState title="No hay planes de pases diarios configurados" />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Producto</th>
                    <th className="px-4 py-3">Precio vigente</th>
                    <th className="px-4 py-3">Estado</th>
                    {isOwner && <th className="px-4 py-3 text-right">Acciones</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dailyPassPlansQuery.data.map((plan) => (
                    <tr key={plan.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{plan.name}</p>
                        {plan.description && <p className="text-xs text-slate-500">{plan.description}</p>}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">{formatCLP(plan.price)}</td>
                      <td className="px-4 py-3">
                        <Badge tone={plan.active ? 'emerald' : 'slate'}>
                          {plan.active ? 'Activo' : 'Inactivo'}
                        </Badge>
                      </td>
                      {isOwner && (
                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-1.5">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditingDp(plan);
                                setDpModalOpen(true);
                              }}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={toggleDpMutation.isPending}
                              onClick={() =>
                                toggleDpMutation.mutate({ id: plan.id, active: !plan.active })
                              }
                              title={plan.active ? 'Desactivar' : 'Activar'}
                            >
                              <Power className="h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      <MembershipPlanModal
        open={mpModalOpen}
        plan={editingMp}
        onClose={() => setMpModalOpen(false)}
        onSave={async (payload) => {
          await saveMpMutation.mutateAsync(payload);
        }}
      />

      <DailyPassPlanModal
        open={dpModalOpen}
        plan={editingDp}
        onClose={() => setDpModalOpen(false)}
        onSave={async (payload) => {
          await saveDpMutation.mutateAsync(payload);
        }}
      />
    </div>
  );
}

function MembershipPlanModal({
  open,
  plan,
  onClose,
  onSave,
}: {
  open: boolean;
  plan: MembershipPlan | null;
  onClose: () => void;
  onSave: (payload: MembershipPlanPayload) => Promise<void>;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<MembershipPlanForm>({
    resolver: zodResolver(membershipPlanSchema),
    defaultValues: { name: '', description: '', durationDays: 30, price: 25000 },
  });

  useEffect(() => {
    if (open) {
      setServerError(null);
      reset({
        name: plan?.name ?? '',
        description: plan?.description ?? '',
        durationDays: plan?.durationDays ?? 30,
        price: plan?.price ?? 25000,
      });
    }
  }, [open, plan, reset]);

  const onSubmit = async (values: MembershipPlanForm) => {
    setServerError(null);
    try {
      await onSave({
        name: values.name,
        description: values.description?.trim() || null,
        durationDays: values.durationDays,
        price: values.price,
      });
      onClose();
    } catch (err) {
      setServerError(getErrorMessage(err));
    }
  };

  return (
    <Modal open={open} title={plan ? 'Editar plan de membresía' : 'Nuevo plan de membresía'} onClose={onClose}>
      {serverError && (
        <div className="mb-4">
          <FeedbackBanner tone="error" message={serverError} />
        </div>
      )}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">Nombre *</label>
          <input
            {...register('name')}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
          />
          {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Duración (días) *</label>
            <input
              type="number"
              min={1}
              {...register('durationDays')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
            {errors.durationDays && (
              <p className="mt-1 text-xs text-rose-600">{errors.durationDays.message}</p>
            )}
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Precio (CLP) *</label>
            <input
              type="number"
              min={1}
              step="any"
              {...register('price')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
            {errors.price && <p className="mt-1 text-xs text-rose-600">{errors.price.message}</p>}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">Descripción (opcional)</label>
          <input
            {...register('description')}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Guardando...' : 'Guardar plan'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function DailyPassPlanModal({
  open,
  plan,
  onClose,
  onSave,
}: {
  open: boolean;
  plan: DailyPassPlan | null;
  onClose: () => void;
  onSave: (payload: DailyPassPlanPayload) => Promise<void>;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<DailyPassPlanForm>({
    resolver: zodResolver(dailyPassPlanSchema),
    defaultValues: { name: '', description: '', price: 3000 },
  });

  useEffect(() => {
    if (open) {
      setServerError(null);
      reset({
        name: plan?.name ?? '',
        description: plan?.description ?? '',
        price: plan?.price ?? 3000,
      });
    }
  }, [open, plan, reset]);

  const onSubmit = async (values: DailyPassPlanForm) => {
    setServerError(null);
    try {
      await onSave({
        name: values.name,
        description: values.description?.trim() || null,
        price: values.price,
      });
      onClose();
    } catch (err) {
      setServerError(getErrorMessage(err));
    }
  };

  return (
    <Modal open={open} title={plan ? 'Editar pase diario' : 'Nuevo plan de pase diario'} onClose={onClose}>
      {serverError && (
        <div className="mb-4">
          <FeedbackBanner tone="error" message={serverError} />
        </div>
      )}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">Nombre *</label>
          <input
            {...register('name')}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
          />
          {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>}
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">Precio (CLP) *</label>
          <input
            type="number"
            min={1}
            step="any"
            {...register('price')}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
          />
          {errors.price && <p className="mt-1 text-xs text-rose-600">{errors.price.message}</p>}
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">Descripción (opcional)</label>
          <input
            {...register('description')}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Guardando...' : 'Guardar pase'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
