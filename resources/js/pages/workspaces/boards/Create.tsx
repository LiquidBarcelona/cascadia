import { Form, Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';

import TextField from '../../../components/TextField';
import { t } from '../../../components/i18n';
import Button from '../../../components/ui/Button';
import RadioCard from '../../../components/ui/RadioCard';
import { errorClasses, inputClasses, labelClasses } from '../../../components/ui/form';
import AppLayout from '../../../layouts/AppLayout';
import type { Board, Workspace } from '../../../types';

export default function Create({ workspace, boards }: { workspace: Workspace; boards: Board[] }) {
    return (
        <AppLayout>
            <div className="max-w-xl">
                <Link
                    href={`/workspaces/${workspace.id}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-text-muted transition-colors
                        hover:text-text"
                >
                    <ArrowLeft aria-hidden="true" className="size-3.5" />
                    {workspace.name}
                </Link>
                <h1 className="mt-1 text-xl font-semibold tracking-tight">{t('workspace.create_board.title')}</h1>
                <p className="mt-1.5 text-sm text-text-muted">{t('workspace.create_board.intro')}</p>

                <Form action={`/workspaces/${workspace.id}/boards`} method="post" className="mt-6 flex flex-col gap-4">
                    {({ errors, processing }) => (
                        <>
                            <TextField
                                name="name"
                                type="text"
                                label={t('workspace.name')}
                                error={errors.name}
                                required
                                maxLength={255}
                                autoFocus
                            />

                            <fieldset className="flex flex-col gap-2">
                                <legend className={labelClasses}>{t('workspace.create_board.visibility')}</legend>
                                <RadioCard
                                    name="visibility"
                                    value="workspace"
                                    defaultChecked
                                    title={t('workspace.visibility.workspace')}
                                    description={t('workspace.create_board.workspace_hint', {
                                        workspace: workspace.name,
                                    })}
                                />
                                <RadioCard
                                    name="visibility"
                                    value="private"
                                    title={t('workspace.visibility.private')}
                                    description={t('workspace.create_board.private_hint')}
                                />
                                {errors.visibility && <p className={errorClasses}>{errors.visibility}</p>}
                            </fieldset>

                            {boards.length > 0 && (
                                <div className="flex flex-col gap-1.5">
                                    <label htmlFor="source_board_id" className={labelClasses}>
                                        {t('workspace.create_board.start_from')}
                                    </label>
                                    <select
                                        id="source_board_id"
                                        name="source_board_id"
                                        defaultValue=""
                                        aria-describedby="source_board_id-help"
                                        className={`${inputClasses} w-full cursor-pointer`}
                                    >
                                        <option value="">{t('workspace.create_board.empty_board')}</option>
                                        {boards.map((board) => (
                                            <option key={board.id} value={board.id}>
                                                {t('workspace.create_board.copy_of', { board: board.name })}
                                            </option>
                                        ))}
                                    </select>
                                    <p id="source_board_id-help" className="text-xs text-text-subtle">
                                        {t('workspace.create_board.copy_help')}
                                    </p>
                                    {errors.source_board_id && <p className={errorClasses}>{errors.source_board_id}</p>}
                                </div>
                            )}

                            <div className="flex items-center gap-3">
                                <Button type="submit" variant="primary" loading={processing}>
                                    {t('workspace.create_board.submit')}
                                </Button>
                                <Link
                                    href={`/workspaces/${workspace.id}`}
                                    className="rounded-md px-2 py-1 text-sm font-medium text-text-muted
                                        transition-colors hover:bg-surface-hover hover:text-text"
                                >
                                    {t('common.cancel')}
                                </Link>
                            </div>
                        </>
                    )}
                </Form>
            </div>
        </AppLayout>
    );
}
