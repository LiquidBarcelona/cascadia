use app::events::{
    CardArchived, CardCreated, CardDeleted, CardMoved, CardRestored, CardUpdated, ColumnsChanged, NotificationReceived,
};
use app::models::{
    Attachment, Board, BoardMembership, BoardRole, BoardVisibility, Card, Column, Label, Membership, User, Workspace,
    WorkspaceRole,
};
use laravel::broadcast;
use laravel::http::client::Attachment as Upload;
use laravel::model::{create, joined};
use laravel::storage;
use laravel::testing::TestRequest;
use laravel::testing::prelude::*;
use serde_json::json;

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

#[laravel::test(app = reverb_app)]
async fn board_members_can_join_the_board_presence_channel(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let observer = board_user(&board, Some(BoardRole::Observer)).await?;

    let response = join(&app, &board).acting_as(&observer).await;

    response.assert_ok();
    // Reverb takes the member as a JSON string, so this is the whole payload the others see.
    response.assert_json_path(
        "channel_data",
        json!({ "user_id": observer.id.to_string(), "user_info": { "id": observer.id, "name": observer.name } })
            .to_string(),
    );

    Ok(())
}

#[laravel::test(app = reverb_app)]
async fn people_who_cannot_view_the_board_cannot_join_its_presence_channel(app: Application) -> laravel::Result<()> {
    let board = create!(Board::factory() {
        visibility: BoardVisibility::Private,
    })
    .await?;
    let colleague = board_user(&board, None).await?;
    let outsider = User::factory().create().await?;

    for user in [&colleague, &outsider] {
        join(&app, &board).acting_as(user).await.assert_forbidden();
    }
    join(&app, &board).await.assert_forbidden();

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
        .form([("titles[]", "Nueva")])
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
        .form([("titles[]", "")])
        .await
        .assert_invalid(&["titles.0"]);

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

fn join(app: &Application, board: &Board) -> TestRequest {
    app.post("/broadcasting/auth").form([
        ("socket_id", "123.456".to_string()),
        ("channel_name", format!("presence-boards.{}", board.id)),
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

#[laravel::test]
async fn editing_a_cards_title_or_description_broadcasts_it(app: Application) -> laravel::Result<()> {
    let broadcasts = broadcast::fake();
    let board = Board::factory().create().await?;
    let task = card(&board).await?;
    let member = board_user(&board, Some(BoardRole::Member)).await?;

    app.put(format!("/cards/{}/title", task.id))
        .acting_as(&member)
        .form([("title", "Otro título")])
        .await
        .assert_redirect();
    app.put(format!("/cards/{}/description", task.id))
        .acting_as(&member)
        .form([("description", "Con detalle")])
        .await
        .assert_redirect();

    let channel = format!("private-boards.{}", board.id);
    broadcasts.assert_broadcasted_where::<CardUpdated>(|event| {
        event.channels == [channel.as_str()] && event.payload["card_id"] == task.id
    });

    Ok(())
}

#[laravel::test]
async fn re_sending_the_same_title_and_description_broadcasts_nothing(app: Application) -> laravel::Result<()> {
    let broadcasts = broadcast::fake();
    let board = Board::factory().create().await?;
    let task = card(&board).await?;
    let member = board_user(&board, Some(BoardRole::Member)).await?;

    app.put(format!("/cards/{}/title", task.id))
        .acting_as(&member)
        .form([("title", task.title.as_str())])
        .await
        .assert_redirect();
    app.put(format!("/cards/{}/description", task.id))
        .acting_as(&member)
        .form([("description", "")])
        .await
        .assert_redirect();

    broadcasts.assert_nothing_broadcasted();

    Ok(())
}

#[laravel::test]
async fn due_date_label_and_assignee_changes_broadcast_the_card(app: Application) -> laravel::Result<()> {
    let broadcasts = broadcast::fake();
    let board = Board::factory().create().await?;
    let task = card(&board).await?;
    let member = board_user(&board, Some(BoardRole::Member)).await?;
    let label = create!(Label::factory() { board: &board }).await?;

    app.put(format!("/cards/{}/due-date", task.id))
        .acting_as(&member)
        .form([("due_on", "2030-01-15")])
        .await
        .assert_redirect();
    app.delete(format!("/cards/{}/due-date", task.id))
        .acting_as(&member)
        .await
        .assert_redirect();
    app.post(format!("/cards/{}/labels", task.id))
        .acting_as(&member)
        .form([("label_id", label.id.to_string())])
        .await
        .assert_redirect();
    app.delete(format!("/cards/{}/labels/{}", task.id, label.id))
        .acting_as(&member)
        .await
        .assert_redirect();
    app.post(format!("/cards/{}/assignees", task.id))
        .acting_as(&member)
        .form([("user_id", member.id.to_string())])
        .await
        .assert_redirect();
    app.delete(format!("/cards/{}/assignees/{}", task.id, member.id))
        .acting_as(&member)
        .await
        .assert_redirect();

    broadcasts.assert_broadcasted_times::<CardUpdated>(6);

    Ok(())
}

#[laravel::test]
async fn re_adding_a_label_the_card_already_has_broadcasts_nothing(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let task = card(&board).await?;
    let member = board_user(&board, Some(BoardRole::Member)).await?;
    let label = create!(Label::factory() { board: &board }).await?;

    for _ in 0..2 {
        app.post(format!("/cards/{}/labels", task.id))
            .acting_as(&member)
            .form([("label_id", label.id.to_string())])
            .await
            .assert_redirect();
    }

    let broadcasts = broadcast::fake();
    app.post(format!("/cards/{}/labels", task.id))
        .acting_as(&member)
        .form([("label_id", label.id.to_string())])
        .await
        .assert_redirect();

    broadcasts.assert_nothing_broadcasted();

    Ok(())
}

#[laravel::test]
async fn checklist_changes_broadcast_the_card(app: Application) -> laravel::Result<()> {
    let broadcasts = broadcast::fake();
    let board = Board::factory().create().await?;
    let task = card(&board).await?;
    let member = board_user(&board, Some(BoardRole::Member)).await?;

    app.post(format!("/cards/{}/checklist-items", task.id))
        .acting_as(&member)
        .form([("text", "Diseñar")])
        .await
        .assert_redirect();
    let item = task.checklist_items().first_or_fail().await?;

    app.put(format!("/checklist-items/{}", item.id))
        .acting_as(&member)
        .form([("text", "Rediseñar")])
        .await
        .assert_redirect();
    app.post(format!("/checklist-items/{}/completion", item.id))
        .acting_as(&member)
        .await
        .assert_redirect();
    app.delete(format!("/checklist-items/{}/completion", item.id))
        .acting_as(&member)
        .await
        .assert_redirect();
    app.put(format!("/checklist-items/{}/position", item.id))
        .acting_as(&member)
        .form([("position", "0")])
        .await
        .assert_redirect();
    app.delete(format!("/checklist-items/{}", item.id))
        .acting_as(&member)
        .await
        .assert_redirect();

    let channel = format!("private-boards.{}", board.id);
    broadcasts.assert_broadcasted_times::<CardUpdated>(6);
    broadcasts.assert_broadcasted_where::<CardUpdated>(|event| {
        event.channels == [channel.as_str()] && event.payload["card_id"] == task.id
    });

    Ok(())
}

#[laravel::test]
async fn attachment_changes_broadcast_the_card(app: Application) -> laravel::Result<()> {
    storage::fake(Attachment::DISK)?;
    let broadcasts = broadcast::fake();
    let board = Board::factory().create().await?;
    let task = card(&board).await?;
    let member = board_user(&board, Some(BoardRole::Member)).await?;

    app.post(format!("/cards/{}/attachments", task.id))
        .acting_as(&member)
        .attach("files[]", Upload::from_data(b"hola\n".to_vec(), "notas.txt"))
        .await
        .assert_redirect();
    let attachment = task.attachments().first_or_fail().await?;

    app.delete(format!("/attachments/{}", attachment.id))
        .acting_as(&member)
        .await
        .assert_redirect();

    broadcasts.assert_broadcasted_times::<CardUpdated>(2);

    Ok(())
}

#[laravel::test]
async fn comment_changes_broadcast_the_card(app: Application) -> laravel::Result<()> {
    let broadcasts = broadcast::fake();
    let board = Board::factory().create().await?;
    let task = card(&board).await?;
    let member = board_user(&board, Some(BoardRole::Member)).await?;

    app.post(format!("/cards/{}/comments", task.id))
        .acting_as(&member)
        .form([("body", "¿Lo vemos mañana?")])
        .await
        .assert_redirect();
    let comment = task.comments().first_or_fail().await?;

    app.put(format!("/comments/{}", comment.id))
        .acting_as(&member)
        .form([("body", "¿Lo vemos el lunes?")])
        .await
        .assert_redirect();
    app.delete(format!("/comments/{}", comment.id))
        .acting_as(&member)
        .await
        .assert_redirect();

    let channel = format!("private-boards.{}", board.id);
    broadcasts.assert_broadcasted_times::<CardUpdated>(3);
    broadcasts.assert_broadcasted_where::<CardUpdated>(|event| {
        event.channels == [channel.as_str()] && event.payload["card_id"] == task.id
    });

    Ok(())
}

#[laravel::test]
async fn column_changes_broadcast_on_the_board_channel(app: Application) -> laravel::Result<()> {
    let broadcasts = broadcast::fake();
    let board = Board::factory().create().await?;
    let admin = board_user(&board, Some(BoardRole::Admin)).await?;

    app.post(format!("/boards/{}/columns", board.id))
        .acting_as(&admin)
        .form([("name", "Por hacer")])
        .await
        .assert_redirect();
    let column = board.columns().first_or_fail().await?;

    app.put(format!("/columns/{}", column.id))
        .acting_as(&admin)
        .form([("name", "Pendiente")])
        .await
        .assert_redirect();
    app.put(format!("/columns/{}/position", column.id))
        .acting_as(&admin)
        .form([("position", "0")])
        .await
        .assert_redirect();
    app.post(format!("/columns/{}/archive", column.id))
        .acting_as(&admin)
        .await
        .assert_redirect();
    app.delete(format!("/columns/{}/archive", column.id))
        .acting_as(&admin)
        .await
        .assert_redirect();

    let channel = format!("private-boards.{}", board.id);
    broadcasts.assert_broadcasted_times::<ColumnsChanged>(5);
    broadcasts.assert_broadcasted_where::<ColumnsChanged>(|event| {
        event.channels == [channel.as_str()] && event.payload["board_id"] == board.id
    });

    Ok(())
}

#[laravel::test]
async fn renaming_a_column_to_the_same_name_broadcasts_nothing(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let column = create!(Column::factory() { board: &board }).await?;
    let admin = board_user(&board, Some(BoardRole::Admin)).await?;

    let broadcasts = broadcast::fake();
    app.put(format!("/columns/{}", column.id))
        .acting_as(&admin)
        .form([("name", column.name.as_str())])
        .await
        .assert_redirect();

    broadcasts.assert_nothing_broadcasted();

    Ok(())
}

#[laravel::test]
async fn a_new_notice_broadcasts_on_its_recipients_own_channel(app: Application) -> laravel::Result<()> {
    let broadcasts = broadcast::fake();
    let board = Board::factory().create().await?;
    let task = card(&board).await?;
    let member = board_user(&board, Some(BoardRole::Member)).await?;
    let assignee = board_user(&board, Some(BoardRole::Member)).await?;

    app.post(format!("/cards/{}/assignees", task.id))
        .acting_as(&member)
        .form([("user_id", assignee.id.to_string())])
        .await
        .assert_redirect();

    let channel = format!("private-users.{}", assignee.id);
    broadcasts.assert_broadcasted_times::<NotificationReceived>(1);
    broadcasts.assert_broadcasted_where::<NotificationReceived>(|event| {
        event.channels == [channel.as_str()] && event.payload["user_id"] == assignee.id
    });

    Ok(())
}

#[laravel::test(app = reverb_app)]
async fn people_can_only_listen_to_their_own_channel(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let other = User::factory().create().await?;

    own_channel(&app, &user).acting_as(&user).await.assert_ok();
    own_channel(&app, &user).acting_as(&other).await.assert_forbidden();
    own_channel(&app, &user).await.assert_forbidden();

    Ok(())
}

fn own_channel(app: &Application, user: &User) -> TestRequest {
    app.post("/broadcasting/auth").form([
        ("socket_id", "123.456".to_string()),
        ("channel_name", format!("private-users.{}", user.id)),
    ])
}

async fn card(board: &Board) -> laravel::Result<Card> {
    let column = create!(Column::factory() { board: board }).await?;

    create!(Card::factory() { column: &column }).await
}
