import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CreditCard,
  Download,
  MessageCircle,
  Pencil,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import type { Student, StudentOperationalFilter, StudentStatus } from '../../types/api';
import { studentService, type StudentPayload } from '../../services/studentService';
import { planService } from '../../services/planService';
import { getErrorMessage } from '../../services/api';
import {
  MEMBERSHIP_STATUS_LABELS,
  STUDENT_STATUS_LABELS,
  buildStudentWhatsAppUrl,
  formatCLP,
  formatDate,
} from '../../utils/format';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, FeedbackBanner, LoadingState } from '../../components/ui/FeedbackBanner';
import { Pagination } from '../../components/ui/Pagination';
import { StudentFormModal } from './StudentFormModal';
import { StudentMembershipModal, StudentQuickPayModal } from './StudentActionModals';

const STATUS_PILL_CLASSES: Record<StudentStatus, string> = {
  ACTIVE: 'bg-emerald-50 text-emerald-800 ring-emerald-600/20',
  INACTIVE: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  SUSPENDED: 'bg-rose-50 text-rose-800 ring-rose-600/20',
};

const OPERATIONAL_CHIPS: Array<{ value: StudentOperationalFilter | ''; label: string }> = [
  { value: '', label: 'Todos' },
  { value: 'EXPIRING', label: 'Por vencer (7d)' },
  { value: 'PENDING_BALANCE', label: 'Con saldo pendiente' },
  { value: 'EXPIRED', label: 'Vencidos' },
  { value: 'NO_MEMBERSHIP', label: 'Sin membresía' },
];

const SORT_OPTIONS = [
  { value: 'lastName,asc', label: 'Apellido (A → Z)' },
  { value: 'lastName,desc', label: 'Apellido (Z → A)' },
  { value: 'firstName,asc', label: 'Nombre (A → Z)' },
  { value: 'firstName,desc', label: 'Nombre (Z → A)' },
  { value: 'registrationDate,desc', label: 'Inscripción (más reciente)' },
  { value: 'registrationDate,asc', label: 'Inscripción (más antiguo)' },
];

