import { Form, Link } from '@inertiajs/react';
import { X } from 'lucide-react';

import type { Card, User } from '../../types';
import Avatar from '../ui/Avatar';
import Button from '../ui/Button';
import { iconButtonClasses } from '../ui/IconButton';
import Tooltip from '../ui/Tooltip';
import { compactInputClasses, errorClasses } from '../ui/form';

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
            <h3 id="card-assignees-title" className="text-sm font-medium text-text">
                Responsables
            </h3>
            {assignees.length === 0 ? (
                <p className="mt-1 text-sm text-text-muted">Nadie tiene asignada esta tarjeta.</p>
            ) : (
                <ul className="mt-1.5 flex flex-wrap gap-1.5">
                    {assignees.map((assignee) => (
                        <li
                            key={assignee.id}
                            className="flex items-center gap-1.5 rounded-full border border-border
                                bg-surface-raised py-0.5 pr-1 pl-1 text-sm"
                        >
                            <Avatar user={assignee} size="xs" description="" />
                            {assignee.name}
                            {canEdit && (
                                <Tooltip label={`Quitar a ${assignee.name}`}>
                                    <Link
                                        href={`/cards/${card.id}/assignees/${assignee.id}`}
                                        method="delete"
                                        as="button"
                                        preserveScroll
                                        aria-label={`Quitar a ${assignee.name}`}
                                        className={iconButtonClasses({ variant: 'danger', size: 'sm' })}
                                    >
                                        <X aria-hidden="true" className="size-3.5" />
                                    </Link>
                                </Tooltip>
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
                    className="mt-2 flex flex-wrap items-center gap-1.5"
                >
                    {({ errors, processing }) => (
                        <>
                            <label htmlFor="card-assignee-id" className="sr-only">
                                Persona para asignar
                            </label>
                            <select
                                id="card-assignee-id"
                                name="user_id"
                                className={`${compactInputClasses} cursor-pointer`}
                            >
                                {available.map((user) => (
                                    <option key={user.id} value={user.id}>
                                        {user.name}
                                    </option>
                                ))}
                            </select>
                            <Button type="submit" size="sm" loading={processing}>
                                Asignar
                            </Button>
                            {errors.user_id && <p className={errorClasses}>{errors.user_id}</p>}
                        </>
                    )}
                </Form>
            )}
        </section>
    );
}
