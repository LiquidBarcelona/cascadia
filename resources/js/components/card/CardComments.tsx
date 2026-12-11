import { Form, Link, usePage } from '@inertiajs/react';
import { useId, useRef, useState } from 'react';

import type { Card, Comment, SharedProps, User } from '../../types';

interface Props {
    card: Card;
    comments: Comment[];
    mentionable: User[];
}

export default function CardComments({ card, comments, mentionable }: Props) {
    const [formKey, setFormKey] = useState(0);

    return (
        <section aria-labelledby="card-comments-title" className="mt-6 border-t border-zinc-200 pt-4">
            <h3 id="card-comments-title" className="mb-3 text-sm font-medium">
                Comentarios
            </h3>
            {comments.length === 0 ? (
                <p className="text-sm text-zinc-600">Todavía no hay comentarios.</p>
            ) : (
                <ol className="flex flex-col gap-3">
                    {comments.map((comment) => (
                        <CommentItem key={comment.id} comment={comment} mentionable={mentionable} />
                    ))}
                </ol>
            )}
            <Form
                key={formKey}
                action={`/cards/${card.id}/comments`}
                method="post"
                errorBag="new-comment"
                options={{ preserveScroll: true }}
                onSuccess={() => setFormKey((key) => key + 1)}
                className="mt-3 flex flex-col gap-2"
            >
                {({ errors, processing }) => (
                    <>
                        <input type="hidden" name="_form" value="new-comment" />
                        <label htmlFor="new-comment-body" className="sr-only">
                            Nuevo comentario
                        </label>
                        <MentionTextarea
                            id="new-comment-body"
                            mentionable={mentionable}
                            placeholder="Escribe un comentario. Usa @ para mencionar a alguien."
                        />
                        {errors.body && <p className="text-sm text-red-600">{errors.body}</p>}
                        <button
                            type="submit"
                            disabled={processing}
                            className="self-start rounded-md bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
                        >
                            Comentar
                        </button>
                    </>
                )}
            </Form>
        </section>
    );
}

function CommentItem({ comment, mentionable }: { comment: Comment; mentionable: User[] }) {
    const { auth } = usePage<SharedProps>().props;
    const [editing, setEditing] = useState(false);
    const isAuthor = auth.user?.id === comment.user_id;
    const bag = `comment-${comment.id}`;

    return (
        <li className="text-sm">
            <p className="text-zinc-800">
                <span className="font-medium">{comment.user.name}</span>{' '}
                <time dateTime={comment.created_at} className="text-xs text-zinc-600">
                    {formatTime(comment.created_at)}
                </time>
            </p>
            {editing ? (
                <Form
                    action={`/comments/${comment.id}`}
                    method="put"
                    errorBag={bag}
                    options={{ preserveScroll: true }}
                    onSuccess={() => setEditing(false)}
                    className="mt-1 flex flex-col gap-2"
                >
                    {({ errors, processing }) => (
                        <>
                            <input type="hidden" name="_form" value={bag} />
                            <label htmlFor={`${bag}-body`} className="sr-only">
                                Texto del comentario
                            </label>
                            <MentionTextarea
                                id={`${bag}-body`}
                                mentionable={mentionable}
                                defaultValue={comment.body}
                                autoFocus
                            />
                            {errors.body && <p className="text-sm text-red-600">{errors.body}</p>}
                            <div className="flex items-center gap-2">
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="rounded-md bg-zinc-900 px-3 py-1 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
                                >
                                    Guardar
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setEditing(false)}
                                    className="px-2 py-1 text-sm text-zinc-600 hover:text-zinc-900"
                                >
                                    Cancelar
                                </button>
                            </div>
                        </>
                    )}
                </Form>
            ) : (
                <>
                    <p className="mt-1 whitespace-pre-line text-zinc-800">
                        <CommentBody comment={comment} />
                    </p>
                    {isAuthor && (
                        <span className="mt-1 flex gap-2 text-xs">
                            <button
                                type="button"
                                onClick={() => setEditing(true)}
                                className="text-zinc-600 underline hover:text-zinc-900"
                            >
                                Editar
                            </button>
                            <Link
                                href={`/comments/${comment.id}`}
                                method="delete"
                                as="button"
                                preserveScroll
                                className="text-zinc-600 underline hover:text-red-700"
                            >
                                Eliminar
                            </Link>
                        </span>
                    )}
                </>
            )}
        </li>
    );
}

