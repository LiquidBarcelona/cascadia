use laravel::auth::{Access, policy};
use laravel::db::Builder;
use laravel::model::{BelongsTo, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::lang::t;
use crate::models::{Card, User};

/// An in-app notice for one user, written by the `Database` notification channel.
#[model]
pub struct Notification {
    pub id: u64,
    pub user_id: u64,
    pub card_id: u64,
    pub r#type: NotificationType,
    pub data: Value,
    pub read_at: Option<Timestamp>,
    pub created_at: Timestamp,

    #[belongs_to]
    pub user: BelongsTo<User>,
    #[belongs_to]
    pub card: BelongsTo<Card>,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum NotificationType {
    CardAssigned,
    CommentMention,
    CardMoved,
    CardCommented,
    CardDueSoon,
}

impl Notification {
    pub fn of(user: &User) -> Builder<Notification> {
        Notification::query().filter(Notification::user_id.eq(user.id))
    }

    pub fn unread_of(user: &User) -> Builder<Notification> {
        Notification::of(user).filter(Notification::read_at.is_null())
    }
}

pub struct NotificationPolicy;

#[policy]
impl NotificationPolicy {
    pub fn update(user: &User, notification: &Notification) -> Access {
        if user.id == notification.user_id {
            Access::allow()
        } else {
            Access::deny(t("access.not_your_notification"))
        }
    }
}
