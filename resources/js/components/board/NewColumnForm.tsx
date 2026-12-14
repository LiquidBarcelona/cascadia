import { Form } from '@inertiajs/react';
import { Plus, X } from 'lucide-react';
import { useRef, useState } from 'react';

import type { Board } from '../../types';
import { t } from '../i18n';
import { usePausedLiveUpdates } from '../liveUpdates';
import Button from '../ui/Button';
import IconButton from '../ui/IconButton';
import { compactInputClasses, errorClasses } from '../ui/form';

/**
 * The last slot of the strip: a ghost "Añadir otra columna" that turns into a
 * field. Enter adds the column and keeps the field open for the next one;
 * Escape, or leaving it empty, closes it.
 */
export default function NewColumnForm({ board }: { board: Board }) {
    const [open, setOpen] = useState(false);
    const field = useRef<HTMLInputElement>(null);
    usePausedLiveUpdates(open);

    if (!open) {
        return (
            <button
                type="button"
                onClick={() => setOpen(true)}
                className="flex w-full cursor-pointer items-center gap-1.5 rounded-lg border border-dashed
                    border-border-strong bg-surface-raised/85 px-3 py-2 text-sm font-medium text-text-muted transition-colors
                    hover:bg-surface-hover hover:text-text"
            >
                <Plus aria-hidden="true" className="size-4" />
                {t('board.column.new')}
            </button>
        );
    }

    return (
        <Form
            action={`/boards/${board.id}/columns`}
            method="post"
            errorBag="new-column"
            options={{ preserveScroll: true }}
            resetOnSuccess
            onSuccess={() => field.current?.focus()}
            onKeyDown={(event) => {
                if (event.key === 'Escape') {
                    event.preventDefault();
                    setOpen(false);
                }
            }}
            onBlur={(event) => {
                const leaving = !event.currentTarget.contains(event.relatedTarget);
                if (leaving && field.current?.value.trim() === '') {
                    setOpen(false);
                }
            }}
            className="flex flex-col gap-1.5 rounded-lg border border-border bg-surface-sunken p-2"
        >
            {({ errors, processing }) => (
                <>
                    <input type="hidden" name="_form" value="new-column" />
                    <label htmlFor="new-column-name" className="sr-only">
                        {t('board.column.new_name')}
                    </label>
                    <input
                        ref={field}
                        id="new-column-name"
                        name="name"
                        required
                        maxLength={255}
                        autoFocus
                        placeholder={t('board.column.new_placeholder')}
                        className={`${compactInputClasses} w-full`}
                    />
                    {errors.name && <p className={errorClasses}>{errors.name}</p>}
                    <div className="flex items-center gap-1">
                        <Button type="submit" variant="primary" size="sm" loading={processing}>
                            {t('board.column.create')}
                        </Button>
                        <IconButton label={t('common.close')} size="sm" onClick={() => setOpen(false)}>
                            <X aria-hidden="true" className="size-4" />
                        </IconButton>
                    </div>
                </>
            )}
        </Form>
    );
}
