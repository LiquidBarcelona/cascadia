use laravel::db::Json as Jsonb;
use laravel::head::{self, Head};
use laravel::inertia::{self, HttpResponse, props};
use laravel::model::create;
use laravel::prelude::*;
use laravel::validation::invalid;
use serde_json::json;

use crate::lang::t;
use crate::models::{AuthorizationCode, OauthClient, TokenScope, User, Workspace};
use crate::oauth;

#[laravel::query]
pub struct Authorization {
    client_id: Option<String>,
    redirect_uri: Option<String>,
    response_type: Option<String>,
    code_challenge: Option<String>,
    code_challenge_method: Option<String>,
    state: Option<String>,
    scope: Option<String>,
    resource: Option<String>,
}

/// The consent screen. A person reaches it from their agent, signs in if they have to, and
/// decides what the agent may do and where.
pub async fn create(
    Authenticated(user): Authenticated<User>,
    Query(asked): Query<Authorization>,
) -> laravel::Result<Response> {
    let (client, redirect_uri) = agent_of(asked.client_id.as_deref(), asked.redirect_uri.as_deref()).await?;

    if let Some((error, description)) = asked.fault() {
        let answer = [("error", error), ("error_description", description)];

        return Ok(Redirect::to(back_to(&redirect_uri, asked.state.as_deref(), &answer)).into_response());
    }

    let workspaces = user.workspaces().query().order_by(Workspace::name).get().await?;

    head::merge(Head::new().title(t("titles.authorize")));

    Ok(inertia::render(
        "oauth/Authorize",
        props! {
            client => json!({
                "name": client.name,
                "logo_uri": client.logo_uri,
                "redirect_host": oauth::host_of(&redirect_uri),
                "is_local": oauth::is_loopback_uri(&redirect_uri),
            }),
            workspaces => workspaces
                .iter()
                .map(|workspace| json!({ "id": workspace.id, "name": workspace.name }))
                .collect::<Vec<_>>(),
            permission => permission_asked(asked.scope.as_deref()),
            request => json!({
                "client_id": client.client_id,
                "redirect_uri": redirect_uri,
                "code_challenge": asked.code_challenge,
                "state": asked.state,
                "resource": asked.resource,
                "offline_access": asked.wants_offline_access(),
            }),
        },
    )
    .into_response()
    // Nobody may frame the consent screen into tricking a person to approve an agent...
    .with_header("x-frame-options", "DENY")
    .with_header("content-security-policy", "frame-ancestors 'none'"))
}

#[laravel::input]
#[validate(authenticated)]
pub struct Decision {
    client_id: Option<String>,
    redirect_uri: Option<String>,
    code_challenge: Option<String>,
    state: Option<String>,
    resource: Option<String>,
    decision: Option<String>,
    scope: Option<TokenScope>,
    #[serde(default)]
    offline_access: bool,
    #[serde(default)]
    include_future: bool,
    #[serde(default)]
    workspace_ids: Vec<u64>,
}

/// What the person decided on the consent screen. Everything the agent asked for travels back
/// with the form and is checked again here: the screen is a courier, not a source of truth.
pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(decision): Valid<Decision>,
) -> laravel::Result<HttpResponse> {
    let (client, redirect_uri) = agent_of(decision.client_id.as_deref(), decision.redirect_uri.as_deref()).await?;
    let state = decision.state.as_deref();

    if decision.decision.as_deref() != Some("allow") {
        let answer = [
            ("error", "access_denied"),
            ("error_description", "The person did not allow this agent."),
        ];

        return inertia::location(back_to(&redirect_uri, state, &answer));
    }

    let Some(challenge) = decision
        .code_challenge
        .filter(|challenge| oauth::is_well_formed_challenge(challenge))
    else {
        laravel::abort!(400, t("agents.consent.tampered"));
    };
    if decision
        .resource
        .as_deref()
        .is_some_and(|resource| !oauth::is_our_resource(resource))
    {
        laravel::abort!(400, t("agents.consent.tampered"));
    }

    let (code, code_hash) = AuthorizationCode::generate();
    create!(AuthorizationCode {
        oauth_client: &client,
        user: &user,
        code_hash,
        redirect_uri: &redirect_uri,
        code_challenge: challenge,
        scope: decision.scope.unwrap_or(TokenScope::Write),
        offline_access: decision.offline_access,
        workspace_ids: reached_workspaces(&user, &decision.workspace_ids, decision.include_future).await?,
        expires_at: AuthorizationCode::expiry(),
    })
    .await?;

    inertia::location(back_to(&redirect_uri, state, &[("code", &code)]))
}

