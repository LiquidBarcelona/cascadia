import { Form, Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';

import TextField from '../../../components/TextField';
import Button from '../../../components/ui/Button';
import { errorClasses, inputClasses, labelClasses } from '../../../components/ui/form';
import AppLayout from '../../../layouts/AppLayout';
import type { Board, Workspace } from '../../../types';

export default function Create({ workspace, boards }: { workspace: Workspace; boards: Board[] }) {
    return (
        <AppLayout>
            <div className="max-w-xl">
                <Link
                    href={`/workspaces/${workspace.id}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-text-muted transition-colors
                        hover:text-text"
                >
                    <ArrowLeft aria-hidden="true" className="size-3.5" />
                    {workspace.name}
                </Link>
                <h1 className="mt-1 text-xl font-semibold tracking-tight">Nuevo tablero</h1>
                <p className="mt-1.5 text-sm text-text-muted">
                    Un tablero por proyecto. Empieza vacío o copia las columnas y etiquetas de otro tablero.
                </p>

                <Form action={`/workspaces/${workspace.id}/boards`} method="post" className="mt-6 flex flex-col gap-4">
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

                            <fieldset className="flex flex-col gap-2">
                                <legend className={labelClasses}>Visibilidad</legend>
                                <VisibilityOption
                                    value="workspace"
                                    defaultChecked
                                    title="Del espacio"
                                    description={`Lo ven todos los miembros de ${workspace.name}.`}
                                />
                                <VisibilityOption
                                    value="private"
                                    title="Privado"
                                    description="Solo lo ven los miembros del tablero."
                                />
                                {errors.visibility && <p className={errorClasses}>{errors.visibility}</p>}
                            </fieldset>

                            {boards.length > 0 && (
                                <div className="flex flex-col gap-1.5">
                                    <label htmlFor="source_board_id" className={labelClasses}>
                                        Empezar desde
                                    </label>
                                    <select
                                        id="source_board_id"
                                        name="source_board_id"
                                        defaultValue=""
                                        aria-describedby="source_board_id-help"
                                        className={`${inputClasses} w-full cursor-pointer`}
                                    >
                                        <option value="">Tablero vacío</option>
                                        {boards.map((board) => (
                                            <option key={board.id} value={board.id}>
                                                Copia de {board.name}
                                            </option>
                                        ))}
                                    </select>
                                    <p id="source_board_id-help" className="text-xs text-text-subtle">
                                        Se copian las columnas activas y las etiquetas, sin tarjetas.
                                    </p>
                                    {errors.source_board_id && <p className={errorClasses}>{errors.source_board_id}</p>}
                                </div>
                            )}

                            <div className="flex items-center gap-3">
                                <Button type="submit" variant="primary" loading={processing}>
                                    Crear tablero
                                </Button>
                                <Link
                                    href={`/workspaces/${workspace.id}`}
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

interface VisibilityOptionProps {
    value: Board['visibility'];
    defaultChecked?: boolean;
    title: string;
    description: string;
}

function VisibilityOption({ value, defaultChecked, title, description }: VisibilityOptionProps) {
    return (
        <label
            className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border bg-surface-raised
                p-2.5 transition-colors hover:border-border-strong has-checked:border-accent has-checked:bg-accent-soft"
        >
            <input
                type="radio"
                name="visibility"
                value={value}
                defaultChecked={defaultChecked}
                className="mt-0.5 size-3.5 accent-accent"
            />
            <span>
                <span className="block text-sm font-medium">{title}</span>
                <span className="block text-xs text-text-muted">{description}</span>
            </span>
        </label>
    );
}
