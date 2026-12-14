import { X } from 'lucide-react';
import { Fragment, useEffect, useRef } from 'react';

import { t } from '../i18n';
import { usePaletteKeys } from '../palette/usePaletteKeys';
import IconButton from '../ui/IconButton';
import Kbd from '../ui/Kbd';

interface Shortcut {
    keys: string[];
    action: string;
}

function boardGroups(): { title: string; shortcuts: Shortcut[] }[] {
    return [
        {
            title: t('board.shortcuts.board'),
            shortcuts: [
                { keys: ['←', '↑', '→', '↓'], action: t('board.shortcuts.walk') },
                { keys: [t('board.shortcuts.enter_key')], action: t('board.shortcuts.open') },
                { keys: ['/'], action: t('board.shortcuts.search') },
                { keys: ['?'], action: t('board.shortcuts.show') },
                { keys: ['Esc'], action: t('board.shortcuts.close') },
            ],
        },
        {
            title: t('board.shortcuts.card'),
            shortcuts: [
                { keys: ['e'], action: t('board.shortcuts.quick_edit') },
                { keys: [t('board.shortcuts.space_key')], action: t('board.shortcuts.assign') },
                { keys: ['l'], action: t('board.shortcuts.labels') },
                { keys: ['d'], action: t('board.shortcuts.due') },
                { keys: ['c'], action: t('board.shortcuts.archive') },
                { keys: ['n'], action: t('board.shortcuts.new_card') },
            ],
        },
    ];
}

export default function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
    const dialog = useRef<HTMLDialogElement>(null);
    const groups = [
        {
            title: t('board.shortcuts.general'),
            shortcuts: [{ keys: usePaletteKeys(), action: t('board.shortcuts.palette') }],
        },
        ...boardGroups(),
    ];

    useEffect(() => {
        if (open && !dialog.current?.open) {
            dialog.current?.showModal();
            // Not the close button: programmatic focus shows its tooltip.
            dialog.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
        }
        if (!open && dialog.current?.open) {
            dialog.current.close();
        }
    }, [open]);

    return (
        <dialog
            ref={dialog}
            aria-labelledby="shortcuts-title"
            onClose={onClose}
            onClick={(event) => {
                if (event.target === dialog.current) {
                    onClose();
                }
            }}
            className="m-auto max-h-[88vh] w-[calc(100%-2rem)] max-w-md overflow-hidden rounded-xl border
                border-border bg-surface-overlay p-0 text-text shadow-lg backdrop:bg-surface-backdrop"
        >
            {/* The flex layout lives here: a display utility on the dialog would keep it visible when closed. */}
            <div data-autofocus tabIndex={-1} className="flex max-h-[88vh] flex-col outline-none">
                <header className="flex items-center gap-2 border-b border-border px-4 py-2.5">
                    <h2 id="shortcuts-title" className="min-w-0 flex-1 font-semibold">
                        {t('board.shortcuts.title')}
                    </h2>
                    <IconButton label={t('common.close')} size="sm" align="end" onClick={onClose}>
                        <X aria-hidden="true" className="size-4" />
                    </IconButton>
                </header>
                <div className="flex flex-col gap-5 overflow-y-auto p-4">
                    {groups.map((group) => (
                        <section key={group.title}>
                            <h3 className="mb-2 text-xs font-semibold text-text-muted">{group.title}</h3>
                            <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-sm">
                                {group.shortcuts.map((shortcut) => (
                                    <Fragment key={shortcut.action}>
                                        <dt className="text-text">{shortcut.action}</dt>
                                        <dd className="flex justify-end gap-1">
                                            {shortcut.keys.map((key) => (
                                                <Kbd key={key}>{key}</Kbd>
                                            ))}
                                        </dd>
                                    </Fragment>
                                ))}
                            </dl>
                        </section>
                    ))}
                    <p className="text-xs text-text-subtle">{t('board.shortcuts.typing')}</p>
                </div>
            </div>
        </dialog>
    );
}
