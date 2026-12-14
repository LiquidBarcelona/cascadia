import { Form, Link } from '@inertiajs/react';

import TextField from '../../components/TextField';
import Button from '../../components/ui/Button';
import { t } from '../../components/i18n';
import AuthLayout from '../../layouts/AuthLayout';

export default function Login() {
    return (
        <AuthLayout title={t('auth.login.title')}>
            <Form action="/login" method="post" resetOnError={['password']} className="flex flex-col gap-4">
                {({ errors, processing }) => (
                    <>
                        <TextField
                            name="email"
                            type="email"
                            label={t('auth.email')}
                            error={errors.email}
                            required
                            autoFocus
                            autoComplete="email"
                        />

                        <TextField
                            name="password"
                            type="password"
                            label={t('auth.password')}
                            error={errors.password}
                            required
                            autoComplete="current-password"
                        />

                        <label className="flex cursor-pointer items-center gap-2 text-sm text-text-muted">
                            <input type="checkbox" name="remember" value="1" className="size-3.5 accent-accent" />
                            {t('auth.login.remember')}
                        </label>

                        <Button type="submit" variant="primary" loading={processing} className="w-full">
                            {t('auth.login.submit')}
                        </Button>

                        <p className="text-center text-sm text-text-muted">
                            {t('auth.login.no_account')}{' '}
                            <Link href="/register" className="font-medium text-accent-text hover:underline">
                                {t('auth.login.register_link')}
                            </Link>
                        </p>
                    </>
                )}
            </Form>
        </AuthLayout>
    );
}
