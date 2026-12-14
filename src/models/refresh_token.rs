use laravel::model::{BelongsTo, Faker, IntoCreate, create, factory, model, update};
use laravel::prelude::*;
use laravel::time::{Timestamp, ToSpan};

use crate::models::AccessToken;
use crate::oauth;

/// What an agent swaps for a fresh access token when the hour of the old one runs out. It rotates
/// on every use: each refresh leaves the token it came from spent, and a spent one coming back is
/// a copy somebody else is holding.
#[model]
pub struct RefreshToken {
    pub id: u64,
    /// The connection this token refreshes. Its access token row is the connection itself.
    pub access_token_id: u64,
    #[serde(skip)]
    pub token_hash: String,
    pub expires_at: Timestamp,
    /// When it was rotated away. A token only ever refreshes once.
    pub used_at: Option<Timestamp>,
    pub revoked_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub access_token: BelongsTo<AccessToken>,
}

impl RefreshToken {
    /// Secret scanners recognize this prefix, and it tells a refresh token from an access token
    /// at a glance in a log or a bug report.
    pub const PREFIX: &str = "cas_rt_";

    const SECRET_LENGTH: usize = 40;
    const UNUSED_FOR_DAYS: i64 = 30;

    /// A connection left alone for a month is one nobody is using any more.
    pub fn expiry() -> Timestamp {
        laravel::now().plus(Self::UNUSED_FOR_DAYS.days()).into()
    }

    /// Hands the connection a fresh refresh token and returns the secret, which is never stored.
    pub async fn issue(access_token_id: u64) -> laravel::Result<String> {
        let secret = format!("{}{}", Self::PREFIX, laravel::str::random(Self::SECRET_LENGTH));

        create!(RefreshToken {
            access_token_id,
            token_hash: oauth::fingerprint(&secret),
            expires_at: Self::expiry(),
        })
        .await?;

        Ok(secret)
    }

    pub async fn presented(secret: &str) -> laravel::Result<Option<Self>> {
        Self::first_where(Self::token_hash.eq(oauth::fingerprint(secret))).await
    }

    /// Whether this token can still be exchanged, leaving reuse aside: that one is not a refusal
    /// but a theft, and the caller answers it by cutting the whole connection.
    pub fn is_live(&self) -> bool {
        self.revoked_at.is_none() && self.expires_at.is_future()
    }

    /// Rotates the token away, and says whether this exchange is the one that got it. Two agents
    /// racing with the same token cannot both walk away with a new one.
    pub async fn claim(&self) -> laravel::Result<bool> {
        let claimed = update!(Self::query().filter(Self::id.eq(self.id) & Self::used_at.is_null()) {
            used_at: laravel::now()
        })
        .await?;

        Ok(claimed == 1)
    }

    /// Kills every refresh token of the given connections, used or not: whoever holds a copy of
    /// any of them is holding a dead one.
    pub async fn revoke_all_of(access_token_ids: &[u64]) -> laravel::Result<()> {
        if access_token_ids.is_empty() {
            return Ok(());
        }

        update!(Self::query().filter(Self::access_token_id.is_in(access_token_ids) & Self::revoked_at.is_null()) {
            revoked_at: laravel::now()
        })
        .await?;

        Ok(())
    }
}

#[factory(RefreshToken)]
pub struct RefreshTokenFactory;

impl RefreshTokenFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<RefreshToken> {
        create!(RefreshToken {
            access_token: AccessToken::factory(),
            token_hash: oauth::fingerprint(&fake.uuid().to_string()),
            expires_at: RefreshToken::expiry(),
        })
    }
}
