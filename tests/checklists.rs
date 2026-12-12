use app::models::{
    Board, BoardMembership, BoardRole, Card, ChecklistItem, Column, Membership, User, Workspace, WorkspaceRole,
};
use laravel::model::{create, joined};
use laravel::testing::prelude::*;

#[laravel::test]
async fn members_add_checklist_items_at_the_end(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;

    for text in ["Diseñar", "Revisar"] {
        app.post(format!("/cards/{}/checklist-items", task.id))
            .acting_as(&member)
            .form([("text", text)])
            .await
            .assert_redirect_to(format!("/cards/{}", task.id));
    }

    app.get(format!("/cards/{}", task.id))
        .acting_as(&member)
        .await
        .assert_inertia()
        .has_count("card.checklist_items", 2)
        .equals("card.checklist_items.0.text", "Diseñar")
        .equals("card.checklist_items.0.done", false)
        .equals("card.checklist_items.1.text", "Revisar");

    Ok(())
}

#[laravel::test]
async fn an_item_needs_text(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;

    app.post(format!("/cards/{}/checklist-items", task.id))
        .acting_as(&member)
        .form([("text", "")])
        .await
        .assert_invalid(&["text"]);

    assert_eq!(task.checklist_items().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn members_tick_and_untick_items(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;
    let step = item(&task, "Diseñar", 0).await?;

    app.post(format!("/checklist-items/{}/completion", step.id))
        .acting_as(&member)
        .await
        .assert_redirect_to(format!("/cards/{}", task.id));
    assert!(ChecklistItem::find_or_fail(step.id).await?.done);

    app.delete(format!("/checklist-items/{}/completion", step.id))
        .acting_as(&member)
        .await
        .assert_redirect_to(format!("/cards/{}", task.id));
    assert!(!ChecklistItem::find_or_fail(step.id).await?.done);

    Ok(())
}

#[laravel::test]
async fn members_edit_the_text_of_an_item(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;
    let step = item(&task, "Diseñar", 0).await?;

    app.put(format!("/checklist-items/{}", step.id))
        .acting_as(&member)
        .form([("text", "Diseñar la portada")])
        .await
        .assert_redirect_to(format!("/cards/{}", task.id));

    assert_eq!(ChecklistItem::find_or_fail(step.id).await?.text, "Diseñar la portada");

    Ok(())
}

#[laravel::test]
async fn members_reorder_items(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;
    let first = item(&task, "Uno", 0).await?;
    let second = item(&task, "Dos", 1).await?;
    let third = item(&task, "Tres", 2).await?;

    app.put(format!("/checklist-items/{}/position", third.id))
        .acting_as(&member)
        .form([("position", "0")])
        .await
        .assert_redirect_to(format!("/cards/{}", task.id));

    assert_eq!(order(&task).await?, [(third.id, 0), (first.id, 1), (second.id, 2)]);

    app.put(format!("/checklist-items/{}/position", third.id))
        .acting_as(&member)
        .form([("position", "9")])
        .await
        .assert_redirect_to(format!("/cards/{}", task.id));

    assert_eq!(order(&task).await?, [(first.id, 0), (second.id, 1), (third.id, 2)]);

    Ok(())
}

#[laravel::test]
async fn deleting_an_item_closes_the_gap(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;
    let first = item(&task, "Uno", 0).await?;
    let second = item(&task, "Dos", 1).await?;
    let third = item(&task, "Tres", 2).await?;

    app.delete(format!("/checklist-items/{}", second.id))
        .acting_as(&member)
        .await
        .assert_redirect_to(format!("/cards/{}", task.id));

    assert_eq!(order(&task).await?, [(first.id, 0), (third.id, 1)]);

    Ok(())
}

#[laravel::test]
async fn undoing_a_delete_puts_the_item_back_where_it_was(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;
    let first = item(&task, "Uno", 0).await?;
    let third = item(&task, "Tres", 1).await?;

    app.post(format!("/cards/{}/checklist-items", task.id))
        .acting_as(&member)
        .form([("text", "Dos"), ("position", "1"), ("done", "1")])
        .await
        .assert_redirect_to(format!("/cards/{}", task.id));

    let items = task.ordered_checklist_items().get().await?;
    let texts: Vec<_> = items
        .iter()
        .map(|item| (item.text.as_str(), item.position, item.done))
        .collect();
    assert_eq!(texts, [("Uno", 0, false), ("Dos", 1, true), ("Tres", 2, false)]);
    assert_eq!((items[0].id, items[2].id), (first.id, third.id));

    Ok(())
}

#[laravel::test]
async fn the_board_page_carries_each_cards_checklist_for_its_progress(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;
    item(&task, "Uno", 0).await?;
    create!(ChecklistItem::factory() { card: &task, done: true, position: 1 }).await?;

    app.get(format!("/boards/{}", board.id))
        .acting_as(&member)
        .await
        .assert_inertia()
        .has_count("cards.0.checklist_items", 2)
        .equals("cards.0.checklist_items.1.done", true);

    Ok(())
}

#[laravel::test]
async fn observers_cannot_modify_checklists(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let observer = board_user(&board, BoardRole::Observer).await?;
    let task = card(&board).await?;
    let step = item(&task, "Diseñar", 0).await?;
    item(&task, "Revisar", 1).await?;

    app.post(format!("/cards/{}/checklist-items", task.id))
        .acting_as(&observer)
        .form([("text", "Otro")])
        .await
        .assert_forbidden();
    app.put(format!("/checklist-items/{}", step.id))
        .acting_as(&observer)
        .form([("text", "Cambiado")])
        .await
        .assert_forbidden();
    app.post(format!("/checklist-items/{}/completion", step.id))
        .acting_as(&observer)
        .await
        .assert_forbidden();
    app.delete(format!("/checklist-items/{}/completion", step.id))
        .acting_as(&observer)
        .await
        .assert_forbidden();
    app.put(format!("/checklist-items/{}/position", step.id))
        .acting_as(&observer)
        .form([("position", "1")])
        .await
        .assert_forbidden();
    app.delete(format!("/checklist-items/{}", step.id))
        .acting_as(&observer)
        .await
        .assert_forbidden();

    let unchanged = ChecklistItem::find_or_fail(step.id).await?;
    assert_eq!(
        (unchanged.text.as_str(), unchanged.done, unchanged.position),
        ("Diseñar", false, 0)
    );
    assert_eq!(task.checklist_items().count().await?, 2);

    app.get(format!("/cards/{}", task.id))
        .acting_as(&observer)
        .await
        .assert_inertia()
        .has_count("card.checklist_items", 2)
        .equals("can_manage_cards", false);

    Ok(())
}

#[laravel::test]
async fn people_who_cannot_see_the_board_cannot_touch_its_checklists(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let outsider = User::factory().create().await?;
    let task = card(&board).await?;
    let step = item(&task, "Diseñar", 0).await?;

    app.post(format!("/checklist-items/{}/completion", step.id))
        .acting_as(&outsider)
        .await
        .assert_forbidden();

    assert!(!ChecklistItem::find_or_fail(step.id).await?.done);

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

async fn card(board: &Board) -> laravel::Result<Card> {
    let column = create!(Column::factory() { board: board }).await?;

    create!(Card::factory() { column: &column }).await
}

async fn item(card: &Card, text: &str, position: i32) -> laravel::Result<ChecklistItem> {
    create!(ChecklistItem::factory() { card: card, text, position }).await
}

async fn order(card: &Card) -> laravel::Result<Vec<(u64, i32)>> {
    let items = card.ordered_checklist_items().get().await?;

    Ok(items.iter().map(|item| (item.id, item.position)).collect())
}
