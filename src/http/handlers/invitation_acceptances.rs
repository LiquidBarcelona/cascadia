use laravel::db;
use laravel::head::{self, Head};
use laravel::inertia::{self, props};
use laravel::model::{joined, update};
use laravel::prelude::*;

use crate::http::handlers::workspaces;
use crate::lang::{t, t_with};
use crate::models::{Invitation, Membership, User, Workspace};

const INTENDED_URL: &str = "url.intended";

pub async fn show(invitation: Invitation, request: Request) -> laravel::Result<Response> {
    if !request.has_valid_signature() {
        laravel::abort!(403, t("errors.invalid_invitation"));
    }

    let workspace = Workspace::find_or_fail(invitation.workspace_id).await?;

    let Some(user) = request.user::<User>().await? else {
        laravel::abort_if(invitation.accepted_at.is_some(), 404)?;

        // Login and registration redirect back here once the guest has an account...
        request.session()?.put(INTENDED_URL, request.full_url());

        head::merge(Head::new().title(t_with("titles.invitation", &[("workspace", &workspace.name)])));

        return Ok(inertia::render("invitations/Show", props! { invitation, workspace }).into_response());
    };

    if !workspace.has_member(&user).await? {
        laravel::abort_if(invitation.accepted_at.is_some(), 404)?;
        accept(invitation, &workspace, &user).await?;
    }

    Ok(redirect!(workspaces::show, &workspace)
        .with(
            "status",
            t_with("status.joined_workspace", &[("workspace", &workspace.name)]),
        )
        .into_response())
}

async fn accept(mut invitation: Invitation, workspace: &Workspace, user: &User) -> laravel::Result<()> {
    db::transaction(async |_| {
        let role = invitation.role;
        workspace.members().attach((user, joined!(Membership { role }))).await?;
        update!(invitation {
            accepted_at: laravel::now()
        })
        .await?;

        Ok(())
    })
    .await
}
