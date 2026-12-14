import { Form, Link } from '@inertiajs/react';

import TextField from '../../components/TextField';
import { t } from '../../components/i18n';
import Button from '../../components/ui/Button';
import { errorClasses, inputClasses, labelClasses } from '../../components/ui/form';
import AppLayout from '../../layouts/AppLayout';

export default function Create() {
    return (
        <AppLayout>
            <div className="max-w-xl">
                <h1 className="text-xl font-semibold tracking-tight">{t('workspace.create.title')}</h1>
                <p className="mt-1.5 text-sm text-text-muted">{t('workspace.create.intro')}</p>

                <Form action="/workspaces" method="post" className="mt-6 flex flex-col gap-4">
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

                            <div className="flex flex-col gap-1.5">
                                <label htmlFor="description" className={labelClasses}>
                                    {t('workspace.create.description')}{' '}
                                    <span className="font-normal text-text-subtle">
                                        {t('workspace.create.optional')}
                                    </span>
                                </label>
                                <textarea
                                    id="description"
                                    name="description"
                                    rows={4}
                                    maxLength={2000}
                                    className={`${inputClasses} w-full`}
                                />
                                {errors.description && <p className={errorClasses}>{errors.description}</p>}
                            </div>

                            <div className="flex items-center gap-3">
                                <Button type="submit" variant="primary" loading={processing}>
                                    {t('workspace.create.submit')}
                                </Button>
                                <Link
                                    href="/"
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
