import { Link, usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';

import NotificationBell from '../components/NotificationBell';
import type { SharedProps } from '../types';

export default function AppLayout({ children }: { children: ReactNode }) {
    const { name, auth, status, notifications } = usePage<SharedProps>().props;

    return (
        <div className="min-h-screen bg-zinc-50 text-zinc-900">
            <header className="border-b border-zinc-200 bg-white">
                <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
                    <Link href="/" className="text-lg font-semibold">
                        {name}
                    </Link>

                    {auth.user && (
                        <div className="flex items-center gap-2">
                            {notifications && <NotificationBell notifications={notifications} />}
                            <details className="relative">
                                <summary className="flex cursor-pointer list-none items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium hover:bg-zinc-100">
                                    {auth.user.name}
                                    <span aria-hidden="true" className="text-xs text-zinc-500">
                                        ▾
                                    </span>
                                </summary>

                                <div className="absolute right-0 z-10 mt-2 w-60 rounded-md border border-zinc-200 bg-white py-1 shadow-lg">
                                    <p className="truncate border-b border-zinc-100 px-4 py-2 text-sm text-zinc-600">
                                        {auth.user.email}
                                    </p>
                                    <Link
                                        href="/logout"
                                        method="post"
                                        as="button"
                                        className="block w-full px-4 py-2 text-left text-sm hover:bg-zinc-100"
                                    >
                                        Cerrar sesión
                                    </Link>
                                </div>
                            </details>
                        </div>
                    )}
                </div>
            </header>

            <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
                {status && (
                    <p
                        role="status"
                        className="mb-6 rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800"
                    >
                        {status}
                    </p>
                )}
                {children}
            </main>
        </div>
    );
}
