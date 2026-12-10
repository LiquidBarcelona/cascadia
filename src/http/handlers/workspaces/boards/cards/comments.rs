use laravel::db;
use laravel::model::{create, update};
use laravel::prelude::*;
use serde_json::json;

use crate::http::handlers::workspaces::boards::cards;
use crate::models::{Activity, ActivityType, Board, BoardPolicy, Card, Comment, CommentPolicy, User};

#[laravel::input(fills = Comment)]
#[validate(authenticated)]
pub struct CommentBody {
    #[validate(
        required.message("Escribe el comentario."),
        max_length(5000).message("El comentario no puede tener más de :max caracteres."),
    )]
    body: String,
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    card: Card,
    Valid(input): Valid<CommentBody>,
) -> laravel::Result<Redirect> {
    let board = cards::board_of(&card).await?;
    user.authorize(BoardPolicy::comment, &board).await?;

    db::transaction(async |_| {
        let comment = create!(Comment {
            card: &card,
            user: &user,
            ..input
        })
        .await?;
        sync_mentions(&comment, &board).await?;
        Activity::on_card(&user, board.id, &card, ActivityType::CommentAdded, json!({})).await?;

        Ok(())
    })
    .await?;

    Ok(redirect!(cards::show, &card))
}

pub async fn update(
    Authenticated(user): Authenticated<User>,
    mut comment: Comment,
    Valid(input): Valid<CommentBody>,
) -> laravel::Result<Redirect> {
    let (card, board) = card_and_board_of(&comment).await?;
    user.authorize(BoardPolicy::comment, &board).await?;
    user.authorize(CommentPolicy::update, &comment).await?;

    db::transaction(async |_| {
        update!(comment { ..input }).await?;
        sync_mentions(&comment, &board).await
    })
    .await?;

    Ok(redirect!(cards::show, &card))
}

pub async fn destroy(Authenticated(user): Authenticated<User>, comment: Comment) -> laravel::Result<Redirect> {
    let (card, board) = card_and_board_of(&comment).await?;
    user.authorize(BoardPolicy::comment, &board).await?;
    user.authorize(CommentPolicy::delete, &comment).await?;

    comment.delete().await?;

    Ok(redirect!(cards::show, &card))
}

async fn sync_mentions(comment: &Comment, board: &Board) -> laravel::Result<()> {
    let members = board.mentionable_members().get().await?;
    let mentioned: Vec<u64> = Comment::mentioned_in(&comment.body, &members)
        .iter()
        .map(|member| member.id)
        .collect();
    comment.mentions().sync(&mentioned).await?;

    Ok(())
}

async fn card_and_board_of(comment: &Comment) -> laravel::Result<(Card, Board)> {
    let card = Card::find_or_fail(comment.card_id).await?;
    let board = cards::board_of(&card).await?;

    Ok((card, board))
}
