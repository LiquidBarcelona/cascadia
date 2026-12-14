use laravel::model::joined;
use laravel::prelude::*;
use laravel::validation::invalid;

use crate::http::handlers::workspaces::{self, boards};
use crate::lang::{t, t_with};
use crate::models::{Board, BoardMembership, BoardPolicy, BoardRole, User, Workspace};

#[laravel::input]
#[validate(authenticated)]
pub struct NewBoardMember {
    #[validate(required.message("validation.board_member_required"))]
    user_id: u64,
    #[validate(required.message("validation.role_required"))]
    role: BoardRole,
}

#[laravel::input(fills = BoardMembership)]
#[validate(authenticated)]
pub struct EditBoardMembership {
    #[validate(required.message("validation.role_required"))]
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
        invalid!(user_id => t("errors.only_workspace_members"));
    };
    if board.members().find(member.id).await?.is_some() {
        invalid!(user_id => t_with("errors.already_on_board", &[("name", &member.name)]));
    }

    board
        .members()
        .attach((&member, joined!(BoardMembership { role: input.role })))
        .await?;

    Ok(redirect!(boards::edit, &board).with("status", t_with("status.board_member_added", &[("name", &member.name)])))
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
        invalid!(role => t("errors.board_needs_admin"));
    }

    board
        .members()
        .update_join_row(&member, joined!(BoardMembership { ..input }))
        .await?;

    Ok(back_from_settings(&user, &board)
        .await?
        .with("status", t_with("status.role_changed", &[("name", &member.name)])))
}

pub async fn destroy(
    Authenticated(user): Authenticated<User>,
    board: Board,
    member: User,
) -> laravel::Result<Redirect> {
    user.authorize(BoardPolicy::configure, &board).await?;

    let membership = board.members().joined().find(member.id).await?.or_abort(404)?;
    if membership.join.role == BoardRole::Admin && board.admin_count().await? <= 1 {
        invalid!(member => t("errors.board_needs_admin"));
    }

    board.members().detach(&member).await?;

    Ok(back_from_settings(&user, &board).await?.with(
        "status",
        t_with("status.board_member_removed", &[("name", &member.name)]),
    ))
}

// An admin who demotes or removes themselves can no longer open the settings page.
async fn back_from_settings(user: &User, board: &Board) -> laravel::Result<Redirect> {
    Ok(match board.role_of(user).await? {
        Some(BoardRole::Admin) => redirect!(boards::edit, board),
        Some(_) => redirect!(boards::show, board),
        None => redirect!(workspaces::show, board.workspace_id),
    })
}
