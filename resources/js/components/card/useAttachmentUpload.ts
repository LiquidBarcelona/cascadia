import { router } from '@inertiajs/react';
import { useCallback, useState } from 'react';

import { toast } from '../ui/Toast';

export interface AttachmentUpload {
    /** Sends the files at once; does nothing while another batch is on its way. */
    upload: (files: File[]) => void;
    /** `null` when nothing is uploading, else how many files and how far along (0–100). */
    progress: { files: number; percentage: number } | null;
}

/**
 * One upload path for the card: the file button, a drop anywhere on the open
 * card and a pasted image all end here. Errors come back as toasts, since the
 * file may have been dropped far from the attachments list.
 */
export default function useAttachmentUpload(cardId: number): AttachmentUpload {
    const [progress, setProgress] = useState<AttachmentUpload['progress']>(null);

    const upload = useCallback(
        (files: File[]) => {
            if (files.length === 0 || progress) {
                return;
            }

            setProgress({ files: files.length, percentage: 0 });
            router.post(
                `/cards/${cardId}/attachments`,
                { _form: 'new-attachments', files },
                {
                    forceFormData: true,
                    preserveScroll: true,
                    onProgress: (event) =>
                        setProgress({ files: files.length, percentage: Math.round(event?.percentage ?? 0) }),
                    onError: (errors) => {
                        const messages = [...new Set(Object.values(errors))];
                        toast(messages.join(' ') || 'No se han podido subir los archivos.');
                    },
                    onHttpException: () => {
                        toast('No se han podido subir los archivos.');

                        return false;
                    },
                    onNetworkError: () => {
                        toast('No se han podido subir los archivos: no hay conexión.');

                        return false;
                    },
                    onFinish: () => setProgress(null),
                },
            );
        },
        [cardId, progress],
    );

    return { upload, progress };
}

/** The files a drag or a paste carries, if it carries any. */
export function filesOf(data: DataTransfer | null): File[] {
    return data ? [...data.files] : [];
}

export function carriesFiles(data: DataTransfer | null): boolean {
    return data?.types.includes('Files') ?? false;
}
