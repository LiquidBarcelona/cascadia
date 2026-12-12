use app::models::{Board, BoardVisibility, Card, Column, Membership, User, Workspace, WorkspaceRole};
use laravel::model::{create, joined, update};
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_home_page_lists_favourite_boards(app: Application) -> laravel::Result<()> {
    let workspace = Workspace::factory().create().await?;
    let me = member(&workspace).await?;
    board_in(&workspace, "Ventas").await?;
    let favourite = board_in(&workspace, "Diseño").await?;
    let mut archived = board_in(&workspace, "Viejo").await?;
    for board in [&favourite, &archived] {
        app.post(format!("/boards/{}/favourite", board.id))
            .acting_as(&me)
            .await
            .assert_redirect();
    }
    update!(archived {
        archived_at: Some(laravel::now().timestamp())
    })
    .await?;

    app.get("/")
        .acting_as(&me)
        .await
        .assert_inertia()
        .has_count("favourites", 1)
        .equals("favourites.0.id", favourite.id)
        .equals("favourites.0.favourite", true)
        .equals("favourites.0.workspace.name", workspace.name.as_str());

    Ok(())
}

#[laravel::test]
async fn the_home_page_lists_the_boards_opened_last_newest_first(app: Application) -> laravel::Result<()> {
    let workspace = Workspace::factory().create().await?;
    let me = member(&workspace).await?;
    let other = member(&workspace).await?;
    let first = board_in(&workspace, "Primero").await?;
    let second = board_in(&workspace, "Segundo").await?;
    board_in(&workspace, "Nunca abierto").await?;

    for board in [&first, &second, &first] {
        app.get(format!("/boards/{}", board.id))
            .acting_as(&me)
            .await
            .assert_ok();
    }

    app.get("/")
        .acting_as(&me)
        .await
        .assert_inertia()
        .has_count("recent", 2)
        .equals("recent.0.id", first.id)
        .equals("recent.1.id", second.id)
        .equals("recent.1.favourite", false);

    app.get("/")
        .acting_as(&other)
        .await
        .assert_inertia()
        .has_count("recent", 0);

    Ok(())
}

#[laravel::test]
async fn opening_a_card_counts_as_opening_its_board(app: Application) -> laravel::Result<()> {
    let workspace = Workspace::factory().create().await?;
    let me = member(&workspace).await?;
    let board = board_in(&workspace, "Tablero").await?;
    let column = create!(Column::factory() { board: &board }).await?;
    let card = create!(Card::factory() { column: &column }).await?;

    app.get(format!("/cards/{}", card.id)).acting_as(&me).await.assert_ok();

    app.get("/")
        .acting_as(&me)
        .await
        .assert_inertia()
        .equals("recent.0.id", board.id);

    Ok(())
}

#[laravel::test]
async fn recent_boards_leave_out_boards_the_user_can_no_longer_see(app: Application) -> laravel::Result<()> {
    let workspace = Workspace::factory().create().await?;
    let me = member(&workspace).await?;
    let mut board = board_in(&workspace, "Tablero").await?;
    app.get(format!("/boards/{}", board.id))
        .acting_as(&me)
        .await
        .assert_ok();

    update!(board {
        visibility: BoardVisibility::Private
    })
    .await?;

    app.get("/")
        .acting_as(&me)
        .await
        .assert_inertia()
        .has_count("recent", 0);

    Ok(())
}

#[laravel::test]
async fn the_home_page_lists_each_workspace_with_its_visible_boards(app: Application) -> laravel::Result<()> {
    let workspace = Workspace::factory().create().await?;
    let me = member(&workspace).await?;
    let b = board_in(&workspace, "B").await?;
    let a = board_in(&workspace, "A").await?;
    create!(Board::factory() {
        workspace: &workspace,
        name: "Privado",
        visibility: BoardVisibility::Private,
    })
    .await?;
    app.post(format!("/boards/{}/favourite", b.id))
        .acting_as(&me)
        .await
        .assert_redirect();

    app.get("/")
        .acting_as(&me)
        .await
        .assert_inertia()
        .has_count("workspaces", 1)
        .equals("workspaces.0.id", workspace.id)
        .has_count("workspaces.0.boards", 2)
        .equals("workspaces.0.boards.0.id", a.id)
        .equals("workspaces.0.boards.1.id", b.id)
        .equals("workspaces.0.boards.1.favourite", true);

    Ok(())
}

async fn member(workspace: &Workspace) -> laravel::Result<User> {
    let user = User::factory().create().await?;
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

async fn board_in(workspace: &Workspace, name: &str) -> laravel::Result<Board> {
    create!(Board::factory() {
        workspace,
        name,
        visibility: BoardVisibility::Workspace,
    })
    .await
}
