import { Link } from '@inertiajs/react';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';

import ActivityList from '../../components/ActivityList';
import { t } from '../../components/i18n';
import AppLayout from '../../layouts/AppLayout';
import type { Activity as ActivityEntry, Board, Paginator, Workspace } from '../../types';

interface Props {
    board: Board;
    workspace: Workspace;
    activities: Paginator<ActivityEntry>;
}

export default function Activity({ board, workspace, activities }: Props) {
    return (
        <AppLayout>
            <Link
                href={`/boards/${board.id}`}
                className="inline-flex items-center gap-1 text-xs font-medium text-text-muted transition-colors
                    hover:text-text"
            >
                <ArrowLeft aria-hidden="true" className="size-3.5" />
                {board.name}
            </Link>
            <h1 className="mt-1 text-xl font-semibold tracking-tight">{t('activity.page.title')}</h1>
            <p className="mt-0.5 text-sm text-text-subtle">{workspace.name}</p>

            <div className="mt-5 max-w-2xl">
                {activities.data.length === 0 ? (
                    <p className="text-sm text-text-muted">{t('activity.page.empty')}</p>
                ) : (
                    <ActivityList activities={activities.data} showCard />
                )}
            </div>

            {activities.last_page > 1 && (
                <nav aria-label={t('activity.page.pages')} className="mt-6 flex flex-wrap gap-1 text-sm">
                    {activities.links.map((link, index) =>
                        link.url ? (
                            <Link
                                key={index}
                                href={link.url}
                                aria-current={link.active ? 'page' : undefined}
                                className={`inline-flex h-7 min-w-7 items-center justify-center gap-1 rounded-md px-2
                                    font-medium transition-colors ${
                                        link.active
                                            ? 'bg-accent text-text-on-accent'
                                            : 'text-text-muted hover:bg-surface-hover hover:text-text'
                                    }`}
                            >
                                <PageLabel label={link.label} />
                            </Link>
                        ) : (
                            <span
                                key={index}
                                className="inline-flex h-7 min-w-7 items-center justify-center gap-1 px-2
                                    text-text-subtle"
                            >
                                <PageLabel label={link.label} />
                            </span>
                        ),
                    )}
                </nav>
            )}
        </AppLayout>
    );
}

function PageLabel({ label }: { label: string }) {
    if (label.includes('Previous')) {
        return (
            <>
                <ChevronLeft aria-hidden="true" className="size-3.5" />
                {t('activity.page.previous')}
            </>
        );
    }
    if (label.includes('Next')) {
        return (
            <>
                {t('activity.page.next')}
                <ChevronRight aria-hidden="true" className="size-3.5" />
            </>
        );
    }

    return label;
}
