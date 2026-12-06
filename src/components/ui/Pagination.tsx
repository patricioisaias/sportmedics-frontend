import type { PageMetadata } from '../../types/api';
import { Button } from './Button';

interface PaginationProps {
  page: PageMetadata;
  onPageChange: (nextPage: number) => void;
}

export function Pagination({ page, onPageChange }: PaginationProps) {
  if (page.totalPages <= 1) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
      <span>
        Página <strong>{page.number + 1}</strong> de <strong>{page.totalPages}</strong> ({page.totalElements}{' '}
        registros)
      </span>
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={page.number <= 0}
          onClick={() => onPageChange(page.number - 1)}
        >
          Anterior
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={page.number + 1 >= page.totalPages}
          onClick={() => onPageChange(page.number + 1)}
        >
          Siguiente
        </Button>
      </div>
    </div>
  );
}
