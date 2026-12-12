export type RecentItem =
    | { type: 'board'; id: number; name: string }
    | { type: 'card'; id: number; name: string; board: string };

const LIMIT = 8;

/** Boards and cards this user opened last, newest first, kept in this browser only. */
export function readRecent(userId: number): RecentItem[] {
    try {
        const items: unknown = JSON.parse(localStorage.getItem(keyOf(userId)) ?? '[]');

        return Array.isArray(items) ? (items as RecentItem[]) : [];
    } catch {
        return [];
    }
}

export function remember(userId: number, item: RecentItem) {
    const others = readRecent(userId).filter((recent) => recent.type !== item.type || recent.id !== item.id);
    try {
        localStorage.setItem(keyOf(userId), JSON.stringify([item, ...others].slice(0, LIMIT)));
    } catch {
        // Storage can be full or blocked (private mode): the palette just shows no recent items.
    }
}

function keyOf(userId: number) {
    return `cascadia:recent:${userId}`;
}
