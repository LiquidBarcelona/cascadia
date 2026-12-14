use laravel::db::Json;
use laravel::model::{BelongsTo, Faker, IntoCreate, create, factory, model, update};
use laravel::prelude::*;
use laravel::time::{Timestamp, ToSpan};

use crate::models::{OauthClient, TokenScope, User};
use crate::oauth;

/// The one-minute, single-use code an agent swaps for an access token once the person has
/// approved it. Only its fingerprint is stored.
#[model]
pub struct AuthorizationCode {
    pub id: u64,
    pub oauth_client_id: u64,
    pub user_id: u64,
    #[serde(skip)]
    pub code_hash: String,
    pub redirect_uri: String,
    pub code_challenge: String,
    pub scope: TokenScope,
    /// Whether the agent asked to stay connected past the hour of its first access token.
    pub offline_access: bool,
    /// `None` means every workspace the person belongs to, including the ones they join later.
    pub workspace_ids: Option<Json<Vec<u64>>>,
    pub expires_at: Timestamp,
    pub used_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub oauth_client: BelongsTo<OauthClient>,
    #[belongs_to]
    pub user: BelongsTo<User>,
}

impl AuthorizationCode {
    /// Long enough for an agent to call the token endpoint, short enough that a code left in a
    /// log or a browser history is already dead.
    pub fn expiry() -> Timestamp {
        laravel::now().plus(60.seconds()).into()
    }

    /// A fresh code and its fingerprint. The code itself only ever travels in the redirect.
    pub fn generate() -> (String, String) {
        let code = laravel::str::random(48);
        let fingerprint = oauth::fingerprint(&code);

        (code, fingerprint)
    }

    pub async fn presented(code: &str) -> laravel::Result<Option<Self>> {
        Self::first_where(Self::code_hash.eq(oauth::fingerprint(code))).await
    }

    /// Spends the code, and says whether this exchange is the one that got it. Two agents racing
    /// with the same code cannot both walk away with a token.
    pub async fn claim(&self) -> laravel::Result<bool> {
        let claimed = update!(Self::query().filter(Self::id.eq(self.id) & Self::used_at.is_null()) {
            used_at: laravel::now()
        })
        .await?;

        Ok(claimed == 1)
    }
}

#[factory(AuthorizationCode)]
pub struct AuthorizationCodeFactory;

impl AuthorizationCodeFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<AuthorizationCode> {
        create!(AuthorizationCode {
            oauth_client: OauthClient::factory(),
            user: User::factory(),
            code_hash: oauth::fingerprint(&fake.uuid().to_string()),
            redirect_uri: "https://claude.ai/api/mcp/auth_callback",
            code_challenge: oauth::challenge_for("a-verifier"),
            scope: TokenScope::Write,
            offline_access: false,
            expires_at: AuthorizationCode::expiry(),
        })
    }
}
