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
use laravel::head::{self, Head};
use laravel::inertia::Page;
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::validation::invalid;
use serde_json::json;

use crate::events::{self, CardCreated, CardDeleted};
use crate::http::handlers::workspaces::boards::{self, CardFilters};
use crate::models::{Activity, ActivityType, Attachment, Board, BoardPolicy, Card, Column, User};

#[laravel::input(fills = Card)]
#[validate(authenticated)]
pub struct NewCard {
    #[validate(
        required.message("Introduce un título para la tarjeta."),
        max_length(255).message("El título no puede tener más de :max caracteres."),
    )]
    title: String,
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
    Valid(input): Valid<NewCard>,
) -> laravel::Result<Redirect> {
    let board = Board::find_or_fail(column.board_id).await?;
    user.authorize(BoardPolicy::manage_cards, &board).await?;

    if column.archived_at.is_some() {
        invalid!(title => "Restaura la columna antes de añadirle tarjetas.");
    }

    let last: Option<i32> = column.cards().max(Card::position).await?;
    let card = create!(Card {
        column: &column,
        creator: &user,
        position: last.map_or(0, |position| position + 1),
        ..input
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

    broadcast::event(CardCreated {
        board_id: board.id,
        card_id: card.id,
        column_id: column.id,
    })
    .to_others()
    .await?;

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
