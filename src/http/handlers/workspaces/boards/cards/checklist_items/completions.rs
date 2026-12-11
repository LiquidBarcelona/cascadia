use laravel::model::update;
use laravel::prelude::*;

use crate::events;
use crate::http::handlers::workspaces::boards::cards;
use crate::models::{BoardPolicy, ChecklistItem, User};

pub async fn store(Authenticated(user): Authenticated<User>, item: ChecklistItem) -> laravel::Result<Redirect> {
    mark(&user, item, true).await
}

pub async fn destroy(Authenticated(user): Authenticated<User>, item: ChecklistItem) -> laravel::Result<Redirect> {
    mark(&user, item, false).await
}

async fn mark(user: &User, mut item: ChecklistItem, done: bool) -> laravel::Result<Redirect> {
    let (card, board) = super::card_and_board_of(&item).await?;
    user.authorize(BoardPolicy::manage_cards, &board).await?;

    update!(item { done }).await?;
    events::card_updated(&board, &card).await?;

    Ok(redirect!(cards::show, &card))
}
