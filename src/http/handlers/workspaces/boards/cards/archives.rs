use laravel::broadcast;
use laravel::model::update;
use laravel::prelude::*;
use laravel::time::Timestamp;
use laravel::validation::invalid;
use serde_json::json;

use crate::events::{CardArchived, CardRestored};
use crate::http::handlers::workspaces::boards;
use crate::lang::t_with;
use crate::models::{Activity, ActivityType, BoardPolicy, Card, Column, User};

pub async fn store(Authenticated(user): Authenticated<User>, mut card: Card) -> laravel::Result<Redirect> {
    let board = super::board_of(&card).await?;
    user.authorize(BoardPolicy::manage_cards, &board).await?;

    if card.archived_at.is_none() {
        update!(card {
            archived_at: laravel::now()
        })
        .await?;
        Activity::on_card(&user, board.id, &card, ActivityType::CardArchived, json!({})).await?;

        broadcast::event(CardArchived {
            board_id: board.id,
            card_id: card.id,
        })
        .to_others()
        .await?;
    }

    Ok(redirect!(boards::show, &board).with("status", t_with("status.card_archived", &[("card", &card.title)])))
}

pub async fn destroy(Authenticated(user): Authenticated<User>, mut card: Card) -> laravel::Result<Redirect> {
    let board = super::board_of(&card).await?;
    user.authorize(BoardPolicy::manage_cards, &board).await?;

    if card.archived_at.is_some() {
        let column = Column::find_or_fail(card.column_id).await?;
        if column.archived_at.is_some() {
            invalid!(card => t_with("errors.restore_column_first", &[("column", &column.name)]));
        }

        let last: Option<i32> = column.cards().filter(Card::is_active()).max(Card::position).await?;
        update!(card {
            archived_at: None::<Timestamp>,
            position: last.map_or(0, |position| position + 1),
        })
        .await?;
        Activity::on_card(&user, board.id, &card, ActivityType::CardRestored, json!({})).await?;

        broadcast::event(CardRestored {
            board_id: board.id,
            card_id: card.id,
        })
        .to_others()
        .await?;
    }

    Ok(redirect!(boards::show, &board).with("status", t_with("status.card_restored", &[("card", &card.title)])))
}
