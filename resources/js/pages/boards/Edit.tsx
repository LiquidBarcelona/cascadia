import { Form, Link, router, usePage } from '@inertiajs/react';
import { ArrowLeft, Plus, Trash2, UserMinus } from 'lucide-react';
import { useState } from 'react';

import { type TranslationKey, t } from '../../components/i18n';
import LabelBadge, { labelColours } from '../../components/LabelBadge';
import BackgroundPicker from '../../components/board/BackgroundPicker';
import { backgroundOf } from '../../components/board/backgrounds';
import { toast } from '../../components/ui/Toast';
import ActionButton from '../../components/ui/ActionButton';
import Avatar from '../../components/ui/Avatar';
import Button from '../../components/ui/Button';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import RadioCard from '../../components/ui/RadioCard';
import { compactInputClasses, errorClasses, inputClasses, labelClasses } from '../../components/ui/form';
import AppLayout from '../../layouts/AppLayout';
import type { Board, BoardBackground, BoardMember, BoardRole, Label, SharedProps, User, Workspace } from '../../types';

const roleOptions: { value: BoardRole; label: TranslationKey }[] = [
    { value: 'admin', label: 'board.settings.roles.admin' },
    { value: 'member', label: 'board.settings.roles.member' },
    { value: 'observer', label: 'board.settings.roles.observer' },
];

interface Props {
    board: Board;
    workspace: Workspace;
    members: BoardMember[];
    candidates: User[];
    labels: Label[];
}

