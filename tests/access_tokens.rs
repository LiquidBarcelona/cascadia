use app::models::{AccessToken, Membership, TokenKind, TokenScope, User, Workspace, WorkspaceRole};
use laravel::db::Json;
use laravel::model::{create, joined};
use laravel::testing::prelude::*;
use laravel::url;
use serde_json::json;

#[laravel::test]
async fn the_agents_page_lists_my_live_tokens_only(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let studio = workspace_of(&user, "Estudio").await?;
    let mine = create!(AccessToken::factory().read_only() {
        user: &user,
        name: "Script de informes",
        workspace_ids: Some(Json(vec![studio.id])),
    })
    .await?;
    create!(AccessToken::factory().revoked() { user: &user }).await?;
    AccessToken::factory().create().await?;

    app.get("/settings/agents")
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_inertia()
        .component("settings/Agents")
        .equals("mcp_url", url::to("/mcp"))
        .has_count("workspaces", 1)
        .equals("workspaces.0.name", "Estudio")
        .has_count("tokens", 1)
        .equals("tokens.0.id", mine.id)
        .equals("tokens.0.name", "Script de informes")
        .equals("tokens.0.scope", "read")
        .equals("tokens.0.workspaces.0.name", "Estudio")
        .missing("tokens.0.token_hash");

    Ok(())
}

#[laravel::test]
async fn a_browser_opening_the_server_url_lands_on_the_agents_page(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.get("/mcp")
        .acting_as(&user)
        .header("accept", "text/html")
        .follow_redirects()
        .await
        .assert_ok()
        .assert_inertia()
        .component("settings/Agents");

    Ok(())
}

#[laravel::test]
async fn a_person_creates_a_token_for_chosen_workspaces_and_sees_it_once(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let studio = workspace_of(&user, "Estudio").await?;
    workspace_of(&user, "Personal").await?;

    let created = app
        .post("/settings/agents/tokens")
        .acting_as(&user)
        .from("/settings/agents")
        .json(json!({
            "name": "Script de informes",
            "scope": "read",
            "all_workspaces": "0",
            "workspace_ids": [studio.id.to_string(), studio.id.to_string()],
        }))
        .follow_redirects()
        .await;
    created
        .assert_ok()
        .assert_inertia()
        .component("settings/Agents")
        .has_count("tokens", 1)
        .flash("created_token.name", "Script de informes")
        .has_flash("created_token.secret");
    let secret = secret_in(&created.text());

    let token = AccessToken::first_where(AccessToken::user_id.eq(user.id))
        .await?
        .expect("the token was created");
    assert_eq!(token.name, "Script de informes");
    assert_eq!(token.kind, TokenKind::Personal);
    assert_eq!(token.scope, TokenScope::Read);
    assert_eq!(token.workspace_ids, Some(Json(vec![studio.id])));
    assert_eq!(token.token_hash, AccessToken::hash(&secret));

    app.get("/settings/agents")
        .acting_as(&user)
        .await
        .assert_dont_see(&secret)
        .assert_inertia()
        .missing_flash("created_token");

    Ok(())
}

#[laravel::test]
async fn a_token_for_all_workspaces_also_reaches_future_ones(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let studio = workspace_of(&user, "Estudio").await?;

    app.post("/settings/agents/tokens")
        .acting_as(&user)
        .json(json!({
            "name": "CI",
            "scope": "write",
            "all_workspaces": "1",
            "workspace_ids": [studio.id.to_string()],
        }))
        .await
        .assert_redirect_to("/settings/agents");

    let token = AccessToken::first_where(AccessToken::user_id.eq(user.id))
        .await?
        .expect("the token was created");
    assert_eq!(token.scope, TokenScope::Write);
    assert_eq!(token.workspace_ids, None);

    Ok(())
}

#[laravel::test]
async fn a_token_needs_a_name_a_scope_and_workspaces_of_mine(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let foreign = Workspace::factory().create().await?;

    app.post("/settings/agents/tokens")
        .acting_as(&user)
        .json(json!({ "name": "", "scope": "admin", "all_workspaces": false, "workspace_ids": [] }))
        .await
        .assert_invalid(&["name", "scope", "workspace_ids"]);

    app.post("/settings/agents/tokens")
        .acting_as(&user)
        .json(json!({ "name": "Script", "scope": "read", "all_workspaces": false, "workspace_ids": [foreign.id] }))
        .await
        .assert_invalid(&["workspace_ids"]);

    assert_eq!(AccessToken::query().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn a_person_revokes_a_token_and_can_undo_it(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let token = create!(AccessToken::factory() { user: &user }).await?;

    app.post(format!("/access-tokens/{}/revocation", token.id))
        .acting_as(&user)
        .await
        .assert_redirect_to("/settings/agents");

    let revoked = AccessToken::find_or_fail(token.id).await?;
    assert!(revoked.revoked_at.is_some());
    app.get("/settings/agents")
        .acting_as(&user)
        .await
        .assert_inertia()
        .has_count("tokens", 0);

    app.delete(format!("/access-tokens/{}/revocation", token.id))
        .acting_as(&user)
        .await
        .assert_redirect_to("/settings/agents");

    assert_eq!(AccessToken::find_or_fail(token.id).await?.revoked_at, None);

    Ok(())
}

#[laravel::test]
async fn nobody_else_can_revoke_or_restore_my_token(app: Application) -> laravel::Result<()> {
    let owner = User::factory().create().await?;
    let stranger = User::factory().create().await?;
    let live = create!(AccessToken::factory() { user: &owner }).await?;
    let revoked = create!(AccessToken::factory().revoked() { user: &owner }).await?;

    app.post(format!("/access-tokens/{}/revocation", live.id))
        .acting_as(&stranger)
        .await
        .assert_forbidden();
    app.delete(format!("/access-tokens/{}/revocation", revoked.id))
        .acting_as(&stranger)
        .await
        .assert_forbidden();

    assert_eq!(AccessToken::find_or_fail(live.id).await?.revoked_at, None);
    assert!(AccessToken::find_or_fail(revoked.id).await?.revoked_at.is_some());

    Ok(())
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

/// The plain token a page shows, if any.
fn secret_in(page: &str) -> String {
    let start = page.find(AccessToken::PREFIX).expect("the page shows a token");
    page[start..]
        .chars()
        .take_while(|c| c.is_ascii_alphanumeric() || *c == '_')
        .collect()
}
