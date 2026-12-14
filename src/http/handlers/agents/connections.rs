use laravel::prelude::*;

use crate::http::handlers::agents;
use crate::lang::t_with;
use crate::models::{AccessToken, AccessTokenPolicy, User};

/// 'Desconectar'. The agent is cut off on its very next call, and its refresh token cannot bring
/// it back: reconnecting means asking the person again.
pub async fn destroy(Authenticated(user): Authenticated<User>, connection: AccessToken) -> laravel::Result<Redirect> {
    user.authorize(AccessTokenPolicy::manage, &connection).await?;

    let Some(client_id) = connection.oauth_client_id else {
        laravel::abort!(404);
    };

    AccessToken::revoke_connection(connection.user_id, client_id).await?;

    Ok(redirect!(agents::index).with(
        "status",
        t_with("status.agent_disconnected", &[("agent", &connection.name)]),
    ))
}
