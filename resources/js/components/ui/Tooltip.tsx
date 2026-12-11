import type { ReactNode } from 'react';

export type TooltipPlacement = 'top' | 'bottom';
/** Which edge of the bubble lines up with the trigger. Use `start`/`end` near a container's edge. */
export type TooltipAlign = 'center' | 'start' | 'end';

const placements: Record<TooltipPlacement, string> = {
    top: 'bottom-full mb-1.5',
    bottom: 'top-full mt-1.5',
};

const alignments: Record<TooltipAlign, string> = {
    center: 'left-1/2 -translate-x-1/2',
    start: 'left-0',
    end: 'right-0',
};

interface Props {
    /** The same words as the trigger's accessible name: the bubble itself is hidden from readers. */
    label: string;
    placement?: TooltipPlacement;
    align?: TooltipAlign;
    /**
     * Goes on the wrapper, which is what the layout sees. Never `position`: the
     * wrapper is `relative` so the bubble can hang off it. Place a positioned
     * element around the tooltip instead.
     */
    className?: string;
    children: ReactNode;
}

/**
 * A hover and keyboard-focus hint. The bubble is decorative — whatever it wraps
 * must carry the name itself, so nothing is announced twice.
 */
export default function Tooltip({ label, placement = 'bottom', align = 'center', className = '', children }: Props) {
    return (
        <span className={`group relative inline-flex ${className}`}>
            {children}
            <span
                aria-hidden="true"
                className={`pointer-events-none absolute z-50 hidden w-max max-w-56 rounded-md bg-text px-1.5 py-1 text-xs
                    font-medium text-surface-raised opacity-0 shadow-md transition-opacity
                    group-hover:opacity-100 group-has-[:focus-visible]:opacity-100 group-has-[[aria-expanded='true']]:invisible sm:block
                    ${placements[placement]} ${alignments[align]}`}
            >
                {label}
            </span>
        </span>
    );
}
