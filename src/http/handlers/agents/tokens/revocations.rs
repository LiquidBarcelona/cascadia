use laravel::model::update;
use laravel::prelude::*;
use laravel::time::Timestamp;

use crate::http::handlers::agents;
use crate::lang::t_with;
use crate::models::{AccessToken, AccessTokenPolicy, User};

/// Revoking cuts the agent off on its very next call: the guard only accepts live tokens.
pub async fn store(Authenticated(user): Authenticated<User>, mut token: AccessToken) -> laravel::Result<Redirect> {
    user.authorize(AccessTokenPolicy::manage, &token).await?;

    if token.revoked_at.is_none() {
        update!(token {
            revoked_at: laravel::now()
        })
        .await?;
    }

    Ok(redirect!(agents::index).with("status", t_with("status.token_revoked", &[("token", &token.name)])))
}

/// The 'Deshacer' of a revocation. The secret never changed, so the agent works again as it was.
pub async fn destroy(Authenticated(user): Authenticated<User>, mut token: AccessToken) -> laravel::Result<Redirect> {
    user.authorize(AccessTokenPolicy::manage, &token).await?;

    update!(token {
        revoked_at: None::<Timestamp>
    })
    .await?;

    Ok(redirect!(agents::index).with("status", t_with("status.token_restored", &[("token", &token.name)])))
}
