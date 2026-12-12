# Cascadia

Collaborative task boards for teams: workspaces, boards with their own columns, and cards with assignees, due dates, labels, checklists, attachments and comments with @mentions. Changes show up live for everyone on the board.

The interface is in Spanish. The product spec is in [`docs/spec-cascadia.md`](docs/spec-cascadia.md).

## Features

- Workspaces with members and roles (workspace admin, board admin, member, observer)
- Private or workspace-wide boards, each with its own columns and labels; copy a board's structure
- Drag and drop for cards and columns with mouse, touch and keyboard
- Card detail with Markdown description, checklist, attachments, covers and an activity timeline
- Instant search and filters, keyboard shortcuts, quick edit and a command palette (Cmd/Ctrl+K)
- Real-time updates and presence through Reverb
- In-app notifications for assignments, mentions, followed cards and due dates
- "Mis tareas": every card assigned to you across boards, by due date
- Light and dark themes
- Archiving never deletes: boards, columns and cards can be restored

## Stack

[Laravel for Rust](https://laravel.com/rust) on the backend, Inertia + React + TypeScript + Tailwind on the frontend, PostgreSQL 18 and Reverb for WebSockets.

## Running it locally

Requirements: Rust, Node.js and Docker.

```bash
cp .env.example .env
cargo run -- key:generate
docker compose -p cascadia up -d --wait   # PostgreSQL
npm install
cargo run -- migrate
cargo run -- db:seed demo                 # optional demo workspace
npm run dev                               # app, queue worker, Vite and Reverb
```

Open http://localhost:8000. With the demo data, log in as `test@example.com` / `password`.

## Checks

```bash
cargo test
cargo clippy --all-targets
cargo fmt --check
npm run types:check
npm run check
```

## License

[MIT](LICENSE.md)
