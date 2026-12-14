use laravel::auth::{Access, policy};
use laravel::db::{Condition, Json};
use laravel::model::{BelongsTo, Faker, IntoCreate, create, factory, model, update};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::lang::t;
use crate::models::{User, Workspace};

/// A bearer token an AI agent sends to `/mcp`. Only the hash is stored, so a leaked database
/// never yields a live credential.
#[model]
pub struct AccessToken {
    pub id: u64,
    pub user_id: u64,
    pub name: String,
    pub kind: TokenKind,
    pub scope: TokenScope,
    /// The workspaces the person authorized. `None` means every workspace they belong to,
    /// including the ones they join later.
    pub workspace_ids: Option<Json<Vec<u64>>>,
    #[serde(skip)]
    pub token_hash: String,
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
        hex::encode(Sha256::digest(secret.as_bytes()))
    }

    pub fn is_live() -> Condition {
        AccessToken::revoked_at.is_null()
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
