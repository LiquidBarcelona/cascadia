use laravel::auth::{Authenticatable, RememberToken};
use laravel::hash::PasswordHash;
use laravel::model::{BelongsToMany, Faker, IntoCreate, create, factory, model};
use laravel::time::Timestamp;

use crate::lang::Locale;
use crate::models::{Board, BoardVisit, Membership, Workspace};

#[model]
#[derive(Authenticatable)]
pub struct User {
    pub id: u64,
    pub name: String,
    pub email: String,
    pub email_verified_at: Option<Timestamp>,
    #[serde(skip)]
    pub password: PasswordHash,
    #[serde(skip)]
    pub remember_token: Option<RememberToken>,
    /// The language the person picked; `None` follows their browser. Private: `locale_preference` shares it with them alone.
    #[serde(skip)]
    pub locale: Option<Locale>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to_many]
    pub workspaces: BelongsToMany<Workspace, Membership>,
    #[belongs_to_many(table = "board_favourites")]
    pub favourite_boards: BelongsToMany<Board>,
    #[belongs_to_many]
    pub visited_boards: BelongsToMany<Board, BoardVisit>,
}

#[factory(User)]
pub struct UserFactory;

impl UserFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<User> {
        create!(User {
            name: fake.name(),
            email: fake.unique().email(),
            email_verified_at: laravel::now(),
            password: "password",
        })
    }

    pub fn unverified(self) -> Self {
        self.state(|user, _| user.email_verified_at(None::<Timestamp>))
    }
}
