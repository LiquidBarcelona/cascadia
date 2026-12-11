pub mod archives;
pub mod positions;

use laravel::model::{create, update};
use laravel::prelude::*;
use serde_json::json;

use crate::events;
use crate::http::handlers::workspaces::boards;
use crate::models::{Activity, ActivityType, Board, BoardPolicy, Column, User};

#[laravel::input(fills = Column)]
#[validate(authenticated)]
pub struct ColumnName {
    #[validate(
        required.message("Introduce un nombre para la columna."),
        max_length(255).message("El nombre no puede tener más de :max caracteres."),
    )]
    name: String,
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    board: Board,
    Valid(input): Valid<ColumnName>,
) -> laravel::Result<Redirect> {
    user.authorize(BoardPolicy::configure, &board).await?;

    let position = next_position(&board).await?;
    let column = create!(Column {
        board: &board,
        position,
        ..input
    })
    .await?;
    Activity::on_board(
        &user,
        board.id,
        ActivityType::ColumnAdded,
        json!({ "column": column.name }),
    )
    .await?;
    events::columns_changed(&board).await?;

    Ok(redirect!(boards::show, &board))
}

pub async fn update(
    Authenticated(user): Authenticated<User>,
    mut column: Column,
    Valid(input): Valid<ColumnName>,
) -> laravel::Result<Redirect> {
    let board = Board::find_or_fail(column.board_id).await?;
    user.authorize(BoardPolicy::configure, &board).await?;

    let old_name = column.name.clone();
    update!(column { ..input }).await?;

    if column.name != old_name {
        let data = json!({ "from": old_name, "to": column.name });
        Activity::on_board(&user, board.id, ActivityType::ColumnRenamed, data).await?;
        events::columns_changed(&board).await?;
    }

    Ok(redirect!(boards::show, &board))
}

pub async fn next_position(board: &Board) -> laravel::Result<i32> {
    let last: Option<i32> = board.columns().max(Column::position).await?;

    Ok(last.map_or(0, |position| position + 1))
}
