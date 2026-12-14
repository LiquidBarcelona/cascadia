import { router, usePage } from '@inertiajs/react';

import type { SharedProps } from '../types';
import { type Locale, t } from './i18n';

/** Each language in its own name, so someone who can't read the current one still finds theirs. */
const languages: { value: Locale; name: string }[] = [
    { value: 'es', name: 'Español' },
    { value: 'en', name: 'English' },
];

/** The account menu's choice: follow the browser, or one language. Same look as the theme picker beside it. */
export default function LanguagePicker() {
    const { locale_preference } = usePage<SharedProps>().props;
    const choices: { value: Locale | null; label: string }[] = [
        { value: null, label: t('layout.language.automatic') },
        ...languages.map(({ value, name }) => ({ value, label: name })),
    ];

    return (
        <div role="group" aria-labelledby="language-picker-label" className="px-3 py-2">
            <p id="language-picker-label" className="mb-1.5 text-xs font-medium text-text-muted">
                {t('layout.language.label')}
            </p>
            <div className="grid grid-cols-3 gap-1 rounded-md bg-surface-sunken p-0.5">
                {choices.map(({ value, label }) => (
                    <button
                        key={value ?? 'automatic'}
                        type="button"
                        aria-pressed={locale_preference === value}
                        onClick={() => choose(value)}
                        className="flex cursor-pointer items-center justify-center rounded-sm px-1 py-1.5 text-xs
                                text-text-muted transition-colors max-sm:min-h-11 hover:text-text
                                aria-pressed:bg-surface-raised aria-pressed:text-text aria-pressed:shadow-xs
                                aria-pressed:ring-1 aria-pressed:ring-border-strong"
                    >
                        {label}
                    </button>
                ))}
            </div>
        </div>
    );
}

/** Before signing in: a quiet row of languages under the form. */
export function LanguageLinks() {
    const { locale } = usePage<SharedProps>().props;

    return (
        <nav aria-label={t('layout.language.label')} className="flex gap-3 text-xs">
            {languages.map(({ value, name }) => (
                <button
                    key={value}
                    type="button"
                    lang={value}
                    aria-current={locale === value ? 'true' : undefined}
                    onClick={() => choose(value)}
                    className="cursor-pointer text-text-subtle transition-colors hover:text-text
                        aria-[current=true]:font-medium aria-[current=true]:text-text"
                >
                    {name}
                </button>
            ))}
        </nav>
    );
}

/** The whole page reloads: every text is read once, in the language `<html lang>` names. */
function choose(locale: Locale | null) {
    router.put(
        '/locale',
        { locale: locale ?? '' },
        { preserveScroll: true, onSuccess: () => window.location.reload() },
    );
}
