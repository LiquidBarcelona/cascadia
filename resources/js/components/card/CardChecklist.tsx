import { Form, Link, router } from '@inertiajs/react';
import { useState } from 'react';

import type { Card, ChecklistItem } from '../../types';

export default function CardChecklist({ card, canEdit }: { card: Card; canEdit: boolean }) {
    const items = card.checklist_items ?? [];
    const done = items.filter((item) => item.done).length;

    if (!canEdit && items.length === 0) {
        return null;
    }

    return (
        <section aria-labelledby="card-checklist-title" className="mt-4">
            <div className="flex items-center justify-between gap-2">
                <h3 id="card-checklist-title" className="text-sm font-medium">
                    Checklist
                </h3>
                {items.length > 0 && (
                    <span className="text-sm text-zinc-600">
                        {done}/{items.length}
                    </span>
                )}
            </div>
            {items.length > 0 && (
                <progress
                    value={done}
                    max={items.length}
                    aria-label="Progreso de la checklist"
                    className="mt-1 h-1.5 w-full overflow-hidden rounded-full accent-green-600"
                />
            )}
            {items.length === 0 ? (
                <p className="mt-1 text-sm text-zinc-600">Esta tarjeta todavía no tiene checklist.</p>
            ) : (
                <ul className="mt-2 flex flex-col gap-1">
                    {items.map((item, index) => (
                        <ChecklistRow
                            key={item.id}
                            item={item}
                            index={index}
                            isLast={index === items.length - 1}
                            canEdit={canEdit}
                        />
                    ))}
                </ul>
            )}
            {canEdit && <NewChecklistItemForm card={card} />}
        </section>
    );
}

interface ChecklistRowProps {
    item: ChecklistItem;
    index: number;
    isLast: boolean;
    canEdit: boolean;
}

function ChecklistRow({ item, index, isLast, canEdit }: ChecklistRowProps) {
    const [editing, setEditing] = useState(false);
    const checkboxId = `checklist-item-${item.id}-done`;

    const toggle = () => {
        const done = !item.done;
        const mark = (items?: ChecklistItem[]) =>
            items?.map((other) => (other.id === item.id ? { ...other, done } : other));
        const request = router.optimistic<{ card: Card | null; cards: Card[] }>((props) => ({
            card: props.card && { ...props.card, checklist_items: mark(props.card.checklist_items) },
            cards: props.cards.map((card) =>
                card.id === item.card_id ? { ...card, checklist_items: mark(card.checklist_items) } : card,
            ),
        }));
        const url = `/checklist-items/${item.id}/completion`;

        if (done) {
            request.post(url, {}, { preserveScroll: true });
        } else {
            request.delete(url, { preserveScroll: true });
        }
    };

    if (editing) {
        return (
            <li>
                <Form
                    action={`/checklist-items/${item.id}`}
                    method="put"
                    errorBag={`checklist-item-${item.id}`}
                    options={{ preserveScroll: true }}
                    onSuccess={() => setEditing(false)}
                    className="flex flex-wrap items-center gap-2"
                >
                    {({ errors, processing }) => (
                        <>
                            <input type="hidden" name="_form" value={`checklist-item-${item.id}`} />
                            <label htmlFor={`checklist-item-${item.id}-text`} className="sr-only">
                                Texto del elemento
                            </label>
                            <input
                                id={`checklist-item-${item.id}-text`}
                                name="text"
                                defaultValue={item.text}
                                required
                                maxLength={255}
                                autoFocus
                                className="min-w-0 flex-1 rounded-md border border-zinc-300 px-2 py-1 text-sm"
                            />
                            <button
                                type="submit"
                                disabled={processing}
                                className="rounded-md bg-zinc-900 px-3 py-1 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
                            >
                                Guardar
                            </button>
                            <button
                                type="button"
                                onClick={() => setEditing(false)}
                                className="px-2 py-1 text-sm text-zinc-600 hover:text-zinc-900"
                            >
                                Cancelar
                            </button>
                            {errors.text && <p className="w-full text-sm text-red-600">{errors.text}</p>}
                        </>
                    )}
                </Form>
            </li>
        );
    }

    return (
        <li className="group flex items-center gap-2 rounded px-1 py-0.5 hover:bg-zinc-50">
            <input
                id={checkboxId}
                type="checkbox"
                checked={item.done}
                disabled={!canEdit}
                onChange={toggle}
                className="size-4 accent-green-600"
            />
            <label
                htmlFor={checkboxId}
                className={`flex-1 text-sm ${item.done ? 'text-zinc-500 line-through' : 'text-zinc-900'}`}
            >
                {item.text}
            </label>
            {canEdit && (
                <span className="flex items-center gap-0.5 text-sm">
                    <ChecklistMoveButton item={item} position={index - 1} disabled={index === 0} label="Subir">
                        ↑
                    </ChecklistMoveButton>
                    <ChecklistMoveButton item={item} position={index + 1} disabled={isLast} label="Bajar">
                        ↓
                    </ChecklistMoveButton>
                    <button
                        type="button"
                        onClick={() => setEditing(true)}
                        aria-label={`Editar: ${item.text}`}
                        className="rounded px-1.5 text-zinc-600 hover:bg-zinc-200 hover:text-zinc-900"
                    >
                        Editar
                    </button>
                    <Link
                        href={`/checklist-items/${item.id}`}
                        method="delete"
                        as="button"
                        preserveScroll
                        aria-label={`Eliminar: ${item.text}`}
                        className="rounded px-1.5 text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900"
                    >
                        ✕
                    </Link>
                </span>
            )}
        </li>
    );
}

interface ChecklistMoveButtonProps {
    item: ChecklistItem;
    position: number;
    disabled: boolean;
    label: string;
    children: string;
}

function ChecklistMoveButton({ item, position, disabled, label, children }: ChecklistMoveButtonProps) {
    return (
        <Link
            href={`/checklist-items/${item.id}/position`}
            method="put"
            data={{ position }}
            as="button"
            preserveScroll
            disabled={disabled}
            aria-label={`${label}: ${item.text}`}
            className="rounded px-1.5 text-zinc-600 hover:bg-zinc-200 hover:text-zinc-900 disabled:opacity-30 disabled:hover:bg-transparent"
        >
            {children}
        </Link>
    );
}

function NewChecklistItemForm({ card }: { card: Card }) {
    return (
        <Form
            action={`/cards/${card.id}/checklist-items`}
            method="post"
            errorBag="new-checklist-item"
            options={{ preserveScroll: true }}
            resetOnSuccess
            className="mt-2 flex flex-wrap items-center gap-2"
        >
            {({ errors, processing }) => (
                <>
                    <input type="hidden" name="_form" value="new-checklist-item" />
                    <label htmlFor="new-checklist-item-text" className="sr-only">
                        Nuevo elemento de la checklist
                    </label>
                    <input
                        id="new-checklist-item-text"
                        name="text"
                        required
                        maxLength={255}
                        placeholder="Añadir un elemento"
                        className="min-w-0 flex-1 rounded-md border border-zinc-300 px-2 py-1 text-sm"
                    />
                    <button
                        type="submit"
                        disabled={processing}
                        className="rounded-md border border-zinc-300 px-3 py-1 text-sm font-medium hover:bg-zinc-50 disabled:opacity-50"
                    >
                        Añadir
                    </button>
                    {errors.text && <p className="w-full text-sm text-red-600">{errors.text}</p>}
                </>
            )}
        </Form>
    );
}
