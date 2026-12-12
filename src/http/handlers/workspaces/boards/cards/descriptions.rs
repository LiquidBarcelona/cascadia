use laravel::model::update;
use laravel::prelude::*;
use serde_json::json;

use crate::events;
use crate::models::{Activity, ActivityType, BoardPolicy, Card, User};

#[laravel::input(fills = Card)]
#[validate(authenticated)]
pub struct CardDescription {
    #[validate(max_length(10000).message("La descripción no puede tener más de :max caracteres."))]
    description: Option<String>,
}

pub async fn update(
    Authenticated(user): Authenticated<User>,
    mut card: Card,
    Valid(input): Valid<CardDescription>,
) -> laravel::Result<Redirect> {
    let board = super::board_of(&card).await?;
    user.authorize(BoardPolicy::manage_cards, &board).await?;

    if card.description == input.description {
        return Ok(redirect!(super::show, &card));
    }

    update!(card { ..input }).await?;

    Activity::on_card(&user, board.id, &card, ActivityType::DescriptionEdited, json!({})).await?;
    events::card_updated(&board, &card).await?;

    Ok(redirect!(super::show, &card))
}
