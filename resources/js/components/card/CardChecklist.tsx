import {
    type Announcements,
    closestCenter,
    DndContext,
    type DragEndEvent,
    KeyboardSensor,
    MouseSensor,
    type ScreenReaderInstructions,
    TouchSensor,
    useSensor,
    useSensors,
} from '@dnd-kit/core';
import {
    arrayMove,
    SortableContext,
    sortableKeyboardCoordinates,
    useSortable,
    verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { ArrowDown, ArrowUp, Eye, EyeOff, MoreHorizontal, Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import type { Card, ChecklistItem } from '../../types';
import DragGrip from '../board/DragGrip';
import { usePausedLiveUpdates } from '../liveUpdates';
import useStoredFlag from '../useStoredFlag';
import Button from '../ui/Button';
import { iconButtonClasses } from '../ui/IconButton';
import Menu, { MenuItem, MenuSeparator } from '../ui/Menu';
import Tooltip from '../ui/Tooltip';
import { compactInputClasses, progressClasses } from '../ui/form';
import { changeCard } from './changeCard';

type Items = ChecklistItem[];

export default function CardChecklist({ card, canEdit }: { card: Card; canEdit: boolean }) {
    const items = card.checklist_items ?? [];
    const hideDone = useStoredFlag('checklist-hide-done');
    const [composing, setComposing] = useState(false);
    const done = items.filter((item) => item.done).length;
    const percentage = items.length === 0 ? 0 : Math.round((done / items.length) * 100);
    const visible = hideDone.on ? items.filter((item) => !item.done) : items;

    const sensors = useSensors(
        useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
        useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
    );

    if (!canEdit && items.length === 0) {
        return null;
    }

    // Positions count every item, hidden ones included: the dragged item takes the slot of the one it lands on.
    const onDragEnd = ({ active, over }: DragEndEvent) => {
        const from = items.findIndex((item) => item.id === active.id);
        const to = items.findIndex((item) => item.id === over?.id);
        if (from !== -1 && to !== -1 && from !== to) {
            move(card, items[from], to);
        }
    };

    return (
        <section aria-labelledby="card-checklist-title">
            <div className="flex items-center justify-between gap-2">
                <h3 id="card-checklist-title" className="text-sm font-medium text-text">
                    Checklist
                </h3>
                {done > 0 && (
                    <Button variant="ghost" size="sm" aria-pressed={hideDone.on} onClick={hideDone.toggle}>
                        {hideDone.on ? (
                            <>
                                <Eye aria-hidden="true" className="size-3.5" />
                                Mostrar completados ({done})
                            </>
                        ) : (
                            <>
                                <EyeOff aria-hidden="true" className="size-3.5" />
                                Ocultar completados
                            </>
                        )}
                    </Button>
                )}
            </div>
            {items.length > 0 && (
                <div className="mt-1.5 flex items-center gap-2">
                    <span className="w-9 shrink-0 text-xs text-text-muted tabular-nums">{percentage} %</span>
                    <progress
                        value={done}
                        max={items.length}
                        aria-label={`Progreso de la checklist: ${done} de ${items.length}`}
                        className={progressClasses(percentage === 100 ? 'success' : 'accent')}
                    />
                </div>
            )}
            {items.length === 0 && !composing && (
                <p className="mt-1 text-sm text-text-muted">Esta tarjeta todavía no tiene checklist.</p>
            )}
            {hideDone.on && visible.length === 0 && items.length > 0 && (
                <p className="mt-1.5 text-sm text-text-muted">Todos los elementos están completados.</p>
            )}
            {visible.length > 0 && (
                <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={onDragEnd}
                    accessibility={{ announcements: announcementsFor(items), screenReaderInstructions }}
                >
                    <SortableContext items={visible.map((item) => item.id)} strategy={verticalListSortingStrategy}>
                        <ul className="mt-1.5 flex flex-col">
                            {visible.map((item) => (
                                <ChecklistRow
                                    key={item.id}
                                    card={card}
                                    item={item}
                                    index={items.indexOf(item)}
                                    count={items.length}
                                    canEdit={canEdit}
                                />
                            ))}
                        </ul>
                    </SortableContext>
                </DndContext>
            )}
            {canEdit &&
                (composing ? (
                    <ChecklistComposer card={card} onClose={() => setComposing(false)} />
                ) : (
                    <Button variant="ghost" size="sm" className="mt-1.5" onClick={() => setComposing(true)}>
                        <Plus aria-hidden="true" className="size-3.5" />
                        Añadir elemento
                    </Button>
                ))}
        </section>
    );
}

interface RowProps {
    card: Card;
    item: ChecklistItem;
    /** Where the item sits among all the items, hidden ones included. */
    index: number;
    count: number;
    canEdit: boolean;
}

function ChecklistRow({ card, item, index, count, canEdit }: RowProps) {
    const [editing, setEditing] = useState(false);
    const pending = isPending(item);
    const sortable = useSortable({
        id: item.id,
        disabled: !canEdit || pending || editing,
        attributes: { roleDescription: 'elemento movible' },
    });
    const checkboxId = `checklist-item-${item.id}-done`;
    // As on the board, the pointer grabs the whole row and the grip is the keyboard's handle.
    const { onKeyDown: _keyboard, ...pointer } = sortable.listeners ?? {};

    return (
        <li
            ref={sortable.setNodeRef}
            {...pointer}
            // Only the vertical shift: the list never moves sideways.
            style={{
                transform: sortable.transform ? `translate3d(0, ${sortable.transform.y}px, 0)` : undefined,
                transition: sortable.transition,
            }}
            className={`relative flex items-center gap-2 rounded-md px-1 py-1 transition-colors hover:bg-surface-hover
                ${sortable.isDragging ? 'z-10 bg-surface-raised shadow-md' : ''} ${pending ? 'opacity-60' : ''}`}
        >
            {canEdit && (
                <DragGrip
                    id={`checklist-item-${item.id}-grip`}
                    handle={{
                        setRef: sortable.setActivatorNodeRef,
                        attributes: sortable.attributes,
                        listeners: sortable.listeners,
                    }}
                    label={`Mover: ${item.text}`}
                />
            )}
            <input
                id={checkboxId}
                type="checkbox"
                checked={item.done}
                disabled={!canEdit || pending}
                onChange={() => toggle(card, item)}
                aria-label={item.text}
                className="size-3.5 shrink-0 accent-accent"
            />
            {editing ? (
                <ItemEditor card={card} item={item} onClose={() => setEditing(false)} />
            ) : canEdit && !pending ? (
                <button
                    type="button"
                    onClick={() => setEditing(true)}
                    aria-label={`Editar: ${item.text}`}
                    className={`min-w-0 flex-1 cursor-text rounded-sm text-left text-sm wrap-break-word ${
                        item.done ? 'text-text-subtle line-through' : 'text-text'
                    }`}
                >
                    {item.text}
                </button>
            ) : (
                <span
                    className={`min-w-0 flex-1 text-sm wrap-break-word ${
                        item.done ? 'text-text-subtle line-through' : 'text-text'
                    }`}
                >
                    {item.text}
                </span>
            )}
            {canEdit && !pending && !editing && (
                <ItemMenu card={card} item={item} index={index} count={count} onEdit={() => setEditing(true)} />
            )}
        </li>
    );
}

function ItemEditor({ card, item, onClose }: { card: Card; item: ChecklistItem; onClose: () => void }) {
    const [text, setText] = useState(item.text);
    usePausedLiveUpdates();
    const closed = useRef(false);

    const save = () => {
        if (closed.current) {
            return;
        }
        closed.current = true;
        onClose();

        const wanted = text.trim();
        if (wanted === '' || wanted === item.text) {
            return;
        }
        changeItems(
            card,
            (items) => items.map((other) => (other.id === item.id ? { ...other, text: wanted } : other)),
            {
                method: 'put',
                url: `/checklist-items/${item.id}`,
                data: { text: wanted },
                failure: `No se ha cambiado «${item.text}»`,
            },
        );
    };

    return (
        <input
            value={text}
            onChange={(event) => setText(event.target.value)}
            onBlur={save}
            onKeyDown={(event) => {
                if (event.key === 'Enter') {
                    event.preventDefault();
                    save();
                } else if (event.key === 'Escape') {
                    // Escape would otherwise also close the card.
                    event.preventDefault();
                    event.stopPropagation();
                    closed.current = true;
                    onClose();
                }
            }}
            aria-label="Texto del elemento"
            required
            maxLength={255}
            autoFocus
            className={`${compactInputClasses} min-w-0 flex-1`}
        />
    );
}

interface ItemMenuProps {
    card: Card;
    item: ChecklistItem;
    index: number;
    count: number;
    onEdit: () => void;
}

function ItemMenu({ card, item, index, count, onEdit }: ItemMenuProps) {
    return (
        <Menu
            label={`Acciones de «${item.text}»`}
            width="w-48"
            trigger={({ ref, open, toggle }) => (
                <Tooltip label="Más acciones" align="end">
                    <button
                        ref={ref}
                        type="button"
                        onClick={toggle}
                        aria-expanded={open}
                        aria-haspopup="true"
                        aria-label={`Acciones de «${item.text}»`}
                        className={iconButtonClasses({ size: 'sm' })}
                    >
                        <MoreHorizontal aria-hidden="true" className="size-3.5" />
                    </button>
                </Tooltip>
            )}
        >
            {({ close }) => (
                <>
                    <MenuItem
                        onClick={() => {
                            close();
                            onEdit();
                        }}
                    >
                        Editar
                    </MenuItem>
                    <MenuItem
                        disabled={index === 0}
                        onClick={() => {
                            close();
                            move(card, item, index - 1);
                        }}
                    >
                        <ArrowUp aria-hidden="true" className="size-4 text-text-subtle" />
                        Subir
                    </MenuItem>
                    <MenuItem
                        disabled={index === count - 1}
                        onClick={() => {
                            close();
                            move(card, item, index + 1);
                        }}
                    >
                        <ArrowDown aria-hidden="true" className="size-4 text-text-subtle" />
                        Bajar
                    </MenuItem>
                    <MenuSeparator />
                    <MenuItem
                        onClick={() => {
                            close();
                            remove(card, item, index);
                        }}
                    >
                        <Trash2 aria-hidden="true" className="size-4 text-danger-text" />
                        Eliminar
                    </MenuItem>
                </>
            )}
        </Menu>
    );
}

/** Stays open after Enter, so a list is typed in one go; Escape or «Cerrar» puts it away. */
function ChecklistComposer({ card, onClose }: { card: Card; onClose: () => void }) {
    const field = useRef<HTMLInputElement>(null);
    usePausedLiveUpdates();
    const [text, setText] = useState('');

    useEffect(() => field.current?.focus(), []);

    const add = () => {
        const wanted = text.trim();
        setText('');
        field.current?.focus();
        if (wanted === '') {
            return;
        }

        changeItems(card, (items) => [...items, pendingItem(card, wanted, items.length)], {
            method: 'post',
            url: `/cards/${card.id}/checklist-items`,
            data: { text: wanted },
            failure: `No se ha añadido «${wanted}»`,
        });
    };

    return (
        <form
            onSubmit={(event) => {
                event.preventDefault();
                add();
            }}
            onKeyDown={(event) => {
                if (event.key === 'Escape') {
                    event.preventDefault();
                    event.stopPropagation();
                    onClose();
                }
            }}
            className="mt-1.5 flex flex-wrap items-center gap-1.5"
        >
            <label htmlFor="new-checklist-item-text" className="sr-only">
                Nuevo elemento de la checklist
            </label>
            <input
                ref={field}
                id="new-checklist-item-text"
                value={text}
                onChange={(event) => setText(event.target.value)}
                maxLength={255}
                placeholder="Añadir un elemento"
                className={`${compactInputClasses} min-w-0 flex-1`}
            />
            <Button type="submit" variant="primary" size="sm">
                Añadir
            </Button>
            <Button variant="ghost" size="sm" onClick={onClose}>
                Cerrar
            </Button>
        </form>
    );
}

/** Shows a change to the card's checklist on the open card and on its tile before the server answers. */
function changeItems(
    card: Card,
    change: (items: Items) => Items,
    request: Omit<Parameters<typeof changeCard>[1], 'apply'>,
) {
    changeCard(card, {
        ...request,
        apply: (other) => ({ ...other, checklist_items: change(other.checklist_items ?? []) }),
    });
}

/** Items are deleted for good, so undo adds the same text back at the same place, ticked or not. */
function remove(card: Card, item: ChecklistItem, index: number) {
    const restore = (items: Items) => {
        const back = { ...pendingItem(card, item.text, index), done: item.done };

        return [...items.slice(0, index), back, ...items.slice(index)];
    };

    changeItems(card, (items) => items.filter((other) => other.id !== item.id), {
        method: 'delete',
        url: `/checklist-items/${item.id}`,
        failure: `No se ha eliminado «${item.text}»`,
        undo: {
            message: `Has eliminado «${item.text}».`,
            change: {
                method: 'post',
                url: `/cards/${card.id}/checklist-items`,
                data: { text: item.text, position: index, done: item.done },
                apply: (other) => ({ ...other, checklist_items: restore(other.checklist_items ?? []) }),
                failure: `No se ha recuperado «${item.text}»`,
            },
        },
    });
}

function toggle(card: Card, item: ChecklistItem) {
    const done = !item.done;

    changeItems(card, (items) => items.map((other) => (other.id === item.id ? { ...other, done } : other)), {
        method: done ? 'post' : 'delete',
        url: `/checklist-items/${item.id}/completion`,
        failure: `No se ha ${done ? 'marcado' : 'desmarcado'} «${item.text}»`,
    });
}

function move(card: Card, item: ChecklistItem, position: number) {
    changeItems(
        card,
        (items) => {
            const from = items.findIndex((other) => other.id === item.id);

            return from === -1 ? items : arrayMove(items, from, position);
        },
        {
            method: 'put',
            url: `/checklist-items/${item.id}/position`,
            data: { position },
            failure: `No se ha movido «${item.text}»`,
        },
    );
}

let nextPendingId = -1;

function pendingItem(card: Card, text: string, position: number): ChecklistItem {
    const now = new Date().toISOString();

    return { id: nextPendingId--, card_id: card.id, text, done: false, position, created_at: now, updated_at: now };
}

function isPending(item: ChecklistItem) {
    return item.id < 0;
}

const screenReaderInstructions: ScreenReaderInstructions = {
    draggable: `Pulsa la barra espaciadora para levantar el elemento.
        Muévelo con las flechas y suéltalo con la barra espaciadora. Pulsa Escape para cancelar.`,
};

function announcementsFor(items: Items): Announcements {
    const text = (id: string | number) => items.find((item) => item.id === id)?.text ?? 'el elemento';
    const place = (id: string | number | undefined) => {
        const index = items.findIndex((item) => item.id === id);

        return index === -1 ? '' : `posición ${index + 1} de ${items.length}`;
    };

    return {
        onDragStart: ({ active }) => `Has levantado «${text(active.id)}», en la ${place(active.id)}.`,
        onDragOver: ({ active, over }) => (over ? `«${text(active.id)}» a la ${place(over.id)}.` : undefined),
        onDragEnd: ({ active, over }) =>
            over ? `«${text(active.id)}» soltado en la ${place(over.id)}.` : `«${text(active.id)}» soltado.`,
        onDragCancel: ({ active }) => `Movimiento cancelado. «${text(active.id)}» vuelve a su sitio.`,
    };
}
