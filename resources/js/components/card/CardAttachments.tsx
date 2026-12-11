import { Form, Link } from '@inertiajs/react';

import type { Attachment, Card } from '../../types';

const ACCEPTED_FILES = [
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/bmp',
    'image/webp',
    '.pdf',
    '.doc',
    '.docx',
    '.xls',
    '.xlsx',
    '.ppt',
    '.pptx',
    '.odt',
    '.ods',
    '.odp',
    '.txt',
    '.csv',
    '.zip',
].join(',');

export default function CardAttachments({ card, canEdit }: { card: Card; canEdit: boolean }) {
    const attachments = card.attachments ?? [];

    return (
        <section aria-labelledby="card-attachments-title" className="mt-4">
            <h3 id="card-attachments-title" className="text-sm font-medium">
                Adjuntos
            </h3>
            {attachments.length === 0 ? (
                <p className="mt-1 text-sm text-zinc-600">Esta tarjeta no tiene archivos adjuntos.</p>
            ) : (
                <ul className="mt-2 flex flex-col gap-1">
                    {attachments.map((attachment) => (
                        <AttachmentRow key={attachment.id} attachment={attachment} canEdit={canEdit} />
                    ))}
                </ul>
            )}
            {canEdit && <NewAttachmentsForm card={card} />}
        </section>
    );
}

function AttachmentRow({ attachment, canEdit }: { attachment: Attachment; canEdit: boolean }) {
    return (
        <li className="flex items-center gap-2 text-sm">
            <a
                href={`/attachments/${attachment.id}`}
                download
                className="min-w-0 truncate font-medium underline hover:no-underline"
            >
                {attachment.name}
            </a>
            <span className="shrink-0 text-zinc-600">{formatSize(attachment.size)}</span>
            {canEdit && (
                <Link
                    href={`/attachments/${attachment.id}`}
                    method="delete"
                    as="button"
                    preserveScroll
                    onBefore={() => confirm(`¿Eliminar el adjunto «${attachment.name}»? No se puede deshacer.`)}
                    className="ml-auto shrink-0 text-zinc-600 hover:text-red-700"
                >
                    Eliminar<span className="sr-only"> {attachment.name}</span>
                </Link>
            )}
        </li>
    );
}

function NewAttachmentsForm({ card }: { card: Card }) {
    return (
        <Form
            action={`/cards/${card.id}/attachments`}
            method="post"
            errorBag="new-attachments"
            options={{ preserveScroll: true }}
            resetOnSuccess
            className="mt-2 flex flex-wrap items-center gap-2"
        >
            {({ errors, processing, progress }) => (
                <>
                    <input type="hidden" name="_form" value="new-attachments" />
                    <label htmlFor="new-attachments-files" className="sr-only">
                        Archivos para adjuntar
                    </label>
                    <input
                        id="new-attachments-files"
                        type="file"
                        name="files[]"
                        multiple
                        required
                        accept={ACCEPTED_FILES}
                        aria-describedby="new-attachments-hint"
                        className="min-w-0 flex-1 text-sm"
                    />
                    <button
                        type="submit"
                        disabled={processing}
                        className="rounded-md border border-zinc-300 px-3 py-1 text-sm font-medium hover:bg-zinc-50 disabled:opacity-50"
                    >
                        Subir
                    </button>
                    {progress && (
                        <progress
                            value={progress.percentage}
                            max={100}
                            aria-label="Subiendo archivos"
                            className="w-full"
                        />
                    )}
                    <p id="new-attachments-hint" className="w-full text-xs text-zinc-600">
                        Imágenes, PDF, Office, texto, CSV o ZIP. Máximo 10 MB por archivo.
                    </p>
                    {Object.entries(errors)
                        .filter(([field]) => field === 'files' || field.startsWith('files.'))
                        .map(([field, message]) => (
                            <p key={field} className="w-full text-sm text-red-600">
                                {message}
                            </p>
                        ))}
                </>
            )}
        </Form>
    );
}

function formatSize(bytes: number): string {
    if (bytes < 1024) {
        return `${bytes} B`;
    }
    if (bytes < 1024 * 1024) {
        return `${Math.round(bytes / 1024)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toLocaleString('es', { maximumFractionDigits: 1 })} MB`;
}
