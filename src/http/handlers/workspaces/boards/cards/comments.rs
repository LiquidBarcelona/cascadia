use laravel::db;
use laravel::model::{create, update};
use laravel::notification;
use laravel::prelude::*;
use serde_json::json;

use crate::events;
use crate::http::handlers::workspaces::boards::cards;
use crate::models::{Activity, ActivityType, Board, BoardPolicy, Card, Comment, CommentPolicy, User};
use crate::notifications::{CardCommented, CommentMention};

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
        let mentioned = sync_mentions(&comment, &card, &board, &user).await?;
        Activity::on_card(&user, board.id, &card, ActivityType::CommentAdded, json!({})).await?;

        for watcher in card.watchers(&board, &user).await? {
            if !mentioned.contains(&watcher.id) {
                notification::to(&watcher)
                    .send(CardCommented::new(&card, &board, &user))
                    .await?;
            }
        }

        Ok(())
    })
    .await?;
    events::card_updated(&board, &card).await?;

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
        sync_mentions(&comment, &card, &board, &user).await?;

        Ok(())
    })
    .await?;
    events::card_updated(&board, &card).await?;

    Ok(redirect!(cards::show, &card))
}

pub async fn destroy(Authenticated(user): Authenticated<User>, comment: Comment) -> laravel::Result<Redirect> {
    let (card, board) = card_and_board_of(&comment).await?;
    user.authorize(BoardPolicy::comment, &board).await?;
    user.authorize(CommentPolicy::delete, &comment).await?;

    comment.delete().await?;
    events::card_updated(&board, &card).await?;

    Ok(redirect!(cards::show, &card))
}

/// Syncs the mentioned users, notifies the ones newly mentioned except the author, and returns
/// everyone mentioned so that they don't also get the generic comment notice.
async fn sync_mentions(comment: &Comment, card: &Card, board: &Board, author: &User) -> laravel::Result<Vec<u64>> {
    let members = board.mentionable_members().get().await?;
    let already: Vec<u64> = comment.mentions().get().await?.iter().map(|user| user.id).collect();
    let mentioned = Comment::mentioned_in(&comment.body, &members);
    let ids: Vec<u64> = mentioned.iter().map(|member| member.id).collect();
    comment.mentions().sync(&ids).await?;

    for member in mentioned
        .iter()
        .filter(|member| member.id != author.id && !already.contains(&member.id))
    {
        notification::to(*member)
            .send(CommentMention::new(card, board, author))
            .await?;
    }

    Ok(ids)
}

async fn card_and_board_of(comment: &Comment) -> laravel::Result<(Card, Board)> {
    let card = Card::find_or_fail(comment.card_id).await?;
    let board = cards::board_of(&card).await?;

    Ok((card, board))
}
