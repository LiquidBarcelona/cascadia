# Laravel for Rust Application

This is a full-stack Laravel for Rust application with an Inertia + React + TypeScript + Tailwind frontend.

## This Project: Cascadia

- Collaborative task boards (workspaces, boards, columns, cards). The product spec is `docs/spec-cascadia.md`.
- Database: PostgreSQL 18 in Docker (same as CI). Start it with `docker compose -p cascadia up -d --wait` before running tests or the app. `DATABASE_URL=postgres://postgres@127.0.0.1/cascadia`.
- The UI speaks Spanish and English: the person's saved choice (`users.locale`, set from the account menu), else the browser's `Accept-Language`, else Spanish. Spanish is the source language.
- Demo data: `laravel db:seed demo` (or `cargo run -- db:seed demo`) creates the workspace "Estudio Demo" with three boards (about 50 cards each, with labels, assignees, due dates, checklists, comments with @mentions and attachments). Log in as `test@example.com` / `password` (workspace admin; Ana García, Luis Martínez, Carmen López and Javier Romero use the same password). "Rediseño web" is the favourite one and "Soporte" is private. Running it again does nothing; to rebuild it, run `laravel migrate:fresh --seed --seeder=demo`. Use it to check UI changes against realistic data instead of empty boards.
- Archiving never deletes: use an `archived_at` timestamp.
- Real-time board updates go through Reverb (the `reverb` feature of `laravel-rust`). For local dev, copy the `BROADCAST_CONNECTION=reverb` and `REVERB_*` values from `.env.example`, then `npm run dev`, which starts the app, the queue worker (broadcasts are queued), Vite and Reverb (`laravel reverb:start`, or `cargo run -- reverb:start`, on port 8080). Without `VITE_REVERB_APP_KEY` the frontend skips Echo and boards simply don't update live. Tests use `broadcast::fake()` and need no Reverb server.

## Project Layout

- `src/app.rs` — Application configuration (`Application::configure()`), migrations, auth, routing, and middleware.
- `src/routes/` — Route definitions (`web.rs`, `api.rs`, `channels.rs`).
- `src/http/handlers/` — Request handlers organized by resource.
- `src/http/middleware/` — Application middleware (including `HandleInertiaRequests`).
- `src/models/` — Database models and factories.
- `src/config/` — Application configuration structs.
- `src/console/` — Console commands.
- `src/events/` & `src/listeners/` — Application events and listeners.
- `database/migrations/` — SQL migrations.
- `resources/js/pages/` — Inertia React page components.
- `tests/` — Feature and direct component tests (`#[laravel::test]`).

## Commands

- Run tests: `cargo test` (filter by name, e.g. `cargo test posts`)
- Run app commands: `laravel <command>` (e.g. `laravel route:list`, `laravel list`, `laravel migrate`), or `cargo run -- <command>` if the `laravel` CLI is not installed
- Lint Rust: `cargo clippy --all-targets`
- Format Rust: `cargo fmt`
- Typecheck frontend: `npm run types:check`
- Lint/format frontend: `npm run check` / `npm run check:fix`
- Build frontend assets: `npm run build` (or `npm run build:ssr` for SSR)

## Conventions

