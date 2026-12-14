import { usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';

import { LanguageLinks } from '../components/LanguagePicker';
import Logo from '../components/Logo';
import type { SharedProps } from '../types';

interface Props {
    title: string;
    children: ReactNode;
}

export default function AuthLayout({ title, children }: Props) {
    const { name } = usePage<SharedProps>().props;

    return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-surface px-4 py-12 text-text">
            <p className="flex items-center gap-2 text-base font-semibold">
                <Logo className="size-5 text-accent" />
                {name}
            </p>

            <main className="w-full max-w-sm rounded-xl border border-border bg-surface-raised p-6 shadow-sm">
                <h1 className="mb-5 text-lg font-semibold">{title}</h1>
                {children}
            </main>

            <LanguageLinks />
        </div>
    );
}
