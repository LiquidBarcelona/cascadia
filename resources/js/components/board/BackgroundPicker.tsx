import { Check } from 'lucide-react';

import type { BoardBackground } from '../../types';
import { t } from '../i18n';
import { backgroundOf, gradientBackgrounds, neutralBackground, solidBackgrounds } from './backgrounds';

interface Props {
    value: BoardBackground;
    onChange: (background: BoardBackground) => void;
    disabled?: boolean;
}

/**
 * The board background as a set of native radio buttons drawn as swatches, so
 * arrow keys move through them and every change can be previewed at once.
 */
export default function BackgroundPicker({ value, onChange, disabled = false }: Props) {
    const groups = [
        { legend: t('board.background.colours'), options: [neutralBackground, ...solidBackgrounds] },
        { legend: t('board.background.gradients'), options: gradientBackgrounds },
    ];

    return (
        <fieldset disabled={disabled} className="flex flex-col gap-3">
            <legend className="sr-only">{t('board.background.legend')}</legend>
            {groups.map((group) => (
                <div key={group.legend}>
                    <p className="mb-1.5 text-xs font-medium text-text-muted">{group.legend}</p>
                    <div className="grid grid-cols-6 gap-1.5">
                        {group.options.map((option) => (
                            <label
                                key={option.value}
                                title={t(option.label)}
                                className="group/swatch relative cursor-pointer"
                            >
                                <input
                                    type="radio"
                                    name="background"
                                    value={option.value}
                                    checked={value === option.value}
                                    onChange={() => onChange(option.value)}
                                    className="peer sr-only"
                                />
                                <span className="sr-only">{t(option.label)}</span>
                                <span
                                    aria-hidden="true"
                                    style={{ background: backgroundOf(option.value) }}
                                    className="flex h-9 items-center justify-center rounded-md border border-border
                                        transition-shadow peer-checked:ring-2 peer-checked:ring-accent peer-checked:ring-offset-1
                                        peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2
                                        peer-focus-visible:outline-accent"
                                >
                                    <Check
                                        className="size-4 rounded-full bg-surface-raised p-0.5 text-text opacity-0
                                            group-has-checked/swatch:opacity-100"
                                    />
                                </span>
                            </label>
                        ))}
                    </div>
                </div>
            ))}
        </fieldset>
    );
}
