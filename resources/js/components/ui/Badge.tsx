import type { ReactNode } from 'react';

export type BadgeTone = 'neutral' | 'accent' | 'danger' | 'warning' | 'success';

const tones: Record<BadgeTone, string> = {
    neutral: 'bg-surface-active/60 text-text-muted',
    accent: 'bg-accent-soft text-accent-text',
    danger: 'bg-danger-soft text-danger-text',
    warning: 'bg-warning-soft text-warning-text',
    success: 'bg-success-soft text-success-text',
};

interface Props {
    tone?: BadgeTone;
    title?: string;
    className?: string;
    children: ReactNode;
}

export default function Badge({ tone = 'neutral', title, className = '', children }: Props) {
    return (
        <span
            title={title}
            className={`inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-xs font-medium
                ${tones[tone]} ${className}`}
        >
            {children}
        </span>
    );
}
