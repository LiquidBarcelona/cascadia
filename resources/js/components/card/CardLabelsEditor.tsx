import { Plus } from 'lucide-react';
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react';

import type { Card, Label, LabelColour } from '../../types';
import { t } from '../i18n';
import { barClass, labelColours } from '../LabelBadge';
import Button from '../ui/Button';
import type { PopoverTrigger } from '../ui/Popover';
import SearchPicker, { fold, matches } from '../ui/SearchPicker';
import { compactInputClasses } from '../ui/form';
import CardLabels, { labelsOf } from './CardLabels';
import { changeCard } from './changeCard';
import PropertyTrigger from './PropertyTrigger';

interface Props {
    card: Card;
    boardId: number;
    labels: Label[];
    canEdit: boolean;
    /** Board admins may create a label from the picker. */
    canCreate: boolean;
}

export default function CardLabelsEditor({ card, boardId, labels, canEdit, canCreate }: Props) {
    const onCard = labelsOf(card, labels);

    if (!canEdit && onCard.length === 0) {
        return null;
    }

    const shown =
        onCard.length === 0 ? (
            <span className="text-text-muted">{t('card.labels.none')}</span>
        ) : (
            <CardLabels card={card} labels={labels} />
        );

    return (
        <section aria-labelledby="card-labels-title">
            <h3 id="card-labels-title" className="text-sm font-medium text-text">
                {t('card.labels.title')}
            </h3>
            {canEdit ? (
                <LabelsPicker
                    card={card}
                    boardId={boardId}
                    labels={labels}
                    canCreate={canCreate}
                    trigger={(trigger) => (
                        <PropertyTrigger trigger={trigger} action={t('card.labels.change')}>
                            {shown}
                        </PropertyTrigger>
                    )}
                />
            ) : (
                <div className="mt-1.5">{shown}</div>
            )}
        </section>
    );
}

/** The searchable list of board labels, opened from whatever button the caller draws. */
export function LabelsPicker({
    card,
    boardId,
    labels,
    canCreate,
    trigger,
}: Omit<Props, 'canEdit'> & { trigger: (trigger: PopoverTrigger) => ReactNode }) {
    const [creating, setCreating] = useState<string | null>(null);
    const onCard = labelsOf(card, labels);
    const isOn = (label: Label) => onCard.some((other) => other.id === label.id);

    const toggle = (label: Label) => {
        const add = {
            method: 'post' as const,
            url: `/cards/${card.id}/labels`,
            data: { label_id: label.id },
            apply: (shown: Card) => ({ ...shown, labels: [...(shown.labels ?? []), label] }),
            failure: t('card.labels.add_failed', { name: label.name }),
        };

        changeCard(
            card,
            isOn(label)
                ? {
                      method: 'delete',
                      url: `/cards/${card.id}/labels/${label.id}`,
                      apply: (shown) => ({
                          ...shown,
                          labels: (shown.labels ?? []).filter((other) => other.id !== label.id),
                      }),
                      failure: t('card.labels.remove_failed', { name: label.name }),
                      undo: { message: t('card.labels.removed', { name: label.name }), change: add },
                  }
                : add,
        );
    };

    const create = (name: string, colour: LabelColour) => {
        // A stand-in until the server answers with the real one.
        const pending: Label = {
            id: -Date.now(),
            board_id: boardId,
            name,
            colour,
            created_at: '',
            updated_at: '',
        };
        changeCard(card, {
            method: 'post',
            url: `/boards/${boardId}/labels`,
            data: { name, colour, card_id: card.id },
            apply: (shown) => ({ ...shown, labels: [...(shown.labels ?? []), pending] }),
            labels: (board) => [...board, pending],
            failure: t('card.labels.create_failed', { name }),
        });
        setCreating(null);
    };

    return (
        <SearchPicker
            label={t('card.labels.picker')}
            onOpen={() => setCreating(null)}
            placeholder={t('card.labels.search')}
            empty={labels.length === 0 ? t('card.labels.board_empty') : t('card.labels.no_match')}
            trigger={trigger}
            options={(query) => {
                const found = labels
                    .filter((label) => matches(label.name, query))
                    .map((label) => ({
                        key: String(label.id),
                        selected: isOn(label),
                        choose: () => toggle(label),
                        content: (
                            <>
                                <span
                                    aria-hidden="true"
                                    className={`h-4 w-8 shrink-0 rounded-sm ${barClass(label.colour)}`}
                                />
                                <span className="truncate">{label.name}</span>
                            </>
                        ),
                    }));
                const taken = labels.some((label) => fold(label.name) === fold(query));
                if (!canCreate || query === '' || taken) {
                    return found;
                }

                return [
                    ...found,
                    {
                        key: 'create',
                        choose: () => setCreating(query),
                        content: (
                            <>
                                <Plus aria-hidden="true" className="size-4 shrink-0 text-text-subtle" />
                                <span className="truncate">{t('card.labels.create_option', { name: query })}</span>
                            </>
                        ),
                    },
                ];
            }}
        >
            {creating !== null && <NewLabelForm name={creating} onCreate={create} onCancel={() => setCreating(null)} />}
        </SearchPicker>
    );
}

function NewLabelForm({
    name: initialName,
    onCreate,
    onCancel,
}: {
    name: string;
    onCreate: (name: string, colour: LabelColour) => void;
    onCancel: () => void;
}) {
    const [name, setName] = useState(initialName);
    const [colour, setColour] = useState<LabelColour>(labelColours[0].value);
    const field = useRef<HTMLInputElement>(null);

    useEffect(() => field.current?.focus(), []);

    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (name.trim() !== '') {
            onCreate(name.trim(), colour);
        }
    };

    return (
        <form onSubmit={submit} className="flex flex-col gap-3 p-3">
            <div className="flex flex-col gap-1">
                <label htmlFor="new-label-name" className="text-sm font-medium text-text">
                    {t('card.labels.name')}
                </label>
                <input
                    ref={field}
                    id="new-label-name"
                    value={name}
                    maxLength={50}
                    required
                    onChange={(event) => setName(event.target.value)}
                    className={`${compactInputClasses} w-full`}
                />
            </div>
            <fieldset>
                <legend className="mb-1 text-sm font-medium text-text">{t('card.labels.colour')}</legend>
                <div className="grid grid-cols-4 gap-1.5">
                    {labelColours.map((option) => (
                        <label key={option.value} className="cursor-pointer">
                            <input
                                type="radio"
                                name="new-label-colour"
                                value={option.value}
                                checked={colour === option.value}
                                onChange={() => setColour(option.value)}
                                className="peer sr-only"
                            />
                            <span className="sr-only">{option.name}</span>
                            <span
                                aria-hidden="true"
                                title={option.name}
                                className={`block h-7 rounded-md ring-offset-2 ring-offset-surface-overlay
                                    peer-checked:ring-2 peer-checked:ring-accent peer-focus-visible:ring-2
                                    peer-focus-visible:ring-accent ${option.bar}`}
                            />
                        </label>
                    ))}
                </div>
            </fieldset>
            <div className="flex items-center gap-1.5">
                <Button type="submit" variant="primary" size="sm">
                    {t('common.create')}
                </Button>
                <Button variant="ghost" size="sm" onClick={onCancel}>
                    {t('common.back')}
                </Button>
            </div>
        </form>
    );
}
