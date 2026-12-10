import { Link } from '@inertiajs/react';

import AuthLayout from '../../layouts/AuthLayout';
import type { Invitation, Workspace } from '../../types';

const roleLabels = { admin: 'administrador', member: 'miembro' };

export default function Show({ invitation, workspace }: { invitation: Invitation; workspace: Workspace }) {
    return (
        <AuthLayout title={`Invitación a ${workspace.name}`}>
            <p className="text-sm text-zinc-600">
                Te han invitado a unirte a <strong className="text-zinc-900">{workspace.name}</strong> como{' '}
                {roleLabels[invitation.role]}. La invitación se envió a{' '}
                <strong className="text-zinc-900">{invitation.email}</strong>.
            </p>
            <p className="mt-3 text-sm text-zinc-600">
                Crea una cuenta o inicia sesión y entrarás en el espacio automáticamente.
            </p>

            <div className="mt-6 flex flex-col gap-3">
                <Link
                    href={`/register?email=${encodeURIComponent(invitation.email)}`}
                    className="rounded-md bg-zinc-900 px-4 py-2 text-center text-sm font-medium text-white hover:bg-zinc-700"
                >
                    Crear cuenta
                </Link>
                <Link
                    href="/login"
                    className="rounded-md border border-zinc-300 px-4 py-2 text-center text-sm font-medium hover:bg-zinc-100"
                >
                    Ya tengo cuenta, iniciar sesión
                </Link>
            </div>
        </AuthLayout>
    );
}
