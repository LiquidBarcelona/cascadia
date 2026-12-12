import { usePage } from '@inertiajs/react';
import { UserPlus } from 'lucide-react';
import type { ReactNode } from 'react';

import type { Card, SharedProps, User } from '../../types';
import Avatar from '../ui/Avatar';
import Button from '../ui/Button';
import type { PopoverTrigger } from '../ui/Popover';
import SearchPicker, { matches } from '../ui/SearchPicker';
import { changeCard } from './changeCard';
import PropertyTrigger from './PropertyTrigger';

export default function CardAssigneesEditor({
    card,
    assignable,
    canEdit,
}: {
    card: Card;
    assignable: User[];
    canEdit: boolean;
}) {
    const me = usePage<SharedProps>().props.auth.user;
    const assignees = card.assignees ?? [];

    if (!canEdit && assignees.length === 0) {
        return null;
    }

    const canAssignMe = me !== null && assignable.some((user) => user.id === me.id) && !isAssignee(card, me);

    const shown =
        assignees.length === 0 ? (
            <span className="text-text-muted">Nadie</span>
        ) : (
            <span className="flex min-w-0 flex-col gap-1">
                {assignees.map((assignee) => (
                    <span key={assignee.id} className="flex items-center gap-1.5">
                        <Avatar user={assignee} size="xs" description="" />
                        <span className="truncate">{assignee.name}</span>
                    </span>
                ))}
            </span>
        );

    return (
        <section aria-labelledby="card-assignees-title">
            <h3 id="card-assignees-title" className="text-sm font-medium text-text">
                Responsables
            </h3>
            {canEdit ? (
                <>
                    <AssigneesPicker
                        card={card}
                        assignable={assignable}
                        trigger={(trigger) => (
                            <PropertyTrigger trigger={trigger} action="Cambiar responsables">
                                {shown}
                            </PropertyTrigger>
                        )}
                    />
                    {canAssignMe && (
                        <Button variant="ghost" size="sm" className="mt-1" onClick={() => toggleAssignee(card, me)}>
                            <UserPlus aria-hidden="true" className="size-4" />
                            Asignarme
                        </Button>
                    )}
                </>
            ) : (
                <div className="mt-1.5 text-sm text-text">{shown}</div>
            )}
        </section>
    );
}

function isAssignee(card: Card, user: User): boolean {
    return (card.assignees ?? []).some((assignee) => assignee.id === user.id);
}

/** Assigns the person to the card, or takes them off it if they already are on it. */
export function toggleAssignee(card: Card, user: User) {
    const assign = {
        method: 'post' as const,
        url: `/cards/${card.id}/assignees`,
        data: { user_id: user.id },
        apply: (shown: Card) => ({ ...shown, assignees: [...(shown.assignees ?? []), user] }),
        failure: `No se ha asignado a ${user.name}`,
    };

    changeCard(
        card,
        isAssignee(card, user)
            ? {
                  method: 'delete',
                  url: `/cards/${card.id}/assignees/${user.id}`,
                  apply: (shown) => ({
                      ...shown,
                      assignees: (shown.assignees ?? []).filter((assignee) => assignee.id !== user.id),
                  }),
                  failure: `No se ha quitado a ${user.name}`,
                  undo: { message: `Has quitado a ${user.name} de la tarjeta.`, change: assign },
              }
            : assign,
    );
}

/** The searchable list of board members, opened from whatever button the caller draws. */
export function AssigneesPicker({
    card,
    assignable,
    trigger,
}: {
    card: Card;
    assignable: User[];
    trigger: (trigger: PopoverTrigger) => ReactNode;
}) {
    const assignees = card.assignees ?? [];
    // People removed from the board keep their assignments: list them too, so they can be taken off.
    const people = [
        ...assignable,
        ...assignees.filter((assignee) => !assignable.some((user) => user.id === assignee.id)),
    ];

    return (
        <SearchPicker
            label="Responsables de la tarjeta"
            placeholder="Buscar miembros"
            empty="Ningún miembro coincide."
            trigger={trigger}
            options={(query) =>
                people
                    .filter((user) => matches(user.name, query))
                    .map((user) => ({
                        key: String(user.id),
                        selected: isAssignee(card, user),
                        choose: () => toggleAssignee(card, user),
                        content: (
                            <>
                                <Avatar user={user} size="sm" description="" />
                                <span className="truncate">{user.name}</span>
                            </>
                        ),
                    }))
            }
        />
    );
}
