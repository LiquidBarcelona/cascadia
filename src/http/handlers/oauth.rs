use laravel::http::StatusCode;
use laravel::prelude::*;
use serde_json::json;

pub mod authorizations;
pub mod clients;
pub mod metadata;
pub mod tokens;

/// An OAuth error as a client reads it (RFC 6749 §5.2): a code it can act on and a sentence for
/// the person who will have to fix it. Every refusal here is a bad request: these endpoints take
/// no credentials of their own, so none of them can fail to authenticate.
pub fn failure(code: &str, description: &str) -> Response {
    Json(json!({ "error": code, "error_description": description }))
        .with_status(StatusCode::BAD_REQUEST)
        .with_header("cache-control", "no-store")
        .into_response()
}
