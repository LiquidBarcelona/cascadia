import { Link } from '@inertiajs/react';
import { Bell, BellOff } from 'lucide-react';

import { buttonClasses } from './ui/Button';
import { iconButtonClasses } from './ui/IconButton';
import Tooltip, { type TooltipAlign } from './ui/Tooltip';

interface FollowButtonProps {
    href: string;
    following: boolean;
    noun: string;
    subject: string;
    /** Only the bell: the tooltip and the accessible name carry the words. */
    iconOnly?: boolean;
    align?: TooltipAlign;
}

export default function FollowButton({
    href,
    following,
    noun,
    subject,
    iconOnly = false,
    align = 'start',
}: FollowButtonProps) {
    const Icon = following ? BellOff : Bell;
    const action = following ? `Dejar de seguir ${noun}` : `Seguir ${noun}`;
    const hint = following
        ? `Dejarás de recibir avisos de ${subject}`
        : `Recibirás avisos de los cambios de ${subject}`;
    const variant = following ? 'accent' : 'secondary';

    return (
        <Tooltip align={align} label={iconOnly ? `${action}. ${hint}` : hint}>
            <Link
                href={href}
                method={following ? 'delete' : 'post'}
                as="button"
                preserveScroll
                aria-label={iconOnly ? action : undefined}
                className={
                    iconOnly ? iconButtonClasses({ variant, size: 'md' }) : buttonClasses({ variant, size: 'sm' })
                }
            >
                <Icon aria-hidden="true" className={iconOnly ? 'size-4' : 'size-3.5'} />
                {!iconOnly && action}
            </Link>
        </Tooltip>
    );
}
