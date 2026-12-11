import type { Card, Column, Label } from '../../types';
import { isPending } from './CardComposer';
import CardTile from './CardTile';
import type { CardDrag } from './useCardDrag';

interface CardListProps {
    column: Column;
    cards: Card[];
    labels: Label[];
    query: string;
    drag: CardDrag | null;
}

export default function CardList({ column, cards, labels, query, drag }: CardListProps) {
    if (cards.length === 0 && !drag) {
        return null;
    }

    const others = cards.filter((card) => card.id !== drag?.dragged?.id);
    const target = drag?.dragged && drag.target?.columnId === column.id ? drag.target.position : null;

    return (
        <ol
            className={`mt-2 flex min-h-8 flex-col gap-1.5 overflow-y-auto rounded-md p-0.5 transition-colors ${target !== null && others.length === 0 ? 'bg-accent-soft' : ''}`}
            aria-label="Tarjetas"
            onDragOver={(event) => {
                if (!drag?.dragged) {
                    return;
                }
                event.preventDefault();
                if (event.target === event.currentTarget) {
                    drag.over({ columnId: column.id, position: others.length });
                }
            }}
            onDrop={(event) => {
                event.preventDefault();
                drag?.drop();
            }}
        >
            {cards.map((card) => {
                const index = others.indexOf(card);
                const movable = drag !== null && !isPending(card);
                const lineAbove = target !== null && index !== -1 && index === target;
                const lineBelow =
                    target !== null && index !== -1 && index === others.length - 1 && target === others.length;

                return (
                    <li
                        key={card.id}
                        draggable={movable}
                        onDragStart={(event) => {
                            event.dataTransfer.effectAllowed = 'move';
                            event.dataTransfer.setData('text/plain', card.title);
                            drag?.start(card);
                        }}
                        onDragEnd={() => drag?.end()}
                        onDragOver={(event) => {
                            if (!drag?.dragged) {
                                return;
                            }
                            event.preventDefault();
                            event.stopPropagation();
                            if (index === -1) {
                                return;
                            }
                            const box = event.currentTarget.getBoundingClientRect();
                            const below = event.clientY > box.top + box.height / 2;
                            drag.over({
                                columnId: column.id,
                                position: below ? index + 1 : index,
                            });
                        }}
                        className={[
                            'relative',
                            drag?.dragged?.id === card.id ? 'opacity-40' : '',
                            lineAbove
                                ? 'before:absolute before:inset-x-0 before:-top-1 before:h-0.5 before:rounded-full before:bg-accent'
                                : '',
                            lineBelow
                                ? 'after:absolute after:inset-x-0 after:-bottom-1 after:h-0.5 after:rounded-full after:bg-accent'
                                : '',
                        ].join(' ')}
                    >
                        <CardTile card={card} labels={labels} query={query} draggable={movable} />
                    </li>
                );
            })}
        </ol>
    );
}
