use app::http::handlers::invitation_acceptances;
use app::mail::WorkspaceInvitation;
use app::models::{Invitation, Membership, User, Workspace, WorkspaceRole};
use laravel::mail;
use laravel::model::{joined, update};
use laravel::testing::prelude::*;
use laravel::url;

#[laravel::test]
async fn admins_can_invite_people_by_email_with_a_role(app: Application) -> laravel::Result<()> {
    let mail = mail::fake();
    let admin = User::factory().create().await?;
    let workspace = workspace_with(&admin, WorkspaceRole::Admin).await?;

    app.post(format!("/workspaces/{}/invitations", workspace.id))
        .acting_as(&admin)
        .form([("email", "Nueva@Example.com"), ("role", "admin")])
        .await
        .assert_redirect_to(format!("/workspaces/{}/members", workspace.id));

    let invitation = Invitation::first_where(Invitation::email.eq("nueva@example.com"))
        .await?
        .expect("the invitation was created");
    assert_eq!(invitation.workspace_id, workspace.id);
    assert_eq!(invitation.inviter_id, admin.id);
    assert_eq!(invitation.role, WorkspaceRole::Admin);
    assert_eq!(invitation.accepted_at, None);

    mail.assert_queued_where::<WorkspaceInvitation>(|queued| {
        queued.has_to("nueva@example.com")
            && queued.mailable().invitation_id == invitation.id
            && queued.mailable().url.contains("signature=")
            && queued.html().is_some_and(|html| html.contains(&workspace.name))
    });

    Ok(())
}

#[laravel::test]
async fn members_cannot_invite_people(app: Application) -> laravel::Result<()> {
    let mail = mail::fake();
    let member = User::factory().create().await?;
    let workspace = workspace_with(&member, WorkspaceRole::Member).await?;

    app.post(format!("/workspaces/{}/invitations", workspace.id))
        .acting_as(&member)
        .form([("email", "nueva@example.com"), ("role", "member")])
        .await
        .assert_forbidden();

    assert_eq!(Invitation::query().count().await?, 0);
    mail.assert_nothing_sent();

    Ok(())
}

