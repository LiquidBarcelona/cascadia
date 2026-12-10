import { Form, Link } from '@inertiajs/react';

import TextField from '../../components/TextField';
import AppLayout from '../../layouts/AppLayout';

export default function Create() {
    return (
        <AppLayout>
            <div className="max-w-xl">
                <h1 className="text-2xl font-semibold">Nuevo espacio de trabajo</h1>
                <p className="mt-2 text-zinc-600">Un lugar compartido para tu equipo y sus tableros.</p>

                <Form action="/workspaces" method="post" className="mt-6 flex flex-col gap-4">
                    {({ errors, processing }) => (
                        <>
                            <TextField
                                name="name"
                                type="text"
                                label="Nombre"
                                error={errors.name}
                                required
                                maxLength={255}
                                autoFocus
                            />

                            <div className="flex flex-col gap-1">
                                <label htmlFor="description" className="text-sm font-medium">
                                    Descripción <span className="font-normal text-zinc-600">(opcional)</span>
                                </label>
                                <textarea
                                    id="description"
                                    name="description"
                                    rows={4}
                                    maxLength={2000}
                                    className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-zinc-900 focus:ring-1 focus:ring-zinc-900 focus:outline-none"
                                />
                                {errors.description && <p className="text-sm text-red-600">{errors.description}</p>}
                            </div>

                            <div className="flex items-center gap-4">
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
                                >
                                    Crear espacio
                                </button>
                                <Link href="/" className="text-sm font-medium text-zinc-600 hover:text-zinc-900">
                                    Cancelar
                                </Link>
                            </div>
                        </>
                    )}
                </Form>
            </div>
        </AppLayout>
    );
}
