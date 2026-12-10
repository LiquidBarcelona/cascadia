use laravel::head::{self, Head};
use laravel::inertia::{self, Page, props};
use laravel::model::joined;
use laravel::prelude::*;
use laravel::validation::invalid;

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
