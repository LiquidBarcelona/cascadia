import { Link } from '@inertiajs/react';

import { t, tx } from '../../components/i18n';
import { buttonClasses } from '../../components/ui/Button';
import AuthLayout from '../../layouts/AuthLayout';
import type { Invitation, Workspace } from '../../types';

export default function Show({ invitation, workspace }: { invitation: Invitation; workspace: Workspace }) {
    return (
        <AuthLayout title={t('workspace.invitation.title', { workspace: workspace.name })}>
            <p className="text-sm text-text-muted">
                {tx(`workspace.invitation.invited.${invitation.role}`, {
                    workspace: <strong className="text-text">{workspace.name}</strong>,
                    email: <strong className="text-text">{invitation.email}</strong>,
                })}
            </p>
            <p className="mt-3 text-sm text-text-muted">{t('workspace.invitation.next')}</p>

            <div className="mt-6 flex flex-col gap-3">
                <Link
                    href={`/register?email=${encodeURIComponent(invitation.email)}`}
                    className={buttonClasses({ variant: 'primary', className: 'w-full' })}
                >
                    {t('workspace.invitation.register')}
                </Link>
                <Link href="/login" className={buttonClasses({ className: 'w-full' })}>
                    {t('workspace.invitation.login')}
                </Link>
            </div>
        </AuthLayout>
    );
}
