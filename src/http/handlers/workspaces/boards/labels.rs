use laravel::model::{create, update};
use laravel::prelude::*;

use crate::http::handlers::workspaces::boards;
use crate::models::{Board, BoardPolicy, Label, LabelColour, User};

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

pub async fn store(
    Authenticated(user): Authenticated<User>,
    board: Board,
    Valid(input): Valid<LabelDetails>,
) -> laravel::Result<Redirect> {
    user.authorize(BoardPolicy::configure, &board).await?;

    let label = create!(Label { board: &board, ..input }).await?;

    Ok(redirect!(boards::edit, &board).with("status", format!("Has creado la etiqueta «{}».", label.name)))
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
