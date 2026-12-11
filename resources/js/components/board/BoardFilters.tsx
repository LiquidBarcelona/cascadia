import { Link, router } from '@inertiajs/react';
import type { FormEvent } from 'react';

import type { Board, CardFilters, Label, User } from '../../types';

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
            className="mt-4 flex flex-wrap items-end gap-3"
        >
            <div className="flex flex-col gap-1">
                <label htmlFor="filter-q" className="text-sm font-medium text-zinc-700">
                    Buscar
                </label>
                <input
                    id="filter-q"
                    type="search"
                    name="q"
                    defaultValue={filters.q}
                    maxLength={255}
                    placeholder="Título o descripción"
                    className="w-56 rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm"
                />
            </div>
            <div className="flex flex-col gap-1">
                <label htmlFor="filter-assignee" className="text-sm font-medium text-zinc-700">
                    Responsable
                </label>
                <select
                    id="filter-assignee"
                    name="assignee"
                    defaultValue={filters.assignee ?? ''}
                    onChange={submitOnChange}
                    className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm"
                >
                    <option value="">Cualquiera</option>
                    <option value="me">Yo</option>
                    {assignable.map((user) => (
                        <option key={user.id} value={user.id}>
                            {user.name}
                        </option>
                    ))}
                </select>
            </div>
            <div className="flex flex-col gap-1">
                <label htmlFor="filter-label" className="text-sm font-medium text-zinc-700">
                    Etiqueta
                </label>
                <select
                    id="filter-label"
                    name="label"
                    defaultValue={filters.label ?? ''}
                    onChange={submitOnChange}
                    className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm"
                >
                    <option value="">Cualquiera</option>
                    {labels.map((label) => (
                        <option key={label.id} value={label.id}>
                            {label.name}
                        </option>
                    ))}
                </select>
            </div>
            <div className="flex flex-col gap-1">
                <label htmlFor="filter-due" className="text-sm font-medium text-zinc-700">
                    Vencimiento
                </label>
                <select
                    id="filter-due"
                    name="due"
                    defaultValue={filters.due ?? ''}
                    onChange={submitOnChange}
                    className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm"
                >
                    <option value="">Cualquiera</option>
                    <option value="overdue">Vencidas</option>
                    <option value="week">Próximos 7 días</option>
                    <option value="none">Sin fecha</option>
                </select>
            </div>
            <button
                type="submit"
                className="rounded-md border border-zinc-300 bg-white px-3 py-1 text-sm font-medium hover:bg-zinc-100"
            >
                Buscar
            </button>
            {isFiltering(filters) && (
                <Link
                    href={`/boards/${board.id}`}
                    preserveScroll
                    className="py-1 text-sm font-medium text-zinc-600 underline hover:text-zinc-900"
                >
                    Quitar filtros
                </Link>
            )}
        </form>
    );
}
