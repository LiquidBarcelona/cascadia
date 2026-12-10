use laravel::db::Condition;
use laravel::model::{BelongsTo, Faker, IntoCreate, create, factory, model};
use laravel::time::Timestamp;

use crate::models::{Column, User};

#[model]
pub struct Card {
    pub id: u64,
    pub column_id: u64,
    pub creator_id: u64,
    pub title: String,
    pub description: Option<String>,
    pub position: i32,
    pub due_at: Option<Timestamp>,
    pub archived_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub column: BelongsTo<Column>,
    #[belongs_to]
    pub creator: BelongsTo<User>,
}

impl Card {
    pub fn is_active() -> Condition {
        Card::archived_at.is_null()
    }
}

#[factory(Card)]
pub struct CardFactory;

impl CardFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Card> {
        create!(Card {
            column: Column::factory(),
            creator: User::factory(),
            title: fake.sentence(),
            position: 0,
        })
    }
}
