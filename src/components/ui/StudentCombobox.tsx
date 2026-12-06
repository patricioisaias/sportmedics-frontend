import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';

export interface StudentOption {
  id: number;
  firstName: string;
  lastName: string;
  phone: string;
}

interface StudentComboboxProps {
  students: StudentOption[];
  value: string;
  onChange: (studentId: string) => void;
  allowEmpty?: boolean;
  emptyLabel?: string;
  placeholder?: string;
}

export function StudentCombobox({
  students,
  value,
  onChange,
  allowEmpty = false,
  emptyLabel = 'Sin ficha de alumno (venta anónima)',
  placeholder = 'Buscar alumno por nombre o teléfono...',
}: StudentComboboxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = useMemo(
    () => students.find((s) => String(s.id) === value) ?? null,
    [students, value],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return students.slice(0, 50);
    return students
      .filter((s) => {
        const full = `${s.firstName} ${s.lastName}`.toLowerCase();
        return full.includes(q) || s.phone.toLowerCase().includes(q);
      })
      .slice(0, 50);
  }, [students, query]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-sm text-slate-900 hover:border-slate-400 focus:border-emerald-600 focus:outline-none"
      >
        <span className={`truncate ${selected ? 'text-slate-900' : 'text-slate-500'}`}>
          {selected
            ? `${selected.firstName} ${selected.lastName} (${selected.phone})`
            : allowEmpty
              ? emptyLabel
              : 'Seleccionar alumno...'}
        </span>
        <div className="flex shrink-0 items-center gap-1">
          {allowEmpty && selected && (
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.stopPropagation();
                  onChange('');
                }
              }}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Quitar alumno"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          )}
          <ChevronDown className="h-4 w-4 text-slate-400" />
        </div>
      </button>

      {open && (
        <div className="absolute z-30 mt-1 w-full overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg">
          <div className="flex items-center gap-2 border-b border-slate-100 px-2.5 py-2">
            <Search className="h-4 w-4 text-slate-400" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={placeholder}
              className="w-full text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
          </div>

          <div className="max-h-56 overflow-y-auto py-1">
            {allowEmpty && (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setQuery('');
                  setOpen(false);
                }}
                className={`block w-full px-3 py-2 text-left text-xs hover:bg-slate-50 ${
                  value === '' ? 'bg-emerald-50 font-medium text-emerald-800' : 'text-slate-600'
                }`}
              >
                {emptyLabel}
              </button>
            )}

            {filtered.length === 0 ? (
              <p className="px-3 py-3 text-center text-xs text-slate-400">
                Sin coincidencias para "{query}"
              </p>
            ) : (
              filtered.map((s) => {
                const isSelected = String(s.id) === value;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      onChange(String(s.id));
                      setQuery('');
                      setOpen(false);
                    }}
                    className={`flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-slate-50 ${
                      isSelected ? 'bg-emerald-50 font-medium text-emerald-800' : 'text-slate-800'
                    }`}
                  >
                    <span className="truncate">
                      {s.firstName} {s.lastName}
                    </span>
                    <span className="ml-2 shrink-0 text-xs text-slate-400">{s.phone}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
