import { Form, Link, usePage } from '@inertiajs/react';

import AppLayout from '../../layouts/AppLayout';
import type { Board, BoardMember, BoardRole, SharedProps, User, Workspace } from '../../types';

const roleOptions: { value: BoardRole; label: string }[] = [
    { value: 'admin', label: 'Administrador' },
    { value: 'member', label: 'Miembro' },
    { value: 'observer', label: 'Observador' },
];

interface Props {
    board: Board;
    workspace: Workspace;
    members: BoardMember[];
    candidates: User[];
}

export default function Edit({ board, workspace, members, candidates }: Props) {
    const { auth, errors } = usePage<SharedProps & { errors: Record<string, string> }>().props;

    return (
        <AppLayout>
            <Link href={`/boards/${board.id}`} className="text-sm font-medium text-zinc-600 hover:text-zinc-900">
                ← {board.name}
            </Link>
            <h1 className="mt-2 text-2xl font-semibold">Configuración del tablero</h1>

            <h2 className="mt-8 text-lg font-semibold">Visibilidad</h2>
            <Form
                action={`/boards/${board.id}`}
                method="put"
                options={{ preserveScroll: true }}
                className="mt-4 max-w-xl"
            >
                {({ processing, submit }) => (
                    <fieldset disabled={processing} className="flex flex-col gap-3">
                        <legend className="sr-only">Quién puede ver el tablero</legend>
                        <VisibilityOption
                            value="private"
                            current={board.visibility}
                            onChange={() => submit()}
                            title="Privado"
                            description="Solo las personas añadidas al tablero."
                        />
                        <VisibilityOption
                            value="workspace"
                            current={board.visibility}
                            onChange={() => submit()}
                            title="Del espacio"
                            description={`Todo ${workspace.name}. Quien no esté en el tablero puede verlo y comentar como observador.`}
                        />
                    </fieldset>
                )}
            </Form>

            <h2 className="mt-10 text-lg font-semibold">Miembros</h2>
            {errors.member && <p className="mt-2 text-sm text-red-600">{errors.member}</p>}
            <ul className="mt-4 divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-white">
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
                            <RoleForm board={board} member={member} />
                            <Link
                                href={`/boards/${board.id}/members/${member.id}`}
                                method="delete"
                                as="button"
                                preserveScroll
                                className="py-1.5 text-sm font-medium text-red-700 hover:text-red-900"
                            >
                                Quitar
                            </Link>
                        </div>
                    </li>
                ))}
            </ul>

            <h2 className="mt-10 text-lg font-semibold">Añadir a una persona</h2>
            {candidates.length === 0 ? (
                <p className="mt-2 text-zinc-600">Todas las personas del espacio ya están en el tablero.</p>
            ) : (
                <Form
                    action={`/boards/${board.id}/members`}
                    method="post"
                    options={{ preserveScroll: true }}
                    resetOnSuccess
                    className="mt-4 flex max-w-xl flex-col gap-4 sm:flex-row sm:items-start"
                >
                    {({ errors, processing }) => (
                        <>
                            <div className="flex flex-1 flex-col gap-1">
                                <label htmlFor="user_id" className="text-sm font-medium">
                                    Persona
                                </label>
                                <select
                                    id="user_id"
                                    name="user_id"
                                    required
                                    className="rounded-md border border-zinc-300 px-3 py-2 text-sm"
                                >
                                    {candidates.map((candidate) => (
                                        <option key={candidate.id} value={candidate.id}>
                                            {candidate.name} ({candidate.email})
                                        </option>
                                    ))}
                                </select>
                                {errors.user_id && <p className="text-sm text-red-600">{errors.user_id}</p>}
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
                                    <RoleOptions />
                                </select>
                                {errors.role && <p className="text-sm text-red-600">{errors.role}</p>}
                            </div>
                            <button
                                type="submit"
                                disabled={processing}
                                className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50 sm:mt-6"
                            >
                                Añadir
                            </button>
                        </>
                    )}
                </Form>
            )}
        </AppLayout>
    );
}

interface VisibilityOptionProps {
    value: Board['visibility'];
    current: Board['visibility'];
    onChange: () => void;
    title: string;
    description: string;
}

function VisibilityOption({ value, current, onChange, title, description }: VisibilityOptionProps) {
    return (
        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-zinc-200 bg-white p-3 has-checked:border-zinc-900">
            <input
                type="radio"
                name="visibility"
                value={value}
                defaultChecked={value === current}
                onChange={onChange}
                className="mt-1"
            />
            <span>
                <span className="block font-medium">{title}</span>
                <span className="block text-sm text-zinc-600">{description}</span>
            </span>
        </label>
    );
}

function RoleForm({ board, member }: { board: Board; member: BoardMember }) {
    return (
        <Form
            action={`/boards/${board.id}/members/${member.id}`}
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
                            <RoleOptions />
                        </select>
                    </label>
                    {errors.role && <p className="text-sm text-red-600">{errors.role}</p>}
                </>
            )}
        </Form>
    );
}

function RoleOptions() {
    return roleOptions.map((option) => (
        <option key={option.value} value={option.value}>
            {option.label}
        </option>
    ));
}
