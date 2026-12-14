use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::time::ToSpan;
use serde_json::json;

use crate::http::handlers::oauth::failure;
use crate::models::{AccessToken, AuthorizationCode, OauthClient, RefreshToken, TokenKind, TokenScope};
use crate::oauth;

/// An access token lasts an hour. An agent that wants to stay connected longer asks for
/// `offline_access` and refreshes it.
const LIFETIME_IN_SECONDS: i64 = 3600;

#[laravel::input]
pub struct Exchange {
    grant_type: Option<String>,
    code: Option<String>,
    refresh_token: Option<String>,
    client_id: Option<String>,
    redirect_uri: Option<String>,
    code_verifier: Option<String>,
    resource: Option<String>,
}

/// Where an agent picks up its access token, either with the code the person's browser handed it
/// or with the refresh token of a connection it already holds.
pub async fn store(request: Request) -> laravel::Result<Response> {
    let Ok(exchange) = request.parse::<Exchange>() else {
        return Ok(failure("invalid_request", "Send the exchange as a form body."));
    };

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

    match exchange.grant_type.as_deref() {
        Some("authorization_code") => from_code(exchange).await,
        Some("refresh_token") => from_refresh_token(exchange).await,
        _ => Ok(failure(
            "unsupported_grant_type",
            "This server exchanges authorization codes and refresh tokens.",
        )),
    }
}

/// The first token of a connection. Clients are public, so the proof is PKCE: only whoever
/// started the flow knows the verifier.
async fn from_code(exchange: Exchange) -> laravel::Result<Response> {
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
    let connection = create!(AccessToken {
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

    let refresh = match code.offline_access {
        true => Some(RefreshToken::issue(connection.id).await?),
        false => None,
    };

    Ok(issued(&secret, code.scope, refresh.as_deref()))
}

/// The hour is up and the agent wants another one. The refresh token rotates: the one it sends
/// dies here, and a connection whose dead token comes back again is one somebody copied.
async fn from_refresh_token(exchange: Exchange) -> laravel::Result<Response> {
    let dead = || failure("invalid_grant", "This refresh token is not a live one.");

    let Some(refresh) = RefreshToken::presented(exchange.refresh_token.as_deref().unwrap_or_default()).await? else {
        return Ok(dead());
    };
    let Some(connection) = AccessToken::find(refresh.access_token_id).await? else {
        return Ok(dead());
    };
    let Some(client) = OauthClient::find(connection.oauth_client_id.unwrap_or_default()).await? else {
        return Ok(dead());
    };

    // Rotated away and back again: whoever sends it is not alone in holding it...
    if refresh.used_at.is_some() {
        AccessToken::revoke_connection(connection.user_id, client.id).await?;

        return Ok(failure(
            "invalid_grant",
            "This refresh token was already used. The connection has been revoked: ask the person again.",
        ));
    }

    if exchange.client_id.as_deref() != Some(client.client_id.as_str()) {
        return Ok(failure(
            "invalid_grant",
            "This refresh token belongs to another client.",
        ));
    }

    if !refresh.is_live() || connection.revoked_at.is_some() {
        return Ok(dead());
    }

    if !refresh.claim().await? {
        AccessToken::revoke_connection(connection.user_id, client.id).await?;

        return Ok(dead());
    }

    let (secret, token_hash) = AccessToken::generate();
    let mut connection = connection;
    update!(connection {
        token_hash,
        expires_at: Some(laravel::now().plus(LIFETIME_IN_SECONDS.seconds()))
    })
    .await?;

    let rotated = RefreshToken::issue(connection.id).await?;

    Ok(issued(&secret, connection.scope, Some(&rotated)))
}

/// The answer an agent reads, with its new credentials and what they reach.
fn issued(secret: &str, scope: TokenScope, refresh_token: Option<&str>) -> Response {
    let mut answer = json!({
        "access_token": secret,
        "token_type": "Bearer",
        "expires_in": LIFETIME_IN_SECONDS,
        "scope": granted(scope, refresh_token.is_some()),
    });

    if let Some(refresh_token) = refresh_token {
        answer["refresh_token"] = json!(refresh_token);
    }

    Json(answer).with_header("cache-control", "no-store").into_response()
}

/// `write` includes `read`, so a connection that may write says both.
fn granted(scope: TokenScope, offline: bool) -> String {
    let mut granted = match scope {
        TokenScope::Write => format!("{} {}", oauth::READ, oauth::WRITE),
        TokenScope::Read => oauth::READ.to_string(),
    };

    if offline {
        granted.push(' ');
        granted.push_str(oauth::OFFLINE_ACCESS);
    }

    granted
}
