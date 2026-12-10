pub mod reads;

use laravel::model::update;
use laravel::prelude::*;

use crate::http::handlers::workspaces::boards::cards;
use crate::models::{Notification, NotificationPolicy, User};

pub async fn update(
    Authenticated(user): Authenticated<User>,
    mut notification: Notification,
) -> laravel::Result<Redirect> {
    user.authorize(NotificationPolicy::update, &notification).await?;

    if notification.read_at.is_none() {
        update!(notification {
            read_at: laravel::now()
        })
        .await?;
    }

    Ok(redirect!(cards::show, notification.card_id))
}
