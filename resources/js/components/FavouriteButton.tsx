import { Link } from '@inertiajs/react';
import { Star } from 'lucide-react';

import type { Board } from '../types';
import { iconButtonClasses } from './ui/IconButton';
import Tooltip from './ui/Tooltip';

interface FavouriteButtonProps {
    board: Board;
    favourite: boolean;
    /** Accessible name; defaults to "Favorito", enough when the board name is already beside it. */
    label?: string;
}

export default function FavouriteButton({ board, favourite, label = 'Favorito' }: FavouriteButtonProps) {
    return (
        <Tooltip label={favourite ? 'Quitar de favoritos' : 'Marcar como favorito'}>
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
