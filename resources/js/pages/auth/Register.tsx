import { Form, Link } from '@inertiajs/react';

import TextField from '../../components/TextField';
import Button from '../../components/ui/Button';
import { t } from '../../components/i18n';
import AuthLayout from '../../layouts/AuthLayout';

export default function Register({ email }: { email: string | null }) {
    return (
        <AuthLayout title={t('auth.register.title')}>
            <Form
                action="/register"
                method="post"
                resetOnError={['password', 'password_confirmation']}
                className="flex flex-col gap-4"
            >
                {({ errors, processing }) => (
                    <>
                        <TextField
                            name="name"
                            type="text"
                            label={t('auth.register.name')}
                            error={errors.name}
                            required
                            autoFocus
                            autoComplete="name"
                        />

                        <TextField
                            name="email"
                            type="email"
                            label={t('auth.email')}
                            error={errors.email}
                            defaultValue={email ?? ''}
                            required
                            autoComplete="email"
                        />

                        <TextField
                            name="password"
                            type="password"
                            label={t('auth.password')}
                            error={errors.password}
                            required
                            minLength={8}
                            autoComplete="new-password"
                        />

                        <TextField
                            name="password_confirmation"
                            type="password"
                            label={t('auth.register.password_confirmation')}
                            required
                            autoComplete="new-password"
                        />

                        <Button type="submit" variant="primary" loading={processing} className="w-full">
                            {t('auth.register.submit')}
                        </Button>

                        <p className="text-center text-sm text-text-muted">
                            {t('auth.register.has_account')}{' '}
                            <Link href="/login" className="font-medium text-accent-text hover:underline">
                                {t('auth.register.login_link')}
                            </Link>
                        </p>
                    </>
                )}
            </Form>
        </AuthLayout>
    );
}
