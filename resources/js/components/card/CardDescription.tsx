import { Form } from '@inertiajs/react';
import { Pencil } from 'lucide-react';
import { useState } from 'react';

import type { Card } from '../../types';
import { t } from '../i18n';
import { usePausedLiveUpdates } from '../liveUpdates';
import Markdown from '../Markdown';
import Button from '../ui/Button';
import { errorClasses, inputClasses } from '../ui/form';

export default function CardDescription({ card, canEdit }: { card: Card; canEdit: boolean }) {
    const [editing, setEditing] = useState(false);
    const stored = card.description ?? '';
    // The stored text changed, here or over Reverb: show it instead of a stale draft.
    const [shown, setShown] = useState(stored);
    if (shown !== stored) {
        setShown(stored);
        setEditing(false);
    }

    return (
        <section aria-labelledby="card-description-title">
            <div className="flex items-center gap-2">
                <h3 id="card-description-title" className="flex-1 text-sm font-medium text-text">
                    {t('card.description.title')}
                </h3>
                {canEdit && !editing && (
                    <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
                        <Pencil aria-hidden="true" className="size-3.5" />
                        {t('common.edit')}
                    </Button>
                )}
            </div>
            {editing ? (
                <DescriptionForm card={card} text={stored} onDone={() => setEditing(false)} />
            ) : (
                <Reader text={stored} canEdit={canEdit} onEdit={() => setEditing(true)} />
            )}
        </section>
    );
}

function Reader({ text, canEdit, onEdit }: { text: string; canEdit: boolean; onEdit: () => void }) {
    const empty = canEdit ? t('card.description.placeholder') : t('card.description.empty');
    const body = text.trim() === '' ? <p className="text-sm text-text-subtle">{empty}</p> : <Markdown text={text} />;

    if (!canEdit) {
        return <div className="mt-2">{body}</div>;
    }

    return (
        // A click anywhere opens the editor, but the text is a plain div: Markdown renders real
        // links, and a link inside a button is neither clickable nor reachable by keyboard.
        // The heading's "Editar" button is the keyboard way in.
        <div
            onClick={(event) => {
                // Not on a link, and not on the click that ends a selection: copying out of the
                // description must not swap the text for a textarea.
                if (!(event.target as Element).closest('a') && (window.getSelection()?.isCollapsed ?? true)) {
                    onEdit();
                }
            }}
            className="mt-2 cursor-text rounded-md border border-transparent px-2 py-1.5 transition-colors
                hover:border-border hover:bg-surface-hover"
        >
            {body}
        </div>
    );
}

function DescriptionForm({ card, text, onDone }: { card: Card; text: string; onDone: () => void }) {
    usePausedLiveUpdates();

    return (
        <Form
            action={`/cards/${card.id}/description`}
            method="put"
            options={{ preserveScroll: true }}
            onSuccess={onDone}
            className="mt-2 flex flex-col gap-2"
        >
            {({ errors, processing }) => (
                <>
                    <label htmlFor="card-description" className="sr-only">
                        {t('card.description.title')}
                    </label>
                    <textarea
                        id="card-description"
                        name="description"
                        defaultValue={text}
                        rows={8}
                        maxLength={10000}
                        autoFocus
                        placeholder={t('card.description.placeholder')}
                        onKeyDown={(event) => {
                            if (event.key === 'Escape') {
                                event.preventDefault();
                                event.stopPropagation();
                                onDone();
                            }
                            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
                                event.preventDefault();
                                event.currentTarget.form?.requestSubmit();
                            }
                        }}
                        className={`${inputClasses} w-full resize-y`}
                    />
                    {errors.description && <p className={errorClasses}>{errors.description}</p>}
                    <div className="flex items-center gap-2">
                        <Button type="submit" variant="primary" size="sm" loading={processing}>
                            {t('common.save')}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={onDone}>
                            {t('common.cancel')}
                        </Button>
                        <p className="text-xs text-text-subtle">{t('card.description.hint')}</p>
                    </div>
                </>
            )}
        </Form>
    );
}
