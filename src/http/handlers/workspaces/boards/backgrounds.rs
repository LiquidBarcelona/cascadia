use laravel::model::update;
use laravel::prelude::*;

use crate::events;
use crate::models::{Board, BoardBackground, BoardPolicy, User};

#[laravel::input(fills = Board)]
#[validate(authenticated)]
pub struct NewBackground {
    #[validate(required.message("Elige un fondo de la lista."))]
    background: BoardBackground,
}

pub async fn update(
    Authenticated(user): Authenticated<User>,
    mut board: Board,
    Valid(input): Valid<NewBackground>,
) -> laravel::Result<Redirect> {
    user.authorize(BoardPolicy::configure, &board).await?;

    update!(board { ..input }).await?;
    events::board_updated(&board).await?;

    Ok(Redirect::back())
}
