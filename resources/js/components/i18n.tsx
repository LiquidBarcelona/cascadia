import { Fragment, type ReactNode } from 'react';

import enAgents from '../../../lang/en/agents.json';
import enActivity from '../../../lang/en/activity.json';
import enAuth from '../../../lang/en/auth.json';
import enBoard from '../../../lang/en/board.json';
import enCard from '../../../lang/en/card.json';
import enCommon from '../../../lang/en/common.json';
import enDates from '../../../lang/en/dates.json';
import enHome from '../../../lang/en/home.json';
import enLayout from '../../../lang/en/layout.json';
import enPalette from '../../../lang/en/palette.json';
import enStatus from '../../../lang/en/status.json';
import enWorkspace from '../../../lang/en/workspace.json';
import esAgents from '../../../lang/es/agents.json';
import esActivity from '../../../lang/es/activity.json';
import esAuth from '../../../lang/es/auth.json';
import esBoard from '../../../lang/es/board.json';
import esCard from '../../../lang/es/card.json';
import esCommon from '../../../lang/es/common.json';
import esDates from '../../../lang/es/dates.json';
import esHome from '../../../lang/es/home.json';
import esLayout from '../../../lang/es/layout.json';
import esPalette from '../../../lang/es/palette.json';
import esStatus from '../../../lang/es/status.json';
import esWorkspace from '../../../lang/es/workspace.json';

/*
 * The interface's texts live in `lang/{es,en}/*.json`, one file per area, shared with the
 * server (which reads its own files: validation, status, errors…). `status` is loaded here too:
 * a toast that announces an action ahead of the server uses the server's very words, so its flash isn't shown twice. Spanish is the source:
 * keys are typed from it, and `tests/locale.rs` checks English has exactly the same keys.
 */
const spanish = {
    activity: esActivity,
    agents: esAgents,
    auth: esAuth,
    board: esBoard,
    card: esCard,
    common: esCommon,
    dates: esDates,
    home: esHome,
    layout: esLayout,
    palette: esPalette,
    status: esStatus,
    workspace: esWorkspace,
};

const catalogues: Record<Locale, Catalogue> = {
    es: spanish,
    en: {
        activity: enActivity,
        agents: enAgents,
        auth: enAuth,
        board: enBoard,
        card: enCard,
        common: enCommon,
        dates: enDates,
        home: enHome,
        layout: enLayout,
        palette: enPalette,
        status: enStatus,
        workspace: enWorkspace,
    } as Catalogue,
};

export type Locale = 'es' | 'en';

type Catalogue = typeof spanish;

type Leaves<T, Prefix extends string = ''> = {
    [K in keyof T & string]: T[K] extends string ? `${Prefix}${K}` : Leaves<T[K], `${Prefix}${K}.`>;
}[keyof T & string];

/** A text's key, such as `auth.login.title`. */
export type TranslationKey = Leaves<Catalogue>;

/** A text with a form per count: an object with `one` and `other` (`board.cards.one`, `board.cards.other`). */
export type PluralKey = TranslationKey extends infer Key ? (Key extends `${infer Base}.other` ? Base : never) : never;

type Params = Record<string, string | number>;

/*
 * The server renders `<html lang>` in the person's language, and changing it reloads the
 * page, so the language never changes while a page is open.
 */
const current: Locale = typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en' : 'es';

export function locale(): Locale {
    return current;
}

/** The locale for `Intl` and `toLocale…String`: dates and numbers. */
export function intlLocale(): string {
    return current === 'en' ? 'en-GB' : 'es-ES';
}

/** The text of `key`, with each `:name` placeholder filled in from `params`. */
export function t(key: TranslationKey, params?: Params): string {
    return fill(lookup(key), (name) => (params && name in params ? String(params[name]) : undefined));
}

/** The form of `key` for `count`, with `:count` and any other `params` filled in. */
export function tc(key: PluralKey, count: number, params?: Params): string {
    const form = plurals.select(count) === 'one' ? 'one' : 'other';

    return t(`${key}.${form}` as TranslationKey, { count: count.toLocaleString(intlLocale()), ...params });
}

/** Like `t`, for a text that wraps elements: `tx('card.assigned', { name: <strong>{name}</strong> })`. */
export function tx(key: TranslationKey, params: Record<string, ReactNode>): ReactNode {
    return lookup(key)
        .split(placeholder)
        .map((part, index) =>
            index % 2 === 0 ? part : <Fragment key={index}>{part in params ? params[part] : `:${part}`}</Fragment>,
        );
}

const plurals = new Intl.PluralRules(intlLocale());
const placeholder = /:([a-zA-Z_]+)/;

function lookup(key: string): string {
    const text = key
        .split('.')
        .reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], catalogues[current]);

    return typeof text === 'string' ? text : key;
}

function fill(text: string, value: (name: string) => string | undefined): string {
    return text.replace(new RegExp(placeholder, 'g'), (match, name: string) => value(name) ?? match);
}
