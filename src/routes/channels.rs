use laravel::broadcast::Channels;
use laravel::prelude::*;

use crate::models::{Board, BoardPolicy, User};

pub fn routes(channel: &mut Channels) {
    channel.private("boards.{board}", board);
}

async fn board(board: Board, Authenticated(user): Authenticated<User>) -> laravel::Result<bool> {
    user.can(BoardPolicy::view, &board).await
}
