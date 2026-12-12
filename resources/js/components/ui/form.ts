/**
 * The shared look of form controls. The focus ring is global (see `app.css`).
 *
 * None of these set a width: a caller adds `w-full` or `flex-1` where it wants
 * one. Two utilities for the same property in one class list race each other in
 * the stylesheet, so the base must stay out of the way.
 */
export const inputClasses =
    'rounded-md border border-border bg-surface-raised px-2.5 py-1.5 text-sm text-text ' +
    'transition-colors placeholder:text-text-subtle hover:border-border-strong disabled:opacity-50';

/** The same control, sized for a dense row: a column header, a card panel. */
export const compactInputClasses =
    'rounded-md border border-border bg-surface-raised px-2 py-1 text-sm text-text ' +
    'transition-colors placeholder:text-text-subtle hover:border-border-strong disabled:opacity-50';

/** The same control, sized for a heading edited in place: a card title. */
export const headingInputClasses =
    'rounded-md border border-border bg-surface-raised px-2 py-1 text-lg font-semibold tracking-tight text-text ' +
    'transition-colors placeholder:text-text-subtle hover:border-border-strong disabled:opacity-50';

export const labelClasses = 'text-sm font-medium text-text';

export const errorClasses = 'text-sm text-danger-text';

/** A native `<progress>` drawn as a slim bar. */
export function progressClasses(tone: 'accent' | 'success'): string {
    const fill =
        tone === 'success'
            ? '[&::-webkit-progress-value]:bg-success [&::-moz-progress-bar]:bg-success'
            : '[&::-webkit-progress-value]:bg-accent [&::-moz-progress-bar]:bg-accent';

    return (
        'h-1.5 w-full appearance-none overflow-hidden rounded-full border-0 bg-border ' +
        '[&::-webkit-progress-bar]:bg-border [&::-webkit-progress-value]:rounded-full ' +
        `[&::-webkit-progress-value]:transition-[width] ${fill}`
    );
}
