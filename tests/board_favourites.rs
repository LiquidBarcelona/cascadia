use app::models::{Board, BoardVisibility, Membership, User, Workspace, WorkspaceRole};
use laravel::model::{create, joined};
use laravel::testing::prelude::*;

#[laravel::test]
async fn favourites_are_per_user_and_listed_first(app: Application) -> laravel::Result<()> {
    let workspace = Workspace::factory().create().await?;
    let me = member(&workspace).await?;
    let other = member(&workspace).await?;
    let a = board_in(&workspace, "A").await?;
    let b = board_in(&workspace, "B").await?;
    let c = board_in(&workspace, "C").await?;

    app.post(format!("/boards/{}/favourite", c.id))
        .acting_as(&me)
        .await
        .assert_redirect();
    app.post(format!("/boards/{}/favourite", c.id))
        .acting_as(&me)
        .await
        .assert_redirect();

    app.get(format!("/workspaces/{}", workspace.id))
        .acting_as(&me)
        .await
        .assert_inertia()
        .equals("boards.0.id", c.id)
        .equals("boards.0.favourite", true)
        .equals("boards.1.id", a.id)
        .equals("boards.1.favourite", false)
        .equals("boards.2.id", b.id);

    app.get(format!("/workspaces/{}", workspace.id))
        .acting_as(&other)
        .await
        .assert_inertia()
        .equals("boards.0.id", a.id)
        .equals("boards.2.favourite", false);

    app.delete(format!("/boards/{}/favourite", c.id))
        .acting_as(&me)
        .await
        .assert_redirect();
    app.get(format!("/workspaces/{}", workspace.id))
        .acting_as(&me)
        .await
        .assert_inertia()
        .equals("boards.0.id", a.id)
        .equals("boards.2.favourite", false);

    Ok(())
}

#[laravel::test]
async fn users_cannot_favourite_boards_they_cannot_see(app: Application) -> laravel::Result<()> {
    let workspace = Workspace::factory().create().await?;
    let outsider = User::factory().create().await?;
    let board = board_in(&workspace, "A").await?;

    app.post(format!("/boards/{}/favourite", board.id))
        .acting_as(&outsider)
        .await
        .assert_forbidden();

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
