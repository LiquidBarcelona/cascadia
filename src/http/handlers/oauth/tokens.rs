use laravel::model::create;
use laravel::prelude::*;
use laravel::time::ToSpan;
use serde_json::json;

use crate::http::handlers::oauth::failure;
use crate::models::{AccessToken, AuthorizationCode, OauthClient, TokenKind, TokenScope};
use crate::oauth;

/// An access token lasts an hour. An agent that wants to stay connected longer asks for
/// `offline_access` and refreshes it.
const LIFETIME_IN_SECONDS: i64 = 3600;

#[laravel::input]
pub struct Exchange {
    grant_type: Option<String>,
    code: Option<String>,
    client_id: Option<String>,
    redirect_uri: Option<String>,
    code_verifier: Option<String>,
    resource: Option<String>,
}

/// Turns the code the person's browser handed the agent into the token it calls `/mcp` with.
/// Clients are public, so the proof is PKCE: only whoever started the flow knows the verifier.
pub async fn store(request: Request) -> laravel::Result<Response> {
    let Ok(exchange) = request.parse::<Exchange>() else {
        return Ok(failure("invalid_request", "Send the exchange as a form body."));
    };

    if exchange.grant_type.as_deref() != Some("authorization_code") {
        return Ok(failure(
            "unsupported_grant_type",
            "This server exchanges authorization codes.",
        ));
    }

    if exchange
        .resource
        .as_deref()
        .is_some_and(|resource| !oauth::is_our_resource(resource))
    {
        return Ok(failure(
            "invalid_target",
            "This server only grants access to its own MCP endpoint.",
        ));
    }

    let Some(code) = AuthorizationCode::presented(exchange.code.as_deref().unwrap_or_default()).await? else {
        return Ok(failure("invalid_grant", "This authorization code is not a live one."));
    };

    let client = OauthClient::find_or_fail(code.oauth_client_id).await?;
    if exchange.client_id.as_deref() != Some(client.client_id.as_str())
        || exchange.redirect_uri.as_deref() != Some(code.redirect_uri.as_str())
    {
        return Ok(failure(
            "invalid_grant",
            "This authorization code was issued to another client or callback.",
        ));
    }

    // A code that comes back twice is one somebody else may be holding: the whole connection goes...
    if !code.claim().await? {
        AccessToken::revoke_connection(code.user_id, client.id).await?;

        return Ok(failure("invalid_grant", "This authorization code was already used."));
    }

    if !code.expires_at.is_future() {
        return Ok(failure("invalid_grant", "This authorization code has expired."));
    }

    let verifier = exchange.code_verifier.as_deref().unwrap_or_default();
    if oauth::challenge_for(verifier) != code.code_challenge {
        return Ok(failure(
            "invalid_grant",
            "The code_verifier does not match the code_challenge this code was issued for.",
        ));
    }

    AccessToken::revoke_connection(code.user_id, client.id).await?;

    let (secret, token_hash) = AccessToken::generate();
    create!(AccessToken {
        user_id: code.user_id,
        oauth_client_id: Some(client.id),
        name: &client.name,
        kind: TokenKind::Oauth,
        scope: code.scope,
        workspace_ids: code.workspace_ids.clone(),
        token_hash,
        expires_at: Some(laravel::now().plus(LIFETIME_IN_SECONDS.seconds())),
    })
    .await?;

    Ok(Json(json!({
        "access_token": secret,
        "token_type": "Bearer",
        "expires_in": LIFETIME_IN_SECONDS,
        "scope": granted(code.scope),
    }))
    .with_header("cache-control", "no-store")
    .into_response())
}

/// `write` includes `read`, so a connection that may write says both.
fn granted(scope: TokenScope) -> String {
    match scope {
        TokenScope::Write => format!("{} {}", oauth::READ, oauth::WRITE),
        TokenScope::Read => oauth::READ.to_string(),
    }
}
