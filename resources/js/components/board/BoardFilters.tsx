import { router, usePage } from '@inertiajs/react';
import { Check, ListFilter, Search, X } from 'lucide-react';
import { type FormEvent, type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from 'react';

import type { Board, CardFilters, DueFilter, Label, SharedProps, User } from '../../types';
import { barClass } from '../LabelBadge';
import Avatar from '../ui/Avatar';
import Button, { buttonClasses } from '../ui/Button';
import Kbd from '../ui/Kbd';
import Popover from '../ui/Popover';
import { compactInputClasses } from '../ui/form';

type ListFilter = 'assignee' | 'label' | 'due';

const SEARCH_DELAY = 200;

const dueOptions: { value: DueFilter; name: string }[] = [
    { value: 'overdue', name: 'Vencidas' },
    { value: 'today', name: 'Hoy' },
    { value: 'week', name: 'Esta semana' },
    { value: 'none', name: 'Sin fecha' },
];

export function isFiltering(filters: CardFilters): boolean {
    return filterQuery(filters) !== '';
}

/** The query string of a filtered view. Lists keep their commas readable, so a shared link stays legible. */
export function filterQuery(filters: CardFilters): string {
    const parts: string[] = [];
    const q = filters.q.trim();
    if (q !== '') {
        parts.push(`q=${encodeURIComponent(q)}`);
    }
    for (const name of ['assignee', 'label', 'due'] as const) {
        const values = listOf(filters, name);
        if (values.length > 0) {
            parts.push(`${name}=${values.map(encodeURIComponent).join(',')}`);
        }
    }

    return parts.length > 0 ? `?${parts.join('&')}` : '';
}

function valuesOf(list: string | null): string[] {
    return (list ?? '')
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean);
}

/** The values of one list; due values the server does not know are dropped, as the server drops them. */
function listOf(filters: CardFilters, name: ListFilter): string[] {
    const values = valuesOf(filters[name]);

    return name === 'due' ? values.filter((value) => dueOptions.some((option) => option.value === value)) : values;
}

/** How many filters narrow the board, not counting the search text. */
function activeFilterCount(filters: CardFilters): number {
    return listOf(filters, 'assignee').length + listOf(filters, 'label').length + listOf(filters, 'due').length;
}

function apply(board: Board, filters: CardFilters) {
    router.get(
        `/boards/${board.id}${filterQuery(filters)}`,
        {},
        { preserveState: true, preserveScroll: true, replace: true, only: ['cards', 'filters'] },
    );
}

function toggled(filters: CardFilters, name: ListFilter, value: string): CardFilters {
    const values = listOf(filters, name);
    const next = values.includes(value) ? values.filter((current) => current !== value) : [...values, value];

    return { ...filters, [name]: next.length > 0 ? next.join(',') : null };
}

const cleared: CardFilters = { q: '', assignee: null, label: null, due: null };

