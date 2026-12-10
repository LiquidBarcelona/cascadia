import { Form, Link } from '@inertiajs/react';

import TextField from '../../components/TextField';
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

                        <button
                            type="submit"
                            disabled={processing}
                            className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
                        >
                            Crear cuenta
                        </button>

                        <p className="text-center text-sm text-zinc-600">
                            ¿Ya tienes cuenta?{' '}
                            <Link href="/login" className="font-medium text-zinc-900 underline">
                                Inicia sesión
                            </Link>
                        </p>
                    </>
                )}
            </Form>
        </AuthLayout>
    );
}
