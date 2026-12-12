use laravel::broadcast;
use laravel::db;
use laravel::model::update;
use laravel::notification;
use laravel::prelude::*;
use laravel::validation::invalid;
use serde_json::json;

use crate::events::CardMoved;
use crate::models::{Activity, ActivityType, BoardPolicy, Card, Column, User};
use crate::notifications::CardMovedToColumn;

#[laravel::input]
#[validate(authenticated)]
pub struct NewPosition {
    #[validate(required.message("Indica a qué columna mover la tarjeta."))]
    column_id: u64,
    #[validate(required.message("Indica a qué posición mover la tarjeta."))]
    position: usize,
}

pub async fn update(
    Authenticated(user): Authenticated<User>,
    card: Card,
    Valid(input): Valid<NewPosition>,
) -> laravel::Result<Redirect> {
    let board = super::board_of(&card).await?;
    user.authorize(BoardPolicy::manage_cards, &board).await?;

    if card.archived_at.is_some() {
        invalid!(position => "Restaura la tarjeta antes de moverla.");
    }

    let target = Column::find(input.column_id).await?;
    let Some(target) = target.filter(|column| column.board_id == board.id && column.archived_at.is_none()) else {
        invalid!(column_id => "Elige una columna activa de este tablero.");
    };

    db::transaction(async |_| {
        let mut destination = active_cards(target.id).await?;
        destination.retain(|other| other.id != card.id);
        let at = input.position.min(destination.len());
        destination.insert(at, card.clone());

        if card.column_id != target.id {
            let source = active_cards(card.column_id)
                .await?
                .into_iter()
                .filter(|other| other.id != card.id);
            renumber(source, card.column_id).await?;

            let from = Column::find_or_fail(card.column_id).await?;
            let data = json!({ "from": from.name, "to": target.name });
            Activity::on_card(&user, board.id, &card, ActivityType::CardMoved, data).await?;
        }
        renumber(destination, target.id).await
    })
    .await?;

    broadcast::event(CardMoved {
        board_id: board.id,
        card_id: card.id,
        column_id: target.id,
    })
    .to_others()
    .await?;

    if card.column_id != target.id {
        for watcher in card.watchers(&board, &user).await? {
            notification::to(&watcher)
                .send(CardMovedToColumn::new(&card, &board, &target, &user))
                .await?;
        }
    }

    // Back to the page the move came from: the board, or the open card itself.
    Ok(Redirect::back())
}

async fn active_cards(column_id: u64) -> laravel::Result<Vec<Card>> {
    Card::query()
        .filter(Card::column_id.eq(column_id) & Card::is_active())
        .order_by(Card::position)
        .order_by(Card::id)
        .get()
        .await
}

async fn renumber(cards: impl IntoIterator<Item = Card>, column_id: u64) -> laravel::Result<()> {
    for (position, mut card) in (0..).zip(cards) {
        update!(card { column_id, position }).await?;
    }

    Ok(())
}
