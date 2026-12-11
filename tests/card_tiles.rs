use std::sync::{Arc, Mutex};

use app::models::{
    Attachment, Board, BoardMembership, BoardRole, Card, Column, Comment, Membership, User, Workspace, WorkspaceRole,
};
use laravel::db;
use laravel::model::{create, joined};
use laravel::testing::prelude::*;

#[laravel::test]
async fn board_cards_carry_their_comment_and_attachment_counts_and_whether_i_follow_them(
    app: Application,
) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let todo = create!(Column::factory() { board: &board, position: 0 }).await?;
    let me = board_user(&board).await?;
    let busy = create!(Card::factory() { column: &todo, position: 0 }).await?;
    let quiet = create!(Card::factory() { column: &todo, position: 1 }).await?;
    for _ in 0..2 {
        create!(Comment::factory() { card: &busy }).await?;
    }
    for _ in 0..3 {
        create!(Attachment::factory() { card: &busy }).await?;
    }
    busy.followers().attach(&me).await?;
    quiet.followers().attach(&User::factory().create().await?).await?;

    app.get(format!("/boards/{}", board.id))
        .acting_as(&me)
        .await
        .assert_inertia()
        .equals("cards.0.id", busy.id)
        .equals("cards.0.comments_count", 2)
        .equals("cards.0.attachments_count", 3)
        .equals("cards.0.followers_exists", true)
        .equals("cards.1.comments_count", 0)
        .equals("cards.1.attachments_count", 0)
        .equals("cards.1.followers_exists", false);

    Ok(())
}

#[laravel::test]
async fn the_board_runs_the_same_queries_however_many_cards_it_has(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let todo = create!(Column::factory() { board: &board, position: 0 }).await?;
    let me = board_user(&board).await?;
    rich_card(&todo, &me, 0).await?;

    let queries = Arc::new(Mutex::new(0_usize));
    let counter = Arc::clone(&queries);
    db::listen(move |_| *counter.lock().unwrap() += 1);

    let count_board_queries = async || {
        *queries.lock().unwrap() = 0;
        app.get(format!("/boards/{}", board.id))
            .acting_as(&me)
            .await
            .assert_ok();
        *queries.lock().unwrap()
    };

    let with_one_card = count_board_queries().await;
    for position in 1..6 {
        rich_card(&todo, &me, position).await?;
    }
    let with_six_cards = count_board_queries().await;

    assert!(with_one_card > 0);
    assert_eq!(with_one_card, with_six_cards);

    Ok(())
}

async fn rich_card(column: &Column, me: &User, position: i32) -> laravel::Result<Card> {
    let card = create!(Card::factory() { column: column, position }).await?;
    create!(Comment::factory() { card: &card }).await?;
    create!(Attachment::factory() { card: &card }).await?;
    card.followers().attach(me).await?;
    card.assignees().attach(me).await?;

    Ok(card)
}

async fn board_user(board: &Board) -> laravel::Result<User> {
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
        .attach((
            &user,
            joined!(BoardMembership {
                role: BoardRole::Member
            }),
        ))
        .await?;

    Ok(user)
}
