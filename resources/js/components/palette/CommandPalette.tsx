import { router, usePage } from '@inertiajs/react';
import { CheckSquare, Clock, Keyboard, LayoutGrid, type LucideIcon, Plus, Search, SquareKanban } from 'lucide-react';
import { type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react';

import type { Board, Card, SharedProps, User, Workspace } from '../../types';
import ShortcutsDialog from '../board/ShortcutsDialog';
import { t } from '../i18n';
import { nextChoice, useTheme } from '../theme';
import Kbd from '../ui/Kbd';
import { fold, matches } from '../ui/SearchPicker';
import Spinner from '../ui/Spinner';
import Tooltip from '../ui/Tooltip';
import { type RecentItem, readRecent, remember } from './recentItems';
import { usePaletteKeys } from './usePaletteKeys';

interface Results {
    boards: { id: number; name: string; workspace: string }[];
    cards: { id: number; title: string; board: { id: number; name: string } }[];
}

interface Option {
    key: string;
    icon: LucideIcon;
    text: string;
    /** Shown after the text, e.g. the board a card is on. */
    hint?: string;
    run: () => void;
}

interface Section {
    title: string;
    options: Option[];
}

/**
 * Cmd/Ctrl+K from any logged-in page: jump to a board or card, or run a
 * common action. Also records the boards and cards the user opens, which it
 * offers before anything is typed.
 */
export default function CommandPalette({ user }: { user: User }) {
    const [open, setOpen] = useState(false);
    const [shortcuts, setShortcuts] = useState(false);
    const theme = useTheme();
    const followingTheme = nextChoice(theme.choice);
    const dialog = useRef<HTMLDialogElement>(null);
    const { component, props } = usePage<SharedProps & { board?: Board; card?: Card | null; workspace?: Workspace }>();
    const { workspace } = props;
    const keys = usePaletteKeys();

    const board = component === 'boards/Show' ? props.board : undefined;
    const boardId = board?.id;
    const boardName = board?.name;
    const cardId = board ? props.card?.id : undefined;
    const cardTitle = board ? props.card?.title : undefined;
    useEffect(() => {
        if (boardId === undefined || boardName === undefined) {
            return;
        }
        remember(user.id, { type: 'board', id: boardId, name: boardName });
        if (cardId !== undefined && cardTitle !== undefined) {
            remember(user.id, { type: 'card', id: cardId, name: cardTitle, board: boardName });
        }
    }, [user.id, boardId, boardName, cardId, cardTitle]);

    useEffect(() => {
        const onKeyDown = (event: globalThis.KeyboardEvent) => {
            if (
                (event.metaKey || event.ctrlKey) &&
                !event.altKey &&
                !event.shiftKey &&
                event.key.toLowerCase() === 'k'
            ) {
                event.preventDefault();
                setOpen((open) => !open);
            }
        };
        window.addEventListener('keydown', onKeyDown);

        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    useEffect(() => {
        if (open && !dialog.current?.open) {
            dialog.current?.showModal();
            dialog.current?.querySelector('input')?.focus();
        }
        if (!open && dialog.current?.open) {
            dialog.current.close();
        }
    }, [open]);

    const actions: Option[] = [
        {
            key: 'my-tasks',
            icon: CheckSquare,
            text: t('palette.actions.my_tasks'),
            run: () => router.visit('/my-tasks'),
        },
        {
            key: 'new-board',
            icon: Plus,
            text: t('palette.actions.new_board'),
            hint: workspace
                ? t('palette.actions.new_board_in', { workspace: workspace.name })
                : t('palette.actions.pick_workspace'),
            run: () => router.visit(workspace ? `/workspaces/${workspace.id}/boards/create` : '/'),
        },
        {
            key: 'new-workspace',
            icon: Plus,
            text: t('palette.actions.new_workspace'),
            run: () => router.visit('/workspaces/create'),
        },
        {
            key: 'theme',
            icon: followingTheme.icon,
            text: t('palette.actions.theme'),
            hint: t('palette.actions.theme_hint', { theme: t(followingTheme.label).toLowerCase() }),
            run: () => theme.choose(followingTheme.value),
        },
        { key: 'shortcuts', icon: Keyboard, text: t('palette.actions.shortcuts'), run: () => setShortcuts(true) },
    ];

    return (
        <>
            <Tooltip label={t('palette.trigger.tooltip', { keys: keys.join(' ') })}>
                <button
                    type="button"
                    onClick={() => setOpen(true)}
                    aria-keyshortcuts={keys[0] === '⌘' ? 'Meta+K' : 'Control+K'}
                    className="flex h-8 cursor-pointer items-center gap-2 rounded-md border border-border bg-surface
                        px-2 max-sm:min-h-11 max-sm:min-w-11 max-sm:justify-center text-sm text-text-subtle transition-colors hover:border-border-strong hover:text-text"
                >
                    <Search aria-hidden="true" className="size-4" />
                    {/* Named by its own text, not an `aria-label`: a voice control then hears the word it can read. */}
                    <span className="max-md:sr-only">{t('palette.trigger.label')}</span>
                    <span className="sr-only">{t('palette.trigger.description')}</span>
                    <span aria-hidden="true" className="hidden gap-0.5 md:flex">
                        {keys.map((key) => (
                            <Kbd key={key}>{key}</Kbd>
                        ))}
                    </span>
                </button>
            </Tooltip>

            <dialog
                ref={dialog}
                aria-label={t('palette.dialog')}
                onClose={() => setOpen(false)}
                onClick={(event) => {
                    if (event.target === dialog.current) {
                        setOpen(false);
                    }
                }}
                className="mx-auto mt-[12vh] w-[calc(100%-2rem)] max-w-xl overflow-hidden rounded-xl border
                    border-border bg-surface-overlay p-0 text-text shadow-lg backdrop:bg-surface-backdrop"
            >
                {open && (
                    <Palette
                        userId={user.id}
                        actions={actions}
                        onRun={(option) => {
                            setOpen(false);
                            option.run();
                        }}
                    />
                )}
            </dialog>

            <ShortcutsDialog open={shortcuts} onClose={() => setShortcuts(false)} />
        </>
    );
}

function Palette({ userId, actions, onRun }: { userId: number; actions: Option[]; onRun: (option: Option) => void }) {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<Results | null>(null);
    const [loading, setLoading] = useState(false);
    const [active, setActive] = useState(0);
    const [recent] = useState(() => readRecent(userId));
    const list = useRef<HTMLDivElement>(null);
    const id = useId();
    const q = query.trim();

    useEffect(() => {
        if (!q) {
            setResults(null);
            setLoading(false);

            return;
        }
        setLoading(true);
        const request = new AbortController();
        const timer = setTimeout(() => {
            fetch(`/search?q=${encodeURIComponent(q)}`, {
                headers: { Accept: 'application/json' },
                signal: request.signal,
            })
                .then((response) => (response.ok ? (response.json() as Promise<Results>) : null))
                .then((found) => {
                    setResults(found);
                    setLoading(false);
                })
                .catch(() => {
                    if (!request.signal.aborted) {
                        setLoading(false);
                    }
                });
        }, 150);

        return () => {
            clearTimeout(timer);
            request.abort();
        };
    }, [q]);

    const sections: Section[] = (
        q
            ? [
                  {
                      title: t('palette.sections.boards'),
                      options: (results?.boards ?? []).map((board) => ({
                          key: `board-${board.id}`,
                          icon: SquareKanban,
                          text: board.name,
                          hint: board.workspace,
                          run: () => router.visit(`/boards/${board.id}`),
                      })),
                  },
                  {
                      title: t('palette.sections.cards'),
                      options: (results?.cards ?? []).map((card) => ({
                          key: `card-${card.id}`,
                          icon: LayoutGrid,
                          text: card.title,
                          hint: card.board.name,
                          run: () => router.visit(`/cards/${card.id}`),
                      })),
                  },
                  {
                      title: t('palette.sections.actions'),
                      options: actions.filter((action) => matches(action.text, q)),
                  },
              ]
            : [
                  { title: t('palette.sections.recent'), options: recent.map(recentOption) },
                  { title: t('palette.sections.actions'), options: actions },
              ]
    ).filter((section) => section.options.length > 0);

    const options = sections.flatMap((section) => section.options);
    const current = Math.min(active, options.length - 1);
    const optionId = (index: number) => `${id}-option-${index}`;

    useEffect(() => {
        list.current?.querySelector(`[data-index="${current}"]`)?.scrollIntoView({ block: 'nearest' });
    }, [current]);

    const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (options.length === 0) {
            return;
        }
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const step = event.key === 'ArrowDown' ? 1 : -1;
            setActive((current + step + options.length) % options.length);
        } else if (event.key === 'Enter') {
            event.preventDefault();
            onRun(options[Math.max(current, 0)]);
        }
    };

    let index = -1;

    return (
        <div className="flex max-h-[70vh] flex-col">
            <div className="flex items-center gap-2 border-b border-border px-3">
                <Search aria-hidden="true" className="size-4 shrink-0 text-text-subtle" />
                <input
                    // Not `search`: Chrome spends the first Escape clearing it, and the palette stays open.
                    type="text"
                    role="combobox"
                    aria-label={t('palette.input.label')}
                    aria-expanded="true"
                    aria-controls={`${id}-list`}
                    aria-autocomplete="list"
                    aria-activedescendant={current >= 0 ? optionId(current) : undefined}
                    placeholder={t('palette.input.placeholder')}
                    value={query}
                    onChange={(event) => {
                        setQuery(event.target.value);
                        setActive(0);
                    }}
                    onKeyDown={onKeyDown}
                    className="h-12 min-w-0 flex-1 bg-transparent text-base text-text outline-none
                        placeholder:text-text-subtle"
                />
                {loading && <Spinner label={t('palette.searching')} className="size-4 text-text-subtle" />}
            </div>

            <div
                ref={list}
                id={`${id}-list`}
                role="listbox"
                aria-label={t('palette.results')}
                className="overflow-y-auto py-1"
            >
                {sections.map((section, sectionIndex) => (
                    <div
                        key={section.title}
                        role="group"
                        aria-labelledby={`${id}-section-${sectionIndex}`}
                        className="py-1"
                    >
                        <div
                            id={`${id}-section-${sectionIndex}`}
                            role="presentation"
                            className="px-3 pt-1 pb-1 text-xs font-semibold text-text-muted"
                        >
                            {section.title}
                        </div>
                        {section.options.map((option) => {
                            index += 1;
                            const at = index;
                            const Icon = option.icon;

                            return (
                                <div
                                    key={option.key}
                                    id={optionId(at)}
                                    data-index={at}
                                    role="option"
                                    aria-selected={at === current}
                                    // Keep the focus in the search field, where the keys work.
                                    onMouseDown={(event) => event.preventDefault()}
                                    onMouseMove={() => setActive(at)}
                                    onClick={() => onRun(option)}
                                    className={`flex cursor-pointer items-center gap-2.5 px-3 py-2 text-sm
                                        ${at === current ? 'bg-surface-hover' : ''}`}
                                >
                                    <Icon aria-hidden="true" className="size-4 shrink-0 text-text-subtle" />
                                    <span className="min-w-0 truncate">{highlight(option.text, q)}</span>
                                    {option.hint && (
                                        <span className="ml-auto shrink-0 truncate pl-2 text-xs text-text-subtle">
                                            {option.hint}
                                        </span>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                ))}
            </div>

            {options.length === 0 && (
                <p role="status" className="px-3 pt-2 pb-4 text-sm text-text-muted">
                    {loading ? t('palette.searching_ellipsis') : t('palette.no_results')}
                </p>
            )}

            <footer className="flex items-center gap-3 border-t border-border px-3 py-2 text-xs text-text-subtle">
                <span className="flex items-center gap-1">
                    <Kbd>↑</Kbd>
                    <Kbd>↓</Kbd> {t('palette.footer.move')}
                </span>
                <span className="flex items-center gap-1">
                    <Kbd>{t('palette.footer.enter_key')}</Kbd> {t('palette.footer.open')}
                </span>
                <span className="flex items-center gap-1">
                    <Kbd>Esc</Kbd> {t('palette.footer.close')}
                </span>
            </footer>
        </div>
    );
}

function recentOption(item: RecentItem): Option {
    return item.type === 'board'
        ? {
              key: `board-${item.id}`,
              icon: Clock,
              text: item.name,
              hint: t('palette.board_hint'),
              run: () => router.visit(`/boards/${item.id}`),
          }
        : {
              key: `card-${item.id}`,
              icon: Clock,
              text: item.name,
              hint: item.board,
              run: () => router.visit(`/cards/${item.id}`),
          };
}

/** Marks the first case- and accent-insensitive match of `query` in `text`. */
function highlight(text: string, query: string): ReactNode {
    const needle = fold(query);
    if (!needle) {
        return text;
    }
    // Fold character by character to map a match in the folded text back onto the original.
    const characters = Array.from(new Intl.Segmenter().segment(text), ({ segment }) => segment);
    const starts: number[] = [];
    let folded = '';
    for (const character of characters) {
        starts.push(folded.length);
        folded += fold(character);
    }
    const at = folded.indexOf(needle);
    if (at < 0) {
        return text;
    }
    const from = starts.findLastIndex((start) => start <= at);
    const end = starts.findIndex((start) => start >= at + needle.length);
    const to = end < 0 ? characters.length : end;

    return (
        <>
            {characters.slice(0, from).join('')}
            <mark className="rounded-sm bg-accent-soft font-medium text-accent-text">
                {characters.slice(from, to).join('')}
            </mark>
            {characters.slice(to).join('')}
        </>
    );
}
