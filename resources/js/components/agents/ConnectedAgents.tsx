import { Bot, Unplug } from 'lucide-react';
import { useState } from 'react';

import RelativeTime from '../RelativeTime';
import { t, tx } from '../i18n';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import ConfirmDialog from '../ui/ConfirmDialog';
import type { AgentConnection } from '../../types';

interface Props {
    connections: AgentConnection[];
}

/** The agents the person authorized by signing in, and the way to cut one off. */
export default function ConnectedAgents({ connections }: Props) {
    if (connections.length === 0) {
        return <p className="text-sm text-text-muted">{t('agents.connections.none')}</p>;
    }

    return (
        <ul
            aria-label={t('agents.connections.list_label')}
            className="max-w-3xl divide-y divide-border rounded-lg border border-border bg-surface-raised"
        >
            {connections.map((connection) => (
                <li key={connection.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5">
                    <div className="flex min-w-0 items-start gap-3">
                        <Logo name={connection.name} src={connection.logo_uri} />
                        <div className="flex min-w-0 flex-col gap-1">
                            <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                                {connection.name}
                                <Badge tone={connection.scope === 'write' ? 'accent' : 'neutral'}>
                                    {t(`agents.tokens.scopes.${connection.scope}`)}
                                </Badge>
                            </p>
                            <p className="text-xs text-text-muted">
                                {connection.workspaces === null
                                    ? t('agents.connections.every_workspace')
                                    : connection.workspaces.map((workspace) => workspace.name).join(', ')}
                            </p>
                            <p className="flex flex-wrap gap-x-3 text-xs text-text-subtle">
                                <span>
                                    {tx('agents.connections.connected', {
                                        when: <RelativeTime timestamp={connection.created_at} />,
                                    })}
                                </span>
                                {connection.last_used_at ? (
                                    <span>
                                        {tx('agents.connections.last_used', {
                                            when: <RelativeTime timestamp={connection.last_used_at} />,
                                        })}
                                    </span>
                                ) : (
                                    <span>{t('agents.connections.never_used')}</span>
                                )}
                            </p>
                        </div>
                    </div>
                    <ConfirmDialog
                        title={t('agents.connections.disconnect_title', { name: connection.name })}
                        message={t('agents.connections.disconnect_message')}
                        confirmLabel={t('agents.connections.disconnect')}
                        href={`/connections/${connection.id}`}
                        failure={t('agents.connections.disconnect_failed', { name: connection.name })}
                        trigger={(open) => (
                            <Button
                                variant="danger"
                                size="sm"
                                aria-label={t('agents.connections.disconnect_label', { name: connection.name })}
                                onClick={open}
                            >
                                <Unplug aria-hidden="true" className="size-3.5" />
                                {t('agents.connections.disconnect')}
                            </Button>
                        )}
                    />
                </li>
            ))}
        </ul>
    );
}

/** The agent's own logo, and a plain icon for the agents that publish none. */
function Logo({ name, src }: { name: string; src: string | null }) {
    const [broken, setBroken] = useState(false);

    if (!src || broken) {
        return (
            <span
                aria-hidden="true"
                className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border
                    text-text-subtle"
            >
                <Bot className="size-4" />
            </span>
        );
    }

    return (
        <img
            src={src}
            alt={name}
            referrerPolicy="no-referrer"
            onError={() => setBroken(true)}
            className="size-8 shrink-0 rounded-lg border border-border object-contain"
        />
    );
}
