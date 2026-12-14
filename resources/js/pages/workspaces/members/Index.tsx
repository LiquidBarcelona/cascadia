import { Form, Link, usePage } from '@inertiajs/react';
import { ArrowLeft, LogOut, Mail, UserMinus } from 'lucide-react';

import TextField from '../../../components/TextField';
import { t } from '../../../components/i18n';
import ActionButton from '../../../components/ui/ActionButton';
import Avatar from '../../../components/ui/Avatar';
import Button from '../../../components/ui/Button';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import { compactInputClasses, errorClasses, inputClasses, labelClasses } from '../../../components/ui/form';
import AppLayout from '../../../layouts/AppLayout';
import type { Invitation, Member, SharedProps, Workspace, WorkspaceRole } from '../../../types';

const roleLabel = (role: WorkspaceRole) => t(`workspace.roles.${role}`);

interface Props {
    workspace: Workspace;
    members: Member[];
    invitations: Invitation[];
    can_manage: boolean;
}

export default function Index({ workspace, members, invitations, can_manage }: Props) {
    const { auth } = usePage<SharedProps>().props;

    return (
        <AppLayout>
            <Link
                href={`/workspaces/${workspace.id}`}
                className="inline-flex items-center gap-1 text-xs font-medium text-text-muted transition-colors
                    hover:text-text"
            >
                <ArrowLeft aria-hidden="true" className="size-3.5" />
                {workspace.name}
            </Link>
            <h1 className="mt-1 text-xl font-semibold tracking-tight">{t('workspace.members.title')}</h1>

            <ul className="mt-5 max-w-3xl divide-y divide-border rounded-lg border border-border bg-surface-raised">
                {members.map((member) => (
                    <li key={member.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5">
                        <div className="flex min-w-0 items-center gap-2.5">
                            <Avatar user={member} size="md" description="" />
                            <div className="min-w-0">
                                <p className="text-sm font-medium">
                                    {member.name}
                                    {member.id === auth.user?.id && (
                                        <span className="font-normal text-text-subtle">
                                            {' '}
                                            {t('workspace.members.you')}
                                        </span>
                                    )}
                                </p>
                                <p className="truncate text-xs text-text-subtle">{member.email}</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            {can_manage ? (
                                <RoleForm workspace={workspace} member={member} />
                            ) : (
                                <p className="text-sm text-text-muted">{roleLabel(member.join.role)}</p>
                            )}
                            {member.id === auth.user?.id ? (
                                <ConfirmDialog
                                    title={t('workspace.members.leave_title', { workspace: workspace.name })}
                                    message={t('workspace.members.leave_message')}
                                    confirmLabel={t('workspace.members.leave')}
                                    href={`/workspaces/${workspace.id}/members/${member.id}`}
                                    failure={t('workspace.members.leave_failed')}
                                    trigger={(open) => (
                                        <Button variant="danger" size="sm" onClick={open}>
                                            <LogOut aria-hidden="true" className="size-3.5" />
                                            {t('workspace.members.leave')}
                                        </Button>
                                    )}
                                />
                            ) : (
                                can_manage && (
                                    <ConfirmDialog
                                        title={t('workspace.members.remove_title', { name: member.name })}
                                        message={t('workspace.members.remove_message')}
                                        confirmLabel={t('common.remove')}
                                        href={`/workspaces/${workspace.id}/members/${member.id}`}
                                        failure={t('workspace.members.remove_failed', { name: member.name })}
                                        trigger={(open) => (
                                            <Button variant="danger" size="sm" onClick={open}>
                                                <UserMinus aria-hidden="true" className="size-3.5" />
                                                {t('common.remove')}
                                            </Button>
                                        )}
                                    />
                                )
                            )}
                        </div>
                    </li>
                ))}
            </ul>

            {can_manage && (
                <>
                    <h2 className="mt-8 text-sm font-semibold text-text-muted">{t('workspace.members.invite')}</h2>
                    <Form
                        action={`/workspaces/${workspace.id}/invitations`}
                        method="post"
                        resetOnSuccess
                        className="mt-3 flex max-w-xl flex-col gap-3 sm:flex-row sm:items-start"
                    >
                        {({ errors, processing }) => (
                            <>
                                <div className="flex-1">
                                    <TextField
                                        name="email"
                                        type="email"
                                        label={t('workspace.members.email')}
                                        error={errors.email}
                                        required
                                        maxLength={255}
                                    />
                                </div>
                                <div className="flex flex-col gap-1.5">
                                    <label htmlFor="role" className={labelClasses}>
                                        {t('workspace.members.role')}
                                    </label>
                                    <select
                                        id="role"
                                        name="role"
                                        defaultValue="member"
                                        className={`${inputClasses} cursor-pointer`}
                                    >
                                        <option value="member">{roleLabel('member')}</option>
                                        <option value="admin">{roleLabel('admin')}</option>
                                    </select>
                                    {errors.role && <p className={errorClasses}>{errors.role}</p>}
                                </div>
                                <Button type="submit" variant="primary" loading={processing} className="sm:mt-7">
                                    <Mail aria-hidden="true" className="size-4" />
                                    {t('workspace.members.send_invitation')}
                                </Button>
                            </>
                        )}
                    </Form>

                    <h2 className="mt-8 text-sm font-semibold text-text-muted">{t('workspace.members.pending')}</h2>
                    {invitations.length === 0 ? (
                        <p className="mt-3 text-sm text-text-muted">{t('workspace.members.no_pending')}</p>
                    ) : (
                        <ul className="mt-3 max-w-xl divide-y divide-border rounded-lg border border-border bg-surface-raised">
                            {invitations.map((invitation) => (
                                <li key={invitation.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-medium">{invitation.email}</p>
                                        <p className="text-xs text-text-subtle">{roleLabel(invitation.role)}</p>
                                    </div>
                                    <ActionButton
                                        href={`/invitations/${invitation.id}`}
                                        method="delete"
                                        failure={t('workspace.members.revoke_failed', { email: invitation.email })}
                                        variant="danger"
                                        size="sm"
                                    >
                                        {t('workspace.members.revoke')}
                                    </ActionButton>
                                </li>
                            ))}
                        </ul>
                    )}
                </>
            )}
        </AppLayout>
    );
}

function RoleForm({ workspace, member }: { workspace: Workspace; member: Member }) {
    return (
        <Form
            action={`/workspaces/${workspace.id}/members/${member.id}`}
            method="put"
            options={{ preserveScroll: true }}
            className="flex flex-col items-end gap-1"
        >
            {({ errors, processing, submit }) => (
                <>
                    <label className="flex items-center gap-2 text-sm">
                        <span className="sr-only">{t('workspace.members.role_of', { name: member.name })}</span>
                        <select
                            name="role"
                            defaultValue={member.join.role}
                            disabled={processing}
                            onChange={() => submit()}
                            className={`${compactInputClasses} cursor-pointer`}
                        >
                            <option value="member">{roleLabel('member')}</option>
                            <option value="admin">{roleLabel('admin')}</option>
                        </select>
                    </label>
                    {errors.role && <p className={errorClasses}>{errors.role}</p>}
                </>
            )}
        </Form>
    );
}
