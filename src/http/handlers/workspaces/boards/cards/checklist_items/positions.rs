use laravel::db;
use laravel::model::update;
use laravel::prelude::*;

use crate::events;
use crate::http::handlers::workspaces::boards::cards;
use crate::models::{BoardPolicy, ChecklistItem, User};

#[laravel::input]
#[validate(authenticated)]
pub struct NewPosition {
    #[validate(required.message("validation.checklist_item_position_required"))]
    position: usize,
}

pub async fn update(
    Authenticated(user): Authenticated<User>,
    item: ChecklistItem,
    Valid(input): Valid<NewPosition>,
) -> laravel::Result<Redirect> {
    let (card, board) = super::card_and_board_of(&item).await?;
    user.authorize(BoardPolicy::manage_cards, &board).await?;

    db::transaction(async |_| {
        let mut items = card.ordered_checklist_items().get().await?;
        let from = items.iter().position(|other| other.id == item.id).or_abort(404)?;
        let moved = items.remove(from);
        items.insert(input.position.min(items.len()), moved);

        renumber(items).await
    })
    .await?;
    events::card_updated(&board, &card).await?;

    Ok(redirect!(cards::show, &card))
}

pub async fn renumber(items: Vec<ChecklistItem>) -> laravel::Result<()> {
    for (position, mut item) in (0..).zip(items) {
        update!(item { position }).await?;
    }

    Ok(())
}
