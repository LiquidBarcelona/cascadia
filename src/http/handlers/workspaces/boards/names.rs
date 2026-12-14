use laravel::model::update;
use laravel::prelude::*;

use crate::http::handlers::workspaces::boards;
use crate::models::{Board, BoardPolicy, User};

#[laravel::input(fills = Board)]
#[validate(authenticated)]
pub struct BoardName {
    #[validate(
        required.message("validation.board_name_required"),
        max_length(255).message("validation.name_too_long"),
    )]
    name: String,
}

pub async fn update(
    Authenticated(user): Authenticated<User>,
    mut board: Board,
    Valid(input): Valid<BoardName>,
) -> laravel::Result<Redirect> {
    user.authorize(BoardPolicy::configure, &board).await?;

    update!(board { ..input }).await?;

    Ok(redirect!(boards::show, &board))
}
