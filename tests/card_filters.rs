use app::models::{
    Board, BoardMembership, BoardRole, Card, ChecklistItem, Column, Label, Membership, User, Workspace, WorkspaceRole,
};
use laravel::model::{create, joined};
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_search_matches_card_titles_and_descriptions(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let todo = column(&board).await?;
    let by_title = create!(Card::factory() { column: &todo, title: "Revisar FACTURAS" }).await?;
    let by_description = create!(Card::factory() {
        column: &todo,
        title: "Contabilidad",
        description: "Cuadrar las facturas de marzo",
    })
    .await?;
    create!(Card::factory() { column: &todo, title: "Otra cosa" }).await?;
    let viewer = board_user(&board, BoardRole::Observer).await?;

    app.get(format!("/boards/{}?q=facturas", board.id))
        .acting_as(&viewer)
        .await
        .assert_inertia()
        .has_count("columns", 1)
        .has_count("cards", 2)
        .equals("cards.0.id", by_title.id)
        .equals("cards.1.id", by_description.id)
        .equals("filters.q", "facturas");

    Ok(())
}

#[laravel::test]
async fn cards_are_filtered_by_assignee_including_me(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let todo = column(&board).await?;
    let me = board_user(&board, BoardRole::Member).await?;
    let teammate = board_user(&board, BoardRole::Member).await?;
    let mine = card(&todo).await?;
    mine.assignees().attach(&me).await?;
    let theirs = card(&todo).await?;
    theirs.assignees().attach(&teammate).await?;
    card(&todo).await?;

    app.get(format!("/boards/{}?assignee=me", board.id))
        .acting_as(&me)
        .await
        .assert_inertia()
        .has_count("cards", 1)
        .equals("cards.0.id", mine.id);

    app.get(format!("/boards/{}?assignee={}", board.id, teammate.id))
        .acting_as(&me)
        .await
        .assert_inertia()
        .has_count("cards", 1)
        .equals("cards.0.id", theirs.id);

    Ok(())
}

#[laravel::test]
async fn cards_are_filtered_by_label(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let todo = column(&board).await?;
    let urgent = create!(Label::factory() { board: &board }).await?;
    let labelled = card(&todo).await?;
    labelled.labels().attach(&urgent).await?;
    card(&todo).await?;
    let viewer = board_user(&board, BoardRole::Observer).await?;

    app.get(format!("/boards/{}?label={}", board.id, urgent.id))
        .acting_as(&viewer)
        .await
        .assert_inertia()
        .has_count("cards", 1)
        .equals("cards.0.id", labelled.id);

    Ok(())
}

#[laravel::test]
async fn cards_are_filtered_by_due_date(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let todo = column(&board).await?;
    let overdue = create!(Card::factory() {
        column: &todo,
        due_at: laravel::now().minus(2.days()),
    })
    .await?;
    let soon = create!(Card::factory() {
        column: &todo,
        due_at: laravel::now().plus(3.days()),
    })
    .await?;
    create!(Card::factory() {
        column: &todo,
        due_at: laravel::now().plus(20.days()),
    })
    .await?;
    let undated = card(&todo).await?;
    let viewer = board_user(&board, BoardRole::Observer).await?;

    for (due, expected) in [("overdue", overdue.id), ("week", soon.id), ("none", undated.id)] {
        app.get(format!("/boards/{}?due={due}", board.id))
            .acting_as(&viewer)
            .await
            .assert_inertia()
            .has_count("cards", 1)
            .equals("cards.0.id", expected);
    }

    Ok(())
}

#[laravel::test]
async fn filters_combine(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let todo = column(&board).await?;
    let me = board_user(&board, BoardRole::Member).await?;
    let urgent = create!(Label::factory() { board: &board }).await?;
    let both = create!(Card::factory() { column: &todo, title: "Informe urgente" }).await?;
    both.assignees().attach(&me).await?;
    both.labels().attach(&urgent).await?;
    let only_mine = create!(Card::factory() { column: &todo, title: "Informe" }).await?;
    only_mine.assignees().attach(&me).await?;

    app.get(format!(
        "/boards/{}?q=informe&assignee=me&label={}",
        board.id, urgent.id
    ))
    .acting_as(&me)
    .await
    .assert_inertia()
    .has_count("cards", 1)
    .equals("cards.0.id", both.id);

    Ok(())
}

#[laravel::test]
async fn unknown_filter_values_are_ignored(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let todo = column(&board).await?;
    card(&todo).await?;
    let viewer = board_user(&board, BoardRole::Observer).await?;

    app.get(format!("/boards/{}?assignee=nadie&due=ayer&label=abc", board.id))
        .acting_as(&viewer)
        .await
        .assert_inertia()
        .has_count("cards", 1);

    Ok(())
}

#[laravel::test]
async fn an_open_card_keeps_the_board_filtered(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let todo = column(&board).await?;
    let wanted = create!(Card::factory() { column: &todo, title: "Buscada" }).await?;
    create!(Card::factory() { column: &todo, title: "Otra" }).await?;
    let viewer = board_user(&board, BoardRole::Observer).await?;

    app.get(format!("/cards/{}?q=buscada", wanted.id))
        .acting_as(&viewer)
        .await
        .assert_inertia()
        .equals("card.id", wanted.id)
        .has_count("cards", 1)
        .equals("filters.q", "buscada");

    Ok(())
}

