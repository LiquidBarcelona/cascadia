import type { ReactNode } from 'react';

/** A keyboard key, for shortcut hints. */
export default function Kbd({ children }: { children: ReactNode }) {
    return (
        <kbd
            className="inline-flex h-5 min-w-5 items-center justify-center rounded-sm border border-border
                bg-surface-sunken px-1 font-sans text-[0.6875rem] font-medium text-text-muted"
        >
            {children}
        </kbd>
    );
}
