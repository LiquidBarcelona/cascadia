use laravel::auth::RequestGuard;
use laravel::container::singleton;
use laravel::prelude::*;

use crate::models::{AccessToken, User};

/// Authenticates `/mcp` calls from an `Authorization: Bearer` header. A token in the query
/// string is never read: URLs end up in logs and browser history.
#[singleton]
pub struct AccessTokens;

impl RequestGuard for AccessTokens {
    type User = User;

    async fn user(&self, request: &Request) -> laravel::Result<Option<User>> {
        let Some(token) = presented_token(request).await? else {
            return Ok(None);
        };

        User::find(token.user_id).await
    }
}

/// The live token behind the request, looked up once per request so the guard, the throttle and
/// the handler share one query.
pub async fn presented_token(request: &Request) -> laravel::Result<Option<AccessToken>> {
    let Some(secret) = request.bearer_token() else {
        return Ok(None);
    };

    live_token(AccessToken::hash(secret)).await
}

#[laravel::once]
async fn live_token(hash: String) -> laravel::Result<Option<AccessToken>> {
    AccessToken::first_where(AccessToken::token_hash.eq(hash) & AccessToken::is_live()).await
}
