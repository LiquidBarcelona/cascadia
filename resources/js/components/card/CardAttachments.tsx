import {
    Download,
    File,
    FileArchive,
    FileSpreadsheet,
    FileText,
    Paperclip,
    Presentation,
    Trash2,
    Upload,
    X,
    type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import type { Attachment, Card } from '../../types';
import { intlLocale, t, tc } from '../i18n';
import RelativeTime from '../RelativeTime';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import ConfirmDialog from '../ui/ConfirmDialog';
import IconButton, { iconButtonClasses } from '../ui/IconButton';
import Tooltip from '../ui/Tooltip';
import { progressClasses } from '../ui/form';
import { setImageCover } from './cover';
import type { AttachmentUpload } from './useAttachmentUpload';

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

const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'];

const ICONS: Record<string, LucideIcon> = {
    pdf: FileText,
    doc: FileText,
    docx: FileText,
    odt: FileText,
    txt: FileText,
    xls: FileSpreadsheet,
    xlsx: FileSpreadsheet,
    ods: FileSpreadsheet,
    csv: FileSpreadsheet,
    ppt: Presentation,
    pptx: Presentation,
    odp: Presentation,
    zip: FileArchive,
};

interface Props {
    card: Card;
    canEdit: boolean;
    upload: AttachmentUpload;
}

export default function CardAttachments({ card, canEdit, upload }: Props) {
    const attachments = card.attachments ?? [];
    const [viewing, setViewing] = useState<Attachment | null>(null);

    if (!canEdit && attachments.length === 0) {
        return null;
    }

    return (
        <section aria-labelledby="card-attachments-title">
            <div className="flex items-center justify-between gap-2">
                <h3 id="card-attachments-title" className="text-sm font-medium text-text">
                    {t('card.attachments.title')}
                </h3>
                {canEdit && <FilePicker upload={upload} />}
            </div>
            {upload.progress && <UploadProgress progress={upload.progress} />}
            {attachments.length === 0 ? (
                <p className="mt-1 text-sm text-text-muted">{t('card.attachments.empty')}</p>
            ) : (
                <ul className="mt-1.5 flex flex-col gap-1">
                    {attachments.map((attachment) => (
                        <AttachmentRow
                            key={attachment.id}
                            card={card}
                            attachment={attachment}
                            canEdit={canEdit}
                            onView={() => setViewing(attachment)}
                        />
                    ))}
                </ul>
            )}
            {viewing && <Lightbox attachment={viewing} onClose={() => setViewing(null)} />}
        </section>
    );
}

/** The native file input says «Choose Files» in the browser's language, so it stays hidden behind our button. */
function FilePicker({ upload }: { upload: AttachmentUpload }) {
    const input = useRef<HTMLInputElement>(null);

    return (
        <>
            <input
                ref={input}
                type="file"
                multiple
                hidden
                accept={ACCEPTED_FILES}
                onChange={(event) => {
                    upload.upload([...(event.target.files ?? [])]);
                    event.target.value = '';
                }}
            />
            <Tooltip label={t('card.attachments.accepted')} align="end">
                <Button
                    variant="ghost"
                    size="sm"
                    disabled={upload.progress !== null}
                    onClick={() => input.current?.click()}
                >
                    <Upload aria-hidden="true" className="size-3.5" />
                    {t('card.attachments.attach')}
                </Button>
            </Tooltip>
        </>
    );
}

function UploadProgress({ progress }: { progress: NonNullable<AttachmentUpload['progress']> }) {
    const label = tc('card.attachments.uploading', progress.files);
    const percentage = (progress.percentage / 100).toLocaleString(intlLocale(), { style: 'percent' });

    return (
        <div className="mt-1.5 flex items-center gap-2 text-xs text-text-muted" role="status">
            <span className="shrink-0">{t('card.attachments.progress', { label, percentage })}</span>
            <progress value={progress.percentage} max={100} aria-label={label} className={progressClasses('accent')} />
        </div>
    );
}

interface RowProps {
    card: Card;
    attachment: Attachment;
    canEdit: boolean;
    onView: () => void;
}

function AttachmentRow({ card, attachment, canEdit, onView }: RowProps) {
    const href = `/attachments/${attachment.id}`;
    const Icon = ICONS[extensionOf(attachment.name)] ?? File;

    return (
        <li className="flex items-center gap-3 rounded-md p-1 text-sm transition-colors hover:bg-surface-hover">
            {isImage(attachment) ? (
                <button
                    type="button"
                    onClick={onView}
                    aria-label={t('card.attachments.view', { name: attachment.name })}
                    className="h-12 w-16 shrink-0 cursor-zoom-in overflow-hidden rounded-md border border-border
                        bg-surface-sunken"
                >
                    <img src={href} alt="" loading="lazy" className="size-full object-cover" />
                </button>
            ) : (
                <span
                    aria-hidden="true"
                    className="flex h-12 w-16 shrink-0 items-center justify-center rounded-md border border-border
                        bg-surface-sunken text-text-subtle"
                >
                    <Icon className="size-5" />
                </span>
            )}
            <span className="flex min-w-0 flex-1 flex-col">
                <a href={href} download className="truncate font-medium text-accent-text hover:underline">
                    {attachment.name}
                </a>
                <span className="text-xs text-text-subtle">
                    {formatSize(attachment.size)} · <RelativeTime timestamp={attachment.created_at} />
                </span>
            </span>
            {isImage(attachment) &&
                (card.cover_attachment_id === attachment.id ? (
                    <Badge tone="accent">{t('card.attachments.cover')}</Badge>
                ) : (
                    canEdit && (
                        <Button variant="ghost" size="sm" onClick={() => setImageCover(card, attachment)}>
                            {t('card.attachments.use_as_cover')}
                        </Button>
                    )
                ))}
            {canEdit && (
                <ConfirmDialog
                    title={t('card.attachments.delete_title')}
                    message={t('card.attachments.delete_message', { name: attachment.name })}
                    confirmLabel={t('common.delete')}
                    href={href}
                    failure={t('card.attachments.delete_failed', { name: attachment.name })}
                    trigger={(open) => (
                        <Tooltip label={t('card.attachments.delete', { name: attachment.name })} align="end">
                            <button
                                type="button"
                                onClick={open}
                                aria-label={t('card.attachments.delete', { name: attachment.name })}
                                className={iconButtonClasses({ variant: 'danger', size: 'sm' })}
                            >
                                <Trash2 aria-hidden="true" className="size-3.5" />
                            </button>
                        </Tooltip>
                    )}
                />
            )}
        </li>
    );
}

/** A second modal over the card. Its Escape and backdrop click close only the image, never the card. */
function Lightbox({ attachment, onClose }: { attachment: Attachment; onClose: () => void }) {
    const dialog = useRef<HTMLDialogElement>(null);
    const href = `/attachments/${attachment.id}`;

    useEffect(() => {
        dialog.current?.showModal();
    }, []);

    return (
        <dialog
            ref={dialog}
            aria-label={attachment.name}
            onCancel={(event) => {
                event.preventDefault();
                event.stopPropagation();
                onClose();
            }}
            onClick={(event) => {
                event.stopPropagation();
                if (event.target === dialog.current) {
                    onClose();
                }
            }}
            className="m-auto max-h-dvh max-w-full border-0 bg-transparent p-0 text-text backdrop:bg-black/80"
        >
            <div className="flex max-h-dvh flex-col items-center gap-2 p-4">
                <div className="flex w-full items-center gap-2 rounded-lg bg-surface-overlay py-1 pr-1 pl-3 shadow-md">
                    <p className="min-w-0 flex-1 truncate text-sm font-medium">{attachment.name}</p>
                    <Tooltip label={t('card.attachments.download')} align="end">
                        <a
                            href={href}
                            download
                            aria-label={t('card.attachments.download')}
                            className={iconButtonClasses({ size: 'sm' })}
                        >
                            <Download aria-hidden="true" className="size-4" />
                        </a>
                    </Tooltip>
                    <IconButton label={t('common.close')} size="sm" align="end" onClick={onClose}>
                        <X aria-hidden="true" className="size-4" />
                    </IconButton>
                </div>
                <img
                    src={href}
                    alt={attachment.name}
                    className="max-h-[calc(100dvh-5rem)] max-w-[calc(100vw-2rem)] rounded-md object-contain"
                />
            </div>
        </dialog>
    );
}

function extensionOf(name: string): string {
    return name.split('.').pop()?.toLowerCase() ?? '';
}

export function isImage(attachment: Attachment): boolean {
    return IMAGE_EXTENSIONS.includes(extensionOf(attachment.name));
}

/** Shown over the whole card while files are dragged over it. */
export function DropOverlay() {
    return (
        <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-2 z-30 flex flex-col items-center justify-center gap-2
                rounded-lg border-2 border-dashed border-accent bg-accent-soft/90 text-accent-text"
        >
            <Paperclip className="size-6" />
            <p className="text-sm font-medium">{t('card.attachments.drop')}</p>
        </div>
    );
}

function formatSize(bytes: number): string {
    if (bytes < 1024) {
        return `${bytes} B`;
    }
    if (bytes < 1024 * 1024) {
        return `${Math.round(bytes / 1024)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toLocaleString(intlLocale(), { maximumFractionDigits: 1 })} MB`;
}
