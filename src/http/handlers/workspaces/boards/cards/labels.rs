use laravel::prelude::*;
use laravel::validation::invalid;

use crate::http::handlers::workspaces::boards::cards;
use crate::models::{BoardPolicy, Card, Label, User};

#[laravel::input]
#[validate(authenticated)]
pub struct CardLabel {
    #[validate(required.message("Elige una etiqueta."))]
    label_id: u64,
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    card: Card,
    Valid(input): Valid<CardLabel>,
) -> laravel::Result<Redirect> {
    let board = super::board_of(&card).await?;
    user.authorize(BoardPolicy::manage_cards, &board).await?;

    let Some(label) = board.labels().find(input.label_id).await? else {
        invalid!(label_id => "Esa etiqueta no es de este tablero.");
    };
    if card.labels().find(label.id).await?.is_none() {
        card.labels().attach(&label).await?;
    }

    Ok(redirect!(cards::show, &card))
}

pub async fn destroy(Authenticated(user): Authenticated<User>, card: Card, label: Label) -> laravel::Result<Redirect> {
    let board = super::board_of(&card).await?;
    user.authorize(BoardPolicy::manage_cards, &board).await?;

    card.labels().detach(&label).await?;

    Ok(redirect!(cards::show, &card))
}
