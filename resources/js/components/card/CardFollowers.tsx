import type { Card } from '../../types';
import FollowButton from '../FollowButton';
import { t } from '../i18n';
import Avatar from '../ui/Avatar';

/** Who gets told about this card, and the current user's own switch. */
export default function CardFollowers({ card, following }: { card: Card; following: boolean }) {
    const followers = card.followers ?? [];

    return (
        <section aria-labelledby="card-followers-title">
            <h3 id="card-followers-title" className="text-sm font-medium text-text">
                {t('card.followers.title')}
            </h3>
            {followers.length === 0 ? (
                // «Nadie», as the other properties say «Ninguna» or «Sin fecha»: one word for an empty one.
                <p className="mt-1 text-sm text-text-muted">{t('card.nobody')}</p>
            ) : (
                <ul className="mt-1.5 flex flex-col gap-1">
                    {followers.map((follower) => (
                        <li key={follower.id} className="flex items-center gap-1.5 text-sm text-text">
                            <Avatar user={follower} size="xs" description="" />
                            <span className="truncate">{follower.name}</span>
                        </li>
                    ))}
                </ul>
            )}
            <div className="mt-2">
                <FollowButton
                    href={`/cards/${card.id}/follow`}
                    following={following}
                    noun={t('card.followers.noun')}
                    subject={t('card.followers.subject')}
                />
            </div>
        </section>
    );
}
