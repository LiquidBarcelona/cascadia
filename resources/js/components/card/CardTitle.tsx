import { Pencil } from 'lucide-react';
import { useState } from 'react';

import type { Card } from '../../types';
import { t } from '../i18n';
import InlineNameForm from '../InlineNameForm';
import Tooltip from '../ui/Tooltip';

const titleClasses = 'text-lg font-semibold tracking-tight break-words';

/** The card's heading, renamed in place: a click opens the field, Enter or blur saves, Escape cancels. */
export default function CardTitle({ card, canEdit }: { card: Card; canEdit: boolean }) {
    const [editing, setEditing] = useState(false);

    if (!canEdit) {
        return (
            <h2 id="card-title" className={`min-w-0 flex-1 ${titleClasses}`}>
                {card.title}
            </h2>
        );
    }

    if (editing) {
        return (
            <>
                {/* The dialog is labelled by this heading, so it keeps the name while the field is open. */}
                <h2 id="card-title" className="sr-only">
                    {card.title}
                </h2>
                <InlineNameForm
                    action={`/cards/${card.id}/title`}
                    field="title"
                    errorBag="card-title"
                    id="card-title-input"
                    label={t('card.title.label')}
                    name={card.title}
                    size="heading"
                    inputClassName="w-full"
                    className="flex-1"
                    onDone={() => setEditing(false)}
                />
            </>
        );
    }

    return (
        <Tooltip label={t('card.title.rename')} align="start" className="min-w-0 flex-1">
            <h2 id="card-title" className="flex min-w-0">
                <button
                    type="button"
                    onClick={() => setEditing(true)}
                    className="group/title flex min-w-0 flex-1 cursor-text items-start gap-1.5 rounded-md px-1 py-0.5
                        text-left transition-colors hover:bg-surface-hover max-sm:min-h-11 max-sm:items-center"
                >
                    <span className={titleClasses}>{card.title}</span>
                    <Pencil
                        aria-hidden="true"
                        className="mt-1.5 size-3.5 shrink-0 text-text-subtle opacity-0 transition-opacity
                            group-hover/title:opacity-100"
                    />
                </button>
            </h2>
        </Tooltip>
    );
}
