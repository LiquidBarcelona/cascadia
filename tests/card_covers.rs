use app::events::CardUpdated;
use app::models::{
    Activity, ActivityType, Attachment, Board, BoardMembership, BoardRole, Card, Column, LabelColour, Membership, User,
    Workspace, WorkspaceRole,
};
use laravel::broadcast;
use laravel::model::{create, joined, update};
use laravel::storage;
use laravel::testing::prelude::*;

#[laravel::test]
async fn members_give_a_card_a_colour_cover(app: Application) -> laravel::Result<()> {
    let broadcasts = broadcast::fake();
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;

    app.put(format!("/cards/{}/cover", task.id))
        .acting_as(&member)
        .header("Referer", format!("/cards/{}", task.id))
        .form([("colour", "red")])
        .await
        .assert_redirect_to(format!("/cards/{}", task.id));

    let task = Card::find_or_fail(task.id).await?;
    assert_eq!(task.cover_colour, Some(LabelColour::Red));
    assert_eq!(task.cover_attachment_id, None);
    assert_eq!(last_activity(&task).await?, ActivityType::CoverSet);
    let channel = format!("private-boards.{}", board.id);
    broadcasts.assert_broadcasted_where::<CardUpdated>(|event| event.channels == [channel.as_str()]);

    app.get(format!("/boards/{}", board.id))
        .acting_as(&member)
        .await
        .assert_inertia()
        .equals("cards.0.cover_colour", "red");

    Ok(())
}

#[laravel::test]
async fn an_image_attachment_replaces_a_colour_cover(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let task = create!(Card::factory() {
        column: create!(Column::factory() { board: &board }).await?,
        cover_colour: Some(LabelColour::Blue),
    })
    .await?;
    let photo = create!(Attachment::factory() { card: &task, name: "Boceto.PNG" }).await?;

    app.put(format!("/cards/{}/cover", task.id))
        .acting_as(&member)
        .form([("attachment_id", photo.id.to_string())])
        .await
        .assert_redirect();

    let task = Card::find_or_fail(task.id).await?;
    assert_eq!(task.cover_colour, None);
    assert_eq!(task.cover_attachment_id, Some(photo.id));
    assert_eq!(last_activity(&task).await?, ActivityType::CoverSet);

    Ok(())
}

#[laravel::test]
async fn setting_the_same_cover_again_records_nothing(app: Application) -> laravel::Result<()> {
    let broadcasts = broadcast::fake();
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let task = create!(Card::factory() {
        column: create!(Column::factory() { board: &board }).await?,
        cover_colour: Some(LabelColour::Green),
    })
    .await?;

    app.put(format!("/cards/{}/cover", task.id))
        .acting_as(&member)
        .form([("colour", "green")])
        .await
        .assert_redirect();

    assert_eq!(task.activities().count().await?, 0);
    broadcasts.assert_nothing_broadcasted();

    Ok(())
}

#[laravel::test]
async fn only_image_attachments_of_the_same_card_can_be_covers(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;
    let pdf = create!(Attachment::factory() { card: &task, name: "Presupuesto.pdf" }).await?;
    let elsewhere = create!(Attachment::factory() { name: "Foto.jpg" }).await?;

    for attachment in [&pdf, &elsewhere] {
        app.put(format!("/cards/{}/cover", task.id))
            .acting_as(&member)
            .form([("attachment_id", attachment.id.to_string())])
            .await
            .assert_invalid(&["attachment_id"]);
    }

    app.put(format!("/cards/{}/cover", task.id))
        .acting_as(&member)
        .form([("colour", "red".to_string()), ("attachment_id", pdf.id.to_string())])
        .await
        .assert_invalid(&["colour"]);

    app.put(format!("/cards/{}/cover", task.id))
        .acting_as(&member)
        .form([("colour", "pink")])
        .await
        .assert_invalid(&["colour"]);

    let task = Card::find_or_fail(task.id).await?;
    assert_eq!((task.cover_colour, task.cover_attachment_id), (None, None));

    Ok(())
}

#[laravel::test]
async fn members_remove_the_cover(app: Application) -> laravel::Result<()> {
    let broadcasts = broadcast::fake();
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;
    let photo = create!(Attachment::factory() { card: &task, name: "foto.jpg" }).await?;
    let mut task = Card::find_or_fail(task.id).await?;
    update!(task {
        cover_attachment_id: Some(photo.id)
    })
    .await?;

    app.delete(format!("/cards/{}/cover", task.id))
        .acting_as(&member)
        .await
        .assert_redirect();

    let task = Card::find_or_fail(task.id).await?;
    assert_eq!(task.cover_attachment_id, None);
    assert_eq!(last_activity(&task).await?, ActivityType::CoverRemoved);
    broadcasts.assert_broadcasted::<CardUpdated>();

    Ok(())
}

#[laravel::test]
async fn deleting_the_cover_image_removes_the_cover(app: Application) -> laravel::Result<()> {
    storage::fake("local")?;
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;
    let photo = create!(Attachment::factory() { card: &task, name: "foto.webp" }).await?;
    let mut task = Card::find_or_fail(task.id).await?;
    update!(task {
        cover_attachment_id: Some(photo.id)
    })
    .await?;

    app.delete(format!("/attachments/{}", photo.id))
        .acting_as(&member)
        .await
        .assert_redirect();

    assert_eq!(Card::find_or_fail(task.id).await?.cover_attachment_id, None);

    Ok(())
}

#[laravel::test]
async fn observers_cannot_change_the_cover(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let observer = board_user(&board, BoardRole::Observer).await?;
    let task = card(&board).await?;

    app.put(format!("/cards/{}/cover", task.id))
        .acting_as(&observer)
        .form([("colour", "red")])
        .await
        .assert_forbidden();
    app.delete(format!("/cards/{}/cover", task.id))
        .acting_as(&observer)
        .await
        .assert_forbidden();

    assert_eq!(Card::find_or_fail(task.id).await?.cover_colour, None);

    Ok(())
}

async fn last_activity(card: &Card) -> laravel::Result<ActivityType> {
    let activity = card
        .activities()
        .order_by(Activity::id.desc())
        .first()
        .await?
        .expect("an activity");

    Ok(activity.r#type)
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
