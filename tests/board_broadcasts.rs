use app::events::{CardArchived, CardCreated, CardDeleted, CardMoved, CardRestored};
use app::models::{
    Board, BoardMembership, BoardRole, BoardVisibility, Card, Column, Membership, User, Workspace, WorkspaceRole,
};
use laravel::broadcast;
use laravel::model::{create, joined};
use laravel::testing::TestRequest;
use laravel::testing::prelude::*;

fn reverb_app() -> Application {
    app::testing::configure()
        .with_envs([
            ("BROADCAST_CONNECTION", "reverb"),
            ("REVERB_APP_ID", "cascadia-test"),
            ("REVERB_APP_KEY", "cascadia-key"),
            ("REVERB_APP_SECRET", "cascadia-secret"),
        ])
        .create()
}

#[laravel::test(app = reverb_app)]
async fn board_members_can_listen_to_the_board_channel(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let observer = board_user(&board, Some(BoardRole::Observer)).await?;

    subscribe(&app, &board).acting_as(&observer).await.assert_ok();

    Ok(())
}

#[laravel::test(app = reverb_app)]
async fn workspace_members_can_listen_to_workspace_visible_boards(app: Application) -> laravel::Result<()> {
    let board = create!(Board::factory() {
        visibility: BoardVisibility::Workspace,
    })
    .await?;
    let colleague = board_user(&board, None).await?;

    subscribe(&app, &board).acting_as(&colleague).await.assert_ok();

    Ok(())
}

#[laravel::test(app = reverb_app)]
async fn people_who_cannot_view_the_board_cannot_listen_to_it(app: Application) -> laravel::Result<()> {
    let board = create!(Board::factory() {
        visibility: BoardVisibility::Private,
    })
    .await?;
    let colleague = board_user(&board, None).await?;
    let outsider = User::factory().create().await?;

    for user in [&colleague, &outsider] {
        subscribe(&app, &board).acting_as(user).await.assert_forbidden();
    }
    subscribe(&app, &board).await.assert_forbidden();

    Ok(())
}

#[laravel::test]
async fn creating_a_card_broadcasts_it_on_the_board_channel(app: Application) -> laravel::Result<()> {
    let broadcasts = broadcast::fake();
    let board = Board::factory().create().await?;
    let todo = create!(Column::factory() { board: &board }).await?;
    let member = board_user(&board, Some(BoardRole::Member)).await?;

    app.post(format!("/columns/{}/cards", todo.id))
        .acting_as(&member)
        .form([("title", "Nueva")])
        .await
        .assert_redirect();

    let card = todo.cards().first_or_fail().await?;
    let channel = format!("private-boards.{}", board.id);
    broadcasts.assert_broadcasted_where::<CardCreated>(|event| {
        event.channels == [channel.as_str()] && event.payload["card_id"] == card.id
    });

    Ok(())
}

#[laravel::test]
async fn invalid_cards_broadcast_nothing(app: Application) -> laravel::Result<()> {
    let broadcasts = broadcast::fake();
    let board = Board::factory().create().await?;
    let todo = create!(Column::factory() { board: &board }).await?;
    let member = board_user(&board, Some(BoardRole::Member)).await?;

    app.post(format!("/columns/{}/cards", todo.id))
        .acting_as(&member)
        .form([("title", "")])
        .await
        .assert_invalid(&["title"]);

    broadcasts.assert_nothing_broadcasted();

    Ok(())
}

