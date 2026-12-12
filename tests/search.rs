use app::models::{
    Board, BoardMembership, BoardRole, BoardVisibility, Card, Column, Membership, User, Workspace, WorkspaceRole,
};
use laravel::model::{create, joined};
use laravel::testing::prelude::*;

#[laravel::test]
async fn guests_are_sent_to_login(app: Application) -> laravel::Result<()> {
    app.get("/search?q=web").await.assert_redirect_to("/login");

    Ok(())
}

#[laravel::test]
async fn it_finds_boards_and_cards_with_their_board(app: Application) -> laravel::Result<()> {
    let me = User::factory().create().await?;
    let workspace = workspace_with(&me).await?;
    let board = create!(Board::factory() { workspace: &workspace, name: "Rediseño web" }).await?;
    let other = create!(Board::factory() { workspace: &workspace, name: "Soporte" }).await?;
    let card = create!(Card::factory() { column: column(&other).await?, title: "Revisar la web nueva" }).await?;
    create!(Card::factory() { column: column(&other).await?, title: "Llamar al cliente" }).await?;

    app.get("/search?q=WEB")
        .acting_as(&me)
        .await
        .assert_ok()
        .assert_json_count_at("boards", 1)
        .assert_json_path("boards.0.id", board.id)
        .assert_json_path("boards.0.workspace", workspace.name.as_str())
        .assert_json_count_at("cards", 1)
        .assert_json_path("cards.0.id", card.id)
        .assert_json_path("cards.0.board.id", other.id)
        .assert_json_path("cards.0.board.name", "Soporte");

    Ok(())
}

#[laravel::test]
async fn it_never_shows_boards_or_cards_the_user_cannot_see(app: Application) -> laravel::Result<()> {
    let me = User::factory().create().await?;
    let workspace = workspace_with(&me).await?;
    let visible = create!(Board::factory() { workspace: &workspace, name: "Secreto compartido" }).await?;
    create!(Card::factory() { column: column(&visible).await?, title: "Secreto visible" }).await?;

    let private = create!(Board::factory() {
        workspace: &workspace,
        name: "Secreto privado",
        visibility: BoardVisibility::Private,
    })
    .await?;
    create!(Card::factory() { column: column(&private).await?, title: "Secreto en privado" }).await?;

    let elsewhere = create!(Board::factory() { name: "Secreto ajeno" }).await?;
    create!(Card::factory() { column: column(&elsewhere).await?, title: "Secreto de otros" }).await?;

    let archived_board = create!(Board::factory() {
        workspace: &workspace,
        name: "Secreto archivado",
        archived_at: laravel::now(),
    })
    .await?;
    create!(Card::factory() { column: column(&archived_board).await?, title: "Secreto en archivado" }).await?;

    let archived_column = create!(Column::factory() { board: &visible, archived_at: laravel::now() }).await?;
    create!(Card::factory() { column: &archived_column, title: "Secreto en columna archivada" }).await?;
    create!(Card::factory() {
        column: column(&visible).await?,
        title: "Secreto archivada",
        archived_at: laravel::now(),
    })
    .await?;

    app.get("/search?q=secreto")
        .acting_as(&me)
        .await
        .assert_ok()
        .assert_json_count_at("boards", 1)
        .assert_json_path("boards.0.id", visible.id)
        .assert_json_count_at("cards", 1)
        .assert_json_path("cards.0.title", "Secreto visible");

    Ok(())
}

#[laravel::test]
async fn members_of_a_private_board_find_it(app: Application) -> laravel::Result<()> {
    let me = User::factory().create().await?;
    let workspace = workspace_with(&me).await?;
    let private = create!(Board::factory() {
        workspace: &workspace,
        name: "Nóminas",
        visibility: BoardVisibility::Private,
    })
    .await?;
    private
        .members()
        .attach((
            &me,
            joined!(BoardMembership {
                role: BoardRole::Observer
            }),
        ))
        .await?;
    create!(Card::factory() { column: column(&private).await?, title: "Nóminas de marzo" }).await?;

    app.get("/search?q=nóminas")
        .acting_as(&me)
        .await
        .assert_json_count_at("boards", 1)
        .assert_json_count_at("cards", 1);

    Ok(())
}

#[laravel::test]
async fn an_empty_query_finds_nothing(app: Application) -> laravel::Result<()> {
    let me = User::factory().create().await?;
    let workspace = workspace_with(&me).await?;
    let board = create!(Board::factory() { workspace: &workspace }).await?;
    create!(Card::factory() { column: column(&board).await? }).await?;

    app.get("/search?q=%20")
        .acting_as(&me)
        .await
        .assert_ok()
        .assert_json_count_at("boards", 0)
        .assert_json_count_at("cards", 0);

    Ok(())
}

async fn workspace_with(user: &User) -> laravel::Result<Workspace> {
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

async fn column(board: &Board) -> laravel::Result<Column> {
    create!(Column::factory() { board: board }).await
}
