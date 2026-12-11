import { Form, Link } from '@inertiajs/react';

import type { Card, User } from '../../types';

export default function CardAssigneesEditor({
    card,
    assignable,
    canEdit,
}: {
    card: Card;
    assignable: User[];
    canEdit: boolean;
}) {
    const assignees = card.assignees ?? [];
    const available = assignable.filter((user) => !assignees.some((assignee) => assignee.id === user.id));

    if (!canEdit && assignees.length === 0) {
        return null;
    }

    return (
        <section aria-labelledby="card-assignees-title" className="mt-4">
            <h3 id="card-assignees-title" className="text-sm font-medium">
                Responsables
            </h3>
            {assignees.length === 0 ? (
                <p className="mt-1 text-sm text-zinc-600">Nadie tiene asignada esta tarjeta.</p>
            ) : (
                <ul className="mt-1 flex flex-wrap gap-2">
                    {assignees.map((assignee) => (
                        <li
                            key={assignee.id}
                            className="flex items-center gap-1 rounded-full bg-zinc-100 py-0.5 pr-1 pl-2 text-sm"
                        >
                            {assignee.name}
                            {canEdit && (
                                <Link
                                    href={`/cards/${card.id}/assignees/${assignee.id}`}
                                    method="delete"
                                    as="button"
                                    preserveScroll
                                    aria-label={`Quitar a ${assignee.name}`}
                                    className="rounded-full px-1 text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900"
                                >
                                    ✕
                                </Link>
                            )}
                        </li>
                    ))}
                </ul>
            )}
            {canEdit && available.length > 0 && (
                <Form
                    action={`/cards/${card.id}/assignees`}
                    method="post"
                    options={{ preserveScroll: true }}
                    className="mt-2 flex flex-wrap items-center gap-2"
                >
                    {({ errors, processing }) => (
                        <>
                            <label htmlFor="card-assignee-id" className="sr-only">
                                Persona para asignar
                            </label>
                            <select
                                id="card-assignee-id"
                                name="user_id"
                                className="rounded-md border border-zinc-300 px-2 py-1 text-sm"
                            >
                                {available.map((user) => (
                                    <option key={user.id} value={user.id}>
                                        {user.name}
                                    </option>
                                ))}
                            </select>
                            <button
                                type="submit"
                                disabled={processing}
                                className="rounded-md border border-zinc-300 px-3 py-1 text-sm font-medium hover:bg-zinc-50 disabled:opacity-50"
                            >
                                Asignar
                            </button>
                            {errors.user_id && <p className="text-sm text-red-600">{errors.user_id}</p>}
                        </>
                    )}
                </Form>
            )}
        </section>
    );
}