#[laravel::test]
async fn moving_a_card_broadcasts_it_on_the_board_channel(app: Application) -> laravel::Result<()> {
    let broadcasts = broadcast::fake();
    let board = Board::factory().create().await?;
    let todo = create!(Column::factory() { board: &board, position: 0 }).await?;
    let done = create!(Column::factory() { board: &board, position: 1 }).await?;
    let task = create!(Card::factory() { column: &todo }).await?;
    let member = board_user(&board, Some(BoardRole::Member)).await?;

    app.put(format!("/cards/{}/position", task.id))
        .acting_as(&member)
        .form([("column_id", done.id.to_string()), ("position", "0".to_string())])
        .await
        .assert_redirect();

    let channel = format!("private-boards.{}", board.id);
    broadcasts.assert_broadcasted_where::<CardMoved>(|event| {
        event.channels == [channel.as_str()]
            && event.payload["card_id"] == task.id
            && event.payload["column_id"] == done.id
    });

    Ok(())
}

#[laravel::test]
async fn forbidden_moves_broadcast_nothing(app: Application) -> laravel::Result<()> {
    let broadcasts = broadcast::fake();
    let board = Board::factory().create().await?;
    let todo = create!(Column::factory() { board: &board }).await?;
    let task = create!(Card::factory() { column: &todo }).await?;
    let observer = board_user(&board, Some(BoardRole::Observer)).await?;

    app.put(format!("/cards/{}/position", task.id))
        .acting_as(&observer)
        .form([("column_id", todo.id.to_string()), ("position", "0".to_string())])
        .await
        .assert_forbidden();

    broadcasts.assert_nothing_broadcasted();

    Ok(())
}

#[laravel::test]
async fn archiving_and_restoring_a_card_broadcast_on_the_board_channel(app: Application) -> laravel::Result<()> {
    let broadcasts = broadcast::fake();
    let board = Board::factory().create().await?;
    let todo = create!(Column::factory() { board: &board }).await?;
    let task = create!(Card::factory() { column: &todo }).await?;
    let member = board_user(&board, Some(BoardRole::Member)).await?;

    app.post(format!("/cards/{}/archive", task.id))
        .acting_as(&member)
        .await
        .assert_redirect();
    app.delete(format!("/cards/{}/archive", task.id))
        .acting_as(&member)
        .await
        .assert_redirect();

    let channel = format!("private-boards.{}", board.id);
    broadcasts.assert_broadcasted_where::<CardArchived>(|event| {
        event.channels == [channel.as_str()] && event.payload["card_id"] == task.id
    });
    broadcasts.assert_broadcasted_where::<CardRestored>(|event| {
        event.channels == [channel.as_str()] && event.payload["card_id"] == task.id
    });

    Ok(())
}

#[laravel::test]
async fn deleting_a_card_broadcasts_on_the_board_channel(app: Application) -> laravel::Result<()> {
    let broadcasts = broadcast::fake();
    let board = Board::factory().create().await?;
    let todo = create!(Column::factory() { board: &board }).await?;
    let task = create!(Card::factory() { column: &todo, archived_at: laravel::now() }).await?;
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
    board
        .members()
        .attach((
            &admin,
            joined!(BoardMembership {
                role: BoardRole::Member
            }),
        ))
        .await?;

    app.delete(format!("/cards/{}", task.id))
        .acting_as(&admin)
        .await
        .assert_redirect();

    let channel = format!("private-boards.{}", board.id);
    broadcasts.assert_broadcasted_where::<CardDeleted>(|event| {
        event.channels == [channel.as_str()] && event.payload["card_id"] == task.id
    });

    Ok(())
}

fn subscribe(app: &Application, board: &Board) -> TestRequest {
    app.post("/broadcasting/auth").form([
        ("socket_id", "123.456".to_string()),
        ("channel_name", format!("private-boards.{}", board.id)),
    ])
}

async fn board_user(board: &Board, role: Option<BoardRole>) -> laravel::Result<User> {
    let user = User::factory().create().await?;
    let workspace = Workspace::find_or_fail(board.workspace_id).await?;
    workspace
        .members()
        .attach((
            &user,
            joined!(Membership {
                role: WorkspaceRole::Member
            }),
        ))
        .await?;
    if let Some(role) = role {
        board
            .members()
            .attach((&user, joined!(BoardMembership { role })))
            .await?;
    }

    Ok(user)
}
