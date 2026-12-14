//! The OAuth 2.1 authorization server Cascadia runs for its own MCP endpoint.
//!
//! Cascadia is both the authorization server and the protected resource: the issuer is the
//! application's own URL and the only resource is the MCP endpoint, written exactly as the person
//! pastes it into their agent.

pub mod client_metadata;

use base64::Engine;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use sha2::{Digest, Sha256};
use url::{Host, Url};

/// Granted together with `write`, which includes it.
pub const READ: &str = "read";
pub const WRITE: &str = "write";
/// Asked for by clients that want a refresh token, so they outlive the access token's hour.
pub const OFFLINE_ACCESS: &str = "offline_access";

pub fn issuer() -> String {
    laravel::url::to("/")
}

/// The only resource this server protects, and the only value its `resource` parameters accept.
pub fn resource() -> String {
    laravel::url::to("/mcp")
}

pub fn resource_metadata_url() -> String {
    laravel::url::to("/.well-known/oauth-protected-resource/mcp")
}

/// A callback Cascadia may send a person back to: https anywhere, or plain http on a loopback
/// address, where an agent running on the person's own computer listens.
pub fn is_allowed_redirect(uri: &str) -> bool {
    let Ok(url) = Url::parse(uri) else {
        return false;
    };

    if !carries_nothing_else(&url) {
        return false;
    }

    match url.scheme() {
        "https" => true,
        "http" => is_loopback(&url),
        _ => false,
    }
}

/// Registered callbacks are compared exactly, except for the port of a loopback address: an agent
/// only learns which port it listens on when it opens the listener.
pub fn redirect_matches(registered: &str, asked: &str) -> bool {
    if registered == asked {
        return true;
    }

    let (Ok(registered), Ok(asked)) = (Url::parse(registered), Url::parse(asked)) else {
        return false;
    };

    carries_nothing_else(&asked)
        && is_loopback(&registered)
        && is_loopback(&asked)
        && registered.scheme() == asked.scheme()
        && registered.host() == asked.host()
        && registered.path() == asked.path()
        && registered.query() == asked.query()
}

/// The host a person sees on the consent screen, to recognize where they are about to be sent.
pub fn host_of(uri: &str) -> String {
    Url::parse(uri)
        .ok()
        .and_then(|url| url.host_str().map(str::to_string))
        .unwrap_or_else(|| uri.to_string())
}

pub fn is_loopback_uri(uri: &str) -> bool {
    Url::parse(uri).is_ok_and(|url| is_loopback(&url))
}

/// A callback is an address to come back to, nothing more: a fragment or credentials smuggled
/// into it would be carried along without ever being compared with the registered one.
fn carries_nothing_else(url: &Url) -> bool {
    url.fragment().is_none() && url.username().is_empty() && url.password().is_none()
}

fn is_loopback(url: &Url) -> bool {
    match url.host() {
        Some(Host::Domain("localhost")) => true,
        Some(Host::Ipv4(address)) => address.is_loopback(),
        Some(Host::Ipv6(address)) => address.is_loopback(),
        _ => false,
    }
}

/// Only the fingerprint of a secret ever reaches the database, so a leaked copy of it never
/// yields a live token or code.
pub fn fingerprint(secret: &str) -> String {
    hex::encode(Sha256::digest(secret.as_bytes()))
}

/// The PKCE challenge of a verifier (S256, the only method this server takes). The token endpoint
/// hashes the verifier the agent finally sends and compares it with the challenge it kept.
pub fn challenge_for(verifier: &str) -> String {
    URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()))
}

/// A challenge as RFC 7636 writes it: 43 to 128 characters of base64url.
pub fn is_well_formed_challenge(challenge: &str) -> bool {
    (43..=128).contains(&challenge.len())
        && challenge
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'.' | b'_' | b'~'))
}

/// Whether a `resource` parameter names the one resource this server protects.
pub fn is_our_resource(resource: &str) -> bool {
    resource.trim_end_matches('/') == self::resource()
}

/// The agent's callback with the answer's parameters added. Every answer carries `iss`, so a
/// client that talks to several servers can tell which one replied (RFC 9207).
pub fn callback(redirect_uri: &str, answer: &[(&str, &str)]) -> String {
    let Ok(mut url) = Url::parse(redirect_uri) else {
        return redirect_uri.to_string();
    };

    {
        let mut query = url.query_pairs_mut();
        for (name, value) in answer {
            query.append_pair(name, value);
        }
        query.append_pair("iss", &issuer());
    }

    url.into()
}
