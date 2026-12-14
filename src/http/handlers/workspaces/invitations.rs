use laravel::mail;
use laravel::model::create;
use laravel::prelude::*;
use laravel::validation::invalid;

use crate::http::handlers::workspaces::members;
use crate::lang::{t, t_with};
use crate::mail::WorkspaceInvitation;
use crate::models::{Invitation, User, Workspace, WorkspacePolicy, WorkspaceRole};

#[laravel::input(fills = Invitation)]
#[validate(authenticated)]
pub struct NewInvitation {
    #[transform(lowercase)]
    #[validate(
        required.message("validation.invitee_email_required"),
        email.message("validation.email_invalid"),
        max_length(255).message("validation.email_too_long"),
    )]
    email: String,
    #[validate(required.message("validation.role_required"))]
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
        invalid!(email => t("errors.already_member"));
    }

    let is_pending = workspace
        .invitations()
        .filter(Invitation::email.eq(&input.email) & Invitation::is_pending())
        .exists()
        .await?;
    if is_pending {
        invalid!(email => t("errors.invitation_pending"));
    }

    let invitation = create!(Invitation {
        workspace: &workspace,
        inviter: &user,
        ..input
    })
    .await?;

    mail::queue(WorkspaceInvitation::new(&invitation, &workspace, &user)?).await?;

    Ok(redirect!(members::index, &workspace).with(
        "status",
        t_with("status.invitation_sent", &[("email", &invitation.email)]),
    ))
}

pub async fn destroy(Authenticated(user): Authenticated<User>, invitation: Invitation) -> laravel::Result<Redirect> {
    let workspace = Workspace::find_or_fail(invitation.workspace_id).await?;
    user.authorize(WorkspacePolicy::manage_members, &workspace).await?;

    invitation.delete().await?;

    Ok(redirect!(members::index, &workspace).with("status", t("status.invitation_revoked")))
}
