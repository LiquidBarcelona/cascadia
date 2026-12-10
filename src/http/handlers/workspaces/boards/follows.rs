use laravel::prelude::*;

use crate::http::handlers::workspaces::boards;
use crate::models::{Board, BoardPolicy, User};

pub async fn store(Authenticated(user): Authenticated<User>, board: Board) -> laravel::Result<Redirect> {
    user.authorize(BoardPolicy::view, &board).await?;

    if board.followers().find(user.id).await?.is_none() {
        board.followers().attach(&user).await?;
    }

    Ok(redirect!(boards::show, &board))
}

pub async fn destroy(Authenticated(user): Authenticated<User>, board: Board) -> laravel::Result<Redirect> {
    user.authorize(BoardPolicy::view, &board).await?;

    board.followers().detach(&user).await?;

    Ok(redirect!(boards::show, &board))
}