function isTyping(target: EventTarget | null): boolean {
    return (
        target instanceof HTMLElement &&
        (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
    );
}

/** Filters as you type: the board reloads its cards a moment after the last key. */
export function BoardSearch({ board, filters }: { board: Board; filters: CardFilters }) {
    const input = useRef<HTMLInputElement>(null);
    const [value, setValue] = useState(filters.q);
    const [focused, setFocused] = useState(false);
    const pending = useRef<number | undefined>(undefined);
    const latest = useRef(filters);
    latest.current = filters;
    // The last text asked of the server: a reply may still be on its way, so the props can lag behind it.
    const sent = useRef(filters.q.trim());

    // The text can change elsewhere ('Limpiar filtros', a chip); while typing, the field leads.
    useEffect(() => {
        sent.current = filters.q.trim();
        if (document.activeElement !== input.current) {
            setValue(filters.q);
        }
    }, [filters.q]);

    useEffect(() => () => window.clearTimeout(pending.current), []);

    useEffect(() => {
        const focusOnSlash = (event: globalThis.KeyboardEvent) => {
            if (
                event.key !== '/' ||
                event.defaultPrevented ||
                event.metaKey ||
                event.ctrlKey ||
                event.altKey ||
                isTyping(event.target) ||
                document.querySelector('dialog[open]')
            ) {
                return;
            }
            event.preventDefault();
            input.current?.focus();
            input.current?.select();
        };
        window.addEventListener('keydown', focusOnSlash);

        return () => window.removeEventListener('keydown', focusOnSlash);
    }, []);

    const search = (q: string, delay: number) => {
        window.clearTimeout(pending.current);
        const run = () => {
            if (q.trim() !== sent.current) {
                sent.current = q.trim();
                apply(board, { ...latest.current, q: q.trim() });
            }
        };
        if (delay === 0) {
            run();
        } else {
            pending.current = window.setTimeout(run, delay);
        }
    };

    const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key !== 'Escape') {
            return;
        }
        event.preventDefault();
        if (value === '') {
            input.current?.blur();
            return;
        }
        setValue('');
        search('', 0);
    };

    return (
        <form
            role="search"
            aria-label="Buscar tarjetas"
            onSubmit={(event: FormEvent) => {
                event.preventDefault();
                search(value, 0);
            }}
            className="relative"
        >
            <label htmlFor="filter-q" className="sr-only">
                Buscar tarjetas
            </label>
            <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-text-subtle"
            />
            <input
                ref={input}
                id="filter-q"
                type="text"
                name="q"
                value={value}
                onChange={(event) => {
                    setValue(event.target.value);
                    search(event.target.value, SEARCH_DELAY);
                }}
                onKeyDown={onKeyDown}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                maxLength={255}
                autoComplete="off"
                placeholder="Buscar…"
                aria-keyshortcuts="/"
                className={`${compactInputClasses} h-7 w-36 pr-7 pl-7 sm:w-48`}
            />
            {value === '' && !focused && (
                <span aria-hidden="true" className="pointer-events-none absolute top-1/2 right-1.5 -translate-y-1/2">
                    <Kbd>/</Kbd>
                </span>
            )}
        </form>
    );
}

interface FilterProps {
    board: Board;
    filters: CardFilters;
    labels: Label[];
    assignable: User[];
}

/** The 'Filtrar' button and its popover of toggle chips; each toggle reloads the board at once. */
export function FilterMenu({ board, filters, labels, assignable }: FilterProps) {
    const me = usePage<SharedProps>().props.auth.user;
    const count = activeFilterCount(filters);
    const others = assignable.filter((user) => user.id !== me?.id);
    const isOn = (name: ListFilter, value: string) => listOf(filters, name).includes(value);
    const toggle = (name: ListFilter, value: string) => apply(board, toggled(filters, name, value));

    return (
        <Popover
            label="Filtrar tarjetas"
            align="end"
            width="w-72"
            trigger={({ ref, open, toggle: toggleOpen }) => (
                <button
                    ref={ref}
                    type="button"
                    onClick={toggleOpen}
                    aria-expanded={open}
                    aria-label={count > 0 ? `Filtrar (${count} activos)` : 'Filtrar'}
                    className={buttonClasses({ variant: count > 0 ? 'accent' : 'secondary', size: 'sm' })}
                >
                    <ListFilter aria-hidden="true" className="size-3.5" />
                    Filtrar
                    {count > 0 && (
                        <span
                            aria-hidden="true"
                            className="rounded-full bg-accent px-1.5 text-xs leading-4 text-text-on-accent"
                        >
                            {count}
                        </span>
                    )}
                </button>
            )}
        >
            {() => (
                <div className="space-y-3 p-3">
                    <ChipGroup title="Miembros">
                        <Chip pressed={isOn('assignee', 'me')} onClick={() => toggle('assignee', 'me')}>
                            {me && <Avatar user={me} size="xs" description="" />}
                            Yo
                        </Chip>
                        {others.map((user) => (
                            <Chip
                                key={user.id}
                                pressed={isOn('assignee', String(user.id))}
                                onClick={() => toggle('assignee', String(user.id))}
                            >
                                <Avatar user={user} size="xs" description="" />
                                {user.name}
                            </Chip>
                        ))}
                    </ChipGroup>

                    {labels.length > 0 && (
                        <ChipGroup title="Etiquetas">
                            {labels.map((label) => (
                                <Chip
                                    key={label.id}
                                    pressed={isOn('label', String(label.id))}
                                    onClick={() => toggle('label', String(label.id))}
                                >
                                    <span
                                        aria-hidden="true"
                                        className={`size-2.5 shrink-0 rounded-full ${barClass(label.colour)}`}
                                    />
                                    {label.name}
                                </Chip>
                            ))}
                        </ChipGroup>
                    )}

                    <ChipGroup title="Vencimiento">
                        {dueOptions.map((option) => (
                            <Chip
                                key={option.value}
                                pressed={isOn('due', option.value)}
                                onClick={() => toggle('due', option.value)}
                            >
                                {option.name}
                            </Chip>
                        ))}
                    </ChipGroup>
                </div>
            )}
        </Popover>
    );
}

