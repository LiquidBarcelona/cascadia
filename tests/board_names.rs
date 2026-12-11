use app::models::{Board, BoardMembership, BoardRole, Membership, User, Workspace, WorkspaceRole};
use laravel::model::{create, joined};
use laravel::testing::prelude::*;

#[laravel::test]
async fn board_admins_rename_their_board(app: Application) -> laravel::Result<()> {
    let board = create!(Board::factory() { name: "Marketing" }).await?;
    let admin = board_user(&board, BoardRole::Admin).await?;

    app.put(format!("/boards/{}/name", board.id))
        .acting_as(&admin)
        .form([("name", "Marketing 2027")])
        .await
        .assert_redirect_to(format!("/boards/{}", board.id));

    assert_eq!(Board::find_or_fail(board.id).await?.name, "Marketing 2027");

    Ok(())
}

#[laravel::test]
async fn a_board_name_cannot_be_empty(app: Application) -> laravel::Result<()> {
    let board = create!(Board::factory() { name: "Marketing" }).await?;
    let admin = board_user(&board, BoardRole::Admin).await?;

    app.put(format!("/boards/{}/name", board.id))
        .acting_as(&admin)
        .form([("_form", "board-name"), ("name", "")])
        .await
        .assert_invalid_in("board-name", &["name"]);

    assert_eq!(Board::find_or_fail(board.id).await?.name, "Marketing");

    Ok(())
}

#[laravel::test]
async fn only_board_admins_rename_the_board(app: Application) -> laravel::Result<()> {
    let board = create!(Board::factory() { name: "Marketing" }).await?;
    let member = board_user(&board, BoardRole::Member).await?;

    app.put(format!("/boards/{}/name", board.id))
        .acting_as(&member)
        .form([("name", "Otro")])
        .await
        .assert_forbidden();

    assert_eq!(Board::find_or_fail(board.id).await?.name, "Marketing");

    Ok(())
}

#[laravel::test]
async fn the_board_page_carries_its_members_and_the_users_favourite(app: Application) -> laravel::Result<()> {
    let board = create!(Board::factory() { name: "Marketing" }).await?;
    let admin = board_user(&board, BoardRole::Admin).await?;
    board_user(&board, BoardRole::Observer).await?;

    app.get(format!("/boards/{}", board.id))
        .acting_as(&admin)
        .await
        .assert_inertia()
        .equals("favourite", false)
        .has_count("members", 2);

    app.post(format!("/boards/{}/favourite", board.id))
        .acting_as(&admin)
        .await
        .assert_redirect();

    app.get(format!("/boards/{}", board.id))
        .acting_as(&admin)
        .await
        .assert_inertia()
        .equals("favourite", true);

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
