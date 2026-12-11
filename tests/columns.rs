use app::models::{Board, BoardMembership, BoardRole, Column, Membership, User, Workspace, WorkspaceRole};
use laravel::model::{create, joined};
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_board_page_shows_active_columns_in_position_order(app: Application) -> laravel::Result<()> {
    let (admin, board) = board_with_admin().await?;
    let done = column(&board, "Hecho", 2).await?;
    let todo = column(&board, "Pendiente", 0).await?;
    let doing = column(&board, "En curso", 1).await?;
    let old = create!(Column::factory() {
        board: &board,
        name: "Antigua",
        position: 3,
        archived_at: laravel::now(),
    })
    .await?;

    app.get(format!("/boards/{}", board.id))
        .acting_as(&admin)
        .await
        .assert_inertia()
        .component("boards/Show")
        .has_count("columns", 3)
        .equals("columns.0.id", todo.id)
        .equals("columns.1.id", doing.id)
        .equals("columns.2.id", done.id)
        .has_count("archived_columns", 1)
        .equals("archived_columns.0.id", old.id);

    Ok(())
}

#[laravel::test]
async fn admins_add_columns_at_the_end(app: Application) -> laravel::Result<()> {
    let (admin, board) = board_with_admin().await?;
    column(&board, "Pendiente", 0).await?;
    column(&board, "Hecho", 1).await?;

    app.post(format!("/boards/{}/columns", board.id))
        .acting_as(&admin)
        .form([("name", "Revisión")])
        .await
        .assert_redirect_to(format!("/boards/{}", board.id));

    assert_eq!(names(&board).await?, ["Pendiente", "Hecho", "Revisión"]);

    Ok(())
}

#[laravel::test]
async fn a_column_needs_a_name_and_its_error_stays_on_its_own_form(app: Application) -> laravel::Result<()> {
    let (admin, board) = board_with_admin().await?;

    let todo = column(&board, "Pendiente", 0).await?;

    app.post(format!("/boards/{}/columns", board.id))
        .acting_as(&admin)
        .form([("_form", "new-column"), ("name", "")])
        .await
        .assert_invalid_in("new-column", &["name"]);

    let rename_form = format!("column-{}", todo.id);
    app.put(format!("/columns/{}", todo.id))
        .acting_as(&admin)
        .form([("_form", rename_form.as_str()), ("name", "")])
        .await
        .assert_invalid_in(&rename_form, &["name"]);

    assert_eq!(names(&board).await?, ["Pendiente"]);

    Ok(())
}

#[laravel::test]
async fn admins_rename_columns(app: Application) -> laravel::Result<()> {
    let (admin, board) = board_with_admin().await?;
    let todo = column(&board, "Pendiente", 0).await?;

    app.put(format!("/columns/{}", todo.id))
        .acting_as(&admin)
        .form([("name", "Por hacer")])
        .await
        .assert_redirect_to(format!("/boards/{}", board.id));

    assert_eq!(Column::find_or_fail(todo.id).await?.name, "Por hacer");

    Ok(())
}

#[laravel::test]
async fn admins_move_columns(app: Application) -> laravel::Result<()> {
    let (admin, board) = board_with_admin().await?;
    column(&board, "Pendiente", 0).await?;
    column(&board, "En curso", 1).await?;
    let done = column(&board, "Hecho", 2).await?;

    app.put(format!("/columns/{}/position", done.id))
        .acting_as(&admin)
        .form([("position", "0")])
        .await
        .assert_redirect_to(format!("/boards/{}", board.id));
    assert_eq!(names(&board).await?, ["Hecho", "Pendiente", "En curso"]);

    app.put(format!("/columns/{}/position", done.id))
        .acting_as(&admin)
        .form([("position", "99")])
        .await
        .assert_redirect_to(format!("/boards/{}", board.id));
    assert_eq!(names(&board).await?, ["Pendiente", "En curso", "Hecho"]);

    Ok(())
}

#[laravel::test]
async fn moving_a_column_renumbers_the_active_ones_from_zero(app: Application) -> laravel::Result<()> {
    let (admin, board) = board_with_admin().await?;
    let todo = column(&board, "Pendiente", 5).await?;
    column(&board, "En curso", 9).await?;
    let done = column(&board, "Hecho", 14).await?;
    let old = create!(Column::factory() {
        board: &board,
        name: "Antigua",
        position: 7,
        archived_at: laravel::now(),
    })
    .await?;

    // The board page counts positions from zero, so dropping a column on the
    // middle slot has to leave 0, 1, 2 behind, whatever the old numbers were.
    app.put(format!("/columns/{}/position", done.id))
        .acting_as(&admin)
        .form([("position", "1")])
        .await
        .assert_redirect_to(format!("/boards/{}", board.id));

    assert_eq!(names(&board).await?, ["Pendiente", "Hecho", "En curso"]);
    assert_eq!(positions(&board).await?, [0, 1, 2]);
    assert_eq!(Column::find_or_fail(todo.id).await?.position, 0);
    assert_eq!(Column::find_or_fail(old.id).await?.position, 7);

    Ok(())
}

