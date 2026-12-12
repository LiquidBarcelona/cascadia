import { Form, Link } from '@inertiajs/react';
import { X } from 'lucide-react';

import type { Card, Label } from '../../types';
import LabelBadge from '../LabelBadge';
import Button from '../ui/Button';
import { iconButtonClasses } from '../ui/IconButton';
import Tooltip from '../ui/Tooltip';
import { compactInputClasses, errorClasses } from '../ui/form';
import CardLabels, { labelsOf } from './CardLabels';

export default function CardLabelsEditor({ card, labels, canEdit }: { card: Card; labels: Label[]; canEdit: boolean }) {
    const onCard = labelsOf(card, labels);
    const available = labels.filter((label) => !onCard.includes(label));

    if (!canEdit) {
        return onCard.length > 0 ? (
            <section aria-labelledby="card-labels-title">
                <h3 id="card-labels-title" className="text-sm font-medium text-text">
                    Etiquetas
                </h3>
                <div className="mt-1.5">
                    <CardLabels card={card} labels={labels} />
                </div>
            </section>
        ) : null;
    }

    return (
        <section aria-labelledby="card-labels-title">
            <h3 id="card-labels-title" className="text-sm font-medium text-text">
                Etiquetas
            </h3>
            {onCard.length > 0 && (
                <ul className="mt-1.5 flex flex-wrap gap-1.5">
                    {onCard.map((label) => (
                        <li key={label.id} className="flex items-center gap-0.5">
                            <LabelBadge label={label} />
                            <Tooltip label={`Quitar la etiqueta ${label.name}`}>
                                <Link
                                    href={`/cards/${card.id}/labels/${label.id}`}
                                    method="delete"
                                    as="button"
                                    preserveScroll
                                    aria-label={`Quitar la etiqueta ${label.name}`}
                                    className={iconButtonClasses({ variant: 'danger', size: 'sm' })}
                                >
                                    <X aria-hidden="true" className="size-3.5" />
                                </Link>
                            </Tooltip>
                        </li>
                    ))}
                </ul>
            )}
            {labels.length === 0 ? (
                <p className="mt-1 text-sm text-text-muted">Este tablero todavía no tiene etiquetas.</p>
            ) : (
                available.length > 0 && (
                    <Form
                        action={`/cards/${card.id}/labels`}
                        method="post"
                        options={{ preserveScroll: true }}
                        className="mt-2 flex flex-col items-start gap-1.5"
                    >
                        {({ errors, processing }) => (
                            <>
                                <label htmlFor="card-label-id" className="sr-only">
                                    Etiqueta para añadir
                                </label>
                                <select
                                    id="card-label-id"
                                    name="label_id"
                                    className={`${compactInputClasses} w-full cursor-pointer`}
                                >
                                    {available.map((label) => (
                                        <option key={label.id} value={label.id}>
                                            {label.name}
                                        </option>
                                    ))}
                                </select>
                                <Button type="submit" size="sm" loading={processing}>
                                    Añadir etiqueta
                                </Button>
                                {errors.label_id && <p className={errorClasses}>{errors.label_id}</p>}
                            </>
                        )}
                    </Form>
                )
            )}
        </section>
    );
}
