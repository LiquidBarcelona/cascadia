import { Form, Link } from '@inertiajs/react';

import TextField from '../../components/TextField';
import Button from '../../components/ui/Button';
import { errorClasses, inputClasses, labelClasses } from '../../components/ui/form';
import AppLayout from '../../layouts/AppLayout';

export default function Create() {
    return (
        <AppLayout>
            <div className="max-w-xl">
                <h1 className="text-xl font-semibold tracking-tight">Nuevo espacio de trabajo</h1>
                <p className="mt-1.5 text-sm text-text-muted">Un lugar compartido para tu equipo y sus tableros.</p>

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

                            <div className="flex flex-col gap-1.5">
                                <label htmlFor="description" className={labelClasses}>
                                    Descripción <span className="font-normal text-text-subtle">(opcional)</span>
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
                                    Crear espacio
                                </Button>
                                <Link
                                    href="/"
                                    className="rounded-md px-2 py-1 text-sm font-medium text-text-muted
                                        transition-colors hover:bg-surface-hover hover:text-text"
                                >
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
