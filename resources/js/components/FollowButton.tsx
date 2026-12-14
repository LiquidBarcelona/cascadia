import { Link } from '@inertiajs/react';
import { Bell, BellOff } from 'lucide-react';

import { t } from './i18n';
import { buttonClasses } from './ui/Button';
import { iconButtonClasses } from './ui/IconButton';
import Tooltip, { type TooltipAlign } from './ui/Tooltip';

interface FollowButtonProps {
    href: string;
    following: boolean;
    /** Already translated, as the button names it: 'card' in “Follow card”. */
    noun: string;
    /** Already translated, as the hint names it: 'this card' in “You'll be notified of changes to this card”. */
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
    const action = t(following ? 'layout.ui.follow.unfollow' : 'layout.ui.follow.follow', { noun });
    const hint = t(following ? 'layout.ui.follow.unfollow_hint' : 'layout.ui.follow.follow_hint', { subject });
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
