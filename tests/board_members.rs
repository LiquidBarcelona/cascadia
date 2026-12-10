use app::models::{Board, BoardMembership, BoardRole, BoardVisibility, Membership, User, Workspace, WorkspaceRole};
use laravel::model::{create, joined, update};
use laravel::testing::prelude::*;

#[laravel::test]
async fn admins_see_the_settings_page_with_members_and_candidates(app: Application) -> laravel::Result<()> {
    let (admin, workspace, board) = board_with_admin().await?;
    let member = workspace_member(&workspace).await?;
    add_to_board(&board, &member, BoardRole::Member).await?;
    let candidate = workspace_member(&workspace).await?;
    User::factory().create().await?;

    app.get(format!("/boards/{}/edit", board.id))
        .acting_as(&admin)
        .await
        .assert_inertia()
        .component("boards/Edit")
        .equals("board.id", board.id)
        .has_count("members", 2)
        .has_count("candidates", 1)
        .equals("candidates.0.id", candidate.id);

    Ok(())
}

#[laravel::test]
async fn the_board_page_tells_who_can_configure_it(app: Application) -> laravel::Result<()> {
    let (admin, workspace, board) = board_with_admin().await?;
    let member = workspace_member(&workspace).await?;
    add_to_board(&board, &member, BoardRole::Member).await?;

    app.get(format!("/boards/{}", board.id))
        .acting_as(&admin)
        .await
        .assert_inertia()
        .equals("can_configure", true);
    app.get(format!("/boards/{}", board.id))
        .acting_as(&member)
        .await
        .assert_inertia()
        .equals("can_configure", false);

    Ok(())
}

#[laravel::test]
async fn non_admins_cannot_open_the_settings_page(app: Application) -> laravel::Result<()> {
    let (_admin, workspace, board) = board_with_admin().await?;
    let member = workspace_member(&workspace).await?;
    add_to_board(&board, &member, BoardRole::Member).await?;

    app.get(format!("/boards/{}/edit", board.id))
        .acting_as(&member)
        .await
        .assert_forbidden();

    Ok(())
}

#[laravel::test]
async fn admins_switch_the_visibility(app: Application) -> laravel::Result<()> {
    let (admin, _workspace, board) = board_with_admin().await?;

    app.put(format!("/boards/{}", board.id))
        .acting_as(&admin)
        .form([("visibility", "private")])
        .await
        .assert_redirect_to(format!("/boards/{}/edit", board.id));

    assert_eq!(
        Board::find_or_fail(board.id).await?.visibility,
        BoardVisibility::Private
    );

    Ok(())
}

#[laravel::test]
async fn non_admins_cannot_switch_the_visibility(app: Application) -> laravel::Result<()> {
    let (_admin, workspace, board) = board_with_admin().await?;
    let member = workspace_member(&workspace).await?;
    add_to_board(&board, &member, BoardRole::Member).await?;

    app.put(format!("/boards/{}", board.id))
        .acting_as(&member)
        .form([("visibility", "private")])
        .await
        .assert_forbidden();

    assert_eq!(
        Board::find_or_fail(board.id).await?.visibility,
        BoardVisibility::Workspace
    );

    Ok(())
}

#[laravel::test]
async fn admins_add_workspace_members_to_the_board(app: Application) -> laravel::Result<()> {
    let (admin, workspace, board) = board_with_admin().await?;
    let colleague = workspace_member(&workspace).await?;

    app.post(format!("/boards/{}/members", board.id))
        .acting_as(&admin)
        .form([("user_id", colleague.id.to_string()), ("role", "observer".into())])
        .await
        .assert_redirect_to(format!("/boards/{}/edit", board.id));

    assert_eq!(role_on(&board, &colleague).await?, Some(BoardRole::Observer));

    Ok(())
}

