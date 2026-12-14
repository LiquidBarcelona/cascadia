use laravel::db::Json;
use laravel::model::{Faker, IntoCreate, create, factory, model};
use laravel::time::Timestamp;

use crate::oauth;

/// An agent that registered itself to ask people for access. It holds no secret: clients are
/// public and prove themselves with PKCE instead.
#[model]
pub struct OauthClient {
    pub id: u64,
    pub client_id: String,
    pub name: String,
    pub logo_uri: Option<String>,
    pub redirect_uris: Json<Vec<String>>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

impl OauthClient {
    /// The registered callback the agent asked for, if it registered it.
    pub fn redirect_to<'a>(&'a self, asked: &str) -> Option<&'a String> {
        self.redirect_uris
            .iter()
            .find(|registered| oauth::redirect_matches(registered, asked))
    }

    pub async fn registered(client_id: &str) -> laravel::Result<Option<Self>> {
        Self::first_where(Self::client_id.eq(client_id)).await
    }
}

#[factory(OauthClient)]
pub struct OauthClientFactory;

impl OauthClientFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<OauthClient> {
        create!(OauthClient {
            client_id: fake.uuid().to_string(),
            name: fake.words(2),
            redirect_uris: Json(vec!["https://claude.ai/api/mcp/auth_callback".to_string()]),
        })
    }
}
