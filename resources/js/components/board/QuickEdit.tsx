import { Archive, ArrowRight, CalendarDays, Tag, Users } from 'lucide-react';
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';

import type { Board, Card, Column, Label, User } from '../../types';
import { AssigneesPicker } from '../card/CardAssigneesEditor';
import CardLabels from '../card/CardLabels';
import { LabelsPicker } from '../card/CardLabelsEditor';
import { DueDatePicker } from '../card/CardDueDateEditor';
import { MoveMenu } from '../card/CardMoveMenu';
import { changeCard } from '../card/changeCard';
import DueDate from '../DueDate';
import { t } from '../i18n';
import { usePausedLiveUpdates } from '../liveUpdates';
import { AvatarStack } from '../ui/Avatar';
import Button from '../ui/Button';
import type { PopoverTrigger } from '../ui/Popover';
import { archiveCard } from './archiveCard';

/** A picker the quick editor opens as soon as it shows, for the 'l' and 'd' shortcuts. */
export type QuickPicker = 'labels' | 'due';

interface Props {
    card: Card;
    board: Board;
    columns: Column[];
    labels: Label[];
    assignable: User[];
    canConfigure: boolean;
    picker: QuickPicker | null;
    onClose: () => void;
}

const MARGIN = 8;

const actionClasses =
    'flex w-full cursor-pointer items-center gap-2 rounded-md border border-border bg-surface-overlay px-2.5 py-1.5 ' +
    'text-left text-sm font-medium text-text shadow-sm transition-colors hover:bg-surface-hover';

/**
 * Edits a card where it sits on the board: the title in a field laid over the
 * tile, and the pickers of the open card on buttons beside it. A modal dialog,
 * so Escape and a click on the backdrop close it and the focus goes back.
 */
