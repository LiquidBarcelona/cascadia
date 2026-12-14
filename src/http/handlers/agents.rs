use laravel::head::{self, Head};
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde_json::{Value, json};

use crate::lang::t;
use crate::models::{AccessToken, OauthClient, RefreshToken, TokenKind, User, Workspace};

pub mod connections;
pub mod tokens;

/// "Agentes de IA": how to connect an agent, the agents already connected, and the personal
/// tokens of agents that cannot sign in.
pub async fn index(Authenticated(user): Authenticated<User>) -> laravel::Result<Page> {
    let workspaces = user.workspaces().query().order_by(Workspace::name).get().await?;
    let tokens = AccessToken::query()
        .filter(AccessToken::user_id.eq(user.id) & AccessToken::kind.eq(TokenKind::Personal) & AccessToken::is_live())
        .order_by(AccessToken::created_at.desc())
        .order_by(AccessToken::id.desc())
        .get()
        .await?;
    let tokens: Vec<Value> = tokens.iter().map(|token| listed(token, &workspaces)).collect();

    head::merge(Head::new().title(t("titles.agents")));

    Ok(inertia::render(
        "settings/Agents",
        props! {
            mcp_url => laravel::url::to("/mcp"),
            workspaces => workspaces.iter().map(summary).collect::<Vec<_>>(),
            connections => connected(&user, &workspaces).await?,
            tokens,
        },
    ))
}

/// The agents the person authorized and that can still reach Cascadia: either their access token
/// is within its hour, or a refresh token of theirs can ask for another one.
async fn connected(user: &User, workspaces: &[Workspace]) -> laravel::Result<Vec<Value>> {
    let connections = AccessToken::connections_of(user.id)
        .order_by(AccessToken::created_at.desc())
        .order_by(AccessToken::id.desc())
        .get()
        .await?;
    let ids: Vec<u64> = connections.iter().map(|connection| connection.id).collect();

    let refreshable = RefreshToken::query()
        .filter(
            RefreshToken::access_token_id.is_in(ids.as_slice())
                & RefreshToken::revoked_at.is_null()
                & RefreshToken::used_at.is_null()
                & RefreshToken::expires_at.is_future(),
        )
        .get()
        .await?;
    let refreshable: Vec<u64> = refreshable.iter().map(|token| token.access_token_id).collect();

    let client_ids: Vec<u64> = connections
        .iter()
        .filter_map(|connection| connection.oauth_client_id)
        .collect();
    let agents = OauthClient::query()
        .filter(OauthClient::id.is_in(client_ids.as_slice()))
        .get()
        .await?;

    Ok(connections
        .iter()
        .filter(|connection| {
            connection.expires_at.is_none_or(|at| at.is_future()) || refreshable.contains(&connection.id)
        })
        .filter_map(|connection| {
            let agent = agents
                .iter()
                .find(|agent| Some(agent.id) == connection.oauth_client_id)?;
            let mut row = listed(connection, workspaces);
            row["name"] = json!(agent.name);
            row["logo_uri"] = json!(agent.logo_uri);

            Some(row)
        })
        .collect())
}

/// A token as the list shows it. Its workspaces are the ones the person still belongs to; `null`
/// means all of them, including future ones.
fn listed(token: &AccessToken, workspaces: &[Workspace]) -> Value {
    let reached = token.workspace_ids.as_ref().map(|ids| {
        workspaces
            .iter()
            .filter(|workspace| ids.contains(&workspace.id))
            .map(summary)
            .collect::<Vec<_>>()
    });

    json!({
        "id": token.id,
        "name": token.name,
        "scope": token.scope,
        "workspaces": reached,
        "created_at": token.created_at,
        "last_used_at": token.last_used_at,
    })
}

fn summary(workspace: &Workspace) -> Value {
    json!({ "id": workspace.id, "name": workspace.name })
}
