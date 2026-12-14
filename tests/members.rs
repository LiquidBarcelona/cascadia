use app::lang::Locale;
use app::models::{
    Board, BoardMembership, BoardRole, BoardVisibility, Card, Column, Comment, Membership, User, Workspace,
    WorkspaceRole,
};
use laravel::model::{create, joined};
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

#[laravel::test]
async fn members_do_not_see_each_others_language(app: Application) -> laravel::Result<()> {
    let admin = User::factory().create().await?;
    let member = create!(User::factory() { locale: Locale::En }).await?;
    let workspace = workspace_with(&admin, WorkspaceRole::Admin).await?;
    add_member(&workspace, &member, WorkspaceRole::Member).await?;

    app.get(format!("/workspaces/{}/members", workspace.id))
        .acting_as(&admin)
        .await
        .assert_inertia()
        .has_count("members", 2)
        .missing("members.0.locale")
        .missing("members.1.locale");

    Ok(())
}

#[laravel::test]
async fn admins_remove_a_member_from_the_workspace_and_its_boards(app: Application) -> laravel::Result<()> {
    let admin = User::factory().create().await?;
    let member = User::factory().create().await?;
    let workspace = workspace_with(&admin, WorkspaceRole::Admin).await?;
    add_member(&workspace, &member, WorkspaceRole::Member).await?;
    let board = board_in(&workspace, &admin, BoardVisibility::Workspace).await?;
    board_member(&board, &member, BoardRole::Member).await?;
    let task = card(&board).await?;
    task.assignees().attach(&member).await?;
    task.followers().attach(&member).await?;
    board.followers().attach(&member).await?;
    let other_board = Board::factory().create().await?;
    other_board.followers().attach(&member).await?;
    board_member(&other_board, &member, BoardRole::Member).await?;
    let other_task = card(&other_board).await?;
    other_task.assignees().attach(&member).await?;

    app.delete(format!("/workspaces/{}/members/{}", workspace.id, member.id))
        .acting_as(&admin)
        .await
        .assert_redirect_to(format!("/workspaces/{}/members", workspace.id));

    assert_eq!(role_in(&workspace, &member).await?, None);
    assert!(board.members().find(member.id).await?.is_none());
    assert!(task.assignees().find(member.id).await?.is_none());
    assert!(task.followers().find(member.id).await?.is_none());
    assert!(board.followers().find(member.id).await?.is_none());
    assert!(other_board.followers().find(member.id).await?.is_some());
    assert!(other_board.members().find(member.id).await?.is_some());
    assert!(other_task.assignees().find(member.id).await?.is_some());

    app.get(format!("/boards/{}", board.id))
        .acting_as(&member)
        .await
        .assert_forbidden();
    app.get(format!("/workspaces/{}", workspace.id))
        .acting_as(&member)
        .await
        .assert_forbidden();

    Ok(())
}

#[laravel::test]
async fn members_leave_a_workspace(app: Application) -> laravel::Result<()> {
    let admin = User::factory().create().await?;
    let member = User::factory().create().await?;
    let workspace = workspace_with(&admin, WorkspaceRole::Admin).await?;
    add_member(&workspace, &member, WorkspaceRole::Member).await?;
    let board = board_in(&workspace, &admin, BoardVisibility::Private).await?;
    board_member(&board, &member, BoardRole::Member).await?;

    app.delete(format!("/workspaces/{}/members/{}", workspace.id, member.id))
        .acting_as(&member)
        .await
        .assert_redirect_to("/");

    assert_eq!(role_in(&workspace, &member).await?, None);
    assert!(board.members().find(member.id).await?.is_none());
    app.get(format!("/boards/{}", board.id))
        .acting_as(&member)
        .await
        .assert_forbidden();

    Ok(())
}

#[laravel::test]
async fn members_cannot_remove_other_members(app: Application) -> laravel::Result<()> {
    let admin = User::factory().create().await?;
    let member = User::factory().create().await?;
    let colleague = User::factory().create().await?;
    let workspace = workspace_with(&admin, WorkspaceRole::Admin).await?;
    add_member(&workspace, &member, WorkspaceRole::Member).await?;
    add_member(&workspace, &colleague, WorkspaceRole::Member).await?;

    app.delete(format!("/workspaces/{}/members/{}", workspace.id, colleague.id))
        .acting_as(&member)
        .await
        .assert_forbidden();

    assert_eq!(role_in(&workspace, &colleague).await?, Some(WorkspaceRole::Member));

    Ok(())
}

#[laravel::test]
async fn the_last_admin_cannot_leave(app: Application) -> laravel::Result<()> {
    let admin = User::factory().create().await?;
    let member = User::factory().create().await?;
    let workspace = workspace_with(&admin, WorkspaceRole::Admin).await?;
    add_member(&workspace, &member, WorkspaceRole::Member).await?;

    app.delete(format!("/workspaces/{}/members/{}", workspace.id, admin.id))
        .acting_as(&admin)
        .await
        .assert_invalid(&["member"]);

    assert_eq!(role_in(&workspace, &admin).await?, Some(WorkspaceRole::Admin));

    Ok(())
}

