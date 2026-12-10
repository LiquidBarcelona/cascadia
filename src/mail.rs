use laravel::mail::Mailable;
use laravel::prelude::*;
use laravel::url;
use serde::Serialize;

use crate::http::handlers::invitation_acceptances;
use crate::models::{Invitation, User, Workspace, WorkspaceRole};

#[derive(Mailable, Serialize)]
#[mail(subject = "{inviter_name} te ha invitado a {workspace_name}")]
pub struct WorkspaceInvitation {
    #[mail(to)]
    pub email: String,
    pub invitation_id: u64,
    pub workspace_name: String,
    pub inviter_name: String,
    pub role: &'static str,
    pub url: String,
}

impl WorkspaceInvitation {
    pub fn new(invitation: &Invitation, workspace: &Workspace, inviter: &User) -> laravel::Result<Self> {
        let url = url::temporary_signed_route(invitation_acceptances::show, 7.days(), invitation)?;
        let role = match invitation.role {
            WorkspaceRole::Admin => "administrador",
            WorkspaceRole::Member => "miembro",
        };

        Ok(Self {
            email: invitation.email.clone(),
            invitation_id: invitation.id,
            workspace_name: workspace.name.clone(),
            inviter_name: inviter.name.clone(),
            role,
            url,
        })
    }
}
