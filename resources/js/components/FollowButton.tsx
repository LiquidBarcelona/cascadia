import { Link } from '@inertiajs/react';

interface FollowButtonProps {
    href: string;
    following: boolean;
    noun: string;
    subject: string;
}

export default function FollowButton({ href, following, noun, subject }: FollowButtonProps) {
    return (
        <Link
            href={href}
            method={following ? 'delete' : 'post'}
            as="button"
            preserveScroll
            title={
                following ? `Dejarás de recibir avisos de ${subject}` : `Recibirás avisos de los cambios de ${subject}`
            }
            className={`rounded-md border px-3 py-1.5 text-sm font-medium ${
                following
                    ? 'border-blue-300 bg-blue-50 text-blue-800 hover:bg-blue-100'
                    : 'border-zinc-300 hover:bg-zinc-100'
            }`}
        >
            {following ? `Dejar de seguir ${noun}` : `Seguir ${noun}`}
        </Link>
    );
}
