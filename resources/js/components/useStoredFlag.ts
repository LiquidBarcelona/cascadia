import { usePage } from '@inertiajs/react';
import { useCallback, useSyncExternalStore } from 'react';

import type { SharedProps } from '../types';

/**
 * A per-user on/off preference kept in localStorage under
 * `cascadia:{name}:{userId}`. Every component reading the same flag shares one
 * store and flips together, in this tab and in others. The server render has
 * no storage and always sees it off.
 */
export default function useStoredFlag(name: string) {
    const userId = usePage<SharedProps>().props.auth.user?.id ?? 'guest';
    const key = `cascadia:${name}:${userId}`;
    const on = useSyncExternalStore(
        subscribe,
        () => read(key),
        () => false,
    );

    const toggle = useCallback(() => {
        write(key, !read(key));
        listeners.forEach((listener) => listener());
    }, [key]);

    return { on, toggle };
}

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
    listeners.add(listener);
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

function write(key: string, on: boolean) {
    try {
        if (on) {
            localStorage.setItem(key, '1');
        } else {
            localStorage.removeItem(key);
        }
    } catch {
        // Storage can be full or blocked (private mode): the preference simply stays off.
    }
}