export function StudentsPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialFilter = (searchParams.get('filter') ?? '') as StudentOperationalFilter | '';
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StudentStatus | ''>('');
  const [membershipFilter, setMembershipFilter] = useState<StudentOperationalFilter | ''>(initialFilter);
  const [sort, setSort] = useState('lastName,asc');
  const [page, setPage] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [membershipTarget, setMembershipTarget] = useState<{
    student: Student;
    mode: 'contract' | 'renew';
  } | null>(null);
  const [payTarget, setPayTarget] = useState<Student | null>(null);
  const [exporting, setExporting] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    const paramFilter = (searchParams.get('filter') ?? '') as StudentOperationalFilter | '';
    setMembershipFilter(paramFilter);
    setPage(0);
  }, [searchParams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
      setPage(0);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const studentsQuery = useQuery({
    queryKey: ['students', debouncedQuery, statusFilter, membershipFilter, sort, page],
    queryFn: () =>
      studentService.findAll({
        query: debouncedQuery || undefined,
        status: statusFilter,
        membershipFilter,
        sort,
        page,
        size: 15,
      }),
  });

  const activePlansQuery = useQuery({
    queryKey: ['membership-plans', true],
    queryFn: () => planService.findMembershipPlans(true),
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['students'] });
    void queryClient.invalidateQueries({ queryKey: ['memberships'] });
    void queryClient.invalidateQueries({ queryKey: ['payments'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const saveMutation = useMutation({
    mutationFn: async (payload: StudentPayload) => {
      if (editingStudent) {
        return studentService.update(editingStudent.id, payload);
      }
      return studentService.create(payload);
    },
    onSuccess: (saved) => {
      invalidateAll();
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
      invalidateAll();
      setFeedback({
        tone: 'success',
        message: `Estado de ${saved.firstName} ${saved.lastName} cambiado a ${STUDENT_STATUS_LABELS[saved.status]}.`,
      });
    },
    onError: (err) => setFeedback({ tone: 'error', message: getErrorMessage(err) }),
  });

  const handleFilterChip = (next: StudentOperationalFilter | '') => {
    setMembershipFilter(next);
    setPage(0);
    if (next) {
      setSearchParams({ filter: next });
    } else {
      setSearchParams({});
    }
  };

  const toggleColumnSort = (field: 'lastName' | 'registrationDate') => {
    const [currentField, currentDir] = sort.split(',');
    if (currentField === field) {
      setSort(`${field},${currentDir === 'asc' ? 'desc' : 'asc'}`);
    } else {
      setSort(`${field},${field === 'registrationDate' ? 'desc' : 'asc'}`);
    }
    setPage(0);
  };

  const renderSortIcon = (field: 'lastName' | 'registrationDate') => {
    const [currentField, currentDir] = sort.split(',');
    if (currentField !== field) return <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />;
    return currentDir === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 text-emerald-700" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-emerald-700" />
    );
  };

  const handleExportExcel = async () => {
    setExporting(true);
    setFeedback(null);
    try {
      await studentService.exportExcel({
        query: debouncedQuery || undefined,
        status: statusFilter,
        membershipFilter,
        sort,
      });
    } catch (err) {
      setFeedback({ tone: 'error', message: getErrorMessage(err, 'Error al exportar Excel') });
    } finally {
      setExporting(false);
    }
  };

  const data = studentsQuery.data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Alumnos y membresías</h1>
          <p className="text-sm text-slate-500">
            Haz clic en el nombre de un alumno para ver su historial completo, o usa las acciones rápidas
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => void handleExportExcel()} disabled={exporting}>
            <Download className="h-4 w-4" />
            {exporting ? 'Generando...' : 'Exportar Excel (.xlsx)'}
          </Button>
          <Button
            onClick={() => {
              setEditingStudent(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Nuevo alumno
          </Button>
        </div>
      </div>

      {feedback && (
        <FeedbackBanner
          tone={feedback.tone}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* Chips operativos */}
      <div className="flex flex-wrap gap-2">
        {OPERATIONAL_CHIPS.map((chip) => {
          const active = membershipFilter === chip.value;
          return (
            <button
              key={chip.label}
              type="button"
              onClick={() => handleFilterChip(chip.value)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                active
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-100'
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {/* Buscador, estado y ordenamiento */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Buscar por nombre, apellido o teléfono..."
              className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as StudentStatus | '');
                setPage(0);
              }}
              aria-label="Filtrar por estado administrativo"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
            >
              <option value="">Estado: Todos</option>
              <option value="ACTIVE">Activos</option>
              <option value="INACTIVE">Inactivos</option>
              <option value="SUSPENDED">Suspendidos</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(0);
              }}
              aria-label="Ordenar alumnos"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  Orden: {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Card>

      {/* Contenido: tabla en desktop + tarjetas apiladas en móvil */}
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
            description="Prueba cambiando el filtro operativo o el término de búsqueda."
          />
        ) : (
          <>
            {/* Tarjetas responsive para móvil */}
            <div className="divide-y divide-slate-200 md:hidden">
              {data.content.map((student) => {
                const m = student.latestMembership;
                const whatsappUrl = buildStudentWhatsAppUrl(student);
                return (
                  <div key={student.id} className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          to={`/students/${student.id}`}
                          className="font-semibold text-slate-900 hover:text-emerald-700 hover:underline"
                        >
                          {student.firstName} {student.lastName}
                        </Link>
                        <p className="text-xs text-slate-500">
                          {student.phone} · Inscrito {formatDate(student.registrationDate)}
                        </p>
                      </div>
                      <select
                        aria-label={`Estado de ${student.firstName}`}
                        value={student.status}
                        disabled={statusMutation.isPending}
                        onChange={(e) =>
                          statusMutation.mutate({
                            id: student.id,
                            status: e.target.value as StudentStatus,
                          })
                        }
                        className={`cursor-pointer rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${STATUS_PILL_CLASSES[student.status]}`}
                      >
                        <option value="ACTIVE">Activo</option>
                        <option value="INACTIVE">Inactivo</option>
                        <option value="SUSPENDED">Suspendido</option>
                      </select>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs">
                      <div>
                        {m ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-medium text-slate-800">{m.planNameSnapshot}</span>
                            {m.price === 0 && <Badge tone="sky">Becado</Badge>}
                            <Badge tone={m.expiringSoon ? 'amber' : m.status === 'ACTIVE' ? 'emerald' : 'rose'}>
                              {m.expiringSoon ? 'Por vencer' : MEMBERSHIP_STATUS_LABELS[m.status]}
                            </Badge>
                            <span className="text-slate-500">hasta {formatDate(m.endDate)}</span>
                          </div>
                        ) : (
                          <span className="italic text-slate-400">Sin membresía</span>
                        )}
                      </div>
                      <span
                        className={`font-semibold ${
                          student.totalPendingBalance > 0 ? 'text-amber-700' : 'text-emerald-700'
                        }`}
                      >
                        {student.totalPendingBalance > 0
                          ? `Debe ${formatCLP(student.totalPendingBalance)}`
                          : 'Al día'}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {m && m.balance > 0 && (
                        <Button variant="secondary" size="sm" onClick={() => setPayTarget(student)}>
                          <CreditCard className="h-3.5 w-3.5 text-emerald-700" />
                          Pagar
                        </Button>
                      )}
                      {student.status === 'ACTIVE' && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            setMembershipTarget({ student, mode: m ? 'renew' : 'contract' })
                          }
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          {m ? 'Renovar' : 'Contratar'}
                        </Button>
                      )}
                      {whatsappUrl && (
                        <a href={whatsappUrl} target="_blank" rel="noreferrer">
                          <Button variant="secondary" size="sm">
                            <MessageCircle className="h-3.5 w-3.5 text-emerald-700" />
                            WhatsApp
                          </Button>
                        </a>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditingStudent(student);
                          setModalOpen(true);
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Editar
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Tabla limpia para tablet y escritorio */}
            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleColumnSort('lastName')}
                        className="inline-flex items-center gap-1 hover:text-slate-800"
                      >
                        Alumno {renderSortIcon('lastName')}
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleColumnSort('registrationDate')}
                        className="inline-flex items-center gap-1 hover:text-slate-800"
                      >
                        Inscripción {renderSortIcon('registrationDate')}
                      </button>
                    </th>
                    <th className="px-4 py-3">Membresía actual</th>
                    <th className="px-4 py-3">Saldo</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="px-4 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {data.content.map((student) => {
                    const m = student.latestMembership;
                    const whatsappUrl = buildStudentWhatsAppUrl(student);

                    return (
                      <tr key={student.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <Link
                            to={`/students/${student.id}`}
                            className="font-semibold text-slate-900 hover:text-emerald-700 hover:underline"
                          >
                            {student.firstName} {student.lastName}
                          </Link>
                          <p className="text-xs text-slate-500">{student.phone}</p>
                        </td>

                        <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                          {formatDate(student.registrationDate)}
                        </td>

                        <td className="px-4 py-3">
                          {m ? (
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-medium text-slate-800">{m.planNameSnapshot}</span>
                                {m.price === 0 && <Badge tone="sky">Becado</Badge>}
                                {m.expiringSoon ? (
                                  <Badge tone="amber">Por vencer</Badge>
                                ) : (
                                  <Badge tone={m.status === 'ACTIVE' ? 'emerald' : 'rose'}>
                                    {MEMBERSHIP_STATUS_LABELS[m.status]}
                                  </Badge>
                                )}
                              </div>
                              <p className="mt-0.5 text-xs text-slate-500">
                                Hasta {formatDate(m.endDate)}
                              </p>
                            </div>
                          ) : (
                            <span className="text-xs italic text-slate-400">Sin membresía</span>
                          )}
                        </td>

                        <td className="whitespace-nowrap px-4 py-3">
                          {student.totalPendingBalance > 0 ? (
                            <span className="font-semibold text-amber-700">
                              {formatCLP(student.totalPendingBalance)}
                            </span>
                          ) : (
                            <span className="text-xs font-medium text-emerald-700">Al día</span>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          <select
                            aria-label={`Estado de ${student.firstName}`}
                            value={student.status}
                            disabled={statusMutation.isPending}
                            onChange={(e) =>
                              statusMutation.mutate({
                                id: student.id,
                                status: e.target.value as StudentStatus,
                              })
                            }
                            className={`cursor-pointer rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset transition hover:opacity-90 focus:outline-none ${STATUS_PILL_CLASSES[student.status]}`}
                          >
                            <option value="ACTIVE">Activo</option>
                            <option value="INACTIVE">Inactivo</option>
                            <option value="SUSPENDED">Suspendido</option>
                          </select>
                        </td>

                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-1">
                            {m && m.balance > 0 && (
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => setPayTarget(student)}
                                title="Registrar pago de saldo"
                              >
                                <CreditCard className="h-3.5 w-3.5 text-emerald-700" />
                                Pagar
                              </Button>
                            )}

                            {student.status === 'ACTIVE' && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  setMembershipTarget({
                                    student,
                                    mode: m ? 'renew' : 'contract',
                                  })
                                }
                                title={m ? 'Renovar membresía' : 'Contratar membresía'}
                              >
                                <RefreshCw className="h-3.5 w-3.5" />
                                <span className="hidden lg:inline">{m ? 'Renovar' : 'Contratar'}</span>
                              </Button>
                            )}

                            {whatsappUrl && (
                              <a
                                href={whatsappUrl}
                                target="_blank"
                                rel="noreferrer"
                                title="Enviar recordatorio por WhatsApp"
                                className="inline-flex items-center justify-center rounded-lg p-1.5 text-emerald-700 hover:bg-emerald-50"
                              >
                                <MessageCircle className="h-4 w-4" />
                              </a>
                            )}

                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditingStudent(student);
                                setModalOpen(true);
                              }}
                              title="Editar datos"
                            >
                              <Pencil className="h-4 w-4" />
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

      <StudentFormModal
        open={modalOpen}
        student={editingStudent}
        plans={activePlansQuery.data ?? []}
        onClose={() => setModalOpen(false)}
        onSave={async (payload) => saveMutation.mutateAsync(payload)}
        onQuickOnboardingComplete={(msg) => {
          invalidateAll();
          setFeedback({ tone: 'success', message: msg });
        }}
      />

      <StudentMembershipModal
        student={membershipTarget?.student ?? null}
        mode={membershipTarget?.mode ?? 'contract'}
        plans={activePlansQuery.data ?? []}
        onClose={() => setMembershipTarget(null)}
        onSuccess={(msg) => {
          invalidateAll();
          setFeedback({ tone: 'success', message: msg });
        }}
      />

      <StudentQuickPayModal
        student={payTarget}
        onClose={() => setPayTarget(null)}
        onSuccess={(msg) => {
          invalidateAll();
          setFeedback({ tone: 'success', message: msg });
        }}
      />
    </div>
  );
}
