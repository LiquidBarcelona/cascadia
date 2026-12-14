use app::mcp::protocol;
use app::models::{
    AccessToken, Board, BoardMembership, BoardRole, BoardVisibility, Membership, User, Workspace, WorkspaceRole,
};
use laravel::db::Json;
use laravel::model::{create, joined};
use laravel::testing::prelude::*;
use serde_json::{Value, json};

#[laravel::test]
async fn a_call_without_a_token_is_challenged(app: Application) -> laravel::Result<()> {
    app.post("/mcp")
        .json(discover())
        .await
        .assert_unauthorized()
        .assert_header_contains("www-authenticate", "Bearer");

    app.post("/mcp")
        .header("accept", "text/html")
        .json(discover())
        .await
        .assert_unauthorized()
        .assert_header_contains("www-authenticate", "Bearer");

    Ok(())
}

#[laravel::test]
async fn an_unknown_or_revoked_token_is_challenged(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let (secret, hash) = AccessToken::generate();
    create!(AccessToken::factory().revoked() { user: &user, token_hash: &hash }).await?;

    app.post("/mcp")
        .token(&secret)
        .json(discover())
        .await
        .assert_unauthorized()
        .assert_header_contains("www-authenticate", "Bearer");

    app.post("/mcp")
        .token("cas_nobody")
        .json(discover())
        .await
        .assert_unauthorized();

    Ok(())
}

#[laravel::test]
async fn a_token_in_the_query_string_is_never_accepted(app: Application) -> laravel::Result<()> {
    let (_, secret) = connected().await?;

    app.post(format!("/mcp?access_token={secret}"))
        .json(discover())
        .await
        .assert_unauthorized()
        .assert_header_contains("www-authenticate", "Bearer");

    Ok(())
}

#[laravel::test]
async fn it_discovers_the_server_without_a_handshake(app: Application) -> laravel::Result<()> {
    let (_, secret) = connected().await?;

    app.post("/mcp")
        .token(&secret)
        .header("mcp-protocol-version", protocol::CURRENT)
        .header("mcp-method", "server/discover")
        .json(discover())
        .await
        .assert_ok()
        .assert_json_path("result.supportedVersions.0", protocol::CURRENT)
        .assert_json_path("result.serverInfo.name", "cascadia")
        .assert_json_path_where("result.capabilities.tools", |tools: Value| tools.is_object())
        .assert_json_path_where("result.instructions", |text: String| {
            text.contains("get_my_context") && text.contains("data")
        });

    Ok(())
}

#[laravel::test]
async fn it_lists_tools_as_private_to_the_person(app: Application) -> laravel::Result<()> {
    let (_, secret) = connected().await?;

    app.post("/mcp")
        .token(&secret)
        .header("mcp-protocol-version", protocol::CURRENT)
        .json(call(2, "tools/list", json!({})))
        .await
        .assert_ok()
        .assert_json_path("result.cacheScope", "private")
        .assert_json_path("result.tools.0.name", "get_my_context")
        .assert_json_path("result.tools.0.annotations.openWorldHint", false)
        .assert_json_path("result.tools.0.annotations.readOnlyHint", true)
        .assert_json_path_where("result.tools.0.inputSchema", |schema: Value| schema.is_object())
        .assert_json_path_where("result.tools.0.outputSchema", |schema: Value| schema.is_object());

    Ok(())
}

#[laravel::test]
async fn a_legacy_client_still_initializes(app: Application) -> laravel::Result<()> {
    let (_, secret) = connected().await?;

    for version in protocol::LEGACY {
        app.post("/mcp")
            .token(&secret)
            .json(call(1, "initialize", json!({ "protocolVersion": version })))
            .await
            .assert_ok()
            .assert_json_path("result.protocolVersion", version)
            .assert_json_path("result.serverInfo.name", "cascadia")
            .assert_header_missing("mcp-session-id")
            .assert_json_path_where("result.instructions", |text: String| !text.is_empty());
    }

    app.post("/mcp")
        .token(&secret)
        .json(json!({ "jsonrpc": "2.0", "method": "notifications/initialized" }))
        .await
        .assert_accepted();

    Ok(())
}

