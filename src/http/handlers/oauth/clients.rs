use laravel::db::Json as Jsonb;
use laravel::http::StatusCode;
use laravel::model::create;
use laravel::prelude::*;
use serde_json::json;

use crate::http::handlers::oauth::failure;
use crate::models::OauthClient;
use crate::oauth;

#[laravel::input]
pub struct Registration {
    client_name: Option<String>,
    logo_uri: Option<String>,
    redirect_uris: Option<Vec<String>>,
}

/// Dynamic client registration (RFC 7591). Deprecated in the standard, still how most agents
/// introduce themselves. Anyone may register: a client is only ever as powerful as the person
/// who later approves it on the consent screen.
pub async fn store(request: Request) -> laravel::Result<Response> {
    let Ok(registration) = request.parse::<Registration>() else {
        return Ok(failure(
            "invalid_client_metadata",
            "Send a JSON body with the client's redirect_uris.",
        ));
    };

    let redirect_uris = registration.redirect_uris.unwrap_or_default();
    if redirect_uris.is_empty() || !redirect_uris.iter().all(|uri| oauth::is_allowed_redirect(uri)) {
        return Ok(failure(
            "invalid_redirect_uri",
            "Every redirect_uri must be an https URL or a loopback address, without a fragment.",
        ));
    }

    let name = registration
        .client_name
        .filter(|name| !name.trim().is_empty())
        .unwrap_or_else(|| oauth::host_of(&redirect_uris[0]));

    let client = create!(OauthClient {
        client_id: laravel::str::random(32),
        name: name.chars().take(100).collect::<String>(),
        logo_uri: registration.logo_uri.filter(|uri| uri.starts_with("https://")),
        redirect_uris: Jsonb(redirect_uris),
    })
    .await?;

    Ok(Json(json!({
        "client_id": client.client_id,
        "client_id_issued_at": client.created_at.as_second(),
        "client_name": client.name,
        "logo_uri": client.logo_uri,
        "redirect_uris": client.redirect_uris,
        "grant_types": ["authorization_code", "refresh_token"],
        "response_types": ["code"],
        "token_endpoint_auth_method": "none",
    }))
    .with_status(StatusCode::CREATED)
    .with_header("cache-control", "no-store")
    .into_response())
}
