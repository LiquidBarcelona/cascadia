use laravel::prelude::*;
use serde_json::{Value, json};

use crate::oauth;

/// What the MCP endpoint answers for (RFC 9728): the resource an agent asks a token for, and the
/// server that issues it.
pub async fn resource() -> Json<Value> {
    Json(json!({
        "resource": oauth::resource(),
        "authorization_servers": [oauth::issuer()],
        "scopes_supported": [oauth::READ, oauth::WRITE],
        "bearer_methods_supported": ["header"],
        "resource_name": laravel::config().app.name,
        "resource_documentation": laravel::url::to("/settings/agents"),
    }))
}

/// How to get that token (RFC 8414). Cascadia issues them itself, to public clients with PKCE.
pub async fn server() -> Json<Value> {
    Json(json!({
        "issuer": oauth::issuer(),
        "authorization_endpoint": laravel::url::to("/oauth/authorize"),
        "token_endpoint": laravel::url::to("/oauth/token"),
        "registration_endpoint": laravel::url::to("/oauth/register"),
        "scopes_supported": [oauth::READ, oauth::WRITE, oauth::OFFLINE_ACCESS],
        "response_types_supported": ["code"],
        "response_modes_supported": ["query"],
        "grant_types_supported": ["authorization_code", "refresh_token"],
        "token_endpoint_auth_methods_supported": ["none"],
        "code_challenge_methods_supported": ["S256"],
        "client_id_metadata_document_supported": true,
        "authorization_response_iss_parameter_supported": true,
        "service_documentation": laravel::url::to("/settings/agents"),
    }))
}
