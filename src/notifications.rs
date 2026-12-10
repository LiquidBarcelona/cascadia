use laravel::model::create;
use laravel::notification;
use laravel::notification::Receives;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

use crate::models::{Board, Card, Notification, NotificationType, User};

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
