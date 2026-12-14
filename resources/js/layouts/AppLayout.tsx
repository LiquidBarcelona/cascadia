import { Link, usePage } from '@inertiajs/react';
import { echoIsConfigured } from '@laravel/echo-react';
import { Bot, ChevronDown, LogOut } from 'lucide-react';
import type { ReactNode } from 'react';

import { t } from '../components/i18n';
import LanguagePicker from '../components/LanguagePicker';
import Logo from '../components/Logo';
import NotificationBell, { NotificationUpdates } from '../components/NotificationBell';
import CommandPalette from '../components/palette/CommandPalette';
import { themeChoices, useTheme } from '../components/theme';
import Menu, { menuItemClasses } from '../components/ui/Menu';
import { Toasts } from '../components/ui/Toast';
import Avatar from '../components/ui/Avatar';
import type { SharedProps, User } from '../types';

/**
 * `contained` centres the page in a readable column; `full` hands the page the
 * whole viewport below the header and never scrolls it, so the page scrolls its
 * own regions (the board's column strip and columns).
 */
export type LayoutVariant = 'contained' | 'full';

const frames: Record<LayoutVariant, { root: string; bar: string; main: string }> = {
    contained: {
        root: 'min-h-screen',
        bar: 'mx-auto max-w-6xl',
        main: 'mx-auto max-w-6xl px-3 py-6 sm:px-6 sm:py-8',
    },
    full: {
        root: 'flex h-dvh flex-col overflow-hidden',
        bar: '',
        main: 'flex min-h-0 flex-1 flex-col px-3 pt-3 sm:px-4',
    },
};

export default function AppLayout({
    children,
    variant = 'contained',
    background,
}: {
    children: ReactNode;
    variant?: LayoutVariant;
    /** A CSS `background` for the page area under the header (a board's own colour). */
    background?: string;
}) {
    const { url, props } = usePage<SharedProps>();
    const { name, auth, notifications } = props;
    const frame = frames[variant];

    return (
        <div className={`bg-surface text-text ${frame.root}`}>
            <header className="sticky top-0 z-30 shrink-0 border-b border-border bg-surface-raised/90 backdrop-blur-sm">
                <div className={`flex h-12 items-center gap-2 px-3 sm:px-6 ${frame.bar}`}>
                    <Link
                        href="/"
                        className="flex items-center gap-2 rounded-md px-1.5 py-1 text-sm font-semibold max-sm:min-h-11
                            text-text transition-colors hover:bg-surface-hover"
                    >
                        <Logo className="size-4 text-accent" />
                        {name}
                    </Link>

                    {auth.user && (
                        <nav aria-label={t('layout.main_navigation')} className="flex items-center">
                            <Link
                                href="/my-tasks"
                                aria-current={url.startsWith('/my-tasks') ? 'page' : undefined}
                                className="flex items-center rounded-md px-2 py-1 text-sm font-medium text-text-muted transition-colors max-sm:min-h-11
                                    hover:bg-surface-hover hover:text-text aria-[current=page]:bg-surface-active
                                    aria-[current=page]:text-text"
                            >
                                {t('layout.my_tasks')}
                            </Link>
                        </nav>
                    )}

                    {auth.user && (
                        <div className="ml-auto flex items-center gap-1">
                            <CommandPalette user={auth.user} />
                            {echoIsConfigured() && <NotificationUpdates userId={auth.user.id} />}
                            {notifications && <NotificationBell notifications={notifications} />}
                            <UserMenu user={auth.user} />
                        </div>
                    )}
                </div>
            </header>

            <main className={frame.main} style={background ? { background } : undefined}>
                {children}
            </main>

            <Toasts />
        </div>
    );
}

function UserMenu({ user }: { user: User }) {
    return (
        <Menu
            label={t('layout.account_of', { name: user.name })}
            trigger={({ ref, open, toggle }) => (
                <button
                    ref={ref}
                    type="button"
                    onClick={toggle}
                    aria-expanded={open}
                    aria-haspopup="true"
                    className="flex cursor-pointer items-center gap-1.5 rounded-md py-1 pr-1.5 pl-1 text-sm max-sm:min-h-11
                        font-medium text-text transition-colors hover:bg-surface-hover"
                >
                    <Avatar user={user} size="sm" description="" />
                    {/* Named by its own text, not an `aria-label`: the initials beside it are no label a voice control could read. */}
                    <span className="sr-only">{t('layout.account_of_prefix')}</span>
                    <span className="max-w-32 truncate max-sm:sr-only">{user.name}</span>
                    <ChevronDown aria-hidden="true" className="size-3.5 text-text-subtle" />
                </button>
            )}
        >
            {() => (
                <>
                    <p className="truncate px-3 py-2 text-sm text-text-muted">{user.email}</p>
                    <hr className="border-border" />
                    <ThemePicker />
                    <LanguagePicker />
                    <hr className="border-border" />
                    <Link href="/settings/agents" className={`${menuItemClasses} mt-1`}>
                        <Bot aria-hidden="true" className="size-4 text-text-subtle" />
                        {t('agents.menu')}
                    </Link>
                    <Link href="/logout" method="post" as="button" className={menuItemClasses}>
                        <LogOut aria-hidden="true" className="size-4 text-text-subtle" />
                        {t('layout.logout')}
                    </Link>
                </>
            )}
        </Menu>
    );
}

/** Three toggle buttons, so the menu's arrow keys reach each one and the menu stays open to compare. */
function ThemePicker() {
    const { choice, choose } = useTheme();

    return (
        <div role="group" aria-labelledby="theme-picker-label" className="px-3 py-2">
            <p id="theme-picker-label" className="mb-1.5 text-xs font-medium text-text-muted">
                {t('layout.theme.label')}
            </p>
            <div className="grid grid-cols-3 gap-1 rounded-md bg-surface-sunken p-0.5">
                {themeChoices.map(({ value, label, icon: Icon }) => (
                    <button
                        key={value}
                        type="button"
                        aria-pressed={choice === value}
                        onClick={() => choose(value)}
                        className="flex cursor-pointer flex-col items-center gap-0.5 rounded-sm px-1 py-1 text-xs
                                text-text-muted transition-colors max-sm:min-h-11 hover:text-text
                                aria-pressed:bg-surface-raised aria-pressed:text-text aria-pressed:shadow-xs
                                aria-pressed:ring-1 aria-pressed:ring-border-strong"
                    >
                        <Icon aria-hidden="true" className="size-4" />
                        {t(label)}
                    </button>
                ))}
            </div>
        </div>
    );
}
