use laravel::model::update;
use laravel::prelude::*;
use serde_json::json;

use crate::events;
use crate::http::handlers::workspaces::boards::cards;
use crate::models::{Activity, ActivityType, BoardPolicy, ChecklistItem, User};

pub async fn store(Authenticated(user): Authenticated<User>, item: ChecklistItem) -> laravel::Result<Redirect> {
    mark(&user, item, true).await
}

pub async fn destroy(Authenticated(user): Authenticated<User>, item: ChecklistItem) -> laravel::Result<Redirect> {
    mark(&user, item, false).await
}

async fn mark(user: &User, mut item: ChecklistItem, done: bool) -> laravel::Result<Redirect> {
    let (card, board) = super::card_and_board_of(&item).await?;
    user.authorize(BoardPolicy::manage_cards, &board).await?;

    if item.done != done {
        let r#type = match done {
            true => ActivityType::ChecklistItemCompleted,
            false => ActivityType::ChecklistItemReopened,
        };
        let data = json!({ "item": item.text });
        update!(item { done }).await?;
        Activity::on_card(user, board.id, &card, r#type, data).await?;
        events::card_updated(&board, &card).await?;
    }

    Ok(redirect!(cards::show, &card))
}
