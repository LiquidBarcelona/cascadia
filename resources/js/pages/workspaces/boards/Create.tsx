import { Form, Link } from '@inertiajs/react';

import TextField from '../../../components/TextField';
import AppLayout from '../../../layouts/AppLayout';
import type { Board, Workspace } from '../../../types';

export default function Create({ workspace, boards }: { workspace: Workspace; boards: Board[] }) {
    return (
        <AppLayout>
            <div className="max-w-xl">
                <Link
                    href={`/workspaces/${workspace.id}`}
                    className="text-sm font-medium text-zinc-600 hover:text-zinc-900"
                >
                    ← {workspace.name}
                </Link>
                <h1 className="mt-2 text-2xl font-semibold">Nuevo tablero</h1>
                <p className="mt-2 text-zinc-600">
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
                                <legend className="text-sm font-medium">Visibilidad</legend>
                                <label className="flex items-start gap-2 text-sm">
                                    <input
                                        type="radio"
                                        name="visibility"
                                        value="workspace"
                                        defaultChecked
                                        className="mt-0.5"
                                    />
                                    <span>
                                        Del espacio
                                        <span className="block text-zinc-600">
                                            Lo ven todos los miembros de {workspace.name}.
                                        </span>
                                    </span>
                                </label>
                                <label className="flex items-start gap-2 text-sm">
                                    <input type="radio" name="visibility" value="private" className="mt-0.5" />
                                    <span>
                                        Privado
                                        <span className="block text-zinc-600">
                                            Solo lo ven los miembros del tablero.
                                        </span>
                                    </span>
                                </label>
                                {errors.visibility && <p className="text-sm text-red-600">{errors.visibility}</p>}
                            </fieldset>

                            {boards.length > 0 && (
                                <div className="flex flex-col gap-1">
                                    <label htmlFor="source_board_id" className="text-sm font-medium">
                                        Empezar desde
                                    </label>
                                    <select
                                        id="source_board_id"
                                        name="source_board_id"
                                        defaultValue=""
                                        aria-describedby="source_board_id-help"
                                        className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-zinc-900 focus:ring-1 focus:ring-zinc-900 focus:outline-none"
                                    >
                                        <option value="">Tablero vacío</option>
                                        {boards.map((board) => (
                                            <option key={board.id} value={board.id}>
                                                Copia de {board.name}
                                            </option>
                                        ))}
                                    </select>
                                    <p id="source_board_id-help" className="text-sm text-zinc-600">
                                        Se copian las columnas activas y las etiquetas, sin tarjetas.
                                    </p>
                                    {errors.source_board_id && (
                                        <p className="text-sm text-red-600">{errors.source_board_id}</p>
                                    )}
                                </div>
                            )}

                            <div className="flex items-center gap-4">
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
                                >
                                    Crear tablero
                                </button>
                                <Link
                                    href={`/workspaces/${workspace.id}`}
                                    className="text-sm font-medium text-zinc-600 hover:text-zinc-900"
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
