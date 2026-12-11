import type { Card, Label } from '../../types';
import LabelBadge from '../LabelBadge';

export default function CardLabels({ card, labels }: { card: Card; labels: Label[] }) {
    const onCard = labelsOf(card, labels);
    if (onCard.length === 0) {
        return null;
    }

    return (
        <span className="flex flex-wrap gap-1">
            {onCard.map((label) => (
                <LabelBadge key={label.id} label={label} />
            ))}
        </span>
    );
}

export function labelsOf(card: Card, labels: Label[]): Label[] {
    return labels.filter((label) => card.labels?.some((onCard) => onCard.id === label.id));
}
