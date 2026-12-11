use laravel::model::create;
use laravel::notification;
use laravel::notification::Receives;
use laravel::time::civil::Date;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

use crate::events;
use crate::models::{Board, Card, Column, Notification, NotificationType, User};

/// Stores the notice in the `notifications` table, where the header bell reads it.
#[derive(Clone, Copy)]
pub struct Database;

#[derive(Debug, Serialize, Deserialize)]
pub struct DatabaseMessage {
    pub card_id: u64,
    pub r#type: NotificationType,
    pub data: Value,
}

#[notification::channel(name = "database")]
impl Database {
    async fn send(user_id: u64, message: DatabaseMessage) -> laravel::Result<()> {
        create!(Notification {
            user_id,
            card_id: message.card_id,
            r#type: message.r#type,
            data: message.data,
            created_at: laravel::now(),
        })
        .await?;
        events::notification_received(user_id).await?;

        Ok(())
    }
}

impl Receives<Database> for User {
    fn route(&self) -> Option<u64> {
        Some(self.id)
    }
}

pub struct CardAssigned {
    pub card_id: u64,
    pub card: String,
    pub board: String,
    pub actor: String,
}

impl CardAssigned {
    pub fn new(card: &Card, board: &Board, actor: &User) -> Self {
        Self {
            card_id: card.id,
            card: card.title.clone(),
            board: board.name.clone(),
            actor: actor.name.clone(),
        }
    }
}

#[notification]
impl CardAssigned {
    #[via(Database)]
    fn database(&self, _user: &User) -> DatabaseMessage {
        DatabaseMessage {
            card_id: self.card_id,
            r#type: NotificationType::CardAssigned,
            data: json!({ "actor": self.actor, "card": self.card, "board": self.board }),
        }
    }
}

pub struct CommentMention {
    pub card_id: u64,
    pub card: String,
    pub board: String,
    pub actor: String,
}

impl CommentMention {
    pub fn new(card: &Card, board: &Board, actor: &User) -> Self {
        Self {
            card_id: card.id,
            card: card.title.clone(),
            board: board.name.clone(),
            actor: actor.name.clone(),
        }
    }
}

#[notification]
impl CommentMention {
    #[via(Database)]
    fn database(&self, _user: &User) -> DatabaseMessage {
        DatabaseMessage {
            card_id: self.card_id,
            r#type: NotificationType::CommentMention,
            data: json!({ "actor": self.actor, "card": self.card, "board": self.board }),
        }
    }
}

pub struct CardMovedToColumn {
    pub card_id: u64,
    pub card: String,
    pub board: String,
    pub column: String,
    pub actor: String,
}

impl CardMovedToColumn {
    pub fn new(card: &Card, board: &Board, column: &Column, actor: &User) -> Self {
        Self {
            card_id: card.id,
            card: card.title.clone(),
            board: board.name.clone(),
            column: column.name.clone(),
            actor: actor.name.clone(),
        }
    }
}

#[notification]
impl CardMovedToColumn {
    #[via(Database)]
    fn database(&self, _user: &User) -> DatabaseMessage {
        DatabaseMessage {
            card_id: self.card_id,
            r#type: NotificationType::CardMoved,
            data: json!({
                "actor": self.actor,
                "card": self.card,
                "board": self.board,
                "column": self.column,
            }),
        }
    }
}

pub struct CardCommented {
    pub card_id: u64,
    pub card: String,
    pub board: String,
    pub actor: String,
}

impl CardCommented {
    pub fn new(card: &Card, board: &Board, actor: &User) -> Self {
        Self {
            card_id: card.id,
            card: card.title.clone(),
            board: board.name.clone(),
            actor: actor.name.clone(),
        }
    }
}

#[notification]
impl CardCommented {
    #[via(Database)]
    fn database(&self, _user: &User) -> DatabaseMessage {
        DatabaseMessage {
            card_id: self.card_id,
            r#type: NotificationType::CardCommented,
            data: json!({ "actor": self.actor, "card": self.card, "board": self.board }),
        }
    }
}

pub struct CardDueSoon {
    pub card_id: u64,
    pub card: String,
    pub board: String,
    pub due_on: Date,
}

impl CardDueSoon {
    pub fn new(card: &Card, board: &Board, due_on: Date) -> Self {
        Self {
            card_id: card.id,
            card: card.title.clone(),
            board: board.name.clone(),
            due_on,
        }
    }
}

#[notification]
impl CardDueSoon {
    #[via(Database)]
    fn database(&self, _user: &User) -> DatabaseMessage {
        DatabaseMessage {
            card_id: self.card_id,
            r#type: NotificationType::CardDueSoon,
            data: json!({ "card": self.card, "board": self.board, "due_on": self.due_on }),
        }
    }
}
