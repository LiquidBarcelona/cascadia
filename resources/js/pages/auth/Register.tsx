import { Form, Link } from '@inertiajs/react';

import TextField from '../../components/TextField';
import Button from '../../components/ui/Button';
import AuthLayout from '../../layouts/AuthLayout';

export default function Register({ email }: { email: string | null }) {
    return (
        <AuthLayout title="Crear cuenta">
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
                            label="Nombre"
                            error={errors.name}
                            required
                            autoFocus
                            autoComplete="name"
                        />

                        <TextField
                            name="email"
                            type="email"
                            label="Correo electrónico"
                            error={errors.email}
                            defaultValue={email ?? ''}
                            required
                            autoComplete="email"
                        />

                        <TextField
                            name="password"
                            type="password"
                            label="Contraseña"
                            error={errors.password}
                            required
                            minLength={8}
                            autoComplete="new-password"
                        />

                        <TextField
                            name="password_confirmation"
                            type="password"
                            label="Repite la contraseña"
                            required
                            autoComplete="new-password"
                        />

                        <Button type="submit" variant="primary" loading={processing} className="w-full">
                            Crear cuenta
                        </Button>

                        <p className="text-center text-sm text-text-muted">
                            ¿Ya tienes cuenta?{' '}
                            <Link href="/login" className="font-medium text-accent-text hover:underline">
                                Inicia sesión
                            </Link>
                        </p>
                    </>
                )}
            </Form>
        </AuthLayout>
    );
}
