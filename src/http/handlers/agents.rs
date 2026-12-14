use laravel::head::{self, Head};
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde_json::{Value, json};

use crate::lang::t;
use crate::models::{AccessToken, TokenKind, User, Workspace};

pub mod tokens;

/// "Agentes de IA": how to connect an agent, and the personal tokens of agents that cannot sign in.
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
            workspaces => workspaces.iter().map(|workspace| json!({ "id": workspace.id, "name": workspace.name })).collect::<Vec<_>>(),
            tokens,
        },
    ))
}

/// A token as the list shows it. Its workspaces are the ones the person still belongs to; `null`
/// means all of them, including future ones.
fn listed(token: &AccessToken, workspaces: &[Workspace]) -> Value {
    let reached = token.workspace_ids.as_ref().map(|ids| {
        workspaces
            .iter()
            .filter(|workspace| ids.contains(&workspace.id))
            .map(|workspace| json!({ "id": workspace.id, "name": workspace.name }))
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