- Check the installed framework docs first. Never guess Laravel for Rust APIs from Laravel PHP or other Rust frameworks—use the `writing-laravel-rust-apps` skill to locate and read the exact Markdown docs for the installed `laravel-rust` version.
- Check sibling files before adding new code and match the application's existing patterns. Be disciplined about creating new folders—organize cleanly by domain, keep a model's factory and policy in the same file as the model, and group small sets of events or listeners together rather than splitting every type into its own file.
- Keep handlers lean and resource-oriented, using standard CRUD actions (`index`, `show`, `create`, `store`, `edit`, `update`, `destroy`). When an operation doesn't fit those verbs, create a focused sub-resource handler module rather than adding custom verb functions to an existing resource.
- Write expressive, direct, idiomatic Rust. Favor clear domain names, short cohesive functions, and shallow structure over layers of indirection (no speculative repositories or abstract wrappers). Use comments sparingly—only for a non-obvious *why*, never to narrate what the code does.
- The interface runs on design tokens and shared components, not ad-hoc Tailwind. Colours, radii, shadows and motion are CSS variables on `:root` in `resources/css/app.css`, mapped into Tailwind by the `@theme inline` block below them, so a theme only has to reassign the `:root` values. Use the token utilities (`bg-surface-raised`, `text-text-muted`, `border-border`, `text-accent-text`, `bg-danger-soft`, …) instead of `zinc-200` or `red-600`. The dark theme is the `:root[data-theme='dark']` block in the same file and must get a value for every new token; label and avatar colours are tokens too (`bg-label-green-soft`, `bg-tint-rose`). The theme choice (Sistema/Claro/Oscuro) lives in `components/theme.ts` under the localStorage key `cascadia:theme`, which the inline script in `resources/views/app.html` reads before the first paint.
- Base components live in `resources/js/components/ui/` (Button, IconButton, ActionButton, ConfirmDialog, Menu, Popover, SearchPicker, Tooltip, Avatar, Badge, Kbd, RadioCard, Spinner, Toast, plus the control styles in `form.ts`). Build buttons with `Button`/`IconButton`; Inertia's `Link` takes the same look through `buttonClasses()`/`iconButtonClasses()`/`menuItemClasses`. Icons come from `lucide-react`, never a text glyph.
- Every text a person sees or hears is a translation key, never a literal. Texts live in `lang/{es,en}/<area>.json` with `:name` placeholders, and `tests/locale.rs` fails when the two languages' keys differ. In React use `t`, `tc` (plural, `{one, other}`), `tx` (wraps elements) and `intlLocale()` for dates and numbers, from `components/i18n.tsx`. In Rust use `lang::t` / `t_with` for flash messages, `invalid!`, `Access::deny` and page titles. Validation rules only accept literals, so `.message(...)` takes a `validation.…` key that the `set_locale` middleware translates. Emails name their language and use `t(key, locale, …)` in the template.
- Removing or archiving something offers 'Deshacer' in a toast (`toast(message, 'success', action)`, or `undo` in `card/changeCard`) instead of asking first; Ctrl/Cmd+Z runs the newest one. Only a definitive delete asks, through `ui/ConfirmDialog`, never the native `confirm()`.
- Two Tailwind utilities for the same CSS property in one class list race each other in the stylesheet: a `className` passed to `buttonClasses()` or appended to `inputClasses` must not repeat a property the base already sets (width, padding, colour, position). Add a variant to the component, or wrap it, instead.
- Keep tests straightforward and focused on app behavior. Write HTTP feature tests (`app.get`, `app.post`, etc.) with subsystem fakes (`queue::fake`, `mail::fake`, etc.), and test jobs, listeners, and scheduled logic directly in their own test files. Verify changes with real tests rather than throwaway scripts, and do not test framework behavior itself.

## Skills

Load the relevant skill under `.agents/skills/` when working on these areas:

- `writing-laravel-rust-apps` — Locating version-matched framework docs, application structure, resource handlers, action functions, and Rust style.
- `database-and-models` — Models, typed queries, relationships, forward-only migrations, schema builder, and factories.
- `validation-and-input` — Typed request bodies (`Valid<T>`), query structs (`Query<T>`), authorization hooks, and custom rules.
- `auth-and-authorization` — Session/request authentication, auth pages, `#[policy]` structs, and permission checks.
- `queues-and-workflows` — Queued jobs, durable workflows, events, listeners, and scheduled tasks.
- `testing-laravel-rust-apps` — Writing feature tests, database/factory/seeder setup, faking subsystems, and testing jobs and scheduled code directly.
- `inertia-frontend` — Building Inertia v3 + React + TypeScript pages, forms, shared props, and Vite Plus assets.
- `upgrading-laravel-rust` — Upgrading `laravel-rust` to the latest release and applying applicable changes from the bundled `docs/upgrade.md`.