#[laravel::test]
async fn an_invitation_needs_a_valid_email_and_role(app: Application) -> laravel::Result<()> {
    let admin = User::factory().create().await?;
    let workspace = workspace_with(&admin, WorkspaceRole::Admin).await?;

    app.post(format!("/workspaces/{}/invitations", workspace.id))
        .acting_as(&admin)
        .form([("email", "no-es-un-correo"), ("role", "owner")])
        .await
        .assert_invalid(&["email", "role"]);

    assert_eq!(Invitation::query().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn existing_members_and_pending_emails_cannot_be_invited_again(app: Application) -> laravel::Result<()> {
    let admin = User::factory().create().await?;
    let workspace = workspace_with(&admin, WorkspaceRole::Admin).await?;
    Invitation::factory()
        .state(move |invitation, _| invitation.workspace_id(workspace.id).email("pendiente@example.com"))
        .create()
        .await?;

    app.post(format!("/workspaces/{}/invitations", workspace.id))
        .acting_as(&admin)
        .form([("email", admin.email.as_str()), ("role", "member")])
        .await
        .assert_invalid(&["email"]);

    app.post(format!("/workspaces/{}/invitations", workspace.id))
        .acting_as(&admin)
        .form([("email", "pendiente@example.com"), ("role", "member")])
        .await
        .assert_invalid(&["email"]);

    assert_eq!(Invitation::query().count().await?, 1);

    Ok(())
}

#[laravel::test]
async fn an_existing_user_who_opens_the_link_joins_with_the_invited_role(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let invitation = invitation_for(&user.email, WorkspaceRole::Admin).await?;

    app.get(accept_url(&invitation)?)
        .acting_as(&user)
        .await
        .assert_redirect_to(format!("/workspaces/{}", invitation.workspace_id));

    assert_eq!(
        role_in(invitation.workspace_id, &user).await?,
        Some(WorkspaceRole::Admin)
    );
    let invitation = Invitation::find_or_fail(invitation.id).await?;
    assert!(invitation.accepted_at.is_some());

    Ok(())
}

#[laravel::test]
async fn a_new_person_can_register_from_the_link_and_join(app: Application) -> laravel::Result<()> {
    let invitation = invitation_for("nueva@example.com", WorkspaceRole::Member).await?;
    let link = accept_url(&invitation)?;

    let invitation_page = app.get(&link).await;
    invitation_page
        .assert_inertia()
        .component("invitations/Show")
        .equals("invitation.email", "nueva@example.com")
        .equals("workspace.id", invitation.workspace_id);

    app.post("/register")
        .with_cookies_from(&invitation_page)
        .form([
            ("name", "Nueva Persona"),
            ("email", "nueva@example.com"),
            ("password", "secret-password"),
            ("password_confirmation", "secret-password"),
        ])
        .follow_redirects()
        .await
        .assert_inertia()
        .component("workspaces/Show");

    let user = User::first_where(User::email.eq("nueva@example.com"))
        .await?
        .expect("the user registered");
    assert_eq!(
        role_in(invitation.workspace_id, &user).await?,
        Some(WorkspaceRole::Member)
    );

    Ok(())
}

#[laravel::test]
async fn a_tampered_link_is_rejected(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let invitation = invitation_for(&user.email, WorkspaceRole::Admin).await?;
    let other = invitation_for("otra@example.com", WorkspaceRole::Member).await?;
    let tampered = accept_url(&invitation)?.replace(
        &format!("/invitations/{}/", invitation.id),
        &format!("/invitations/{}/", other.id),
    );

    app.get(tampered).acting_as(&user).await.assert_forbidden();

    assert_eq!(role_in(other.workspace_id, &user).await?, None);

    Ok(())
}

#[laravel::test]
async fn a_used_link_cannot_add_someone_else(app: Application) -> laravel::Result<()> {
    let first = User::factory().create().await?;
    let second = User::factory().create().await?;
    let invitation = invitation_for(&first.email, WorkspaceRole::Member).await?;
    let link = accept_url(&invitation)?;

    app.get(&link).acting_as(&first).await.assert_redirect();
    app.get(&link).acting_as(&first).await.assert_redirect();
    app.get(&link).acting_as(&second).await.assert_not_found();

    assert_eq!(role_in(invitation.workspace_id, &second).await?, None);

    Ok(())
}

#[laravel::test]
async fn a_guest_opening_a_used_link_is_not_asked_to_register(app: Application) -> laravel::Result<()> {
    let first = User::factory().create().await?;
    let invitation = invitation_for(&first.email, WorkspaceRole::Member).await?;
    let link = accept_url(&invitation)?;

    app.get(&link).acting_as(&first).await.assert_redirect();
    app.get(&link).await.assert_not_found();

    Ok(())
}

#[laravel::test]
async fn admins_see_pending_invitations_and_members_do_not(app: Application) -> laravel::Result<()> {
    let admin = User::factory().create().await?;
    let member = User::factory().create().await?;
    let workspace = workspace_with(&admin, WorkspaceRole::Admin).await?;
    add_member(&workspace, &member, WorkspaceRole::Member).await?;
    let pending = Invitation::factory()
        .state(move |invitation, _| invitation.workspace_id(workspace.id))
        .create()
        .await?;
    let mut accepted = Invitation::factory()
        .state(move |invitation, _| invitation.workspace_id(workspace.id))
        .create()
        .await?;
    update!(accepted {
        accepted_at: laravel::now()
    })
    .await?;

    app.get(format!("/workspaces/{}/members", workspace.id))
        .acting_as(&admin)
        .await
        .assert_inertia()
        .component("workspaces/members/Index")
        .has_count("members", 2)
        .has_count("invitations", 1)
        .equals("invitations.0.id", pending.id);

    app.get(format!("/workspaces/{}/members", workspace.id))
        .acting_as(&member)
        .await
        .assert_inertia()
        .component("workspaces/members/Index")
        .has_count("members", 2)
        .has_count("invitations", 0);

    Ok(())
}

#[laravel::test]
async fn admins_can_revoke_an_invitation_and_its_link_stops_working(app: Application) -> laravel::Result<()> {
    let admin = User::factory().create().await?;
    let invited = User::factory().create().await?;
    let workspace = workspace_with(&admin, WorkspaceRole::Admin).await?;
    let email = invited.email.clone();
    let invitation = Invitation::factory()
        .state(move |invitation, _| invitation.workspace_id(workspace.id).email(email.clone()))
        .create()
        .await?;
    let link = accept_url(&invitation)?;

    app.delete(format!("/invitations/{}", invitation.id))
        .acting_as(&admin)
        .await
        .assert_redirect_to(format!("/workspaces/{}/members", workspace.id));

    assert!(Invitation::find(invitation.id).await?.is_none());
    app.get(link).acting_as(&invited).await.assert_not_found();
    assert_eq!(role_in(workspace.id, &invited).await?, None);

    Ok(())
}

#[laravel::test]
async fn members_cannot_revoke_invitations(app: Application) -> laravel::Result<()> {
    let member = User::factory().create().await?;
    let workspace = workspace_with(&member, WorkspaceRole::Member).await?;
    let invitation = Invitation::factory()
        .state(move |invitation, _| invitation.workspace_id(workspace.id))
        .create()
        .await?;

    app.delete(format!("/invitations/{}", invitation.id))
        .acting_as(&member)
        .await
        .assert_forbidden();

    assert!(Invitation::find(invitation.id).await?.is_some());

    Ok(())
}

fn accept_url(invitation: &Invitation) -> laravel::Result<String> {
    url::temporary_signed_route(invitation_acceptances::show, 7.days(), invitation)
}

async fn invitation_for(email: &str, role: WorkspaceRole) -> laravel::Result<Invitation> {
    let email = email.to_owned();

    Invitation::factory()
        .state(move |invitation, _| invitation.email(email.clone()).role(role))
        .create()
        .await
}

async fn workspace_with(user: &User, role: WorkspaceRole) -> laravel::Result<Workspace> {
    let workspace = Workspace::factory().create().await?;
    add_member(&workspace, user, role).await?;

    Ok(workspace)
}

async fn add_member(workspace: &Workspace, user: &User, role: WorkspaceRole) -> laravel::Result<()> {
    workspace.members().attach((user, joined!(Membership { role }))).await
}

async fn role_in(workspace_id: u64, user: &User) -> laravel::Result<Option<WorkspaceRole>> {
    let workspace = Workspace::find_or_fail(workspace_id).await?;
    let membership = workspace.members().joined().find(user.id).await?;

    Ok(membership.map(|member| member.join.role))
}
