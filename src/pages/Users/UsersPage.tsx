import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { KeyRound, Pencil, Plus, Power } from 'lucide-react';
import type { UserItem } from '../../types/api';
import { useAuth } from '../../context/AuthContext';
import {
  userService,
  type CreateUserPayload,
  type UpdateUserPayload,
} from '../../services/userService';
import { getErrorMessage } from '../../services/api';
import { ROLE_LABELS, formatDate } from '../../utils/format';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, FeedbackBanner, LoadingState } from '../../components/ui/FeedbackBanner';
import { Modal } from '../../components/ui/Modal';
import { Pagination } from '../../components/ui/Pagination';

const createUserSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Mínimo 3 caracteres')
    .max(50)
    .regex(/^[a-zA-Z0-9._-]+$/, 'Solo letras, números, puntos, guiones y guion bajo'),
  fullName: z.string().trim().min(1, 'El nombre completo es obligatorio').max(120),
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres').max(100),
  role: z.enum(['OWNER', 'TRAINER']),
});

const updateUserSchema = z.object({
  fullName: z.string().trim().min(1, 'El nombre completo es obligatorio').max(120),
  role: z.enum(['OWNER', 'TRAINER']),
});

const resetPasswordSchema = z.object({
  newPassword: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres').max(100),
});

type CreateUserForm = z.infer<typeof createUserSchema>;
type UpdateUserForm = z.infer<typeof updateUserSchema>;
type ResetPasswordForm = z.infer<typeof resetPasswordSchema>;

export function UsersPage() {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserItem | null>(null);
  const [resetTarget, setResetTarget] = useState<UserItem | null>(null);

  const usersQuery = useQuery({
    queryKey: ['users', page],
    queryFn: () => userService.findAll(page, 20),
  });

  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, active }: { id: number; active: boolean }) =>
      userService.changeStatus(id, active),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['users'] });
      setFeedback({
        tone: 'success',
        message: `Cuenta @${updated.username} ${updated.active ? 'activada' : 'desactivada'}.`,
      });
    },
    onError: (err) => setFeedback({ tone: 'error', message: getErrorMessage(err) }),
  });

  const data = usersQuery.data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Usuarios del sistema</h1>
          <p className="text-sm text-slate-500">
            Administración de cuentas y roles (solo dueño). Al desactivar o cambiar rol, las sesiones activas se
            revocan de inmediato.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          Nuevo usuario
        </Button>
      </div>

      {feedback && <FeedbackBanner tone={feedback.tone} message={feedback.message} />}

      <Card className="overflow-hidden">
        {usersQuery.isLoading ? (
          <LoadingState label="Cargando usuarios..." />
        ) : usersQuery.error ? (
          <div className="p-4">
            <FeedbackBanner tone="error" message={getErrorMessage(usersQuery.error)} />
          </div>
        ) : !data || data.content.length === 0 ? (
          <EmptyState title="No hay usuarios registrados" />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Usuario</th>
                    <th className="px-4 py-3">Rol</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="hidden px-4 py-3 md:table-cell">Creado</th>
                    <th className="px-4 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.content.map((u) => {
                    const isSelf = currentUser?.id === u.id;
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900">
                            {u.fullName}{' '}
                            {isSelf && <span className="text-xs font-normal text-slate-400">(tú)</span>}
                          </p>
                          <p className="text-xs text-slate-500">@{u.username}</p>
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone={u.role === 'OWNER' ? 'emerald' : 'sky'}>
                            {ROLE_LABELS[u.role]}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone={u.active ? 'emerald' : 'slate'}>
                            {u.active ? 'Activo' : 'Inactivo'}
                          </Badge>
                        </td>
                        <td className="hidden px-4 py-3 text-xs text-slate-500 md:table-cell">
                          {formatDate(u.createdAt)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setEditingUser(u)}
                              title="Editar nombre y rol"
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setResetTarget(u)}
                              title="Restablecer contraseña"
                            >
                              <KeyRound className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={isSelf || toggleStatusMutation.isPending}
                              onClick={() => toggleStatusMutation.mutate({ id: u.id, active: !u.active })}
                              title={
                                isSelf
                                  ? 'No puedes desactivar tu propia cuenta'
                                  : u.active
                                    ? 'Desactivar cuenta'
                                    : 'Activar cuenta'
                              }
                            >
                              <Power className="h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} onPageChange={setPage} />
          </>
        )}
      </Card>

      <CreateUserModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(created) => {
          void queryClient.invalidateQueries({ queryKey: ['users'] });
          setFeedback({ tone: 'success', message: `Usuario @${created.username} creado.` });
        }}
      />

      <EditUserModal
        user={editingUser}
        onClose={() => setEditingUser(null)}
        onUpdated={(updated) => {
          void queryClient.invalidateQueries({ queryKey: ['users'] });
          setFeedback({ tone: 'success', message: `Usuario @${updated.username} actualizado.` });
        }}
      />

      <ResetPasswordModal
        user={resetTarget}
        onClose={() => setResetTarget(null)}
        onDone={(username) => {
          setFeedback({
            tone: 'success',
            message: `Contraseña de @${username} restablecida correctamente.`,
          });
        }}
      />
    </div>
  );
}

function CreateUserModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (u: UserItem) => void;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateUserForm>({
    resolver: zodResolver(createUserSchema),
    defaultValues: { username: '', fullName: '', password: '', role: 'TRAINER' },
  });

  useEffect(() => {
    if (open) {
      setServerError(null);
      reset({ username: '', fullName: '', password: '', role: 'TRAINER' });
    }
  }, [open, reset]);

  const onSubmit = async (values: CreateUserForm) => {
    setServerError(null);
    try {
      const payload: CreateUserPayload = values;
      const created = await userService.create(payload);
      onCreated(created);
      onClose();
    } catch (err) {
      setServerError(getErrorMessage(err));
    }
  };

  return (
    <Modal open={open} title="Crear usuario" onClose={onClose}>
      {serverError && (
        <div className="mb-4">
          <FeedbackBanner tone="error" message={serverError} />
        </div>
      )}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">Usuario *</label>
          <input
            {...register('username')}
            placeholder="Ej. profe.carlos"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          {errors.username && <p className="mt-1 text-xs text-rose-600">{errors.username.message}</p>}
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">Nombre completo *</label>
          <input
            {...register('fullName')}
            placeholder="Ej. Carlos Muñoz"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          {errors.fullName && <p className="mt-1 text-xs text-rose-600">{errors.fullName.message}</p>}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Contraseña (mín. 8) *</label>
            <input
              type="password"
              {...register('password')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            {errors.password && <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>}
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Rol *</label>
            <select
              {...register('role')}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="TRAINER">Entrenador</option>
              <option value="OWNER">Dueño</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Creando...' : 'Crear usuario'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function EditUserModal({
  user,
  onClose,
  onUpdated,
}: {
  user: UserItem | null;
  onClose: () => void;
  onUpdated: (u: UserItem) => void;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<UpdateUserForm>({
    resolver: zodResolver(updateUserSchema),
    defaultValues: { fullName: '', role: 'TRAINER' },
  });

  useEffect(() => {
    if (user) {
      setServerError(null);
      reset({ fullName: user.fullName, role: user.role });
    }
  }, [user, reset]);

  const onSubmit = async (values: UpdateUserForm) => {
    if (!user) return;
    setServerError(null);
    try {
      const payload: UpdateUserPayload = values;
      const updated = await userService.update(user.id, payload);
      onUpdated(updated);
      onClose();
    } catch (err) {
      setServerError(getErrorMessage(err));
    }
  };

  return (
    <Modal open={user !== null} title={user ? `Editar @${user.username}` : 'Editar usuario'} onClose={onClose}>
      {serverError && (
        <div className="mb-4">
          <FeedbackBanner tone="error" message={serverError} />
        </div>
      )}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">Nombre completo *</label>
          <input
            {...register('fullName')}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          {errors.fullName && <p className="mt-1 text-xs text-rose-600">{errors.fullName.message}</p>}
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">Rol *</label>
          <select
            {...register('role')}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="TRAINER">Entrenador</option>
            <option value="OWNER">Dueño</option>
          </select>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Guardando...' : 'Guardar cambios'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function ResetPasswordModal({
  user,
  onClose,
  onDone,
}: {
  user: UserItem | null;
  onClose: () => void;
  onDone: (username: string) => void;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordForm>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { newPassword: '' },
  });

  useEffect(() => {
    if (user) {
      setServerError(null);
      reset({ newPassword: '' });
    }
  }, [user, reset]);

  const onSubmit = async (values: ResetPasswordForm) => {
    if (!user) return;
    setServerError(null);
    try {
      await userService.resetPassword(user.id, values.newPassword);
      onDone(user.username);
      onClose();
    } catch (err) {
      setServerError(getErrorMessage(err));
    }
  };

  return (
    <Modal
      open={user !== null}
      title={user ? `Restablecer contraseña — @${user.username}` : 'Restablecer contraseña'}
      onClose={onClose}
    >
      {serverError && (
        <div className="mb-4">
          <FeedbackBanner tone="error" message={serverError} />
        </div>
      )}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Nueva contraseña (mín. 8 caracteres) *
          </label>
          <input
            type="password"
            {...register('newPassword')}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          {errors.newPassword && (
            <p className="mt-1 text-xs text-rose-600">{errors.newPassword.message}</p>
          )}
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Guardando...' : 'Actualizar contraseña'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
