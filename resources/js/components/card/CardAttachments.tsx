import { Form, Link } from '@inertiajs/react';
import { Paperclip, Trash2, Upload } from 'lucide-react';

import type { Attachment, Card } from '../../types';
import Button from '../ui/Button';
import { iconButtonClasses } from '../ui/IconButton';
import Tooltip from '../ui/Tooltip';
import { errorClasses } from '../ui/form';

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
            <h3 id="card-attachments-title" className="text-sm font-medium text-text">
                Adjuntos
            </h3>
            {attachments.length === 0 ? (
                <p className="mt-1 text-sm text-text-muted">Esta tarjeta no tiene archivos adjuntos.</p>
            ) : (
                <ul className="mt-1.5 flex flex-col">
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
        <li className="flex items-center gap-2 rounded-md px-1 py-1 text-sm transition-colors hover:bg-surface-hover">
            <Paperclip aria-hidden="true" className="size-3.5 shrink-0 text-text-subtle" />
            <a
                href={`/attachments/${attachment.id}`}
                download
                className="min-w-0 truncate font-medium text-accent-text hover:underline"
            >
                {attachment.name}
            </a>
            <span className="shrink-0 text-xs text-text-subtle">{formatSize(attachment.size)}</span>
            {canEdit && (
                <Tooltip label={`Eliminar el adjunto ${attachment.name}`} align="end" className="ml-auto">
                    <Link
                        href={`/attachments/${attachment.id}`}
                        method="delete"
                        as="button"
                        preserveScroll
                        onBefore={() => confirm(`¿Eliminar el adjunto «${attachment.name}»? No se puede deshacer.`)}
                        aria-label={`Eliminar el adjunto ${attachment.name}`}
                        className={iconButtonClasses({ variant: 'danger', size: 'sm' })}
                    >
                        <Trash2 aria-hidden="true" className="size-3.5" />
                    </Link>
                </Tooltip>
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
            className="mt-2 flex flex-wrap items-center gap-1.5"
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
                        className="min-w-0 flex-1 text-sm text-text-muted file:mr-2 file:cursor-pointer
                            file:rounded-md file:border file:border-border file:bg-surface-raised file:px-2
                            file:py-1 file:text-sm file:font-medium file:text-text"
                    />
                    <Button type="submit" size="sm" loading={processing}>
                        <Upload aria-hidden="true" className="size-3.5" />
                        Subir
                    </Button>
                    {progress && (
                        <progress
                            value={progress.percentage}
                            max={100}
                            aria-label="Subiendo archivos"
                            className="w-full"
                        />
                    )}
                    <p id="new-attachments-hint" className="w-full text-xs text-text-subtle">
                        Imágenes, PDF, Office, texto, CSV o ZIP. Máximo 10 MB por archivo.
                    </p>
                    {Object.entries(errors)
                        .filter(([field]) => field === 'files' || field.startsWith('files.'))
                        .map(([field, message]) => (
                            <p key={field} className={`w-full ${errorClasses}`}>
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