#[laravel::test]
async fn changes_made_on_a_filtered_board_keep_the_filters(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let todo = column(&board).await?;
    let member = board_user(&board, BoardRole::Member).await?;

    app.post(format!("/columns/{}/cards", todo.id))
        .acting_as(&member)
        .from(&format!("/boards/{}?q=nueva&due=week", board.id))
        .form([("titles[]", "Nueva")])
        .await
        .assert_redirect_to(format!("/boards/{}?q=nueva&due=week", board.id));

    Ok(())
}

#[laravel::test]
async fn changes_made_on_an_open_card_keep_the_filters(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let todo = column(&board).await?;
    let task = card(&todo).await?;
    let step = create!(ChecklistItem::factory() { card: &task, position: 0 }).await?;
    let member = board_user(&board, BoardRole::Member).await?;

    app.post(format!("/checklist-items/{}/completion", step.id))
        .acting_as(&member)
        .from(&format!("/cards/{}?assignee=me", task.id))
        .await
        .assert_redirect_to(format!("/cards/{}?assignee=me", task.id));

    Ok(())
}

#[laravel::test]
async fn filters_are_not_carried_over_from_other_pages(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let todo = column(&board).await?;
    let member = board_user(&board, BoardRole::Member).await?;

    app.post(format!("/columns/{}/cards", todo.id))
        .acting_as(&member)
        .from(&format!("/workspaces/{}?q=nueva", board.workspace_id))
        .form([("titles[]", "Nueva")])
        .await
        .assert_redirect_to(format!("/boards/{}", board.id));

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

async fn column(board: &Board) -> laravel::Result<Column> {
    create!(Column::factory() { board: board, position: 0 }).await
}

async fn card(column: &Column) -> laravel::Result<Card> {
    create!(Card::factory() { column: column }).await
}

#[laravel::test]
async fn each_column_carries_its_total_of_active_cards_while_filtering(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let todo = column(&board).await?;
    create!(Card::factory() { column: &todo, title: "Revisar facturas" }).await?;
    create!(Card::factory() { column: &todo, title: "Otra cosa" }).await?;
    create!(Card::factory() { column: &todo, title: "Facturas viejas", archived_at: laravel::now() }).await?;
    let viewer = board_user(&board, BoardRole::Observer).await?;

    app.get(format!("/boards/{}?q=facturas", board.id))
        .acting_as(&viewer)
        .await
        .assert_inertia()
        .has_count("cards", 1)
        .equals("columns.0.cards_count", 2);

    Ok(())
}

#[laravel::test]
async fn several_members_or_labels_match_any_of_them(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let todo = column(&board).await?;
    let me = board_user(&board, BoardRole::Member).await?;
    let teammate = board_user(&board, BoardRole::Member).await?;
    let urgent = create!(Label::factory() { board: &board }).await?;
    let bug = create!(Label::factory() { board: &board }).await?;
    let mine = card(&todo).await?;
    mine.assignees().attach(&me).await?;
    mine.labels().attach(&urgent).await?;
    let theirs = card(&todo).await?;
    theirs.assignees().attach(&teammate).await?;
    theirs.labels().attach(&bug).await?;
    card(&todo).await?;

    app.get(format!("/boards/{}?assignee=me,{}", board.id, teammate.id))
        .acting_as(&me)
        .await
        .assert_inertia()
        .has_count("cards", 2)
        .equals("filters.assignee", format!("me,{}", teammate.id));

    app.get(format!("/boards/{}?label={},{}", board.id, urgent.id, bug.id))
        .acting_as(&me)
        .await
        .assert_inertia()
        .has_count("cards", 2);

    app.get(format!(
        "/boards/{}?label={}&assignee=me,{}",
        board.id, bug.id, teammate.id
    ))
    .acting_as(&me)
    .await
    .assert_inertia()
    .has_count("cards", 1)
    .equals("cards.0.id", theirs.id);

    Ok(())
}

#[laravel::test]
async fn cards_due_today_and_several_due_ranges(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let todo = column(&board).await?;
    let overdue = create!(Card::factory() {
        column: &todo,
        due_at: laravel::now().start_of_day()?.minus(2.days()),
    })
    .await?;
    let today = create!(Card::factory() {
        column: &todo,
        due_at: laravel::now().start_of_day()?,
    })
    .await?;
    create!(Card::factory() {
        column: &todo,
        due_at: laravel::now().start_of_day()?.plus(3.days()),
    })
    .await?;
    let undated = card(&todo).await?;
    let viewer = board_user(&board, BoardRole::Observer).await?;

    app.get(format!("/boards/{}?due=today", board.id))
        .acting_as(&viewer)
        .await
        .assert_inertia()
        .has_count("cards", 1)
        .equals("cards.0.id", today.id);

    app.get(format!("/boards/{}?due=overdue,none,ayer", board.id))
        .acting_as(&viewer)
        .await
        .assert_inertia()
        .has_count("cards", 2)
        .equals("cards.0.id", overdue.id)
        .equals("cards.1.id", undated.id);

    Ok(())
}