function ChipGroup({ title, children }: { title: string; children: ReactNode }) {
    return (
        <fieldset>
            <legend className="mb-1.5 text-xs font-medium text-text-muted">{title}</legend>
            <div className="flex flex-wrap gap-1.5">{children}</div>
        </fieldset>
    );
}

function Chip({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: ReactNode }) {
    return (
        <button
            type="button"
            aria-pressed={pressed}
            onClick={onClick}
            className={`inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-full border px-2 py-0.5
                text-sm transition-colors ${
                    pressed
                        ? 'border-accent-border bg-accent-soft text-accent-text'
                        : 'border-border bg-surface-raised text-text hover:border-border-strong hover:bg-surface-hover'
                }`}
        >
            {pressed && <Check aria-hidden="true" className="size-3.5 shrink-0" />}
            <span className="flex min-w-0 items-center gap-1.5 truncate">{children}</span>
        </button>
    );
}

/** The filters in force, each one removable, under the board header. */
export function ActiveFilters({ board, filters, labels, assignable }: FilterProps) {
    const me = usePage<SharedProps>().props.auth.user;
    if (!isFiltering(filters)) {
        return null;
    }

    const chips: { key: string; name: string; swatch?: string; without: CardFilters }[] = [];
    if (filters.q.trim() !== '') {
        chips.push({ key: 'q', name: `«${filters.q.trim()}»`, without: { ...filters, q: '' } });
    }
    for (const value of listOf(filters, 'assignee')) {
        const user = value === 'me' ? me : assignable.find((member) => String(member.id) === value);
        chips.push({
            key: `assignee-${value}`,
            name: value === 'me' ? 'Asignadas a mí' : `Asignadas a ${user?.name ?? 'otra persona'}`,
            without: toggled(filters, 'assignee', value),
        });
    }
    for (const value of listOf(filters, 'label')) {
        const label = labels.find((current) => String(current.id) === value);
        chips.push({
            key: `label-${value}`,
            name: label?.name ?? 'Etiqueta borrada',
            swatch: label && barClass(label.colour),
            without: toggled(filters, 'label', value),
        });
    }
    for (const option of dueOptions.filter((current) => listOf(filters, 'due').includes(current.value))) {
        chips.push({
            key: `due-${option.value}`,
            name: option.name,
            without: toggled(filters, 'due', option.value),
        });
    }

    return (
        <ul aria-label="Filtros activos" className="mt-2 flex shrink-0 flex-wrap items-center gap-1.5">
            {chips.map((chip) => (
                <li
                    key={chip.key}
                    className="inline-flex items-center gap-1 rounded-full border border-accent-border bg-accent-soft
                        py-0.5 pr-0.5 pl-2 text-xs font-medium text-accent-text"
                >
                    {chip.swatch && (
                        <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${chip.swatch}`} />
                    )}
                    <span className="max-w-48 truncate">{chip.name}</span>
                    <button
                        type="button"
                        onClick={() => apply(board, chip.without)}
                        aria-label={`Quitar filtro: ${chip.name}`}
                        className="cursor-pointer rounded-full p-0.5 transition-colors hover:bg-accent-border/40"
                    >
                        <X aria-hidden="true" className="size-3" />
                    </button>
                </li>
            ))}
            <li>
                <Button variant="ghost" size="sm" onClick={() => apply(board, cleared)}>
                    Limpiar filtros
                </Button>
            </li>
        </ul>
    );
}