#[laravel::test]
async fn only_workspace_members_can_join_the_board(app: Application) -> laravel::Result<()> {
    let (admin, _workspace, board) = board_with_admin().await?;
    let outsider = User::factory().create().await?;

    app.post(format!("/boards/{}/members", board.id))
        .acting_as(&admin)
        .form([("user_id", outsider.id.to_string()), ("role", "member".into())])
        .await
        .assert_invalid(&["user_id"]);

    assert_eq!(role_on(&board, &outsider).await?, None);

    Ok(())
}

#[laravel::test]
async fn people_already_on_the_board_are_not_added_twice(app: Application) -> laravel::Result<()> {
    let (admin, _workspace, board) = board_with_admin().await?;

    app.post(format!("/boards/{}/members", board.id))
        .acting_as(&admin)
        .form([("user_id", admin.id.to_string()), ("role", "observer".into())])
        .await
        .assert_invalid(&["user_id"]);

    assert_eq!(role_on(&board, &admin).await?, Some(BoardRole::Admin));

    Ok(())
}

#[laravel::test]
async fn non_admins_cannot_add_members(app: Application) -> laravel::Result<()> {
    let (_admin, workspace, board) = board_with_admin().await?;
    let member = workspace_member(&workspace).await?;
    add_to_board(&board, &member, BoardRole::Member).await?;
    let colleague = workspace_member(&workspace).await?;

    app.post(format!("/boards/{}/members", board.id))
        .acting_as(&member)
        .form([("user_id", colleague.id.to_string()), ("role", "admin".into())])
        .await
        .assert_forbidden();

    assert_eq!(role_on(&board, &colleague).await?, None);

    Ok(())
}

#[laravel::test]
async fn admins_change_a_members_role(app: Application) -> laravel::Result<()> {
    let (admin, workspace, board) = board_with_admin().await?;
    let member = workspace_member(&workspace).await?;
    add_to_board(&board, &member, BoardRole::Member).await?;

    app.put(format!("/boards/{}/members/{}", board.id, member.id))
        .acting_as(&admin)
        .form([("role", "admin")])
        .await
        .assert_redirect_to(format!("/boards/{}/edit", board.id));

    assert_eq!(role_on(&board, &member).await?, Some(BoardRole::Admin));

    Ok(())
}

#[laravel::test]
async fn non_admins_cannot_change_roles(app: Application) -> laravel::Result<()> {
    let (_admin, workspace, board) = board_with_admin().await?;
    let member = workspace_member(&workspace).await?;
    add_to_board(&board, &member, BoardRole::Member).await?;

    app.put(format!("/boards/{}/members/{}", board.id, member.id))
        .acting_as(&member)
        .form([("role", "admin")])
        .await
        .assert_forbidden();

    assert_eq!(role_on(&board, &member).await?, Some(BoardRole::Member));

    Ok(())
}

#[laravel::test]
async fn the_last_board_admin_cannot_be_demoted(app: Application) -> laravel::Result<()> {
    let (admin, _workspace, board) = board_with_admin().await?;

    app.put(format!("/boards/{}/members/{}", board.id, admin.id))
        .acting_as(&admin)
        .form([("role", "member")])
        .await
        .assert_invalid(&["role"]);

    assert_eq!(role_on(&board, &admin).await?, Some(BoardRole::Admin));

    Ok(())
}

#[laravel::test]
async fn roles_only_change_for_people_on_the_board(app: Application) -> laravel::Result<()> {
    let (admin, workspace, board) = board_with_admin().await?;
    let colleague = workspace_member(&workspace).await?;

    app.put(format!("/boards/{}/members/{}", board.id, colleague.id))
        .acting_as(&admin)
        .form([("role", "admin")])
        .await
        .assert_not_found();

    assert_eq!(role_on(&board, &colleague).await?, None);

    Ok(())
}

