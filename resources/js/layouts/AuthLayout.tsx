import { usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';

import type { SharedProps } from '../types';

interface Props {
    title: string;
    children: ReactNode;
}

export default function AuthLayout({ title, children }: Props) {
    const { name } = usePage<SharedProps>().props;

    return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-zinc-50 px-4 py-12 text-zinc-900">
            <p className="text-2xl font-semibold">{name}</p>

            <main className="w-full max-w-sm rounded-lg border border-zinc-200 bg-white p-6 shadow-sm">
                <h1 className="mb-6 text-xl font-semibold">{title}</h1>
                {children}
            </main>
        </div>
    );
}
