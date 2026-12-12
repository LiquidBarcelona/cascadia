import { Check } from 'lucide-react';
import { type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react';

import Popover, { type PopoverAlign, type PopoverTrigger } from './Popover';
import { compactInputClasses } from './form';

export interface PickerOption {
    key: string;
    content: ReactNode;
    /** Ticked: the option is on. Leave it out for an action, like creating a label. */
    selected?: boolean;
    choose: () => void;
}

interface Props {
    /** Names the panel and its list for screen readers. */
    label: string;
    trigger: (trigger: PopoverTrigger) => ReactNode;
    placeholder: string;
    /** The options that match the search, already filtered. */
    options: (query: string) => PickerOption[];
    empty: string;
    /** Replaces the list, e.g. with the form that creates a label. */
    children?: ReactNode;
    align?: PopoverAlign;
    onOpen?: () => void;
}

/**
 * A searchable list of options to tick, in a popover. Focus stays in the
 * search field: the arrow keys move the highlighted option and Enter ticks it,
 * the way a combobox works, so typing and choosing never fight each other.
 */
export default function SearchPicker({ label, trigger, placeholder, options, empty, children, align, onOpen }: Props) {
    const [query, setQuery] = useState('');
    const search = useRef<HTMLInputElement>(null);
    const listing = !children;
    const [active, setActive] = useState(0);
    const id = useId();

    // Back from a form that replaced the list: the focus went with the form.
    useEffect(() => {
        if (listing) {
            search.current?.focus();
        }
    }, [listing]);

    const shown = options(query.trim());
    const current = Math.min(active, shown.length - 1);
    const optionId = (index: number) => `${id}-option-${index}`;

    const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (shown.length === 0) {
            return;
        }
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const step = event.key === 'ArrowDown' ? 1 : -1;
            setActive((current + step + shown.length) % shown.length);
        } else if (event.key === 'Enter') {
            event.preventDefault();
            shown[Math.max(current, 0)].choose();
        }
    };

    return (
        <Popover
            label={label}
            trigger={trigger}
            align={align}
            width="w-72"
            onOpen={(panel) => {
                setQuery('');
                setActive(0);
                onOpen?.();
                panel.querySelector<HTMLInputElement>('input')?.focus();
            }}
        >
            {() =>
                !listing ? (
                    children
                ) : (
                    <>
                        <div className="border-b border-border p-2">
                            <input
                                ref={search}
                                // Not `search`: Chrome spends the first Escape clearing it, and the picker stays open.
                                type="text"
                                role="combobox"
                                aria-label={placeholder}
                                aria-expanded="true"
                                aria-controls={`${id}-list`}
                                aria-autocomplete="list"
                                aria-activedescendant={current >= 0 ? optionId(current) : undefined}
                                placeholder={placeholder}
                                value={query}
                                onChange={(event) => {
                                    setQuery(event.target.value);
                                    setActive(0);
                                }}
                                onKeyDown={onKeyDown}
                                className={`${compactInputClasses} w-full`}
                            />
                        </div>
                        <ul
                            id={`${id}-list`}
                            role="listbox"
                            aria-label={label}
                            aria-multiselectable="true"
                            className="max-h-64 overflow-y-auto py-1"
                        >
                            {shown.map((option, index) => (
                                <li
                                    key={option.key}
                                    id={optionId(index)}
                                    role="option"
                                    aria-selected={option.selected ?? false}
                                    // Keep the focus in the search field, where the keys work.
                                    onMouseDown={(event) => event.preventDefault()}
                                    onMouseMove={() => setActive(index)}
                                    onClick={() => option.choose()}
                                    className={`flex cursor-pointer items-center gap-2 px-3 py-1.5 text-sm text-text
                                        ${index === current ? 'bg-surface-hover' : ''}`}
                                >
                                    <span className="flex min-w-0 flex-1 items-center gap-2">{option.content}</span>
                                    {option.selected && (
                                        <Check aria-hidden="true" className="size-4 shrink-0 text-accent-text" />
                                    )}
                                </li>
                            ))}
                        </ul>
                        {shown.length === 0 && <p className="px-3 pt-1 pb-3 text-sm text-text-muted">{empty}</p>}
                    </>
                )
            }
        </Popover>
    );
}

/** Case- and accent-insensitive match, so «jose» finds «José». */
export function matches(text: string, query: string): boolean {
    return fold(text).includes(fold(query));
}

export function fold(text: string): string {
    return text
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .toLowerCase();
}
