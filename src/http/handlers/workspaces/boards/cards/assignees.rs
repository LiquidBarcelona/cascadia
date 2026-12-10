use laravel::prelude::*;
use laravel::validation::invalid;

use crate::http::handlers::workspaces::boards::cards;
use crate::models::{BoardPolicy, Card, User};

#[laravel::input]
#[validate(authenticated)]
pub struct CardAssignee {
    #[validate(required.message("Elige a quién asignar la tarjeta."))]
    user_id: u64,
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    card: Card,
    Valid(input): Valid<CardAssignee>,
) -> laravel::Result<Redirect> {
    let board = super::board_of(&card).await?;
    user.authorize(BoardPolicy::manage_cards, &board).await?;

    let Some(assignee) = board
        .assignable_members()
        .filter(User::id.eq(input.user_id))
        .first()
        .await?
    else {
        invalid!(user_id => "Solo puedes asignar la tarjeta a miembros del tablero que no sean observadores.");
    };
    if card.assignees().find(assignee.id).await?.is_none() {
        card.assignees().attach(&assignee).await?;
    }

    Ok(redirect!(cards::show, &card))
}

pub async fn destroy(
    Authenticated(user): Authenticated<User>,
    card: Card,
    assignee: User,
) -> laravel::Result<Redirect> {
    let board = super::board_of(&card).await?;
    user.authorize(BoardPolicy::manage_cards, &board).await?;

    card.assignees().detach(&assignee).await?;

    Ok(redirect!(cards::show, &card))
}
