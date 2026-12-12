import type { Label } from '../../types';
import { labelsOf } from '../card/CardLabels';
import { barClass } from '../LabelBadge';
import { type Ghost, GHOST_DURATION } from './useCardMotion';

/**
 * The cards that have just left the board, fading where they were.
 *
 * They are drawn over everything and out of the layout, so the column closes
 * its gap at once and the cards below it slide up while this fades away. Not a
 * tile: it is on screen for a moment and takes no clicks.
 */
export default function CardGhosts({ ghosts, labels }: { ghosts: Ghost[]; labels: Label[] }) {
    if (ghosts.length === 0) {
        return null;
    }

    return (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
            {ghosts.map((ghost) => (
                <div
                    key={ghost.card.id}
                    style={{
                        left: `${ghost.left}px`,
                        top: `${ghost.top}px`,
                        width: `${ghost.width}px`,
                        animationDuration: `${GHOST_DURATION}ms`,
                    }}
                    className="absolute flex animate-card-out flex-col gap-1 rounded-md border border-border
                        bg-surface-raised px-2 py-1.5 text-sm shadow-xs"
                >
                    <span className="flex flex-wrap gap-1">
                        {labelsOf(ghost.card, labels).map((label) => (
                            <span key={label.id} className={`h-2 w-10 rounded-full ${barClass(label.colour)}`} />
                        ))}
                    </span>
                    <span className="line-clamp-4 break-words text-text">{ghost.card.title}</span>
                </div>
            ))}
        </div>
    );
}
