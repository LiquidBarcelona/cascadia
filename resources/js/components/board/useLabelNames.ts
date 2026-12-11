import { usePage } from '@inertiajs/react';
import { useCallback, useSyncExternalStore } from 'react';

import type { SharedProps } from '../../types';

/**
 * Whether card tiles spell out their label names or show bare colour bars. It
 * is one density switch for every card on every board, so all tiles share one
 * store and flip together. It lives in localStorage, per user; the server
 * render has no storage and always draws bars.
 */
export default function useLabelNames() {
    const userId = usePage<SharedProps>().props.auth.user?.id ?? 'guest';
    const key = `cascadia:label-names:${userId}`;
    const shown = useSyncExternalStore(
        subscribe,
        () => read(key),
        () => false,
    );

    const toggle = useCallback(() => {
        write(key, !read(key));
        listeners.forEach((listener) => listener());
    }, [key]);

    return { shown, toggle };
}

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
    listeners.add(listener);
    // Another tab flipping the switch shows up here too.
    window.addEventListener('storage', listener);

    return () => {
        listeners.delete(listener);
        window.removeEventListener('storage', listener);
    };
}

function read(key: string): boolean {
    try {
        return localStorage.getItem(key) === '1';
    } catch {
        return false;
    }
}

function write(key: string, shown: boolean) {
    try {
        if (shown) {
            localStorage.setItem(key, '1');
        } else {
            localStorage.removeItem(key);
        }
    } catch {
        // Storage can be full or blocked (private mode): the tiles simply keep their bars.
    }
}
