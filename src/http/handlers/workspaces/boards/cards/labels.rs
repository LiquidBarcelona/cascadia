use laravel::prelude::*;
use laravel::validation::invalid;
use serde_json::json;

use crate::events;
use crate::lang::t;
use crate::models::{Activity, ActivityType, Board, BoardPolicy, Card, Label, User};

#[laravel::input]
#[validate(authenticated)]
pub struct CardLabel {
    #[validate(required.message("validation.label_required"))]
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
        invalid!(label_id => t("errors.label_not_in_board"));
    };
    if card.labels().find(label.id).await?.is_none() {
        attach(&user, &board, &card, &label).await?;
        events::card_updated(&board, &card).await?;
    }

    Ok(Redirect::back())
}

/// Puts the label on the card and records it in the card's history.
pub async fn attach(user: &User, board: &Board, card: &Card, label: &Label) -> laravel::Result<()> {
    card.labels().attach(label).await?;
    let data = json!({ "label": label.name, "colour": label.colour });
    Activity::on_card(user, board.id, card, ActivityType::LabelAdded, data).await?;

    Ok(())
}

pub async fn destroy(Authenticated(user): Authenticated<User>, card: Card, label: Label) -> laravel::Result<Redirect> {
    let board = super::board_of(&card).await?;
    user.authorize(BoardPolicy::manage_cards, &board).await?;

    if card.labels().find(label.id).await?.is_some() {
        card.labels().detach(&label).await?;
        let data = json!({ "label": label.name, "colour": label.colour });
        Activity::on_card(&user, board.id, &card, ActivityType::LabelRemoved, data).await?;
        events::card_updated(&board, &card).await?;
    }

    Ok(Redirect::back())
}