#[laravel::test]
async fn an_admin_can_leave_when_another_admin_remains(app: Application) -> laravel::Result<()> {
    let admin = User::factory().create().await?;
    let other_admin = User::factory().create().await?;
    let workspace = workspace_with(&admin, WorkspaceRole::Admin).await?;
    add_member(&workspace, &other_admin, WorkspaceRole::Admin).await?;

    app.delete(format!("/workspaces/{}/members/{}", workspace.id, admin.id))
        .acting_as(&admin)
        .await
        .assert_redirect_to("/");

    assert_eq!(role_in(&workspace, &admin).await?, None);

    Ok(())
}

#[laravel::test]
async fn the_only_admin_of_a_board_cannot_leave(app: Application) -> laravel::Result<()> {
    let admin = User::factory().create().await?;
    let member = User::factory().create().await?;
    let workspace = workspace_with(&admin, WorkspaceRole::Admin).await?;
    add_member(&workspace, &member, WorkspaceRole::Member).await?;
    board_in(&workspace, &member, BoardVisibility::Private).await?;

    app.delete(format!("/workspaces/{}/members/{}", workspace.id, member.id))
        .acting_as(&member)
        .await
        .assert_invalid(&["member"]);

    assert_eq!(role_in(&workspace, &member).await?, Some(WorkspaceRole::Member));

    Ok(())
}

#[laravel::test]
async fn removing_the_only_admin_of_a_board_hands_it_to_the_admin(app: Application) -> laravel::Result<()> {
    let admin = User::factory().create().await?;
    let member = User::factory().create().await?;
    let workspace = workspace_with(&admin, WorkspaceRole::Admin).await?;
    add_member(&workspace, &member, WorkspaceRole::Member).await?;
    let private = board_in(&workspace, &member, BoardVisibility::Private).await?;
    let shared = board_in(&workspace, &member, BoardVisibility::Workspace).await?;
    board_member(&shared, &admin, BoardRole::Observer).await?;

    app.delete(format!("/workspaces/{}/members/{}", workspace.id, member.id))
        .acting_as(&admin)
        .await
        .assert_redirect_to(format!("/workspaces/{}/members", workspace.id));

    assert_eq!(role_in(&workspace, &member).await?, None);
    assert_eq!(private.role_of(&admin).await?, Some(BoardRole::Admin));
    assert_eq!(shared.role_of(&admin).await?, Some(BoardRole::Admin));

    Ok(())
}

#[laravel::test]
async fn comments_and_activity_of_a_removed_member_stay_with_their_name(app: Application) -> laravel::Result<()> {
    let admin = User::factory().create().await?;
    let member = create!(User::factory() { name: "Marta Ruiz" }).await?;
    let workspace = workspace_with(&admin, WorkspaceRole::Admin).await?;
    add_member(&workspace, &member, WorkspaceRole::Member).await?;
    let board = board_in(&workspace, &admin, BoardVisibility::Workspace).await?;
    board_member(&board, &member, BoardRole::Member).await?;
    let task = card(&board).await?;

    app.post(format!("/cards/{}/comments", task.id))
        .acting_as(&member)
        .form([("body", "Lo reviso mañana")])
        .await
        .assert_redirect();

    app.delete(format!("/workspaces/{}/members/{}", workspace.id, member.id))
        .acting_as(&admin)
        .await
        .assert_redirect();

    assert_eq!(
        Comment::query().filter(Comment::user_id.eq(member.id)).count().await?,
        1
    );
    app.get(format!("/cards/{}", task.id))
        .acting_as(&admin)
        .await
        .assert_inertia()
        .has_count("comments", 1)
        .equals("comments.0.user.name", "Marta Ruiz")
        .has_count("activities", 1)
        .equals("activities.0.user.name", "Marta Ruiz");
    app.get(format!("/boards/{}/activity", board.id))
        .acting_as(&admin)
        .await
        .assert_inertia()
        .equals("activities.data.0.user.name", "Marta Ruiz");

    Ok(())
}

#[laravel::test]
async fn only_members_of_the_workspace_can_be_removed(app: Application) -> laravel::Result<()> {
    let admin = User::factory().create().await?;
    let outsider = User::factory().create().await?;
    let workspace = workspace_with(&admin, WorkspaceRole::Admin).await?;

    app.delete(format!("/workspaces/{}/members/{}", workspace.id, outsider.id))
        .acting_as(&admin)
        .await
        .assert_not_found();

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

async fn board_in(workspace: &Workspace, admin: &User, visibility: BoardVisibility) -> laravel::Result<Board> {
    let board = create!(Board::factory() {
        workspace: workspace,
        visibility: visibility,
    })
    .await?;
    board_member(&board, admin, BoardRole::Admin).await?;

    Ok(board)
}

async fn board_member(board: &Board, user: &User, role: BoardRole) -> laravel::Result<()> {
    board.members().attach((user, joined!(BoardMembership { role }))).await
}

async fn card(board: &Board) -> laravel::Result<Card> {
    let column = create!(Column::factory() { board: board }).await?;

    create!(Card::factory() { column: &column }).await
}
