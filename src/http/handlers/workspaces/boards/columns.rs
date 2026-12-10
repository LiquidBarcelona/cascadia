pub mod archives;
pub mod positions;

use laravel::model::{create, update};
use laravel::prelude::*;

use crate::http::handlers::workspaces::boards;
use crate::models::{Board, BoardPolicy, Column, User};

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
    create!(Column {
        board: &board,
        position,
        ..input
    })
    .await?;

    Ok(redirect!(boards::show, &board))
}

pub async fn update(
    Authenticated(user): Authenticated<User>,
    mut column: Column,
    Valid(input): Valid<ColumnName>,
) -> laravel::Result<Redirect> {
    let board = Board::find_or_fail(column.board_id).await?;
    user.authorize(BoardPolicy::configure, &board).await?;

    update!(column { ..input }).await?;

    Ok(redirect!(boards::show, &board))
}

pub async fn next_position(board: &Board) -> laravel::Result<i32> {
    let last: Option<i32> = board.columns().max(Column::position).await?;

    Ok(last.map_or(0, |position| position + 1))
}
