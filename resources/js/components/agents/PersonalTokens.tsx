import { Form, router } from '@inertiajs/react';
import { KeyRound, Trash2 } from 'lucide-react';
import { useState } from 'react';

import RelativeTime from '../RelativeTime';
import TextField from '../TextField';
import { t, tx } from '../i18n';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import RadioCard from '../ui/RadioCard';
import { onFailure, toast } from '../ui/Toast';
import { errorClasses, labelClasses } from '../ui/form';
import type { CreatedToken, PersonalToken, TokenScope, Workspace } from '../../types';
import CopyField from './CopyField';
import { claudeCodeCommand } from './connectLinks';

const scopes: TokenScope[] = ['write', 'read'];

interface Props {
    url: string;
    tokens: PersonalToken[];
    workspaces: Pick<Workspace, 'id' | 'name'>[];
    created: CreatedToken | null;
}

export default function PersonalTokens({ url, tokens, workspaces, created }: Props) {
    return (
        <div className="flex flex-col gap-5">
            {created && <NewSecret url={url} created={created} />}
            {/* A fresh form after each creation, with every choice back at its default. */}
            <NewTokenForm key={created?.secret ?? 'new'} workspaces={workspaces} />
            <TokenList tokens={tokens} />
        </div>
    );
}

/** The one and only time the secret is on screen. */
function NewSecret({ url, created }: { url: string; created: CreatedToken }) {
    return (
        <div role="status" className="flex flex-col gap-3 rounded-lg border border-accent-border bg-accent-soft p-4">
            <div>
                <p className="text-sm font-semibold">{t('agents.tokens.created_title', { name: created.name })}</p>
                <p className="text-sm text-text-muted">{t('agents.tokens.created_warning')}</p>
            </div>
            <CopyField value={created.secret} label={t('agents.tokens.secret_label')} />
            <p className="text-sm">{t('agents.tokens.command_title')}</p>
            <CopyField
                value={claudeCodeCommand(url, created.secret)}
                label={t('agents.connect.claude_code.command_label')}
            />
        </div>
    );
}

function NewTokenForm({ workspaces }: { workspaces: Pick<Workspace, 'id' | 'name'>[] }) {
    const [allWorkspaces, setAllWorkspaces] = useState(true);

    return (
        <Form
            action="/settings/agents/tokens"
            method="post"
            options={{ preserveScroll: true }}
            className="flex max-w-xl flex-col gap-4"
        >
            {({ errors, processing }) => (
                <>
                    <TextField
                        name="name"
                        label={t('agents.tokens.name')}
                        placeholder={t('agents.tokens.name_placeholder')}
                        error={errors.name}
                        required
                        maxLength={255}
                    />

                    <fieldset className="flex flex-col gap-1.5">
                        <legend className={`${labelClasses} mb-1.5`}>{t('agents.tokens.scope')}</legend>
                        <div className="grid gap-2 sm:grid-cols-2">
                            {scopes.map((scope) => (
                                <RadioCard
                                    key={scope}
                                    name="scope"
                                    value={scope}
                                    defaultChecked={scope === 'write'}
                                    title={t(`agents.tokens.scopes.${scope}`)}
                                    description={t(`agents.tokens.scope_descriptions.${scope}`)}
                                />
                            ))}
                        </div>
                        {errors.scope && <p className={errorClasses}>{errors.scope}</p>}
                    </fieldset>

                    <fieldset className="flex flex-col gap-2">
                        <legend className={`${labelClasses} mb-1.5`}>{t('agents.tokens.workspaces')}</legend>
                        <label className="flex cursor-pointer items-start gap-2 text-sm">
                            <input
                                type="radio"
                                name="all_workspaces"
                                value="1"
                                checked={allWorkspaces}
                                onChange={() => setAllWorkspaces(true)}
                                className="mt-0.5 size-3.5 accent-accent"
                            />
                            {t('agents.tokens.all_workspaces')}
                        </label>
                        <label className="flex cursor-pointer items-start gap-2 text-sm">
                            <input
                                type="radio"
                                name="all_workspaces"
                                value="0"
                                checked={!allWorkspaces}
                                onChange={() => setAllWorkspaces(false)}
                                className="mt-0.5 size-3.5 accent-accent"
                            />
                            {t('agents.tokens.chosen_workspaces')}
                        </label>
                        <div className="flex flex-col gap-1.5 pl-6">
                            {workspaces.map((workspace) => (
                                <label
                                    key={workspace.id}
                                    className="flex cursor-pointer items-center gap-2 text-sm has-disabled:cursor-default
                                        has-disabled:text-text-subtle"
                                >
                                    <input
                                        type="checkbox"
                                        name="workspace_ids[]"
                                        value={workspace.id}
                                        defaultChecked
                                        disabled={allWorkspaces}
                                        className="size-3.5 accent-accent"
                                    />
                                    {workspace.name}
                                </label>
                            ))}
                        </div>
                        {errors.workspace_ids && <p className={errorClasses}>{errors.workspace_ids}</p>}
                    </fieldset>

                    <Button type="submit" variant="primary" loading={processing} className="self-start">
                        <KeyRound aria-hidden="true" className="size-4" />
                        {t('agents.tokens.create')}
                    </Button>
                </>
            )}
        </Form>
    );
}

