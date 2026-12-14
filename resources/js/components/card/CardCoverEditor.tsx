import { Check, ImageOff } from 'lucide-react';

import type { Attachment, Card } from '../../types';
import { t } from '../i18n';
import { barClass, colourName, labelColours } from '../LabelBadge';
import { menuItemClasses } from '../ui/Menu';
import Popover from '../ui/Popover';
import { isImage } from './CardAttachments';
import { hasCover, removeCover, setColourCover, setImageCover } from './cover';
import PropertyTrigger from './PropertyTrigger';

export default function CardCoverEditor({ card, canEdit }: { card: Card; canEdit: boolean }) {
    if (!canEdit && !hasCover(card)) {
        return null;
    }

    const images = (card.attachments ?? []).filter(isImage);
    const shown = <CurrentCover card={card} images={images} />;

    return (
        <section aria-labelledby="card-cover-title">
            <h3 id="card-cover-title" className="text-sm font-medium text-text">
                {t('card.cover.title')}
            </h3>
            {canEdit ? (
                <Popover
                    label={t('card.cover.title')}
                    width="w-72"
                    trigger={(trigger) => (
                        <PropertyTrigger trigger={trigger} action={t('card.cover.change')}>
                            {shown}
                        </PropertyTrigger>
                    )}
                    onOpen={(panel) =>
                        (
                            panel.querySelector<HTMLElement>('[aria-pressed="true"]') ??
                            panel.querySelector<HTMLElement>('button')
                        )?.focus()
                    }
                >
                    {({ close }) => (
                        <div className="flex flex-col">
                            <fieldset className="border-b border-border p-3">
                                <legend className="float-left mb-2 text-xs font-medium text-text-muted">
                                    {t('card.cover.colour')}
                                </legend>
                                <div className="clear-left grid grid-cols-4 gap-2">
                                    {labelColours.map((colour) => {
                                        const chosen = card.cover_colour === colour.value;

                                        return (
                                            <button
                                                key={colour.value}
                                                type="button"
                                                aria-pressed={chosen}
                                                aria-label={colour.name}
                                                title={colour.name}
                                                onClick={() => {
                                                    close();
                                                    setColourCover(card, colour.value);
                                                }}
                                                className={`flex h-8 cursor-pointer items-center justify-center rounded-md
                                                    transition-opacity hover:opacity-80
                                                    focus-visible:outline-2 focus-visible:outline-offset-2
                                                    focus-visible:outline-accent ${colour.bar}`}
                                            >
                                                {chosen && (
                                                    <span className="rounded-full bg-surface-raised p-0.5 text-text shadow-xs">
                                                        <Check aria-hidden="true" className="size-3.5" />
                                                    </span>
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                            </fieldset>
                            <fieldset className="border-b border-border p-3">
                                <legend className="float-left mb-2 text-xs font-medium text-text-muted">
                                    {t('card.cover.image')}
                                </legend>
                                {images.length === 0 ? (
                                    <p className="clear-left text-sm text-text-muted">{t('card.cover.no_images')}</p>
                                ) : (
                                    <div className="clear-left grid grid-cols-3 gap-2">
                                        {images.map((image) => {
                                            const chosen = card.cover_attachment_id === image.id;

                                            return (
                                                <button
                                                    key={image.id}
                                                    type="button"
                                                    aria-pressed={chosen}
                                                    aria-label={image.name}
                                                    title={image.name}
                                                    onClick={() => {
                                                        close();
                                                        setImageCover(card, image);
                                                    }}
                                                    className={`h-14 cursor-pointer overflow-hidden rounded-md border-2
                                                        focus-visible:outline-2 focus-visible:outline-offset-2
                                                        focus-visible:outline-accent
                                                        ${chosen ? 'border-accent' : 'border-transparent'}`}
                                                >
                                                    <img
                                                        src={`/attachments/${image.id}`}
                                                        alt=""
                                                        loading="lazy"
                                                        className="size-full object-cover"
                                                    />
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </fieldset>
                            <div className="py-1">
                                <button
                                    type="button"
                                    aria-pressed={!hasCover(card)}
                                    onClick={() => {
                                        close();
                                        if (hasCover(card)) {
                                            removeCover(card);
                                        }
                                    }}
                                    className={menuItemClasses}
                                >
                                    <ImageOff aria-hidden="true" className="size-4 text-text-subtle" />
                                    {t('card.cover.none')}
                                </button>
                            </div>
                        </div>
                    )}
                </Popover>
            ) : (
                <div className="mt-1.5">{shown}</div>
            )}
        </section>
    );
}

function CurrentCover({ card, images }: { card: Card; images: Attachment[] }) {
    const image = images.find((attachment) => attachment.id === card.cover_attachment_id);

    if (card.cover_colour) {
        return (
            <span className="flex items-center gap-2">
                <span aria-hidden="true" className={`h-4 w-8 rounded-sm ${barClass(card.cover_colour)}`} />
                {colourName(card.cover_colour)}
            </span>
        );
    }
    if (image) {
        return (
            <span className="flex min-w-0 items-center gap-2">
                <img
                    src={`/attachments/${image.id}`}
                    alt=""
                    loading="lazy"
                    className="h-6 w-10 shrink-0 rounded-sm object-cover"
                />
                <span className="truncate">{image.name}</span>
            </span>
        );
    }

    return <span className="text-text-muted">{t('card.cover.none')}</span>;
}
