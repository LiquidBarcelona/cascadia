import { usePage } from '@inertiajs/react';

import AppLayout from '../layouts/AppLayout';
import type { SharedProps } from '../types';

export default function Home() {
    const { auth } = usePage<SharedProps>().props;

    return (
        <AppLayout>
            <h1 className="text-2xl font-semibold">Hola, {auth.user?.name}</h1>
            <p className="mt-2 text-zinc-600">Aquí verás tus espacios de trabajo y tableros.</p>
        </AppLayout>
    );
}
