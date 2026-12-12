use app::models::{
    Activity, ActivityType, Board, BoardMembership, BoardRole, Card, ChecklistItem, Column, Label, Membership, User,
    Workspace, WorkspaceRole,
};
use laravel::model::{create, joined};
use laravel::testing::prelude::*;

type Step<'a> = (&'a str, String, Vec<(&'a str, String)>);

#[laravel::test]
async fn card_changes_are_recorded_and_shown_newest_first(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let todo = column(&board, "Pendiente", 0).await?;
    let done = column(&board, "Hecho", 1).await?;
    let label = create!(Label::factory() { board: &board, name: "Urgente" }).await?;

    app.post(format!("/columns/{}/cards", todo.id))
        .acting_as(&member)
        .form([("titles[]", "Preparar demo")])
        .await
        .assert_redirect();
    let card = Card::query()
        .filter(Card::column_id.eq(todo.id))
        .first()
        .await?
        .unwrap();
    let url = format!("/cards/{}", card.id);

    let steps: Vec<Step> = vec![
        (
            "PUT",
            format!("{url}/position"),
            vec![("column_id", done.id.to_string()), ("position", "0".into())],
        ),
        (
            "POST",
            format!("{url}/assignees"),
            vec![("user_id", member.id.to_string())],
        ),
        ("DELETE", format!("{url}/assignees/{}", member.id), vec![]),
        (
            "PUT",
            format!("{url}/title"),
            vec![("title", "Preparar la demo".into())],
        ),
        (
            "PUT",
            format!("{url}/description"),
            vec![("description", "Con datos".into())],
        ),
        ("PUT", format!("{url}/due-date"), vec![("due_on", "2026-12-24".into())]),
        ("DELETE", format!("{url}/due-date"), vec![]),
        (
            "POST",
            format!("{url}/labels"),
            vec![("label_id", label.id.to_string())],
        ),
        ("DELETE", format!("{url}/labels/{}", label.id), vec![]),
        ("POST", format!("{url}/archive"), vec![]),
        ("DELETE", format!("{url}/archive"), vec![]),
    ];
    for (method, path, form) in steps {
        let request = match method {
            "POST" => app.post(path),
            "PUT" => app.put(path),
            _ => app.delete(path),
        };
        request.acting_as(&member).form(form).await.assert_redirect();
    }

    assert_eq!(
        types_of(&card).await?,
        [
            ActivityType::CardCreated,
            ActivityType::CardMoved,
            ActivityType::AssigneeAdded,
            ActivityType::AssigneeRemoved,
            ActivityType::TitleEdited,
            ActivityType::DescriptionEdited,
            ActivityType::DueDateSet,
            ActivityType::DueDateRemoved,
            ActivityType::LabelAdded,
            ActivityType::LabelRemoved,
            ActivityType::CardArchived,
            ActivityType::CardRestored,
        ]
    );

    app.get(&url)
        .acting_as(&member)
        .await
        .assert_inertia()
        .has_count("activities", 12)
        .equals("activities.0.type", "card_restored")
        .equals("activities.0.user.name", member.name.as_str())
        .has("activities.0.created_at")
        .equals("activities.10.type", "card_moved")
        .equals("activities.10.data.from", "Pendiente")
        .equals("activities.10.data.to", "Hecho")
        .equals("activities.11.type", "card_created")
        .equals("activities.11.data.card", "Preparar demo")
        .equals("activities.7.data.from", "Preparar demo")
        .equals("activities.7.data.to", "Preparar la demo")
        .equals("activities.5.data.due_on", "2026-12-24")
        .equals("activities.3.data.label", "Urgente");

    Ok(())
}

#[laravel::test]
async fn changes_that_change_nothing_are_not_recorded(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let todo = column(&board, "Pendiente", 0).await?;
    let card = create!(Card::factory() { column: &todo, title: "Igual", position: 0 }).await?;
    create!(Card::factory() { column: &todo, position: 1 }).await?;
    let url = format!("/cards/{}", card.id);

    app.put(format!("{url}/position"))
        .acting_as(&member)
        .form([("column_id", todo.id.to_string()), ("position", "1".into())])
        .await
        .assert_redirect();
    app.put(format!("{url}/title"))
        .acting_as(&member)
        .form([("title", "Igual")])
        .await
        .assert_redirect();
    app.put(format!("{url}/description"))
        .acting_as(&member)
        .form([("description", "")])
        .await
        .assert_redirect();
    app.delete(format!("{url}/assignees/{}", member.id))
        .acting_as(&member)
        .await
        .assert_redirect();
    app.delete(format!("{url}/due-date"))
        .acting_as(&member)
        .await
        .assert_redirect();
    let item = create!(ChecklistItem {
        card: &card,
        text: "Igual",
        done: false,
        position: 0,
    })
    .await?;
    app.put(format!("/checklist-items/{}", item.id))
        .acting_as(&member)
        .form([("text", "Igual")])
        .await
        .assert_redirect();
    app.delete(format!("/checklist-items/{}/completion", item.id))
        .acting_as(&member)
        .await
        .assert_redirect();

    assert!(types_of(&card).await?.is_empty());

    Ok(())
}

#[laravel::test]
async fn checklist_changes_are_recorded_with_the_item_text(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let todo = column(&board, "Pendiente", 0).await?;
    let card = create!(Card::factory() { column: &todo }).await?;

    app.post(format!("/cards/{}/checklist-items", card.id))
        .acting_as(&member)
        .form([("text", "Bocetos")])
        .await
        .assert_redirect();
    let item = card.checklist_items().first_or_fail().await?;
    let steps: Vec<Step> = vec![
        ("POST", format!("/checklist-items/{}/completion", item.id), vec![]),
        ("DELETE", format!("/checklist-items/{}/completion", item.id), vec![]),
        (
            "PUT",
            format!("/checklist-items/{}", item.id),
            vec![("text", "Bocetos finales".into())],
        ),
        ("DELETE", format!("/checklist-items/{}", item.id), vec![]),
    ];
    for (method, path, form) in steps {
        let request = match method {
            "POST" => app.post(path),
            "PUT" => app.put(path),
            _ => app.delete(path),
        };
        request.acting_as(&member).form(form).await.assert_redirect();
    }

    assert_eq!(
        types_of(&card).await?,
        [
            ActivityType::ChecklistItemAdded,
            ActivityType::ChecklistItemCompleted,
            ActivityType::ChecklistItemReopened,
            ActivityType::ChecklistItemRenamed,
            ActivityType::ChecklistItemRemoved,
        ]
    );

    app.get(format!("/cards/{}", card.id))
        .acting_as(&member)
        .await
        .assert_inertia()
        .equals("activities.4.data.item", "Bocetos")
        .equals("activities.1.data.from", "Bocetos")
        .equals("activities.1.data.to", "Bocetos finales")
        .equals("activities.0.data.item", "Bocetos finales");

    Ok(())
}

#[laravel::test]
async fn column_changes_appear_in_the_board_activity_view(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let admin = board_user(&board, BoardRole::Admin).await?;

    app.post(format!("/boards/{}/columns", board.id))
        .acting_as(&admin)
        .form([("name", "Pendiente")])
        .await
        .assert_redirect();
    let column = board.columns().first().await?.unwrap();
    app.put(format!("/columns/{}", column.id))
        .acting_as(&admin)
        .form([("name", "Por hacer")])
        .await
        .assert_redirect();
    app.post(format!("/columns/{}/archive", column.id))
        .acting_as(&admin)
        .await
        .assert_redirect();
    app.delete(format!("/columns/{}/archive", column.id))
        .acting_as(&admin)
        .await
        .assert_redirect();
    let card = create!(Card::factory() { column: &column, title: "Tarea" }).await?;
    Activity::on_card(
        &admin,
        board.id,
        &card,
        ActivityType::CardArchived,
        serde_json::json!({}),
    )
    .await?;

    app.get(format!("/boards/{}/activity", board.id))
        .acting_as(&admin)
        .await
        .assert_inertia()
        .component("boards/Activity")
        .has_count("activities.data", 5)
        .equals("activities.data.0.type", "card_archived")
        .equals("activities.data.0.card_id", card.id)
        .equals("activities.data.0.data.card", "Tarea")
        .equals("activities.data.1.type", "column_restored")
        .equals("activities.data.2.type", "column_archived")
        .equals("activities.data.3.type", "column_renamed")
        .equals("activities.data.3.data.from", "Pendiente")
        .equals("activities.data.3.data.to", "Por hacer")
        .equals("activities.data.4.type", "column_added")
        .equals("activities.data.4.user.name", admin.name.as_str())
        .equals("activities.data.4.card_id", serde_json::Value::Null);

    Ok(())
}

#[laravel::test]
async fn only_people_who_can_see_the_board_see_its_activity(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let observer = board_user(&board, BoardRole::Observer).await?;
    let outsider = User::factory().create().await?;

    app.get(format!("/boards/{}/activity", board.id))
        .acting_as(&observer)
        .await
        .assert_ok();
    app.get(format!("/boards/{}/activity", board.id))
        .acting_as(&outsider)
        .await
        .assert_forbidden();

    Ok(())
}

#[laravel::test]
async fn activity_survives_when_its_user_leaves_the_workspace(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let admin = board_user(&board, BoardRole::Admin).await?;
    let leaver = board_user(&board, BoardRole::Member).await?;
    let todo = column(&board, "Pendiente", 0).await?;

    app.post(format!("/columns/{}/cards", todo.id))
        .acting_as(&leaver)
        .form([("titles[]", "Hecha por quien se fue")])
        .await
        .assert_redirect();
    let card = Card::query()
        .filter(Card::column_id.eq(todo.id))
        .first()
        .await?
        .unwrap();

    let workspace = Workspace::find_or_fail(board.workspace_id).await?;
    board.members().detach(&leaver).await?;
    workspace.members().detach(&leaver).await?;

    app.get(format!("/cards/{}", card.id))
        .acting_as(&admin)
        .await
        .assert_inertia()
        .has_count("activities", 1)
        .equals("activities.0.user.name", leaver.name.as_str());
    app.get(format!("/boards/{}/activity", board.id))
        .acting_as(&admin)
        .await
        .assert_inertia()
        .has_count("activities.data", 1)
        .equals("activities.data.0.user.name", leaver.name.as_str());

    Ok(())
}

async fn types_of(card: &Card) -> laravel::Result<Vec<ActivityType>> {
    card.activities().order_by(Activity::id).pluck(Activity::r#type).await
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
        name: name,
        position: position,
    })
    .await
}
