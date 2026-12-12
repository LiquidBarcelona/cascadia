use laravel::model::update;
use laravel::prelude::*;
use serde_json::json;

use crate::events;
use crate::models::{Activity, ActivityType, BoardPolicy, Card, User};

#[laravel::input(fills = Card)]
#[validate(authenticated)]
pub struct CardTitle {
    #[validate(
        required.message("Introduce un título para la tarjeta."),
        max_length(255).message("El título no puede tener más de :max caracteres."),
    )]
    title: String,
}

pub async fn update(
    Authenticated(user): Authenticated<User>,
    mut card: Card,
    Valid(input): Valid<CardTitle>,
) -> laravel::Result<Redirect> {
    let board = super::board_of(&card).await?;
    user.authorize(BoardPolicy::manage_cards, &board).await?;

    let from = card.title.clone();
    if from == input.title {
        return Ok(redirect!(super::show, &card));
    }

    update!(card { ..input }).await?;

    let data = json!({ "from": from, "to": card.title });
    Activity::on_card(&user, board.id, &card, ActivityType::TitleEdited, data).await?;
    events::card_updated(&board, &card).await?;

    Ok(redirect!(super::show, &card))
}