/// The workspaces the connection reaches, out of the person's own. Every workspace plus the ones
/// they join later is stored as "no list at all", the same as a personal token.
async fn reached_workspaces(
    user: &User,
    chosen: &[u64],
    include_future: bool,
) -> laravel::Result<Option<Jsonb<Vec<u64>>>> {
    let mine: Vec<u64> = user
        .workspaces()
        .query()
        .get()
        .await?
        .iter()
        .map(|workspace| workspace.id)
        .collect();
    let reached: Vec<u64> = mine.iter().copied().filter(|id| chosen.contains(id)).collect();

    if include_future && reached.len() == mine.len() {
        return Ok(None);
    }

    if reached.is_empty() {
        invalid!(workspace_ids => t("validation.token_workspaces_required"));
    }

    Ok(Some(Jsonb(reached)))
}

impl Authorization {
    /// Whether the agent asked to stay connected past the hour its access token lasts.
    fn wants_offline_access(&self) -> bool {
        self.scope
            .as_deref()
            .unwrap_or_default()
            .split_whitespace()
            .any(|asked| asked == oauth::OFFLINE_ACCESS)
    }

    /// What is wrong with the request: the code the agent reads and the sentence it shows.
    fn fault(&self) -> Option<(&'static str, &'static str)> {
        if self.response_type.as_deref() != Some("code") {
            return Some((
                "unsupported_response_type",
                "This server only issues authorization codes: ask for response_type=code.",
            ));
        }

        if self.code_challenge_method.as_deref() != Some("S256") {
            return Some(("invalid_request", "PKCE is required: send code_challenge_method=S256."));
        }

        if !self
            .code_challenge
            .as_deref()
            .is_some_and(oauth::is_well_formed_challenge)
        {
            return Some((
                "invalid_request",
                "Send a code_challenge of 43 to 128 base64url characters.",
            ));
        }

        if self
            .resource
            .as_deref()
            .is_some_and(|resource| !oauth::is_our_resource(resource))
        {
            return Some((
                "invalid_target",
                "This server only grants access to its own MCP endpoint.",
            ));
        }

        None
    }
}

/// The permission the screen starts on: the agent's own when it only asked to read, and the full
/// one otherwise, which the person can always narrow.
fn permission_asked(scope: Option<&str>) -> TokenScope {
    let asked: Vec<&str> = scope.unwrap_or_default().split_whitespace().collect();

    if asked.contains(&oauth::READ) && !asked.contains(&oauth::WRITE) {
        TokenScope::Read
    } else {
        TokenScope::Write
    }
}

/// The agent behind the request and the callback it may be sent to. A request that names neither
/// an agent nor one of its registered callbacks is shown as a page: sending the person on would
/// mean trusting an address nobody registered.
async fn agent_of(client_id: Option<&str>, asked_uri: Option<&str>) -> laravel::Result<(OauthClient, String)> {
    let Some(client) = OauthClient::connecting(client_id.unwrap_or_default()).await? else {
        laravel::abort!(400, t("agents.consent.unknown_client"));
    };

    let asked_uri = asked_uri.unwrap_or_default();
    if client.redirect_to(asked_uri).is_none() {
        laravel::abort!(400, t("agents.consent.unknown_callback"));
    }

    Ok((client, asked_uri.to_string()))
}

/// Where the person goes back to: the answer, plus the state the agent gave us so it can match
/// the answer to the request it made.
fn back_to(redirect_uri: &str, state: Option<&str>, answer: &[(&str, &str)]) -> String {
    let mut parts = answer.to_vec();
    if let Some(state) = state {
        parts.push(("state", state));
    }

    oauth::callback(redirect_uri, &parts)
}
