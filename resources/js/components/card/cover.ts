import type { Attachment, Card, LabelColour } from '../../types';
import { t } from '../i18n';
import { changeCard } from './changeCard';

export function hasCover(card: Card): boolean {
    return card.cover_colour !== null || card.cover_attachment_id !== null;
}

export function setColourCover(card: Card, colour: LabelColour) {
    if (card.cover_colour === colour) {
        return;
    }
    changeCard(card, {
        method: 'put',
        url: `/cards/${card.id}/cover`,
        data: { colour },
        apply: (shown) => ({ ...shown, cover_colour: colour, cover_attachment_id: null }),
        failure: t('card.cover.change_failed'),
    });
}

export function setImageCover(card: Card, image: Attachment) {
    if (card.cover_attachment_id === image.id) {
        return;
    }
    changeCard(card, {
        method: 'put',
        url: `/cards/${card.id}/cover`,
        data: { attachment_id: image.id },
        apply: (shown) => ({ ...shown, cover_colour: null, cover_attachment_id: image.id }),
        failure: t('card.cover.change_failed'),
    });
}

export function removeCover(card: Card) {
    changeCard(card, {
        method: 'delete',
        url: `/cards/${card.id}/cover`,
        apply: (shown) => ({ ...shown, cover_colour: null, cover_attachment_id: null }),
        failure: t('card.cover.remove_failed'),
    });
}
