import { Head, usePage } from '@inertiajs/react';

import { t, type TranslationKey } from '../components/i18n';
import type { SharedProps } from '../types';

interface Props {
    error: {
        status: number;
        message: string;
    };
}

const statusTexts: Record<number, TranslationKey> = {
    401: 'layout.error.unauthorized',
    403: 'layout.error.forbidden',
    404: 'layout.error.not_found',
    419: 'layout.error.page_expired',
    429: 'layout.error.too_many_requests',
    500: 'layout.error.server_error',
    503: 'layout.error.service_unavailable',
};

/** The framework's own English messages; any other message was written, and translated, by the app. */
const frameworkMessages = new Set([
    'Bad Request',
    'Unauthorized',
    'Unauthenticated.',
    'Forbidden',
    'This action is unauthorized.',
    'Not Found',
    'Method Not Allowed',
    'Conflict',
    'Content Too Large',
    'Unprocessable Content',
    'Page Expired',
    'Too Many Requests',
    'Server Error',
    'Internal Server Error',
    'Service Unavailable',
]);

function describe({ status, message }: Props['error']): string {
    if (message === 'CSRF token mismatch.') {
        return t('layout.error.page_expired');
    }
    if (!message || frameworkMessages.has(message)) {
        return t(statusTexts[status] ?? 'layout.error.generic');
    }

    return message;
}

export default function Error({ error }: Props) {
    const { name } = usePage<SharedProps>().props;
    const description = describe(error);

    return (
        <div className="flex min-h-screen items-center justify-center bg-surface px-6 text-text">
            {/* The server titles the tab with the framework's English reason phrase... */}
            <Head title={`${description} · ${name}`} />
            <main className="flex items-center gap-4">
                <span className="border-r border-border pr-4 text-lg font-medium">{error.status}</span>
                <p className="text-sm text-text-muted">{description}</p>
            </main>
        </div>
    );
}
