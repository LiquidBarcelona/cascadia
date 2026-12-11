import { Link } from '@inertiajs/react';
import { Bell, BellOff } from 'lucide-react';

import { buttonClasses } from './ui/Button';
import Tooltip from './ui/Tooltip';

interface FollowButtonProps {
    href: string;
    following: boolean;
    noun: string;
    subject: string;
}

export default function FollowButton({ href, following, noun, subject }: FollowButtonProps) {
    const Icon = following ? BellOff : Bell;

    return (
        <Tooltip
            align="start"
            label={
                following ? `Dejarás de recibir avisos de ${subject}` : `Recibirás avisos de los cambios de ${subject}`
            }
        >
            <Link
                href={href}
                method={following ? 'delete' : 'post'}
                as="button"
                preserveScroll
                className={buttonClasses({ variant: following ? 'accent' : 'secondary', size: 'sm' })}
            >
                <Icon aria-hidden="true" className="size-3.5" />
                {following ? `Dejar de seguir ${noun}` : `Seguir ${noun}`}
            </Link>
        </Tooltip>
    );
}
