use laravel::prelude::*;

use crate::http::handlers::workspaces::boards::cards;
use crate::models::{BoardPolicy, Card, User};

pub async fn store(Authenticated(user): Authenticated<User>, card: Card) -> laravel::Result<Redirect> {
    let board = cards::board_of(&card).await?;
    user.authorize(BoardPolicy::view, &board).await?;

    if card.followers().find(user.id).await?.is_none() {
        card.followers().attach(&user).await?;
    }

    Ok(redirect!(cards::show, &card))
}

pub async fn destroy(Authenticated(user): Authenticated<User>, card: Card) -> laravel::Result<Redirect> {
    let board = cards::board_of(&card).await?;
    user.authorize(BoardPolicy::view, &board).await?;

    card.followers().detach(&user).await?;

    Ok(redirect!(cards::show, &card))
}
