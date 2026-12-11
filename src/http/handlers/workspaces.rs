pub mod boards;
pub mod invitations;
pub mod members;

use laravel::db;
use laravel::head::{self, Head};
use laravel::inertia::{self, Page, props};
use laravel::model::{create, joined};
use laravel::prelude::*;
use serde::Serialize;

use crate::models::{Board, BoardPolicy, Membership, User, Workspace, WorkspacePolicy, WorkspaceRole};

#[laravel::input(fills = Workspace)]
#[validate(authenticated)]
pub struct NewWorkspace {
    #[validate(
        required.message("Introduce un nombre para el espacio."),
        max_length(255).message("El nombre no puede tener más de :max caracteres."),
    )]
    name: String,
    #[validate(max_length(2000).message("La descripción no puede tener más de :max caracteres."))]
    description: Option<String>,
}

pub async fn create() -> Page {
    head::merge(Head::new().title("Nuevo espacio de trabajo"));

    inertia::render("workspaces/Create", props! {})
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<NewWorkspace>,
) -> laravel::Result<Redirect> {
    let workspace = db::transaction(async |_| {
        let workspace = create!(Workspace { owner: &user, ..input }).await?;

        workspace
            .members()
            .attach((
                &user,
                joined!(Membership {
                    role: WorkspaceRole::Admin
                }),
            ))
            .await?;

        Ok(workspace)
    })
    .await?;

    Ok(redirect!(show, &workspace))
}

pub async fn show(Authenticated(user): Authenticated<User>, workspace: Workspace) -> laravel::Result<Page> {
    user.authorize(WorkspacePolicy::view, &workspace).await?;

    let favourite_ids: Vec<u64> = user
        .favourite_boards()
        .get()
        .await?
        .iter()
        .map(|board| board.id)
        .collect();
    let mut boards: Vec<FavouritableBoard> = workspace
        .boards()
        .filter(Board::is_active() & Board::visible_to(&user))
        .order_by(Board::name)
        .get()
        .await?
        .into_iter()
        .map(|board| FavouritableBoard {
            favourite: favourite_ids.contains(&board.id),
            board,
        })
        .collect();
    boards.sort_by_key(|entry| !entry.favourite);

    let mut archived_boards = Vec::new();
    for board in workspace
        .boards()
        .filter(Board::is_archived() & Board::visible_to(&user))
        .order_by(Board::archived_at.desc())
        .order_by(Board::id.desc())
        .get()
        .await?
    {
        archived_boards.push(ArchivedBoard {
            can_restore: user.can(BoardPolicy::archive, &board).await?,
            can_delete: user.can(BoardPolicy::delete, &board).await?,
            board,
        });
    }

    head::merge(Head::new().title(&workspace.name));

    Ok(inertia::render(
        "workspaces/Show",
        props! { workspace, boards, archived_boards },
    ))
}

#[derive(Serialize)]
struct FavouritableBoard {
    #[serde(flatten)]
    board: Board,
    favourite: bool,
}

#[derive(Serialize)]
struct ArchivedBoard {
    #[serde(flatten)]
    board: Board,
    can_restore: bool,
    can_delete: bool,
}