#[laravel::test]
async fn an_unsupported_version_names_the_ones_we_speak(app: Application) -> laravel::Result<()> {
    let (_, secret) = connected().await?;

    app.post("/mcp")
        .token(&secret)
        .header("mcp-protocol-version", "2024-01-01")
        .json(discover())
        .await
        .assert_bad_request()
        .assert_json_path("error.code", -32022)
        .assert_json_path("error.data.supported.0", protocol::CURRENT);

    Ok(())
}

#[laravel::test]
async fn headers_have_to_agree_with_the_body(app: Application) -> laravel::Result<()> {
    let (_, secret) = connected().await?;

    app.post("/mcp")
        .token(&secret)
        .header("mcp-method", "tools/list")
        .json(discover())
        .await
        .assert_bad_request()
        .assert_json_path("error.code", -32020);

    app.post("/mcp")
        .token(&secret)
        .header("mcp-method", "tools/call")
        .header("mcp-name", "move_card")
        .json(call(
            3,
            "tools/call",
            json!({ "name": "get_my_context", "arguments": {} }),
        ))
        .await
        .assert_bad_request()
        .assert_json_path("error.code", -32020);

    app.post("/mcp")
        .token(&secret)
        .header("mcp-method", "tools/call")
        .header("mcp-name", "get_my_context")
        .json(call(
            4,
            "tools/call",
            json!({ "name": "get_my_context", "arguments": {} }),
        ))
        .await
        .assert_ok()
        .assert_json_path("result.isError", false);

    Ok(())
}

#[laravel::test]
async fn a_broken_body_or_an_unknown_method_says_so(app: Application) -> laravel::Result<()> {
    let (_, secret) = connected().await?;

    app.post("/mcp")
        .token(&secret)
        .header("content-type", "application/json")
        .body("{ not json")
        .await
        .assert_bad_request()
        .assert_json_path("error.code", -32700);

    app.post("/mcp")
        .token(&secret)
        .json(json!({ "jsonrpc": "2.0", "id": 9 }))
        .await
        .assert_bad_request()
        .assert_json_path("error.code", -32600)
        .assert_json_path("id", 9);

    app.post("/mcp")
        .token(&secret)
        .json(json!([call(10, "server/discover", json!({}))]))
        .await
        .assert_bad_request()
        .assert_json_path("error.code", -32600);

    app.post("/mcp")
        .token(&secret)
        .json(call(5, "resources/list", json!({})))
        .await
        .assert_ok()
        .assert_json_path("error.code", -32601);

    app.post("/mcp")
        .token(&secret)
        .json(call(
            6,
            "tools/call",
            json!({ "name": "delete_everything", "arguments": {} }),
        ))
        .await
        .assert_ok()
        .assert_json_path("result.isError", true);

    Ok(())
}

#[laravel::test]
async fn other_methods_and_origins_are_turned_away(app: Application) -> laravel::Result<()> {
    let (_, secret) = connected().await?;

    app.get("/mcp").await.assert_status(405);
    app.delete("/mcp").await.assert_status(405);

    app.get("/mcp")
        .header("accept", "text/html,application/xhtml+xml")
        .await
        .assert_redirect_to("/settings/agents");

    app.post("/mcp")
        .token(&secret)
        .header("origin", "https://evil.example")
        .json(discover())
        .await
        .assert_forbidden();

    Ok(())
}

