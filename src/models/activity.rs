use laravel::model::{BelongsTo, Faker, IntoCreate, create, factory, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

use crate::models::{Board, Card, User};

#[model]
pub struct Activity {
    pub id: u64,
    pub board_id: u64,
    pub card_id: Option<u64>,
    pub user_id: u64,
    pub r#type: ActivityType,
    pub data: Value,
    pub created_at: Timestamp,

    #[belongs_to]
    pub board: BelongsTo<Board>,
    #[belongs_to]
    pub user: BelongsTo<User>,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum ActivityType {
    CardCreated,
    CardMoved,
    AssigneeAdded,
    AssigneeRemoved,
    TitleEdited,
    DescriptionEdited,
    DueDateSet,
    DueDateRemoved,
    LabelAdded,
    LabelRemoved,
    CardArchived,
    CardRestored,
    CommentAdded,
    ChecklistItemAdded,
    ChecklistItemRenamed,
    ChecklistItemCompleted,
    ChecklistItemReopened,
    ChecklistItemRemoved,
    AttachmentAdded,
    AttachmentRemoved,
    CoverSet,
    CoverRemoved,
    ColumnAdded,
    ColumnRenamed,
    ColumnArchived,
    ColumnRestored,
}

impl Activity {
    pub async fn on_board(user: &User, board_id: u64, r#type: ActivityType, data: Value) -> laravel::Result<Activity> {
        create!(Activity {
            board_id,
            card_id: None::<u64>,
            user_id: user.id,
            r#type,
            data,
            created_at: laravel::now(),
        })
        .await
    }

    pub async fn on_card(
        user: &User,
        board_id: u64,
        card: &Card,
        r#type: ActivityType,
        mut data: Value,
    ) -> laravel::Result<Activity> {
        // The title is kept so the board history still reads well after the card is renamed or deleted.
        data["card"] = json!(card.title);

        create!(Activity {
            board_id,
            card_id: Some(card.id),
            user_id: user.id,
            r#type,
            data,
            created_at: laravel::now(),
        })
        .await
    }
}

#[factory(Activity)]
pub struct ActivityFactory;

impl ActivityFactory {
    fn definition(_fake: &mut Faker) -> impl IntoCreate<Activity> {
        create!(Activity {
            board: Board::factory(),
            user: User::factory(),
            r#type: ActivityType::ColumnAdded,
            data: json!({ "column": "Pendiente" }),
            created_at: laravel::now(),
        })
    }
}
