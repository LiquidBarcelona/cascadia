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
            .form([("titles[]", title)])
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
async fn several_titles_become_cards_in_their_order(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let todo = column(&board, 0).await?;
    card(&todo, 0).await?;
    let member = board_user(&board, BoardRole::Member).await?;

    app.post(format!("/columns/{}/cards", todo.id))
        .acting_as(&member)
        .form([("titles[]", "Uno"), ("titles[]", "Dos"), ("titles[]", "Tres")])
        .await
        .assert_redirect_to(format!("/boards/{}", board.id));

    let cards = todo.cards().order_by(Card::position).get().await?;
    let titles: Vec<&str> = cards.iter().skip(1).map(|card| card.title.as_str()).collect();
    assert_eq!(titles, ["Uno", "Dos", "Tres"]);
    let positions: Vec<i32> = cards.iter().map(|card| card.position).collect();
    assert_eq!(positions, [0, 1, 2, 3]);

    Ok(())
}

#[laravel::test]
async fn cards_are_inserted_at_the_given_position_in_their_order(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let todo = column(&board, 0).await?;
    let old = card(&todo, 0).await?;
    let archived = create!(Card::factory() {
        column: &todo,
        position: 1,
        archived_at: laravel::now(),
    })
    .await?;
    let member = board_user(&board, BoardRole::Member).await?;

    app.post(format!("/columns/{}/cards", todo.id))
        .acting_as(&member)
        .form([("titles[]", "Uno"), ("titles[]", "Dos"), ("position", "0")])
        .await
        .assert_redirect_to(format!("/boards/{}", board.id));

    let cards = todo
        .cards()
        .filter(Card::is_active())
        .order_by(Card::position)
        .get()
        .await?;
    let titles: Vec<&str> = cards.iter().map(|card| card.title.as_str()).collect();
    assert_eq!(titles, ["Uno", "Dos", old.title.as_str()]);
    let positions: Vec<i32> = cards.iter().map(|card| card.position).collect();
    assert_eq!(positions, [0, 1, 2]);
    assert_eq!(Card::find_or_fail(archived.id).await?.position, 1);

    app.post(format!("/columns/{}/cards", todo.id))
        .acting_as(&member)
        .form([("titles[]", "Tres"), ("position", "2")])
        .await
        .assert_redirect_to(format!("/boards/{}", board.id));

    let cards = todo
        .cards()
        .filter(Card::is_active())
        .order_by(Card::position)
        .get()
        .await?;
    let titles: Vec<&str> = cards.iter().map(|card| card.title.as_str()).collect();
    assert_eq!(titles, ["Uno", "Dos", "Tres", old.title.as_str()]);

    Ok(())
}

