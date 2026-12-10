use app::models::{
    Board, BoardMembership, BoardRole, BoardVisibility, Card, Column, Membership, User, Workspace, WorkspaceRole,
};
use laravel::model::{create, joined};
use laravel::testing::prelude::*;

#[laravel::test]
async fn board_admins_archive_a_board_and_it_moves_to_the_archived_list(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let board_admin = user(&board, WorkspaceRole::Member, BoardRole::Admin).await?;

    app.post(format!("/boards/{}/archive", board.id))
        .acting_as(&board_admin)
        .await
        .assert_redirect_to(format!("/workspaces/{}", board.workspace_id));

    assert!(Board::find_or_fail(board.id).await?.archived_at.is_some());
    app.get(format!("/workspaces/{}", board.workspace_id))
        .acting_as(&board_admin)
        .await
        .assert_inertia()
        .has_count("boards", 0)
        .has_count("archived_boards", 1)
        .equals("archived_boards.0.id", board.id)
        .equals("archived_boards.0.can_restore", true)
        .equals("archived_boards.0.can_delete", false);

    Ok(())
}

#[laravel::test]
async fn workspace_admins_archive_and_restore_boards_they_do_not_administer(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let admin = user(&board, WorkspaceRole::Admin, BoardRole::Observer).await?;

    app.post(format!("/boards/{}/archive", board.id))
        .acting_as(&admin)
        .await
        .assert_redirect_to(format!("/workspaces/{}", board.workspace_id));
    assert!(Board::find_or_fail(board.id).await?.archived_at.is_some());

    app.delete(format!("/boards/{}/archive", board.id))
        .acting_as(&admin)
        .await
        .assert_redirect_to(format!("/boards/{}", board.id));
    assert!(Board::find_or_fail(board.id).await?.archived_at.is_none());

    Ok(())
}

#[laravel::test]
async fn board_members_cannot_archive_or_restore_a_board(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let archived = create!(Board::factory() { workspace_id: board.workspace_id, archived_at: laravel::now() }).await?;
    let member = user(&board, WorkspaceRole::Member, BoardRole::Member).await?;
    archived
        .members()
        .attach((
            &member,
            joined!(BoardMembership {
                role: BoardRole::Member
            }),
        ))
        .await?;

    app.post(format!("/boards/{}/archive", board.id))
        .acting_as(&member)
        .await
        .assert_forbidden();
    app.delete(format!("/boards/{}/archive", archived.id))
        .acting_as(&member)
        .await
        .assert_forbidden();

    assert!(Board::find_or_fail(board.id).await?.archived_at.is_none());
    assert!(Board::find_or_fail(archived.id).await?.archived_at.is_some());

    Ok(())
}

#[laravel::test]
async fn the_board_page_tells_who_can_archive_it(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let board_admin = user(&board, WorkspaceRole::Member, BoardRole::Admin).await?;
    let member = user(&board, WorkspaceRole::Member, BoardRole::Member).await?;

    app.get(format!("/boards/{}", board.id))
        .acting_as(&board_admin)
        .await
        .assert_inertia()
        .equals("can_archive", true);
    app.get(format!("/boards/{}", board.id))
        .acting_as(&member)
        .await
        .assert_inertia()
        .equals("can_archive", false);

    Ok(())
}

#[laravel::test]
async fn archived_boards_hidden_from_a_user_stay_out_of_their_archived_list(app: Application) -> laravel::Result<()> {
    let board = create!(Board::factory() { visibility: BoardVisibility::Private, archived_at: laravel::now() }).await?;
    let outsider = User::factory().create().await?;
    Workspace::find_or_fail(board.workspace_id)
        .await?
        .members()
        .attach((
            &outsider,
            joined!(Membership {
                role: WorkspaceRole::Member
            }),
        ))
        .await?;

    app.get(format!("/workspaces/{}", board.workspace_id))
        .acting_as(&outsider)
        .await
        .assert_inertia()
        .has_count("archived_boards", 0);

    Ok(())
}

#[laravel::test]
async fn workspace_admins_permanently_delete_an_archived_board(app: Application) -> laravel::Result<()> {
    let board = create!(Board::factory() { archived_at: laravel::now() }).await?;
    let column = create!(Column::factory() { board: &board }).await?;
    create!(Card::factory() { column: &column }).await?;
    let admin = user(&board, WorkspaceRole::Admin, BoardRole::Observer).await?;

    app.get(format!("/workspaces/{}", board.workspace_id))
        .acting_as(&admin)
        .await
        .assert_inertia()
        .equals("archived_boards.0.can_delete", true);

    app.delete(format!("/boards/{}", board.id))
        .acting_as(&admin)
        .await
        .assert_redirect_to(format!("/workspaces/{}", board.workspace_id));

    assert!(Board::find(board.id).await?.is_none());
    assert_eq!(Column::query().count().await?, 0);
    assert_eq!(Card::query().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn board_admins_who_do_not_administer_the_workspace_cannot_delete_a_board(
    app: Application,
) -> laravel::Result<()> {
    let board = create!(Board::factory() { archived_at: laravel::now() }).await?;
    let board_admin = user(&board, WorkspaceRole::Member, BoardRole::Admin).await?;

    app.delete(format!("/boards/{}", board.id))
        .acting_as(&board_admin)
        .await
        .assert_forbidden();

    assert!(Board::find(board.id).await?.is_some());

    Ok(())
}

#[laravel::test]
async fn workspace_admins_cannot_delete_boards_they_cannot_see(app: Application) -> laravel::Result<()> {
    let board = create!(Board::factory() { visibility: BoardVisibility::Private, archived_at: laravel::now() }).await?;
    let admin = User::factory().create().await?;
    Workspace::find_or_fail(board.workspace_id)
        .await?
        .members()
        .attach((
            &admin,
            joined!(Membership {
                role: WorkspaceRole::Admin
            }),
        ))
        .await?;

    app.delete(format!("/boards/{}", board.id))
        .acting_as(&admin)
        .await
        .assert_forbidden();

    assert!(Board::find(board.id).await?.is_some());

    Ok(())
}

#[laravel::test]
async fn an_active_board_cannot_be_deleted(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let admin = user(&board, WorkspaceRole::Admin, BoardRole::Admin).await?;

    app.delete(format!("/boards/{}", board.id))
        .acting_as(&admin)
        .await
        .assert_invalid(&["board"]);

    assert!(Board::find(board.id).await?.is_some());

    Ok(())
}

async fn user(board: &Board, workspace_role: WorkspaceRole, role: BoardRole) -> laravel::Result<User> {
    let user = User::factory().create().await?;
    let workspace = Workspace::find_or_fail(board.workspace_id).await?;
    workspace
        .members()
        .attach((&user, joined!(Membership { role: workspace_role })))
        .await?;
    board
        .members()
        .attach((&user, joined!(BoardMembership { role })))
        .await?;

    Ok(user)
}
