use app::models::{
    Board, BoardMembership, BoardRole, BoardVisibility, Card, Column, Label, LabelColour, Membership, User, Workspace,
    WorkspaceRole,
};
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
        .form([("name", "Vacío"), ("visibility", "workspace"), ("source_board_id", "")])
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

#[laravel::test]
async fn a_board_copies_the_active_columns_and_labels_of_an_existing_board(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let workspace = workspace_with_member(&user).await?;
    let source = board_in(&workspace, "Plantilla", BoardVisibility::Workspace).await?;
    let done = create!(Column::factory() { board: &source, name: "Hecho", position: 0 }).await?;
    create!(Column::factory() { board: &source, name: "Por hacer", position: 1 }).await?;
    create!(Column::factory() { board: &source, name: "Vieja", position: 2, archived_at: laravel::now() }).await?;
    create!(Column::factory() { board: &source, name: "En curso", position: 3 }).await?;
    create!(Label::factory() { board: &source, name: "Urgente", colour: LabelColour::Red }).await?;
    create!(Card::factory() { column: &done }).await?;

    let response = app
        .post(format!("/workspaces/{}/boards", workspace.id))
        .acting_as(&user)
        .form([
            ("name", "Copia"),
            ("visibility", "private"),
            ("source_board_id", &source.id.to_string()),
        ])
        .await;

    let copy = Board::first_where(Board::name.eq("Copia"))
        .await?
        .expect("the board was created");
    response.assert_redirect_to(format!("/boards/{}", copy.id));
    assert_eq!(copy.visibility, BoardVisibility::Private);

    let columns = copy.ordered_columns().get().await?;
    let names: Vec<(&str, i32)> = columns
        .iter()
        .map(|column| (column.name.as_str(), column.position))
        .collect();
    assert_eq!(names, [("Hecho", 0), ("Por hacer", 1), ("En curso", 2)]);
    assert!(columns.iter().all(|column| column.archived_at.is_none()));

    let labels = copy.ordered_labels().get().await?;
    assert_eq!(labels.len(), 1);
    assert_eq!(labels[0].name, "Urgente");
    assert_eq!(labels[0].colour, LabelColour::Red);

    let column_ids: Vec<u64> = columns.iter().map(|column| column.id).collect();
    assert_eq!(
        Card::query().filter(Card::column_id.is_in(&column_ids)).count().await?,
        0
    );

    let membership = copy
        .members()
        .joined()
        .find(user.id)
        .await?
        .expect("the creator is a member");
    assert_eq!(membership.join.role, BoardRole::Admin);
    assert_eq!(copy.members().query().count().await?, 1);

    Ok(())
}

#[laravel::test]
async fn a_copied_board_is_independent_of_its_source(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let workspace = workspace_with_member(&user).await?;
    let source = board_in(&workspace, "Plantilla", BoardVisibility::Workspace).await?;
    create!(Column::factory() { board: &source, name: "Por hacer", position: 0 }).await?;
    app.post(format!("/workspaces/{}/boards", workspace.id))
        .acting_as(&user)
        .form([
            ("name", "Copia"),
            ("visibility", "workspace"),
            ("source_board_id", &source.id.to_string()),
        ])
        .await;
    let copy = Board::first_where(Board::name.eq("Copia"))
        .await?
        .expect("the board was created");
    let copied = copy.ordered_columns().first().await?.expect("the column was copied");

    app.put(format!("/columns/{}", copied.id))
        .acting_as(&user)
        .form([("name", "Pendiente")])
        .await;
    app.post(format!("/boards/{}/columns", copy.id))
        .acting_as(&user)
        .form([("name", "Nueva")])
        .await;

    let source_columns = source.ordered_columns().get().await?;
    assert_eq!(source_columns.len(), 1);
    assert_eq!(source_columns[0].name, "Por hacer");
    assert_eq!(copy.ordered_columns().count().await?, 2);

    Ok(())
}

#[laravel::test]
async fn a_board_cannot_be_copied_from_a_board_the_user_cannot_see(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let workspace = workspace_with_member(&user).await?;
    let hidden = board_in(&workspace, "Secreto", BoardVisibility::Private).await?;
    let elsewhere = Board::factory().create().await?;

    for source in [&hidden, &elsewhere] {
        app.post(format!("/workspaces/{}/boards", workspace.id))
            .acting_as(&user)
            .form([
                ("name", "Copia"),
                ("visibility", "workspace"),
                ("source_board_id", &source.id.to_string()),
            ])
            .await
            .assert_invalid(&["source_board_id"]);
    }

    assert!(Board::first_where(Board::name.eq("Copia")).await?.is_none());

    Ok(())
}

#[laravel::test]
async fn the_create_board_page_offers_the_visible_active_boards_to_copy(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let workspace = workspace_with_member(&user).await?;
    let shared = board_in(&workspace, "Del espacio", BoardVisibility::Workspace).await?;
    board_in(&workspace, "Secreto", BoardVisibility::Private).await?;
    create!(Board::factory() { workspace: &workspace, archived_at: laravel::now() }).await?;

    app.get(format!("/workspaces/{}/boards/create", workspace.id))
        .acting_as(&user)
        .await
        .assert_inertia()
        .has_count("boards", 1)
        .equals("boards.0.id", shared.id);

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
