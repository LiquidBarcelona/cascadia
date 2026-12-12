use app::models::{
    Board, BoardMembership, BoardRole, Card, Column, Comment, Membership, Notification, User, Workspace, WorkspaceRole,
};
use laravel::model::{create, joined};
use laravel::testing::prelude::*;

#[laravel::test]
async fn being_assigned_a_card_by_someone_else_notifies_the_assignee(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let assignee = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;

    assign(&app, &member, &task, &assignee).await;

    app.get("/")
        .acting_as(&assignee)
        .await
        .assert_inertia()
        .equals("notifications.unread_count", 1)
        .has_count("notifications.recent", 1)
        .equals("notifications.recent.0.card_id", task.id)
        .equals("notifications.recent.0.type", "card_assigned")
        .equals("notifications.recent.0.data.actor", member.name.as_str())
        .equals("notifications.recent.0.data.card", task.title.as_str())
        .equals("notifications.recent.0.data.board", board.name.as_str());
    app.get("/")
        .acting_as(&member)
        .await
        .assert_inertia()
        .equals("notifications.unread_count", 0)
        .has_count("notifications.recent", 0);

    Ok(())
}

#[laravel::test]
async fn assigning_yourself_or_an_existing_assignee_notifies_nobody(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let assignee = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;
    task.assignees().attach(&assignee).await?;

    assign(&app, &member, &task, &member).await;
    assign(&app, &member, &task, &assignee).await;

    assert_eq!(Notification::query().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn opening_a_notice_marks_it_read_and_opens_its_card(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let assignee = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;
    assign(&app, &member, &task, &assignee).await;
    let notice = Notification::query().first_or_fail().await?;

    app.put(format!("/notifications/{}", notice.id))
        .acting_as(&assignee)
        .await
        .assert_redirect_to(format!("/cards/{}", task.id));

    let home = app.get("/").acting_as(&assignee).await;
    let page = home.assert_inertia();
    page.equals("notifications.unread_count", 0)
        .has_count("notifications.recent", 1);
    assert!(
        page.prop("notifications.recent.0.read_at")
            .is_some_and(|read_at| !read_at.is_null())
    );

    Ok(())
}

#[laravel::test]
async fn users_cannot_open_someone_elses_notice(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let assignee = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;
    assign(&app, &member, &task, &assignee).await;
    let notice = Notification::query().first_or_fail().await?;

    app.put(format!("/notifications/{}", notice.id))
        .acting_as(&member)
        .await
        .assert_forbidden();

    assert!(Notification::find_or_fail(notice.id).await?.read_at.is_none());

    Ok(())
}

#[laravel::test]
async fn marking_all_read_clears_only_your_unread_count(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let assignee = board_user(&board, BoardRole::Member).await?;
    let first = card(&board).await?;
    let second = card(&board).await?;
    assign(&app, &member, &first, &assignee).await;
    assign(&app, &member, &second, &assignee).await;
    assign(&app, &assignee, &first, &member).await;

    app.post("/notifications/read")
        .acting_as(&assignee)
        .from("/")
        .await
        .assert_redirect_to("/");

    app.get("/")
        .acting_as(&assignee)
        .await
        .assert_inertia()
        .equals("notifications.unread_count", 0)
        .has_count("notifications.recent", 2);
    app.get("/")
        .acting_as(&member)
        .await
        .assert_inertia()
        .equals("notifications.unread_count", 1);

    Ok(())
}

#[laravel::test]
async fn mentioning_someone_in_a_comment_notifies_them_with_a_link_to_the_card(
    app: Application,
) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let author = board_user(&board, BoardRole::Member).await?;
    let mentioned = board_user(&board, BoardRole::Observer).await?;
    let task = card(&board).await?;

    comment(&app, &author, &task, &format!("Hola @{}, mira esto", mentioned.name)).await;

    app.get("/")
        .acting_as(&mentioned)
        .await
        .assert_inertia()
        .equals("notifications.unread_count", 1)
        .equals("notifications.recent.0.card_id", task.id)
        .equals("notifications.recent.0.type", "comment_mention")
        .equals("notifications.recent.0.data.actor", author.name.as_str());
    app.get("/")
        .acting_as(&author)
        .await
        .assert_inertia()
        .equals("notifications.unread_count", 0);

    Ok(())
}

#[laravel::test]
async fn mentioning_yourself_or_editing_a_comment_again_notifies_nobody_extra(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let author = board_user(&board, BoardRole::Member).await?;
    let mentioned = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;

    comment(&app, &author, &task, &format!("Nota para @{}", author.name)).await;
    assert_eq!(Notification::query().count().await?, 0);

    comment(&app, &author, &task, &format!("@{} y @{}", author.name, mentioned.name)).await;
    assert_eq!(Notification::query().count().await?, 1);

    let existing = task
        .comments()
        .filter(Comment::id.gt(0))
        .get()
        .await?
        .into_iter()
        .max_by_key(|c| c.id)
        .unwrap();
    app.put(format!("/comments/{}", existing.id))
        .acting_as(&author)
        .form([("body", format!("@{} otra vez", mentioned.name))])
        .await
        .assert_redirect();
    assert_eq!(Notification::query().count().await?, 1);

    Ok(())
}

async fn comment(app: &Application, actor: &User, task: &Card, body: &str) {
    app.post(format!("/cards/{}/comments", task.id))
        .acting_as(actor)
        .form([("body", body)])
        .await
        .assert_redirect();
}

/// The bell asks for its own prop alone when a notice arrives over Reverb.
#[laravel::test]
async fn reloading_only_the_notifications_prop_refreshes_the_bell(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let assignee = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;

    let page = app.get("/").acting_as(&assignee).await.assert_inertia();
    page.equals("notifications.unread_count", 0);

    assign(&app, &member, &task, &assignee).await;

    page.reload_only(&["notifications"])
        .await
        .equals("notifications.unread_count", 1)
        .has_count("notifications.recent", 1);

    Ok(())
}

async fn assign(app: &Application, actor: &User, task: &Card, assignee: &User) {
    app.post(format!("/cards/{}/assignees", task.id))
        .acting_as(actor)
        .header("Referer", format!("/cards/{}", task.id))
        .form([("user_id", assignee.id.to_string())])
        .await
        .assert_redirect_to(format!("/cards/{}", task.id));
}

async fn board_user(board: &Board, role: BoardRole) -> laravel::Result<User> {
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
    board
        .members()
        .attach((&user, joined!(BoardMembership { role })))
        .await?;

    Ok(user)
}

async fn card(board: &Board) -> laravel::Result<Card> {
    let column = create!(Column::factory() { board: board }).await?;

    create!(Card::factory() { column: &column }).await
}
