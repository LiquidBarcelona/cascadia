import { usePage } from '@inertiajs/react';

import ConnectGuide from '../../components/agents/ConnectGuide';
import ConnectedAgents from '../../components/agents/ConnectedAgents';
import PersonalTokens from '../../components/agents/PersonalTokens';
import { t } from '../../components/i18n';
import AppLayout from '../../layouts/AppLayout';
import type { AgentConnection, CreatedToken, PersonalToken, Workspace } from '../../types';

interface Props {
    mcp_url: string;
    workspaces: Pick<Workspace, 'id' | 'name'>[];
    connections: AgentConnection[];
    tokens: PersonalToken[];
}

const helpTopics = ['no_consent', 'denied', 'remove'] as const;

export default function Agents({ mcp_url, workspaces, connections, tokens }: Props) {
    const created = (usePage().flash as { created_token?: CreatedToken }).created_token ?? null;

    return (
        <AppLayout>
            <div className="max-w-3xl">
                <h1 className="text-xl font-semibold tracking-tight">{t('agents.title')}</h1>
                <p className="mt-1 text-sm text-text-muted">{t('agents.intro')}</p>

                <section aria-labelledby="connect-title">
                    <h2 id="connect-title" className="mt-8 mb-3 text-sm font-semibold text-text-muted">
                        {t('agents.connect.title')}
                    </h2>
                    <ConnectGuide url={mcp_url} />
                </section>

                <section aria-labelledby="help-title">
                    <h2 id="help-title" className="mt-8 mb-3 text-sm font-semibold text-text-muted">
                        {t('agents.help.title')}
                    </h2>
                    <div className="divide-y divide-border rounded-lg border border-border bg-surface-raised">
                        {helpTopics.map((topic) => (
                            <details key={topic} className="group px-3 py-2.5 text-sm">
                                <summary className="cursor-pointer font-medium">
                                    {t(`agents.help.${topic}_question`)}
                                </summary>
                                <p className="mt-2 text-text-muted">{t(`agents.help.${topic}_answer`)}</p>
                            </details>
                        ))}
                    </div>
                </section>

                <section aria-labelledby="connections-title">
                    <h2 id="connections-title" className="mt-8 text-sm font-semibold text-text-muted">
                        {t('agents.connections.title')}
                    </h2>
                    <p className="mt-1 mb-4 text-sm text-text-muted">{t('agents.connections.intro')}</p>
                    <ConnectedAgents connections={connections} />
                </section>

                <section id="tokens" aria-labelledby="tokens-title" className="scroll-mt-16">
                    <h2 id="tokens-title" className="mt-8 text-sm font-semibold text-text-muted">
                        {t('agents.tokens.title')}
                    </h2>
                    <p className="mt-1 mb-4 text-sm text-text-muted">{t('agents.tokens.intro')}</p>
                    <PersonalTokens url={mcp_url} tokens={tokens} workspaces={workspaces} created={created} />
                </section>
            </div>
        </AppLayout>
    );
}
