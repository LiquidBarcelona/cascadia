import { Form, Link, usePage } from '@inertiajs/react';

import TextField from '../../../components/TextField';
import AppLayout from '../../../layouts/AppLayout';
import type { Invitation, Member, SharedProps, Workspace, WorkspaceRole } from '../../../types';

const roleLabels: Record<WorkspaceRole, string> = { admin: 'Administrador', member: 'Miembro' };

interface Props {
    workspace: Workspace;
    members: Member[];
    invitations: Invitation[];
    can_manage: boolean;
}

export default function Index({ workspace, members, invitations, can_manage }: Props) {
    const { auth, errors } = usePage<SharedProps & { errors: Record<string, string> }>().props;

    return (
        <AppLayout>
            <Link
                href={`/workspaces/${workspace.id}`}
                className="text-sm font-medium text-zinc-600 hover:text-zinc-900"
            >
                ← {workspace.name}
            </Link>
            <h1 className="mt-2 text-2xl font-semibold">Miembros</h1>
            {errors.member && (
                <p role="alert" className="mt-4 text-sm text-red-600">
                    {errors.member}
                </p>
            )}

            <ul className="mt-6 divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-white">
                {members.map((member) => (
                    <li key={member.id} className="flex flex-wrap items-center justify-between gap-4 px-4 py-3">
                        <div>
                            <p className="font-medium">
                                {member.name}
                                {member.id === auth.user?.id && (
                                    <span className="font-normal text-zinc-500"> (tú)</span>
                                )}
                            </p>
                            <p className="text-sm text-zinc-600">{member.email}</p>
                        </div>
                        <div className="flex items-start gap-4">
                            {can_manage ? (
                                <RoleForm workspace={workspace} member={member} />
                            ) : (
                                <p className="py-1.5 text-sm text-zinc-600">{roleLabels[member.join.role]}</p>
                            )}
                            {member.id === auth.user?.id ? (
                                <Link
                                    href={`/workspaces/${workspace.id}/members/${member.id}`}
                                    method="delete"
                                    as="button"
                                    preserveScroll
                                    onBefore={() =>
                                        confirm(
                                            `¿Salir de «${workspace.name}»? Perderás el acceso a todos sus tableros.`,
                                        )
                                    }
                                    className="py-1.5 text-sm font-medium text-red-700 hover:text-red-900"
                                >
                                    Salir del espacio
                                </Link>
                            ) : (
                                can_manage && (
                                    <Link
                                        href={`/workspaces/${workspace.id}/members/${member.id}`}
                                        method="delete"
                                        as="button"
                                        preserveScroll
                                        onBefore={() =>
                                            confirm(
                                                `¿Quitar a ${member.name} del espacio? Perderá el acceso a todos sus tableros; sus comentarios y su historial se conservan.`,
                                            )
                                        }
                                        className="py-1.5 text-sm font-medium text-red-700 hover:text-red-900"
                                    >
                                        Quitar
                                    </Link>
                                )
                            )}
                        </div>
                    </li>
                ))}
            </ul>

            {can_manage && (
                <>
                    <h2 className="mt-10 text-lg font-semibold">Invitar a una persona</h2>
                    <Form
                        action={`/workspaces/${workspace.id}/invitations`}
                        method="post"
                        resetOnSuccess
                        className="mt-4 flex max-w-xl flex-col gap-4 sm:flex-row sm:items-start"
                    >
                        {({ errors, processing }) => (
                            <>
                                <div className="flex-1">
                                    <TextField
                                        name="email"
                                        type="email"
                                        label="Correo electrónico"
                                        error={errors.email}
                                        required
                                        maxLength={255}
                                    />
                                </div>
                                <div className="flex flex-col gap-1">
                                    <label htmlFor="role" className="text-sm font-medium">
                                        Rol
                                    </label>
                                    <select
                                        id="role"
                                        name="role"
                                        defaultValue="member"
                                        className="rounded-md border border-zinc-300 px-3 py-2 text-sm"
                                    >
                                        <option value="member">Miembro</option>
                                        <option value="admin">Administrador</option>
                                    </select>
                                    {errors.role && <p className="text-sm text-red-600">{errors.role}</p>}
                                </div>
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50 sm:mt-6"
                                >
                                    Enviar invitación
                                </button>
                            </>
                        )}
                    </Form>

                    <h2 className="mt-10 text-lg font-semibold">Invitaciones pendientes</h2>
                    {invitations.length === 0 ? (
                        <p className="mt-2 text-zinc-600">No hay invitaciones pendientes.</p>
                    ) : (
                        <ul className="mt-4 divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-white">
                            {invitations.map((invitation) => (
                                <li key={invitation.id} className="flex items-center justify-between gap-4 px-4 py-3">
                                    <div>
                                        <p className="font-medium">{invitation.email}</p>
                                        <p className="text-sm text-zinc-600">{roleLabels[invitation.role]}</p>
                                    </div>
                                    <Link
                                        href={`/invitations/${invitation.id}`}
                                        method="delete"
                                        as="button"
                                        preserveScroll
                                        className="text-sm font-medium text-red-700 hover:text-red-900"
                                    >
                                        Revocar
                                    </Link>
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
                        <span className="sr-only">Rol de {member.name}</span>
                        <select
                            name="role"
                            defaultValue={member.join.role}
                            disabled={processing}
                            onChange={() => submit()}
                            className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm"
                        >
                            <option value="member">Miembro</option>
                            <option value="admin">Administrador</option>
                        </select>
                    </label>
                    {errors.role && <p className="text-sm text-red-600">{errors.role}</p>}
                </>
            )}
        </Form>
    );
}
