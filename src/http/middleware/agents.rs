use laravel::auth::Authenticate;
use laravel::http::middleware::Throttle;
use laravel::http::{Next, StatusCode, middleware};
use laravel::prelude::*;
use serde_json::json;

use crate::http::guards::{AccessTokens, presented_token};
use crate::http::handlers::mcp;
use crate::oauth;

/// Calls a connection may make in a minute, counted per token rather than per person, so one
/// runaway agent cannot starve the others.
const CALLS_PER_MINUTE: u32 = 120;

/// A browser may only reach `/mcp` from Cascadia itself: a page on another site must not be able
/// to drive someone's agent connection. Agents send no `Origin` at all.
#[middleware]
pub async fn verify_origin(request: Request, next: Next) -> Response {
    if let Some(origin) = request.header("origin")
        && !is_our_own(origin)
    {
        return Json(json!({ "error": "This origin may not call the MCP endpoint." }))
            .with_status(StatusCode::FORBIDDEN)
            .into_response();
    }

    next.run(request).await
}

/// Lets through only calls carrying a live personal or OAuth token, and answers the rest with the
/// bearer challenge MCP clients look for before they start an authorization flow.
#[middleware]
pub async fn authenticate_agent(request: Request, next: Next) -> laravel::Result<Response> {
    match Authenticate::via::<AccessTokens>().handle(request, next).await {
        Err(error) if error.status() == StatusCode::UNAUTHORIZED => Ok(challenge()),
        outcome => outcome,
    }
}

#[middleware]
pub async fn throttle_agent(request: Request, next: Next) -> laravel::Result<Response> {
    let token = presented_token(&request).await?.or_abort(401)?;

    Throttle::per_minute(CALLS_PER_MINUTE)
        .bucket("mcp")
        .by(format!("token:{}", token.id))
        .handle(request, next)
        .await
}

/// Laravel rejects a body that isn't valid JSON before a handler runs. Reading it here, while the
/// body is still ours, turns that into the JSON-RPC parse error an agent knows how to read.
#[middleware]
pub async fn read_call(mut request: Request, next: Next) -> laravel::Result<Response> {
    match request.load_input().await {
        Ok(()) => Ok(next.run(request).await),
        Err(error) if error.status() == StatusCode::BAD_REQUEST => Ok(mcp::parse_error()),
        Err(error) => Err(error),
    }
}

fn challenge() -> Response {
    Json(json!({
        "error": "invalid_token",
        "error_description": "Send a Cascadia access token in the Authorization: Bearer header.",
    }))
    .with_status(StatusCode::UNAUTHORIZED)
    .with_header(
        "www-authenticate",
        format!(
            r#"Bearer resource_metadata="{}", scope="read write""#,
            oauth::resource_metadata_url()
        ),
    )
    .into_response()
}

/// Compared against `APP_URL` rather than the request's own host, so a forged `Host` header
/// cannot make a foreign origin look like ours.
fn is_our_own(origin: &str) -> bool {
    origin.eq_ignore_ascii_case(laravel::config().app.url.trim_end_matches('/'))
}
