use app::models::{
    Board, BoardMembership, BoardRole, BoardVisibility, Card, Column, Membership, Notification, NotificationType, User,
    Workspace, WorkspaceRole,
};
use laravel::model::{create, joined};
use laravel::testing::prelude::*;

#[laravel::test]
async fn anyone_who_sees_a_card_can_follow_and_unfollow_it(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let observer = workspace_member(&board).await?;
    let task = card(&board).await?;

    app.post(format!("/cards/{}/follow", task.id))
        .acting_as(&observer)
        .await
        .assert_redirect_to(format!("/cards/{}", task.id));
    app.get(format!("/cards/{}", task.id))
        .acting_as(&observer)
        .await
        .assert_inertia()
        .equals("following_card", true)
        .equals("following_board", false)
        .has_count("card.followers", 1)
        .equals("card.followers.0.id", observer.id);

    app.delete(format!("/cards/{}/follow", task.id))
        .acting_as(&observer)
        .await
        .assert_redirect_to(format!("/cards/{}", task.id));
    app.get(format!("/cards/{}", task.id))
        .acting_as(&observer)
        .await
        .assert_inertia()
        .equals("following_card", false)
        .has_count("card.followers", 0);

    Ok(())
}

#[laravel::test]
async fn anyone_who_sees_a_board_can_follow_and_unfollow_it(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let observer = workspace_member(&board).await?;

    app.post(format!("/boards/{}/follow", board.id))
        .acting_as(&observer)
        .await
        .assert_redirect_to(format!("/boards/{}", board.id));
    app.post(format!("/boards/{}/follow", board.id))
        .acting_as(&observer)
        .await
        .assert_redirect();
    app.get(format!("/boards/{}", board.id))
        .acting_as(&observer)
        .await
        .assert_inertia()
        .equals("following_board", true);

    app.delete(format!("/boards/{}/follow", board.id))
        .acting_as(&observer)
        .await
        .assert_redirect_to(format!("/boards/{}", board.id));
    app.get(format!("/boards/{}", board.id))
        .acting_as(&observer)
        .await
        .assert_inertia()
        .equals("following_board", false);

    Ok(())
}

#[laravel::test]
async fn people_who_cannot_see_the_board_cannot_follow(app: Application) -> laravel::Result<()> {
    let board = create!(Board::factory() { visibility: BoardVisibility::Private }).await?;
    let outsider = workspace_member(&board).await?;
    let task = card(&board).await?;

    app.post(format!("/cards/{}/follow", task.id))
        .acting_as(&outsider)
        .await
        .assert_forbidden();
    app.post(format!("/boards/{}/follow", board.id))
        .acting_as(&outsider)
        .await
        .assert_forbidden();

    Ok(())
}

#[laravel::test]
async fn moving_a_card_to_another_column_notifies_assignees_and_followers(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let mover = board_user(&board, BoardRole::Member).await?;
    let assignee = board_user(&board, BoardRole::Member).await?;
    let card_follower = workspace_member(&board).await?;
    let board_follower = workspace_member(&board).await?;
    let bystander = workspace_member(&board).await?;
    let task = card(&board).await?;
    let done = create!(Column::factory() { board: &board, name: "Hecho" }).await?;
    task.assignees().attach(&assignee).await?;
    follow_card(&app, &card_follower, &task).await;
    follow_board(&app, &board_follower, &board).await;

    move_card(&app, &mover, &task, &done).await;

    for user in [&assignee, &card_follower, &board_follower] {
        app.get("/")
            .acting_as(user)
            .await
            .assert_inertia()
            .equals("notifications.unread_count", 1)
            .equals("notifications.recent.0.type", "card_moved")
            .equals("notifications.recent.0.card_id", task.id)
            .equals("notifications.recent.0.data.actor", mover.name.as_str())
            .equals("notifications.recent.0.data.card", task.title.as_str())
            .equals("notifications.recent.0.data.column", "Hecho");
    }
    assert_eq!(notices_of(&bystander).await?, 0);
    assert_eq!(notices_of(&mover).await?, 0);

    Ok(())
}

