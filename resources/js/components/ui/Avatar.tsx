import { t } from '../i18n';

export type AvatarSize = 'xs' | 'sm' | 'md';

/** Everything an avatar needs: anyone with a name. */
export interface Person {
    id: number;
    name: string;
}

/** What separates a face from the one behind it, and whose attention it is asking for. */
export type AvatarRing = 'surface' | 'accent';

const rings: Record<AvatarRing, string> = {
    surface: 'ring-surface-raised',
    accent: 'ring-accent',
};

const sizes: Record<AvatarSize, string> = {
    xs: 'size-5 text-[0.625rem]',
    sm: 'size-6 text-[0.6875rem]',
    md: 'size-8 text-xs',
};

/** One tint per person, picked from the name so it never changes under them. */
const tints = [
    'bg-tint-rose text-tint-rose-text',
    'bg-tint-amber text-tint-amber-text',
    'bg-tint-lime text-tint-lime-text',
    'bg-tint-emerald text-tint-emerald-text',
    'bg-tint-teal text-tint-teal-text',
    'bg-tint-sky text-tint-sky-text',
    'bg-tint-indigo text-tint-indigo-text',
    'bg-tint-fuchsia text-tint-fuchsia-text',
];

export function initials(name: string): string {
    return name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((word) => word[0].toUpperCase())
        .join('');
}

export function tintOf(name: string): string {
    let hash = 0;
    for (const character of name) {
        hash = (hash * 31 + character.codePointAt(0)!) % 1_000_003;
    }

    return tints[hash % tints.length];
}

interface AvatarProps {
    user: Person;
    size?: AvatarSize;
    /** The screen-reader text. Pass an empty string when the surround already names the person. */
    description?: string;
    className?: string;
}

export default function Avatar({ user, size = 'sm', description, className = '' }: AvatarProps) {
    return (
        <span
            className={`inline-flex items-center justify-center rounded-full font-semibold
                ${sizes[size]} ${tintOf(user.name)} ${className}`}
        >
            <span aria-hidden="true">{initials(user.name)}</span>
            {description !== '' && <span className="sr-only">{description ?? user.name}</span>}
        </span>
    );
}

interface StackProps {
    users: Person[];
    size?: AvatarSize;
    max?: number;
    /** `accent` marks the stack as live, as the people watching the board do. */
    ring?: AvatarRing;
    description?: (user: Person) => string;
}

export function AvatarStack({ users, size = 'sm', max = 3, ring = 'surface', description }: StackProps) {
    if (users.length === 0) {
        return null;
    }

    const shown = users.length > max ? users.slice(0, max - 1) : users;
    const hidden = users.slice(shown.length);

    return (
        <span className="flex items-center -space-x-1">
            {shown.map((user) => (
                <Avatar
                    key={user.id}
                    user={user}
                    size={size}
                    description={description?.(user)}
                    className={`ring-2 ${rings[ring]}`}
                />
            ))}
            {hidden.length > 0 && (
                <span
                    className={`inline-flex items-center justify-center rounded-full bg-surface-active
                        font-semibold text-text-muted ring-2 ${rings[ring]} ${sizes[size]}`}
                >
                    <span aria-hidden="true">+{hidden.length}</span>
                    <span className="sr-only">
                        {t('layout.ui.and_others', { names: hidden.map((user) => user.name).join(', ') })}
                    </span>
                </span>
            )}
        </span>
    );
}
