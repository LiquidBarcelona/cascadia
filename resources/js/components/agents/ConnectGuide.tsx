import { ExternalLink } from 'lucide-react';
import { type KeyboardEvent, type ReactNode, useRef, useState } from 'react';

import { type TranslationKey, t } from '../i18n';
import { buttonClasses } from '../ui/Button';
import CopyField from './CopyField';
import { claudeCodeCommand, claudeLink, cursorLink, vscodeLink } from './connectLinks';

type Agent = 'claude' | 'chatgpt' | 'claude_code' | 'cursor' | 'vscode' | 'others';

const agents: Agent[] = ['claude', 'chatgpt', 'claude_code', 'cursor', 'vscode', 'others'];

/** The server URL, and one tab per agent with just the steps it needs. */
export default function ConnectGuide({ url }: { url: string }) {
    const [current, setCurrent] = useState<Agent>('claude');
    const tabs = useRef<Partial<Record<Agent, HTMLButtonElement | null>>>({});

    const focus = (agent: Agent) => {
        setCurrent(agent);
        tabs.current[agent]?.focus();
    };

    const onKeyDown = (event: KeyboardEvent) => {
        const index = agents.indexOf(current);
        const moves: Record<string, number> = {
            ArrowRight: (index + 1) % agents.length,
            ArrowLeft: (index - 1 + agents.length) % agents.length,
            Home: 0,
            End: agents.length - 1,
        };
        if (event.key in moves) {
            event.preventDefault();
            focus(agents[moves[event.key]]);
        }
    };

    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
                <p className="text-sm font-medium">{t('agents.connect.url_label')}</p>
                <CopyField value={url} label={t('agents.connect.url_label')} />
            </div>

            <div>
                <div
                    role="tablist"
                    aria-label={t('agents.connect.agents_label')}
                    onKeyDown={onKeyDown}
                    className="flex flex-wrap gap-1 border-b border-border"
                >
                    {agents.map((agent) => (
                        <button
                            key={agent}
                            ref={(element) => {
                                tabs.current[agent] = element;
                            }}
                            type="button"
                            role="tab"
                            id={`agent-tab-${agent}`}
                            aria-selected={current === agent}
                            aria-controls={`agent-panel-${agent}`}
                            tabIndex={current === agent ? 0 : -1}
                            onClick={() => setCurrent(agent)}
                            className="-mb-px cursor-pointer border-b-2 border-transparent px-3 py-2 text-sm font-medium
                                text-text-muted transition-colors max-sm:min-h-11 hover:text-text
                                aria-selected:border-accent aria-selected:text-text"
                        >
                            {t(`agents.connect.${agent}.tab` as TranslationKey)}
                        </button>
                    ))}
                </div>

                <div
                    role="tabpanel"
                    id={`agent-panel-${current}`}
                    aria-labelledby={`agent-tab-${current}`}
                    className="flex flex-col gap-3 pt-4 text-sm"
                >
                    <Steps agent={current} url={url} />
                </div>
            </div>
        </div>
    );
}

function Steps({ agent, url }: { agent: Agent; url: string }) {
    switch (agent) {
        case 'claude':
            return (
                <>
                    <p>{t('agents.connect.claude.lead')}</p>
                    <InstallLink href={claudeLink(url)} external>
                        {t('agents.connect.claude.button')}
                    </InstallLink>
                    <Note>{t('agents.connect.claude.team_note')}</Note>
                    <Note>{t('agents.connect.claude.files_note')}</Note>
                </>
            );
        case 'chatgpt':
            return (
                <>
                    <p>{t('agents.connect.chatgpt.lead')}</p>
                    <ol className="list-decimal space-y-1 pl-5">
                        <li>{t('agents.connect.chatgpt.step_plugins')}</li>
                        <li>{t('agents.connect.chatgpt.step_add')}</li>
                        <li>{t('agents.connect.chatgpt.step_paste')}</li>
                    </ol>
                    <Note>{t('agents.connect.chatgpt.plans_note')}</Note>
                </>
            );
        case 'claude_code':
            return (
                <>
                    <p>{t('agents.connect.claude_code.lead')}</p>
                    <CopyField value={claudeCodeCommand(url)} label={t('agents.connect.claude_code.command_label')} />
                    <p>{t('agents.connect.claude_code.then')}</p>
                </>
            );
        case 'cursor':
            return (
                <>
                    <p>{t('agents.connect.cursor.lead')}</p>
                    <InstallLink href={cursorLink(url)}>{t('agents.connect.cursor.button')}</InstallLink>
                </>
            );
        case 'vscode':
            return (
                <>
                    <p>{t('agents.connect.vscode.lead')}</p>
                    <InstallLink href={vscodeLink(url)}>{t('agents.connect.vscode.button')}</InstallLink>
                </>
            );
        case 'others':
            return (
                <>
                    <p>{t('agents.connect.others.lead')}</p>
                    <p>
                        <a href="#tokens" className="text-accent-text underline-offset-2 hover:underline">
                            {t('agents.connect.others.token_hint')}
                        </a>
                    </p>
                </>
            );
    }
}

/** Opens the agent itself: a website in a new tab, or an app through its own link scheme. */
function InstallLink({ href, external = false, children }: { href: string; external?: boolean; children: ReactNode }) {
    return (
        <a
            href={href}
            {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            className={buttonClasses({ variant: 'primary', className: 'self-start' })}
        >
            {children}
            {external && <ExternalLink aria-hidden="true" className="size-3.5" />}
        </a>
    );
}

function Note({ children }: { children: ReactNode }) {
    return <p className="text-text-muted">{children}</p>;
}