export default function QuickEdit({ card, board, columns, labels, assignable, canConfigure, picker, onClose }: Props) {
    const dialog = useRef<HTMLDialogElement>(null);
    const field = useRef<HTMLTextAreaElement>(null);
    const [title, setTitle] = useState(card.title);
    usePausedLiveUpdates();

    useLayoutEffect(() => {
        const element = dialog.current;
        if (!element) {
            return;
        }
        const tile = document.querySelector(`[data-card-id="${card.id}"]`)?.getBoundingClientRect();
        element.style.setProperty('--tile-width', `${Math.max(tile?.width ?? 0, 256)}px`);
        element.showModal();

        const box = element.getBoundingClientRect();
        const left = Math.min(tile?.left ?? MARGIN, window.innerWidth - box.width - MARGIN);
        const top = Math.min(tile?.top ?? MARGIN, window.innerHeight - box.height - MARGIN);
        element.style.left = `${Math.round(Math.max(MARGIN, left))}px`;
        element.style.top = `${Math.round(Math.max(MARGIN, top))}px`;

        field.current?.focus();
        field.current?.select();
        if (picker) {
            element.querySelector<HTMLButtonElement>(`[data-picker="${picker}"]`)?.click();
        }
        // Only on opening: the card itself changes under the editor as the pickers work.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useLayoutEffect(() => {
        const textarea = field.current;
        if (textarea) {
            textarea.style.height = 'auto';
            textarea.style.height = `${textarea.scrollHeight}px`;
        }
    }, [title]);

    const close = () => dialog.current?.close();

    const save = () => {
        const wanted = title.trim();
        if (wanted !== '' && wanted !== card.title) {
            changeCard(card, {
                method: 'put',
                url: `/cards/${card.id}/title`,
                data: { title: wanted },
                apply: (shown) => ({ ...shown, title: wanted }),
                failure: t('board.quick_edit.title_failed'),
            });
        }
        close();
    };

    const action =
        (name: QuickPicker | 'assignees' | 'move', icon: ReactNode, text: string) =>
        ({ ref, open, toggle }: PopoverTrigger) => (
            <button
                ref={ref}
                type="button"
                data-picker={name}
                onClick={toggle}
                aria-expanded={open}
                aria-haspopup={name === 'move' ? 'true' : 'dialog'}
                className={actionClasses}
            >
                {icon}
                {text}
            </button>
        );
    const icon = 'size-4 shrink-0 text-text-subtle';

    return (
        <dialog
            ref={dialog}
            aria-label={t('board.quick_edit.label', { card: card.title })}
            onClose={onClose}
            onClick={(event) => {
                if (event.target === dialog.current) {
                    close();
                }
            }}
            className="fixed inset-auto m-0 max-h-none max-w-none overflow-visible border-0 bg-transparent p-0
                text-text backdrop:bg-surface-backdrop"
        >
            {/* The layout lives here: a display utility on the dialog would keep it visible when closed. */}
            <div className="flex max-w-[calc(100vw-1rem)] flex-wrap items-start gap-2">
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        save();
                    }}
                    className="flex w-(--tile-width) max-w-full flex-col gap-2"
                >
                    <div
                        className="flex flex-col gap-1.5 rounded-md border border-border bg-surface-raised px-2 py-1.5
                            shadow-lg"
                    >
                        <CardLabels card={card} labels={labels} />
                        <label htmlFor="quick-edit-title" className="sr-only">
                            {t('board.quick_edit.title')}
                        </label>
                        <textarea
                            ref={field}
                            id="quick-edit-title"
                            value={title}
                            rows={2}
                            maxLength={255}
                            required
                            onChange={(event) => setTitle(event.target.value.replace(/\n/g, ' '))}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                                    event.preventDefault();
                                    save();
                                }
                            }}
                            className="w-full resize-none bg-transparent text-sm break-words text-text
                                focus-visible:outline-none"
                        />
                        <QuickFooter card={card} />
                    </div>
                    <Button type="submit" variant="primary" size="sm" className="self-start">
                        {t('common.save')}
                    </Button>
                </form>

                <ul aria-label={t('board.quick_edit.actions')} className="flex w-40 flex-col gap-1">
                    <li>
                        <LabelsPicker
                            card={card}
                            boardId={board.id}
                            labels={labels}
                            canCreate={canConfigure}
                            trigger={action(
                                'labels',
                                <Tag aria-hidden="true" className={icon} />,
                                t('board.quick_edit.labels'),
                            )}
                        />
                    </li>
                    <li>
                        <AssigneesPicker
                            card={card}
                            assignable={assignable}
                            trigger={action(
                                'assignees',
                                <Users aria-hidden="true" className={icon} />,
                                t('board.quick_edit.assignees'),
                            )}
                        />
                    </li>
                    <li>
                        <DueDatePicker
                            card={card}
                            trigger={action(
                                'due',
                                <CalendarDays aria-hidden="true" className={icon} />,
                                t('board.quick_edit.due'),
                            )}
                        />
                    </li>
                    {columns.length > 1 && (
                        <li>
                            <MoveMenu
                                card={card}
                                columns={columns}
                                align="start"
                                onMove={close}
                                trigger={action(
                                    'move',
                                    <ArrowRight aria-hidden="true" className={icon} />,
                                    t('board.quick_edit.move'),
                                )}
                            />
                        </li>
                    )}
                    <li>
                        <button
                            type="button"
                            onClick={() => {
                                archiveCard(card);
                                close();
                            }}
                            className={actionClasses}
                        >
                            <Archive aria-hidden="true" className={icon} />
                            {t('common.archive')}
                        </button>
                    </li>
                </ul>
            </div>
        </dialog>
    );
}

function QuickFooter({ card }: { card: Card }) {
    const assignees = card.assignees ?? [];
    if (!card.due_at && assignees.length === 0) {
        return null;
    }

    return (
        <div className="flex items-center justify-between gap-2 text-xs">
            {card.due_at ? <DueDate card={card} /> : <span />}
            <AvatarStack
                users={assignees}
                size="xs"
                description={(user) => t('board.tile.assignee', { name: user.name })}
            />
        </div>
    );
}
