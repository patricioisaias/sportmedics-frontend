import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Pencil, Plus, Search } from 'lucide-react';
import type { Student, StudentStatus } from '../../types/api';
import { studentService, type StudentPayload } from '../../services/studentService';
import { getErrorMessage } from '../../services/api';
import { STUDENT_STATUS_LABELS, formatDate } from '../../utils/format';
import { Badge, type BadgeTone } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, FeedbackBanner, LoadingState } from '../../components/ui/FeedbackBanner';
import { Pagination } from '../../components/ui/Pagination';
import { StudentFormModal } from './StudentFormModal';

const STATUS_TONE: Record<StudentStatus, BadgeTone> = {
  ACTIVE: 'emerald',
  INACTIVE: 'slate',
  SUSPENDED: 'rose',
};

export function StudentsPage() {
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StudentStatus | ''>('');
  const [page, setPage] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
      setPage(0);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const studentsQuery = useQuery({
    queryKey: ['students', debouncedQuery, statusFilter, page],
    queryFn: () =>
      studentService.findAll({
        query: debouncedQuery || undefined,
        status: statusFilter,
        page,
        size: 15,
      }),
  });

  const saveMutation = useMutation({
    mutationFn: async (payload: StudentPayload) => {
      if (editingStudent) {
        return studentService.update(editingStudent.id, payload);
      }
      return studentService.create(payload);
    },
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ['students'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setFeedback({
        tone: 'success',
        message: editingStudent
          ? `Ficha de ${saved.firstName} ${saved.lastName} actualizada.`
          : `Alumno ${saved.firstName} ${saved.lastName} registrado correctamente.`,
      });
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: StudentStatus }) =>
      studentService.changeStatus(id, status),
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ['students'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setFeedback({
        tone: 'success',
        message: `Estado de ${saved.firstName} ${saved.lastName} cambiado a ${STUDENT_STATUS_LABELS[saved.status]}.`,
      });
    },
    onError: (err) => {
      setFeedback({ tone: 'error', message: getErrorMessage(err) });
    },
  });

  const openCreate = () => {
    setEditingStudent(null);
    setModalOpen(true);
  };

  const openEdit = (student: Student) => {
    setEditingStudent(student);
    setModalOpen(true);
  };

  const data = studentsQuery.data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Alumnos</h1>
          <p className="text-sm text-slate-500">
            Registro, búsqueda rápida y estado administrativo (sin borrado físico)
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Nuevo alumno
        </Button>
      </div>

      {feedback && <FeedbackBanner tone={feedback.tone} message={feedback.message} />}

      {/* Filtros */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Buscar por nombre, apellido o teléfono..."
              className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as StudentStatus | '');
              setPage(0);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-emerald-600 focus:outline-none"
          >
            <option value="">Todos los estados</option>
            <option value="ACTIVE">Activos</option>
            <option value="INACTIVE">Inactivos</option>
            <option value="SUSPENDED">Suspendidos</option>
          </select>
        </div>
      </Card>

      {/* Tabla */}
      <Card className="overflow-hidden">
        {studentsQuery.isLoading ? (
          <LoadingState label="Cargando alumnos..." />
        ) : studentsQuery.error ? (
          <div className="p-4">
            <FeedbackBanner tone="error" message={getErrorMessage(studentsQuery.error)} />
          </div>
        ) : !data || data.content.length === 0 ? (
          <EmptyState
            title="No se encontraron alumnos"
            description="Prueba con otro término de búsqueda o registra un nuevo alumno."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Alumno</th>
                    <th className="px-4 py-3">Teléfono</th>
                    <th className="hidden px-4 py-3 md:table-cell">Inscripción</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="px-4 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {data.content.map((student) => (
                    <tr key={student.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <Link
                          to={`/students/${student.id}`}
                          className="font-medium text-slate-900 hover:text-emerald-700"
                        >
                          {student.firstName} {student.lastName}
                        </Link>
                        {student.email && (
                          <p className="text-xs text-slate-500">{student.email}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{student.phone}</td>
                      <td className="hidden px-4 py-3 text-slate-600 md:table-cell">
                        {formatDate(student.registrationDate)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Badge tone={STATUS_TONE[student.status]}>
                            {STUDENT_STATUS_LABELS[student.status]}
                          </Badge>
                          <select
                            aria-label={`Cambiar estado de ${student.firstName}`}
                            value={student.status}
                            disabled={statusMutation.isPending}
                            onChange={(e) =>
                              statusMutation.mutate({
                                id: student.id,
                                status: e.target.value as StudentStatus,
                              })
                            }
                            className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-xs text-slate-600 hover:border-slate-300"
                          >
                            <option value="ACTIVE">Activo</option>
                            <option value="INACTIVE">Inactivo</option>
                            <option value="SUSPENDED">Suspendido</option>
                          </select>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1.5">
                          <Link to={`/students/${student.id}`}>
                            <Button variant="ghost" size="sm" title="Ver ficha e historial">
                              <Eye className="h-4 w-4" />
                              <span className="hidden sm:inline">Ficha</span>
                            </Button>
                          </Link>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEdit(student)}
                            title="Editar"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                        </div>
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

      <StudentFormModal
        open={modalOpen}
        student={editingStudent}
        onClose={() => setModalOpen(false)}
        onSave={async (payload) => {
          await saveMutation.mutateAsync(payload);
        }}
      />
    </div>
  );
}
