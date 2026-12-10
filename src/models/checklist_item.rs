use laravel::model::{BelongsTo, Faker, IntoCreate, create, factory, model};
use laravel::time::Timestamp;

use crate::models::Card;

#[model]
pub struct ChecklistItem {
    pub id: u64,
    pub card_id: u64,
    pub text: String,
    pub done: bool,
    pub position: i32,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub card: BelongsTo<Card>,
}

#[factory(ChecklistItem)]
pub struct ChecklistItemFactory;

impl ChecklistItemFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<ChecklistItem> {
        create!(ChecklistItem {
            card: Card::factory(),
            text: fake.sentence(),
            done: false,
            position: 0,
        })
    }
}
