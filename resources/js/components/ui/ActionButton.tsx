import { router } from '@inertiajs/react';
import { type ComponentProps, useState } from 'react';

import Button from './Button';
import { onFailure } from './Toast';

interface Props extends Omit<ComponentProps<typeof Button>, 'onClick' | 'loading'> {
    href: string;
    method: 'post' | 'put' | 'delete';
    /** Said in a toast when the request fails, e.g. «No se ha restaurado la columna». */
    failure: string;
}

/**
 * A button that sends one request and shows a spinner until the server answers,
 * for actions that are not optimistic, like restoring an archived column.
 */
export default function ActionButton({ href, method, failure, ...button }: Props) {
    const [sending, setSending] = useState(false);

    return (
        <Button
            {...button}
            loading={sending}
            onClick={() =>
                router.visit(href, {
                    method,
                    preserveScroll: true,
                    preserveState: true,
                    onStart: () => setSending(true),
                    onFinish: () => setSending(false),
                    ...onFailure(`${failure}.`),
                })
            }
        />
    );
}
