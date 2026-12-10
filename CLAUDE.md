# Cascadia

Collaborative task boards (workspaces, boards, columns, cards). The product spec is `docs/spec-cascadia.md`.

## Stack

- Laravel 12, Livewire 4 with Volt and Flux (free), Tailwind via Vite.
- SQLite locally (`database/database.sqlite`).
- Tests: PHPUnit through `php artisan test`, feature tests in `tests/Feature`.

## Commands

- Tests: `php artisan test`
- Code style: `vendor/bin/pint` (CI runs it; check with `vendor/bin/pint --test`)
- Assets: `npm run build`
- Dev server: `composer run dev`

## Conventions

- Follow `~/.claude/guidelines/laravel-php.md` when it exists, and Laravel conventions first.
- Authorization goes through policies (`app/Policies`), never ad-hoc role checks in views or components.
- Archiving never deletes: use an `archived_at` timestamp.
- Every UI string goes through `__()`. The UI language is Spanish.
