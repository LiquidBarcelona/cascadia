import type { User } from '../types';

export function initials(name: string): string {
    return name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((word) => word[0].toUpperCase())
        .join('');
}

export default function AssigneeInitials({ users }: { users: User[] }) {
    if (users.length === 0) {
        return null;
    }

    return (
        <span className="flex -space-x-1">
            {users.map((user) => (
                <span
                    key={user.id}
                    title={user.name}
                    className="flex size-6 items-center justify-center rounded-full bg-zinc-700 text-[0.65rem] font-semibold text-white ring-2 ring-white"
                >
                    <span aria-hidden="true">{initials(user.name)}</span>
                    <span className="sr-only">Responsable: {user.name}</span>
                </span>
            ))}
        </span>
    );
}
