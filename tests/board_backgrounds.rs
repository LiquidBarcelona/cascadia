use app::events::BoardUpdated;
use app::models::{Board, BoardBackground, BoardMembership, BoardRole, Membership, User, Workspace, WorkspaceRole};
use laravel::broadcast;
use laravel::model::{create, joined};
use laravel::testing::prelude::*;

#[laravel::test]
async fn a_new_board_has_the_neutral_background(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let admin = board_user(&board, BoardRole::Admin).await?;

    assert_eq!(board.background, BoardBackground::Neutral);
    app.get(format!("/boards/{}", board.id))
        .acting_as(&admin)
        .await
        .assert_inertia()
        .equals("board.background", "neutral");

    Ok(())
}

#[laravel::test]
async fn board_admins_change_the_background(app: Application) -> laravel::Result<()> {
    let broadcasts = broadcast::fake();
    let board = Board::factory().create().await?;
    let admin = board_user(&board, BoardRole::Admin).await?;

    app.put(format!("/boards/{}/background", board.id))
        .acting_as(&admin)
        .header("Referer", format!("/boards/{}", board.id))
        .form([("background", "ocean")])
        .await
        .assert_redirect_to(format!("/boards/{}", board.id));

    assert_eq!(Board::find_or_fail(board.id).await?.background, BoardBackground::Ocean);
    let channel = format!("private-boards.{}", board.id);
    broadcasts.assert_broadcasted_where::<BoardUpdated>(|event| event.channels == [channel.as_str()]);

    Ok(())
}

#[laravel::test]
async fn only_backgrounds_from_the_set_are_accepted(app: Application) -> laravel::Result<()> {
    let broadcasts = broadcast::fake();
    let board = create!(Board::factory() { background: BoardBackground::Green }).await?;
    let admin = board_user(&board, BoardRole::Admin).await?;

    app.put(format!("/boards/{}/background", board.id))
        .acting_as(&admin)
        .form([("background", "url(https://example.com/cat.png)")])
        .await
        .assert_invalid(&["background"]);

    assert_eq!(Board::find_or_fail(board.id).await?.background, BoardBackground::Green);
    broadcasts.assert_nothing_broadcasted();

    Ok(())
}

#[laravel::test]
async fn only_board_admins_change_the_background(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;

    app.put(format!("/boards/{}/background", board.id))
        .acting_as(&member)
        .form([("background", "red")])
        .await
        .assert_forbidden();

    assert_eq!(
        Board::find_or_fail(board.id).await?.background,
        BoardBackground::Neutral
    );

    Ok(())
}

#[laravel::test]
async fn the_workspace_page_shows_each_boards_background(app: Application) -> laravel::Result<()> {
    let board = create!(Board::factory() { background: BoardBackground::Dusk }).await?;
    let member = board_user(&board, BoardRole::Member).await?;

    app.get(format!("/workspaces/{}", board.workspace_id))
        .acting_as(&member)
        .await
        .assert_inertia()
        .equals("boards.0.background", "dusk");

    Ok(())
}

#[laravel::test]
async fn copying_a_board_copies_its_background(app: Application) -> laravel::Result<()> {
    let source = create!(Board::factory() { background: BoardBackground::Peach }).await?;
    let user = board_user(&source, BoardRole::Member).await?;

    app.post(format!("/workspaces/{}/boards", source.workspace_id))
        .acting_as(&user)
        .form([
            ("name", "Copia"),
            ("visibility", "workspace"),
            ("source_board_id", &source.id.to_string()),
        ])
        .await
        .assert_redirect();

    let copy = Board::first_where(Board::name.eq("Copia"))
        .await?
        .expect("the board was created");
    assert_eq!(copy.background, BoardBackground::Peach);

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
