use app::models::{Board, BoardMembership, BoardRole, Card, Column, Label, Membership, User, Workspace, WorkspaceRole};
use laravel::model::{create, joined};
use laravel::testing::prelude::*;

#[laravel::test]
async fn guests_are_sent_to_login(app: Application) -> laravel::Result<()> {
    app.get("/my-tasks").await.assert_redirect_to("/login");

    Ok(())
}

#[laravel::test]
async fn it_lists_cards_assigned_to_me_across_boards_by_due_date(app: Application) -> laravel::Result<()> {
    let me = User::factory().create().await?;
    let first_board = Board::factory().create().await?;
    let second_board = Board::factory().create().await?;
    join(&first_board, &me).await?;
    join(&second_board, &me).await?;
    let todo = column(&first_board).await?;
    let doing = column(&second_board).await?;

    let undated = assigned(&todo, &me, None).await?;
    let later = assigned(&doing, &me, Some(10)).await?;
    let sooner = assigned(&todo, &me, Some(2)).await?;
    let urgent = create!(Label::factory() { board: &first_board }).await?;
    sooner.labels().attach(&urgent).await?;

    let teammate = User::factory().create().await?;
    join(&first_board, &teammate).await?;
    assigned(&todo, &teammate, Some(1)).await?;
    create!(Card::factory() { column: &todo }).await?;

    app.get("/my-tasks")
        .acting_as(&me)
        .await
        .assert_ok()
        .assert_inertia()
        .component("MyTasks")
        .has_count("cards", 3)
        .equals("cards.0.id", sooner.id)
        .equals("cards.0.column.name", todo.name.as_str())
        .equals("cards.0.column.board.name", first_board.name.as_str())
        .equals("cards.0.labels.0.name", urgent.name.as_str())
        .equals("cards.1.id", later.id)
        .equals("cards.1.column.board.name", second_board.name.as_str())
        .equals("cards.2.id", undated.id);

    Ok(())
}

#[laravel::test]
async fn archived_cards_columns_and_boards_are_excluded(app: Application) -> laravel::Result<()> {
    let me = User::factory().create().await?;
    let board = Board::factory().create().await?;
    let archived_board = create!(Board::factory() { archived_at: laravel::now() }).await?;
    join(&board, &me).await?;
    join(&archived_board, &me).await?;
    let todo = column(&board).await?;
    let archived_column = create!(Column::factory() {
        board: &board,
        archived_at: laravel::now(),
    })
    .await?;

    let active = assigned(&todo, &me, None).await?;
    let archived_card = create!(Card::factory() {
        column: &todo,
        archived_at: laravel::now(),
    })
    .await?;
    archived_card.assignees().attach(&me).await?;
    assigned(&archived_column, &me, None).await?;
    assigned(&column(&archived_board).await?, &me, None).await?;

    app.get("/my-tasks")
        .acting_as(&me)
        .await
        .assert_inertia()
        .has_count("cards", 1)
        .equals("cards.0.id", active.id);

    Ok(())
}

#[laravel::test]
async fn cards_on_boards_i_can_no_longer_see_are_excluded(app: Application) -> laravel::Result<()> {
    let me = User::factory().create().await?;
    let board = Board::factory().create().await?;
    let todo = column(&board).await?;
    assigned(&todo, &me, None).await?;

    app.get("/my-tasks")
        .acting_as(&me)
        .await
        .assert_inertia()
        .has_count("cards", 0);

    Ok(())
}

async fn join(board: &Board, user: &User) -> laravel::Result<()> {
    let workspace = Workspace::find_or_fail(board.workspace_id).await?;
    workspace
        .members()
        .attach((
            user,
            joined!(Membership {
                role: WorkspaceRole::Member
            }),
        ))
        .await?;
    board
        .members()
        .attach((
            user,
            joined!(BoardMembership {
                role: BoardRole::Member
            }),
        ))
        .await?;

    Ok(())
}

async fn column(board: &Board) -> laravel::Result<Column> {
    create!(Column::factory() { board: board, position: 0 }).await
}

async fn assigned(column: &Column, user: &User, due_in_days: Option<i64>) -> laravel::Result<Card> {
    let card = match due_in_days {
        Some(days) => create!(Card::factory() { column: column, due_at: laravel::now().plus(days.days()) }).await?,
        None => create!(Card::factory() { column: column }).await?,
    };
    card.assignees().attach(user).await?;

    Ok(card)
}
