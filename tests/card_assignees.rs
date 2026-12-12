use app::models::{Board, BoardMembership, BoardRole, Card, Column, Membership, User, Workspace, WorkspaceRole};
use laravel::model::{create, joined};
use laravel::testing::prelude::*;

#[laravel::test]
async fn members_assign_and_unassign_board_members(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let admin = board_user(&board, BoardRole::Admin).await?;
    let task = card(&board).await?;

    for user in [&member, &admin] {
        app.post(format!("/cards/{}/assignees", task.id))
            .acting_as(&member)
            .header("Referer", format!("/cards/{}", task.id))
            .form([("user_id", user.id.to_string())])
            .await
            .assert_redirect_to(format!("/cards/{}", task.id));
    }
    assert_eq!(task.assignees().count().await?, 2);

    app.get(format!("/boards/{}", board.id))
        .acting_as(&member)
        .await
        .assert_inertia()
        .has_count("assignable", 2)
        .has_count("cards.0.assignees", 2);

    app.delete(format!("/cards/{}/assignees/{}", task.id, admin.id))
        .acting_as(&member)
        .header("Referer", format!("/cards/{}", task.id))
        .await
        .assert_redirect_to(format!("/cards/{}", task.id));

    let assignees = task.assignees().get().await?;
    assert_eq!(assignees.len(), 1);
    assert_eq!(assignees[0].id, member.id);

    Ok(())
}

#[laravel::test]
async fn assigning_twice_keeps_one_assignment(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;

    for _ in 0..2 {
        app.post(format!("/cards/{}/assignees", task.id))
            .acting_as(&member)
            .header("Referer", format!("/cards/{}", task.id))
            .form([("user_id", member.id.to_string())])
            .await
            .assert_redirect_to(format!("/cards/{}", task.id));
    }

    assert_eq!(task.assignees().count().await?, 1);

    Ok(())
}

#[laravel::test]
async fn only_board_members_who_are_not_observers_can_be_assigned(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let observer = board_user(&board, BoardRole::Observer).await?;
    let outsider = User::factory().create().await?;
    let task = card(&board).await?;

    for user in [&observer, &outsider] {
        app.post(format!("/cards/{}/assignees", task.id))
            .acting_as(&member)
            .form([("user_id", user.id.to_string())])
            .await
            .assert_invalid(&["user_id"]);
    }

    assert_eq!(task.assignees().count().await?, 0);

    app.get(format!("/cards/{}", task.id))
        .acting_as(&member)
        .await
        .assert_inertia()
        .has_count("assignable", 1)
        .equals("assignable.0.id", member.id);

    Ok(())
}

#[laravel::test]
async fn members_set_and_clear_the_due_date(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;

    app.put(format!("/cards/{}/due-date", task.id))
        .acting_as(&member)
        .header("Referer", format!("/cards/{}", task.id))
        .form([("due_on", "2026-12-24")])
        .await
        .assert_redirect_to(format!("/cards/{}", task.id));

    let due_at = Card::find_or_fail(task.id).await?.due_at;
    assert_eq!(
        due_at.map(|due_at| due_at.to_string()).as_deref(),
        Some("2026-12-24T00:00:00Z")
    );

    app.delete(format!("/cards/{}/due-date", task.id))
        .acting_as(&member)
        .header("Referer", format!("/cards/{}", task.id))
        .await
        .assert_redirect_to(format!("/cards/{}", task.id));

    assert!(Card::find_or_fail(task.id).await?.due_at.is_none());

    Ok(())
}

#[laravel::test]
async fn the_due_date_must_be_a_calendar_date(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;

    app.put(format!("/cards/{}/due-date", task.id))
        .acting_as(&member)
        .form([("due_on", "2026-02-30")])
        .await
        .assert_invalid_messages(&[("due_on", "Elige una fecha de vencimiento válida.")]);
    app.put(format!("/cards/{}/due-date", task.id))
        .acting_as(&member)
        .form([("due_on", "")])
        .await
        .assert_invalid(&["due_on"]);

    assert!(Card::find_or_fail(task.id).await?.due_at.is_none());

    Ok(())
}

#[laravel::test]
async fn observers_cannot_change_assignees_or_due_date(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let observer = board_user(&board, BoardRole::Observer).await?;
    let task = card(&board).await?;
    task.assignees().attach(&member).await?;

    app.post(format!("/cards/{}/assignees", task.id))
        .acting_as(&observer)
        .form([("user_id", member.id.to_string())])
        .await
        .assert_forbidden();
    app.delete(format!("/cards/{}/assignees/{}", task.id, member.id))
        .acting_as(&observer)
        .await
        .assert_forbidden();
    app.put(format!("/cards/{}/due-date", task.id))
        .acting_as(&observer)
        .form([("due_on", "2026-12-24")])
        .await
        .assert_forbidden();
    app.delete(format!("/cards/{}/due-date", task.id))
        .acting_as(&observer)
        .await
        .assert_forbidden();

    assert_eq!(task.assignees().count().await?, 1);
    assert!(Card::find_or_fail(task.id).await?.due_at.is_none());

    Ok(())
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
