use laravel::model::update;
use laravel::prelude::*;

use crate::models::{Notification, User};

pub async fn store(Authenticated(user): Authenticated<User>) -> laravel::Result<Redirect> {
    update!(Notification::unread_of(&user) { read_at: laravel::now() }).await?;

    Ok(Redirect::back())
}
