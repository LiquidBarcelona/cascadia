use laravel::model::update;
use laravel::prelude::*;
use laravel::time::civil::Date;

use crate::http::handlers::workspaces::boards::cards;
use crate::models::{BoardPolicy, Card, User};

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
    update!(card { due_at: Some(due_at) }).await?;

    Ok(redirect!(cards::show, &card))
}

pub async fn destroy(Authenticated(user): Authenticated<User>, mut card: Card) -> laravel::Result<Redirect> {
    let board = super::board_of(&card).await?;
    user.authorize(BoardPolicy::manage_cards, &board).await?;

    update!(card { due_at: None }).await?;

    Ok(redirect!(cards::show, &card))
}
