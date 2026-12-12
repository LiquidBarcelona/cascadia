import { X } from 'lucide-react';
import { Fragment, useEffect, useRef } from 'react';

import { usePaletteKeys } from '../palette/CommandPalette';
import IconButton from '../ui/IconButton';
import Kbd from '../ui/Kbd';

interface Shortcut {
    keys: string[];
    action: string;
}

const boardGroups: { title: string; shortcuts: Shortcut[] }[] = [
    {
        title: 'Tablero',
        shortcuts: [
            { keys: ['←', '↑', '→', '↓'], action: 'Moverse entre tarjetas y columnas' },
            { keys: ['Intro'], action: 'Abrir la tarjeta enfocada' },
            { keys: ['/'], action: 'Buscar tarjetas' },
            { keys: ['?'], action: 'Mostrar estos atajos' },
            { keys: ['Esc'], action: 'Cerrar un diálogo o un menú' },
        ],
    },
    {
        title: 'Tarjeta enfocada o bajo el ratón',
        shortcuts: [
            { keys: ['e'], action: 'Edición rápida' },
            { keys: ['Espacio'], action: 'Asignarme o quitarme' },
            { keys: ['l'], action: 'Etiquetas' },
            { keys: ['d'], action: 'Fecha de vencimiento' },
            { keys: ['c'], action: 'Archivar' },
            { keys: ['n'], action: 'Nueva tarjeta en su columna' },
        ],
    },
];

export default function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
    const dialog = useRef<HTMLDialogElement>(null);
    const groups = [
        {
            title: 'General',
            shortcuts: [{ keys: usePaletteKeys(), action: 'Buscar tableros, tarjetas y acciones' }],
        },
        ...boardGroups,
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
                        Atajos de teclado
                    </h2>
                    <IconButton label="Cerrar" size="sm" align="end" onClick={onClose}>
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
                    <p className="text-xs text-text-subtle">
                        Los atajos no se activan mientras escribes en un campo de texto.
                    </p>
                </div>
            </div>
        </dialog>
    );
}
