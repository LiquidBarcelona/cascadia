import { usePage } from '@inertiajs/react';
import { useCallback, useEffect, useState } from 'react';

import type { SharedProps } from '../../types';

/**
 * Which columns this user has folded on this board. It is a view preference,
 * so it lives in localStorage, per user and board, and never reaches the
 * server. It is read after mounting: the server render has no storage.
 */
export default function useCollapsedColumns(boardId: number) {
    const userId = usePage<SharedProps>().props.auth.user?.id ?? 'guest';
    const key = `cascadia:collapsed-columns:${userId}:${boardId}`;
    const [collapsed, setCollapsed] = useState<number[]>([]);

    useEffect(() => {
        setCollapsed(read(key));
    }, [key]);

    const toggle = useCallback(
        (columnId: number) => {
            setCollapsed((current) => {
                const next = current.includes(columnId)
                    ? current.filter((id) => id !== columnId)
                    : [...current, columnId];
                write(key, next);
                return next;
            });
        },
        [key],
    );

    return { isCollapsed: (columnId: number) => collapsed.includes(columnId), toggle };
}

function read(key: string): number[] {
    try {
        const stored: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
        return Array.isArray(stored) ? stored.filter((id): id is number => typeof id === 'number') : [];
    } catch {
        return [];
    }
}

function write(key: string, ids: number[]) {
    try {
        if (ids.length === 0) {
            localStorage.removeItem(key);
        } else {
            localStorage.setItem(key, JSON.stringify(ids));
        }
    } catch {
        // Storage can be full or blocked (private mode): the column still folds for this visit.
    }
}
