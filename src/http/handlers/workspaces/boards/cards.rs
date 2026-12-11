pub mod archives;
pub mod assignees;
pub mod attachments;
pub mod checklist_items;
pub mod comments;
pub mod due_dates;
pub mod follows;
pub mod labels;
pub mod positions;

use laravel::broadcast;
use laravel::db;
use laravel::head::{self, Head};
use laravel::inertia::Page;
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::validation::invalid;
use serde_json::json;

use crate::events::{self, CardCreated, CardDeleted};
use crate::http::handlers::workspaces::boards::{self, CardFilters};
use crate::models::{Activity, ActivityType, Attachment, Board, BoardPolicy, Card, Column, User};

/// One card per title, in order: the composer sends several when a list is pasted into it.
#[laravel::input]
#[validate(authenticated)]
pub struct NewCards {
    #[validate(
        bail,
        required.message("Introduce un título para la tarjeta."),
        max_items(50).message("No se pueden crear más de :max tarjetas a la vez."),
        each(
            required.message("Introduce un título para la tarjeta."),
            max_length(255).message("El título no puede tener más de :max caracteres."),
        ),
    )]
    titles: Vec<String>,
    /// Index among the column's active cards to insert at; the bottom when left out.
    position: Option<usize>,
}

#[laravel::input(fills = Card)]
#[validate(authenticated)]
pub struct EditCard {
    #[validate(
        required.message("Introduce un título para la tarjeta."),
        max_length(255).message("El título no puede tener más de :max caracteres."),
    )]
    title: String,
    #[validate(max_length(10000).message("La descripción no puede tener más de :max caracteres."))]
    description: Option<String>,
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    column: Column,
    Valid(input): Valid<NewCards>,
) -> laravel::Result<Redirect> {
    let board = Board::find_or_fail(column.board_id).await?;
    user.authorize(BoardPolicy::manage_cards, &board).await?;

    if column.archived_at.is_some() {
        invalid!(titles => "Restaura la columna antes de añadirle tarjetas.");
    }

    let cards = db::transaction(async |tx| {
        // Concurrent composers on one column must not hand out the same positions.
        db::query!(tx, "SELECT id FROM columns WHERE id = {column.id} FOR UPDATE")
            .statement()
            .await?;

        let count = i32::try_from(input.titles.len()).unwrap_or(i32::MAX);
        let active = column
            .cards()
            .filter(Card::is_active())
            .order_by(Card::position)
            .get()
            .await?;
        let first = match input.position.and_then(|index| active.get(index)) {
            Some(next) => {
                column
                    .cards()
                    .filter(Card::is_active())
                    .filter(Card::position.ge(next.position))
                    .increment(Card::position, count)
                    .await?;
                next.position
            }
            None => {
                let last: Option<i32> = column.cards().max(Card::position).await?;
                last.map_or(0, |position| position + 1)
            }
        };

        let mut cards = Vec::with_capacity(input.titles.len());
        for (position, title) in (first..).zip(&input.titles) {
            let card = create!(Card {
                column: &column,
                creator: &user,
                title: title.as_str(),
                position,
            })
            .await?;
            Activity::on_card(
                &user,
                board.id,
                &card,
                ActivityType::CardCreated,
                json!({ "column": column.name }),
            )
            .await?;
            cards.push(card);
        }

        Ok(cards)
    })
    .await?;

    for card in cards {
        broadcast::event(CardCreated {
            board_id: board.id,
            card_id: card.id,
            column_id: column.id,
        })
        .to_others()
        .await?;
    }

    Ok(redirect!(boards::show, &board))
}

pub async fn show(
    Authenticated(user): Authenticated<User>,
    card: Card,
    Query(filters): Query<CardFilters>,
) -> laravel::Result<Page> {
    let board = board_of(&card).await?;
    user.authorize(BoardPolicy::view, &board).await?;

    head::merge(Head::new().title(format!("{} · {}", card.title, board.name)));

    boards::board_page(&user, &board, Some(card), filters).await
}

pub async fn update(
    Authenticated(user): Authenticated<User>,
    mut card: Card,
    Valid(input): Valid<EditCard>,
) -> laravel::Result<Redirect> {
    let board = board_of(&card).await?;
    user.authorize(BoardPolicy::manage_cards, &board).await?;

    let old_title = card.title.clone();
    let old_description = card.description.clone();
    update!(card { ..input }).await?;
    let title_changed = card.title != old_title;
    let description_changed = card.description != old_description;

    if title_changed {
        let data = json!({ "from": old_title, "to": card.title });
        Activity::on_card(&user, board.id, &card, ActivityType::TitleEdited, data).await?;
    }
    if description_changed {
        Activity::on_card(&user, board.id, &card, ActivityType::DescriptionEdited, json!({})).await?;
    }
    if title_changed || description_changed {
        events::card_updated(&board, &card).await?;
    }

    Ok(redirect!(show, &card))
}

pub async fn destroy(Authenticated(user): Authenticated<User>, card: Card) -> laravel::Result<Redirect> {
    let board = board_of(&card).await?;
    user.authorize(BoardPolicy::delete_cards, &board).await?;

    // A stale archived list must not destroy a card that someone has restored meanwhile.
    if card.archived_at.is_none() {
        invalid!(card => "Archiva la tarjeta antes de eliminarla.");
    }

    let status = format!("Has eliminado la tarjeta {}.", card.title);
    let card_id = card.id;
    let attachments = card.attachments().get().await?;
    card.delete().await?;
    Attachment::delete_files(&attachments).await?;

    broadcast::event(CardDeleted {
        board_id: board.id,
        card_id,
    })
    .to_others()
    .await?;

    Ok(redirect!(boards::show, &board).with("status", status))
}

pub async fn board_of(card: &Card) -> laravel::Result<Board> {
    let column = Column::find_or_fail(card.column_id).await?;

    Board::find_or_fail(column.board_id).await
}