#[laravel::test]
async fn get_my_context_lists_only_what_the_connection_reaches(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let authorized = workspace_of(&user, "Estudio").await?;
    let other = workspace_of(&user, "Fuera").await?;

    let open = board_in(&authorized, "Soporte", BoardVisibility::Workspace).await?;
    let favourite = board_in(&authorized, "Rediseño", BoardVisibility::Workspace).await?;
    let visited = board_in(&authorized, "Zafiro", BoardVisibility::Workspace).await?;
    let hidden = board_in(&authorized, "Privado", BoardVisibility::Private).await?;
    let mut archived = board_in(&authorized, "Archivado", BoardVisibility::Workspace).await?;
    archived
        .update_values(laravel::db::values! { archived_at: laravel::now() })
        .await?;
    board_in(&other, "Otro", BoardVisibility::Workspace).await?;

    user.favourite_boards().attach(&favourite).await?;
    visited.record_visit(&user).await?;

    let (secret, hash) = AccessToken::generate();
    let token = create!(AccessToken::factory() {
        user: &user,
        token_hash: &hash,
        workspace_ids: (Some(Json(vec![authorized.id]))),
    })
    .await?;

    let response = app
        .post("/mcp")
        .token(&secret)
        .header("mcp-protocol-version", protocol::CURRENT)
        .json(call(
            7,
            "tools/call",
            json!({ "name": "get_my_context", "arguments": {} }),
        ))
        .await;

    response
        .assert_ok()
        .assert_json_path("result.isError", false)
        .assert_json_path("result.structuredContent.user.id", user.id)
        .assert_json_path("result.structuredContent.user.email", user.email.as_str())
        .assert_json_path("result.structuredContent.scope", "write")
        .assert_json_path_where("result.structuredContent.today", |today: String| {
            today == laravel::now().format("%Y-%m-%d")
        })
        .assert_json_count_at("result.structuredContent.workspaces", 1)
        .assert_json_path("result.structuredContent.workspaces.0.id", authorized.id)
        .assert_json_path(
            "result.structuredContent.workspaces.0.url",
            format!("http://localhost:8000/workspaces/{}", authorized.id),
        )
        .assert_json_count_at("result.structuredContent.workspaces.0.boards", 3)
        .assert_json_path("result.structuredContent.workspaces.0.boards.0.id", favourite.id)
        .assert_json_path("result.structuredContent.workspaces.0.boards.0.favourite", true)
        .assert_json_path(
            "result.structuredContent.workspaces.0.boards.0.url",
            format!("http://localhost:8000/boards/{}", favourite.id),
        )
        .assert_json_path("result.structuredContent.workspaces.0.boards.1.id", visited.id)
        .assert_json_path("result.structuredContent.workspaces.0.boards.2.id", open.id)
        .assert_json_missing(json!({ "id": hidden.id, "name": "Privado" }))
        .assert_json_path_where("result.content.0.text", |text: String| text.contains(&user.email));

    assert!(AccessToken::find_or_fail(token.id).await?.last_used_at.is_some());

    Ok(())
}

#[laravel::test]
async fn a_read_only_connection_says_so_and_still_reads(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let (secret, hash) = AccessToken::generate();
    create!(AccessToken::factory().read_only() { user: &user, token_hash: &hash }).await?;

    app.post("/mcp")
        .token(&secret)
        .json(call(1, "tools/list", json!({})))
        .await
        .assert_ok()
        .assert_json_path("result.tools.0.name", "get_my_context");

    app.post("/mcp")
        .token(&secret)
        .json(call(
            2,
            "tools/call",
            json!({ "name": "get_my_context", "arguments": {} }),
        ))
        .await
        .assert_ok()
        .assert_json_path("result.structuredContent.scope", "read");

    Ok(())
}

#[laravel::test]
async fn a_connection_gets_a_hundred_and_twenty_calls_a_minute(app: Application) -> laravel::Result<()> {
    let (_, secret) = connected().await?;

    for _ in 0..120 {
        app.post("/mcp")
            .token(&secret)
            .json(json!({ "jsonrpc": "2.0", "method": "notifications/progress" }))
            .await
            .assert_accepted();
    }

    app.post("/mcp")
        .token(&secret)
        .json(discover())
        .await
        .assert_too_many_requests()
        .assert_header_present("retry-after");

    app.travel(2.minutes());

    app.post("/mcp").token(&secret).json(discover()).await.assert_ok();

    Ok(())
}

fn discover() -> Value {
    call(1, "server/discover", json!({}))
}

fn call(id: u64, method: &str, params: Value) -> Value {
    json!({ "jsonrpc": "2.0", "id": id, "method": method, "params": params })
}

async fn connected() -> laravel::Result<(User, String)> {
    let user = User::factory().create().await?;
    let (secret, hash) = AccessToken::generate();
    create!(AccessToken::factory() { user: &user, token_hash: &hash }).await?;

    Ok((user, secret))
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

async fn board_in(workspace: &Workspace, name: &str, visibility: BoardVisibility) -> laravel::Result<Board> {
    let board = create!(Board::factory() {
        workspace: workspace,
        name: name,
        visibility: visibility,
    })
    .await?;

    if visibility == BoardVisibility::Workspace {
        let owner = User::find_or_fail(workspace.owner_id).await?;
        board
            .members()
            .attach((&owner, joined!(BoardMembership { role: BoardRole::Admin })))
            .await?;
    }

    Ok(board)
}
