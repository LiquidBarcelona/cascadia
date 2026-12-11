use laravel::broadcast::Channels;
use laravel::prelude::*;

use crate::models::{Board, BoardPolicy, User};

pub fn routes(channel: &mut Channels) {
    channel.private("boards.{board}", board);
    channel.private("users.{user}", user);
}

async fn board(board: Board, Authenticated(user): Authenticated<User>) -> laravel::Result<bool> {
    user.can(BoardPolicy::view, &board).await
}

/// Each user's own channel, where their notices arrive.
async fn user(Params(id): Params<u64>, Authenticated(viewer): Authenticated<User>) -> bool {
    id == viewer.id
}
