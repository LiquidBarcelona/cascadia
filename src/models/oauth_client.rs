use laravel::db::Json;
use laravel::model::{Faker, IntoCreate, create, factory, model, update};
use laravel::prelude::*;
use laravel::time::{Timestamp, ToSpan};

use crate::oauth;
use crate::oauth::client_metadata;

/// An agent that introduced itself to ask people for access, either by registering here or by
/// publishing a metadata document at its own `client_id`. It holds no secret: clients are public
/// and prove themselves with PKCE instead.
#[model]
pub struct OauthClient {
    pub id: u64,
    pub client_id: String,
    pub name: String,
    pub logo_uri: Option<String>,
    pub redirect_uris: Json<Vec<String>>,
    /// When its metadata document was last read. A client that registered itself has none.
    pub metadata_fetched_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

impl OauthClient {
    /// How long a document is taken at its word before it is read again.
    const METADATA_LIFETIME_IN_HOURS: i64 = 24;

    /// The registered callback the agent asked for, if it registered it.
    pub fn redirect_to<'a>(&'a self, asked: &str) -> Option<&'a String> {
        self.redirect_uris
            .iter()
            .find(|registered| oauth::redirect_matches(registered, asked))
    }

    pub async fn registered(client_id: &str) -> laravel::Result<Option<Self>> {
        Self::first_where(Self::client_id.eq(client_id)).await
    }

    /// The agent behind a `client_id`, downloading its metadata document when the `client_id` is
    /// one and what we know of it has gone stale.
    pub async fn connecting(client_id: &str) -> laravel::Result<Option<Self>> {
        let known = Self::registered(client_id).await?;

        if !client_metadata::is_document_url(client_id) || known.as_ref().is_some_and(Self::knows_it_recently) {
            return Ok(known);
        }

        // A document that does not answer today does not undo what it said when it did...
        let Some(document) = client_metadata::fetch(client_id).await else {
            return Ok(known);
        };

        let client = match known {
            Some(mut client) => {
                update!(client {
                    name: document.name(),
                    logo_uri: document.logo_uri(),
                    redirect_uris: Json(document.redirect_uris()),
                    metadata_fetched_at: Some(laravel::now())
                })
                .await?;

                client
            }
            None => {
                create!(OauthClient {
                    client_id,
                    name: document.name(),
                    logo_uri: document.logo_uri(),
                    redirect_uris: Json(document.redirect_uris()),
                    metadata_fetched_at: Some(laravel::now()),
                })
                .await?
            }
        };

        Ok(Some(client))
    }

    fn knows_it_recently(&self) -> bool {
        self.metadata_fetched_at
            .is_some_and(|read| read.plus(Self::METADATA_LIFETIME_IN_HOURS.hours()).is_future())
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
