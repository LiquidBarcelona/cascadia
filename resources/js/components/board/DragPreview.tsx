import type { Card, Column, Label } from '../../types';
import CardTile from './CardTile';
import { CardCount } from './ColumnHeader';
import { StaticGrip } from './DragGrip';
import { cardsOf } from './dragItems';

/** How many cards a lifted column shows: enough to recognise it, not its whole contents. */
const PEEK = 4;

const lifted = 'pointer-events-none rotate-3 shadow-lg';

export function CardPreview({ card, labels, query }: { card: Card; labels: Label[]; query: string }) {
    return (
        <div className={lifted}>
            <CardTile card={card} labels={labels} query={query} handle={<StaticGrip className="mt-0.5" />} />
        </div>
    );
}

interface ColumnPreviewProps {
    column: Column;
    cards: Card[];
    labels: Label[];
    filtering: boolean;
}

export function ColumnPreview({ column, cards, labels, filtering }: ColumnPreviewProps) {
    const mine = cardsOf(cards, column.id);

    return (
        <div
            className={`flex max-h-full w-72 flex-col overflow-hidden rounded-lg border border-border bg-surface-sunken
                p-2 ${lifted}`}
        >
            <div className="flex items-start gap-1.5 pl-1">
                <StaticGrip className="mt-1" />
                <span className="min-w-0 flex-1 truncate py-1 text-sm font-semibold">{column.name}</span>
                <CardCount
                    visible={mine.length}
                    total={column.cards_count ?? mine.length}
                    filtering={filtering}
                    className="mt-1.5"
                />
            </div>
            <div className="mt-2 flex flex-col gap-1.5 p-0.5">
                {mine.slice(0, PEEK).map((card) => (
                    <CardTile key={card.id} card={card} labels={labels} query="" />
                ))}
            </div>
        </div>
    );
}
