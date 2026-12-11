use laravel::model::update;
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde_json::json;

use crate::events;
use crate::http::handlers::workspaces::boards::{self, columns};
use crate::models::{Activity, ActivityType, Board, BoardPolicy, Column, User};

pub async fn store(Authenticated(user): Authenticated<User>, mut column: Column) -> laravel::Result<Redirect> {
    let board = Board::find_or_fail(column.board_id).await?;
    user.authorize(BoardPolicy::configure, &board).await?;

    if column.archived_at.is_none() {
        update!(column {
            archived_at: laravel::now()
        })
        .await?;
        let data = json!({ "column": column.name });
        Activity::on_board(&user, board.id, ActivityType::ColumnArchived, data).await?;
        events::columns_changed(&board).await?;
    }

    Ok(redirect!(boards::show, &board).with("status", format!("Has archivado la columna {}.", column.name)))
}

pub async fn destroy(Authenticated(user): Authenticated<User>, mut column: Column) -> laravel::Result<Redirect> {
    let board = Board::find_or_fail(column.board_id).await?;
    user.authorize(BoardPolicy::configure, &board).await?;

    if column.archived_at.is_some() {
        let position = columns::next_position(&board).await?;
        update!(column {
            archived_at: None::<Timestamp>,
            position,
        })
        .await?;
        let data = json!({ "column": column.name });
        Activity::on_board(&user, board.id, ActivityType::ColumnRestored, data).await?;
        events::columns_changed(&board).await?;
    }

    Ok(redirect!(boards::show, &board).with("status", format!("Has restaurado la columna {}.", column.name)))
}
