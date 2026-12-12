import type { ButtonHTMLAttributes, ReactNode } from 'react';

import type { ButtonVariant } from './Button';
import Tooltip, { type TooltipAlign, type TooltipPlacement } from './Tooltip';

export type IconButtonSize = 'sm' | 'md';

const variants: Record<ButtonVariant, string> = {
    primary: 'bg-accent text-text-on-accent hover:bg-accent-hover',
    secondary: 'border border-border bg-surface-raised text-text hover:bg-surface-hover hover:border-border-strong',
    accent: 'border border-accent-border bg-accent-soft text-accent-text hover:border-accent',
    ghost: 'text-text-subtle hover:bg-surface-hover hover:text-text',
    danger: 'text-text-subtle hover:bg-danger-soft hover:text-danger-text',
};

const sizes: Record<IconButtonSize, string> = {
    sm: 'size-6',
    md: 'size-8',
};

export interface IconButtonStyle {
    variant?: ButtonVariant;
    size?: IconButtonSize;
    className?: string;
}

const base =
    'inline-flex shrink-0 cursor-pointer items-center justify-center rounded-md transition-colors ' +
    'disabled:pointer-events-none disabled:opacity-30 max-sm:min-h-11 max-sm:min-w-11';

/** The icon-button look for the elements that cannot be an `IconButton`: Inertia's `Link`, a `<summary>`. */
export function iconButtonClasses({ variant = 'ghost', size = 'md', className = '' }: IconButtonStyle = {}): string {
    return `${base} ${variants[variant]} ${sizes[size]} ${className}`.trim();
}

interface Props extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'>, IconButtonStyle {
    /** Required: it is both the accessible name and the tooltip. */
    label: string;
    placement?: TooltipPlacement;
    align?: TooltipAlign;
    children: ReactNode;
}

export default function IconButton({ label, placement, align, variant, size, className, children, ...button }: Props) {
    return (
        <Tooltip label={label} placement={placement} align={align}>
            <button
                type="button"
                {...button}
                aria-label={label}
                className={iconButtonClasses({ variant, size, className })}
            >
                {children}
            </button>
        </Tooltip>
    );
}