#[laravel::test]
async fn a_request_without_titles_creates_nothing(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let todo = column(&board, 0).await?;
    let member = board_user(&board, BoardRole::Member).await?;

    app.post(format!("/columns/{}/cards", todo.id))
        .acting_as(&member)
        .form([("position", "0")])
        .await
        .assert_invalid(&["titles"]);

    assert_eq!(todo.cards().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn one_bad_title_or_too_many_titles_create_nothing(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let todo = column(&board, 0).await?;
    let member = board_user(&board, BoardRole::Member).await?;

    let long = "x".repeat(256);
    app.post(format!("/columns/{}/cards", todo.id))
        .acting_as(&member)
        .form([("titles[]", "Buena"), ("titles[]", long.as_str())])
        .await
        .assert_invalid(&["titles.1"]);

    let many: Vec<(&str, String)> = (0..51).map(|n| ("titles[]", format!("Tarjeta {n}"))).collect();
    app.post(format!("/columns/{}/cards", todo.id))
        .acting_as(&member)
        .form(many)
        .await
        .assert_invalid(&["titles"]);

    assert_eq!(todo.cards().count().await?, 0);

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
        .form([("_form", form.as_str()), ("titles[]", "")])
        .await
        .assert_invalid_in(&form, &["titles.0"]);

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
        .form([("titles[]", "Tarde")])
        .await
        .assert_invalid(&["titles"]);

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
        .form([("titles[]", "Nueva")])
        .await
        .assert_forbidden();
    app.put(format!("/cards/{}/title", task.id))
        .acting_as(&observer)
        .form([("title", "Cambiada")])
        .await
        .assert_forbidden();
    app.put(format!("/cards/{}/description", task.id))
        .acting_as(&observer)
        .form([("description", "Algo")])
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
async fn members_rename_a_card_in_place(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let task = card(&column(&board, 0).await?, 0).await?;
    let member = board_user(&board, BoardRole::Member).await?;

    app.get(format!("/cards/{}", task.id))
        .acting_as(&member)
        .await
        .assert_inertia()
        .equals("card.id", task.id)
        .equals("card.column.name", Column::find_or_fail(task.column_id).await?.name)
        .equals("can_manage_cards", true);

    app.put(format!("/cards/{}/title", task.id))
        .acting_as(&member)
        .header("Referer", format!("/cards/{}", task.id))
        .form([("title", "Preparar la demo")])
        .await
        .assert_redirect_to(format!("/cards/{}", task.id));

    let edited = Card::find_or_fail(task.id).await?;
    assert_eq!(edited.title, "Preparar la demo");
    assert_eq!(edited.description, task.description);

    app.put(format!("/cards/{}/title", task.id))
        .acting_as(&member)
        .form([("_form", "card-title"), ("title", "")])
        .await
        .assert_invalid_in("card-title", &["title"]);

    Ok(())
}

#[laravel::test]
async fn members_edit_the_description_of_a_card(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let task = card(&column(&board, 0).await?, 0).await?;
    let member = board_user(&board, BoardRole::Member).await?;

    app.put(format!("/cards/{}/description", task.id))
        .acting_as(&member)
        .form([("description", "## Con datos\n\n- de ejemplo")])
        .await
        .assert_redirect_to(format!("/cards/{}", task.id));

    let edited = Card::find_or_fail(task.id).await?;
    assert_eq!(edited.description.as_deref(), Some("## Con datos\n\n- de ejemplo"));
    assert_eq!(edited.title, task.title);

    app.put(format!("/cards/{}/description", task.id))
        .acting_as(&member)
        .form([("description", "")])
        .await
        .assert_redirect_to(format!("/cards/{}", task.id));

    assert!(Card::find_or_fail(task.id).await?.description.is_none());

    Ok(())
}

#[laravel::test]
async fn members_move_cards_to_another_column(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let todo = column(&board, 0).await?;
    let done = column(&board, 1).await?;
    let a = card(&todo, 0).await?;
    let b = card(&todo, 1).await?;
    let c = card(&todo, 2).await?;
    let x = card(&done, 0).await?;
    let y = card(&done, 1).await?;
    let member = board_user(&board, BoardRole::Member).await?;

    app.put(format!("/cards/{}/position", b.id))
        .acting_as(&member)
        .header("Referer", format!("/boards/{}", board.id))
        .form([("column_id", done.id.to_string()), ("position", "1".to_string())])
        .await
        .assert_redirect_to(format!("/boards/{}", board.id));

    assert_eq!(order(&todo).await?, [(a.id, 0), (c.id, 1)]);
    assert_eq!(order(&done).await?, [(x.id, 0), (b.id, 1), (y.id, 2)]);

    app.put(format!("/cards/{}/position", a.id))
        .acting_as(&member)
        .header("Referer", format!("/cards/{}", a.id))
        .form([("column_id", done.id.to_string()), ("position", "99".to_string())])
        .await
        .assert_redirect_to(format!("/cards/{}", a.id));

    assert_eq!(order(&todo).await?, [(c.id, 0)]);
    assert_eq!(order(&done).await?, [(x.id, 0), (b.id, 1), (y.id, 2), (a.id, 3)]);

    Ok(())
}

#[laravel::test]
async fn members_reorder_cards_inside_a_column(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let todo = column(&board, 0).await?;
    let a = card(&todo, 0).await?;
    let b = card(&todo, 1).await?;
    let c = card(&todo, 2).await?;
    let member = board_user(&board, BoardRole::Member).await?;

    app.put(format!("/cards/{}/position", c.id))
        .acting_as(&member)
        .header("Referer", format!("/boards/{}", board.id))
        .form([("column_id", todo.id.to_string()), ("position", "0".to_string())])
        .await
        .assert_redirect_to(format!("/boards/{}", board.id));
    assert_eq!(order(&todo).await?, [(c.id, 0), (a.id, 1), (b.id, 2)]);

    app.put(format!("/cards/{}/position", c.id))
        .acting_as(&member)
        .header("Referer", format!("/boards/{}", board.id))
        .form([("column_id", todo.id.to_string()), ("position", "2".to_string())])
        .await
        .assert_redirect_to(format!("/boards/{}", board.id));
    assert_eq!(order(&todo).await?, [(a.id, 0), (b.id, 1), (c.id, 2)]);

    Ok(())
}

#[laravel::test]
async fn cards_only_move_to_active_columns_of_the_same_board(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let todo = column(&board, 0).await?;
    let task = card(&todo, 0).await?;
    let old = create!(Column::factory() {
        board: &board,
        position: 1,
        archived_at: laravel::now(),
    })
    .await?;
    let elsewhere = column(&Board::factory().create().await?, 0).await?;
    let member = board_user(&board, BoardRole::Member).await?;

    for target in [&old, &elsewhere] {
        app.put(format!("/cards/{}/position", task.id))
            .acting_as(&member)
            .form([("column_id", target.id.to_string()), ("position", "0".to_string())])
            .await
            .assert_invalid(&["column_id"]);
    }

    assert_eq!(Card::find_or_fail(task.id).await?.column_id, todo.id);

    Ok(())
}

#[laravel::test]
async fn archived_cards_cannot_be_moved(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let todo = column(&board, 0).await?;
    let done = column(&board, 1).await?;
    let task = create!(Card::factory() {
        column: &todo,
        position: 0,
        archived_at: laravel::now(),
    })
    .await?;
    let member = board_user(&board, BoardRole::Member).await?;

    app.put(format!("/cards/{}/position", task.id))
        .acting_as(&member)
        .form([("column_id", done.id.to_string()), ("position", "0".to_string())])
        .await
        .assert_invalid(&["position"]);

    assert_eq!(Card::find_or_fail(task.id).await?.column_id, todo.id);

    Ok(())
}

#[laravel::test]
async fn observers_cannot_move_cards(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let todo = column(&board, 0).await?;
    let done = column(&board, 1).await?;
    let task = card(&todo, 0).await?;
    let observer = board_user(&board, BoardRole::Observer).await?;

    app.put(format!("/cards/{}/position", task.id))
        .acting_as(&observer)
        .form([("column_id", done.id.to_string()), ("position", "0".to_string())])
        .await
        .assert_forbidden();

    assert_eq!(Card::find_or_fail(task.id).await?.column_id, todo.id);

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

async fn order(column: &Column) -> laravel::Result<Vec<(u64, i32)>> {
    let cards = column
        .cards()
        .filter(Card::is_active())
        .order_by(Card::position)
        .get()
        .await?;

    Ok(cards.iter().map(|card| (card.id, card.position)).collect())
}
