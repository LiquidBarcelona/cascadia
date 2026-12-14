use laravel::http::middleware::Throttle;
use laravel::prelude::*;

use crate::http::handlers::oauth;

/// The authorization server's machine-facing endpoints: discovery, client registration and the
/// token exchange. Agents call them without a session, so they live outside the web group, and
/// the consent screen, which a person does see, stays in `web.rs`.
pub fn routes(route: &mut Router) {
    route.get("/.well-known/oauth-protected-resource", oauth::metadata::resource);
    route.get("/.well-known/oauth-protected-resource/mcp", oauth::metadata::resource);
    route.get("/.well-known/oauth-authorization-server", oauth::metadata::server);

    route
        .post("/oauth/register", oauth::clients::store)
        .middleware(Throttle::per_minute(20).bucket("oauth-register"));

    route.post("/oauth/token", oauth::tokens::store);
}
