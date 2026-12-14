import type { CSSProperties } from 'react';

import type { BoardBackground } from '../../types';
import type { TranslationKey } from '../i18n';

interface BackgroundOption {
    value: BoardBackground;
    label: TranslationKey;
}

/** The curated set, in the order the pickers show it; the server's `BoardBackground` holds the same names. */
export const solidBackgrounds: BackgroundOption[] = [
    { value: 'blue', label: 'board.background.names.blue' },
    { value: 'sky', label: 'board.background.names.sky' },
    { value: 'teal', label: 'board.background.names.teal' },
    { value: 'green', label: 'board.background.names.green' },
    { value: 'lime', label: 'board.background.names.lime' },
    { value: 'yellow', label: 'board.background.names.yellow' },
    { value: 'orange', label: 'board.background.names.orange' },
    { value: 'red', label: 'board.background.names.red' },
    { value: 'pink', label: 'board.background.names.pink' },
    { value: 'purple', label: 'board.background.names.purple' },
];

export const gradientBackgrounds: BackgroundOption[] = [
    { value: 'dawn', label: 'board.background.names.dawn' },
    { value: 'ocean', label: 'board.background.names.ocean' },
    { value: 'meadow', label: 'board.background.names.meadow' },
    { value: 'dusk', label: 'board.background.names.dusk' },
    { value: 'peach', label: 'board.background.names.peach' },
    { value: 'lagoon', label: 'board.background.names.lagoon' },
];

export const neutralBackground: BackgroundOption = { value: 'neutral', label: 'board.background.names.neutral' };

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
