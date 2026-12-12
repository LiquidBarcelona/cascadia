use laravel::db::{Builder, Condition};
use laravel::model::{BelongsTo, BelongsToMany, Faker, HasMany, IntoCreate, create, factory, model};
use laravel::time::Timestamp;

use crate::models::{Activity, Attachment, Board, ChecklistItem, Column, Comment, Label, LabelColour, User};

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
    pub cover_colour: Option<LabelColour>,
    /// An image attachment of this card; the database clears it when the attachment is deleted.
    pub cover_attachment_id: Option<u64>,
    /// The due date whose "due soon" notice was already sent, so each due date is announced once.
    #[serde(skip)]
    pub due_soon_notified_for: Option<Timestamp>,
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
    #[belongs_to_many(table = "card_followers")]
    pub followers: BelongsToMany<User>,
    #[has_many]
    pub checklist_items: HasMany<ChecklistItem>,
    #[has_many]
    pub activities: HasMany<Activity>,
    #[has_many]
    pub comments: HasMany<Comment>,
    #[has_many]
    pub attachments: HasMany<Attachment>,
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

    /// Everyone who should hear about a change to the card, minus the person who made it.
    pub async fn watchers(&self, board: &Board, actor: &User) -> laravel::Result<Vec<User>> {
        let mut watchers = self.all_watchers(board).await?;
        watchers.retain(|watcher| watcher.id != actor.id);

        Ok(watchers)
    }

    /// The card's assignees, its followers and its board's followers who can still see the board, once each.
    pub async fn all_watchers(&self, board: &Board) -> laravel::Result<Vec<User>> {
        let mut ids: Vec<u64> = Vec::new();
        for users in [
            self.assignees().get().await?,
            self.followers().get().await?,
            board.followers().get().await?,
        ] {
            ids.extend(users.iter().map(|user| user.id));
        }

        board.mentionable_members().filter(User::id.is_in(&ids)).get().await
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
