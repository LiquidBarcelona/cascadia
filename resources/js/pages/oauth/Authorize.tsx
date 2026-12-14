import { router, usePage } from '@inertiajs/react';
import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';

import { t, tx } from '../../components/i18n';
import Button from '../../components/ui/Button';
import RadioCard from '../../components/ui/RadioCard';
import { errorClasses, labelClasses } from '../../components/ui/form';
import AuthLayout from '../../layouts/AuthLayout';
import type { SharedProps, TokenScope, Workspace } from '../../types';

const scopes: TokenScope[] = ['write', 'read'];

/** What the agent asked for, echoed back untouched so the server checks it once more. */
interface AuthorizationRequest {
    client_id: string;
    redirect_uri: string;
    code_challenge: string;
    state: string | null;
    resource: string | null;
    /** Whether the agent asked to stay connected past the hour its access token lasts. */
    offline_access: boolean;
}

interface Props {
    client: {
        name: string;
        logo_uri: string | null;
        redirect_host: string;
        is_local: boolean;
    };
    workspaces: Pick<Workspace, 'id' | 'name'>[];
    /** What the agent asked for, which the person can narrow but not widen past their own role. */
    permission: TokenScope;
    request: AuthorizationRequest;
}

export default function Authorize({ client, workspaces, permission, request }: Props) {
    const { auth, errors } = usePage<SharedProps>().props;
    const [scope, setScope] = useState<TokenScope>(permission);
    const [future, setFuture] = useState(true);
    const [chosen, setChosen] = useState(workspaces.map((workspace) => workspace.id));
    const [decision, setDecision] = useState<'allow' | 'cancel' | null>(null);
    const [brokenLogo, setBrokenLogo] = useState(false);

    // "Also the future ones" means every workspace, so the two choices move together...
    const toggle = (id: number, checked: boolean) => {
        setChosen((ids) => (checked ? [...ids, id] : ids.filter((other) => other !== id)));
        if (!checked) {
            setFuture(false);
        }
    };

    const includeFuture = (checked: boolean) => {
        setFuture(checked);
        if (checked) {
            setChosen(workspaces.map((workspace) => workspace.id));
        }
    };

    const decide = (taken: 'allow' | 'cancel') => {
        setDecision(taken);
        router.post(
            '/oauth/authorize',
            { ...request, decision: taken, scope, include_future: future, workspace_ids: chosen },
            { onError: () => setDecision(null) },
        );
    };

    return (
        <AuthLayout title={t('agents.consent.title', { client: client.name })}>
            <div className="flex flex-col gap-5">
                <div className="flex items-center gap-3">
                    {client.logo_uri && !brokenLogo && (
                        <img
                            src={client.logo_uri}
                            alt=""
                            onError={() => setBrokenLogo(true)}
                            className="size-10 rounded-lg border border-border"
                        />
                    )}
                    <div className="min-w-0">
                        <p className="text-sm text-text-muted">{t('agents.consent.lead')}</p>
                        <p className="mt-1 text-xs text-text-subtle">
                            {tx('agents.consent.returns_to', {
                                host: <strong className="text-text-muted">{client.redirect_host}</strong>,
                            })}
                        </p>
                    </div>
                </div>

                {client.is_local && (
                    <p
                        className="flex gap-2 rounded-lg border border-warning-border bg-warning-soft p-3 text-sm
                        text-warning-text"
                    >
                        <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                        {t('agents.consent.local_warning')}
                    </p>
                )}

                <fieldset className="flex flex-col gap-2">
                    <legend className={`${labelClasses} mb-1.5`}>{t('agents.consent.permission')}</legend>
                    {scopes.map((choice) => (
                        <RadioCard
                            key={choice}
                            name="scope"
                            value={choice}
                            checked={scope === choice}
                            onChange={() => setScope(choice)}
                            title={t(`agents.tokens.scopes.${choice}`)}
                            description={t(`agents.tokens.scope_descriptions.${choice}`)}
                        />
                    ))}
                </fieldset>

                <fieldset className="flex flex-col gap-1.5">
                    <legend className={`${labelClasses} mb-1.5`}>{t('agents.consent.workspaces')}</legend>
                    {workspaces.length === 0 && (
                        <p className="text-sm text-text-muted">{t('agents.consent.no_workspaces')}</p>
                    )}
                    {workspaces.map((workspace) => (
                        <label key={workspace.id} className="flex cursor-pointer items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                checked={chosen.includes(workspace.id)}
                                onChange={(event) => toggle(workspace.id, event.target.checked)}
                                className="size-3.5 accent-accent"
                            />
                            {workspace.name}
                        </label>
                    ))}
                    <label className="mt-1 flex cursor-pointer items-start gap-2 border-t border-border pt-2.5 text-sm">
                        <input
                            type="checkbox"
                            checked={future}
                            onChange={(event) => includeFuture(event.target.checked)}
                            className="mt-0.5 size-3.5 accent-accent"
                        />
                        {t('agents.consent.future_workspaces')}
                    </label>
                    {errors.workspace_ids && <p className={errorClasses}>{errors.workspace_ids}</p>}
                </fieldset>

                <div className="flex flex-col gap-2">
                    <Button
                        variant="primary"
                        loading={decision === 'allow'}
                        disabled={decision !== null || (!future && chosen.length === 0)}
                        onClick={() => decide('allow')}
                    >
                        {t('agents.consent.allow')}
                    </Button>
                    <Button disabled={decision !== null} onClick={() => decide('cancel')}>
                        {t('agents.consent.cancel')}
                    </Button>
                </div>

                {auth.user && (
                    <p className="text-center text-xs text-text-subtle">
                        {t('agents.consent.signed_in_as', { name: auth.user.name })}
                    </p>
                )}
            </div>
        </AuthLayout>
    );
}
