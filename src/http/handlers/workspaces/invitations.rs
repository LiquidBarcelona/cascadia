use laravel::mail;
use laravel::model::create;
use laravel::prelude::*;
use laravel::validation::invalid;

use crate::http::handlers::workspaces::members;
use crate::mail::WorkspaceInvitation;
use crate::models::{Invitation, User, Workspace, WorkspacePolicy, WorkspaceRole};

#[laravel::input(fills = Invitation)]
#[validate(authenticated)]
pub struct NewInvitation {
    #[transform(lowercase)]
    #[validate(
        required.message("Introduce el correo electrónico de la persona."),
        email.message("Introduce un correo electrónico válido."),
        max_length(255).message("El correo no puede tener más de :max caracteres."),
    )]
    email: String,
    #[validate(required.message("Elige un rol."))]
    role: WorkspaceRole,
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    workspace: Workspace,
    Valid(input): Valid<NewInvitation>,
) -> laravel::Result<Redirect> {
    user.authorize(WorkspacePolicy::manage_members, &workspace).await?;

    let is_member = workspace
        .members()
        .query()
        .filter(User::email.eq(&input.email))
        .exists()
        .await?;
    if is_member {
        invalid!(email => "Esta persona ya es miembro del espacio.");
    }

    let is_pending = workspace
        .invitations()
        .filter(Invitation::email.eq(&input.email) & Invitation::is_pending())
        .exists()
        .await?;
    if is_pending {
        invalid!(email => "Ya hay una invitación pendiente para este correo.");
    }

    let invitation = create!(Invitation {
        workspace: &workspace,
        inviter: &user,
        ..input
    })
    .await?;

    mail::queue(WorkspaceInvitation::new(&invitation, &workspace, &user)?).await?;

    Ok(redirect!(members::index, &workspace).with("status", format!("Invitación enviada a {}.", invitation.email)))
}

pub async fn destroy(Authenticated(user): Authenticated<User>, invitation: Invitation) -> laravel::Result<Redirect> {
    let workspace = Workspace::find_or_fail(invitation.workspace_id).await?;
    user.authorize(WorkspacePolicy::manage_members, &workspace).await?;

    invitation.delete().await?;

    Ok(redirect!(members::index, &workspace).with("status", "Invitación revocada."))
}
