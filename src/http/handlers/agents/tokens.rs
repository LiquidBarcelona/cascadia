use laravel::db::Json;
use laravel::inertia;
use laravel::model::create;
use laravel::prelude::*;
use laravel::validation::invalid;
use serde_json::json;

use crate::http::handlers::agents;
use crate::lang::t;
use crate::models::{AccessToken, TokenKind, TokenScope, User, Workspace};

pub mod revocations;

#[laravel::input]
#[validate(authenticated)]
pub struct NewToken {
    #[validate(
        required.message("validation.token_name_required"),
        max_length(255).message("validation.name_too_long"),
    )]
    name: String,
    #[validate(required.message("validation.token_scope_required"))]
    scope: TokenScope,
    all_workspaces: bool,
    #[validate(required_if(all_workspaces, false).message("validation.token_workspaces_required"))]
    workspace_ids: Option<Vec<u64>>,
}

/// Creates a personal token. Its secret travels once, in this response's flash, and is never
/// readable again: only its hash is stored.
pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<NewToken>,
) -> laravel::Result<Redirect> {
    let workspace_ids = if input.all_workspaces {
        None
    } else {
        let mut chosen = input.workspace_ids.unwrap_or_default();
        chosen.sort_unstable();
        chosen.dedup();
        let reachable = user
            .workspaces()
            .query()
            .filter(Workspace::id.is_in(chosen.as_slice()))
            .count()
            .await?;
        if chosen.is_empty() || reachable != chosen.len() as u64 {
            invalid!(workspace_ids => t("validation.token_workspaces_required"));
        }
        Some(Json(chosen))
    };

    let (secret, token_hash) = AccessToken::generate();
    let token = create!(AccessToken {
        user: &user,
        name: input.name,
        kind: TokenKind::Personal,
        scope: input.scope,
        workspace_ids,
        token_hash,
    })
    .await?;

    inertia::flash("created_token", json!({ "name": token.name, "secret": secret }))?;

    Ok(redirect!(agents::index))
}
