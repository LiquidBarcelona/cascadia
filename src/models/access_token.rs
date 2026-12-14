use laravel::auth::{Access, policy};
use laravel::db::{Condition, Json};
use laravel::model::{BelongsTo, Faker, IntoCreate, create, factory, model, update};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

use crate::lang::t;
use crate::models::{RefreshToken, User, Workspace};
use crate::oauth;

/// A bearer token an AI agent sends to `/mcp`. Only the hash is stored, so a leaked database
/// never yields a live credential.
#[model]
pub struct AccessToken {
    pub id: u64,
    pub user_id: u64,
    /// The agent an OAuth connection belongs to. A personal token has none.
    pub oauth_client_id: Option<u64>,
    pub name: String,
    pub kind: TokenKind,
    pub scope: TokenScope,
    /// The workspaces the person authorized. `None` means every workspace they belong to,
    /// including the ones they join later.
    pub workspace_ids: Option<Json<Vec<u64>>>,
    #[serde(skip)]
    pub token_hash: String,
    /// When an OAuth access token dies of old age. A personal token never does.
    pub expires_at: Option<Timestamp>,
    pub last_used_at: Option<Timestamp>,
    pub revoked_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub user: BelongsTo<User>,
}

impl AccessToken {
    /// Secret scanners recognize a token by this prefix, so they can alert on a leak.
    pub const PREFIX: &str = "cas_";

    const SECRET_LENGTH: usize = 40;

    /// A fresh secret and its hash. The secret is shown to the person once and never stored.
    pub fn generate() -> (String, String) {
        let secret = format!("{}{}", Self::PREFIX, laravel::str::random(Self::SECRET_LENGTH));
        let hash = Self::hash(&secret);

        (secret, hash)
    }

    pub fn hash(secret: &str) -> String {
        oauth::fingerprint(secret)
    }

    pub fn is_live() -> Condition {
        AccessToken::revoked_at.is_null() & (AccessToken::expires_at.is_null() | AccessToken::expires_at.is_future())
    }

    pub fn allows_writing(&self) -> bool {
        self.scope == TokenScope::Write
    }

    /// The workspaces this token reaches, out of the ones the person belongs to.
    pub fn workspaces_of(&self, user: &User) -> laravel::db::Builder<Workspace> {
        let workspaces = user.workspaces().query();

        match &self.workspace_ids {
            Some(ids) => workspaces.filter(Workspace::id.is_in(ids.as_slice())),
            None => workspaces,
        }
    }

    /// Every credential one agent holds for one person, access tokens and refresh tokens alike.
    /// A fresh authorization replaces the previous connection, and so does disconnecting it.
    pub async fn revoke_connection(user_id: u64, oauth_client_id: u64) -> laravel::Result<()> {
        let connections = Self::connections_of(user_id)
            .filter(AccessToken::oauth_client_id.eq(oauth_client_id))
            .get()
            .await?;
        let ids: Vec<u64> = connections.iter().map(|token| token.id).collect();

        if ids.is_empty() {
            return Ok(());
        }

        RefreshToken::revoke_all_of(&ids).await?;

        update!(Self::query().filter(AccessToken::id.is_in(ids.as_slice())) {
            revoked_at: laravel::now()
        })
        .await?;

        Ok(())
    }

    /// The access token rows that stand for this person's OAuth connections: one per agent they
    /// authorized, kept across refreshes so the page can say when each one started.
    pub fn connections_of(user_id: u64) -> laravel::db::Builder<Self> {
        Self::query().filter(
            AccessToken::user_id.eq(user_id)
                & AccessToken::kind.eq(TokenKind::Oauth)
                & AccessToken::revoked_at.is_null(),
        )
    }

    pub async fn touch_last_used(&mut self) -> laravel::Result<()> {
        update!(self {
            last_used_at: laravel::now()
        })
        .await?;

        Ok(())
    }
}

pub struct AccessTokenPolicy;

#[policy]
impl AccessTokenPolicy {
    /// A token speaks for the person who created it, so only they may revoke or restore it.
    pub fn manage(user: &User, token: &AccessToken) -> Access {
        if user.id == token.user_id {
            Access::allow()
        } else {
            Access::deny(t("access.not_your_token"))
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum TokenKind {
    Personal,
    Oauth,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum TokenScope {
    Read,
    Write,
}

#[factory(AccessToken)]
pub struct AccessTokenFactory;

impl AccessTokenFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<AccessToken> {
        create!(AccessToken {
            user: User::factory(),
            name: fake.words(2),
            kind: TokenKind::Personal,
            scope: TokenScope::Write,
            token_hash: AccessToken::hash(&format!("{}{}", AccessToken::PREFIX, fake.uuid())),
        })
    }

    pub fn read_only(self) -> Self {
        self.state(|token, _| token.scope(TokenScope::Read))
    }

    pub fn revoked(self) -> Self {
        self.state(|token, _| token.revoked_at(laravel::now()))
    }
}
