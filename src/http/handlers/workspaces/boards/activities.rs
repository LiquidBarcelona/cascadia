use laravel::head::{self, Head};
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::lang::t_with;
use crate::models::{Activity, Board, BoardPolicy, User, Workspace};

pub async fn index(Authenticated(user): Authenticated<User>, board: Board) -> laravel::Result<Page> {
    user.authorize(BoardPolicy::view, &board).await?;

    let workspace = Workspace::find_or_fail(board.workspace_id).await?;
    let activities = board
        .activities()
        .order_by(Activity::created_at.desc())
        .order_by(Activity::id.desc())
        .with(Activity::user)
        .paginate(50)
        .await?;

    head::merge(Head::new().title(t_with("titles.board_activity", &[("board", &board.name)])));

    Ok(inertia::render(
        "boards/Activity",
        props! { board, workspace, activities },
    ))
}
