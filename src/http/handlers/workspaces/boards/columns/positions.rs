use laravel::db;
use laravel::model::update;
use laravel::prelude::*;
use laravel::validation::invalid;

use crate::events;
use crate::http::handlers::workspaces::boards;
use crate::lang::t;
use crate::models::{Board, BoardPolicy, Column, User};

#[laravel::input]
#[validate(authenticated)]
pub struct NewPosition {
    #[validate(required.message("validation.column_position_required"))]
    position: usize,
}

pub async fn update(
    Authenticated(user): Authenticated<User>,
    column: Column,
    Valid(input): Valid<NewPosition>,
) -> laravel::Result<Redirect> {
    let board = Board::find_or_fail(column.board_id).await?;
    user.authorize(BoardPolicy::configure, &board).await?;

    if column.archived_at.is_some() {
        invalid!(position => t("errors.restore_column_before_moving"));
    }

    db::transaction(async |_| {
        let mut columns = board.ordered_columns().filter(Column::is_active()).get().await?;
        let from = columns.iter().position(|other| other.id == column.id).or_abort(404)?;
        let moved = columns.remove(from);
        columns.insert(input.position.min(columns.len()), moved);

        for (position, mut column) in (0..).zip(columns) {
            update!(column { position }).await?;
        }

        Ok(())
    })
    .await?;
    events::columns_changed(&board).await?;

    Ok(redirect!(boards::show, &board))
}