#[laravel::test]
async fn reordering_a_card_within_its_column_notifies_nobody(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let mover = board_user(&board, BoardRole::Member).await?;
    let follower = workspace_member(&board).await?;
    let task = card(&board).await?;
    follow_card(&app, &follower, &task).await;
    let column = Column::find_or_fail(task.column_id).await?;

    move_card(&app, &mover, &task, &column).await;

    assert_eq!(Notification::query().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn a_new_comment_notifies_assignees_and_followers(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let author = board_user(&board, BoardRole::Member).await?;
    let assignee = board_user(&board, BoardRole::Member).await?;
    let card_follower = workspace_member(&board).await?;
    let board_follower = workspace_member(&board).await?;
    let task = card(&board).await?;
    task.assignees().attach(&assignee).await?;
    follow_card(&app, &card_follower, &task).await;
    follow_board(&app, &board_follower, &board).await;

    comment(&app, &author, &task, "Listo para revisar").await;

    for user in [&assignee, &card_follower, &board_follower] {
        app.get("/")
            .acting_as(user)
            .await
            .assert_inertia()
            .equals("notifications.unread_count", 1)
            .equals("notifications.recent.0.type", "card_commented")
            .equals("notifications.recent.0.data.actor", author.name.as_str());
    }

    Ok(())
}

#[laravel::test]
async fn the_person_who_makes_the_change_is_not_notified(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;
    let done = create!(Column::factory() { board: &board }).await?;
    task.assignees().attach(&member).await?;
    follow_card(&app, &member, &task).await;
    follow_board(&app, &member, &board).await;

    move_card(&app, &member, &task, &done).await;
    comment(&app, &member, &task, "Hecho").await;

    assert_eq!(Notification::query().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn an_assignee_who_also_follows_gets_one_notice_per_event(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let mover = board_user(&board, BoardRole::Member).await?;
    let assignee = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;
    let done = create!(Column::factory() { board: &board }).await?;
    task.assignees().attach(&assignee).await?;
    follow_card(&app, &assignee, &task).await;
    follow_board(&app, &assignee, &board).await;

    move_card(&app, &mover, &task, &done).await;
    comment(&app, &mover, &task, "Movida").await;

    let types: Vec<NotificationType> = Notification::of(&assignee)
        .get()
        .await?
        .into_iter()
        .map(|notice| notice.r#type)
        .collect();
    assert_eq!(types.len(), 2);
    assert!(types.contains(&NotificationType::CardMoved));
    assert!(types.contains(&NotificationType::CardCommented));

    Ok(())
}

#[laravel::test]
async fn a_mentioned_follower_gets_only_the_mention_notice(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let author = board_user(&board, BoardRole::Member).await?;
    let follower = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;
    follow_card(&app, &follower, &task).await;

    comment(&app, &author, &task, &format!("@{} mira esto", follower.name)).await;

    let notices = Notification::of(&follower).get().await?;
    assert_eq!(notices.len(), 1);
    assert_eq!(notices[0].r#type, NotificationType::CommentMention);

    Ok(())
}

#[laravel::test]
async fn followers_who_lost_access_to_the_board_are_not_notified(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let author = board_user(&board, BoardRole::Member).await?;
    let follower = workspace_member(&board).await?;
    let task = card(&board).await?;
    follow_card(&app, &follower, &task).await;
    let workspace = Workspace::find_or_fail(board.workspace_id).await?;
    workspace.members().detach(&follower).await?;

    comment(&app, &author, &task, "Nadie más lo ve").await;

    assert_eq!(Notification::query().count().await?, 0);

    Ok(())
}

async fn notices_of(user: &User) -> laravel::Result<u64> {
    Notification::of(user).count().await
}

async fn follow_card(app: &Application, user: &User, task: &Card) {
    app.post(format!("/cards/{}/follow", task.id))
        .acting_as(user)
        .await
        .assert_redirect();
}

async fn follow_board(app: &Application, user: &User, board: &Board) {
    app.post(format!("/boards/{}/follow", board.id))
        .acting_as(user)
        .await
        .assert_redirect();
}

async fn move_card(app: &Application, actor: &User, task: &Card, column: &Column) {
    app.put(format!("/cards/{}/position", task.id))
        .acting_as(actor)
        .form([("column_id", column.id.to_string()), ("position", "0".to_string())])
        .await
        .assert_redirect();
}

async fn comment(app: &Application, actor: &User, task: &Card, body: &str) {
    app.post(format!("/cards/{}/comments", task.id))
        .acting_as(actor)
        .form([("body", body)])
        .await
        .assert_redirect();
}

async fn workspace_member(board: &Board) -> laravel::Result<User> {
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

    Ok(user)
}

async fn board_user(board: &Board, role: BoardRole) -> laravel::Result<User> {
    let user = workspace_member(board).await?;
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
