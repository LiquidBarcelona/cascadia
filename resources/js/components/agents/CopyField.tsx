import { Check, Copy } from 'lucide-react';
import { useState } from 'react';

import { t } from '../i18n';
import IconButton from '../ui/IconButton';
import { toast } from '../ui/Toast';

/** A value to paste somewhere else: a URL, a command, a token. Shown whole, with a button that copies it. */
export default function CopyField({ value, label }: { value: string; label: string }) {
    const [copied, setCopied] = useState(false);

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
        } catch {
            toast(t('agents.connect.copy_failed'));
        }
    };

    return (
        <div className="flex items-start gap-1 rounded-md border border-border bg-surface-sunken py-1 pr-1 pl-2.5">
            <code className="min-w-0 flex-1 py-1 font-mono text-sm break-all text-text select-all">{value}</code>
            <IconButton label={t('agents.connect.copy_label', { what: label })} size="sm" onClick={copy}>
                {copied ? (
                    <Check aria-hidden="true" className="size-3.5 text-success-text" />
                ) : (
                    <Copy aria-hidden="true" className="size-3.5" />
                )}
            </IconButton>
            <span role="status" className="sr-only">
                {copied ? t('agents.connect.copied') : ''}
            </span>
        </div>
    );
}
