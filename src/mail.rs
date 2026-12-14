use laravel::mail::Mailable;
use laravel::prelude::*;
use laravel::url;
use serde::Serialize;

use crate::http::handlers::invitation_acceptances;
use crate::lang::Locale;
use crate::models::{Invitation, User, Workspace, WorkspaceRole};

#[derive(Mailable, Serialize)]
#[mail(subject = "{subject}")]
pub struct WorkspaceInvitation {
    #[mail(to)]
    pub email: String,
    pub invitation_id: u64,
    pub workspace_name: String,
    pub inviter_name: String,
    pub role: String,
    pub url: String,
    /// The inviter's language: the person invited may not have an account yet.
    pub locale: Locale,
    pub subject: String,
}

impl WorkspaceInvitation {
    pub fn new(invitation: &Invitation, workspace: &Workspace, inviter: &User) -> laravel::Result<Self> {
        let url = url::temporary_signed_route(invitation_acceptances::show, 7.days(), invitation)?;
        let locale = Locale::current();
        let role = match invitation.role {
            WorkspaceRole::Admin => locale.translate("mail.invitation.role_admin", &[]),
            WorkspaceRole::Member => locale.translate("mail.invitation.role_member", &[]),
        };
        let subject = locale.translate(
            "mail.invitation.subject",
            &[("inviter", &inviter.name), ("workspace", &workspace.name)],
        );

        Ok(Self {
            email: invitation.email.clone(),
            invitation_id: invitation.id,
            workspace_name: workspace.name.clone(),
            inviter_name: inviter.name.clone(),
            role,
            url,
            locale,
            subject,
        })
    }
}
