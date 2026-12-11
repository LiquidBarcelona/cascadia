use laravel::notification;
use laravel::prelude::*;
use laravel::validation::invalid;
use serde_json::json;

use crate::events;
use crate::http::handlers::workspaces::boards::cards;
use crate::models::{Activity, ActivityType, BoardPolicy, Card, User};
use crate::notifications::CardAssigned;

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
        let data = json!({ "assignee": assignee.name });
        Activity::on_card(&user, board.id, &card, ActivityType::AssigneeAdded, data).await?;
        events::card_updated(&board, &card).await?;

        if assignee.id != user.id {
            notification::to(&assignee)
                .send(CardAssigned::new(&card, &board, &user))
                .await?;
        }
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

    if card.assignees().find(assignee.id).await?.is_some() {
        card.assignees().detach(&assignee).await?;
        let data = json!({ "assignee": assignee.name });
        Activity::on_card(&user, board.id, &card, ActivityType::AssigneeRemoved, data).await?;
        events::card_updated(&board, &card).await?;
    }

    Ok(redirect!(cards::show, &card))
}
