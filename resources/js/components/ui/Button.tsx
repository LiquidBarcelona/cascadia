import type { ButtonHTMLAttributes } from 'react';

import Spinner from './Spinner';

export type ButtonVariant = 'primary' | 'secondary' | 'accent' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md';

const variants: Record<ButtonVariant, string> = {
    primary: 'bg-accent text-text-on-accent hover:bg-accent-hover',
    secondary: 'border border-border bg-surface-raised text-text hover:bg-surface-hover hover:border-border-strong',
    accent: 'border border-accent-border bg-accent-soft text-accent-text hover:border-accent',
    ghost: 'text-text-muted hover:bg-surface-hover hover:text-text',
    danger: 'border border-danger-border bg-surface-raised text-danger-text hover:bg-danger-soft',
};

const sizes: Record<ButtonSize, string> = {
    sm: 'h-7 gap-1.5 px-2.5 text-sm',
    md: 'h-8 gap-2 px-3 text-sm',
};

// On a phone every button keeps a 44px touch target; `min-h` leaves the `h-*` of the size alone.
const base =
    'inline-flex shrink-0 cursor-pointer items-center justify-center rounded-md font-medium whitespace-nowrap ' +
    'transition-colors disabled:pointer-events-none disabled:opacity-50 max-sm:min-h-11';

export interface ButtonStyle {
    variant?: ButtonVariant;
    size?: ButtonSize;
    className?: string;
}

/**
 * The button look on its own, for the elements that cannot be a `Button`:
 * Inertia's `Link`, a `<summary>`, a `<label>`.
 */
export function buttonClasses({ variant = 'secondary', size = 'md', className = '' }: ButtonStyle = {}): string {
    return `${base} ${variants[variant]} ${sizes[size]} ${className}`.trim();
}

interface Props extends ButtonHTMLAttributes<HTMLButtonElement>, ButtonStyle {
    /** Puts a spinner before the label and blocks further clicks. */
    loading?: boolean;
}

export default function Button({ variant, size, className, loading = false, children, ...button }: Props) {
    return (
        <button
            type="button"
            {...button}
            disabled={button.disabled || loading}
            aria-busy={loading || undefined}
            className={buttonClasses({ variant, size, className })}
        >
            {/* No spinner label: `aria-busy` says it, and the button already has its own name. */}
            {loading && <Spinner />}
            {children}
        </button>
    );
}
