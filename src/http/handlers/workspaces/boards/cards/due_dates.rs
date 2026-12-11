use laravel::model::update;
use laravel::prelude::*;
use laravel::time::civil::Date;
use serde_json::json;

use crate::events;
use crate::http::handlers::workspaces::boards::cards;
use crate::models::{Activity, ActivityType, BoardPolicy, Card, User};

#[laravel::input]
#[validate(authenticated)]
pub struct DueDate {
    #[validate(
        required.message("Elige una fecha de vencimiento."),
        date.message("Elige una fecha de vencimiento válida."),
    )]
    due_on: Date,
}

pub async fn update(
    Authenticated(user): Authenticated<User>,
    mut card: Card,
    Valid(input): Valid<DueDate>,
) -> laravel::Result<Redirect> {
    let board = super::board_of(&card).await?;
    user.authorize(BoardPolicy::manage_cards, &board).await?;

    let due_at = input.due_on.in_tz("UTC")?.timestamp();
    if card.due_at != Some(due_at) {
        update!(card { due_at: Some(due_at) }).await?;
        let data = json!({ "due_on": input.due_on });
        Activity::on_card(&user, board.id, &card, ActivityType::DueDateSet, data).await?;
        events::card_updated(&board, &card).await?;
    }

    Ok(redirect!(cards::show, &card))
}

pub async fn destroy(Authenticated(user): Authenticated<User>, mut card: Card) -> laravel::Result<Redirect> {
    let board = super::board_of(&card).await?;
    user.authorize(BoardPolicy::manage_cards, &board).await?;

    if card.due_at.is_some() {
        update!(card { due_at: None }).await?;
        Activity::on_card(&user, board.id, &card, ActivityType::DueDateRemoved, json!({})).await?;
        events::card_updated(&board, &card).await?;
    }

    Ok(redirect!(cards::show, &card))
}
