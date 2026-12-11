use laravel::model::update;
use laravel::prelude::*;

use crate::http::handlers::workspaces::boards;
use crate::models::{Board, BoardPolicy, User};

#[laravel::input(fills = Board)]
#[validate(authenticated)]
pub struct BoardName {
    #[validate(
        required.message("Introduce un nombre para el tablero."),
        max_length(255).message("El nombre no puede tener más de :max caracteres."),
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
