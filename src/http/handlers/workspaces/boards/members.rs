use laravel::model::joined;
use laravel::prelude::*;
use laravel::validation::invalid;

use crate::http::handlers::workspaces::{self, boards};
use crate::models::{Board, BoardMembership, BoardPolicy, BoardRole, User, Workspace};

#[laravel::input]
#[validate(authenticated)]
pub struct NewBoardMember {
    #[validate(required.message("Elige a una persona del espacio."))]
    user_id: u64,
    #[validate(required.message("Elige un rol."))]
    role: BoardRole,
}

#[laravel::input(fills = BoardMembership)]
#[validate(authenticated)]
pub struct EditBoardMembership {
    #[validate(required.message("Elige un rol."))]
    role: BoardRole,
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    board: Board,
    Valid(input): Valid<NewBoardMember>,
) -> laravel::Result<Redirect> {
    user.authorize(BoardPolicy::configure, &board).await?;

    let workspace = Workspace::find_or_fail(board.workspace_id).await?;
    let Some(member) = workspace.members().find(input.user_id).await? else {
        invalid!(user_id => "Solo puedes añadir personas del espacio de trabajo.");
    };
    if board.members().find(member.id).await?.is_some() {
        invalid!(user_id => format!("{} ya está en el tablero.", member.name));
    }

    board
        .members()
        .attach((&member, joined!(BoardMembership { role: input.role })))
        .await?;

    Ok(redirect!(boards::edit, &board).with("status", format!("Has añadido a {} al tablero.", member.name)))
}

pub async fn update(
    Authenticated(user): Authenticated<User>,
    board: Board,
    member: User,
    Valid(input): Valid<EditBoardMembership>,
) -> laravel::Result<Redirect> {
    user.authorize(BoardPolicy::configure, &board).await?;

    let membership = board.members().joined().find(member.id).await?.or_abort(404)?;
    if membership.join.role == BoardRole::Admin && input.role != BoardRole::Admin && board.admin_count().await? <= 1 {
        invalid!(role => "El tablero necesita al menos un administrador.");
    }

    board
        .members()
        .update_join_row(&member, joined!(BoardMembership { ..input }))
        .await?;

    Ok(back_from_settings(&user, &board)
        .await?
        .with("status", format!("Has cambiado el rol de {}.", member.name)))
}

pub async fn destroy(
    Authenticated(user): Authenticated<User>,
    board: Board,
    member: User,
) -> laravel::Result<Redirect> {
    user.authorize(BoardPolicy::configure, &board).await?;

    let membership = board.members().joined().find(member.id).await?.or_abort(404)?;
    if membership.join.role == BoardRole::Admin && board.admin_count().await? <= 1 {
        invalid!(member => "El tablero necesita al menos un administrador.");
    }

    board.members().detach(&member).await?;

    Ok(back_from_settings(&user, &board)
        .await?
        .with("status", format!("Has quitado a {} del tablero.", member.name)))
}

// An admin who demotes or removes themselves can no longer open the settings page.
async fn back_from_settings(user: &User, board: &Board) -> laravel::Result<Redirect> {
    Ok(match board.role_of(user).await? {
        Some(BoardRole::Admin) => redirect!(boards::edit, board),
        Some(_) => redirect!(boards::show, board),
        None => redirect!(workspaces::show, board.workspace_id),
    })
}
