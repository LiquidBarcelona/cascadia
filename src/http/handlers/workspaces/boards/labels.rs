use laravel::db;
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::validation::invalid;

use crate::events;
use crate::http::handlers::workspaces::boards;
use crate::http::handlers::workspaces::boards::cards;
use crate::lang::{t, t_with};
use crate::models::{Board, BoardPolicy, Card, Label, LabelColour, User};

#[laravel::input(fills = Label)]
#[validate(authenticated)]
pub struct LabelDetails {
    #[validate(
        required.message("validation.label_name_required"),
        max_length(50).message("validation.label_name_too_long"),
    )]
    name: String,
    #[validate(required.message("validation.label_colour_required"))]
    colour: LabelColour,
}

#[laravel::input(fills = Label)]
#[validate(authenticated)]
pub struct NewLabel {
    #[validate(
        required.message("validation.label_name_required"),
        max_length(50).message("validation.label_name_too_long"),
    )]
    name: String,
    #[validate(required.message("validation.label_colour_required"))]
    colour: LabelColour,
    /// Set by a card's label picker: the new label goes straight onto that card.
    #[fill(skip)]
    card_id: Option<u64>,
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    board: Board,
    Valid(input): Valid<NewLabel>,
) -> laravel::Result<Redirect> {
    user.authorize(BoardPolicy::configure, &board).await?;

    let Some(card_id) = input.card_id else {
        let label = create!(Label {
            board: &board,
            ..&input
        })
        .await?;

        return Ok(
            redirect!(boards::edit, &board).with("status", t_with("status.label_created", &[("label", &label.name)]))
        );
    };

    let card = match Card::find(card_id).await? {
        Some(card) if cards::board_of(&card).await?.id == board.id => card,
        _ => invalid!(card_id => t("errors.card_not_in_board")),
    };
    db::transaction(async |_| {
        let label = create!(Label {
            board: &board,
            ..&input
        })
        .await?;
        cards::labels::attach(&user, &board, &card, &label).await
    })
    .await?;
    events::card_updated(&board, &card).await?;

    Ok(Redirect::back())
}

pub async fn update(
    Authenticated(user): Authenticated<User>,
    mut label: Label,
    Valid(input): Valid<LabelDetails>,
) -> laravel::Result<Redirect> {
    let board = Board::find_or_fail(label.board_id).await?;
    user.authorize(BoardPolicy::configure, &board).await?;

    update!(label { ..input }).await?;

    Ok(redirect!(boards::edit, &board).with("status", t_with("status.label_saved", &[("label", &label.name)])))
}

pub async fn destroy(Authenticated(user): Authenticated<User>, label: Label) -> laravel::Result<Redirect> {
    let board = Board::find_or_fail(label.board_id).await?;
    user.authorize(BoardPolicy::configure, &board).await?;

    let name = label.name.clone();
    label.delete().await?;

    Ok(redirect!(boards::edit, &board).with("status", t_with("status.label_deleted", &[("label", &name)])))
}
