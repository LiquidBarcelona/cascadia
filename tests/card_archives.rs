use app::models::{
    Board, BoardMembership, BoardRole, BoardVisibility, Card, Column, Membership, User, Workspace, WorkspaceRole,
};
use laravel::model::{create, joined};
use laravel::testing::prelude::*;

#[laravel::test]
async fn members_archive_a_card_and_it_leaves_the_board(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let task = create!(Card::factory() { column: &column(&board, 0).await? }).await?;
    let member = user(&board, WorkspaceRole::Member, BoardRole::Member).await?;

    app.post(format!("/cards/{}/archive", task.id))
        .acting_as(&member)
        .await
        .assert_redirect_to(format!("/boards/{}", board.id));

    assert!(Card::find_or_fail(task.id).await?.archived_at.is_some());
    app.get(format!("/boards/{}", board.id))
        .acting_as(&member)
        .await
        .assert_inertia()
        .has_count("cards", 0)
        .has_count("archived_cards", 1)
        .equals("archived_cards.0.id", task.id);

    Ok(())
}

#[laravel::test]
async fn a_restored_card_returns_to_the_bottom_of_its_column(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let todo = column(&board, 0).await?;
    let task = create!(Card::factory() { column: &todo, position: 0, archived_at: laravel::now() }).await?;
    create!(Card::factory() { column: &todo, position: 0 }).await?;
    let member = user(&board, WorkspaceRole::Member, BoardRole::Member).await?;

    app.delete(format!("/cards/{}/archive", task.id))
        .acting_as(&member)
        .await
        .assert_redirect_to(format!("/boards/{}", board.id));

    let restored = Card::find_or_fail(task.id).await?;
    assert!(restored.archived_at.is_none());
    assert_eq!(restored.position, 1);

    Ok(())
}

#[laravel::test]
async fn a_card_cannot_be_restored_into_an_archived_column(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let old = create!(Column::factory() { board: &board, archived_at: laravel::now() }).await?;
    let task = create!(Card::factory() { column: &old, archived_at: laravel::now() }).await?;
    let member = user(&board, WorkspaceRole::Member, BoardRole::Member).await?;

    app.delete(format!("/cards/{}/archive", task.id))
        .acting_as(&member)
        .await
        .assert_invalid(&["card"]);

    assert!(Card::find_or_fail(task.id).await?.archived_at.is_some());

    Ok(())
}

#[laravel::test]
async fn observers_cannot_archive_or_restore_cards(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let todo = column(&board, 0).await?;
    let active = create!(Card::factory() { column: &todo }).await?;
    let archived = create!(Card::factory() { column: &todo, archived_at: laravel::now() }).await?;
    let observer = user(&board, WorkspaceRole::Member, BoardRole::Observer).await?;

    app.post(format!("/cards/{}/archive", active.id))
        .acting_as(&observer)
        .await
        .assert_forbidden();
    app.delete(format!("/cards/{}/archive", archived.id))
        .acting_as(&observer)
        .await
        .assert_forbidden();

    assert!(Card::find_or_fail(active.id).await?.archived_at.is_none());
    assert!(Card::find_or_fail(archived.id).await?.archived_at.is_some());

    Ok(())
}

#[laravel::test]
async fn workspace_admins_permanently_delete_cards(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let task = create!(Card::factory() { column: &column(&board, 0).await?, archived_at: laravel::now() }).await?;
    let admin = user(&board, WorkspaceRole::Admin, BoardRole::Observer).await?;

    app.get(format!("/boards/{}", board.id))
        .acting_as(&admin)
        .await
        .assert_inertia()
        .equals("can_delete_cards", true)
        .has_count("archived_cards", 1);

    app.delete(format!("/cards/{}", task.id))
        .acting_as(&admin)
        .await
        .assert_redirect_to(format!("/boards/{}", board.id));

    assert!(Card::find(task.id).await?.is_none());

    Ok(())
}

#[laravel::test]
async fn a_card_still_on_the_board_cannot_be_deleted(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let task = create!(Card::factory() { column: &column(&board, 0).await? }).await?;
    let admin = user(&board, WorkspaceRole::Admin, BoardRole::Member).await?;

    app.delete(format!("/cards/{}", task.id))
        .acting_as(&admin)
        .await
        .assert_invalid(&["card"]);

    assert!(Card::find(task.id).await?.is_some());

    Ok(())
}

#[laravel::test]
async fn board_admins_who_do_not_administer_the_workspace_cannot_delete_cards(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let task = create!(Card::factory() { column: &column(&board, 0).await?, archived_at: laravel::now() }).await?;
    let board_admin = user(&board, WorkspaceRole::Member, BoardRole::Admin).await?;

    app.get(format!("/boards/{}", board.id))
        .acting_as(&board_admin)
        .await
        .assert_inertia()
        .equals("can_delete_cards", false);

    app.delete(format!("/cards/{}", task.id))
        .acting_as(&board_admin)
        .await
        .assert_forbidden();

    assert!(Card::find(task.id).await?.is_some());

    Ok(())
}

#[laravel::test]
async fn workspace_admins_cannot_delete_cards_on_boards_they_cannot_see(app: Application) -> laravel::Result<()> {
    let board = create!(Board::factory() { visibility: BoardVisibility::Private }).await?;
    let task = create!(Card::factory() { column: &column(&board, 0).await?, archived_at: laravel::now() }).await?;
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

    app.delete(format!("/cards/{}", task.id))
        .acting_as(&admin)
        .await
        .assert_forbidden();

    assert!(Card::find(task.id).await?.is_some());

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

async fn column(board: &Board, position: i32) -> laravel::Result<Column> {
    create!(Column::factory() { board: board, position }).await
}
