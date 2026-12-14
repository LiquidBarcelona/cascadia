import { type LucideIcon, Monitor, Moon, Sun } from 'lucide-react';
import { useCallback, useSyncExternalStore } from 'react';

import type { TranslationKey } from './i18n';

/** What the person picked; `system` follows the operating system and changes with it. */
export type ThemeChoice = 'system' | 'light' | 'dark';

export const themeChoices: { value: ThemeChoice; label: TranslationKey; icon: LucideIcon }[] = [
    { value: 'system', label: 'layout.theme.system', icon: Monitor },
    { value: 'light', label: 'layout.theme.light', icon: Sun },
    { value: 'dark', label: 'layout.theme.dark', icon: Moon },
];

/*
 * One choice per browser, not per user: the inline script in `views/app.html`
 * reads this same key before the first paint, when nobody is known yet.
 */
const key = 'cascadia:theme';
const darkQuery = '(prefers-color-scheme: dark)';

/**
 * The theme choice and a setter. Every reader shares one store, so the menu,
 * the command palette and other tabs flip together. The server render has no
 * storage and sees `system`.
 */
export function useTheme() {
    const choice = useSyncExternalStore(subscribe, read, () => 'system' as const);
    const choose = useCallback((next: ThemeChoice) => {
        write(next);
        apply();
        listeners.forEach((listener) => listener());
    }, []);

    return { choice, choose };
}

/** The option after this one, for a single "Cambiar tema" action that cycles. */
export function nextChoice(choice: ThemeChoice) {
    const index = themeChoices.findIndex((option) => option.value === choice);

    return themeChoices[(index + 1) % themeChoices.length];
}

const listeners = new Set<() => void>();
/** The last choice made here, for when storage is blocked and cannot remember it. */
let fallback: ThemeChoice = 'system';

function subscribe(listener: () => void) {
    listeners.add(listener);
    const changed = () => {
        apply();
        listener();
    };
    window.addEventListener('storage', changed);
    const system = matchMedia(darkQuery);
    system.addEventListener('change', changed);

    return () => {
        listeners.delete(listener);
        window.removeEventListener('storage', changed);
        system.removeEventListener('change', changed);
    };
}

function read(): ThemeChoice {
    try {
        const stored = localStorage.getItem(key);

        return stored === 'light' || stored === 'dark' ? stored : 'system';
    } catch {
        return fallback;
    }
}

function write(choice: ThemeChoice) {
    fallback = choice;
    try {
        if (choice === 'system') {
            localStorage.removeItem(key);
        } else {
            localStorage.setItem(key, choice);
        }
    } catch {
        // Storage can be blocked (private mode): `fallback` keeps the choice for this page.
    }
}

/** Puts the resolved theme on `<html>`, the same way the inline script in `app.html` does. */
function apply() {
    const choice = read();
    const dark = choice === 'dark' || (choice === 'system' && matchMedia(darkQuery).matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}
