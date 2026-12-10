import { Form, Link } from '@inertiajs/react';

import AuthLayout from '../../layouts/AuthLayout';

const inputClass =
    'w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-zinc-900 focus:ring-1 focus:ring-zinc-900 focus:outline-none';

export default function Register() {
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
                        <div className="flex flex-col gap-1">
                            <label htmlFor="name" className="text-sm font-medium">
                                Nombre
                            </label>
                            <input
                                id="name"
                                type="text"
                                name="name"
                                required
                                autoFocus
                                autoComplete="name"
                                className={inputClass}
                            />
                            {errors.name && <p className="text-sm text-red-600">{errors.name}</p>}
                        </div>

                        <div className="flex flex-col gap-1">
                            <label htmlFor="email" className="text-sm font-medium">
                                Correo electrónico
                            </label>
                            <input
                                id="email"
                                type="email"
                                name="email"
                                required
                                autoComplete="email"
                                className={inputClass}
                            />
                            {errors.email && <p className="text-sm text-red-600">{errors.email}</p>}
                        </div>

                        <div className="flex flex-col gap-1">
                            <label htmlFor="password" className="text-sm font-medium">
                                Contraseña
                            </label>
                            <input
                                id="password"
                                type="password"
                                name="password"
                                required
                                minLength={8}
                                autoComplete="new-password"
                                className={inputClass}
                            />
                            {errors.password && <p className="text-sm text-red-600">{errors.password}</p>}
                        </div>

                        <div className="flex flex-col gap-1">
                            <label htmlFor="password_confirmation" className="text-sm font-medium">
                                Repite la contraseña
                            </label>
                            <input
                                id="password_confirmation"
                                type="password"
                                name="password_confirmation"
                                required
                                autoComplete="new-password"
                                className={inputClass}
                            />
                        </div>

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
