import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { Student } from '../../types/api';
import type { StudentPayload } from '../../services/studentService';
import { getErrorMessage } from '../../services/api';
import { todayIso } from '../../utils/format';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { FeedbackBanner } from '../../components/ui/FeedbackBanner';

const studentSchema = z.object({
  firstName: z.string().trim().min(1, 'El nombre es obligatorio').max(80),
  lastName: z.string().trim().min(1, 'El apellido es obligatorio').max(80),
  phone: z.string().trim().min(1, 'El teléfono es obligatorio').max(30),
  email: z
    .string()
    .trim()
    .max(150)
    .refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Correo electrónico inválido'),
  registrationDate: z.string().optional(),
  notes: z.string().max(2000).optional(),
});

type StudentFormValues = z.infer<typeof studentSchema>;

interface StudentFormModalProps {
  open: boolean;
  student: Student | null;
  onClose: () => void;
  onSave: (payload: StudentPayload) => Promise<void>;
}

export function StudentFormModal({ open, student, onClose, onSave }: StudentFormModalProps) {
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<StudentFormValues>({
    resolver: zodResolver(studentSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      phone: '',
      email: '',
      registrationDate: todayIso(),
      notes: '',
    },
  });

  useEffect(() => {
    if (open) {
      setServerError(null);
      reset({
        firstName: student?.firstName ?? '',
        lastName: student?.lastName ?? '',
        phone: student?.phone ?? '',
        email: student?.email ?? '',
        registrationDate: student?.registrationDate ?? todayIso(),
        notes: student?.notes ?? '',
      });
    }
  }, [open, student, reset]);

  const onSubmit = async (values: StudentFormValues) => {
    setServerError(null);
    try {
      await onSave({
        firstName: values.firstName,
        lastName: values.lastName,
        phone: values.phone,
        email: values.email.trim() || null,
        registrationDate: values.registrationDate || null,
        notes: values.notes?.trim() || null,
      });
      onClose();
    } catch (err) {
      setServerError(getErrorMessage(err, 'No se pudo guardar el alumno'));
    }
  };

  return (
    <Modal open={open} title={student ? 'Editar alumno' : 'Nuevo alumno'} onClose={onClose}>
      {serverError && (
        <div className="mb-4">
          <FeedbackBanner tone="error" message={serverError} />
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Nombre *</label>
            <input
              {...register('firstName')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
            {errors.firstName && <p className="mt-1 text-xs text-rose-600">{errors.firstName.message}</p>}
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Apellido *</label>
            <input
              {...register('lastName')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
            {errors.lastName && <p className="mt-1 text-xs text-rose-600">{errors.lastName.message}</p>}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Teléfono *</label>
            <input
              {...register('phone')}
              placeholder="+56912345678"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
            {errors.phone && <p className="mt-1 text-xs text-rose-600">{errors.phone.message}</p>}
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Fecha de inscripción</label>
            <input
              type="date"
              {...register('registrationDate')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">Correo electrónico (opcional)</label>
          <input
            type="email"
            {...register('email')}
            placeholder="correo@ejemplo.cl"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
          />
          {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>}
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">Observaciones administrativas</label>
          <textarea
            rows={3}
            {...register('notes')}
            placeholder="Ej. Horario habitual, beca, acuerdo de pago..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Guardando...' : student ? 'Guardar cambios' : 'Crear alumno'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