#[laravel::test]
async fn admins_archive_and_restore_columns(app: Application) -> laravel::Result<()> {
    let (admin, board) = board_with_admin().await?;
    let todo = column(&board, "Pendiente", 0).await?;
    column(&board, "Hecho", 1).await?;

    app.post(format!("/columns/{}/archive", todo.id))
        .acting_as(&admin)
        .await
        .assert_redirect_to(format!("/boards/{}", board.id));
    assert!(Column::find_or_fail(todo.id).await?.archived_at.is_some());
    assert_eq!(names(&board).await?, ["Hecho"]);

    app.delete(format!("/columns/{}/archive", todo.id))
        .acting_as(&admin)
        .await
        .assert_redirect_to(format!("/boards/{}", board.id));
    assert!(Column::find_or_fail(todo.id).await?.archived_at.is_none());
    assert_eq!(names(&board).await?, ["Hecho", "Pendiente"]);

    Ok(())
}

#[laravel::test]
async fn members_and_observers_cannot_change_columns(app: Application) -> laravel::Result<()> {
    let (_admin, board) = board_with_admin().await?;
    let todo = column(&board, "Pendiente", 0).await?;
    let old = create!(Column::factory() {
        board: &board,
        name: "Antigua",
        position: 1,
        archived_at: laravel::now(),
    })
    .await?;

    for role in [BoardRole::Member, BoardRole::Observer] {
        let user = board_user(&board, role).await?;

        app.post(format!("/boards/{}/columns", board.id))
            .acting_as(&user)
            .form([("name", "Nueva")])
            .await
            .assert_forbidden();
        app.put(format!("/columns/{}", todo.id))
            .acting_as(&user)
            .form([("name", "Otro nombre")])
            .await
            .assert_forbidden();
        app.put(format!("/columns/{}/position", todo.id))
            .acting_as(&user)
            .form([("position", "1")])
            .await
            .assert_forbidden();
        app.post(format!("/columns/{}/archive", todo.id))
            .acting_as(&user)
            .await
            .assert_forbidden();
        app.delete(format!("/columns/{}/archive", old.id))
            .acting_as(&user)
            .await
            .assert_forbidden();
    }

    assert_eq!(names(&board).await?, ["Pendiente"]);
    assert!(Column::find_or_fail(old.id).await?.archived_at.is_some());

    Ok(())
}

#[laravel::test]
async fn only_admins_see_archived_columns(app: Application) -> laravel::Result<()> {
    let (_admin, board) = board_with_admin().await?;
    create!(Column::factory() {
        board: &board,
        archived_at: laravel::now(),
    })
    .await?;
    let member = board_user(&board, BoardRole::Member).await?;

    app.get(format!("/boards/{}", board.id))
        .acting_as(&member)
        .await
        .assert_inertia()
        .has_count("archived_columns", 0);

    Ok(())
}

#[laravel::test]
async fn changing_one_boards_columns_leaves_other_boards_alone(app: Application) -> laravel::Result<()> {
    let (admin, board) = board_with_admin().await?;
    let todo = column(&board, "Pendiente", 0).await?;
    column(&board, "Hecho", 1).await?;
    let (_other_admin, other) = board_with_admin().await?;
    let other_todo = column(&other, "Ideas", 0).await?;
    column(&other, "Publicado", 1).await?;

    app.post(format!("/boards/{}/columns", board.id))
        .acting_as(&admin)
        .form([("name", "Revisión")])
        .await;
    app.put(format!("/columns/{}/position", todo.id))
        .acting_as(&admin)
        .form([("position", "2")])
        .await;
    app.post(format!("/columns/{}/archive", todo.id))
        .acting_as(&admin)
        .await;

    assert_eq!(names(&other).await?, ["Ideas", "Publicado"]);

    app.put(format!("/columns/{}", other_todo.id))
        .acting_as(&admin)
        .form([("name", "Hackeado")])
        .await
        .assert_forbidden();
    app.post(format!("/boards/{}/columns", other.id))
        .acting_as(&admin)
        .form([("name", "Intrusa")])
        .await
        .assert_forbidden();

    assert_eq!(names(&other).await?, ["Ideas", "Publicado"]);

    Ok(())
}

async fn board_with_admin() -> laravel::Result<(User, Board)> {
    let admin = User::factory().create().await?;
    let workspace = Workspace::factory().create().await?;
    workspace
        .members()
        .attach((
            &admin,
            joined!(Membership {
                role: WorkspaceRole::Admin
            }),
        ))
        .await?;
    let board = create!(Board::factory() { workspace: &workspace }).await?;
    board
        .members()
        .attach((&admin, joined!(BoardMembership { role: BoardRole::Admin })))
        .await?;

    Ok((admin, board))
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

async fn column(board: &Board, name: &str, position: i32) -> laravel::Result<Column> {
    create!(Column::factory() {
        board: board,
        name,
        position,
    })
    .await
}

async fn positions(board: &Board) -> laravel::Result<Vec<i32>> {
    let columns = board
        .columns()
        .filter(Column::is_active())
        .order_by(Column::position)
        .order_by(Column::id)
        .get()
        .await?;

    Ok(columns.iter().map(|column| column.position).collect())
}

async fn names(board: &Board) -> laravel::Result<Vec<String>> {
    let columns = board
        .columns()
        .filter(Column::is_active())
        .order_by(Column::position)
        .order_by(Column::id)
        .get()
        .await?;

    Ok(columns.into_iter().map(|column| column.name).collect())
}
