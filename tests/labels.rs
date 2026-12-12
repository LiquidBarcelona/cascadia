use app::models::{
    Activity, ActivityType, Board, BoardMembership, BoardRole, Card, Column, Label, LabelColour, Membership, User,
    Workspace, WorkspaceRole,
};
use laravel::model::{create, joined};
use laravel::testing::prelude::*;

#[laravel::test]
async fn board_admins_create_labels_in_board_settings(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let admin = board_user(&board, BoardRole::Admin).await?;

    app.post(format!("/boards/{}/labels", board.id))
        .acting_as(&admin)
        .form([("name", "Urgente"), ("colour", "red")])
        .await
        .assert_redirect_to(format!("/boards/{}/edit", board.id));

    let labels = board.labels().get().await?;
    assert_eq!(labels.len(), 1);
    assert_eq!(labels[0].name, "Urgente");
    assert_eq!(labels[0].colour, LabelColour::Red);

    app.get(format!("/boards/{}/edit", board.id))
        .acting_as(&admin)
        .await
        .assert_inertia()
        .component("boards/Edit")
        .has_count("labels", 1)
        .equals("labels.0.id", labels[0].id);

    Ok(())
}

#[laravel::test]
async fn board_admins_create_a_label_on_a_card_from_its_picker(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let admin = board_user(&board, BoardRole::Admin).await?;
    let task = card(&board).await?;

    app.post(format!("/boards/{}/labels", board.id))
        .acting_as(&admin)
        .header("Referer", format!("/cards/{}", task.id))
        .form([
            ("name", "Bloqueado"),
            ("colour", "purple"),
            ("card_id", &task.id.to_string()),
        ])
        .await
        .assert_redirect_to(format!("/cards/{}", task.id));

    let labels = board.labels().get().await?;
    assert_eq!(labels.len(), 1);
    assert_eq!(labels[0].name, "Bloqueado");
    assert_eq!(labels[0].colour, LabelColour::Purple);
    assert!(task.labels().find(labels[0].id).await?.is_some());
    assert_eq!(
        task.activities().pluck(Activity::r#type).await?,
        vec![ActivityType::LabelAdded]
    );

    Ok(())
}

#[laravel::test]
async fn a_label_created_from_a_picker_needs_a_card_of_the_same_board(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let admin = board_user(&board, BoardRole::Admin).await?;
    let foreign = card(&Board::factory().create().await?).await?;

    app.post(format!("/boards/{}/labels", board.id))
        .acting_as(&admin)
        .form([
            ("name", "Bloqueado"),
            ("colour", "purple"),
            ("card_id", &foreign.id.to_string()),
        ])
        .await
        .assert_invalid(&["card_id"]);

    assert_eq!(board.labels().count().await?, 0);
    assert_eq!(foreign.labels().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn members_cannot_create_labels_from_a_card_picker(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;

    app.post(format!("/boards/{}/labels", board.id))
        .acting_as(&member)
        .form([
            ("name", "Bloqueado"),
            ("colour", "purple"),
            ("card_id", &task.id.to_string()),
        ])
        .await
        .assert_forbidden();

    assert_eq!(board.labels().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn board_admins_rename_recolour_and_delete_labels(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let admin = board_user(&board, BoardRole::Admin).await?;
    let urgent = label(&board, "Urgente").await?;
    let task = card(&board).await?;
    task.labels().attach(&urgent).await?;

    app.put(format!("/labels/{}", urgent.id))
        .acting_as(&admin)
        .form([("name", "Bloqueado"), ("colour", "purple")])
        .await
        .assert_redirect_to(format!("/boards/{}/edit", board.id));

    let renamed = Label::find_or_fail(urgent.id).await?;
    assert_eq!(renamed.name, "Bloqueado");
    assert_eq!(renamed.colour, LabelColour::Purple);

    app.delete(format!("/labels/{}", urgent.id))
        .acting_as(&admin)
        .await
        .assert_redirect_to(format!("/boards/{}/edit", board.id));

    assert!(Label::find(urgent.id).await?.is_none());
    assert_eq!(task.labels().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn labels_only_take_colours_from_the_palette(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let admin = board_user(&board, BoardRole::Admin).await?;

    app.post(format!("/boards/{}/labels", board.id))
        .acting_as(&admin)
        .form([("name", "Rara"), ("colour", "#ff00ff")])
        .await
        .assert_invalid(&["colour"]);

    assert_eq!(board.labels().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn only_board_admins_manage_labels(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let urgent = label(&board, "Urgente").await?;

    app.post(format!("/boards/{}/labels", board.id))
        .acting_as(&member)
        .form([("name", "Mía"), ("colour", "red")])
        .await
        .assert_forbidden();
    app.put(format!("/labels/{}", urgent.id))
        .acting_as(&member)
        .form([("name", "Cambiada"), ("colour", "red")])
        .await
        .assert_forbidden();
    app.delete(format!("/labels/{}", urgent.id))
        .acting_as(&member)
        .await
        .assert_forbidden();

    assert_eq!(board.labels().count().await?, 1);
    assert_eq!(Label::find_or_fail(urgent.id).await?.name, "Urgente");

    Ok(())
}

#[laravel::test]
async fn members_add_and_remove_labels_on_a_card(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let urgent = label(&board, "Urgente").await?;
    let task = card(&board).await?;

    app.post(format!("/cards/{}/labels", task.id))
        .acting_as(&member)
        .header("Referer", format!("/cards/{}", task.id))
        .form([("label_id", urgent.id.to_string())])
        .await
        .assert_redirect_to(format!("/cards/{}", task.id));

    app.get(format!("/cards/{}", task.id))
        .acting_as(&member)
        .await
        .assert_inertia()
        .equals("card.labels.0.id", urgent.id);

    app.get(format!("/boards/{}", board.id))
        .acting_as(&member)
        .await
        .assert_inertia()
        .has_count("labels", 1)
        .has_count("cards.0.labels", 1)
        .equals("cards.0.labels.0.id", urgent.id);

    app.delete(format!("/cards/{}/labels/{}", task.id, urgent.id))
        .acting_as(&member)
        .header("Referer", format!("/cards/{}", task.id))
        .await
        .assert_redirect_to(format!("/cards/{}", task.id));

    assert_eq!(task.labels().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn labels_from_another_board_are_not_offered_or_accepted(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let own = label(&board, "Propia").await?;
    let foreign = label(&Board::factory().create().await?, "Ajena").await?;
    let task = card(&board).await?;

    app.get(format!("/cards/{}", task.id))
        .acting_as(&member)
        .await
        .assert_inertia()
        .has_count("labels", 1)
        .equals("labels.0.id", own.id);

    app.post(format!("/cards/{}/labels", task.id))
        .acting_as(&member)
        .form([("label_id", foreign.id.to_string())])
        .await
        .assert_invalid(&["label_id"]);

    assert_eq!(task.labels().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn observers_cannot_label_cards(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let observer = board_user(&board, BoardRole::Observer).await?;
    let urgent = label(&board, "Urgente").await?;
    let task = card(&board).await?;

    app.post(format!("/cards/{}/labels", task.id))
        .acting_as(&observer)
        .form([("label_id", urgent.id.to_string())])
        .await
        .assert_forbidden();

    task.labels().attach(&urgent).await?;
    app.delete(format!("/cards/{}/labels/{}", task.id, urgent.id))
        .acting_as(&observer)
        .await
        .assert_forbidden();

    assert_eq!(task.labels().count().await?, 1);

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

async fn label(board: &Board, name: &str) -> laravel::Result<Label> {
    create!(Label::factory() { board: board, name }).await
}

async fn card(board: &Board) -> laravel::Result<Card> {
    let column = create!(Column::factory() { board: board }).await?;

    create!(Card::factory() { column: &column }).await
}
