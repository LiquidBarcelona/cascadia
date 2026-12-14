use app::models::{
    AccessToken, AuthorizationCode, Membership, OauthClient, RefreshToken, TokenKind, TokenScope, User, Workspace,
    WorkspaceRole,
};
use app::oauth;
use laravel::db::Json;
use laravel::http::client;
use laravel::model::{create, joined, update};
use laravel::testing::TestResponse;
use laravel::testing::prelude::*;
use laravel::time::{Dates, ToSpan};
use laravel::url;
use serde_json::{Value, json};

#[laravel::test]
async fn a_call_without_a_token_points_at_the_resource_metadata(app: Application) -> laravel::Result<()> {
    app.post("/mcp")
        .json(json!({ "jsonrpc": "2.0", "id": 1, "method": "server/discover" }))
        .await
        .assert_unauthorized()
        .assert_header_contains(
            "www-authenticate",
            &format!(
                r#"resource_metadata="{}""#,
                url::to("/.well-known/oauth-protected-resource/mcp")
            ),
        )
        .assert_header_contains("www-authenticate", r#"scope="read write""#);

    Ok(())
}

#[laravel::test]
async fn it_publishes_the_resource_metadata_at_both_addresses(app: Application) -> laravel::Result<()> {
    for path in [
        "/.well-known/oauth-protected-resource/mcp",
        "/.well-known/oauth-protected-resource",
    ] {
        app.get(path)
            .await
            .assert_ok()
            .assert_json_path("resource", url::to("/mcp"))
            .assert_json_path("authorization_servers.0", url::to("/"))
            .assert_json_path("scopes_supported", json!(["read", "write"]));
    }

    Ok(())
}

#[laravel::test]
async fn it_publishes_the_authorization_server_metadata(app: Application) -> laravel::Result<()> {
    app.get("/.well-known/oauth-authorization-server")
        .await
        .assert_ok()
        .assert_json_path("issuer", url::to("/"))
        .assert_json_path("authorization_endpoint", url::to("/oauth/authorize"))
        .assert_json_path("token_endpoint", url::to("/oauth/token"))
        .assert_json_path("registration_endpoint", url::to("/oauth/register"))
        .assert_json_path("code_challenge_methods_supported", json!(["S256"]))
        .assert_json_path("grant_types_supported", json!(["authorization_code", "refresh_token"]))
        .assert_json_path("token_endpoint_auth_methods_supported", json!(["none"]))
        .assert_json_path("response_types_supported", json!(["code"]))
        .assert_json_path("scopes_supported", json!(["read", "write", "offline_access"]))
        .assert_json_path("client_id_metadata_document_supported", true)
        .assert_json_path("authorization_response_iss_parameter_supported", true);

    Ok(())
}

#[laravel::test]
async fn an_agent_registers_itself_and_gets_a_client_id(app: Application) -> laravel::Result<()> {
    let registration = app
        .post("/oauth/register")
        .json(json!({
            "client_name": "Claude",
            "logo_uri": "https://claude.ai/logo.png",
            "redirect_uris": ["https://claude.ai/api/mcp/auth_callback", "http://127.0.0.1:33418/callback"],
            "token_endpoint_auth_method": "none",
            "grant_types": ["authorization_code", "refresh_token"],
        }))
        .await;

    registration
        .assert_status(201)
        .assert_json_path("client_name", "Claude")
        .assert_json_path("token_endpoint_auth_method", "none")
        .assert_json_path("redirect_uris.0", "https://claude.ai/api/mcp/auth_callback");

    let client = OauthClient::query().first().await?.expect("the client was registered");
    assert_eq!(client.name, "Claude");
    assert_eq!(client.logo_uri.as_deref(), Some("https://claude.ai/logo.png"));
    assert_eq!(client.redirect_uris.len(), 2);
    assert_eq!(registration.json()["client_id"], json!(client.client_id));

    Ok(())
}

#[laravel::test]
async fn the_callbacks_of_the_known_agents_are_accepted(app: Application) -> laravel::Result<()> {
    app.post("/oauth/register")
        .json(json!({
            "client_name": "Every agent",
            "redirect_uris": [
                "https://claude.ai/api/mcp/auth_callback",
                "https://chatgpt.com/connector_platform_oauth_redirect",
                "https://chatgpt.com/connector/oauth/callback",
                "https://vscode.dev/redirect",
                "http://localhost:1455/callback",
                "http://127.0.0.1:0/",
            ],
        }))
        .await
        .assert_status(201);

    Ok(())
}

#[laravel::test]
async fn a_client_may_only_register_https_or_loopback_callbacks(app: Application) -> laravel::Result<()> {
    for uris in [
        json!([]),
        json!(["http://agent.example.com/callback"]),
        json!(["https://claude.ai/callback#fragment"]),
        json!(["not a url"]),
    ] {
        app.post("/oauth/register")
            .json(json!({ "client_name": "Impostor", "redirect_uris": uris }))
            .await
            .assert_status(400)
            .assert_json_path("error", "invalid_redirect_uri");
    }

    app.post("/oauth/register")
        .json(json!({ "client_name": "Impostor" }))
        .await
        .assert_status(400);

    assert_eq!(OauthClient::query().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn a_guest_signs_in_and_comes_back_to_the_consent_screen(app: Application) -> laravel::Result<()> {
    let client = claude().await?;
    let user = create!(User::factory() { password: "password" }).await?;

    let sent_away = app.get(authorize(&client, &[])).await;
    sent_away.assert_redirect_to("/login");

    app.post("/login")
        .with_cookies_from(&sent_away)
        .form([("email", user.email.as_str()), ("password", "password")])
        .await
        .assert_redirect_contains("/oauth/authorize");

    Ok(())
}

#[laravel::test]
async fn the_consent_screen_names_the_agent_and_lists_the_workspaces(app: Application) -> laravel::Result<()> {
    let client = claude().await?;
    let user = User::factory().create().await?;
    workspace_of(&user, "Estudio").await?;

    app.get(authorize(&client, &[]))
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_header("x-frame-options", "DENY")
        .assert_inertia()
        .component("oauth/Authorize")
        .equals("client.name", "Claude")
        .equals("client.logo_uri", "https://claude.ai/logo.png")
        .equals("client.redirect_host", "claude.ai")
        .equals("client.is_local", false)
        .equals("permission", "write")
        .has_count("workspaces", 1)
        .equals("workspaces.0.name", "Estudio");

    Ok(())
}

#[laravel::test]
async fn an_agent_that_only_asks_to_read_starts_on_read_only(app: Application) -> laravel::Result<()> {
    let client = claude().await?;
    let user = User::factory().create().await?;

    app.get(authorize(&client, &[("scope", "read")]))
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_inertia()
        .equals("permission", "read");

    Ok(())
}

#[laravel::test]
async fn an_agent_on_this_computer_is_flagged_as_local(app: Application) -> laravel::Result<()> {
    let client = create!(OauthClient::factory() {
        name: "Claude Code",
        redirect_uris: Json(vec!["http://127.0.0.1:1455/callback".to_string()]),
    })
    .await?;
    let user = User::factory().create().await?;

    app.get(authorize(
        &client,
        &[("redirect_uri", "http://127.0.0.1:52001/callback")],
    ))
    .acting_as(&user)
    .await
    .assert_ok()
    .assert_inertia()
    .equals("client.is_local", true)
    .equals("client.redirect_host", "127.0.0.1");

    Ok(())
}

#[laravel::test]
async fn an_unknown_client_or_callback_never_redirects(app: Application) -> laravel::Result<()> {
    let client = claude().await?;
    let user = User::factory().create().await?;

    for changes in [
        vec![("client_id", "nobody")],
        vec![("client_id", "")],
        vec![("redirect_uri", "https://evil.example.com/callback")],
        vec![("redirect_uri", "")],
    ] {
        app.get(authorize(&client, &changes))
            .acting_as(&user)
            .await
            .assert_status(400);
    }

    Ok(())
}

#[laravel::test]
async fn a_request_without_pkce_or_with_a_foreign_resource_comes_back_as_an_error(
    app: Application,
) -> laravel::Result<()> {
    let client = claude().await?;
    let user = User::factory().create().await?;

    for (changes, expected) in [
        (vec![("code_challenge", "")], "invalid_request"),
        (vec![("code_challenge_method", "plain")], "invalid_request"),
        (vec![("response_type", "token")], "unsupported_response_type"),
        (vec![("resource", "https://example.com/mcp")], "invalid_target"),
    ] {
        let response = app.get(authorize(&client, &changes)).acting_as(&user).await;
        response.assert_redirect();
        let location = response.header("location").expect("a redirect back to the agent");
        assert!(location.starts_with(CALLBACK), "sent to {location}");
        assert!(location.contains(&format!("error={expected}")), "got {location}");
        assert!(location.contains("state=xyz"), "got {location}");
        assert!(
            location.contains(&format!("iss={}", encoded(&url::to("/")))),
            "got {location}"
        );
    }

    Ok(())
}

#[laravel::test]
async fn allowing_sends_a_code_back_to_the_agent(app: Application) -> laravel::Result<()> {
    let client = claude().await?;
    let user = User::factory().create().await?;
    let studio = workspace_of(&user, "Estudio").await?;

    let response = app
        .post("/oauth/authorize")
        .acting_as(&user)
        .from(&authorize(&client, &[]))
        .json(consent(&client, json!({ "workspace_ids": [studio.id] })))
        .await;

    response.assert_redirect();
    let location = response.header("location").expect("a redirect back to the agent");
    assert!(location.starts_with(CALLBACK), "sent to {location}");
    assert_eq!(parameter(location, "state").as_deref(), Some("xyz"));
    assert_eq!(parameter(location, "iss"), Some(url::to("/")));
    assert!(parameter(location, "code").is_some_and(|code| code.len() > 20));

    Ok(())
}

#[laravel::test]
async fn cancelling_tells_the_agent_the_person_said_no(app: Application) -> laravel::Result<()> {
    let client = claude().await?;
    let user = User::factory().create().await?;

    let response = app
        .post("/oauth/authorize")
        .acting_as(&user)
        .from(&authorize(&client, &[]))
        .json(consent(&client, json!({ "decision": "cancel" })))
        .await;

    response.assert_redirect();
    let location = response.header("location").expect("a redirect back to the agent");
    assert_eq!(parameter(location, "error").as_deref(), Some("access_denied"));
    assert_eq!(parameter(location, "state").as_deref(), Some("xyz"));
    assert_eq!(parameter(location, "iss"), Some(url::to("/")));
    assert_eq!(parameter(location, "code"), None);

    Ok(())
}

#[laravel::test]
async fn an_agent_walks_the_whole_flow_and_then_calls_a_tool(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let studio = workspace_of(&user, "Estudio").await?;

    let registration = app
        .post("/oauth/register")
        .json(json!({ "client_name": "Claude", "redirect_uris": [CALLBACK] }))
        .await;
    let client_id = registration.json()["client_id"]
        .as_str()
        .expect("a client id")
        .to_string();
    let client = OauthClient::registered(&client_id).await?.expect("the client");

    app.get(authorize(&client, &[]))
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_inertia()
        .component("oauth/Authorize");

    let approval = app
        .post("/oauth/authorize")
        .acting_as(&user)
        .from(&authorize(&client, &[]))
        .json(consent(&client, json!({ "workspace_ids": [studio.id] })))
        .await;
    let code = parameter(
        approval.header("location").expect("a redirect back to the agent"),
        "code",
    )
    .expect("an authorization code");

    let issued = app
        .post("/oauth/token")
        .form([
            ("grant_type", "authorization_code"),
            ("code", &code),
            ("client_id", &client_id),
            ("redirect_uri", CALLBACK),
            ("code_verifier", VERIFIER),
            ("resource", &url::to("/mcp")),
        ])
        .await;
    issued
        .assert_ok()
        .assert_header_contains("cache-control", "no-store")
        .assert_json_path("token_type", "Bearer")
        .assert_json_path("expires_in", 3600)
        .assert_json_path("scope", "read write");
    let token = issued.json()["access_token"]
        .as_str()
        .expect("an access token")
        .to_string();

    app.post("/mcp")
        .token(&token)
        .json(json!({
            "jsonrpc": "2.0",
            "id": 1,
            "method": "tools/call",
            "params": { "name": "get_my_context", "arguments": {} },
        }))
        .await
        .assert_ok()
        .assert_json_path("result.isError", false);

    let connection = AccessToken::query()
        .filter(AccessToken::user_id.eq(user.id))
        .first()
        .await?
        .expect("the connection was stored");
    assert_eq!(connection.kind, TokenKind::Oauth);
    assert_eq!(connection.scope, TokenScope::Write);
    assert_eq!(connection.name, "Claude");
    assert_eq!(connection.workspace_ids, None);
    assert_eq!(connection.token_hash, AccessToken::hash(&token));
    assert!(connection.expires_at.is_some_and(|at| at.is_future()));

    Ok(())
}

#[laravel::test]
async fn a_token_needs_the_verifier_of_the_code(app: Application) -> laravel::Result<()> {
    let client = claude().await?;
    let user = User::factory().create().await?;
    let code = approved(&app, &user, &client, json!({})).await?;

    exchange(
        &app,
        &client,
        &[
            ("code", &code),
            ("code_verifier", "another-verifier-entirely-0123456789"),
        ],
    )
    .await
    .assert_status(400)
    .assert_json_path("error", "invalid_grant");

    // The code is spent: whoever sent the wrong verifier is not who started the flow...
    exchange(&app, &client, &[("code", &code)])
        .await
        .assert_status(400)
        .assert_json_path("error", "invalid_grant");

    assert_eq!(AccessToken::query().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn a_code_works_once_and_its_reuse_cuts_the_connection(app: Application) -> laravel::Result<()> {
    let client = claude().await?;
    let user = User::factory().create().await?;
    let code = approved(&app, &user, &client, json!({})).await?;

    let token = token_in(&exchange(&app, &client, &[("code", &code)]).await);
    app.post("/mcp").token(&token).json(discovery()).await.assert_ok();

    exchange(&app, &client, &[("code", &code)])
        .await
        .assert_status(400)
        .assert_json_path("error", "invalid_grant");

    app.post("/mcp")
        .token(&token)
        .json(discovery())
        .await
        .assert_unauthorized();

    Ok(())
}

#[laravel::test]
async fn a_code_only_works_for_the_client_and_the_callback_it_was_issued_for(app: Application) -> laravel::Result<()> {
    let client = claude().await?;
    let stranger = create!(OauthClient::factory() { name: "Otro" }).await?;
    let user = User::factory().create().await?;
    let code = approved(&app, &user, &client, json!({})).await?;

    exchange(&app, &stranger, &[("code", &code), ("redirect_uri", CALLBACK)])
        .await
        .assert_status(400)
        .assert_json_path("error", "invalid_grant");

    exchange(
        &app,
        &client,
        &[("code", &code), ("redirect_uri", "https://claude.ai/elsewhere")],
    )
    .await
    .assert_status(400)
    .assert_json_path("error", "invalid_grant");

    // A code is not a refresh token, and neither is anything else this server does not grant...
    exchange(&app, &client, &[("code", &code), ("grant_type", "refresh_token")])
        .await
        .assert_status(400)
        .assert_json_path("error", "invalid_grant");

    exchange(&app, &client, &[("code", &code), ("grant_type", "password")])
        .await
        .assert_status(400)
        .assert_json_path("error", "unsupported_grant_type");

    exchange(
        &app,
        &client,
        &[("code", &code), ("resource", "https://example.com/mcp")],
    )
    .await
    .assert_status(400)
    .assert_json_path("error", "invalid_target");

    assert_eq!(AccessToken::query().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn a_code_dies_after_a_minute(app: Application) -> laravel::Result<()> {
    let client = claude().await?;
    let user = User::factory().create().await?;
    let code = laravel::str::random(48);
    create!(AuthorizationCode::factory() {
        oauth_client: &client,
        user: &user,
        code_hash: app::oauth::fingerprint(&code),
        code_challenge: oauth::challenge_for(VERIFIER),
        expires_at: laravel::now().minus(1.seconds()),
    })
    .await?;

    exchange(&app, &client, &[("code", &code)])
        .await
        .assert_status(400)
        .assert_json_path("error", "invalid_grant");

    Ok(())
}

#[laravel::test]
async fn authorizing_the_same_agent_again_replaces_the_connection(app: Application) -> laravel::Result<()> {
    let client = claude().await?;
    let user = User::factory().create().await?;

    let first = approved(&app, &user, &client, json!({})).await?;
    let old = token_in(&exchange(&app, &client, &[("code", &first)]).await);

    let second = approved(&app, &user, &client, json!({ "scope": "read" })).await?;
    let new = token_in(&exchange(&app, &client, &[("code", &second)]).await);

    app.post("/mcp")
        .token(&old)
        .json(discovery())
        .await
        .assert_unauthorized();
    app.post("/mcp").token(&new).json(discovery()).await.assert_ok();

    let connection = AccessToken::first_where(AccessToken::token_hash.eq(AccessToken::hash(&new)))
        .await?
        .expect("the new connection");
    assert_eq!(connection.scope, TokenScope::Read);

    Ok(())
}

#[laravel::test]
async fn a_consent_posted_from_another_site_is_refused(app: Application) -> laravel::Result<()> {
    let client = claude().await?;
    let user = User::factory().create().await?;

    app.post("/oauth/authorize")
        .acting_as(&user)
        .header("sec-fetch-site", "cross-site")
        .json(consent(&client, json!({})))
        .await
        .assert_forbidden();

    assert_eq!(AuthorizationCode::query().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn an_expired_connection_is_challenged_again(app: Application) -> laravel::Result<()> {
    let client = claude().await?;
    let user = User::factory().create().await?;
    let (secret, token_hash) = AccessToken::generate();
    create!(AccessToken::factory() {
        user: &user,
        oauth_client_id: Some(client.id),
        kind: TokenKind::Oauth,
        token_hash,
        expires_at: Some(laravel::now().minus(1.seconds())),
    })
    .await?;

    app.post("/mcp")
        .token(&secret)
        .json(discovery())
        .await
        .assert_unauthorized();

    Ok(())
}

#[laravel::test]
async fn a_connection_reaches_only_the_workspaces_the_person_chose(app: Application) -> laravel::Result<()> {
    let client = claude().await?;
    let user = User::factory().create().await?;
    let studio = workspace_of(&user, "Estudio").await?;
    workspace_of(&user, "Taller").await?;
    let foreign = create!(Workspace::factory() { name: "Ajeno" }).await?;

    let code = approved(
        &app,
        &user,
        &client,
        json!({ "include_future": false, "workspace_ids": [studio.id, foreign.id] }),
    )
    .await?;
    let token = token_in(&exchange(&app, &client, &[("code", &code)]).await);

    let connection = AccessToken::first_where(AccessToken::token_hash.eq(AccessToken::hash(&token)))
        .await?
        .expect("the connection");
    assert_eq!(connection.workspace_ids, Some(Json(vec![studio.id])));

    Ok(())
}

#[laravel::test]
async fn a_connection_that_reaches_no_workspace_is_refused(app: Application) -> laravel::Result<()> {
    let client = claude().await?;
    let user = User::factory().create().await?;
    workspace_of(&user, "Estudio").await?;

    app.post("/oauth/authorize")
        .acting_as(&user)
        .from(&authorize(&client, &[]))
        .json(consent(
            &client,
            json!({ "include_future": false, "workspace_ids": [] }),
        ))
        .await
        .assert_invalid(&["workspace_ids"]);

    assert_eq!(AuthorizationCode::query().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn a_consent_that_arrives_tampered_never_becomes_a_code(app: Application) -> laravel::Result<()> {
    let client = claude().await?;
    let user = User::factory().create().await?;

    for tampering in [
        json!({ "code_challenge": "too-short" }),
        json!({ "code_challenge": Value::Null }),
        json!({ "resource": "https://example.com/mcp" }),
    ] {
        app.post("/oauth/authorize")
            .acting_as(&user)
            .from(&authorize(&client, &[]))
            .json(consent(&client, tampering))
            .await
            .assert_status(400);
    }

    assert_eq!(AuthorizationCode::query().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn a_callback_that_hides_a_fragment_or_credentials_is_not_the_registered_one(
    app: Application,
) -> laravel::Result<()> {
    let client = create!(OauthClient::factory() {
        name: "Claude Code",
        redirect_uris: Json(vec!["http://127.0.0.1:1455/callback".to_string()]),
    })
    .await?;
    let user = User::factory().create().await?;

    for asked in [
        "http://127.0.0.1:52001/callback#somewhere",
        "http://someone:secret@127.0.0.1:52001/callback",
    ] {
        app.get(authorize(&client, &[("redirect_uri", asked)]))
            .acting_as(&user)
            .await
            .assert_status(400);
    }

    Ok(())
}

const CALLBACK: &str = "https://claude.ai/api/mcp/auth_callback";
/// A `client_id` that is a Client ID Metadata Document, which Cascadia downloads to learn who the
/// agent is. It is an address and not a name so that no test ever waits on DNS; 203.0.113.0/24 is
/// the range reserved for documentation, so it is public and belongs to nobody.
const DOCUMENT: &str = "https://203.0.113.10/client-metadata.json";
const VERIFIER: &str = "a-verifier-long-enough-to-be-a-real-one-0123456789";

async fn claude() -> laravel::Result<OauthClient> {
    create!(OauthClient::factory() {
        name: "Claude",
        logo_uri: Some("https://claude.ai/logo.png".to_string()),
        redirect_uris: Json(vec![CALLBACK.to_string()]),
    })
    .await
}

async fn workspace_of(user: &User, name: &str) -> laravel::Result<Workspace> {
    let workspace = create!(Workspace::factory() { name: name }).await?;
    workspace
        .members()
        .attach((
            user,
            joined!(Membership {
                role: WorkspaceRole::Member
            }),
        ))
        .await?;

    Ok(workspace)
}

/// The address an agent sends a person to, with the given parameters replaced. An empty value
/// drops the parameter.
fn authorize(client: &OauthClient, changes: &[(&str, &str)]) -> String {
    authorize_as(&client.client_id, changes)
}

fn authorize_as(client_id: &str, changes: &[(&str, &str)]) -> String {
    let challenge = oauth::challenge_for(VERIFIER);
    let resource = url::to("/mcp");
    let mut query = vec![
        ("response_type", "code"),
        ("client_id", client_id),
        ("redirect_uri", CALLBACK),
        ("code_challenge", challenge.as_str()),
        ("code_challenge_method", "S256"),
        ("state", "xyz"),
        ("scope", "read write offline_access"),
        ("resource", resource.as_str()),
    ];

    for (name, value) in changes {
        query.retain(|(existing, _)| existing != name);
        if !value.is_empty() {
            query.push((name, value));
        }
    }

    format!(
        "/oauth/authorize?{}",
        ::url::form_urlencoded::Serializer::new(String::new())
            .extend_pairs(query)
            .finish()
    )
}

fn encoded(value: &str) -> String {
    ::url::form_urlencoded::byte_serialize(value.as_bytes()).collect()
}

/// What the consent screen posts back, with the given choices replaced.
fn consent(client: &OauthClient, choices: Value) -> Value {
    let mut decision = json!({
        "client_id": client.client_id,
        "redirect_uri": CALLBACK,
        "code_challenge": oauth::challenge_for(VERIFIER),
        "state": "xyz",
        "resource": url::to("/mcp"),
        "decision": "allow",
        "scope": "write",
        "include_future": true,
    });

    for (name, value) in choices.as_object().expect("an object of choices") {
        decision[name] = value.clone();
    }

    decision
}

/// A parameter of the address an answer sends the person back to.
fn parameter(location: &str, name: &str) -> Option<String> {
    ::url::Url::parse(location)
        .ok()?
        .query_pairs()
        .find(|(key, _)| key == name)
        .map(|(_, value)| value.into_owned())
}

/// Approves the agent as the person would on the consent screen, and returns the code the agent
/// receives.
async fn approved(app: &Application, user: &User, client: &OauthClient, choices: Value) -> laravel::Result<String> {
    let response = app
        .post("/oauth/authorize")
        .acting_as(user)
        .from(&authorize(client, &[]))
        .json(consent(client, choices))
        .await;

    Ok(parameter(
        response.header("location").expect("a redirect back to the agent"),
        "code",
    )
    .expect("an authorization code"))
}

/// The token request an agent sends, with the given values replaced.
async fn exchange(app: &Application, client: &OauthClient, changes: &[(&str, &str)]) -> TestResponse {
    let mut form = vec![
        ("grant_type", "authorization_code"),
        ("client_id", client.client_id.as_str()),
        ("redirect_uri", CALLBACK),
        ("code_verifier", VERIFIER),
    ];

    for (name, value) in changes {
        form.retain(|(existing, _)| existing != name);
        form.push((name, value));
    }

    app.post("/oauth/token").form(form).await
}

fn token_in(response: &TestResponse) -> String {
    response.assert_ok().json()["access_token"]
        .as_str()
        .expect("an access token")
        .to_string()
}

fn discovery() -> Value {
    json!({ "jsonrpc": "2.0", "id": 1, "method": "server/discover" })
}

#[laravel::test]
async fn an_agent_that_asks_to_stay_connected_also_gets_a_refresh_token(app: Application) -> laravel::Result<()> {
    let client = claude().await?;
    let user = User::factory().create().await?;
    let code = approved(&app, &user, &client, json!({ "offline_access": true })).await?;

    let issued = exchange(&app, &client, &[("code", &code)]).await;
    issued
        .assert_ok()
        .assert_json_path("scope", "read write offline_access");
    assert!(
        issued.json()["refresh_token"]
            .as_str()
            .is_some_and(|secret| secret.len() > 20),
        "no refresh token in {}",
        issued.json()
    );

    Ok(())
}

#[laravel::test]
async fn a_refresh_token_rotates_on_every_use(app: Application) -> laravel::Result<()> {
    let client = claude().await?;
    let user = User::factory().create().await?;
    let connected = connected(&app, &user, &client).await?;

    let refreshed = refresh(&app, &client, &connected.1).await;
    refreshed.assert_ok().assert_json_path("expires_in", 3600);
    let (token, rotated) = credentials_in(&refreshed);
    assert_ne!(rotated, connected.1, "the refresh token did not rotate");

    app.post("/mcp").token(&token).json(discovery()).await.assert_ok();
    refresh(&app, &client, &rotated).await.assert_ok();

    Ok(())
}

#[laravel::test]
async fn reusing_a_rotated_refresh_token_cuts_the_whole_connection(app: Application) -> laravel::Result<()> {
    let client = claude().await?;
    let user = User::factory().create().await?;
    let (_, refresh_token) = connected(&app, &user, &client).await?;

    let (token, rotated) = credentials_in(&refresh(&app, &client, &refresh_token).await);
    app.post("/mcp").token(&token).json(discovery()).await.assert_ok();

    refresh(&app, &client, &refresh_token)
        .await
        .assert_status(400)
        .assert_json_path("error", "invalid_grant");

    app.post("/mcp")
        .token(&token)
        .json(discovery())
        .await
        .assert_unauthorized();
    refresh(&app, &client, &rotated)
        .await
        .assert_status(400)
        .assert_json_path("error", "invalid_grant");

    Ok(())
}

#[laravel::test]
async fn a_dead_refresh_token_is_refused(app: Application) -> laravel::Result<()> {
    let client = claude().await?;
    let stranger = create!(OauthClient::factory() { name: "Otro" }).await?;
    let user = User::factory().create().await?;
    let (_, refresh_token) = connected(&app, &user, &client).await?;

    refresh(&app, &client, "cas_rt_nothing-like-a-real-one")
        .await
        .assert_status(400)
        .assert_json_path("error", "invalid_grant");

    refresh(&app, &stranger, &refresh_token)
        .await
        .assert_status(400)
        .assert_json_path("error", "invalid_grant");

    let mut stored = RefreshToken::query().first().await?.expect("the refresh token");
    update!(stored {
        expires_at: laravel::now().minus(1.seconds())
    })
    .await?;

    refresh(&app, &client, &refresh_token)
        .await
        .assert_status(400)
        .assert_json_path("error", "invalid_grant");

    Ok(())
}

/// Walks the whole flow with `offline_access` and returns the access and refresh tokens the
/// agent ends up holding.
async fn connected(app: &Application, user: &User, client: &OauthClient) -> laravel::Result<(String, String)> {
    let code = approved(app, user, client, json!({ "offline_access": true })).await?;

    Ok(credentials_in(&exchange(app, client, &[("code", &code)]).await))
}

/// The refresh an agent sends when its hour is up.
async fn refresh(app: &Application, client: &OauthClient, refresh_token: &str) -> TestResponse {
    app.post("/oauth/token")
        .form([
            ("grant_type", "refresh_token"),
            ("refresh_token", refresh_token),
            ("client_id", client.client_id.as_str()),
            ("resource", &url::to("/mcp")),
        ])
        .await
}

fn credentials_in(response: &TestResponse) -> (String, String) {
    let answer = response.assert_ok().json();

    (
        answer["access_token"].as_str().expect("an access token").to_string(),
        answer["refresh_token"].as_str().expect("a refresh token").to_string(),
    )
}

#[laravel::test]
async fn an_agent_identified_by_its_metadata_document_is_fetched_and_remembered(
    app: Application,
) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let http = client::fake().with(
        "203.0.113.10/client-metadata.json",
        json!({
            "client_id": DOCUMENT,
            "client_name": "Claude",
            "logo_uri": "https://203.0.113.10/logo.png",
            "redirect_uris": [CALLBACK],
        }),
    );

    app.get(authorize_as(DOCUMENT, &[]))
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_inertia()
        .component("oauth/Authorize")
        .equals("client.name", "Claude")
        .equals("client.logo_uri", "https://203.0.113.10/logo.png");

    // The document is kept, so the next person to authorize this agent does not wait for it...
    app.get(authorize_as(DOCUMENT, &[])).acting_as(&user).await.assert_ok();
    http.assert_sent_count(1);

    let client = OauthClient::registered(DOCUMENT).await?.expect("the client was kept");
    assert_eq!(client.name, "Claude");
    assert_eq!(client.redirect_uris.as_slice(), [CALLBACK.to_string()]);

    Ok(())
}

#[laravel::test]
async fn a_metadata_document_only_allows_the_callbacks_it_names(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let _http = client::fake().with(
        "203.0.113.10/*",
        json!({ "client_id": DOCUMENT, "client_name": "Claude", "redirect_uris": [CALLBACK] }),
    );

    app.get(authorize_as(
        DOCUMENT,
        &[("redirect_uri", "https://evil.example.com/callback")],
    ))
    .acting_as(&user)
    .await
    .assert_status(400);

    Ok(())
}

#[laravel::test]
async fn a_metadata_document_on_a_private_address_is_never_fetched(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let http = client::fake().with("*", json!({ "client_id": "x", "redirect_uris": [CALLBACK] }));

    for client_id in [
        "https://192.168.10.5/client-metadata.json",
        "https://127.0.0.1/client-metadata.json",
        "https://[::1]/client-metadata.json",
        "https://169.254.169.254/latest/meta-data",
        // A name, resolved before anything is sent...
        "https://localhost/client-metadata.json",
        "https://10.0.0.1/client-metadata.json",
        "http://203.0.113.10/client-metadata.json",
    ] {
        app.get(authorize_as(client_id, &[]))
            .acting_as(&user)
            .await
            .assert_status(400);
    }

    http.assert_nothing_sent();
    assert_eq!(OauthClient::query().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn a_metadata_document_that_does_not_answer_for_itself_is_refused(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    for document in [
        json!({ "client_id": "https://203.0.113.11/other", "redirect_uris": [CALLBACK] }),
        json!({ "client_id": DOCUMENT, "redirect_uris": [] }),
        json!({ "client_id": DOCUMENT, "redirect_uris": ["http://203.0.113.10/callback"] }),
        json!({ "client_id": DOCUMENT }),
        json!("not a document at all"),
    ] {
        let _http = client::fake().with("203.0.113.10/*", document);

        app.get(authorize_as(DOCUMENT, &[]))
            .acting_as(&user)
            .await
            .assert_status(400);
    }

    assert_eq!(OauthClient::query().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn a_document_that_oversteps_is_cut_down_to_what_can_be_stored(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let _http = client::fake().with(
        "203.0.113.10/*",
        json!({
            "client_id": DOCUMENT,
            // No name of its own, and a logo too long for the column it would be kept in...
            "logo_uri": format!("https://203.0.113.10/{}.png", "l".repeat(300)),
            "redirect_uris": [CALLBACK],
        }),
    );

    app.get(authorize_as(DOCUMENT, &[]))
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_inertia()
        .equals("client.name", "203.0.113.10");

    let client = OauthClient::registered(DOCUMENT).await?.expect("the client was kept");
    assert_eq!(client.logo_uri, None, "an unstorable logo was kept anyway");

    // A client_id longer than the column that holds it is nobody's agent, not a crash...
    let overlong = format!("https://203.0.113.10/{}.json", "p".repeat(300));
    app.get(authorize_as(&overlong, &[]))
        .acting_as(&user)
        .await
        .assert_status(400);

    Ok(())
}
