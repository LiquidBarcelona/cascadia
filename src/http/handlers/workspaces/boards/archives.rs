use laravel::model::update;
use laravel::prelude::*;
use laravel::time::Timestamp;

use crate::http::handlers::workspaces::{self, boards};
use crate::lang::t_with;
use crate::models::{Board, BoardPolicy, User, Workspace};

pub async fn store(Authenticated(user): Authenticated<User>, mut board: Board) -> laravel::Result<Redirect> {
    user.authorize(BoardPolicy::archive, &board).await?;

    if board.archived_at.is_none() {
        update!(board {
            archived_at: laravel::now()
        })
        .await?;
    }

    let workspace = Workspace::find_or_fail(board.workspace_id).await?;

    Ok(redirect!(workspaces::show, &workspace)
        .with("status", t_with("status.board_archived", &[("board", &board.name)])))
}

pub async fn destroy(Authenticated(user): Authenticated<User>, mut board: Board) -> laravel::Result<Redirect> {
    user.authorize(BoardPolicy::archive, &board).await?;

    update!(board {
        archived_at: None::<Timestamp>
    })
    .await?;

    Ok(redirect!(boards::show, &board).with("status", t_with("status.board_restored", &[("board", &board.name)])))
}
