use laravel::db::{Builder, Condition};
use laravel::model::{BelongsTo, BelongsToMany, Faker, HasMany, IntoCreate, create, factory, model};
use laravel::time::Timestamp;

use crate::models::{Activity, ChecklistItem, Column, Comment, Label, User};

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
    #[belongs_to_many]
    pub labels: BelongsToMany<Label>,
    #[belongs_to_many]
    pub assignees: BelongsToMany<User>,
    #[has_many]
    pub checklist_items: HasMany<ChecklistItem>,
    #[has_many]
    pub activities: HasMany<Activity>,
    #[has_many]
    pub comments: HasMany<Comment>,
}

impl Card {
    pub fn is_active() -> Condition {
        Card::archived_at.is_null()
    }

    pub fn is_archived() -> Condition {
        Card::archived_at.is_not_null()
    }

    pub fn ordered_comments(&self) -> Builder<Comment> {
        self.comments().order_by(Comment::created_at).order_by(Comment::id)
    }

    pub fn ordered_checklist_items(&self) -> Builder<ChecklistItem> {
        self.checklist_items()
            .order_by(ChecklistItem::position)
            .order_by(ChecklistItem::id)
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