function CommentBody({ comment }: { comment: Comment }) {
    const names = comment.mentions.map((user) => user.name).sort((a, b) => b.length - a.length);
    if (names.length === 0) {
        return comment.body;
    }

    const pattern = new RegExp(`(@(?:${names.map(escapeRegExp).join('|')}))(?![\\p{L}\\p{N}])`, 'giu');

    return comment.body.split(pattern).map((part, index) =>
        index % 2 === 1 ? (
            <mark key={index} className="rounded bg-sky-100 px-0.5 font-medium text-sky-900">
                {part}
            </mark>
        ) : (
            part
        ),
    );
}

interface MentionTextareaProps {
    id: string;
    mentionable: User[];
    defaultValue?: string;
    placeholder?: string;
    autoFocus?: boolean;
}

function MentionTextarea({ id, mentionable, defaultValue = '', placeholder, autoFocus }: MentionTextareaProps) {
    const textarea = useRef<HTMLTextAreaElement>(null);
    const listId = useId();
    const [value, setValue] = useState(defaultValue);
    const [query, setQuery] = useState<string | null>(null);
    const [active, setActive] = useState(0);

    const suggestions =
        query === null
            ? []
            : mentionable
                  .filter((user) => {
                      const name = user.name.toLowerCase();
                      const typed = query.toLowerCase();
                      return name.startsWith(typed) && name !== typed;
                  })
                  .slice(0, 6);
    const isOpen = suggestions.length > 0;

    const updateQuery = (element: HTMLTextAreaElement) => {
        const before = element.value.slice(0, element.selectionStart);
        const match = /(?:^|\s)@([^@\n]{0,30})$/u.exec(before);
        setQuery(match ? match[1] : null);
        setActive(0);
    };

    const choose = (user: User) => {
        const element = textarea.current;
        if (!element || query === null) {
            return;
        }
        const caret = element.selectionStart;
        const start = caret - query.length - 1;
        const inserted = `@${user.name} `;
        const next = value.slice(0, start) + inserted + value.slice(caret);
        setValue(next);
        setQuery(null);
        requestAnimationFrame(() => {
            element.focus();
            element.setSelectionRange(start + inserted.length, start + inserted.length);
        });
    };

    const onKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (!isOpen) {
            return;
        }
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const step = event.key === 'ArrowDown' ? 1 : -1;
            setActive((index) => (index + step + suggestions.length) % suggestions.length);
        } else if (event.key === 'Enter' || event.key === 'Tab') {
            event.preventDefault();
            choose(suggestions[active]);
        } else if (event.key === 'Escape') {
            // Escape would otherwise also close the card dialog...
            event.preventDefault();
            event.stopPropagation();
            setQuery(null);
        }
    };

    return (
        <div className="relative">
            <textarea
                ref={textarea}
                id={id}
                name="body"
                value={value}
                onChange={(event) => {
                    setValue(event.target.value);
                    updateQuery(event.target);
                }}
                onKeyDown={onKeyDown}
                onClick={(event) => updateQuery(event.currentTarget)}
                onBlur={() => setQuery(null)}
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={isOpen}
                aria-controls={listId}
                aria-activedescendant={isOpen ? `${listId}-${suggestions[active].id}` : undefined}
                required
                maxLength={5000}
                rows={3}
                placeholder={placeholder}
                autoFocus={autoFocus}
                className="w-full rounded-md border border-zinc-300 px-2 py-1 text-sm"
            />
            <ul
                id={listId}
                role="listbox"
                aria-label="Miembros del tablero"
                hidden={!isOpen}
                className="absolute left-0 z-10 mt-1 w-64 rounded-md border border-zinc-200 bg-white py-1 shadow-lg"
            >
                {suggestions.map((user, index) => (
                    <li
                        key={user.id}
                        id={`${listId}-${user.id}`}
                        role="option"
                        aria-selected={index === active}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => choose(user)}
                        className={`cursor-pointer px-3 py-1 text-sm ${index === active ? 'bg-zinc-100' : ''}`}
                    >
                        {user.name}
                    </li>
                ))}
            </ul>
        </div>
    );
}

function escapeRegExp(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function formatTime(timestamp: string): string {
    return new Date(timestamp).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' });
}
