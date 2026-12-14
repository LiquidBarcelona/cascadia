use laravel::inertia::{self, Props, props};
use laravel::prelude::*;
use serde_json::json;

use super::preference_of;
use crate::lang::Locale;
use crate::models::{Notification, User};

pub struct HandleInertiaRequests;

impl inertia::Middleware for HandleInertiaRequests {
    async fn share(&self, request: &Request) -> laravel::Result<Props> {
        let user: Option<User> = request.user().await?;
        let notifications = match &user {
            Some(user) => Some(notifications_of(user).await?),
            None => None,
        };
        let user = user.map(|user| json!({ "id": user.id, "name": user.name, "email": user.email }));

        Ok(props! {
            name => laravel::config().app.name.clone(),
            locale => Locale::current().code(),
            locale_preference => preference_of(request).await.map(Locale::code),
            auth => json!({ "user": user }),
            notifications => notifications,
            status => request.session().ok().and_then(|session| session.get::<String>("status")),
        })
    }

    fn error_page(&self) -> Option<&str> {
        Some("Error")
    }

    fn configure(&self, config: inertia::Config) -> inertia::Config {
        config.encrypt_history(true)
    }
}

async fn notifications_of(user: &User) -> laravel::Result<serde_json::Value> {
    let unread_count = Notification::unread_of(user).count().await?;
    let recent = Notification::of(user)
        .order_by(Notification::created_at.desc())
        .order_by(Notification::id.desc())
        .limit(RECENT_NOTIFICATIONS)
        .get()
        .await?;

    Ok(json!({ "unread_count": unread_count, "recent": recent }))
}

const RECENT_NOTIFICATIONS: u64 = 15;
