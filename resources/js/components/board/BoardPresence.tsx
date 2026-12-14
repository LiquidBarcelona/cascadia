import { usePage } from '@inertiajs/react';
import { echoIsConfigured, usePresenceChannel } from '@laravel/echo-react';
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from 'react';

import type { Board, SharedProps } from '../../types';
import { t } from '../i18n';
import { AvatarStack, type Person } from '../ui/Avatar';
import Tooltip from '../ui/Tooltip';

/** Someone on the board right now, and the card they have open, if any. */
export interface Viewer extends Person {
    cardId: number | null;
}

const ViewersContext = createContext<Viewer[]>([]);

/** Everyone looking at the board, this member included; empty without Reverb. */
export function useViewers(): Viewer[] {
    return useContext(ViewersContext);
}

/** The other people with this card open. */
export function useCardViewers(cardId: number): Viewer[] {
    const me = usePage<SharedProps>().props.auth.user;

    return useViewers().filter((viewer) => viewer.cardId === cardId && viewer.id !== me?.id);
}

interface Props {
    board: Board;
    /** The card this member has open, which the others see on its tile. */
    cardId: number | null;
    children: ReactNode;
}

/**
 * Who else is on the board, over a Reverb presence channel.
 *
 * The channel itself says who is here; which card each of them has open travels
 * as a client event between the browsers, since the server has nothing to say
 * about it. Everyone answers a newcomer with their own card, so a browser that
 * arrives late still learns where the others are.
 */
export default function BoardPresence({ board, cardId, children }: Props) {
    if (!echoIsConfigured()) {
        return <>{children}</>;
    }

    return (
        <LiveViewers board={board} cardId={cardId}>
            {children}
        </LiveViewers>
    );
}

/** What a browser whispers to the others when it opens or closes a card. */
interface Viewing {
    id: number;
    card_id: number | null;
}

/** Reverb stamps the sender onto a client event, so `user_id` is the one nobody can make up. */
function senderOf({ id, user_id }: Viewing & { user_id?: string }): number {
    return user_id === undefined ? id : Number(user_id);
}

/** Long enough for a browser that has just joined to be listening when the answers arrive. */
const ANSWER_DELAY = 250;

function LiveViewers({ board, cardId, children }: Props) {
    const myId = usePage<SharedProps>().props.auth.user?.id ?? 0;
    const { channel } = usePresenceChannel<'reverb'>(`boards.${board.id}`);
    const [viewers, setViewers] = useState<Viewer[]>([]);
    const open = useRef(cardId);
    open.current = cardId;

    useEffect(() => {
        const presence = channel();
        if (!presence) {
            return;
        }

        const answers: ReturnType<typeof setTimeout>[] = [];
        const answer = () =>
            answers.push(
                setTimeout(
                    () => presence.whisper('viewing', { id: myId, card_id: open.current } satisfies Viewing),
                    ANSWER_DELAY,
                ),
            );

        presence
            .here((here: Person[]) => {
                setViewers(here.map((member) => seat(member, member.id === myId ? open.current : null)));
                answer();
            })
            .joining((member: Person) => {
                setViewers((present) => [...without(present, member.id), seat(member, null)]);
                answer();
            })
            .leaving((member: Person) => setViewers((present) => without(present, member.id)));

        presence.listenForWhisper('viewing', (viewing: Viewing & { user_id?: string }) =>
            setViewers((present) =>
                present.map((viewer) =>
                    viewer.id === senderOf(viewing) ? { ...viewer, cardId: viewing.card_id } : viewer,
                ),
            ),
        );

        return () => answers.forEach(clearTimeout);
    }, [channel, myId]);

    // The first run is the card the subscription itself announces, so only later changes travel.
    const told = useRef(cardId);
    useEffect(() => {
        if (told.current === cardId) {
            return;
        }
        told.current = cardId;
        channel()?.whisper('viewing', { id: myId, card_id: cardId } satisfies Viewing);
        setViewers((present) => present.map((viewer) => (viewer.id === myId ? { ...viewer, cardId } : viewer)));
    }, [channel, cardId, myId]);

    return <ViewersContext.Provider value={viewers}>{children}</ViewersContext.Provider>;
}

function seat(member: Person, cardId: number | null): Viewer {
    return { id: member.id, name: member.name, cardId };
}

function without(viewers: Viewer[], id: number): Viewer[] {
    return viewers.filter((viewer) => viewer.id !== id);
}

/** The faces in the board header: everyone here, as long as this member is not alone. */
export function BoardViewers() {
    const viewers = useViewers();
    if (viewers.length < 2) {
        return null;
    }

    const names = viewers.map((viewer) => viewer.name).join(', ');

    return (
        <Tooltip label={t('board.presence.viewing', { names })} align="end">
            <span role="img" aria-label={t('board.presence.viewing_label', { names })} className="flex px-0.5">
                <AvatarStack users={viewers} max={4} ring="accent" description={() => ''} />
            </span>
        </Tooltip>
    );
}