#[laravel::test]
async fn admins_remove_members_from_the_board(app: Application) -> laravel::Result<()> {
    let (admin, workspace, board) = board_with_admin().await?;
    let member = workspace_member(&workspace).await?;
    add_to_board(&board, &member, BoardRole::Member).await?;

    app.delete(format!("/boards/{}/members/{}", board.id, member.id))
        .acting_as(&admin)
        .await
        .assert_redirect_to(format!("/boards/{}/edit", board.id));

    assert_eq!(role_on(&board, &member).await?, None);

    Ok(())
}

#[laravel::test]
async fn non_admins_cannot_remove_members(app: Application) -> laravel::Result<()> {
    let (admin, workspace, board) = board_with_admin().await?;
    let member = workspace_member(&workspace).await?;
    add_to_board(&board, &member, BoardRole::Member).await?;

    app.delete(format!("/boards/{}/members/{}", board.id, admin.id))
        .acting_as(&member)
        .await
        .assert_forbidden();

    assert_eq!(role_on(&board, &admin).await?, Some(BoardRole::Admin));

    Ok(())
}

#[laravel::test]
async fn the_last_board_admin_cannot_be_removed(app: Application) -> laravel::Result<()> {
    let (admin, _workspace, board) = board_with_admin().await?;

    app.delete(format!("/boards/{}/members/{}", board.id, admin.id))
        .acting_as(&admin)
        .await
        .assert_invalid(&["member"]);

    assert_eq!(role_on(&board, &admin).await?, Some(BoardRole::Admin));

    Ok(())
}

#[laravel::test]
async fn admins_who_step_down_go_back_to_the_board(app: Application) -> laravel::Result<()> {
    let (admin, workspace, board) = board_with_admin().await?;
    let other_admin = workspace_member(&workspace).await?;
    add_to_board(&board, &other_admin, BoardRole::Admin).await?;

    app.put(format!("/boards/{}/members/{}", board.id, admin.id))
        .acting_as(&admin)
        .form([("role", "member")])
        .await
        .assert_redirect_to(format!("/boards/{}", board.id));

    assert_eq!(role_on(&board, &admin).await?, Some(BoardRole::Member));

    Ok(())
}

#[laravel::test]
async fn admins_who_leave_a_private_board_go_back_to_the_workspace(app: Application) -> laravel::Result<()> {
    let (admin, workspace, mut board) = board_with_admin().await?;
    let other_admin = workspace_member(&workspace).await?;
    add_to_board(&board, &other_admin, BoardRole::Admin).await?;
    update!(board {
        visibility: BoardVisibility::Private
    })
    .await?;

    app.delete(format!("/boards/{}/members/{}", board.id, admin.id))
        .acting_as(&admin)
        .await
        .assert_redirect_to(format!("/workspaces/{}", workspace.id));

    assert_eq!(role_on(&board, &admin).await?, None);

    Ok(())
}

async fn board_with_admin() -> laravel::Result<(User, Workspace, Board)> {
    let workspace = Workspace::factory().create().await?;
    let admin = workspace_member(&workspace).await?;
    let board = create!(Board::factory() {
        workspace: &workspace,
        visibility: BoardVisibility::Workspace,
    })
    .await?;
    add_to_board(&board, &admin, BoardRole::Admin).await?;

    Ok((admin, workspace, board))
}

async fn workspace_member(workspace: &Workspace) -> laravel::Result<User> {
    let user = User::factory().create().await?;
    workspace
        .members()
        .attach((
            &user,
            joined!(Membership {
                role: WorkspaceRole::Member
            }),
        ))
        .await?;

    Ok(user)
}

async fn add_to_board(board: &Board, user: &User, role: BoardRole) -> laravel::Result<()> {
    board.members().attach((user, joined!(BoardMembership { role }))).await
}

async fn role_on(board: &Board, user: &User) -> laravel::Result<Option<BoardRole>> {
    let membership = board.members().joined().find(user.id).await?;

    Ok(membership.map(|member| member.join.role))
}
