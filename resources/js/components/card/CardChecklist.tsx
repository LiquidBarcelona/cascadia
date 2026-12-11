import { Form, Link, router } from '@inertiajs/react';
import { ArrowDown, ArrowUp, Pencil, Plus, X } from 'lucide-react';
import { useState } from 'react';

import type { Card, ChecklistItem } from '../../types';
import Button from '../ui/Button';
import IconButton, { iconButtonClasses } from '../ui/IconButton';
import Tooltip from '../ui/Tooltip';
import { compactInputClasses, errorClasses } from '../ui/form';

export default function CardChecklist({ card, canEdit }: { card: Card; canEdit: boolean }) {
    const items = card.checklist_items ?? [];
    const done = items.filter((item) => item.done).length;

    if (!canEdit && items.length === 0) {
        return null;
    }

    return (
        <section aria-labelledby="card-checklist-title" className="mt-4">
            <div className="flex items-center justify-between gap-2">
                <h3 id="card-checklist-title" className="text-sm font-medium text-text">
                    Checklist
                </h3>
                {items.length > 0 && (
                    <span className="text-xs tabular-nums text-text-muted">
                        {done}/{items.length}
                    </span>
                )}
            </div>
            {items.length > 0 && (
                <progress
                    value={done}
                    max={items.length}
                    aria-label="Progreso de la checklist"
                    className="mt-1.5 h-1 w-full overflow-hidden rounded-full accent-success"
                />
            )}
            {items.length === 0 ? (
                <p className="mt-1 text-sm text-text-muted">Esta tarjeta todavía no tiene checklist.</p>
            ) : (
                <ul className="mt-1.5 flex flex-col">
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
            <li className="py-0.5">
                <Form
                    action={`/checklist-items/${item.id}`}
                    method="put"
                    errorBag={`checklist-item-${item.id}`}
                    options={{ preserveScroll: true }}
                    onSuccess={() => setEditing(false)}
                    className="flex flex-wrap items-center gap-1.5"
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
                                className={`${compactInputClasses} min-w-0 flex-1`}
                            />
                            <Button type="submit" variant="primary" size="sm" loading={processing}>
                                Guardar
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
                                Cancelar
                            </Button>
                            {errors.text && <p className={`w-full ${errorClasses}`}>{errors.text}</p>}
                        </>
                    )}
                </Form>
            </li>
        );
    }

    return (
        <li className="flex items-center gap-2 rounded-md px-1 py-1 transition-colors hover:bg-surface-hover">
            <input
                id={checkboxId}
                type="checkbox"
                checked={item.done}
                disabled={!canEdit}
                onChange={toggle}
                className="size-3.5 accent-accent"
            />
            <label
                htmlFor={checkboxId}
                className={`flex-1 text-sm ${item.done ? 'text-text-subtle line-through' : 'text-text'}`}
            >
                {item.text}
            </label>
            {canEdit && (
                <span className="flex items-center gap-0.5">
                    <ChecklistMoveButton item={item} position={index - 1} disabled={index === 0} label="Subir">
                        <ArrowUp aria-hidden="true" className="size-3.5" />
                    </ChecklistMoveButton>
                    <ChecklistMoveButton item={item} position={index + 1} disabled={isLast} label="Bajar">
                        <ArrowDown aria-hidden="true" className="size-3.5" />
                    </ChecklistMoveButton>
                    <IconButton label={`Editar: ${item.text}`} size="sm" align="end" onClick={() => setEditing(true)}>
                        <Pencil aria-hidden="true" className="size-3.5" />
                    </IconButton>
                    <Tooltip label={`Eliminar: ${item.text}`} align="end">
                        <Link
                            href={`/checklist-items/${item.id}`}
                            method="delete"
                            as="button"
                            preserveScroll
                            aria-label={`Eliminar: ${item.text}`}
                            className={iconButtonClasses({ variant: 'danger', size: 'sm' })}
                        >
                            <X aria-hidden="true" className="size-3.5" />
                        </Link>
                    </Tooltip>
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
    children: React.ReactNode;
}

function ChecklistMoveButton({ item, position, disabled, label, children }: ChecklistMoveButtonProps) {
    return (
        <Tooltip label={`${label}: ${item.text}`} align="end">
            <Link
                href={`/checklist-items/${item.id}/position`}
                method="put"
                data={{ position }}
                as="button"
                preserveScroll
                disabled={disabled}
                aria-label={`${label}: ${item.text}`}
                className={iconButtonClasses({ size: 'sm' })}
            >
                {children}
            </Link>
        </Tooltip>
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
            className="mt-2 flex flex-wrap items-center gap-1.5"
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
                        className={`${compactInputClasses} min-w-0 flex-1`}
                    />
                    <Button type="submit" size="sm" loading={processing}>
                        <Plus aria-hidden="true" className="size-3.5" />
                        Añadir
                    </Button>
                    {errors.text && <p className={`w-full ${errorClasses}`}>{errors.text}</p>}
                </>
            )}
        </Form>
    );
}
