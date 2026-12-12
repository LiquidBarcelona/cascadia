import { Form } from '@inertiajs/react';
import { useRef } from 'react';

import { usePausedLiveUpdates } from './liveUpdates';
import { compactInputClasses, errorClasses, headingInputClasses } from './ui/form';

interface Props {
    /** The `PUT` endpoint that takes the field below. */
    action: string;
    /** The field the endpoint reads; also the key its validation error comes back on. */
    field?: string;
    /** The error bag, also sent as `_form` so the server scopes its errors to this field. */
    errorBag: string;
    id: string;
    label: string;
    name: string;
    /** `heading` is the taller control a title is edited in. */
    size?: 'compact' | 'heading';
    /** Extra classes for the field; they must not repeat a property the control's base sets. */
    inputClassName?: string;
    className?: string;
    onDone: () => void;
}

/**
 * Renaming in place: Enter or leaving the field saves, Escape cancels, and
 * leaving it untouched just closes it. A failed save keeps the field open with
 * the error under it.
 */
export default function InlineNameForm({
    action,
    field = 'name',
    errorBag,
    id,
    label,
    name,
    size = 'compact',
    inputClassName = '',
    className = '',
    onDone,
}: Props) {
    const settled = useRef(false);
    usePausedLiveUpdates();

    return (
        <Form
            action={action}
            method="put"
            errorBag={errorBag}
            options={{ preserveScroll: true }}
            onSubmit={() => {
                settled.current = true;
            }}
            onSuccess={onDone}
            onError={() => {
                settled.current = false;
            }}
            className={`flex min-w-0 flex-col ${className}`}
        >
            {({ errors }) => (
                <>
                    <input type="hidden" name="_form" value={errorBag} />
                    <label htmlFor={id} className="sr-only">
                        {label}
                    </label>
                    <input
                        id={id}
                        name={field}
                        defaultValue={name}
                        required
                        maxLength={255}
                        autoFocus
                        onFocus={(event) => event.currentTarget.select()}
                        onKeyDown={(event) => {
                            if (event.key === 'Escape') {
                                event.preventDefault();
                                event.stopPropagation();
                                settled.current = true;
                                onDone();
                            }
                        }}
                        onBlur={(event) => {
                            if (settled.current) {
                                return;
                            }
                            if (event.currentTarget.value.trim() === name) {
                                onDone();
                            } else {
                                event.currentTarget.form?.requestSubmit();
                            }
                        }}
                        className={`${size === 'heading' ? headingInputClasses : compactInputClasses}
                            ${inputClassName}`}
                    />
                    {errors[field] && <p className={errorClasses}>{errors[field]}</p>}
                </>
            )}
        </Form>
    );
}
