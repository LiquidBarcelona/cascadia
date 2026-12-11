import { Link, router } from '@inertiajs/react';
import { Search, X } from 'lucide-react';
import type { FormEvent } from 'react';

import type { Board, CardFilters, Label, User } from '../../types';
import Button from '../ui/Button';
import { compactInputClasses } from '../ui/form';

export function isFiltering(filters: CardFilters): boolean {
    return filterQuery(filters) !== '';
}

export function filterQuery(filters: CardFilters): string {
    const params = new URLSearchParams();
    for (const [name, value] of Object.entries(filters)) {
        if (value !== null && value !== '') {
            params.set(name, String(value));
        }
    }
    const query = params.toString();

    return query ? `?${query}` : '';
}

function field(data: FormData, name: string): string {
    const value = data.get(name);

    return typeof value === 'string' ? value : '';
}

interface Props {
    board: Board;
    filters: CardFilters;
    labels: Label[];
    assignable: User[];
}

const selectClasses = `${compactInputClasses} cursor-pointer`;

export default function BoardFilters({ board, filters, labels, assignable }: Props) {
    const apply = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const query = filterQuery({
            q: field(data, 'q').trim(),
            assignee: field(data, 'assignee') || null,
            label: Number(field(data, 'label')) || null,
            due: (field(data, 'due') as CardFilters['due']) || null,
        });
        router.get(`/boards/${board.id}${query}`, {}, { preserveState: true, preserveScroll: true, replace: true });
    };
    const submitOnChange = (event: FormEvent<HTMLSelectElement>) => event.currentTarget.form?.requestSubmit();

    return (
        <form
            key={filterQuery(filters)}
            role="search"
            aria-label="Filtrar tarjetas"
            onSubmit={apply}
            className="mt-4 flex flex-wrap items-center gap-1.5"
        >
            <div className="relative">
                <label htmlFor="filter-q" className="sr-only">
                    Buscar tarjetas
                </label>
                <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-text-subtle"
                />
                <input
                    id="filter-q"
                    type="search"
                    name="q"
                    defaultValue={filters.q}
                    maxLength={255}
                    placeholder="Buscar en el tablero…"
                    className={`${compactInputClasses} w-56 pl-7`}
                />
            </div>

            <label htmlFor="filter-assignee" className="sr-only">
                Responsable
            </label>
            <select
                id="filter-assignee"
                name="assignee"
                defaultValue={filters.assignee ?? ''}
                onChange={submitOnChange}
                className={selectClasses}
            >
                <option value="">Responsable: cualquiera</option>
                <option value="me">Responsable: yo</option>
                {assignable.map((user) => (
                    <option key={user.id} value={user.id}>
                        {user.name}
                    </option>
                ))}
            </select>

            <label htmlFor="filter-label" className="sr-only">
                Etiqueta
            </label>
            <select
                id="filter-label"
                name="label"
                defaultValue={filters.label ?? ''}
                onChange={submitOnChange}
                className={selectClasses}
            >
                <option value="">Etiqueta: cualquiera</option>
                {labels.map((label) => (
                    <option key={label.id} value={label.id}>
                        {label.name}
                    </option>
                ))}
            </select>

            <label htmlFor="filter-due" className="sr-only">
                Vencimiento
            </label>
            <select
                id="filter-due"
                name="due"
                defaultValue={filters.due ?? ''}
                onChange={submitOnChange}
                className={selectClasses}
            >
                <option value="">Vencimiento: cualquiera</option>
                <option value="overdue">Vencidas</option>
                <option value="week">Próximos 7 días</option>
                <option value="none">Sin fecha</option>
            </select>

            <Button type="submit" size="sm">
                Buscar
            </Button>

            {isFiltering(filters) && (
                <Link
                    href={`/boards/${board.id}`}
                    preserveScroll
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-sm font-medium
                        text-text-muted transition-colors hover:bg-surface-hover hover:text-text"
                >
                    <X aria-hidden="true" className="size-3.5" />
                    Quitar filtros
                </Link>
            )}
        </form>
    );
}
