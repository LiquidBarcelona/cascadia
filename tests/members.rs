use app::models::{Membership, User, Workspace, WorkspaceRole};
use laravel::model::joined;
use laravel::testing::prelude::*;

#[laravel::test]
async fn admins_can_change_a_members_role(app: Application) -> laravel::Result<()> {
    let admin = User::factory().create().await?;
    let member = User::factory().create().await?;
    let workspace = workspace_with(&admin, WorkspaceRole::Admin).await?;
    add_member(&workspace, &member, WorkspaceRole::Member).await?;

    app.put(format!("/workspaces/{}/members/{}", workspace.id, member.id))
        .acting_as(&admin)
        .form([("role", "admin")])
        .await
        .assert_redirect_to(format!("/workspaces/{}/members", workspace.id));

    assert_eq!(role_in(&workspace, &member).await?, Some(WorkspaceRole::Admin));

    Ok(())
}

#[laravel::test]
async fn members_cannot_change_roles(app: Application) -> laravel::Result<()> {
    let member = User::factory().create().await?;
    let admin = User::factory().create().await?;
    let workspace = workspace_with(&member, WorkspaceRole::Member).await?;
    add_member(&workspace, &admin, WorkspaceRole::Admin).await?;

    app.put(format!("/workspaces/{}/members/{}", workspace.id, admin.id))
        .acting_as(&member)
        .form([("role", "member")])
        .await
        .assert_forbidden();

    app.put(format!("/workspaces/{}/members/{}", workspace.id, member.id))
        .acting_as(&member)
        .form([("role", "admin")])
        .await
        .assert_forbidden();

    assert_eq!(role_in(&workspace, &admin).await?, Some(WorkspaceRole::Admin));
    assert_eq!(role_in(&workspace, &member).await?, Some(WorkspaceRole::Member));

    Ok(())
}

#[laravel::test]
async fn the_last_admin_cannot_be_demoted(app: Application) -> laravel::Result<()> {
    let admin = User::factory().create().await?;
    let workspace = workspace_with(&admin, WorkspaceRole::Admin).await?;

    app.put(format!("/workspaces/{}/members/{}", workspace.id, admin.id))
        .acting_as(&admin)
        .form([("role", "member")])
        .await
        .assert_invalid(&["role"]);

    assert_eq!(role_in(&workspace, &admin).await?, Some(WorkspaceRole::Admin));

    Ok(())
}

#[laravel::test]
async fn only_members_of_the_workspace_can_have_their_role_changed(app: Application) -> laravel::Result<()> {
    let admin = User::factory().create().await?;
    let outsider = User::factory().create().await?;
    let workspace = workspace_with(&admin, WorkspaceRole::Admin).await?;

    app.put(format!("/workspaces/{}/members/{}", workspace.id, outsider.id))
        .acting_as(&admin)
        .form([("role", "admin")])
        .await
        .assert_not_found();

    assert_eq!(role_in(&workspace, &outsider).await?, None);

    Ok(())
}

#[laravel::test]
async fn outsiders_cannot_see_the_members_page(app: Application) -> laravel::Result<()> {
    let outsider = User::factory().create().await?;
    let workspace = Workspace::factory().create().await?;

    app.get(format!("/workspaces/{}/members", workspace.id))
        .acting_as(&outsider)
        .await
        .assert_forbidden();

    Ok(())
}

async fn workspace_with(user: &User, role: WorkspaceRole) -> laravel::Result<Workspace> {
    let workspace = Workspace::factory().create().await?;
    add_member(&workspace, user, role).await?;

    Ok(workspace)
}

async fn add_member(workspace: &Workspace, user: &User, role: WorkspaceRole) -> laravel::Result<()> {
    workspace.members().attach((user, joined!(Membership { role }))).await
}

async fn role_in(workspace: &Workspace, user: &User) -> laravel::Result<Option<WorkspaceRole>> {
    let membership = workspace.members().joined().find(user.id).await?;

    Ok(membership.map(|member| member.join.role))
}
