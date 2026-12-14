//! Client ID Metadata Documents: an agent whose `client_id` is an https URL introduces itself by
//! publishing a document there, instead of registering beforehand.
//!
//! Downloading a document a stranger names is a request this server makes on their behalf, so the
//! address is resolved first and anything that leads back inside — a private network, this
//! machine, a link-local metadata service — is refused before a single byte is sent.

use std::net::{IpAddr, Ipv4Addr, Ipv6Addr};

use laravel::http::client::{self, StreamedResponse, reqwest};
use laravel::stream::TryStreamExt;
use laravel::time::ToSpan;
use serde::Deserialize;
use url::{Host, Url};

use crate::oauth;

/// Big enough for any honest document, small enough that a hostile one cannot fill this server's
/// memory.
const LIMIT_IN_BYTES: usize = 64 * 1024;
const TIMEOUT_IN_SECONDS: i64 = 5;
/// As long as a URL may be and still be stored: `oauth_clients` keeps the `client_id` and the
/// logo in `varchar(255)` columns, and no honest agent publishes either any longer than that.
const URL_LIMIT_IN_CHARS: usize = 255;

/// What Cascadia reads out of the document: who the agent is and where it may be sent back to.
#[derive(Debug, Deserialize)]
pub struct Document {
    client_id: Option<String>,
    client_name: Option<String>,
    logo_uri: Option<String>,
    #[serde(default)]
    redirect_uris: Vec<String>,
}

/// Whether a `client_id` names a document to download, rather than one this server handed out
/// through dynamic registration.
pub fn is_document_url(client_id: &str) -> bool {
    client_id.starts_with("https://")
        && client_id.chars().count() <= URL_LIMIT_IN_CHARS
        && Url::parse(client_id).is_ok_and(|url| url.host().is_some())
}

/// The agent's document, or nothing at all if it cannot be trusted or reached. Every refusal
/// looks the same from here: the caller only ever learns that this agent is not usable.
pub async fn fetch(client_id: &str) -> Option<Document> {
    let url = Url::parse(client_id).ok()?;

    if !leads_somewhere_public(&url).await {
        return None;
    }

    let response = client::get(url.as_str())
        .header("accept", "application/json")
        .timeout(TIMEOUT_IN_SECONDS.seconds())
        // A redirect would be a second address, and nobody checked that one...
        .configure_transport(|transport| transport.redirect(reqwest::redirect::Policy::none()))
        .stream()
        .await
        .ok()?;

    if !response.successful() {
        return None;
    }

    let body = read_at_most(response, LIMIT_IN_BYTES).await?;
    let document: Document = serde_json::from_slice(&body).ok()?;

    document.answers_for(client_id).then_some(document)
}

impl Document {
    /// The agent's name, falling back to the host of its document: a person recognizes
    /// `claude.ai` even when the document forgot to name itself.
    pub fn name(&self) -> String {
        self.client_name
            .as_deref()
            .map(str::trim)
            .filter(|name| !name.is_empty())
            .map(str::to_string)
            .unwrap_or_else(|| oauth::host_of(self.client_id.as_deref().unwrap_or_default()))
            .chars()
            .take(100)
            .collect()
    }

    pub fn logo_uri(&self) -> Option<String> {
        self.logo_uri
            .clone()
            .filter(|uri| uri.starts_with("https://") && uri.chars().count() <= URL_LIMIT_IN_CHARS)
    }

    pub fn redirect_uris(&self) -> Vec<String> {
        self.redirect_uris.clone()
    }

    /// A document is only this agent's if it says so itself, and it is only usable if every
    /// callback it names is one this server would let a client register.
    fn answers_for(&self, client_id: &str) -> bool {
        self.client_id.as_deref() == Some(client_id)
            && !self.redirect_uris.is_empty()
            && self.redirect_uris.iter().all(|uri| oauth::is_allowed_redirect(uri))
    }
}

/// Whether the document's address is an https one that resolves only to addresses out on the
/// public internet.
async fn leads_somewhere_public(url: &Url) -> bool {
    if url.scheme() != "https" || url.fragment().is_some() || !url.username().is_empty() || url.password().is_some() {
        return false;
    }

    match url.host() {
        Some(Host::Ipv4(address)) => is_public(IpAddr::V4(address)),
        Some(Host::Ipv6(address)) => is_public(IpAddr::V6(address)),
        Some(Host::Domain(name)) => resolves_publicly(name, url.port_or_known_default().unwrap_or(443)).await,
        None => false,
    }
}

/// Every address a name resolves to has to be public: one private answer among them is enough to
/// reach inside, and which one the connection picks is not ours to choose.
async fn resolves_publicly(name: &str, port: u16) -> bool {
    let Ok(addresses) = tokio::net::lookup_host((name, port)).await else {
        return false;
    };

    let mut addresses = addresses.peekable();

    addresses.peek().is_some() && addresses.all(|address| is_public(address.ip()))
}

fn is_public(address: IpAddr) -> bool {
    match address {
        IpAddr::V4(address) => is_public_v4(address),
        IpAddr::V6(address) => match address.to_ipv4_mapped() {
            Some(mapped) => is_public_v4(mapped),
            None => is_public_v6(address),
        },
    }
}

fn is_public_v4(address: Ipv4Addr) -> bool {
    let [first, second, ..] = address.octets();

    !address.is_private()
        && !address.is_loopback()
        && !address.is_link_local()
        && !address.is_unspecified()
        && !address.is_multicast()
        && !address.is_broadcast()
        // Carrier-grade NAT (100.64.0.0/10) and this network (0.0.0.0/8), as private as the rest.
        && !(first == 100 && (64..128).contains(&second))
        && first != 0
}

fn is_public_v6(address: Ipv6Addr) -> bool {
    let first = address.segments()[0];

    !address.is_loopback()
        && !address.is_unspecified()
        && !address.is_multicast()
        // Unique local (fc00::/7) and link-local (fe80::/10).
        && first & 0xfe00 != 0xfc00
        && first & 0xffc0 != 0xfe80
}

/// The body, as long as it stays within the budget. A document that keeps coming is one nobody
/// wants to finish reading.
async fn read_at_most(response: StreamedResponse, limit: usize) -> Option<Vec<u8>> {
    let mut chunks = response.chunks();
    let mut body = Vec::new();

    while let Some(chunk) = chunks.try_next().await.ok()? {
        body.extend_from_slice(&chunk);

        if body.len() > limit {
            return None;
        }
    }

    Some(body)
}
