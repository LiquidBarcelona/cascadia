import { Form, Link } from '@inertiajs/react';

import TextField from '../../components/TextField';
import Button from '../../components/ui/Button';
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

                        <label className="flex cursor-pointer items-center gap-2 text-sm text-text-muted">
                            <input type="checkbox" name="remember" value="1" className="size-3.5 accent-accent" />
                            Recordarme
                        </label>

                        <Button type="submit" variant="primary" loading={processing} className="w-full">
                            Entrar
                        </Button>

                        <p className="text-center text-sm text-text-muted">
                            ¿No tienes cuenta?{' '}
                            <Link href="/register" className="font-medium text-accent-text hover:underline">
                                Regístrate
                            </Link>
                        </p>
                    </>
                )}
            </Form>
        </AuthLayout>
    );
}