function TokenList({ tokens }: { tokens: PersonalToken[] }) {
    if (tokens.length === 0) {
        return <p className="text-sm text-text-muted">{t('agents.tokens.none')}</p>;
    }

    return (
        <ul
            aria-label={t('agents.tokens.list_label')}
            className="max-w-3xl divide-y divide-border rounded-lg border border-border bg-surface-raised"
        >
            {tokens.map((token) => (
                <li key={token.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5">
                    <div className="flex min-w-0 flex-col gap-1">
                        <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                            {token.name}
                            <Badge tone={token.scope === 'write' ? 'accent' : 'neutral'}>
                                {t(`agents.tokens.scopes.${token.scope}`)}
                            </Badge>
                        </p>
                        <p className="text-xs text-text-muted">
                            {token.workspaces === null
                                ? t('agents.tokens.every_workspace')
                                : token.workspaces.map((workspace) => workspace.name).join(', ')}
                        </p>
                        <p className="flex flex-wrap gap-x-3 text-xs text-text-subtle">
                            <span>
                                {tx('agents.tokens.created', { when: <RelativeTime timestamp={token.created_at} /> })}
                            </span>
                            {token.last_used_at ? (
                                <span>
                                    {tx('agents.tokens.last_used', {
                                        when: <RelativeTime timestamp={token.last_used_at} />,
                                    })}
                                </span>
                            ) : (
                                <span>{t('agents.tokens.never_used')}</span>
                            )}
                        </p>
                    </div>
                    <Button
                        variant="danger"
                        size="sm"
                        aria-label={t('agents.tokens.revoke_label', { name: token.name })}
                        onClick={() => revoke(token)}
                    >
                        <Trash2 aria-hidden="true" className="size-3.5" />
                        {t('agents.tokens.revoke')}
                    </Button>
                </li>
            ))}
        </ul>
    );
}

/** Revokes at once and offers to undo it, like every other removal. */
function revoke(token: PersonalToken) {
    const withdraw = toast(t('status.token_revoked', { token: token.name }), 'success', {
        label: t('common.undo'),
        run: () =>
            router.delete(`/access-tokens/${token.id}/revocation`, {
                preserveScroll: true,
                ...onFailure(`${t('agents.tokens.not_restored', { name: token.name })}.`),
            }),
    });

    router
        .optimistic<{ tokens: PersonalToken[] }>((props) => ({
            tokens: props.tokens.filter((other) => other.id !== token.id),
        }))
        .post(
            `/access-tokens/${token.id}/revocation`,
            {},
            {
                preserveScroll: true,
                ...onFailure(t('agents.tokens.not_revoked', { name: token.name }), withdraw),
            },
        );
}
