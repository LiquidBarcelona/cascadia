use laravel::head::{self, Head};
use laravel::inertia::{self, Page, props};
use laravel::model::joined;
use laravel::prelude::*;
use laravel::validation::invalid;

use crate::http::handlers::home;
use crate::models::{Invitation, Membership, User, Workspace, WorkspacePolicy, WorkspaceRole};

#[laravel::input(fills = Membership)]
#[validate(authenticated)]
pub struct EditMembership {
    #[validate(required.message("Elige un rol."))]
    role: WorkspaceRole,
}

pub async fn index(Authenticated(user): Authenticated<User>, workspace: Workspace) -> laravel::Result<Page> {
    user.authorize(WorkspacePolicy::view, &workspace).await?;

    let can_manage = user.can(WorkspacePolicy::manage_members, &workspace).await?;
    let members = workspace
        .members()
        .joined()
        .query(|members| members.order_by(User::name))
        .get()
        .await?;
    let invitations = if can_manage {
        workspace
            .invitations()
            .filter(Invitation::is_pending())
            .order_by(Invitation::created_at.desc())
            .get()
            .await?
    } else {
        Vec::new()
    };

    head::merge(Head::new().title(format!("Miembros de {}", workspace.name)));

    Ok(inertia::render(
        "workspaces/members/Index",
        props! { workspace, members, invitations, can_manage },
    ))
}

pub async fn update(
    Authenticated(user): Authenticated<User>,
    workspace: Workspace,
    member: User,
    Valid(input): Valid<EditMembership>,
) -> laravel::Result<Redirect> {
    user.authorize(WorkspacePolicy::manage_members, &workspace).await?;

    let membership = workspace.members().joined().find(member.id).await?.or_abort(404)?;
    let is_demoting_an_admin = membership.join.role == WorkspaceRole::Admin && input.role != WorkspaceRole::Admin;
    if is_demoting_an_admin && workspace.admin_count().await? <= 1 {
        invalid!(role => "El espacio necesita al menos un administrador.");
    }

    workspace
        .members()
        .update_join_row(&member, joined!(Membership { ..input }))
        .await?;

    Ok(redirect!(index, &workspace).with("status", format!("Has cambiado el rol de {}.", member.name)))
}

pub async fn destroy(
    Authenticated(user): Authenticated<User>,
    workspace: Workspace,
    member: User,
) -> laravel::Result<Redirect> {
    let is_leaving = user.id == member.id;
    if !is_leaving {
        user.authorize(WorkspacePolicy::manage_members, &workspace).await?;
    }

    let membership = workspace.members().joined().find(member.id).await?.or_abort(404)?;
    if membership.join.role == WorkspaceRole::Admin && workspace.admin_count().await? <= 1 {
        invalid!(member => "El espacio necesita al menos un administrador.");
    }
    // Someone leaving can still name another board admin; someone removed cannot, so their boards pass to the admin removing them.
    if is_leaving {
        let orphaned = workspace.boards_only_administered_by(&member).await?;
        if !orphaned.is_empty() {
            let names = orphaned
                .iter()
                .map(|board| board.name.as_str())
                .collect::<Vec<_>>()
                .join(", ");
            invalid!(member => format!(
                "Eres el único administrador de estos tableros: {names}. Antes nombra a otro administrador en ellos."
            ));
        }
    }

    workspace.remove_member(&member, &user).await?;

    Ok(if is_leaving {
        redirect!(home::show).with("status", format!("Has salido de {}.", workspace.name))
    } else {
        redirect!(index, &workspace).with("status", format!("Has quitado a {} del espacio.", member.name))
    })
}
