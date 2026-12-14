import { Form, usePage } from '@inertiajs/react';
import { useId, useRef, useState } from 'react';

import type { Card, Comment, SharedProps, User } from '../../types';
import { t } from '../i18n';
import { usePausedLiveUpdates } from '../liveUpdates';
import RelativeTime from '../RelativeTime';
import Avatar from '../ui/Avatar';
import Button from '../ui/Button';
import ConfirmDialog from '../ui/ConfirmDialog';
import { compactInputClasses, errorClasses } from '../ui/form';

/** The new-comment form: it sits on top of the card's timeline. */
export function CommentComposer({ card, mentionable }: { card: Card; mentionable: User[] }) {
    const [formKey, setFormKey] = useState(0);

    return (
        <Form
            key={formKey}
            action={`/cards/${card.id}/comments`}
            method="post"
            errorBag="new-comment"
            options={{ preserveScroll: true }}
            onSuccess={() => setFormKey((key) => key + 1)}
            className="flex flex-col gap-2"
        >
            {({ errors, processing }) => (
                <>
                    <input type="hidden" name="_form" value="new-comment" />
                    <label htmlFor="new-comment-body" className="sr-only">
                        {t('card.comments.new')}
                    </label>
                    <MentionTextarea
                        id="new-comment-body"
                        mentionable={mentionable}
                        placeholder={t('card.comments.placeholder')}
                    />
                    {errors.body && <p className={errorClasses}>{errors.body}</p>}
                    <Button type="submit" variant="primary" size="sm" loading={processing} className="self-start">
                        {t('card.comments.submit')}
                    </Button>
                </>
            )}
        </Form>
    );
}

export function CommentItem({ comment, mentionable }: { comment: Comment; mentionable: User[] }) {
    const { auth } = usePage<SharedProps>().props;
    const [editing, setEditing] = useState(false);
    const isAuthor = auth.user?.id === comment.user_id;
    const bag = `comment-${comment.id}`;

    return (
        <li className="flex gap-2 text-sm">
            <Avatar user={comment.user} size="sm" description="" className="mt-0.5 shrink-0" />
            <div className="min-w-0 flex-1">
                <p className="text-text">
                    <span className="font-medium">{comment.user.name}</span>{' '}
                    <RelativeTime timestamp={comment.created_at} className="text-xs text-text-subtle" />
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
                                    {t('card.comments.body')}
                                </label>
                                <MentionTextarea
                                    id={`${bag}-body`}
                                    mentionable={mentionable}
                                    defaultValue={comment.body}
                                    autoFocus
                                />
                                {errors.body && <p className={errorClasses}>{errors.body}</p>}
                                <div className="flex items-center gap-2">
                                    <Button type="submit" variant="primary" size="sm" loading={processing}>
                                        {t('common.save')}
                                    </Button>
                                    <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
                                        {t('common.cancel')}
                                    </Button>
                                </div>
                            </>
                        )}
                    </Form>
                ) : (
                    <>
                        <p
                            className="mt-1 rounded-lg border border-border bg-surface-raised px-3 py-2 whitespace-pre-line
                                text-text"
                        >
                            <CommentBody comment={comment} />
                        </p>
                        {isAuthor && (
                            <span className="mt-1 flex gap-3 text-xs">
                                <button
                                    type="button"
                                    onClick={() => setEditing(true)}
                                    className="cursor-pointer font-medium text-text-muted hover:text-text"
                                >
                                    {t('common.edit')}
                                </button>
                                <ConfirmDialog
                                    title={t('card.comments.delete_title')}
                                    message={t('card.comments.delete_message')}
                                    confirmLabel={t('common.delete')}
                                    href={`/comments/${comment.id}`}
                                    failure={t('card.comments.delete_failed')}
                                    trigger={(open) => (
                                        <button
                                            type="button"
                                            onClick={open}
                                            className="cursor-pointer font-medium text-text-muted hover:text-danger-text"
                                        >
                                            {t('common.delete')}
                                        </button>
                                    )}
                                />
                            </span>
                        )}
                    </>
                )}
            </div>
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
            <mark key={index} className="rounded-sm bg-accent-soft px-0.5 font-medium text-accent-text">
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
    usePausedLiveUpdates(value.trim() !== '');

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
                className={`${compactInputClasses} w-full`}
            />
            <ul
                id={listId}
                role="listbox"
                aria-label={t('card.comments.members')}
                hidden={!isOpen}
                className="absolute left-0 z-20 mt-1 w-64 rounded-lg border border-border bg-surface-overlay py-1 shadow-md"
            >
                {suggestions.map((user, index) => (
                    <li
                        key={user.id}
                        id={`${listId}-${user.id}`}
                        role="option"
                        aria-selected={index === active}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => choose(user)}
                        className={`cursor-pointer px-3 py-1.5 text-sm ${index === active ? 'bg-surface-hover' : ''}`}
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
