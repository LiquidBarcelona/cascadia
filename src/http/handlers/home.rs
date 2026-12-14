use laravel::db::Condition;
use laravel::head::{self, Head};
use laravel::inertia::{self, Page, props};
use laravel::model::Joined;
use laravel::prelude::*;
use serde::Serialize;

use crate::http::handlers::workspaces::FavouritableBoard;
use crate::lang::t;
use crate::models::{Board, BoardVisit, Membership, User, Workspace};

const RECENT_BOARDS: u64 = 4;

#[laravel::auth::page(home)]
pub async fn show(Authenticated(user): Authenticated<User>) -> laravel::Result<Page> {
    let favourite_ids = FavouritableBoard::ids_of(&user).await?;

    let favourites = user
        .favourite_boards()
        .query()
        .filter(open_to(&user))
        .with(Board::workspace)
        .order_by(Board::name)
        .order_by(Board::id)
        .get()
        .await?;
    let recent = user
        .visited_boards()
        .query()
        .filter(open_to(&user))
        .with(Board::workspace)
        .order_by(BoardVisit::visited_at.desc())
        .limit(RECENT_BOARDS)
        .get()
        .await?;

    let memberships = user
        .workspaces()
        .joined()
        .query(|workspaces| workspaces.order_by(Workspace::name))
        .get()
        .await?;
    let workspace_ids: Vec<u64> = memberships.iter().map(|workspace| workspace.id).collect();
    let boards = Board::query()
        .filter(Board::workspace_id.is_in(&workspace_ids) & open_to(&user))
        .order_by(Board::name)
        .order_by(Board::id)
        .get()
        .await?;
    let workspaces: Vec<WorkspaceBoards> = memberships
        .into_iter()
        .map(|workspace| WorkspaceBoards {
            boards: FavouritableBoard::mark(
                boards
                    .iter()
                    .filter(|board| board.workspace_id == workspace.id)
                    .cloned(),
                &favourite_ids,
            ),
            workspace,
        })
        .collect();

    head::merge(Head::new().title(t("titles.home")));

    Ok(inertia::render(
        "Home",
        props! {
            favourites => FavouritableBoard::mark(favourites, &favourite_ids),
            recent => FavouritableBoard::mark(recent, &favourite_ids),
            workspaces,
        },
    ))
}

fn open_to(user: &User) -> Condition {
    Board::is_active() & Board::visible_to(user)
}

#[derive(Serialize)]
struct WorkspaceBoards {
    #[serde(flatten)]
    workspace: Joined<Workspace, Membership>,
    boards: Vec<FavouritableBoard>,
}
