use laravel::prelude::*;

use crate::models::{Board, BoardPolicy, User};

pub async fn store(Authenticated(user): Authenticated<User>, board: Board) -> laravel::Result<Redirect> {
    user.authorize(BoardPolicy::view, &board).await?;

    if board.favourited_by().find(user.id).await?.is_none() {
        board.favourited_by().attach(&user).await?;
    }

    Ok(Redirect::back())
}

pub async fn destroy(Authenticated(user): Authenticated<User>, board: Board) -> laravel::Result<Redirect> {
    user.authorize(BoardPolicy::view, &board).await?;

    board.favourited_by().detach(&user).await?;

    Ok(Redirect::back())
}
