use app::models::{Board, BoardMembership, BoardRole, Card, Column, Label, Membership, User, Workspace, WorkspaceRole};
use laravel::model::{create, joined};
use laravel::testing::prelude::*;

/// The quick editor changes a card from the board, so every property it sends
/// has to land back on the board, with its filters, instead of opening the card.
#[laravel::test]
async fn card_changes_made_on_the_board_stay_on_the_board(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let admin = board_user(&board, BoardRole::Admin).await?;
    let urgent = create!(Label::factory() { board: &board, name: "Urgente" }).await?;
    let column = create!(Column::factory() { board: &board }).await?;
    let task = create!(Card::factory() { column: &column }).await?;
    let on_board = format!("/boards/{}?q=demo", board.id);
    let card_url = format!("/cards/{}", task.id);
    let user_id = admin.id.to_string();
    let label_id = urgent.id.to_string();
    let card_id = task.id.to_string();

    let requests = [
        app.put(format!("{card_url}/title")).form([("title", "Renombrada")]),
        app.post(format!("{card_url}/assignees"))
            .form([("user_id", user_id.as_str())]),
        app.delete(format!("{card_url}/assignees/{}", admin.id)),
        app.post(format!("{card_url}/labels"))
            .form([("label_id", label_id.as_str())]),
        app.delete(format!("{card_url}/labels/{}", urgent.id)),
        app.put(format!("{card_url}/due-date")).form([("due_on", "2026-12-24")]),
        app.delete(format!("{card_url}/due-date")),
        app.post(format!("/boards/{}/labels", board.id)).form([
            ("name", "Nueva"),
            ("colour", "blue"),
            ("card_id", card_id.as_str()),
        ]),
    ];
    for request in requests {
        request
            .acting_as(&admin)
            .header("Referer", on_board.as_str())
            .await
            .assert_redirect_to(on_board.as_str());
    }

    // From the open card, the same changes keep it open.
    app.put(format!("{card_url}/title"))
        .acting_as(&admin)
        .header("Referer", card_url.as_str())
        .form([("title", "Otra vez")])
        .await
        .assert_redirect_to(card_url.as_str());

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
