import { Form, Link } from '@inertiajs/react';

import TextField from '../../components/TextField';
import AuthLayout from '../../layouts/AuthLayout';

export default function Login() {
    return (
        <AuthLayout title="Iniciar sesión">
            <Form action="/login" method="post" resetOnError={['password']} className="flex flex-col gap-4">
                {({ errors, processing }) => (
                    <>
                        <TextField
                            name="email"
                            type="email"
                            label="Correo electrónico"
                            error={errors.email}
                            required
                            autoFocus
                            autoComplete="email"
                        />

                        <TextField
                            name="password"
                            type="password"
                            label="Contraseña"
                            error={errors.password}
                            required
                            autoComplete="current-password"
                        />

                        <label className="flex items-center gap-2 text-sm">
                            <input type="checkbox" name="remember" value="1" />
                            Recordarme
                        </label>

                        <button
                            type="submit"
                            disabled={processing}
                            className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
                        >
                            Entrar
                        </button>

                        <p className="text-center text-sm text-zinc-600">
                            ¿No tienes cuenta?{' '}
                            <Link href="/register" className="font-medium text-zinc-900 underline">
                                Regístrate
                            </Link>
                        </p>
                    </>
                )}
            </Form>
        </AuthLayout>
    );
}
