import { Link } from '@inertiajs/react';
import { Star } from 'lucide-react';

import type { Board } from '../types';
import { t } from './i18n';
import { iconButtonClasses } from './ui/IconButton';
import Tooltip from './ui/Tooltip';

interface FavouriteButtonProps {
    board: Board;
    favourite: boolean;
    /** Accessible name; defaults to "Favourite", enough when the board name is already beside it. */
    label?: string;
}

export default function FavouriteButton({
    board,
    favourite,
    label = t('layout.ui.favourite.label'),
}: FavouriteButtonProps) {
    return (
        <Tooltip label={t(favourite ? 'layout.ui.favourite.remove' : 'layout.ui.favourite.add')}>
            <Link
                href={`/boards/${board.id}/favourite`}
                method={favourite ? 'delete' : 'post'}
                as="button"
                preserveScroll
                aria-pressed={favourite}
                aria-label={label}
                className={iconButtonClasses({ size: 'sm' })}
            >
                <Star
                    aria-hidden="true"
                    className={`size-4 ${favourite ? 'text-favourite' : ''}`}
                    fill={favourite ? 'currentColor' : 'none'}
                />
            </Link>
        </Tooltip>
    );
}