export default function Edit({ board, workspace, members, candidates, labels }: Props) {
    const { auth } = usePage<SharedProps>().props;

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
            <h1 className="mt-1 text-xl font-semibold tracking-tight">{t('board.settings.title')}</h1>

            <h2 className="mt-7 text-sm font-semibold text-text-muted">{t('board.settings.visibility')}</h2>
            <Form
                action={`/boards/${board.id}`}
                method="put"
                options={{ preserveScroll: true }}
                className="mt-3 max-w-xl"
            >
                {({ processing, submit }) => (
                    <fieldset disabled={processing} className="flex flex-col gap-2">
                        <legend className="sr-only">{t('board.settings.visibility_legend')}</legend>
                        <RadioCard
                            name="visibility"
                            value="private"
                            defaultChecked={board.visibility === 'private'}
                            onChange={() => submit()}
                            title={t('board.settings.private')}
                            description={t('board.settings.private_description')}
                        />
                        <RadioCard
                            name="visibility"
                            value="workspace"
                            defaultChecked={board.visibility === 'workspace'}
                            onChange={() => submit()}
                            title={t('board.settings.workspace')}
                            description={t('board.settings.workspace_description', { workspace: workspace.name })}
                        />
                    </fieldset>
                )}
            </Form>

            <h2 className="mt-8 text-sm font-semibold text-text-muted">{t('board.settings.background')}</h2>
            <BackgroundSettings board={board} />

            <h2 className="mt-8 text-sm font-semibold text-text-muted">{t('board.settings.members')}</h2>
            <ul className="mt-3 max-w-xl divide-y divide-border rounded-lg border border-border bg-surface-raised">
                {members.map((member) => (
                    <li key={member.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5">
                        <div className="flex min-w-0 items-center gap-2.5">
                            <Avatar user={member} size="md" description="" />
                            <div className="min-w-0">
                                <p className="text-sm font-medium">
                                    {member.name}
                                    {member.id === auth.user?.id && (
                                        <span className="font-normal text-text-subtle"> {t('board.settings.you')}</span>
                                    )}
                                </p>
                                <p className="truncate text-xs text-text-subtle">{member.email}</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <RoleForm board={board} member={member} />
                            <ActionButton
                                href={`/boards/${board.id}/members/${member.id}`}
                                method="delete"
                                failure={t('board.settings.remove_failed', { name: member.name })}
                                variant="danger"
                                size="sm"
                                aria-label={t('board.settings.remove_label', { name: member.name })}
                            >
                                <UserMinus aria-hidden="true" className="size-3.5" />
                                {t('common.remove')}
                            </ActionButton>
                        </div>
                    </li>
                ))}
            </ul>

            <h2 className="mt-8 text-sm font-semibold text-text-muted">{t('board.settings.add_person')}</h2>
            {candidates.length === 0 ? (
                <p className="mt-3 text-sm text-text-muted">{t('board.settings.everyone_added')}</p>
            ) : (
                <Form
                    action={`/boards/${board.id}/members`}
                    method="post"
                    options={{ preserveScroll: true }}
                    resetOnSuccess
                    className="mt-3 flex max-w-xl flex-col gap-3 sm:flex-row sm:items-start"
                >
                    {({ errors, processing }) => (
                        <>
                            <div className="flex flex-1 flex-col gap-1.5">
                                <label htmlFor="user_id" className={labelClasses}>
                                    {t('board.settings.person')}
                                </label>
                                <select
                                    id="user_id"
                                    name="user_id"
                                    required
                                    className={`${inputClasses} w-full cursor-pointer`}
                                >
                                    {candidates.map((candidate) => (
                                        <option key={candidate.id} value={candidate.id}>
                                            {candidate.name} ({candidate.email})
                                        </option>
                                    ))}
                                </select>
                                {errors.user_id && <p className={errorClasses}>{errors.user_id}</p>}
                            </div>
                            <div className="flex flex-col gap-1.5">
                                <label htmlFor="role" className={labelClasses}>
                                    {t('board.settings.role')}
                                </label>
                                <select
                                    id="role"
                                    name="role"
                                    defaultValue="member"
                                    className={`${inputClasses} w-full cursor-pointer`}
                                >
                                    <RoleOptions />
                                </select>
                                {errors.role && <p className={errorClasses}>{errors.role}</p>}
                            </div>
                            <Button type="submit" variant="primary" loading={processing} className="sm:mt-7">
                                <Plus aria-hidden="true" className="size-4" />
                                {t('common.add')}
                            </Button>
                        </>
                    )}
                </Form>
            )}

            <h2 className="mt-8 text-sm font-semibold text-text-muted">{t('board.settings.labels')}</h2>
            <p className="mt-1 text-sm text-text-muted">{t('board.settings.labels_hint')}</p>
            {labels.length > 0 && (
                <ul className="mt-3 max-w-xl divide-y divide-border rounded-lg border border-border bg-surface-raised">
                    {labels.map((label) => (
                        <li key={label.id} className="px-3 py-3">
                            <LabelForm label={label} />
                        </li>
                    ))}
                </ul>
            )}
            <Form
                action={`/boards/${board.id}/labels`}
                method="post"
                errorBag="new-label"
                options={{ preserveScroll: true }}
                resetOnSuccess
                className="mt-3 max-w-xl rounded-lg border border-dashed border-border-strong p-3"
            >
                {({ errors, processing }) => (
                    <>
                        <input type="hidden" name="_form" value="new-label" />
                        <h3 className="mb-2.5 text-sm font-medium">{t('board.settings.new_label')}</h3>
                        <LabelFields formName="new-label" errors={errors} />
                        <Button type="submit" variant="primary" loading={processing} className="mt-3">
                            {t('board.settings.create_label')}
                        </Button>
                    </>
                )}
            </Form>
        </AppLayout>
    );
}

function RoleForm({ board, member }: { board: Board; member: BoardMember }) {
    return (
        <Form
            action={`/boards/${board.id}/members/${member.id}`}
            method="put"
            options={{ preserveScroll: true }}
            className="flex flex-col items-end gap-1"
        >
            {({ errors, processing, submit }) => (
                <>
                    <label className="flex items-center gap-2 text-sm">
                        <span className="sr-only">{t('board.settings.role_of', { name: member.name })}</span>
                        <select
                            name="role"
                            defaultValue={member.join.role}
                            disabled={processing}
                            onChange={() => submit()}
                            className={`${compactInputClasses} cursor-pointer`}
                        >
                            <RoleOptions />
                        </select>
                    </label>
                    {errors.role && <p className={errorClasses}>{errors.role}</p>}
                </>
            )}
        </Form>
    );
}

function RoleOptions() {
    return roleOptions.map((option) => (
        <option key={option.value} value={option.value}>
            {t(option.label)}
        </option>
    ));
}

