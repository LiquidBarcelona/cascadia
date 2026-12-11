import { Link, usePage } from '@inertiajs/react';
import { echoIsConfigured } from '@laravel/echo-react';
import { ChevronDown, LogOut } from 'lucide-react';
import type { ReactNode } from 'react';

import Logo from '../components/Logo';
import NotificationBell, { NotificationUpdates } from '../components/NotificationBell';
import Menu, { menuItemClasses } from '../components/ui/Menu';
import { Toasts } from '../components/ui/Toast';
import Avatar from '../components/ui/Avatar';
import type { SharedProps, User } from '../types';

export default function AppLayout({ children }: { children: ReactNode }) {
    const { url, props } = usePage<SharedProps>();
    const { name, auth, notifications } = props;

    return (
        <div className="min-h-screen bg-surface text-text">
            <header className="sticky top-0 z-30 border-b border-border bg-surface-raised/90 backdrop-blur-sm">
                <div className="mx-auto flex h-12 max-w-6xl items-center gap-2 px-3 sm:px-6">
                    <Link
                        href="/"
                        className="flex items-center gap-2 rounded-md px-1.5 py-1 text-sm font-semibold
                            text-text transition-colors hover:bg-surface-hover"
                    >
                        <Logo className="size-4 text-accent" />
                        {name}
                    </Link>

                    {auth.user && (
                        <nav aria-label="Principal" className="flex items-center">
                            <Link
                                href="/my-tasks"
                                aria-current={url.startsWith('/my-tasks') ? 'page' : undefined}
                                className="rounded-md px-2 py-1 text-sm font-medium text-text-muted transition-colors
                                    hover:bg-surface-hover hover:text-text aria-[current=page]:bg-surface-active
                                    aria-[current=page]:text-text"
                            >
                                Mis tareas
                            </Link>
                        </nav>
                    )}

                    {auth.user && (
                        <div className="ml-auto flex items-center gap-1">
                            {echoIsConfigured() && <NotificationUpdates userId={auth.user.id} />}
                            {notifications && <NotificationBell notifications={notifications} />}
                            <UserMenu user={auth.user} />
                        </div>
                    )}
                </div>
            </header>

            <main className="mx-auto max-w-6xl px-3 py-6 sm:px-6 sm:py-8">{children}</main>

            <Toasts />
        </div>
    );
}

function UserMenu({ user }: { user: User }) {
    return (
        <Menu
            label={`Cuenta de ${user.name}`}
            trigger={({ ref, open, toggle }) => (
                <button
                    ref={ref}
                    type="button"
                    onClick={toggle}
                    aria-expanded={open}
                    aria-haspopup="true"
                    aria-label={`Cuenta de ${user.name}`}
                    className="flex cursor-pointer items-center gap-1.5 rounded-md py-1 pr-1.5 pl-1 text-sm
                        font-medium text-text transition-colors hover:bg-surface-hover"
                >
                    <Avatar user={user} size="sm" description="" />
                    <span className="hidden max-w-32 truncate sm:block">{user.name}</span>
                    <ChevronDown aria-hidden="true" className="size-3.5 text-text-subtle" />
                </button>
            )}
        >
            {() => (
                <>
                    <p className="truncate px-3 py-2 text-sm text-text-muted">{user.email}</p>
                    <hr className="border-border" />
                    <Link href="/logout" method="post" as="button" className={`${menuItemClasses} mt-1`}>
                        <LogOut aria-hidden="true" className="size-4 text-text-subtle" />
                        Cerrar sesión
                    </Link>
                </>
            )}
        </Menu>
    );
}
