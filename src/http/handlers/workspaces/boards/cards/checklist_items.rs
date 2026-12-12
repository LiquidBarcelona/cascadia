pub mod completions;
pub mod positions;

use laravel::db;
use laravel::model::{create, update};
use laravel::prelude::*;
use serde_json::json;

use crate::events;
use crate::http::handlers::workspaces::boards::cards;
use crate::models::{Activity, ActivityType, Board, BoardPolicy, Card, ChecklistItem, User};

#[laravel::input(fills = ChecklistItem)]
#[validate(authenticated)]
pub struct ItemText {
    #[validate(
        required.message("Escribe el texto del elemento."),
        max_length(255).message("El texto no puede tener más de :max caracteres."),
    )]
    text: String,
}

/// A new item, or a deleted one put back by undo with its place and tick.
#[laravel::input]
#[validate(authenticated)]
pub struct NewItem {
    #[validate(
        required.message("Escribe el texto del elemento."),
        max_length(255).message("El texto no puede tener más de :max caracteres."),
    )]
    text: String,
    /// Index among the card's items to insert at; the end when left out.
    position: Option<usize>,
    #[serde(default)]
    done: bool,
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    card: Card,
    Valid(input): Valid<NewItem>,
) -> laravel::Result<Redirect> {
    let board = cards::board_of(&card).await?;
    user.authorize(BoardPolicy::manage_cards, &board).await?;

    let item = db::transaction(async |_| {
        let mut items = card.ordered_checklist_items().get().await?;
        let item = create!(ChecklistItem {
            card: &card,
            text: input.text.clone(),
            done: input.done,
            position: i32::try_from(items.len()).unwrap_or(i32::MAX),
        })
        .await?;
        if let Some(index) = input.position.filter(|index| *index < items.len()) {
            items.insert(index, item.clone());
            positions::renumber(items).await?;
        }

        Ok(item)
    })
    .await?;
    let data = json!({ "item": item.text });
    Activity::on_card(&user, board.id, &card, ActivityType::ChecklistItemAdded, data).await?;
    events::card_updated(&board, &card).await?;

    Ok(redirect!(cards::show, &card))
}

pub async fn update(
    Authenticated(user): Authenticated<User>,
    mut item: ChecklistItem,
    Valid(input): Valid<ItemText>,
) -> laravel::Result<Redirect> {
    let (card, board) = card_and_board_of(&item).await?;
    user.authorize(BoardPolicy::manage_cards, &board).await?;

    if item.text == input.text {
        return Ok(redirect!(cards::show, &card));
    }

    let data = json!({ "from": item.text, "to": input.text });
    update!(item { ..input }).await?;
    Activity::on_card(&user, board.id, &card, ActivityType::ChecklistItemRenamed, data).await?;
    events::card_updated(&board, &card).await?;

    Ok(redirect!(cards::show, &card))
}

pub async fn destroy(Authenticated(user): Authenticated<User>, item: ChecklistItem) -> laravel::Result<Redirect> {
    let (card, board) = card_and_board_of(&item).await?;
    user.authorize(BoardPolicy::manage_cards, &board).await?;

    let data = json!({ "item": item.text });
    db::transaction(async |_| {
        item.delete().await?;
        positions::renumber(card.ordered_checklist_items().get().await?).await
    })
    .await?;
    Activity::on_card(&user, board.id, &card, ActivityType::ChecklistItemRemoved, data).await?;
    events::card_updated(&board, &card).await?;

    Ok(redirect!(cards::show, &card))
}

async fn card_and_board_of(item: &ChecklistItem) -> laravel::Result<(Card, Board)> {
    let card = Card::find_or_fail(item.card_id).await?;
    let board = cards::board_of(&card).await?;

    Ok((card, board))
}
