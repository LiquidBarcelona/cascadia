use app::models::{Board, BoardMembership, BoardRole, Card, Column, Membership, User, Workspace, WorkspaceRole};
use laravel::model::{create, joined};
use laravel::testing::prelude::*;

#[laravel::test]
async fn members_add_cards_at_the_bottom_of_a_column(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let todo = column(&board, 0).await?;
    let member = board_user(&board, BoardRole::Member).await?;

    for title in ["Primera", "Segunda"] {
        app.post(format!("/columns/{}/cards", todo.id))
            .acting_as(&member)
            .form([("title", title)])
            .await
            .assert_redirect_to(format!("/boards/{}", board.id));
    }

    let cards = todo.cards().order_by(Card::position).get().await?;
    let titles: Vec<&str> = cards.iter().map(|card| card.title.as_str()).collect();
    assert_eq!(titles, ["Primera", "Segunda"]);
    assert_eq!(cards[0].creator_id, member.id);
    assert!(cards[0].description.is_none());

    Ok(())
}

#[laravel::test]
async fn a_card_needs_a_title_and_its_error_stays_on_its_column_form(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let todo = column(&board, 0).await?;
    let member = board_user(&board, BoardRole::Member).await?;

    let form = format!("new-card-{}", todo.id);
    app.post(format!("/columns/{}/cards", todo.id))
        .acting_as(&member)
        .form([("_form", form.as_str()), ("title", "")])
        .await
        .assert_invalid_in(&form, &["title"]);

    assert_eq!(todo.cards().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn cards_cannot_be_added_to_archived_columns(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let old = create!(Column::factory() {
        board: &board,
        archived_at: laravel::now(),
    })
    .await?;
    let member = board_user(&board, BoardRole::Member).await?;

    app.post(format!("/columns/{}/cards", old.id))
        .acting_as(&member)
        .form([("title", "Tarde")])
        .await
        .assert_invalid(&["title"]);

    assert_eq!(old.cards().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn the_board_page_lists_active_cards_in_position_order(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let todo = column(&board, 0).await?;
    let second = card(&todo, 1).await?;
    let first = card(&todo, 0).await?;
    create!(Card::factory() {
        column: &todo,
        position: 2,
        archived_at: laravel::now(),
    })
    .await?;
    let other_board_column = column(&Board::factory().create().await?, 0).await?;
    card(&other_board_column, 0).await?;
    let observer = board_user(&board, BoardRole::Observer).await?;

    app.get(format!("/boards/{}", board.id))
        .acting_as(&observer)
        .await
        .assert_inertia()
        .component("boards/Show")
        .equals("can_manage_cards", false)
        .has_count("cards", 2)
        .equals("cards.0.id", first.id)
        .equals("cards.1.id", second.id);

    Ok(())
}

#[laravel::test]
async fn observers_open_cards_but_cannot_create_or_edit_them(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let todo = column(&board, 0).await?;
    let task = card(&todo, 0).await?;
    let observer = board_user(&board, BoardRole::Observer).await?;

    app.get(format!("/cards/{}", task.id))
        .acting_as(&observer)
        .await
        .assert_inertia()
        .component("boards/Show")
        .equals("card.id", task.id)
        .equals("can_manage_cards", false);

    app.post(format!("/columns/{}/cards", todo.id))
        .acting_as(&observer)
        .form([("title", "Nueva")])
        .await
        .assert_forbidden();
    app.put(format!("/cards/{}", task.id))
        .acting_as(&observer)
        .form([("title", "Cambiada"), ("description", "Algo")])
        .await
        .assert_forbidden();

    assert_eq!(todo.cards().count().await?, 1);
    assert_eq!(Card::find_or_fail(task.id).await?.title, task.title);

    Ok(())
}

#[laravel::test]
async fn people_who_cannot_see_the_board_cannot_open_its_cards(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let task = card(&column(&board, 0).await?, 0).await?;
    let stranger = User::factory().create().await?;

    app.get(format!("/cards/{}", task.id))
        .acting_as(&stranger)
        .await
        .assert_forbidden();

    Ok(())
}

#[laravel::test]
async fn members_edit_the_title_and_description_of_a_card(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let task = card(&column(&board, 0).await?, 0).await?;
    let member = board_user(&board, BoardRole::Member).await?;

    app.get(format!("/cards/{}", task.id))
        .acting_as(&member)
        .await
        .assert_inertia()
        .equals("card.id", task.id)
        .equals("can_manage_cards", true);

    app.put(format!("/cards/{}", task.id))
        .acting_as(&member)
        .form([("title", "Preparar la demo"), ("description", "Con datos de ejemplo.")])
        .await
        .assert_redirect_to(format!("/cards/{}", task.id));

    let edited = Card::find_or_fail(task.id).await?;
    assert_eq!(edited.title, "Preparar la demo");
    assert_eq!(edited.description.as_deref(), Some("Con datos de ejemplo."));

    app.put(format!("/cards/{}", task.id))
        .acting_as(&member)
        .form([("title", "Preparar la demo"), ("description", "")])
        .await
        .assert_redirect_to(format!("/cards/{}", task.id));

    assert!(Card::find_or_fail(task.id).await?.description.is_none());

    app.put(format!("/cards/{}", task.id))
        .acting_as(&member)
        .form([("title", ""), ("description", "")])
        .await
        .assert_invalid(&["title"]);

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

async fn column(board: &Board, position: i32) -> laravel::Result<Column> {
    create!(Column::factory() { board: board, position }).await
}

async fn card(column: &Column, position: i32) -> laravel::Result<Card> {
    create!(Card::factory() { column: column, position }).await
}
