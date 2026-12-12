use laravel::broadcast::{Channels, Member};
use laravel::prelude::*;
use serde_json::json;

use crate::models::{Board, BoardPolicy, User};

pub fn routes(channel: &mut Channels) {
    channel.private("boards.{board}", board);
    channel.presence("boards.{board}", viewers);
    channel.private("users.{user}", user);
}

async fn board(board: Board, Authenticated(user): Authenticated<User>) -> laravel::Result<bool> {
    user.can(BoardPolicy::view, &board).await
}

/// Who is looking at the board right now. The name is on every tile and in the header, so
/// everyone who may see the board may see it.
async fn viewers(board: Board, Authenticated(user): Authenticated<User>) -> laravel::Result<Option<Member>> {
    if !user.can(BoardPolicy::view, &board).await? {
        return Ok(None);
    }

    Ok(Some(Member::new(
        user.id.to_string(),
        json!({ "id": user.id, "name": user.name }),
    )?))
}

/// Each user's own channel, where their notices arrive.
async fn user(Params(id): Params<u64>, Authenticated(viewer): Authenticated<User>) -> bool {
    id == viewer.id
}
