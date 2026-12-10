use app::models::{Board, BoardMembership, BoardRole, BoardVisibility, Membership, User, Workspace, WorkspaceRole};
use laravel::model::{create, joined, update};
use laravel::testing::prelude::*;

#[laravel::test]
async fn workspace_members_can_create_a_board_and_become_its_admin(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let workspace = workspace_with_member(&user).await?;

    let response = app
        .post(format!("/workspaces/{}/boards", workspace.id))
        .acting_as(&user)
        .form([("name", "Lanzamiento web"), ("visibility", "private")])
        .await;

    let board = Board::first_where(Board::name.eq("Lanzamiento web"))
        .await?
        .expect("the board was created");

    assert_eq!(board.workspace_id, workspace.id);
    assert_eq!(board.visibility, BoardVisibility::Private);
    assert_eq!(board.archived_at, None);
    response.assert_redirect_to(format!("/boards/{}", board.id));

    let membership = board
        .members()
        .joined()
        .find(user.id)
        .await?
        .expect("the creator is a member");
    assert_eq!(membership.join.role, BoardRole::Admin);

    Ok(())
}

#[laravel::test]
async fn a_board_needs_a_name_and_a_valid_visibility(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let workspace = workspace_with_member(&user).await?;

    app.post(format!("/workspaces/{}/boards", workspace.id))
        .acting_as(&user)
        .form([("name", ""), ("visibility", "public")])
        .await
        .assert_invalid(&["name", "visibility"]);

    assert_eq!(Board::query().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn outsiders_cannot_create_boards_in_a_workspace(app: Application) -> laravel::Result<()> {
    let outsider = User::factory().create().await?;
    let workspace = Workspace::factory().create().await?;

    app.post(format!("/workspaces/{}/boards", workspace.id))
        .acting_as(&outsider)
        .form([("name", "Intruso"), ("visibility", "workspace")])
        .await
        .assert_forbidden();

    assert_eq!(Board::query().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn the_create_board_page_renders_for_members(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let workspace = workspace_with_member(&user).await?;

    app.get(format!("/workspaces/{}/boards/create", workspace.id))
        .acting_as(&user)
        .await
        .assert_inertia()
        .component("workspaces/boards/Create")
        .equals("workspace.id", workspace.id);

    Ok(())
}

#[laravel::test]
async fn the_new_board_opens_on_its_own_page(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let workspace = workspace_with_member(&user).await?;

    app.post(format!("/workspaces/{}/boards", workspace.id))
        .acting_as(&user)
        .form([("name", "Vacío"), ("visibility", "workspace")])
        .await;
    let board = Board::first_where(Board::name.eq("Vacío"))
        .await?
        .expect("the board was created");

    app.get(format!("/boards/{}", board.id))
        .acting_as(&user)
        .await
        .assert_inertia()
        .component("boards/Show")
        .equals("board.name", "Vacío")
        .equals("workspace.id", workspace.id);

    Ok(())
}

#[laravel::test]
async fn the_workspace_page_lists_member_boards_and_workspace_boards(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let workspace = workspace_with_member(&user).await?;
    let private_mine = board_in(&workspace, "A privado mío", BoardVisibility::Private).await?;
    add_board_member(&private_mine, &user, BoardRole::Observer).await?;
    let shared = board_in(&workspace, "B del espacio", BoardVisibility::Workspace).await?;
    board_in(&workspace, "C privado ajeno", BoardVisibility::Private).await?;
    let mut archived = board_in(&workspace, "D archivado", BoardVisibility::Workspace).await?;
    update!(archived {
        archived_at: laravel::now()
    })
    .await?;
    let other_workspace = Workspace::factory().create().await?;
    board_in(&other_workspace, "E de otro espacio", BoardVisibility::Workspace).await?;

    app.get(format!("/workspaces/{}", workspace.id))
        .acting_as(&user)
        .await
        .assert_inertia()
        .component("workspaces/Show")
        .has_count("boards", 2)
        .equals("boards.0.id", private_mine.id)
        .equals("boards.1.id", shared.id);

    Ok(())
}

#[laravel::test]
async fn private_boards_are_invisible_to_non_members(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let workspace = workspace_with_member(&user).await?;
    let private = board_in(&workspace, "Secreto", BoardVisibility::Private).await?;

    app.get(format!("/boards/{}", private.id))
        .acting_as(&user)
        .await
        .assert_forbidden();

    Ok(())
}

#[laravel::test]
async fn board_members_can_see_their_private_board(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let workspace = workspace_with_member(&user).await?;
    let private = board_in(&workspace, "Secreto", BoardVisibility::Private).await?;
    add_board_member(&private, &user, BoardRole::Member).await?;

    app.get(format!("/boards/{}", private.id))
        .acting_as(&user)
        .await
        .assert_inertia()
        .component("boards/Show");

    Ok(())
}

#[laravel::test]
async fn workspace_boards_are_invisible_outside_the_workspace(app: Application) -> laravel::Result<()> {
    let outsider = User::factory().create().await?;
    let workspace = Workspace::factory().create().await?;
    let shared = board_in(&workspace, "Del espacio", BoardVisibility::Workspace).await?;

    app.get(format!("/boards/{}", shared.id))
        .acting_as(&outsider)
        .await
        .assert_forbidden();

    Ok(())
}

#[laravel::test]
async fn board_members_outside_the_workspace_lose_access(app: Application) -> laravel::Result<()> {
    let former_member = User::factory().create().await?;
    let workspace = Workspace::factory().create().await?;
    let private = board_in(&workspace, "Secreto", BoardVisibility::Private).await?;
    add_board_member(&private, &former_member, BoardRole::Admin).await?;

    app.get(format!("/boards/{}", private.id))
        .acting_as(&former_member)
        .await
        .assert_forbidden();

    Ok(())
}

async fn workspace_with_member(user: &User) -> laravel::Result<Workspace> {
    let workspace = Workspace::factory().create().await?;
    workspace
        .members()
        .attach((
            user,
            joined!(Membership {
                role: WorkspaceRole::Member
            }),
        ))
        .await?;

    Ok(workspace)
}

async fn board_in(workspace: &Workspace, name: &str, visibility: BoardVisibility) -> laravel::Result<Board> {
    create!(Board::factory() {
        workspace,
        name,
        visibility,
    })
    .await
}

async fn add_board_member(board: &Board, user: &User, role: BoardRole) -> laravel::Result<()> {
    board.members().attach((user, joined!(BoardMembership { role }))).await
}
