use app::console::send_due_soon_notices;
use app::models::{
    Board, BoardMembership, BoardRole, Card, Column, Membership, Notification, NotificationType, User, Workspace,
    WorkspaceRole,
};
use laravel::model::{create, joined, update};
use laravel::testing::prelude::*;
use laravel::time::Timestamp;

const MORNING: &str = "2026-12-11T09:00:00Z";
const TODAY: &str = "2026-12-11T00:00:00Z";
const TOMORROW: &str = "2026-12-12T00:00:00Z";

#[laravel::test]
async fn assignees_and_followers_hear_about_cards_due_within_a_day(app: Application) -> laravel::Result<()> {
    app.travel_to(at(MORNING));
    let board = Board::factory().create().await?;
    let assignee = board_user(&board, BoardRole::Member).await?;
    let card_follower = workspace_member(&board).await?;
    let board_follower = workspace_member(&board).await?;
    let bystander = board_user(&board, BoardRole::Member).await?;
    let due_today = card_due(&board, TODAY).await?;
    due_today.assignees().attach(&assignee).await?;
    due_today.followers().attach(&card_follower).await?;
    board.followers().attach(&board_follower).await?;
    let due_tomorrow = card_due(&board, TOMORROW).await?;
    due_tomorrow.assignees().attach(&assignee).await?;

    send_due_soon_notices().await?;

    for user in [&assignee, &card_follower, &board_follower] {
        let notices = Notification::of(user).get().await?;
        assert_eq!(notices.len(), 1, "{} should get one notice", user.name);
        assert_eq!(notices[0].card_id, due_today.id);
        assert_eq!(notices[0].r#type, NotificationType::CardDueSoon);
        assert_eq!(notices[0].data["card"], due_today.title.as_str());
        assert_eq!(notices[0].data["board"], board.name.as_str());
        assert_eq!(notices[0].data["due_on"], "2026-12-11");
    }
    assert_eq!(Notification::of(&bystander).count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn a_card_is_announced_once_per_due_date(app: Application) -> laravel::Result<()> {
    app.travel_to(at(MORNING));
    let board = Board::factory().create().await?;
    let assignee = board_user(&board, BoardRole::Member).await?;
    let task = card_due(&board, TODAY).await?;
    task.assignees().attach(&assignee).await?;

    send_due_soon_notices().await?;
    app.travel(1.hour());
    send_due_soon_notices().await?;
    assert_eq!(Notification::of(&assignee).count().await?, 1);

    let editor = board_user(&board, BoardRole::Member).await?;
    app.put(format!("/cards/{}/due-date", task.id))
        .acting_as(&editor)
        .form([("due_on", "2026-12-12")])
        .await
        .assert_redirect();
    app.travel_to(at(TOMORROW));
    send_due_soon_notices().await?;
    assert_eq!(Notification::of(&assignee).count().await?, 2);

    Ok(())
}

#[laravel::test]
async fn archived_cards_and_cards_on_archived_boards_are_skipped(app: Application) -> laravel::Result<()> {
    app.travel_to(at(MORNING));
    let board = Board::factory().create().await?;
    let assignee = board_user(&board, BoardRole::Member).await?;
    let mut archived_card = card_due(&board, TODAY).await?;
    archived_card.assignees().attach(&assignee).await?;
    update!(archived_card {
        archived_at: Some(laravel::now().timestamp())
    })
    .await?;

    let mut archived_board = Board::factory().create().await?;
    let member = board_user(&archived_board, BoardRole::Member).await?;
    let on_archived_board = card_due(&archived_board, TODAY).await?;
    on_archived_board.assignees().attach(&member).await?;
    update!(archived_board {
        archived_at: Some(laravel::now().timestamp())
    })
    .await?;

    send_due_soon_notices().await?;

    assert_eq!(Notification::query().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn past_and_undated_cards_are_skipped(app: Application) -> laravel::Result<()> {
    app.travel_to(at(MORNING));
    let board = Board::factory().create().await?;
    let assignee = board_user(&board, BoardRole::Member).await?;
    let overdue = card_due(&board, "2026-12-10T00:00:00Z").await?;
    overdue.assignees().attach(&assignee).await?;
    let column = create!(Column::factory() { board: &board }).await?;
    let undated = create!(Card::factory() { column: &column }).await?;
    undated.assignees().attach(&assignee).await?;

    send_due_soon_notices().await?;

    assert_eq!(Notification::query().count().await?, 0);

    Ok(())
}

fn at(time: &str) -> Timestamp {
    time.parse().unwrap()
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

async fn card_due(board: &Board, due_at: &str) -> laravel::Result<Card> {
    let column = create!(Column::factory() { board: board }).await?;

    create!(Card::factory() { column: &column, due_at: Some(at(due_at)) }).await
}
