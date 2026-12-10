use app::models::{
    Activity, ActivityType, Board, BoardMembership, BoardRole, BoardVisibility, Card, Column, Comment, Membership,
    User, Workspace, WorkspaceRole,
};
use laravel::model::{create, joined};
use laravel::testing::prelude::*;

#[laravel::test]
async fn members_and_observers_comment_and_comments_are_listed_oldest_first(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member, "Marta Ruiz").await?;
    let observer = board_user(&board, BoardRole::Observer, "Óscar Gil").await?;
    let task = card(&board).await?;

    for (author, body) in [(&member, "Primero"), (&observer, "Segundo")] {
        app.post(format!("/cards/{}/comments", task.id))
            .acting_as(author)
            .form([("body", body)])
            .await
            .assert_redirect_to(format!("/cards/{}", task.id));
    }

    app.get(format!("/cards/{}", task.id))
        .acting_as(&member)
        .await
        .assert_inertia()
        .has_count("comments", 2)
        .equals("comments.0.body", "Primero")
        .equals("comments.0.user.name", "Marta Ruiz")
        .equals("comments.1.body", "Segundo")
        .equals("comments.1.user.name", "Óscar Gil");

    Ok(())
}

#[laravel::test]
async fn a_comment_needs_a_body(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member, "Marta Ruiz").await?;
    let task = card(&board).await?;

    app.post(format!("/cards/{}/comments", task.id))
        .acting_as(&member)
        .form([("body", "")])
        .await
        .assert_invalid(&["body"]);

    assert_eq!(task.comments().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn people_who_cannot_see_the_board_cannot_comment(app: Application) -> laravel::Result<()> {
    let board = create!(Board::factory() { visibility: BoardVisibility::Private }).await?;
    let task = card(&board).await?;
    let outsider = workspace_member(&board, "Pablo Sanz").await?;

    app.post(format!("/cards/{}/comments", task.id))
        .acting_as(&outsider)
        .form([("body", "Hola")])
        .await
        .assert_forbidden();

    assert_eq!(task.comments().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn a_comment_records_an_activity_entry(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let observer = board_user(&board, BoardRole::Observer, "Óscar Gil").await?;
    let task = card(&board).await?;

    app.post(format!("/cards/{}/comments", task.id))
        .acting_as(&observer)
        .form([("body", "Hola")])
        .await
        .assert_redirect();

    let activity = task.activities().first().await?.unwrap();
    assert_eq!(activity.r#type, ActivityType::CommentAdded);
    assert_eq!(activity.user_id, observer.id);
    assert_eq!(Activity::query().count().await?, 1);

    Ok(())
}

#[laravel::test]
async fn mentions_of_board_members_are_stored(app: Application) -> laravel::Result<()> {
    let board = create!(Board::factory() { visibility: BoardVisibility::Private }).await?;
    let author = board_user(&board, BoardRole::Member, "Marta Ruiz").await?;
    let ana = board_user(&board, BoardRole::Observer, "Ana").await?;
    let ana_lopez = board_user(&board, BoardRole::Member, "Ana López").await?;
    let task = card(&board).await?;

    app.post(format!("/cards/{}/comments", task.id))
        .acting_as(&author)
        .form([("body", "@Ana López y @ana, ¿lo revisáis? @Anabel no cuenta.")])
        .await
        .assert_redirect();

    let comment = task.comments().first().await?.unwrap();
    let mut mentioned: Vec<u64> = comment.mentions().get().await?.iter().map(|user| user.id).collect();
    mentioned.sort();
    assert_eq!(mentioned, vec![ana.id, ana_lopez.id]);

    app.get(format!("/cards/{}", task.id))
        .acting_as(&author)
        .await
        .assert_inertia()
        .has_count("comments.0.mentions", 2)
        .has_count("mentionable", 3);

    Ok(())
}

#[laravel::test]
async fn mentioning_someone_who_is_not_on_the_board_does_nothing(app: Application) -> laravel::Result<()> {
    let board = create!(Board::factory() { visibility: BoardVisibility::Private }).await?;
    let author = board_user(&board, BoardRole::Member, "Marta Ruiz").await?;
    workspace_member(&board, "Pablo Sanz").await?;
    create!(User::factory() { name: "Lucía Vidal" }).await?;
    let task = card(&board).await?;

    app.post(format!("/cards/{}/comments", task.id))
        .acting_as(&author)
        .form([("body", "@Pablo Sanz y @Lucía Vidal, mirad esto")])
        .await
        .assert_redirect();

    let comment = task.comments().first().await?.unwrap();
    assert_eq!(comment.body, "@Pablo Sanz y @Lucía Vidal, mirad esto");
    assert_eq!(comment.mentions().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn implicit_observers_of_a_workspace_board_can_be_mentioned(app: Application) -> laravel::Result<()> {
    let board = create!(Board::factory() { visibility: BoardVisibility::Workspace }).await?;
    let author = board_user(&board, BoardRole::Member, "Marta Ruiz").await?;
    let colleague = workspace_member(&board, "Pablo Sanz").await?;
    let task = card(&board).await?;

    app.post(format!("/cards/{}/comments", task.id))
        .acting_as(&author)
        .form([("body", "@Pablo Sanz, échale un ojo")])
        .await
        .assert_redirect();

    let comment = task.comments().first().await?.unwrap();
    assert_eq!(comment.mentions().get().await?[0].id, colleague.id);

    Ok(())
}

#[laravel::test]
async fn authors_edit_their_comments_and_mentions_follow_the_text(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let author = board_user(&board, BoardRole::Observer, "Óscar Gil").await?;
    let marta = board_user(&board, BoardRole::Member, "Marta Ruiz").await?;
    let comment = comment_by(&author, &board, "Hola").await?;

    app.put(format!("/comments/{}", comment.id))
        .acting_as(&author)
        .form([("body", "Hola @Marta Ruiz")])
        .await
        .assert_redirect_to(format!("/cards/{}", comment.card_id));

    let comment = Comment::find_or_fail(comment.id).await?;
    assert_eq!(comment.body, "Hola @Marta Ruiz");
    assert_eq!(comment.mentions().get().await?[0].id, marta.id);

    app.put(format!("/comments/{}", comment.id))
        .acting_as(&author)
        .form([("body", "Hola a todos")])
        .await
        .assert_redirect();
    assert_eq!(comment.mentions().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn authors_delete_their_comments(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let author = board_user(&board, BoardRole::Member, "Marta Ruiz").await?;
    let comment = comment_by(&author, &board, "Hola").await?;

    app.delete(format!("/comments/{}", comment.id))
        .acting_as(&author)
        .await
        .assert_redirect_to(format!("/cards/{}", comment.card_id));

    assert!(Comment::find(comment.id).await?.is_none());

    Ok(())
}

#[laravel::test]
async fn nobody_else_edits_or_deletes_a_comment(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let author = board_user(&board, BoardRole::Member, "Marta Ruiz").await?;
    let admin = board_user(&board, BoardRole::Admin, "Óscar Gil").await?;
    let comment = comment_by(&author, &board, "Hola").await?;

    app.put(format!("/comments/{}", comment.id))
        .acting_as(&admin)
        .form([("body", "Cambiado")])
        .await
        .assert_forbidden();
    app.delete(format!("/comments/{}", comment.id))
        .acting_as(&admin)
        .await
        .assert_forbidden();

    assert_eq!(Comment::find_or_fail(comment.id).await?.body, "Hola");

    Ok(())
}

async fn comment_by(author: &User, board: &Board, body: &str) -> laravel::Result<Comment> {
    let task = card(board).await?;

    create!(Comment::factory() {
        card: &task,
        user: author,
        body: body,
    })
    .await
}

async fn card(board: &Board) -> laravel::Result<Card> {
    let column = create!(Column::factory() { board: board }).await?;

    create!(Card::factory() { column: &column }).await
}

async fn workspace_member(board: &Board, name: &str) -> laravel::Result<User> {
    let user = create!(User::factory() { name: name }).await?;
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

    Ok(user)
}

async fn board_user(board: &Board, role: BoardRole, name: &str) -> laravel::Result<User> {
    let user = workspace_member(board, name).await?;
    board
        .members()
        .attach((&user, joined!(BoardMembership { role })))
        .await?;

    Ok(user)
}
