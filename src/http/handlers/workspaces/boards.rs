use laravel::db;
use laravel::head::{self, Head};
use laravel::inertia::{self, Page, props};
use laravel::model::{create, joined};
use laravel::prelude::*;

use crate::models::{
    Board, BoardMembership, BoardPolicy, BoardRole, BoardVisibility, User, Workspace, WorkspacePolicy,
};

#[laravel::input(fills = Board)]
#[validate(authenticated)]
pub struct NewBoard {
    #[validate(
        required.message("Introduce un nombre para el tablero."),
        max_length(255).message("El nombre no puede tener más de :max caracteres."),
    )]
    name: String,
    #[validate(required.message("Elige quién puede ver el tablero."))]
    visibility: BoardVisibility,
}

pub async fn create(Authenticated(user): Authenticated<User>, workspace: Workspace) -> laravel::Result<Page> {
    user.authorize(WorkspacePolicy::view, &workspace).await?;

    head::merge(Head::new().title("Nuevo tablero"));

    Ok(inertia::render("workspaces/boards/Create", props! { workspace }))
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    workspace: Workspace,
    Valid(input): Valid<NewBoard>,
) -> laravel::Result<Redirect> {
    user.authorize(WorkspacePolicy::view, &workspace).await?;

    let board = db::transaction(async |_| {
        let board = create!(Board {
            workspace: &workspace,
            ..input
        })
        .await?;

        board
            .members()
            .attach((&user, joined!(BoardMembership { role: BoardRole::Admin })))
            .await?;

        Ok(board)
    })
    .await?;

    Ok(redirect!(show, &board))
}

pub async fn show(Authenticated(user): Authenticated<User>, board: Board) -> laravel::Result<Page> {
    user.authorize(BoardPolicy::view, &board).await?;

    let workspace = Workspace::find_or_fail(board.workspace_id).await?;

    head::merge(Head::new().title(&board.name));

    Ok(inertia::render("boards/Show", props! { board, workspace }))
}