function LabelForm({ label }: { label: Label }) {
    const formName = `label-${label.id}`;

    return (
        <Form
            action={`/labels/${label.id}`}
            method="put"
            errorBag={formName}
            options={{ preserveScroll: true }}
            className="flex flex-col gap-2.5"
        >
            {({ errors, processing }) => (
                <>
                    <input type="hidden" name="_form" value={formName} />
                    <span className="self-start">
                        <LabelBadge label={label} />
                    </span>
                    <LabelFields formName={formName} label={label} errors={errors} />
                    <div className="flex items-center gap-2">
                        <Button type="submit" size="sm" loading={processing}>
                            {t('common.save')}
                        </Button>
                        <ConfirmDialog
                            title={t('board.settings.delete_label_title')}
                            message={t('board.settings.delete_label_message', { label: label.name })}
                            confirmLabel={t('common.delete')}
                            href={`/labels/${label.id}`}
                            failure={t('board.settings.delete_label_failed', { label: label.name })}
                            trigger={(open) => (
                                <Button
                                    variant="danger"
                                    size="sm"
                                    onClick={open}
                                    aria-label={t('board.settings.delete_label', { label: label.name })}
                                >
                                    <Trash2 aria-hidden="true" className="size-3.5" />
                                    {t('common.delete')}
                                </Button>
                            )}
                        />
                    </div>
                </>
            )}
        </Form>
    );
}

interface LabelFieldsProps {
    formName: string;
    label?: Label;
    errors: Record<string, string>;
}

function LabelFields({ formName, label, errors }: LabelFieldsProps) {
    return (
        <div className="flex flex-col gap-2.5">
            <div className="flex flex-col gap-1.5">
                <label htmlFor={`${formName}-name`} className={labelClasses}>
                    {t('board.settings.name')}
                </label>
                <input
                    id={`${formName}-name`}
                    name="name"
                    defaultValue={label?.name}
                    required
                    maxLength={50}
                    className={`${inputClasses} w-full max-w-xs`}
                />
                {errors.name && <p className={errorClasses}>{errors.name}</p>}
            </div>
            <fieldset>
                <legend className={labelClasses}>{t('board.settings.colour')}</legend>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {labelColours.map((colour) => (
                        <label
                            key={colour.value}
                            className={`flex cursor-pointer items-center gap-1 rounded-sm px-1.5 py-0.5 text-xs
                                font-medium transition-shadow has-checked:ring-2 has-checked:ring-text
                                has-focus-visible:outline-2 has-focus-visible:outline-offset-2 ${colour.className}`}
                        >
                            <input
                                type="radio"
                                name="colour"
                                value={colour.value}
                                defaultChecked={colour.value === (label?.colour ?? 'green')}
                                className="sr-only"
                            />
                            {colour.name}
                        </label>
                    ))}
                </div>
                {errors.colour && <p className={`mt-1 ${errorClasses}`}>{errors.colour}</p>}
            </fieldset>
        </div>
    );
}

/** Each swatch saves at once, like the visibility choice above, and the miniature board previews it. */
function BackgroundSettings({ board }: { board: Board }) {
    const [selected, setSelected] = useState(board.background);
    const [stored, setStored] = useState(board.background);
    // Someone else's change, or the page reloading, moves the choice with the stored value.
    if (stored !== board.background) {
        setStored(board.background);
        setSelected(board.background);
    }

    const change = (background: BoardBackground) => {
        setSelected(background);
        router.put(
            `/boards/${board.id}/background`,
            { background },
            {
                preserveScroll: true,
                onError: () => {
                    setSelected(board.background);
                    toast(t('board.background.failed'), 'danger');
                },
            },
        );
    };

    return (
        <div className="mt-3 flex max-w-xl flex-col gap-4 sm:flex-row sm:items-start">
            <div
                aria-hidden="true"
                style={{ background: backgroundOf(selected) }}
                className="flex h-28 w-full shrink-0 gap-1.5 rounded-lg border border-border p-2 sm:w-44"
            >
                {[3, 2, 1].map((cards, column) => (
                    <span
                        key={column}
                        className="flex w-1/3 flex-col gap-1 self-start rounded-md bg-surface-sunken p-1"
                    >
                        {Array.from({ length: cards }, (_, card) => (
                            <span key={card} className="h-3 rounded-sm bg-surface-raised shadow-xs" />
                        ))}
                    </span>
                ))}
            </div>
            <div className="flex-1">
                <BackgroundPicker value={selected} onChange={change} />
            </div>
        </div>
    );
}
