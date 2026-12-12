import type { CSSProperties } from 'react';

import type { BoardBackground } from '../../types';

interface BackgroundOption {
    value: BoardBackground;
    label: string;
}

/** The curated set, in the order the pickers show it; the server's `BoardBackground` holds the same names. */
export const solidBackgrounds: BackgroundOption[] = [
    { value: 'blue', label: 'Azul' },
    { value: 'sky', label: 'Celeste' },
    { value: 'teal', label: 'Turquesa' },
    { value: 'green', label: 'Verde' },
    { value: 'lime', label: 'Lima' },
    { value: 'yellow', label: 'Amarillo' },
    { value: 'orange', label: 'Naranja' },
    { value: 'red', label: 'Rojo' },
    { value: 'pink', label: 'Rosa' },
    { value: 'purple', label: 'Morado' },
];

export const gradientBackgrounds: BackgroundOption[] = [
    { value: 'dawn', label: 'Amanecer' },
    { value: 'ocean', label: 'Océano' },
    { value: 'meadow', label: 'Pradera' },
    { value: 'dusk', label: 'Crepúsculo' },
    { value: 'peach', label: 'Melocotón' },
    { value: 'lagoon', label: 'Laguna' },
];

export const neutralBackground: BackgroundOption = { value: 'neutral', label: 'Neutro' };

/** A CSS `background` value; the colours themselves are tokens in `app.css`. */
export function backgroundOf(background: BoardBackground): string {
    return `var(--board-${background})`;
}

/**
 * How a board's colour is painted where a small shape stands for the board: the
 * band of a tile, the dot of a task row. A board with no colour of its own takes
 * the sunken surface rather than its `--board-neutral`, which is the page's own:
 * a deliberate blank, never a hole where a colour failed to load.
 */
export function swatchOf(background: BoardBackground | undefined): {
    className: string;
    style: CSSProperties | undefined;
} {
    if (background === undefined || background === 'neutral') {
        return { className: 'bg-surface-sunken', style: undefined };
    }

    return { className: '', style: { background: backgroundOf(background) } };
}
