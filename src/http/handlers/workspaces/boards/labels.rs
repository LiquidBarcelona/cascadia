use laravel::db;
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::validation::invalid;
use serde_json::json;

use crate::events;
use crate::http::handlers::workspaces::boards;
use crate::http::handlers::workspaces::boards::cards;
use crate::models::{Activity, ActivityType, Board, BoardPolicy, Card, Label, LabelColour, User};

#[laravel::input(fills = Label)]
#[validate(authenticated)]
pub struct LabelDetails {
    #[validate(
        required.message("Introduce un nombre para la etiqueta."),
        max_length(50).message("El nombre no puede tener más de :max caracteres."),
    )]
    name: String,
    #[validate(required.message("Elige un color de la paleta."))]
    colour: LabelColour,
}

#[laravel::input(fills = Label)]
#[validate(authenticated)]
pub struct NewLabel {
    #[validate(
        required.message("Introduce un nombre para la etiqueta."),
        max_length(50).message("El nombre no puede tener más de :max caracteres."),
    )]
    name: String,
    #[validate(required.message("Elige un color de la paleta."))]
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

        return Ok(redirect!(boards::edit, &board).with("status", format!("Has creado la etiqueta «{}».", label.name)));
    };

    let card = match Card::find(card_id).await? {
        Some(card) if cards::board_of(&card).await?.id == board.id => card,
        _ => invalid!(card_id => "Esa tarjeta no es de este tablero."),
    };
    db::transaction(async |_| {
        let label = create!(Label {
            board: &board,
            ..&input
        })
        .await?;
        card.labels().attach(&label).await?;
        let data = json!({ "label": label.name, "colour": label.colour });
        Activity::on_card(&user, board.id, &card, ActivityType::LabelAdded, data).await
    })
    .await?;
    events::card_updated(&board, &card).await?;

    Ok(redirect!(cards::show, &card))
}

pub async fn update(
    Authenticated(user): Authenticated<User>,
    mut label: Label,
    Valid(input): Valid<LabelDetails>,
) -> laravel::Result<Redirect> {
    let board = Board::find_or_fail(label.board_id).await?;
    user.authorize(BoardPolicy::configure, &board).await?;

    update!(label { ..input }).await?;

    Ok(redirect!(boards::edit, &board).with("status", format!("Has guardado la etiqueta «{}».", label.name)))
}

pub async fn destroy(Authenticated(user): Authenticated<User>, label: Label) -> laravel::Result<Redirect> {
    let board = Board::find_or_fail(label.board_id).await?;
    user.authorize(BoardPolicy::configure, &board).await?;

    let name = label.name.clone();
    label.delete().await?;

    Ok(redirect!(boards::edit, &board).with("status", format!("Has eliminado la etiqueta «{name}».")))
}
