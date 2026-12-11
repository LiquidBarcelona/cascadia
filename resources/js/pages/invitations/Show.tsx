import { Link } from '@inertiajs/react';

import { buttonClasses } from '../../components/ui/Button';
import AuthLayout from '../../layouts/AuthLayout';
import type { Invitation, Workspace } from '../../types';

const roleLabels = { admin: 'administrador', member: 'miembro' };

export default function Show({ invitation, workspace }: { invitation: Invitation; workspace: Workspace }) {
    return (
        <AuthLayout title={`Invitación a ${workspace.name}`}>
            <p className="text-sm text-text-muted">
                Te han invitado a unirte a <strong className="text-text">{workspace.name}</strong> como{' '}
                {roleLabels[invitation.role]}. La invitación se envió a{' '}
                <strong className="text-text">{invitation.email}</strong>.
            </p>
            <p className="mt-3 text-sm text-text-muted">
                Crea una cuenta o inicia sesión y entrarás en el espacio automáticamente.
            </p>

            <div className="mt-6 flex flex-col gap-3">
                <Link
                    href={`/register?email=${encodeURIComponent(invitation.email)}`}
                    className={buttonClasses({ variant: 'primary', className: 'w-full' })}
                >
                    Crear cuenta
                </Link>
                <Link href="/login" className={buttonClasses({ className: 'w-full' })}>
                    Ya tengo cuenta, iniciar sesión
                </Link>
            </div>
        </AuthLayout>
    );
}
